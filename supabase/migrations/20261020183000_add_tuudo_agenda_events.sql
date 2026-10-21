create table public.agenda_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 500),
  starts_at timestamptz not null,
  duration_minutes smallint not null default 30 check (duration_minutes between 5 and 1440),
  reminder_minutes smallint check (reminder_minutes in (0, 5, 15, 30, 60)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agenda_events_owner_start_idx on public.agenda_events(user_id, starts_at);
alter table public.agenda_events enable row level security;
revoke all on public.agenda_events from public, anon, authenticated;
grant select, insert, update, delete on public.agenda_events to authenticated;
create policy agenda_events_select_own on public.agenda_events for select to authenticated using ((select auth.uid()) = user_id);
create policy agenda_events_insert_own on public.agenda_events for insert to authenticated with check ((select auth.uid()) = user_id);
create policy agenda_events_update_own on public.agenda_events for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy agenda_events_delete_own on public.agenda_events for delete to authenticated using ((select auth.uid()) = user_id);

create table public.agenda_reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.agenda_events(id) on delete cascade,
  starts_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key(user_id, event_id, starts_at)
);
alter table public.agenda_reminder_deliveries enable row level security;
revoke all on public.agenda_reminder_deliveries from public, anon, authenticated;
grant all on public.agenda_reminder_deliveries to service_role;
create policy agenda_reminders_service on public.agenda_reminder_deliveries for all to service_role using(true) with check(true);

create or replace function public.replace_tuudo_agenda_backup(p_events jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events) > 50000 then
    raise exception 'Invalid TUUDO agenda backup';
  end if;
  if exists(select 1 from jsonb_array_elements(p_events) e(value)
    where jsonb_typeof(e.value) is distinct from 'object'
      or coalesce(e.value->>'title','') !~ '[^[:space:]]'
      or char_length(e.value->>'title') > 120
      or char_length(coalesce(e.value->>'notes','')) > 500
      or coalesce(e.value->>'duration_minutes','') !~ '^(?:[5-9]|[1-9][0-9]|[1-9][0-9]{2}|1[0-3][0-9]{2}|14[0-3][0-9]|1440)$'
      or coalesce(e.value->>'reminder_minutes','null') not in ('null','0','5','15','30','60')
      or coalesce(e.value->>'starts_at','') = '') then
    raise exception 'Invalid TUUDO agenda event';
  end if;
  if exists(select 1 from jsonb_array_elements(p_events) e(value) group by e.value->>'id' having count(*)>1) then
    raise exception 'Duplicate TUUDO agenda event';
  end if;
  delete from public.agenda_events where user_id=v_user_id;
  insert into public.agenda_events(id,user_id,title,notes,starts_at,duration_minutes,reminder_minutes,created_at,updated_at)
  select x.id,v_user_id,x.title,coalesce(x.notes,''),x.starts_at,x.duration_minutes,x.reminder_minutes,coalesce(x.created_at,now()),coalesce(x.updated_at,now())
  from jsonb_to_recordset(p_events) as x(id uuid,title text,notes text,starts_at timestamptz,duration_minutes smallint,reminder_minutes smallint,created_at timestamptz,updated_at timestamptz);
  get diagnostics v_count=row_count;
  return v_count;
end;
$$;
revoke all on function public.replace_tuudo_agenda_backup(jsonb) from public,anon;
grant execute on function public.replace_tuudo_agenda_backup(jsonb) to authenticated;

select cron.schedule('tuudo-agenda-reminders', '* * * * *', $job$
  select net.http_post(
    url := 'https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/agenda-reminders',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tuudo_push_cron_secret'), 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
$job$);
