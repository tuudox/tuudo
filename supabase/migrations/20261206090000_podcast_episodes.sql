create table if not exists public.podcast_episodes (
  id uuid primary key default gen_random_uuid(),
  episode_number int not null unique,
  title text not null,
  slug text not null unique,
  description text,
  audio_url text not null,
  duration_seconds int,
  duration_label text,
  published_at timestamptz not null default now(),
  key_points jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.podcast_episodes enable row level security;
drop policy if exists "Leitura pública de episódios" on public.podcast_episodes;
create policy "Leitura pública de episódios"
  on public.podcast_episodes for select
  using (true);

insert into storage.buckets (id, name, public)
values ('podcast-audio', 'podcast-audio', true)
on conflict (id) do update set public = true;

drop policy if exists "Leitura pública de áudios" on storage.objects;
create policy "Leitura pública de áudios"
  on storage.objects for select
  using (bucket_id = 'podcast-audio');
