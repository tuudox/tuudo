-- Public rankings currently trust scores supplied by an unauthenticated browser.
-- Keep leaderboard reads public, but disable every exposed write overload until
-- attempts can be validated by a trusted server-side flow.
revoke all on function public.submit_study_score(uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.submit_verb_study_score(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.submit_study_phase_attempt(uuid, text, text, integer, integer, integer, uuid) from public, anon, authenticated;
revoke all on function public.submit_study_phase_attempt(uuid, text, text, integer, integer, integer, uuid, boolean) from public, anon, authenticated;

-- Support per-user cleanup and lookups for Telegram connection codes.
create index if not exists telegram_link_codes_user_id_idx on public.telegram_link_codes (user_id);
-- Public rankings currently trust scores supplied by an unauthenticated browser.
-- Keep leaderboard reads public, but disable every exposed write overload until
-- attempts can be validated by a trusted server-side flow.
revoke all on function public.submit_study_score(uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.submit_verb_study_score(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.submit_study_phase_attempt(uuid, text, text, integer, integer, integer, uuid) from public, anon, authenticated;
revoke all on function public.submit_study_phase_attempt(uuid, text, text, integer, integer, integer, uuid, boolean) from public, anon, authenticated;

-- Support per-user cleanup and lookups for Telegram connection codes.
create index if not exists telegram_link_codes_user_id_idx on public.telegram_link_codes (user_id);
