create table if not exists public.category_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  category text not null check (char_length(btrim(category)) between 1 and 120),
  limit_cents bigint not null check (limit_cents >= 0 and limit_cents <= 100000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month, category)
);
create index if not exists category_budgets_user_month_idx on public.category_budgets(user_id, month);
alter table public.category_budgets enable row level security;
grant select, insert, update, delete on public.category_budgets to authenticated;
create policy "Users can read own category budgets" on public.category_budgets for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create own category budgets" on public.category_budgets for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own category budgets" on public.category_budgets for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own category budgets" on public.category_budgets for delete to authenticated using ((select auth.uid()) = user_id);
create or replace function public.set_category_budgets_updated_at() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end; $$;
create trigger category_budgets_updated_at before update on public.category_budgets for each row execute function public.set_category_budgets_updated_at();
