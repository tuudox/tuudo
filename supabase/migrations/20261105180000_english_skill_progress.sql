alter table public.english_study
  alter column state set default '{"started":false,"focus":"both","level":"A1","dailyMinutes":10,"completedLessonIds":[],"knownPhraseIds":[],"studyDates":[],"skillStats":{"reading":{"attempts":0,"scoreTotal":0,"bestScore":0},"listening":{"attempts":0,"scoreTotal":0,"bestScore":0},"writing":{"attempts":0,"scoreTotal":0,"bestScore":0},"speaking":{"attempts":0,"scoreTotal":0,"bestScore":0}},"examResults":{}}'::jsonb;

update public.english_study
set state = state || jsonb_build_object(
  'skillStats', coalesce(state->'skillStats', '{"reading":{"attempts":0,"scoreTotal":0,"bestScore":0},"listening":{"attempts":0,"scoreTotal":0,"bestScore":0},"writing":{"attempts":0,"scoreTotal":0,"bestScore":0},"speaking":{"attempts":0,"scoreTotal":0,"bestScore":0}}'::jsonb),
  'examResults', coalesce(state->'examResults', '{}'::jsonb)
)
where not (state ? 'skillStats') or not (state ? 'examResults');

alter table public.english_study drop constraint english_study_state_shape;

alter table public.english_study add constraint english_study_state_shape check (
  jsonb_typeof(state) = 'object'
  and state ?& array['started','focus','level','dailyMinutes','completedLessonIds','knownPhraseIds','studyDates']
  and jsonb_typeof(state->'started') = 'boolean'
  and coalesce((state->>'focus') = any(array['both','personal','work']::text[]), false)
  and coalesce((state->>'level') = any(array['A1','A2','B1','B2','C1','C2']::text[]), false)
  and coalesce(state->'dailyMinutes' in ('5'::jsonb,'10'::jsonb,'15'::jsonb), false)
  and jsonb_typeof(state->'completedLessonIds') = 'array'
  and jsonb_typeof(state->'knownPhraseIds') = 'array'
  and jsonb_typeof(state->'studyDates') = 'array'
  and (not (state ? 'skillStats') or jsonb_typeof(state->'skillStats') = 'object')
  and (not (state ? 'examResults') or jsonb_typeof(state->'examResults') = 'object')
);
