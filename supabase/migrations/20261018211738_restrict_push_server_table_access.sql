create policy "Service role manages push subscriptions"
  on public.web_push_subscriptions for all to service_role
  using (true)
  with check (true);

create policy "Service role manages reminder delivery state"
  on public.finance_notification_deliveries for all to service_role
  using (true)
  with check (true);
