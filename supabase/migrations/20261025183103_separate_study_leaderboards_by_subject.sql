alter table public.verb_study_leaderboard add column if not exists subject text not null default 'verbos';
alter table public.verb_study_leaderboard drop constraint if exists verb_study_leaderboard_pkey;
alter table public.verb_study_leaderboard add constraint verb_study_leaderboard_pkey primary key(player_id,subject);
alter table public.verb_study_leaderboard drop constraint if exists verb_study_leaderboard_subject_check;
alter table public.verb_study_leaderboard add constraint verb_study_leaderboard_subject_check check(subject in ('verbos','calculo','matematica'));
create or replace function public.submit_study_score(p_player_id uuid,p_nickname text,p_subject text,p_points integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_player_id is null or p_nickname is null or char_length(btrim(p_nickname)) not between 2 and 18 or p_nickname ~ '[<>]' or p_subject not in ('verbos','calculo','matematica') or p_points is null or p_points not between 0 and 18 then raise exception 'Invalid leaderboard entry'; end if;
 insert into public.verb_study_leaderboard(player_id,nickname,subject,points) values(p_player_id,btrim(p_nickname),p_subject,p_points)
 on conflict(player_id,subject) do update set nickname=excluded.nickname,points=greatest(public.verb_study_leaderboard.points,excluded.points),updated_at=now();
end; $$;
revoke all on function public.submit_study_score(uuid,text,text,integer) from public;
grant execute on function public.submit_study_score(uuid,text,text,integer) to anon,authenticated;
create or replace function public.submit_verb_study_score(p_player_id uuid,p_nickname text,p_points integer)
returns void language plpgsql security definer set search_path='' as $$
begin perform public.submit_study_score(p_player_id,p_nickname,'verbos',p_points); end; $$;
revoke all on function public.submit_verb_study_score(uuid,text,integer) from public;
grant execute on function public.submit_verb_study_score(uuid,text,integer) to anon,authenticated;
