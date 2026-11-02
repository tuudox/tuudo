alter table public.finance_notification_preferences
  add column if not exists budget_alerts_enabled boolean not null default false,
  add column if not exists budget_alert_threshold smallint not null default 80
    check (budget_alert_threshold in (80, 90, 100));
alter table public.finance_notification_preferences
  add column if not exists budget_telegram_enabled boolean not null default false;

create or replace function public.replace_tuudo_budget_alert_preferences(p_enabled boolean, p_threshold smallint, p_telegram_enabled boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_enabled is null or p_telegram_enabled is null or p_threshold not in (80, 90, 100) then raise exception 'Invalid budget alert preferences'; end if;
  insert into public.finance_notification_preferences(user_id, budget_alerts_enabled, budget_alert_threshold, budget_telegram_enabled)
    values (v_user_id, p_enabled, p_threshold, p_telegram_enabled)
    on conflict (user_id) do update set budget_alerts_enabled = excluded.budget_alerts_enabled, budget_alert_threshold = excluded.budget_alert_threshold, budget_telegram_enabled = excluded.budget_telegram_enabled;
end;
$$;
revoke all on function public.replace_tuudo_budget_alert_preferences(boolean, smallint, boolean) from public, anon;
grant execute on function public.replace_tuudo_budget_alert_preferences(boolean, smallint, boolean) to authenticated;
