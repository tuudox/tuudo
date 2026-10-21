create table public.telegram_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  chat_id text not null unique,
  linked_at timestamptz not null default now()
);
alter table public.telegram_connections enable row level security;
revoke all on public.telegram_connections from public, anon;
grant select, delete on public.telegram_connections to authenticated;
create policy telegram_connections_select_own on public.telegram_connections for select to authenticated using ((select auth.uid()) = user_id);
create policy telegram_connections_delete_own on public.telegram_connections for delete to authenticated using ((select auth.uid()) = user_id);

create table public.telegram_link_codes (
  code_hash text primary key check (length(code_hash) = 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.telegram_link_codes enable row level security;
revoke all on public.telegram_link_codes from public, anon;
grant select, insert, delete on public.telegram_link_codes to authenticated;
create policy telegram_link_codes_select_own on public.telegram_link_codes for select to authenticated using ((select auth.uid()) = user_id);
create policy telegram_link_codes_insert_own on public.telegram_link_codes for insert to authenticated with check ((select auth.uid()) = user_id and used_at is null and expires_at <= now() + interval '11 minutes' and expires_at > now());
create policy telegram_link_codes_delete_own on public.telegram_link_codes for delete to authenticated using ((select auth.uid()) = user_id);

create table public.telegram_pending_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('expense', 'agenda', 'note')),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'cancelled', 'failed')),
  expires_at timestamptz not null default now() + interval '15 minutes',
  created_at timestamptz not null default now()
);
create index telegram_pending_actions_owner_idx on public.telegram_pending_actions(user_id, status, expires_at);
alter table public.telegram_pending_actions enable row level security;
revoke all on public.telegram_pending_actions from public, anon, authenticated;

create or replace function public.append_telegram_expense(p_user_id uuid, p_movement jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_state jsonb; v_account_id text;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then raise exception 'Not authorized'; end if;
  if jsonb_typeof(p_movement) <> 'object' or p_movement->>'type' <> 'despesa'
    or p_movement->>'status' not in ('pago','pendente') or coalesce(p_movement->>'id','') = ''
    or coalesce(p_movement->>'title','') = '' or coalesce(p_movement->>'category','') = ''
    or coalesce(p_movement->>'date','') !~ '^\d{4}-\d{2}-\d{2}$'
    or coalesce(p_movement->>'cents','') !~ '^[1-9]\d*$'
  then raise exception 'Invalid expense'; end if;
  v_account_id := p_movement->>'accountId';
  select state into v_state from public.finance_snapshots where user_id = p_user_id for update;
  if v_state is null then raise exception 'Finance profile not found'; end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(v_state->'accounts','[]'::jsonb)) a where a->>'id' = v_account_id and a->>'currency' = 'BRL' and coalesce((a->>'archived')::boolean,false) = false) then raise exception 'Invalid account'; end if;
  update public.finance_snapshots set state = jsonb_set(v_state, '{movements}', coalesce(v_state->'movements','[]'::jsonb) || jsonb_build_array(p_movement), true), updated_at = now() where user_id = p_user_id;
end;
$$;
revoke all on function public.append_telegram_expense(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.append_telegram_expense(uuid,jsonb) to service_role;
