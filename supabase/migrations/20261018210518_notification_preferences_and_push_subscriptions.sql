create extension if not exists pg_cron;
create extension if not exists pg_net;

create table public.finance_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  days_ahead smallint not null default 14 check (days_ahead in (3, 7, 14, 30)),
  excluded_account_ids text[] not null default '{}',
  excluded_card_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  subscription jsonb not null check (jsonb_typeof(subscription) = 'object'),
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index web_push_subscriptions_user_id_idx on public.web_push_subscriptions(user_id);

create table public.finance_notification_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_key text not null,
  last_sent_on date not null,
  primary key (user_id, alert_key)
);

alter table public.finance_notification_preferences enable row level security;
alter table public.web_push_subscriptions enable row level security;
alter table public.finance_notification_deliveries enable row level security;

revoke all on public.finance_notification_preferences from public, anon;
revoke all on public.web_push_subscriptions from public, anon, authenticated;
revoke all on public.finance_notification_deliveries from public, anon, authenticated;
grant select, insert, update, delete on public.finance_notification_preferences to authenticated;

create policy "Users manage own finance notification preferences"
  on public.finance_notification_preferences for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create or replace function public.set_notification_updated_at()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at = now(); return new; end; $$;
create trigger finance_notification_preferences_updated_at
  before update on public.finance_notification_preferences
  for each row execute function public.set_notification_updated_at();
create trigger web_push_subscriptions_updated_at
  before update on public.web_push_subscriptions
  for each row execute function public.set_notification_updated_at();

-- A random secret stays inside Vault and authenticates the scheduled Edge Function call.
do $vault$
begin
  if not exists (select 1 from vault.secrets where name = 'tuudo_push_cron_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'tuudo_push_cron_secret',
      'Authenticates the scheduled TUUDO due-reminder job'
    );
  end if;
end;
$vault$;

create or replace function public.verify_push_cron_token(candidate text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select coalesce(
    candidate <> '' and candidate = (
      select decrypted_secret from vault.decrypted_secrets where name = 'tuudo_push_cron_secret'
    ),
    false
  );
$$;
revoke all on function public.verify_push_cron_token(text) from public, anon, authenticated;
grant execute on function public.verify_push_cron_token(text) to service_role;

do $schedule$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname = 'tuudo-due-push-reminders';
  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;
  perform cron.schedule(
    'tuudo-due-push-reminders',
    '0 11 * * *',
    $job$
      select net.http_post(
        url := 'https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/due-reminders',
        headers := jsonb_build_object(
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tuudo_push_cron_secret'),
          'Content-Type', 'application/json'
        ),
        body := jsonb_build_object('date', to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')),
        timeout_milliseconds := 10000
      );
    $job$
  );
end;
$schedule$;
