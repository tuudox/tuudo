create or replace function public.restore_tuudo_app_backup(
  p_backup jsonb,
  p_budget_alerts_enabled boolean,
  p_budget_alert_threshold smallint,
  p_budget_telegram_enabled boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  -- Both nested functions run in this RPC's transaction. Any error rolls back
  -- the backup replacement and the notification preferences together.
  v_result := public.replace_tuudo_app_backup(p_backup);
  perform public.replace_tuudo_budget_alert_preferences(
    p_budget_alerts_enabled,
    p_budget_alert_threshold,
    p_budget_telegram_enabled
  );
  return v_result;
end;
$$;

revoke all on function public.restore_tuudo_app_backup(jsonb, boolean, smallint, boolean) from public, anon;
grant execute on function public.restore_tuudo_app_backup(jsonb, boolean, smallint, boolean) to authenticated;

create table public.workout_ai_generation_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count smallint not null check (request_count between 1 and 4)
);

alter table public.workout_ai_generation_limits enable row level security;
revoke all on table public.workout_ai_generation_limits from public, anon, authenticated;

create or replace function public.claim_workout_ai_generation()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_allowed boolean := false;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.workout_ai_generation_limits as limits(user_id, window_started_at, request_count)
  values (v_user_id, now(), 1)
  on conflict (user_id) do update set
    window_started_at = case
      when limits.window_started_at <= now() - interval '1 hour' then now()
      else limits.window_started_at
    end,
    request_count = case
      when limits.window_started_at <= now() - interval '1 hour' then 1
      else limits.request_count + 1
    end
  where limits.window_started_at <= now() - interval '1 hour'
     or limits.request_count < 4
  returning true into v_allowed;

  return coalesce(v_allowed, false);
end;
$$;

revoke all on function public.claim_workout_ai_generation() from public, anon;
grant execute on function public.claim_workout_ai_generation() to authenticated;
