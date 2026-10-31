alter table public.study_phase_attempts drop constraint study_phase_attempts_check1;
alter table public.study_phase_attempts add constraint study_phase_attempts_check1 check (
  (subject='verbos' and phase between 0 and 5 and question_count=18) or
  (subject='calculo' and phase between 0 and 5 and question_count=10) or
  (subject='matematica' and phase between 0 and 5 and question_count=10)
);
create or replace function public.submit_study_phase_attempt(
  p_player_id uuid,
  p_nickname text,
  p_subject text,
  p_phase integer,
  p_correct integer,
  p_question_count integer,
  p_attempt_id uuid,
  p_passed boolean
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare inserted_count integer;
begin
  if p_player_id is null or p_attempt_id is null or p_phase is null
     or p_nickname is null
     or char_length(btrim(p_nickname)) not between 2 and 18
     or p_nickname ~ '[<>]'
     or p_subject not in ('verbos','calculo','matematica')
     or p_correct is null or p_question_count is null or p_passed is null
     or p_correct < 0 or p_correct > p_question_count
     or (p_subject='verbos' and (p_phase not between 0 and 5 or p_question_count<>18 or p_passed<>(p_correct>=15)))
     or (p_subject='calculo' and (p_phase not between 0 and 5 or p_question_count<>10 or p_passed<>(p_correct>=8)))
     or (p_subject='matematica' and (p_phase not between 0 and 5 or p_question_count<>10 or p_passed<>(p_correct>=8)))
  then raise exception 'Invalid study phase attempt'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(
    p_player_id::text || ':' || p_subject || ':' || p_phase::text
  ));

  if exists (
    select 1 from public.study_phase_attempts a
    where a.player_id=p_player_id and a.subject=p_subject and a.phase=p_phase and a.passed
  ) then return false; end if;

  insert into public.study_phase_attempts(player_id,subject,attempt_id,phase,nickname,correct,question_count,passed)
  values(p_player_id,p_subject,p_attempt_id,p_phase,btrim(p_nickname),p_correct,p_question_count,p_passed)
  on conflict (player_id,subject,attempt_id) do nothing;
  get diagnostics inserted_count = row_count;
  return inserted_count=1;
end;
$$;
revoke all on function public.submit_study_phase_attempt(uuid,text,text,integer,integer,integer,uuid,boolean) from public;
grant execute on function public.submit_study_phase_attempt(uuid,text,text,integer,integer,integer,uuid,boolean) to anon,authenticated;
