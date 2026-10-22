create or replace function public.append_telegram_expense(p_user_id uuid, p_movement jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_state jsonb;
  v_account_id text;
  v_role text;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
    ''
  );
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if jsonb_typeof(p_movement) <> 'object'
    or coalesce(p_movement->>'type','') <> 'despesa'
    or coalesce(p_movement->>'status','') not in ('pago','pendente')
    or coalesce(p_movement->>'id','') = ''
    or coalesce(p_movement->>'title','') = '' or length(p_movement->>'title') > 120
    or coalesce(p_movement->>'category','') = ''
    or coalesce(p_movement->>'accountId','') = ''
    or coalesce(p_movement->>'date','') !~ '^\d{4}-\d{2}-\d{2}$'
    or coalesce(p_movement->>'cents','') !~ '^[1-9]\d{0,9}$'
    or coalesce(p_movement->>'notes','') <> '' and length(p_movement->>'notes') > 500
  then raise exception 'Invalid expense'; end if;
  v_account_id := p_movement->>'accountId';
  select state into v_state from public.finance_snapshots where user_id = p_user_id for update;
  if v_state is null then raise exception 'Finance profile not found'; end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(v_state->'accounts','[]'::jsonb)) a
    where a->>'id' = v_account_id and a->>'currency' = 'BRL'
      and lower(coalesce(a->>'archived','false')) = 'false'
  ) then raise exception 'Invalid account'; end if;
  update public.finance_snapshots
  set state = jsonb_set(v_state, '{movements}', coalesce(v_state->'movements','[]'::jsonb) || jsonb_build_array(p_movement), true), updated_at = now()
  where user_id = p_user_id;
end;
$$;
revoke all on function public.append_telegram_expense(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.append_telegram_expense(uuid,jsonb) to service_role;
