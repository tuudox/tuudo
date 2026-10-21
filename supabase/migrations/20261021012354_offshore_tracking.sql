create table public.offshore_tracking (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version smallint not null default 1 check (schema_version = 1),
  state jsonb not null default '{"cycles":[],"courses":[],"overtime":[]}'::jsonb
    check (
      jsonb_typeof(state) = 'object'
      and jsonb_typeof(state->'cycles') = 'array'
      and jsonb_typeof(state->'courses') = 'array'
      and jsonb_typeof(state->'overtime') = 'array'
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.offshore_tracking enable row level security;
revoke all on public.offshore_tracking from anon, public;
grant select, insert, update on public.offshore_tracking to authenticated;

create policy "Users can read their offshore tracking"
  on public.offshore_tracking for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their offshore tracking"
  on public.offshore_tracking for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their offshore tracking"
  on public.offshore_tracking for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create trigger offshore_tracking_updated_at
  before update on public.offshore_tracking
  for each row execute function public.set_finance_snapshots_updated_at();

create or replace function public.replace_tuudo_offshore_backup(p_state jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_state is null
     or jsonb_typeof(p_state) is distinct from 'object'
     or jsonb_typeof(p_state->'cycles') is distinct from 'array'
     or jsonb_typeof(p_state->'courses') is distinct from 'array'
     or jsonb_typeof(p_state->'overtime') is distinct from 'array'
     or jsonb_array_length(p_state->'cycles') > 10000
     or jsonb_array_length(p_state->'courses') > 10000
     or jsonb_array_length(p_state->'overtime') > 10000 then
    raise exception 'Invalid TUUDO offshore backup';
  end if;
  insert into public.offshore_tracking(user_id,schema_version,state)
  values(v_user_id,1,p_state)
  on conflict(user_id) do update set schema_version=1,state=excluded.state;
end;
$$;
revoke all on function public.replace_tuudo_offshore_backup(jsonb) from public, anon;
grant execute on function public.replace_tuudo_offshore_backup(jsonb) to authenticated;
