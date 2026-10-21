create or replace function public.append_telegram_card_charge(p_user_id uuid, p_charge jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_state jsonb;
  v_card_id text;
  v_charge_id text;
  v_cents text;
  v_date text;
  v_month text;
  v_role text;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
    ''
  );
  if v_role <> 'service_role' then
    raise exception 'Not authorized';
  end if;
  if jsonb_typeof(p_charge) <> 'object'
    or coalesce(p_charge->>'id','') = ''
    or coalesce(p_charge->>'purchaseId','') = ''
    or coalesce(p_charge->>'title','') = '' or length(p_charge->>'title') > 120
    or coalesce(p_charge->>'category','') = ''
    or coalesce(p_charge->>'installment','') <> '1'
    or coalesce(p_charge->>'installments','') <> '1'
    or coalesce(p_charge->>'status','') <> 'aberta'
  then raise exception 'Invalid card purchase'; end if;
  v_card_id := p_charge->>'cardId';
  v_charge_id := p_charge->>'id';
  v_cents := p_charge->>'cents';
  v_date := p_charge->>'date';
  v_month := p_charge->>'month';
  if coalesce(v_card_id,'') = ''
    or coalesce(v_cents,'') !~ '^[1-9]\d{0,10}$'
    or coalesce(v_date,'') !~ '^\d{4}-\d{2}-\d{2}$'
    or coalesce(v_month,'') !~ '^\d{4}-(0[1-9]|1[0-2])$'
    or v_month < left(v_date, 7)
  then raise exception 'Invalid card purchase'; end if;

  select state into v_state from public.finance_snapshots where user_id = p_user_id for update;
  if v_state is null then raise exception 'Finance profile not found'; end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(v_state->'cards','[]'::jsonb)) card
    where card->>'id' = v_card_id and lower(coalesce(card->>'active','true')) = 'true'
  ) then raise exception 'Invalid or inactive card'; end if;
  if exists (
    select 1 from jsonb_array_elements(coalesce(v_state->'charges','[]'::jsonb)) charge
    where charge->>'id' = v_charge_id
  ) then raise exception 'Card purchase already recorded'; end if;

  update public.finance_snapshots
  set state = jsonb_set(v_state, '{charges}', coalesce(v_state->'charges','[]'::jsonb) || jsonb_build_array(p_charge), true), updated_at = now()
  where user_id = p_user_id;
end;
$$;
revoke all on function public.append_telegram_card_charge(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.append_telegram_card_charge(uuid,jsonb) to service_role;
