-- Audit du 29/11 : garde-fous sur les runs, limites des fichiers envoyés, table des avis testeurs.

-- 1. Runs : refuser les valeurs absurdes, quelle que soit la source (Health Connect, GPX, capture).
--    24 km/h de moyenne = record du monde du semi battu : au-delà, c'est du vélo ou de la triche.
create or replace function check_run_plausible() returns trigger
language plpgsql as $$
begin
  if new.distance_m is null or new.distance_m <= 0 then
    raise exception 'Distance invalide';
  end if;
  if new.duration_s is null or new.duration_s <= 0 or new.ended_at <= new.started_at then
    raise exception 'Durée invalide';
  end if;
  if new.distance_m::numeric / new.duration_s > 6.7 then
    raise exception 'Plus de 24 km/h de moyenne : ça ressemble à du vélo, pas à de la course';
  end if;
  return new;
end $$;

drop trigger if exists runs_plausible on runs;
alter function check_run_plausible() set search_path = public, pg_temp;

create trigger runs_plausible before insert on runs
  for each row execute function check_run_plausible();

-- 2. Fichiers envoyés : images uniquement, 8 Mo max (captures de runs et photos du chat).
update storage.buckets
   set file_size_limit = 8 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
 where id in ('run-proofs', 'chat-media');

-- 3. Avis des testeurs : chacun écrit les siens, seul l'admin les lit.
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  screen text check (char_length(screen) <= 80),
  platform text check (platform in ('web', 'android', 'ios')),
  mood text check (mood in ('top', 'bof', 'bug')),
  message text not null check (char_length(trim(message)) between 3 and 2000),
  created_at timestamptz not null default now()
);

alter table feedback enable row level security;

drop policy if exists feedback_insert on feedback;
create policy feedback_insert on feedback for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists feedback_admin_read on feedback;
create policy feedback_admin_read on feedback for select to authenticated
  using (is_admin() or user_id = auth.uid());

grant select, insert on feedback to authenticated;
