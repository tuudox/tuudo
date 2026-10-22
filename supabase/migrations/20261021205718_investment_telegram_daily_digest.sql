create table if not exists public.investment_quote_daily_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  snapshot_date date not null,
  ticker text not null check (ticker ~ '^[A-Z0-9.-]{1,20}$'),
  name text not null default '',
  quantity numeric not null check (quantity > 0),
  price numeric not null check (price > 0),
  currency text not null check (currency in ('BRL', 'USD')),
  fx_rate_to_brl numeric not null check (fx_rate_to_brl > 0),
  market_value_brl_cents bigint not null check (market_value_brl_cents >= 0),
  reference_value_brl_cents bigint,
  daily_change_brl_cents bigint,
  market_time text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, snapshot_date, ticker)
);

create index if not exists investment_quote_daily_history_user_date_idx
  on public.investment_quote_daily_history (user_id, snapshot_date desc);

alter table public.investment_quote_daily_history enable row level security;
revoke all on public.investment_quote_daily_history from public, anon, authenticated;
grant select, insert, update, delete on public.investment_quote_daily_history to service_role;

create table if not exists public.investment_digest_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  digest_date date not null,
  status text not null check (status in ('processing', 'sent', 'failed')),
  started_at timestamptz not null default now(),
  sent_at timestamptz,
  error_code text not null default '',
  primary key (user_id, digest_date)
);

alter table public.investment_digest_deliveries enable row level security;
revoke all on public.investment_digest_deliveries from public, anon, authenticated;
grant select, insert, update, delete on public.investment_digest_deliveries to service_role;

create or replace function public.merge_investment_quotes(p_user_id uuid, p_quotes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
  v_quotes jsonb;
  v_quote jsonb;
  v_ticker text;
  v_role text;
begin
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
    ''
  );
  if v_role <> 'service_role' then raise exception 'Not authorized'; end if;
  if p_user_id is null or jsonb_typeof(p_quotes) is distinct from 'array'
    or jsonb_array_length(p_quotes) > 100 then raise exception 'Invalid investment quotes'; end if;

  select state into v_state from public.finance_snapshots where user_id = p_user_id for update;
  if v_state is null then raise exception 'Finance profile not found'; end if;
  v_quotes := coalesce(v_state->'investmentQuotes', '[]'::jsonb);
  if jsonb_typeof(v_quotes) is distinct from 'array' then v_quotes := '[]'::jsonb; end if;

  for v_quote in select value from jsonb_array_elements(p_quotes) loop
    v_ticker := upper(trim(coalesce(v_quote->>'ticker', '')));
    if v_ticker !~ '^[A-Z0-9.-]{1,20}$'
      or coalesce(v_quote->>'currency', '') not in ('BRL', 'USD')
      or coalesce(v_quote->>'price', '') !~ '^\d+(\.\d+)?$'
      or (v_quote->>'price')::numeric <= 0
      or coalesce(v_quote->>'fetchedAt', '') = ''
      or (v_quote->>'currency' = 'USD' and (coalesce(v_quote->>'fxRateToBrl', '') !~ '^\d+(\.\d+)?$' or (v_quote->>'fxRateToBrl')::numeric <= 0))
    then raise exception 'Invalid investment quote'; end if;

    select coalesce(jsonb_agg(item), '[]'::jsonb) into v_quotes
      from jsonb_array_elements(v_quotes) item
      where upper(coalesce(item->>'ticker', '')) <> v_ticker;
    v_quotes := v_quotes || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'ticker', v_ticker,
      'price', (v_quote->>'price')::numeric,
      'currency', v_quote->>'currency',
      'fxRateToBrl', case when v_quote->>'currency' = 'USD' then (v_quote->>'fxRateToBrl')::numeric else null end,
      'fetchedAt', v_quote->>'fetchedAt',
      'marketTime', nullif(v_quote->>'marketTime', ''),
      'source', 'automatic'
    )));
  end loop;

  update public.finance_snapshots
    set state = jsonb_set(v_state, '{investmentQuotes}', v_quotes, true), updated_at = now()
    where user_id = p_user_id;
end;
$$;
revoke all on function public.merge_investment_quotes(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.merge_investment_quotes(uuid, jsonb) to service_role;

create or replace function public.claim_investment_digest(p_user_id uuid, p_digest_date date)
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
  insert into public.investment_digest_deliveries (user_id, digest_date, status)
    values (p_user_id, p_digest_date, 'processing') on conflict do nothing;
  if found then return true; end if;
  update public.investment_digest_deliveries
    set status = 'processing', started_at = now(), sent_at = null, error_code = ''
    where user_id = p_user_id and digest_date = p_digest_date
      and (status = 'failed' or (status = 'processing' and started_at < now() - interval '15 minutes'));
  get diagnostics v_row_count = row_count;
  return v_row_count > 0;
end;
$$;
revoke all on function public.claim_investment_digest(uuid, date) from public, anon, authenticated;
grant execute on function public.claim_investment_digest(uuid, date) to service_role;

create or replace function public.finish_investment_digest(p_user_id uuid, p_digest_date date, p_status text, p_error_code text default '')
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
  if p_status not in ('sent', 'failed') then raise exception 'Invalid digest status'; end if;
  update public.investment_digest_deliveries
    set status = p_status,
        sent_at = case when p_status = 'sent' then now() else null end,
        error_code = left(coalesce(p_error_code, ''), 120)
    where user_id = p_user_id and digest_date = p_digest_date and status = 'processing';
end;
$$;
revoke all on function public.finish_investment_digest(uuid, date, text, text) from public, anon, authenticated;
grant execute on function public.finish_investment_digest(uuid, date, text, text) to service_role;

do $schedule$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname = 'tuudo-investment-telegram-digest';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule(
    'tuudo-investment-telegram-digest',
    '0 22 * * 1-5',
    $job$
      select net.http_post(
        url := 'https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/investment-daily-digest',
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
