create policy investment_quote_history_service_role_only
  on public.investment_quote_daily_history
  for all to service_role
  using (true)
  with check (true);

create policy investment_digest_deliveries_service_role_only
  on public.investment_digest_deliveries
  for all to service_role
  using (true)
  with check (true);
