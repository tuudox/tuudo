-- Private finance data is protected by RLS, but anonymous table-level SELECT
-- is unnecessary. Keep the authenticated grants and remove ambient access.
revoke all on table public.category_budgets, public.finance_snapshots from public, anon;

grant select, insert, update, delete on table public.category_budgets to authenticated;
grant select, insert, update, delete on table public.finance_snapshots to authenticated;
