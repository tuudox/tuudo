create table public.training_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade unique,
  schema_version smallint not null default 1 check (schema_version = 1),
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.training_plans enable row level security;
revoke all on table public.training_plans from anon, authenticated;
grant select, insert, update, delete on table public.training_plans to authenticated;
create policy training_plans_select_own on public.training_plans for select to authenticated using ((select auth.uid()) = user_id);
create policy training_plans_insert_own on public.training_plans for insert to authenticated with check ((select auth.uid()) = user_id);
create policy training_plans_update_own on public.training_plans for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy training_plans_delete_own on public.training_plans for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.replace_tuudo_app_backup(p_backup jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_tables jsonb;
  v_tasks jsonb;
  v_budgets jsonb;
  v_finance jsonb;
  v_preferences jsonb;
  v_training_plans jsonb;
  v_task_count integer;
  v_budget_count integer;
  v_training_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_backup is null
     or jsonb_typeof(p_backup) is distinct from 'object'
     or p_backup->>'format' is distinct from 'tuudo.app.backup'
     or p_backup->>'version' is distinct from '1'
     or jsonb_typeof(p_backup->'tables') is distinct from 'object' then
    raise exception 'Invalid TUUDO backup';
  end if;

  v_tables := p_backup->'tables';
  v_tasks := v_tables->'tasks';
  v_budgets := v_tables->'category_budgets';
  v_finance := v_tables->'finance_snapshot';
  v_training_plans := coalesce(v_tables->'training_plans', '[]'::jsonb);
  v_preferences := coalesce(v_tables->'finance_notification_preferences',
    jsonb_build_object('days_ahead', 14, 'excluded_account_ids', '[]'::jsonb, 'excluded_card_ids', '[]'::jsonb, 'updated_at', now()));

  if not (v_tables ? 'tasks') or not (v_tables ? 'category_budgets') or not (v_tables ? 'finance_snapshot')
     or jsonb_typeof(v_tasks) is distinct from 'array'
     or jsonb_typeof(v_budgets) is distinct from 'array'
     or jsonb_typeof(v_training_plans) is distinct from 'array'
     or jsonb_array_length(v_training_plans) > 1
     or (v_finance is not null and v_finance <> 'null'::jsonb and jsonb_typeof(v_finance) <> 'object') then
    raise exception 'Invalid TUUDO backup tables';
  end if;
  if jsonb_typeof(v_preferences) is distinct from 'object'
     or (v_preferences->>'days_ahead')::integer not in (3, 7, 14, 30)
     or jsonb_typeof(v_preferences->'excluded_account_ids') is distinct from 'array'
     or jsonb_typeof(v_preferences->'excluded_card_ids') is distinct from 'array'
     or exists (select 1 from jsonb_array_elements(v_preferences->'excluded_account_ids') as entry(value)
       where jsonb_typeof(entry.value) is distinct from 'string' or length(entry.value #>> '{}') > 200)
     or exists (select 1 from jsonb_array_elements(v_preferences->'excluded_card_ids') as entry(value)
       where jsonb_typeof(entry.value) is distinct from 'string' or length(entry.value #>> '{}') > 200) then
    raise exception 'Invalid TUUDO notification preferences';
  end if;
  if jsonb_array_length(v_tasks) > 50000 or jsonb_array_length(v_budgets) > 50000 then
    raise exception 'TUUDO backup row limit exceeded';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_training_plans) as plan(value)
    where jsonb_typeof(plan.value->'state'->'profile') is distinct from 'object'
       or jsonb_typeof(plan.value->'state'->'days') is distinct from 'array'
       or plan.value->'state'->>'schema_version' is distinct from '1'
       or jsonb_array_length(plan.value->'state'->'days') not between 2 and 6
       or coalesce(plan.value->'state'->'profile'->>'frequency', '') !~ '^[2-6]$'
       or jsonb_array_length(plan.value->'state'->'days') <> (plan.value->'state'->'profile'->>'frequency')::integer
  ) then raise exception 'Invalid TUUDO training plan state'; end if;
  if exists (
    select 1 from jsonb_array_elements(v_training_plans) as plan(value)
    where jsonb_typeof(plan.value) is distinct from 'object'
       or plan.value->>'schema_version' is distinct from '1'
       or jsonb_typeof(plan.value->'state') is distinct from 'object'
       or coalesce(plan.value->>'updated_at','') = ''
  ) then raise exception 'Invalid TUUDO training plan'; end if;

  delete from public.tasks where user_id = v_user_id;
  delete from public.category_budgets where user_id = v_user_id;
  delete from public.finance_snapshots where user_id = v_user_id;
  delete from public.finance_notification_preferences where user_id = v_user_id;
  delete from public.training_plans where user_id = v_user_id;

  insert into public.tasks (id, user_id, title, done, version, created_at, updated_at)
  select x.id, v_user_id, x.title, x.done, x.version, x.created_at, x.updated_at
  from jsonb_to_recordset(v_tasks) as x(id uuid, title text, done boolean, version integer, created_at timestamptz, updated_at timestamptz);
  get diagnostics v_task_count = row_count;

  insert into public.category_budgets (id, user_id, month, category, limit_cents, created_at, updated_at)
  select x.id, v_user_id, x.month, x.category, x.limit_cents, x.created_at, x.updated_at
  from jsonb_to_recordset(v_budgets) as x(id uuid, month date, category text, limit_cents bigint, created_at timestamptz, updated_at timestamptz);
  get diagnostics v_budget_count = row_count;

  if v_finance is not null and v_finance <> 'null'::jsonb then
    if (v_finance->>'schema_version')::integer <> 1 or jsonb_typeof(v_finance->'state') <> 'object' then raise exception 'Invalid finance data in TUUDO backup'; end if;
    insert into public.finance_snapshots (user_id, schema_version, state, updated_at)
    values (v_user_id, 1, v_finance->'state', (v_finance->>'updated_at')::timestamptz);
  end if;

  insert into public.finance_notification_preferences (user_id, days_ahead, excluded_account_ids, excluded_card_ids, updated_at)
  values (v_user_id, (v_preferences->>'days_ahead')::smallint,
    array(select jsonb_array_elements_text(v_preferences->'excluded_account_ids')),
    array(select jsonb_array_elements_text(v_preferences->'excluded_card_ids')),
    coalesce((v_preferences->>'updated_at')::timestamptz, now()));

  insert into public.training_plans (id, user_id, schema_version, state, created_at, updated_at)
  select x.id, v_user_id, 1, x.state, coalesce(x.created_at, now()), x.updated_at
  from jsonb_to_recordset(v_training_plans) as x(id uuid, schema_version integer, state jsonb, created_at timestamptz, updated_at timestamptz);
  get diagnostics v_training_count = row_count;

  return jsonb_build_object('tasks', v_task_count, 'category_budgets', v_budget_count,
    'finance_snapshot', (v_finance is not null and v_finance <> 'null'::jsonb),
    'finance_notification_preferences', true, 'training_plans', v_training_count);
end;
$$;

revoke all on function public.replace_tuudo_app_backup(jsonb) from public, anon;
grant execute on function public.replace_tuudo_app_backup(jsonb) to authenticated;
