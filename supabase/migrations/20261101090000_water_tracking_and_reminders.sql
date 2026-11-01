create table public.water_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  target_ml integer not null default 2000 check (target_ml between 250 and 10000),
  interval_minutes smallint not null default 60 check (interval_minutes in (30,45,60,90,120,180)),
  start_time time not null default '08:00',
  end_time time not null default '21:00',
  updated_at timestamptz not null default now(),
  check (start_time < end_time)
);

create table public.water_intakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_ml integer not null check (amount_ml between 50 and 2000),
  consumed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index water_intakes_user_consumed_idx on public.water_intakes(user_id, consumed_at desc);

create table public.water_reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  slot_number integer not null check (slot_number >= 0),
  created_at timestamptz not null default now(),
  primary key(user_id,local_date,slot_number)
);

alter table public.water_preferences enable row level security;
alter table public.water_intakes enable row level security;
alter table public.water_reminder_deliveries enable row level security;
revoke all on public.water_preferences,public.water_intakes,public.water_reminder_deliveries from public,anon;
revoke all on public.water_reminder_deliveries from authenticated;
grant select,insert,update,delete on public.water_preferences to authenticated;
grant select,insert,delete on public.water_intakes to authenticated;
grant all on public.water_reminder_deliveries to service_role;
create policy water_preferences_self on public.water_preferences for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy water_intakes_self on public.water_intakes for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy water_reminder_deliveries_service on public.water_reminder_deliveries for all to service_role using(true) with check(true);

create or replace function public.dispatch_water_reminders()
returns void language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.water_preferences p join public.web_push_subscriptions s on s.user_id=p.user_id where p.enabled) then
    perform net.http_post(
      url:='https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/water-reminders',
      headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='tuudo_push_cron_secret'),'Content-Type','application/json'),
      body:='{}'::jsonb,timeout_milliseconds:=10000);
  end if;
end;
$$;
revoke all on function public.dispatch_water_reminders() from public,anon,authenticated;
grant execute on function public.dispatch_water_reminders() to postgres,service_role;
do $job$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname='tuudo-water-reminders';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule('tuudo-water-reminders','*/15 * * * *','select public.dispatch_water_reminders()');
  select jobid into existing_job_id from cron.job where jobname='tuudo-water-reminder-cleanup';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule('tuudo-water-reminder-cleanup','43 4 * * *', $$delete from public.water_reminder_deliveries where local_date < (now() at time zone 'America/Sao_Paulo')::date - 35$$);
end;
$job$;
