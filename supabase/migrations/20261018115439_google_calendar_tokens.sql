create table public.google_calendar_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  encrypted_refresh_token text not null,
  encrypted_access_token text not null,
  access_expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.google_calendar_connections enable row level security;
revoke all on table public.google_calendar_connections from public, anon, authenticated;
grant all on table public.google_calendar_connections to service_role;
