alter table public.category_budgets
  add column if not exists currency text not null default 'BRL'
  check (currency in ('BRL', 'USD'));

alter table public.category_budgets
  drop constraint if exists category_budgets_user_id_month_category_key;

alter table public.category_budgets
  add constraint category_budgets_user_month_currency_category_key
  unique (user_id, month, currency, category);

create or replace function public.replace_tuudo_offshore_backup(p_state jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_state is null
     or jsonb_typeof(p_state) is distinct from 'object'
     or jsonb_typeof(p_state->'cycles') is distinct from 'array'
     or jsonb_typeof(p_state->'courses') is distinct from 'array'
     or jsonb_typeof(p_state->'overtime') is distinct from 'array'
     or jsonb_array_length(p_state->'cycles') > 10000
     or jsonb_array_length(p_state->'courses') > 10000
     or jsonb_array_length(p_state->'overtime') > 10000 then
    raise exception 'Invalid TUUDO offshore backup';
  end if;
  if exists (select 1 from jsonb_array_elements(p_state->'cycles') entry(value)
    where jsonb_typeof(entry.value) is distinct from 'object'
       or coalesce(entry.value->>'platform','') !~ '[^[:space:]]'
       or coalesce(entry.value->>'embarkDate','') !~ '^\d{4}-\d{2}-\d{2}$'
       or coalesce(entry.value->>'disembarkDate','') <> '' and entry.value->>'disembarkDate' !~ '^\d{4}-\d{2}-\d{2}$'
       or case when entry.value->>'embarkDate' ~ '^\d{4}-\d{2}-\d{2}$' then (entry.value->>'embarkDate')::date is null else false end
       or case when entry.value->>'disembarkDate' ~ '^\d{4}-\d{2}-\d{2}$' then (entry.value->>'disembarkDate')::date is null else false end
       or case when entry.value->>'embarkDate' ~ '^\d{4}-\d{2}-\d{2}$' and entry.value->>'disembarkDate' ~ '^\d{4}-\d{2}-\d{2}$'
          then (entry.value->>'disembarkDate')::date < (entry.value->>'embarkDate')::date else false end)
     or exists (select 1 from jsonb_array_elements(p_state->'cycles') entry(value) group by entry.value->>'id' having count(*) > 1) then
    raise exception 'Invalid TUUDO offshore cycle';
  end if;
  if exists (select 1 from jsonb_array_elements(p_state->'courses') entry(value)
    where jsonb_typeof(entry.value) is distinct from 'object'
       or coalesce(entry.value->>'name','') !~ '[^[:space:]]'
       or coalesce(entry.value->>'expiryDate','') !~ '^\d{4}-\d{2}-\d{2}$'
       or coalesce(entry.value->>'issueDate','') <> '' and entry.value->>'issueDate' !~ '^\d{4}-\d{2}-\d{2}$'
       or case when entry.value->>'expiryDate' ~ '^\d{4}-\d{2}-\d{2}$' then (entry.value->>'expiryDate')::date is null else false end
       or case when entry.value->>'issueDate' ~ '^\d{4}-\d{2}-\d{2}$' then (entry.value->>'issueDate')::date is null else false end
       or case when entry.value->>'expiryDate' ~ '^\d{4}-\d{2}-\d{2}$' and entry.value->>'issueDate' ~ '^\d{4}-\d{2}-\d{2}$'
          then (entry.value->>'issueDate')::date > (entry.value->>'expiryDate')::date else false end)
     or exists (select 1 from jsonb_array_elements(p_state->'courses') entry(value) group by entry.value->>'id' having count(*) > 1) then
    raise exception 'Invalid TUUDO offshore course';
  end if;
  if exists (select 1 from jsonb_array_elements(p_state->'overtime') entry(value)
    where jsonb_typeof(entry.value) is distinct from 'object'
       or coalesce(entry.value->>'date','') !~ '^\d{4}-\d{2}-\d{2}$'
       or case when entry.value->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then (entry.value->>'date')::date is null else false end
       or coalesce(entry.value->>'hours','') !~ '^\d+(\.\d+)?$'
       or case when entry.value->>'hours' ~ '^\d+(\.\d+)?$' then (entry.value->>'hours')::numeric <= 0 or (entry.value->>'hours')::numeric > 1000 else false end)
     or exists (select 1 from jsonb_array_elements(p_state->'overtime') entry(value) group by entry.value->>'id' having count(*) > 1) then
    raise exception 'Invalid TUUDO offshore overtime';
  end if;
  insert into public.offshore_tracking(user_id, schema_version, state)
  values (v_user_id, 1, p_state)
  on conflict (user_id) do update set schema_version = 1, state = excluded.state;
end;
$$;
revoke all on function public.replace_tuudo_offshore_backup(jsonb) from public, anon;
grant execute on function public.replace_tuudo_offshore_backup(jsonb) to authenticated;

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
  v_agenda jsonb;
  v_offshore jsonb;
  v_task_count integer;
  v_budget_count integer;
  v_training_count integer;
  v_agenda_count integer;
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
  v_agenda := coalesce(v_tables->'agenda_events', '[]'::jsonb);
  v_offshore := v_tables->'offshore_snapshot';
  v_preferences := coalesce(v_tables->'finance_notification_preferences',
    jsonb_build_object('days_ahead', 14, 'excluded_account_ids', '[]'::jsonb, 'excluded_card_ids', '[]'::jsonb, 'updated_at', now()));

  if not (v_tables ? 'tasks') or not (v_tables ? 'category_budgets') or not (v_tables ? 'finance_snapshot')
     or jsonb_typeof(v_tasks) is distinct from 'array'
     or jsonb_typeof(v_budgets) is distinct from 'array'
     or jsonb_typeof(v_training_plans) is distinct from 'array'
     or jsonb_typeof(v_agenda) is distinct from 'array'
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
    select 1 from jsonb_array_elements(v_budgets) as budget(value)
    where coalesce(budget.value->>'currency', 'BRL') not in ('BRL', 'USD')
       or coalesce(budget.value->>'category', '') !~ '^.{1,120}$'
       or coalesce(budget.value->>'limit_cents', '') !~ '^\d+$'
  ) then raise exception 'Invalid TUUDO category budget'; end if;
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

  insert into public.category_budgets (id, user_id, month, currency, category, limit_cents, created_at, updated_at)
  select x.id, v_user_id, x.month, coalesce(x.currency, 'BRL'), x.category, x.limit_cents, x.created_at, x.updated_at
  from jsonb_to_recordset(v_budgets) as x(id uuid, month date, currency text, category text, limit_cents bigint, created_at timestamptz, updated_at timestamptz);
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

  -- Keep every user-data group inside this RPC transaction. Any validation or write
  -- failure in agenda or offshore tracking rolls back the finance and task changes too.
  v_agenda_count := public.replace_tuudo_agenda_backup(v_agenda);
  if v_tables ? 'offshore_snapshot' then
    if v_offshore is not null and v_offshore <> 'null'::jsonb
       and (v_offshore->>'schema_version') is distinct from '1' then
      raise exception 'Invalid TUUDO offshore backup';
    end if;
    perform public.replace_tuudo_offshore_backup(coalesce(v_offshore->'state', jsonb_build_object('cycles','[]'::jsonb,'courses','[]'::jsonb,'overtime','[]'::jsonb)));
  end if;

  return jsonb_build_object('tasks', v_task_count, 'category_budgets', v_budget_count,
    'finance_snapshot', (v_finance is not null and v_finance <> 'null'::jsonb),
    'finance_notification_preferences', true, 'training_plans', v_training_count,
    'agenda_events', v_agenda_count, 'offshore_snapshot', (v_tables ? 'offshore_snapshot'));
end;
$$;

revoke all on function public.replace_tuudo_app_backup(jsonb) from public, anon;
grant execute on function public.replace_tuudo_app_backup(jsonb) to authenticated;
