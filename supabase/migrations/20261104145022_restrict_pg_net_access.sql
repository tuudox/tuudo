-- pg_net is non-relocatable in this project. Supabase owns the extension ACLs;
-- the project postgres role cannot revoke grants issued by supabase_admin.
-- These statements remove any equivalent grants owned by the migration role
-- and preserve the existing postgres cron jobs where the grants are mutable.
revoke all on schema net from public, anon, authenticated, service_role;
grant usage on schema net to postgres;

revoke execute on all functions in schema net from public, anon, authenticated, service_role;
grant execute on all functions in schema net to postgres;

revoke all on all tables in schema net from public, anon, authenticated, service_role;
grant all on all tables in schema net to postgres;
revoke all on all sequences in schema net from public, anon, authenticated, service_role;
grant all on all sequences in schema net to postgres;
