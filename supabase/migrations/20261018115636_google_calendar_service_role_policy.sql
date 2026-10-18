create policy google_calendar_connections_service_role_only
on public.google_calendar_connections
for all
to service_role
using (true)
with check (true);
