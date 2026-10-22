create or replace function public.latest_investment_quote_history(p_user_id uuid, p_before_date date)
returns table(ticker text, snapshot_date date, price numeric, currency text, fx_rate_to_brl numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare v_role text;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
    ''
  );
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if p_user_id is null or p_before_date is null then raise exception 'Invalid quote history request'; end if;
  return query
    select distinct on (h.ticker) h.ticker, h.snapshot_date, h.price, h.currency, h.fx_rate_to_brl
    from public.investment_quote_daily_history h
    where h.user_id = p_user_id and h.snapshot_date < p_before_date
    order by h.ticker, h.snapshot_date desc, h.created_at desc;
end;
$$;
revoke all on function public.latest_investment_quote_history(uuid, date) from public, anon, authenticated;
grant execute on function public.latest_investment_quote_history(uuid, date) to service_role;
