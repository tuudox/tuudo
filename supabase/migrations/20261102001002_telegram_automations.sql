create table public.telegram_water_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.telegram_water_preferences enable row level security;
revoke all on public.telegram_water_preferences from public, anon;
grant select, insert, update on public.telegram_water_preferences to authenticated;
create policy telegram_water_preferences_select_own on public.telegram_water_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy telegram_water_preferences_insert_own on public.telegram_water_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy telegram_water_preferences_update_own on public.telegram_water_preferences
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table public.telegram_water_reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  slot_number integer not null check (slot_number >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, local_date, slot_number)
);
alter table public.telegram_water_reminder_deliveries enable row level security;
revoke all on public.telegram_water_reminder_deliveries from public, anon, authenticated;
grant all on public.telegram_water_reminder_deliveries to service_role;
create policy telegram_water_reminder_deliveries_service_role on public.telegram_water_reminder_deliveries
  for all to service_role using (true) with check (true);

create table public.telegram_water_action_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  callback_id text not null check (length(callback_id) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (user_id, callback_id)
);
alter table public.telegram_water_action_claims enable row level security;
revoke all on public.telegram_water_action_claims from public, anon, authenticated;
grant all on public.telegram_water_action_claims to service_role;
create policy telegram_water_action_claims_service_role on public.telegram_water_action_claims
  for all to service_role using (true) with check (true);

create table public.telegram_budget_alert_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  currency text not null check (currency in ('BRL', 'USD')),
  category text not null check (length(category) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, month, currency, category)
);
alter table public.telegram_budget_alert_deliveries enable row level security;
revoke all on public.telegram_budget_alert_deliveries from public, anon, authenticated;
grant all on public.telegram_budget_alert_deliveries to service_role;
create policy telegram_budget_alert_deliveries_service_role on public.telegram_budget_alert_deliveries
  for all to service_role using (true) with check (true);

create or replace function public.dispatch_water_reminders()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.water_preferences p
    where p.enabled or exists (select 1 from public.telegram_water_preferences t where t.user_id = p.user_id and t.enabled)
  ) then
    perform net.http_post(
      url := 'https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/water-reminders',
      headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tuudo_push_cron_secret'), 'Content-Type', 'application/json'),
      body := '{}'::jsonb, timeout_milliseconds := 10000
    );
  end if;
end;
$$;
revoke all on function public.dispatch_water_reminders() from public, anon, authenticated;
grant execute on function public.dispatch_water_reminders() to postgres, service_role;

do $cleanup$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname = 'tuudo-telegram-water-cleanup';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule('tuudo-telegram-water-cleanup', '17 4 * * *', $$
    do $job$ begin
      delete from public.telegram_water_reminder_deliveries where local_date < (now() at time zone 'America/Sao_Paulo')::date - 35;
      delete from public.telegram_water_action_claims where created_at < now() - interval '35 days';
    end $job$;
  $$);
end;
$cleanup$;
