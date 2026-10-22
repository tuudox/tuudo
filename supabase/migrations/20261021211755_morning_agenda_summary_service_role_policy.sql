create policy morning_agenda_summary_service_role_only
on public.morning_agenda_summary_deliveries
for all
to service_role
using (true)
with check (true);
