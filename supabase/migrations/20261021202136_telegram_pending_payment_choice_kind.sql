alter table public.telegram_pending_actions
  drop constraint if exists telegram_pending_actions_kind_check;

alter table public.telegram_pending_actions
  add constraint telegram_pending_actions_kind_check
  check (kind in ('expense', 'agenda', 'note', 'expense_payment_choice'));
