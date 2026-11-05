create table public.english_study (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version smallint not null default 1 check (schema_version = 1),
  state jsonb not null default '{"started":false,"focus":"both","level":"new","dailyMinutes":10,"completedLessonIds":[],"knownPhraseIds":[],"studyDates":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint english_study_state_shape check (
    jsonb_typeof(state) = 'object'
    and state ?& array['started','focus','level','dailyMinutes','completedLessonIds','knownPhraseIds','studyDates']
    and jsonb_typeof(state->'started') = 'boolean'
    and coalesce((state->>'focus') = any(array['both','personal','work']::text[]), false)
    and coalesce((state->>'level') = any(array['new','basic']::text[]), false)
    and coalesce(state->'dailyMinutes' in ('5'::jsonb,'10'::jsonb,'15'::jsonb), false)
    and jsonb_typeof(state->'completedLessonIds') = 'array'
    and jsonb_typeof(state->'knownPhraseIds') = 'array'
    and jsonb_typeof(state->'studyDates') = 'array'
  )
);

alter table public.english_study enable row level security;
revoke all on public.english_study from public, anon, authenticated;
grant select, insert, update, delete on public.english_study to authenticated;
create policy english_study_select_own on public.english_study for select to authenticated
  using ((select auth.uid()) = user_id);
create policy english_study_insert_own on public.english_study for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy english_study_update_own on public.english_study for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy english_study_delete_own on public.english_study for delete to authenticated
  using ((select auth.uid()) = user_id);

-- The backup RPC already replaces this state; allow that replacement under RLS.
grant delete on public.shift_planner_state to authenticated;
create policy shift_planner_state_delete_own on public.shift_planner_state for delete to authenticated
  using ((select auth.uid()) = user_id);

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
  v_english jsonb := p_backup #> '{tables,english_study}';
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

  if v_english is not null and v_english <> 'null'::jsonb then
    v_state := v_english->'state';
    if jsonb_typeof(v_english) is distinct from 'object'
      or v_english->>'schema_version' is distinct from '1'
      or jsonb_typeof(v_state) is distinct from 'object'
      or not (v_state ?& array['started','focus','level','dailyMinutes','completedLessonIds','knownPhraseIds','studyDates'])
      or jsonb_typeof(v_state->'started') is distinct from 'boolean'
      or not coalesce((v_state->>'focus') = any(array['both','personal','work']::text[]), false)
      or not coalesce((v_state->>'level') = any(array['new','basic']::text[]), false)
      or not coalesce(v_state->'dailyMinutes' in ('5'::jsonb,'10'::jsonb,'15'::jsonb), false)
      or jsonb_typeof(v_state->'completedLessonIds') is distinct from 'array'
      or jsonb_typeof(v_state->'knownPhraseIds') is distinct from 'array'
      or jsonb_typeof(v_state->'studyDates') is distinct from 'array'
    then raise exception 'Invalid TUUDO English study backup'; end if;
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
    values(v_user_id,1,v_shift->'state',coalesce((v_shift->>'updated_at')::timestamptz,now()));
  end if;

  delete from public.english_study where user_id = v_user_id;
  if v_english is not null and v_english <> 'null'::jsonb then
    insert into public.english_study(user_id,schema_version,state,updated_at)
    values(v_user_id,1,v_english->'state',coalesce((v_english->>'updated_at')::timestamptz,now()));
  end if;
  return v_result;
end;
$$;

revoke all on function public.restore_tuudo_app_backup(jsonb, boolean, smallint, boolean) from public, anon;
grant execute on function public.restore_tuudo_app_backup(jsonb, boolean, smallint, boolean) to authenticated;
