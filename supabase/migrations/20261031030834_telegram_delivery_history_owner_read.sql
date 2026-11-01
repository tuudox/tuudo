grant select on public.morning_agenda_summary_deliveries to authenticated;
grant select on public.investment_digest_deliveries to authenticated;

create policy morning_agenda_summary_owner_read
  on public.morning_agenda_summary_deliveries
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy investment_digest_owner_read
  on public.investment_digest_deliveries
  for select to authenticated
  using ((select auth.uid()) = user_id);
