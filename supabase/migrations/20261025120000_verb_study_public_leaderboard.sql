create table if not exists public.verb_study_leaderboard (
  player_id uuid primary key,
  nickname text not null check (char_length(btrim(nickname)) between 2 and 18 and nickname !~ '[<>]'),
  points integer not null default 0 check (points between 0 and 18),
  updated_at timestamptz not null default now()
);
alter table public.verb_study_leaderboard enable row level security;
create policy "Leaderboard is readable" on public.verb_study_leaderboard for select to anon, authenticated using (true);
revoke insert, update, delete, truncate, references, trigger on public.verb_study_leaderboard from anon, authenticated;
grant select on public.verb_study_leaderboard to anon, authenticated;
create or replace function public.submit_verb_study_score(p_player_id uuid, p_nickname text, p_points integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_player_id is null or p_nickname is null or char_length(btrim(p_nickname)) not between 2 and 18 or p_nickname ~ '[<>]' or p_points is null or p_points not between 0 and 18 then raise exception 'Invalid leaderboard entry'; end if;
  insert into public.verb_study_leaderboard(player_id,nickname,points) values(p_player_id,btrim(p_nickname),p_points)
  on conflict(player_id) do update set nickname=excluded.nickname,points=greatest(public.verb_study_leaderboard.points,excluded.points),updated_at=now();
end; $$;
revoke all on function public.submit_verb_study_score(uuid,text,integer) from public;
grant execute on function public.submit_verb_study_score(uuid,text,integer) to anon, authenticated;
