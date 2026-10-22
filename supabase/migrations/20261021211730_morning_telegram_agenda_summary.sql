create table if not exists public.morning_agenda_summary_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  summary_date date not null,
  status text not null check (status in ('processing', 'sent', 'failed')),
  started_at timestamptz not null default now(),
  sent_at timestamptz,
  error_code text not null default '',
  primary key (user_id, summary_date)
);

alter table public.morning_agenda_summary_deliveries enable row level security;
revoke all on public.morning_agenda_summary_deliveries from public, anon, authenticated;
grant select, insert, update, delete on public.morning_agenda_summary_deliveries to service_role;

create or replace function public.claim_morning_agenda_summary(p_user_id uuid, p_summary_date date)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_row_count integer := 0;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
    ''
  );
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if p_user_id is null or p_summary_date is null then raise exception 'Invalid summary'; end if;
  insert into public.morning_agenda_summary_deliveries(user_id, summary_date, status)
    values (p_user_id, p_summary_date, 'processing') on conflict do nothing;
  if found then return true; end if;
  update public.morning_agenda_summary_deliveries
    set status = 'processing', started_at = now(), sent_at = null, error_code = ''
    where user_id = p_user_id and summary_date = p_summary_date
      and (status = 'failed' or (status = 'processing' and started_at < now() - interval '15 minutes'));
  get diagnostics v_row_count = row_count;
  return v_row_count > 0;
end;
$$;
revoke all on function public.claim_morning_agenda_summary(uuid, date) from public, anon, authenticated;
grant execute on function public.claim_morning_agenda_summary(uuid, date) to service_role;

create or replace function public.finish_morning_agenda_summary(p_user_id uuid, p_summary_date date, p_status text, p_error_code text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_role text;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
    ''
  );
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if p_status not in ('sent', 'failed') then raise exception 'Invalid summary status'; end if;
  update public.morning_agenda_summary_deliveries
    set status = p_status,
        sent_at = case when p_status = 'sent' then now() else null end,
        error_code = left(coalesce(p_error_code, ''), 120)
    where user_id = p_user_id and summary_date = p_summary_date and status = 'processing';
end;
$$;
revoke all on function public.finish_morning_agenda_summary(uuid, date, text, text) from public, anon, authenticated;
grant execute on function public.finish_morning_agenda_summary(uuid, date, text, text) to service_role;

do $schedule$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname = 'tuudo-morning-telegram-agenda-summary';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule(
    'tuudo-morning-telegram-agenda-summary',
    '0 10 * * *',
    $job$
      select net.http_post(
        url := 'https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/morning-agenda-summary',
        headers := jsonb_build_object(
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tuudo_push_cron_secret'),
          'Content-Type', 'application/json'
        ),
        body := jsonb_build_object('date', to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')),
        timeout_milliseconds := 120000
      );
    $job$
  );
end;
$schedule$;
