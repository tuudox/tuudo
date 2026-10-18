create table if not exists public.finance_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  schema_version integer not null default 1 check (schema_version = 1),
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.finance_snapshots enable row level security;
grant select, insert, update, delete on public.finance_snapshots to authenticated;
create policy "Users can read own finance snapshot" on public.finance_snapshots for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create own finance snapshot" on public.finance_snapshots for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own finance snapshot" on public.finance_snapshots for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own finance snapshot" on public.finance_snapshots for delete to authenticated using ((select auth.uid()) = user_id);
create or replace function public.set_finance_snapshots_updated_at() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end; $$;
create trigger finance_snapshots_updated_at before update on public.finance_snapshots for each row execute function public.set_finance_snapshots_updated_at();
