create table public.shift_planner_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version integer not null default 1 check (version > 0),
  state jsonb not null default '{"profiles":[],"types":[],"rules":[],"events":[],"overrides":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shift_planner_state_shape check (
    jsonb_typeof(state) = 'object'
    and state ?& array['profiles','types','rules','events','overrides']
    and jsonb_typeof(state->'profiles') = 'array'
    and jsonb_typeof(state->'types') = 'array'
    and jsonb_typeof(state->'rules') = 'array'
    and jsonb_typeof(state->'events') = 'array'
    and jsonb_typeof(state->'overrides') = 'array'
  )
);

alter table public.shift_planner_state enable row level security;
revoke all on public.shift_planner_state from public, anon, authenticated;
grant select, insert, update on public.shift_planner_state to authenticated;

create policy shift_planner_state_select_own
  on public.shift_planner_state for select to authenticated
  using ((select auth.uid()) = user_id);
create policy shift_planner_state_insert_own
  on public.shift_planner_state for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy shift_planner_state_update_own
  on public.shift_planner_state for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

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
  v_user_id uuid := auth.uid();
  v_shift jsonb := p_backup #> '{tables,shift_planner_state}';
  v_state jsonb;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if v_shift is not null and v_shift <> 'null'::jsonb then
    v_state := v_shift->'state';
    if jsonb_typeof(v_shift) is distinct from 'object'
      or jsonb_typeof(v_state) is distinct from 'object'
      or not (v_state ?& array['profiles','types','rules','events','overrides'])
      or jsonb_typeof(v_state->'profiles') is distinct from 'array'
      or jsonb_typeof(v_state->'types') is distinct from 'array'
      or jsonb_typeof(v_state->'rules') is distinct from 'array'
      or jsonb_typeof(v_state->'events') is distinct from 'array'
      or jsonb_typeof(v_state->'overrides') is distinct from 'array'
    then raise exception 'Invalid TUUDO shift schedule backup'; end if;
  end if;
  v_result := public.replace_tuudo_app_backup(p_backup);
  perform public.replace_tuudo_budget_alert_preferences(
    p_budget_alerts_enabled,
    p_budget_alert_threshold,
    p_budget_telegram_enabled
  );
  delete from public.shift_planner_state where user_id = v_user_id;
  if v_shift is not null and v_shift <> 'null'::jsonb then
    insert into public.shift_planner_state(user_id,version,state,updated_at)
    values(v_user_id,1,v_state,coalesce((v_shift->>'updated_at')::timestamptz,now()));
  end if;
  return v_result;
end;
$$;

revoke all on function public.restore_tuudo_app_backup(jsonb, boolean, smallint, boolean) from public, anon;
grant execute on function public.restore_tuudo_app_backup(jsonb, boolean, smallint, boolean) to authenticated;
