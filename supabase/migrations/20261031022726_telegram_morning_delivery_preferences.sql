create table if not exists public.telegram_morning_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  weekdays smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  delivery_hour smallint not null default 7 check (delivery_hour between 6 and 22),
  delivery_minute smallint not null default 0 check (delivery_minute in (0,15,30,45)),
  updated_at timestamptz not null default now(),
  constraint telegram_morning_weekdays_valid check (
    cardinality(weekdays) between 1 and 7 and weekdays <@ array[0,1,2,3,4,5,6]::smallint[]
  )
);

alter table public.telegram_morning_preferences enable row level security;
revoke all on public.telegram_morning_preferences from public, anon;
grant select, insert, update on public.telegram_morning_preferences to authenticated;
create policy telegram_morning_preferences_select_own on public.telegram_morning_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy telegram_morning_preferences_insert_own on public.telegram_morning_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy telegram_morning_preferences_update_own on public.telegram_morning_preferences
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

insert into public.telegram_morning_preferences(user_id)
select user_id from public.telegram_connections
on conflict (user_id) do nothing;

do $schedule$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname = 'tuudo-morning-telegram-agenda-summary';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule(
    'tuudo-morning-telegram-agenda-summary',
    '*/15 * * * *',
    $job$
      select net.http_post(
        url := 'https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/morning-agenda-summary',
        headers := jsonb_build_object(
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tuudo_push_cron_secret'),
          'Content-Type', 'application/json'
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 120000
      );
    $job$
  );
end;
$schedule$;
