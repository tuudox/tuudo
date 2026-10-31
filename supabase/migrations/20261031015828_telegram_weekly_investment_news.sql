create table public.telegram_news_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.telegram_news_preferences enable row level security;
revoke all on public.telegram_news_preferences from public, anon;
grant select, insert, update on public.telegram_news_preferences to authenticated;
create policy telegram_news_preferences_select_own on public.telegram_news_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy telegram_news_preferences_insert_own on public.telegram_news_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy telegram_news_preferences_update_own on public.telegram_news_preferences
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table public.telegram_news_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  send_type text not null check (send_type in ('weekly', 'test')),
  status text not null check (status in ('processing', 'sent', 'failed')),
  content text not null default '',
  source_links jsonb not null default '[]'::jsonb check (case when jsonb_typeof(source_links) = 'array' then jsonb_array_length(source_links) <= 5 else false end),
  started_at timestamptz not null default now(),
  sent_at timestamptz,
  error_code text not null default '' check (length(error_code) <= 80)
);

create unique index telegram_news_weekly_once_idx
  on public.telegram_news_deliveries(user_id, week_start) where send_type = 'weekly';
create index telegram_news_deliveries_owner_recent_idx
  on public.telegram_news_deliveries(user_id, started_at desc);

alter table public.telegram_news_deliveries enable row level security;
revoke all on public.telegram_news_deliveries from public, anon;
grant select on public.telegram_news_deliveries to authenticated;
grant select, insert, update, delete on public.telegram_news_deliveries to service_role;
create policy telegram_news_deliveries_select_own on public.telegram_news_deliveries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy telegram_news_deliveries_service_role_only on public.telegram_news_deliveries
  for all to service_role using (true) with check (true);

create or replace function public.claim_telegram_news_delivery(p_user_id uuid, p_week_start date, p_send_type text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_id uuid;
begin
  v_role := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role', '');
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if p_user_id is null or p_week_start is null or extract(isodow from p_week_start) <> 1 or p_send_type not in ('weekly', 'test') then raise exception 'Invalid delivery'; end if;
  if p_send_type = 'test' then
    insert into public.telegram_news_deliveries(user_id, week_start, send_type, status)
      values (p_user_id, p_week_start, p_send_type, 'processing') returning id into v_id;
    return v_id;
  end if;
  select id into v_id
    from public.telegram_news_deliveries where user_id = p_user_id and week_start = p_week_start and send_type = 'weekly' for update;
  if found then return null; end if;
  insert into public.telegram_news_deliveries(user_id, week_start, send_type, status)
    values (p_user_id, p_week_start, 'weekly', 'processing') on conflict do nothing returning id into v_id;
  -- A failed or interrupted delivery is not automatically retried: Telegram may already have received one or more parts.
  -- Favor no duplicates over an automatic resend whose delivery state is uncertain.
  return v_id;
end;
$$;
revoke all on function public.claim_telegram_news_delivery(uuid, date, text) from public, anon, authenticated;
grant execute on function public.claim_telegram_news_delivery(uuid, date, text) to service_role;

create or replace function public.finish_telegram_news_delivery(p_id uuid, p_status text, p_content text default '', p_source_links jsonb default '[]'::jsonb, p_error_code text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_role text;
begin
  v_role := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role', '');
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if p_status not in ('sent', 'failed') or (case when jsonb_typeof(coalesce(p_source_links, '[]'::jsonb)) = 'array' then jsonb_array_length(coalesce(p_source_links, '[]'::jsonb)) > 5 else true end) then raise exception 'Invalid delivery result'; end if;
  update public.telegram_news_deliveries
    set status = p_status,
        content = left(coalesce(p_content, ''), 24000),
        source_links = coalesce(p_source_links, '[]'::jsonb),
        sent_at = case when p_status = 'sent' then now() else null end,
        error_code = left(coalesce(p_error_code, ''), 80)
    where id = p_id and status = 'processing';
end;
$$;
revoke all on function public.finish_telegram_news_delivery(uuid, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.finish_telegram_news_delivery(uuid, text, text, jsonb, text) to service_role;

do $schedule$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname = 'tuudo-weekly-telegram-investment-news';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  -- pg_cron follows UTC in this project: 11:00 UTC = 08:00 in America/Sao_Paulo (UTC-03).
  perform cron.schedule(
    'tuudo-weekly-telegram-investment-news',
    '0 11 * * 1',
    $job$
      select net.http_post(
        url := 'https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/telegram-weekly-investment-news',
        headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tuudo_push_cron_secret'), 'Content-Type', 'application/json'),
        body := jsonb_build_object('action', 'scheduled'),
        timeout_milliseconds := 120000
      );
    $job$
  );
end;
$schedule$;

-- Limit guesses against one-time Telegram link codes without storing chat IDs.
create table public.telegram_link_attempt_limits (
  chat_hash text primary key check (chat_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  blocked_until timestamptz
);
alter table public.telegram_link_attempt_limits enable row level security;
revoke all on public.telegram_link_attempt_limits from public, anon, authenticated;
grant select, insert, update, delete on public.telegram_link_attempt_limits to service_role;
create policy telegram_link_attempt_limits_service_role_only on public.telegram_link_attempt_limits
  for all to service_role using (true) with check (true);

create or replace function public.allow_telegram_link_attempt(p_chat_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_now timestamptz := now();
  v_attempts public.telegram_link_attempt_limits%rowtype;
begin
  v_role := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role', '');
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if p_chat_hash is null or p_chat_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid chat hash'; end if;
  insert into public.telegram_link_attempt_limits(chat_hash, window_started_at, attempt_count)
    values (p_chat_hash, v_now, 0) on conflict (chat_hash) do nothing;
  select * into v_attempts from public.telegram_link_attempt_limits where chat_hash = p_chat_hash for update;
  if v_attempts.blocked_until > v_now then return false; end if;
  if v_attempts.window_started_at <= v_now - interval '10 minutes' then
    update public.telegram_link_attempt_limits set window_started_at = v_now, attempt_count = 1, blocked_until = null where chat_hash = p_chat_hash;
    return true;
  end if;
  if v_attempts.attempt_count >= 5 then
    update public.telegram_link_attempt_limits set blocked_until = v_now + interval '15 minutes' where chat_hash = p_chat_hash;
    return false;
  end if;
  update public.telegram_link_attempt_limits set attempt_count = attempt_count + 1 where chat_hash = p_chat_hash;
  return true;
end;
$$;
revoke all on function public.allow_telegram_link_attempt(text) from public, anon, authenticated;
grant execute on function public.allow_telegram_link_attempt(text) to service_role;

do $cleanup$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname = 'tuudo-telegram-link-attempt-cleanup';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule('tuudo-telegram-link-attempt-cleanup', '17 4 * * *', $$delete from public.telegram_link_attempt_limits where window_started_at < now() - interval '1 day'$$);
end;
$cleanup$;
