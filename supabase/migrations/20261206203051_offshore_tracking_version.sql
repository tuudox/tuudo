alter table public.offshore_tracking
  add column if not exists version integer not null default 0;

create or replace function public.increment_offshore_tracking_version()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;

drop trigger if exists offshore_tracking_version on public.offshore_tracking;
create trigger offshore_tracking_version
  before update on public.offshore_tracking
  for each row execute function public.increment_offshore_tracking_version();
