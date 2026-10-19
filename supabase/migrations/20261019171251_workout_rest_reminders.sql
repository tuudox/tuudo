create table public.workout_reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null check(length(event_key) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key(user_id,event_key)
);
alter table public.workout_reminder_deliveries enable row level security;
revoke all on public.workout_reminder_deliveries from public,anon,authenticated;
grant all on public.workout_reminder_deliveries to service_role;
create policy workout_reminders_service on public.workout_reminder_deliveries for all to service_role using(true) with check(true);

create or replace function public.dispatch_workout_rest_reminders()
returns void language plpgsql security definer set search_path='' as $$
begin
  if exists (
    select 1 from public.training_plans p
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.state->'sessions')='array' then p.state->'sessions' else '[]'::jsonb end) s
    where p.state->>'workoutReminders'='true'
      and s->>'finishedAt' is null and s->>'pausedRestSeconds' is null
      and length(s->>'id') between 1 and 80
      and (case when jsonb_typeof(s->'restUntil')='number' then (s->>'restUntil')::numeric else null end) between extract(epoch from now()-interval '2 minutes')*1000 and extract(epoch from now())*1000
      and exists(select 1 from public.web_push_subscriptions w where w.user_id=p.user_id)
      and not exists(select 1 from public.workout_reminder_deliveries d where d.user_id=p.user_id and d.event_key=concat(s->>'id',':',s->>'restUntil'))
  ) then
    perform net.http_post(
      url:='https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/workout-reminders',
      headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='tuudo_push_cron_secret'),'Content-Type','application/json'),
      body:='{}'::jsonb,timeout_milliseconds:=10000);
  end if;
end;
$$;
revoke all on function public.dispatch_workout_rest_reminders() from public,anon,authenticated;
grant execute on function public.dispatch_workout_rest_reminders() to postgres,service_role;
select cron.schedule('tuudo-workout-rest-reminders','10 seconds','select public.dispatch_workout_rest_reminders()');
select cron.schedule('tuudo-workout-delivery-cleanup','17 3 * * *',$$delete from public.workout_reminder_deliveries where created_at<now()-interval '7 days';delete from cron.job_run_details where jobid in(select jobid from cron.job where jobname='tuudo-workout-rest-reminders') and end_time<now()-interval '2 days'$$);
