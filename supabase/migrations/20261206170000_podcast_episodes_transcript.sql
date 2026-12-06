alter table public.podcast_episodes
  add column if not exists transcript text;
