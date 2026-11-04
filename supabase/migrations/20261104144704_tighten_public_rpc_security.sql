-- Keep privileged implementations outside the PostgREST-exposed public schema.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;

alter function public.get_study_leaderboard(text) set schema private;
alter function private.get_study_leaderboard(text) rename to get_study_leaderboard_internal;
revoke all on function private.get_study_leaderboard_internal(text) from public, anon, authenticated;
grant execute on function private.get_study_leaderboard_internal(text) to anon, authenticated;

create function public.get_study_leaderboard(p_subject text)
returns table(nickname text, points numeric, phases integer, accuracy numeric)
language sql stable security invoker set search_path = '' as $$
  select * from private.get_study_leaderboard_internal(p_subject);
$$;
revoke all on function public.get_study_leaderboard(text) from public;
grant execute on function public.get_study_leaderboard(text) to anon, authenticated;

alter function public.claim_workout_ai_generation() set schema private;
alter function private.claim_workout_ai_generation() rename to claim_workout_ai_generation_internal;
revoke all on function private.claim_workout_ai_generation_internal() from public, anon, authenticated;
grant execute on function private.claim_workout_ai_generation_internal() to authenticated;

create function public.claim_workout_ai_generation()
returns boolean
language sql security invoker set search_path = '' as $$
  select private.claim_workout_ai_generation_internal();
$$;
revoke all on function public.claim_workout_ai_generation() from public, anon;
grant execute on function public.claim_workout_ai_generation() to authenticated;

-- This function updates one row protected by both explicit grants and owner RLS.
-- SECURITY INVOKER removes the need for privileged execution.
create or replace function public.replace_tuudo_budget_alert_preferences(
  p_enabled boolean,
  p_threshold smallint,
  p_telegram_enabled boolean default false
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_enabled is null or p_telegram_enabled is null or p_threshold not in (80, 90, 100) then
    raise exception 'Invalid budget alert preferences';
  end if;
  insert into public.finance_notification_preferences(user_id, budget_alerts_enabled, budget_alert_threshold, budget_telegram_enabled)
  values (v_user_id, p_enabled, p_threshold, p_telegram_enabled)
  on conflict (user_id) do update set
    budget_alerts_enabled = excluded.budget_alerts_enabled,
    budget_alert_threshold = excluded.budget_alert_threshold,
    budget_telegram_enabled = excluded.budget_telegram_enabled;
end;
$$;
revoke all on function public.replace_tuudo_budget_alert_preferences(boolean, smallint, boolean) from public, anon;
grant execute on function public.replace_tuudo_budget_alert_preferences(boolean, smallint, boolean) to authenticated;

-- These tables intentionally expose no rows through the Data API.
create policy "No direct access to study phase attempts"
  on public.study_phase_attempts for all to anon, authenticated
  using (false) with check (false);
create policy "No direct access to pending Telegram actions"
  on public.telegram_pending_actions for all to anon, authenticated
  using (false) with check (false);
create policy "No direct access to workout generation limits"
  on public.workout_ai_generation_limits for all to anon, authenticated
  using (false) with check (false);
