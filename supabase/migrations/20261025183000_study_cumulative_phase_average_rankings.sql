create table public.study_phase_attempts (
  player_id uuid not null,
  subject text not null check (subject in ('verbos','calculo','matematica')),
  attempt_id uuid not null,
  phase smallint not null,
  nickname text not null check (char_length(btrim(nickname)) between 2 and 18 and nickname !~ '[<>]'),
  correct integer not null check (correct >= 0),
  question_count integer not null check (question_count > 0 and correct <= question_count),
  created_at timestamptz not null default now(),
  primary key (player_id, subject, attempt_id),
  check (
    (subject = 'verbos' and phase between 0 and 5 and question_count = 18) or
    (subject = 'calculo' and phase between 0 and 4 and question_count = 10) or
    (subject = 'matematica' and phase between 0 and 5 and question_count = 10)
  )
);
alter table public.study_phase_attempts enable row level security;
revoke all on public.study_phase_attempts from public, anon, authenticated;

-- Preserve existing best-round scores as a starting attempt while the new average system takes over.
insert into public.study_phase_attempts(player_id,subject,attempt_id,phase,nickname,correct,question_count)
select player_id,subject,gen_random_uuid(),0,nickname,
       least(points,case when subject='verbos' then 18 else 10 end),
       case when subject='verbos' then 18 else 10 end
from public.verb_study_leaderboard
where points > 0
on conflict do nothing;

create or replace function public.submit_study_phase_attempt(
  p_player_id uuid,
  p_nickname text,
  p_subject text,
  p_phase integer,
  p_correct integer,
  p_question_count integer,
  p_attempt_id uuid
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_player_id is null or p_attempt_id is null
     or p_nickname is null
     or char_length(btrim(p_nickname)) not between 2 and 18
     or p_nickname ~ '[<>]'
     or p_subject not in ('verbos','calculo','matematica')
     or p_correct is null or p_question_count is null
     or p_correct < 0 or p_correct > p_question_count
     or (p_subject='verbos' and (p_phase not between 0 and 5 or p_question_count<>18))
     or (p_subject='calculo' and (p_phase not between 0 and 4 or p_question_count<>10))
     or (p_subject='matematica' and (p_phase not between 0 and 5 or p_question_count<>10))
  then raise exception 'Invalid study phase attempt'; end if;

  insert into public.study_phase_attempts(player_id,subject,attempt_id,phase,nickname,correct,question_count)
  values(p_player_id,p_subject,p_attempt_id,p_phase,btrim(p_nickname),p_correct,p_question_count)
  on conflict (player_id,subject,attempt_id) do nothing;
end;
$$;
revoke all on function public.submit_study_phase_attempt(uuid,text,text,integer,integer,integer,uuid) from public;
grant execute on function public.submit_study_phase_attempt(uuid,text,text,integer,integer,integer,uuid) to anon,authenticated;

create or replace function public.get_study_leaderboard(p_subject text)
returns table(nickname text, points numeric, phases integer, accuracy numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_subject not in ('verbos','calculo','matematica') then
    raise exception 'Invalid study subject';
  end if;
  return query
  with per_phase as (
    select a.player_id, max(a.nickname) as display_name, a.phase,
           sum(a.correct)::numeric as correct_total,
           sum(a.question_count)::numeric as question_total,
           sum(a.correct)::numeric * 100 / nullif(sum(a.question_count),0) as phase_average
    from public.study_phase_attempts a
    where a.subject=p_subject
    group by a.player_id,a.phase
  ), totals as (
    select p.player_id,max(p.display_name) as display_name,
           round(sum(p.phase_average),1) as total_points,
           count(*)::integer as phase_count,
           round(sum(p.correct_total)*100/nullif(sum(p.question_total),0),1) as overall_accuracy
    from per_phase p
    group by p.player_id
  )
  select t.display_name,t.total_points,t.phase_count,t.overall_accuracy
  from totals t
  order by t.total_points desc,t.phase_count desc,t.overall_accuracy desc,t.display_name asc
  limit 20;
end;
$$;
revoke all on function public.get_study_leaderboard(text) from public;
grant execute on function public.get_study_leaderboard(text) to anon,authenticated;
