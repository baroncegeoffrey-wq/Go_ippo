-- Kill KM : schéma complet
-- Rôles (admin / gourou / disciple), sectes, 3 modes de course, runs, chats.
-- Conception : docs/02-modele-donnees.md, docs/06-roles-et-modes.md
-- Contrat front : docs/05-contrat.md

-- =========================================================
-- 1. TABLES
-- =========================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  health_source text check (health_source in ('health_connect', 'apple_health')),
  created_at timestamptz not null default now()
);

create table public.sectes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 2 and 40),
  description text,
  logo_url text,
  color text not null default '#E63946',
  invite_code text not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.secte_members (
  secte_id uuid not null references public.sectes (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade, -- 1 secte max
  role text not null default 'disciple' check (role in ('gourou', 'disciple')),
  joined_at timestamptz not null default now(),
  primary key (secte_id, user_id)
);
-- exactement un gourou par secte (au plus un via l'index, au moins un via les fonctions)
create unique index one_gourou_per_secte on public.secte_members (secte_id) where role = 'gourou';

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mode text not null check (mode in ('ouverte', 'battle_royale', 'mission_divine')),
  secte_id uuid references public.sectes (id) on delete set null,
  team_size int not null check (team_size between 3 and 5),
  nb_teams int not null default 2 check (nb_teams between 2 and 10),
  duration_days int not null check (duration_days between 3 and 7),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'inscriptions'
    check (status in ('inscriptions', 'en_cours', 'termine', 'annule')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (mode <> 'ouverte' or nb_teams = 2)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  secte_id uuid references public.sectes (id) on delete set null,
  name text not null,
  color text not null
);

create table public.participations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  team_id uuid references public.teams (id) on delete set null,
  joined_at timestamptz not null default now(),
  unique (user_id, challenge_id)
);

create table public.mission_entries (
  id uuid primary key default gen_random_uuid(),
  secte_id uuid not null references public.sectes (id) on delete cascade,
  week_start date not null, -- lundi visé (date de Paris)
  status text not null default 'en_attente' check (status in ('en_attente', 'appariee')),
  challenge_id uuid references public.challenges (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (secte_id, week_start)
);

create table public.mission_entry_players (
  entry_id uuid not null references public.mission_entries (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (entry_id, user_id)
);

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null check (source in ('health_connect', 'apple_health', 'manual_demo')),
  external_id text not null,
  data_origin text,
  recording_method text,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_s int not null check (duration_s > 0),
  distance_m int not null check (distance_m > 0),
  created_at timestamptz not null default now(),
  unique (user_id, source, external_id),
  check (ended_at > started_at)
);

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  team_id uuid references public.teams (id) on delete cascade,
  type text not null check (type in ('general', 'team')),
  check ((type = 'general' and team_id is null) or (type = 'team' and team_id is not null))
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null, -- null = message auto
  type text not null default 'texte' check (type in ('texte', 'photo', 'video', 'vocal', 'run')),
  content text,
  media_url text,
  created_at timestamptz not null default now()
);

create index on public.participations (challenge_id);
create index on public.participations (team_id);
create index on public.runs (user_id, started_at);
create index on public.messages (channel_id, created_at);
create index on public.teams (challenge_id);
create index on public.channels (challenge_id);
create index on public.challenges (status, mode, starts_at);

-- =========================================================
-- 2. FONCTIONS D'AIDE
-- =========================================================

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_secte_id()
returns uuid language sql stable security definer set search_path = public as $$
  select secte_id from secte_members where user_id = auth.uid();
$$;

create or replace function public.is_gourou_of(p_secte uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from secte_members where secte_id = p_secte and user_id = auth.uid() and role = 'gourou');
$$;

create or replace function public.is_participant(p_challenge uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from participations where challenge_id = p_challenge and user_id = auth.uid());
$$;

create or replace function public.shares_challenge(p_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_other = auth.uid() or exists (
    select 1 from participations a
    join participations b on a.challenge_id = b.challenge_id
    where a.user_id = auth.uid() and b.user_id = p_other
  );
$$;

create or replace function public.can_read_channel(p_channel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from channels ch
    join participations p on p.challenge_id = ch.challenge_id and p.user_id = auth.uid()
    where ch.id = p_channel and (ch.type = 'general' or ch.team_id = p.team_id)
  );
$$;

create or replace function public.can_see_challenge(p_challenge uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from challenges c
    where c.id = p_challenge
      and (c.mode = 'ouverte'
           or (c.mode = 'battle_royale' and c.secte_id = my_secte_id())
           or is_participant(c.id)
           or is_admin())
  );
$$;

create or replace function public.new_code()
returns text language sql volatile as $$
  select upper(substr(md5(gen_random_uuid()::text), 1, 6));
$$;

-- Lundi 00:00 (heure de Paris) de la semaine prochaine, en date
create or replace function public.next_monday()
returns date language sql stable as $$
  select (date_trunc('week', now() at time zone 'Europe/Paris') + interval '7 days')::date;
$$;

create or replace function public.paris_midnight(p_day date)
returns timestamptz language sql stable as $$
  select p_day::timestamp at time zone 'Europe/Paris';
$$;

-- Profil créé à l'inscription
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, pseudo, avatar_url)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'pseudo', split_part(new.email, '@', 1)),
          new.raw_user_meta_data ->> 'avatar_url');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================
-- 3. SÉCURITÉ (RLS)
-- =========================================================

alter table public.profiles enable row level security;
alter table public.sectes enable row level security;
alter table public.secte_members enable row level security;
alter table public.challenges enable row level security;
alter table public.teams enable row level security;
alter table public.participations enable row level security;
alter table public.mission_entries enable row level security;
alter table public.mission_entry_players enable row level security;
alter table public.runs enable row level security;
alter table public.channels enable row level security;
alter table public.messages enable row level security;

-- Profils : pseudo et avatar visibles par tous les joueurs connectés
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (pseudo, avatar_url, health_source) on public.profiles to authenticated;

-- Sectes : vitrine publique, modifiable par son gourou ou l'admin
create policy sectes_select on public.sectes for select to authenticated using (true);
create policy sectes_update on public.sectes for update to authenticated
  using (is_gourou_of(id) or is_admin()) with check (is_gourou_of(id) or is_admin());
revoke update on public.sectes from authenticated, anon;
grant update (name, description, logo_url, color) on public.sectes to authenticated;
-- le code d'invitation n'est lu que via my_secte() (réservé au gourou)
revoke select on public.sectes from authenticated, anon;
grant select (id, name, description, logo_url, color, created_by, created_at) on public.sectes to authenticated;

create policy secte_members_select on public.secte_members for select to authenticated using (true);

create policy mission_entries_select on public.mission_entries for select to authenticated
  using (secte_id = my_secte_id() or is_admin());
create policy mission_entry_players_select on public.mission_entry_players for select to authenticated
  using (exists (select 1 from mission_entries e where e.id = entry_id and (e.secte_id = my_secte_id() or is_admin())));

create policy challenges_select on public.challenges for select to authenticated
  using (can_see_challenge(id));
create policy teams_select on public.teams for select to authenticated
  using (can_see_challenge(challenge_id));
create policy participations_select on public.participations for select to authenticated
  using (can_see_challenge(challenge_id));

create policy runs_select on public.runs for select to authenticated
  using (shares_challenge(user_id) or is_admin());

create policy channels_select on public.channels for select to authenticated
  using (can_read_channel(id) or is_admin());
create policy messages_select on public.messages for select to authenticated
  using (can_read_channel(channel_id) or is_admin());
create policy messages_insert on public.messages for insert to authenticated
  with check (user_id = auth.uid() and type <> 'run' and can_read_channel(channel_id));

-- Tout le reste passe par les fonctions ci-dessous (security definer)

-- =========================================================
-- 4. VUES DE SCORE
-- =========================================================

create or replace view public.team_scores with (security_invoker = true) as
select
  c.id as challenge_id,
  t.id as team_id,
  t.name as team_name,
  t.color as team_color,
  t.secte_id,
  coalesce(sum(r.distance_m), 0)::int as total_m,
  rank() over (partition by c.id order by coalesce(sum(r.distance_m), 0) desc)::int as rank
from public.teams t
join public.challenges c on c.id = t.challenge_id
left join public.participations p on p.team_id = t.id
left join public.runs r
  on r.user_id = p.user_id and r.started_at >= c.starts_at and r.started_at < c.ends_at
group by c.id, t.id;

create or replace view public.member_scores with (security_invoker = true) as
select
  c.id as challenge_id,
  p.team_id,
  p.user_id,
  pr.pseudo,
  pr.avatar_url,
  coalesce(sum(r.distance_m), 0)::int as total_m,
  count(r.id)::int as runs_count
from public.participations p
join public.challenges c on c.id = p.challenge_id
join public.profiles pr on pr.id = p.user_id
left join public.runs r
  on r.user_id = p.user_id and r.started_at >= c.starts_at and r.started_at < c.ends_at
group by c.id, p.team_id, p.user_id, pr.pseudo, pr.avatar_url;

create or replace view public.my_stats with (security_invoker = true) as
select
  (select coalesce(sum(distance_m), 0)::int from public.runs where user_id = auth.uid()) as total_m,
  (select count(*)::int from public.participations p
     join public.challenges c on c.id = p.challenge_id
     where p.user_id = auth.uid() and c.status in ('en_cours', 'termine')) as challenges_count,
  (select count(*)::int from public.participations p
     join public.challenges c on c.id = p.challenge_id and c.status = 'termine'
     join public.team_scores ts on ts.team_id = p.team_id and ts.rank = 1
     where p.user_id = auth.uid()) as wins_count;

-- =========================================================
-- 5. SECTES
-- =========================================================

create or replace function public.create_secte(p_name text, p_description text default null, p_color text default '#E63946')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if my_secte_id() is not null then raise exception 'Tu es déjà dans une secte'; end if;
  insert into sectes (name, description, color, invite_code, created_by)
  values (trim(p_name), p_description, p_color, new_code(), auth.uid())
  returning id into v_id;
  insert into secte_members (secte_id, user_id, role) values (v_id, auth.uid(), 'gourou');
  return v_id;
end;
$$;

-- Ma secte, avec le code d'invitation si je suis gourou
create or replace function public.my_secte()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'secte', to_jsonb(s) - 'invite_code',
    'my_role', m.role,
    'invite_code', case when m.role = 'gourou' then s.invite_code end,
    'members', (select jsonb_agg(jsonb_build_object('user_id', p.id, 'pseudo', p.pseudo,
                                 'avatar_url', p.avatar_url, 'role', sm.role) order by sm.role desc, p.pseudo)
                from secte_members sm join profiles p on p.id = sm.user_id where sm.secte_id = s.id)
  )
  from secte_members m join sectes s on s.id = m.secte_id
  where m.user_id = auth.uid();
$$;

create or replace function public.join_secte(p_invite_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if my_secte_id() is not null then raise exception 'Tu es déjà dans une secte'; end if;
  select id into v_id from sectes where invite_code = upper(trim(p_invite_code));
  if v_id is null then raise exception 'Code inconnu'; end if;
  insert into secte_members (secte_id, user_id) values (v_id, auth.uid());
  return v_id;
end;
$$;

create or replace function public.search_profiles(p_query text)
returns table (user_id uuid, pseudo text, avatar_url text, has_secte boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.pseudo, p.avatar_url, exists (select 1 from secte_members where user_id = p.id)
  from profiles p
  where p.pseudo ilike trim(p_query) || '%' and p.id <> auth.uid()
  order by p.pseudo limit 10;
$$;

create or replace function public.add_secte_member(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_secte uuid := my_secte_id();
begin
  if v_secte is null or not is_gourou_of(v_secte) then raise exception 'Réservé au gourou'; end if;
  if exists (select 1 from secte_members where user_id = p_user_id) then
    raise exception 'Ce joueur est déjà dans une secte';
  end if;
  insert into secte_members (secte_id, user_id) values (v_secte, p_user_id);
end;
$$;

create or replace function public.remove_secte_member(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_secte uuid;
begin
  select secte_id into v_secte from secte_members where user_id = p_user_id;
  if v_secte is null then return; end if;
  if not (is_gourou_of(v_secte) or is_admin()) then raise exception 'Réservé au gourou'; end if;
  if exists (select 1 from secte_members where user_id = p_user_id and role = 'gourou') then
    raise exception 'Le gourou ne peut pas être retiré : transmets le rôle ou dissous la secte';
  end if;
  delete from secte_members where user_id = p_user_id;
end;
$$;

create or replace function public.leave_secte()
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from secte_members where user_id = auth.uid() and role = 'gourou') then
    raise exception 'Transmets ton rôle de gourou ou dissous la secte avant de partir';
  end if;
  delete from secte_members where user_id = auth.uid();
end;
$$;

create or replace function public.transfer_gourou(p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_secte uuid := my_secte_id();
begin
  if v_secte is null or not is_gourou_of(v_secte) then raise exception 'Réservé au gourou'; end if;
  if not exists (select 1 from secte_members where secte_id = v_secte and user_id = p_user_id) then
    raise exception 'Ce joueur n''est pas dans ta secte';
  end if;
  update secte_members set role = 'disciple' where secte_id = v_secte and user_id = auth.uid();
  update secte_members set role = 'gourou' where secte_id = v_secte and user_id = p_user_id;
end;
$$;

create or replace function public.dissolve_secte(p_secte_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (is_gourou_of(p_secte_id) or is_admin()) then raise exception 'Réservé au gourou'; end if;
  delete from sectes where id = p_secte_id;
end;
$$;

-- =========================================================
-- 6. COURSES : CRÉER, CHERCHER, REJOINDRE
-- =========================================================

create or replace function public.create_challenge(
  p_mode text,
  p_name text,
  p_team_size int,
  p_duration_days int,
  p_starts_at timestamptz,
  p_nb_teams int default 2
)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_secte uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if p_mode not in ('ouverte', 'battle_royale') then raise exception 'Mode inconnu'; end if;
  if p_starts_at < now() - interval '1 minute' then raise exception 'La date de départ est passée'; end if;

  if p_mode = 'battle_royale' then
    v_secte := my_secte_id();
    if v_secte is null or not is_gourou_of(v_secte) then
      raise exception 'Seul un gourou crée une battle royale';
    end if;
  end if;

  insert into challenges (name, mode, secte_id, team_size, nb_teams, duration_days, starts_at, ends_at, created_by)
  values (p_name, p_mode, v_secte, p_team_size,
          case when p_mode = 'ouverte' then 2 else p_nb_teams end,
          p_duration_days, p_starts_at, p_starts_at + make_interval(days => p_duration_days), auth.uid())
  returning id into v_id;

  insert into participations (user_id, challenge_id) values (auth.uid(), v_id);
  return v_id;
end;
$$;

-- Page "Rechercher une course" : courses ouvertes qui attendent des joueurs
create or replace function public.search_open_challenges(p_team_size int default null, p_duration_days int default null)
returns table (id uuid, name text, team_size int, duration_days int, starts_at timestamptz,
               players int, places_left int)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.team_size, c.duration_days, c.starts_at,
         count(p.id)::int, (c.team_size * c.nb_teams - count(p.id))::int
  from challenges c
  left join participations p on p.challenge_id = c.id
  where c.mode = 'ouverte' and c.status = 'inscriptions' and c.starts_at > now()
    and (p_team_size is null or c.team_size = p_team_size)
    and (p_duration_days is null or c.duration_days = p_duration_days)
    and not is_participant(c.id)
  group by c.id
  having count(p.id) < c.team_size * c.nb_teams
  order by c.starts_at
  limit 30;
$$;

create or replace function public.join_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_c challenges; v_n int;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into v_c from challenges where id = p_challenge_id for update;
  if v_c.id is null then raise exception 'Course introuvable'; end if;
  if v_c.status <> 'inscriptions' then raise exception 'Les inscriptions sont fermées'; end if;
  if v_c.mode = 'mission_divine' then raise exception 'Les missions divines se rejoignent via le gourou'; end if;
  if v_c.mode = 'battle_royale' and v_c.secte_id is distinct from my_secte_id() then
    raise exception 'Course réservée aux membres de la secte';
  end if;
  select count(*) into v_n from participations where challenge_id = p_challenge_id;
  if v_n >= v_c.team_size * v_c.nb_teams then raise exception 'Course complète'; end if;
  insert into participations (user_id, challenge_id) values (auth.uid(), p_challenge_id)
  on conflict do nothing;
end;
$$;

create or replace function public.leave_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from participations p using challenges c
  where c.id = p.challenge_id and c.status = 'inscriptions' and c.mode <> 'mission_divine'
    and p.challenge_id = p_challenge_id and p.user_id = auth.uid();
end;
$$;

-- Mes courses en attente ou en cours (un joueur peut en avoir plusieurs)
create or replace function public.get_my_challenges()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'challenge', to_jsonb(c),
    'team', to_jsonb(t),
    'players', (select count(*) from participations where challenge_id = c.id),
    'places', c.team_size * c.nb_teams
  ) order by (c.status = 'en_cours') desc, c.starts_at), '[]'::jsonb)
  from participations p
  join challenges c on c.id = p.challenge_id
  left join teams t on t.id = p.team_id
  where p.user_id = auth.uid() and c.status in ('inscriptions', 'en_cours');
$$;

-- =========================================================
-- 7. MISSION DIVINE (secte contre secte, chaque lundi)
-- =========================================================

create or replace function public.register_mission(p_player_ids uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_secte uuid := my_secte_id(); v_entry uuid; v_n int := coalesce(array_length(p_player_ids, 1), 0);
begin
  if v_secte is null or not is_gourou_of(v_secte) then raise exception 'Réservé au gourou'; end if;
  if v_n not between 3 and 5 then raise exception 'Choisis entre 3 et 5 coureurs'; end if;
  if (select count(*) from secte_members where secte_id = v_secte and user_id = any (p_player_ids)) <> v_n then
    raise exception 'Tous les coureurs doivent être membres de la secte';
  end if;

  insert into mission_entries (secte_id, week_start) values (v_secte, next_monday())
  on conflict (secte_id, week_start) do update set status = 'en_attente'
  returning id into v_entry;

  delete from mission_entry_players where entry_id = v_entry;
  insert into mission_entry_players (entry_id, user_id) select v_entry, unnest(p_player_ids);
  return v_entry;
end;
$$;

create or replace function public.unregister_mission()
returns void language plpgsql security definer set search_path = public as $$
declare v_secte uuid := my_secte_id();
begin
  if v_secte is null or not is_gourou_of(v_secte) then raise exception 'Réservé au gourou'; end if;
  delete from mission_entries where secte_id = v_secte and status = 'en_attente';
end;
$$;

-- Crée la course d'une paire de sectes
create or replace function public.create_mission(p_entry_a uuid, p_entry_b uuid, p_week date)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_ch uuid; v_team uuid; v_entry uuid; v_s sectes; v_n int;
begin
  select count(*) into v_n from mission_entry_players where entry_id = p_entry_a;
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, status)
  values ('Mission divine', 'mission_divine', v_n, 2, 7,
          paris_midnight(p_week), paris_midnight(p_week + 7), 'en_cours')
  returning id into v_ch;

  foreach v_entry in array array[p_entry_a, p_entry_b] loop
    select s.* into v_s from mission_entries e join sectes s on s.id = e.secte_id where e.id = v_entry;
    insert into teams (challenge_id, secte_id, name, color) values (v_ch, v_s.id, v_s.name, v_s.color)
    returning id into v_team;
    insert into channels (challenge_id, team_id, type) values (v_ch, v_team, 'team');
    insert into participations (user_id, challenge_id, team_id)
      select user_id, v_ch, v_team from mission_entry_players where entry_id = v_entry;
    update mission_entries set status = 'appariee', challenge_id = v_ch where id = v_entry;
  end loop;

  insert into channels (challenge_id, type) values (v_ch, 'general');
  update challenges set name = 'Mission divine : ' ||
    (select string_agg(name, ' vs ' order by name) from teams where challenge_id = v_ch)
  where id = v_ch;
  return v_ch;
end;
$$;

-- Lundi 00:00 : duels au hasard entre sectes engagées avec le même nombre de coureurs.
-- Une secte sans adversaire reste engagée pour le lundi suivant.
create or replace function public.form_missions()
returns int language plpgsql security definer set search_path = public as $$
declare
  v_week date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  v_size int; v_ids uuid[]; i int; v_count int := 0;
begin
  for v_size in
    select distinct (select count(*) from mission_entry_players p where p.entry_id = e.id)
    from mission_entries e where e.status = 'en_attente' and e.week_start <= v_week
  loop
    select array_agg(id order by random()) into v_ids
    from mission_entries e
    where e.status = 'en_attente' and e.week_start <= v_week
      and (select count(*) from mission_entry_players p where p.entry_id = e.id) = v_size;

    i := 1;
    while i + 1 <= coalesce(array_length(v_ids, 1), 0) loop
      perform create_mission(v_ids[i], v_ids[i + 1], v_week);
      v_count := v_count + 1;
      i := i + 2;
    end loop;
  end loop;

  update mission_entries set week_start = v_week + 7
  where status = 'en_attente' and week_start <= v_week;
  return v_count;
end;
$$;

-- =========================================================
-- 8. LANCEMENT ET CLÔTURE
-- =========================================================

create or replace function public.launch_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_c challenges; v_n int; v_teams int; v_team_ids uuid[] := '{}'; v_tid uuid;
  v_names text[] := array['Foudres','Comètes','Fusées','Guépards','Tornades','Éclairs','Missiles','Furies','Rafales','Météores'];
  v_adj text[] := array['Rouges','Bleues','Jaunes','Vertes','Violettes','Orange','Roses','Noires','Blanches','Turquoise'];
  v_colors text[] := array['#E63946','#1D4ED8','#FACC15','#16A34A','#7C3AED','#F97316','#EC4899','#111827','#F5F5F4','#14B8A6'];
  v_offset int := floor(random() * 10)::int;
  i int; r record;
begin
  select * into v_c from challenges where id = p_challenge_id for update;
  if v_c.status <> 'inscriptions' or v_c.mode = 'mission_divine' then return; end if;

  select count(*) into v_n from participations where challenge_id = p_challenge_id;
  v_teams := least(v_c.nb_teams, v_n / 3);
  if v_teams < 2 then
    update challenges set status = 'annule' where id = p_challenge_id;
    return;
  end if;

  for i in 0 .. v_teams - 1 loop
    insert into teams (challenge_id, name, color)
    values (p_challenge_id, v_names[((i + v_offset) % 10) + 1] || ' ' || v_adj[(i % 10) + 1], v_colors[(i % 10) + 1])
    returning id into v_tid;
    v_team_ids := v_team_ids || v_tid;
    insert into channels (challenge_id, team_id, type) values (p_challenge_id, v_tid, 'team');
  end loop;
  insert into channels (challenge_id, type) values (p_challenge_id, 'general');

  i := 0;
  for r in select id from participations where challenge_id = p_challenge_id order by random() loop
    update participations set team_id = v_team_ids[(i % v_teams) + 1] where id = r.id;
    i := i + 1;
  end loop;

  update challenges set status = 'en_cours' where id = p_challenge_id;
end;
$$;

create or replace function public.close_challenge(p_challenge_id uuid)
returns void language sql security definer set search_path = public as $$
  update challenges set status = 'termine' where id = p_challenge_id and status = 'en_cours';
$$;

-- Appelée chaque minute par pg_cron
create or replace function public.tick_challenges()
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform form_missions();
  for r in select id from challenges where status = 'inscriptions' and starts_at <= now() loop
    perform launch_challenge(r.id);
  end loop;
  for r in select id from challenges where status = 'en_cours' and ends_at <= now() loop
    perform close_challenge(r.id);
  end loop;
end;
$$;

-- Mode démo (admin)
create or replace function public.start_challenge_now(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé à l''admin'; end if;
  update challenges set starts_at = now(), ends_at = now() + make_interval(days => duration_days)
  where id = p_challenge_id and status = 'inscriptions';
  perform launch_challenge(p_challenge_id);
end;
$$;

create or replace function public.end_challenge_now(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé à l''admin'; end if;
  update challenges set ends_at = now() where id = p_challenge_id and status = 'en_cours';
  perform close_challenge(p_challenge_id);
end;
$$;

create or replace function public.form_missions_now()
returns int language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé à l''admin'; end if;
  -- en démo : on avance les inscriptions de la semaine prochaine à cette semaine
  update mission_entries set week_start = date_trunc('week', now() at time zone 'Europe/Paris')::date
  where status = 'en_attente';
  return form_missions();
end;
$$;

-- =========================================================
-- 9. RUNS (contrat §4)
-- =========================================================

create or replace function public.sync_runs(p_runs jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_run jsonb; v_inserted int := 0; v_skipped int := 0;
  v_start timestamptz; v_end timestamptz; v_dist int;
  v_overlap runs; v_pseudo text; ch record;
begin
  if v_uid is null then raise exception 'Non connecté'; end if;
  select pseudo into v_pseudo from profiles where id = v_uid;

  for v_run in select * from jsonb_array_elements(p_runs) loop
    v_start := (v_run ->> 'started_at')::timestamptz;
    v_end := (v_run ->> 'ended_at')::timestamptz;
    v_dist := (v_run ->> 'distance_m')::int;

    if coalesce(v_run ->> 'recording_method', '') = 'manual' and v_run ->> 'source' <> 'manual_demo' then
      v_skipped := v_skipped + 1; continue;
    end if;
    if v_run ->> 'source' = 'manual_demo' and not is_admin() then
      v_skipped := v_skipped + 1; continue;
    end if;
    if exists (select 1 from runs where user_id = v_uid and source = v_run ->> 'source'
               and external_id = v_run ->> 'external_id') then
      v_skipped := v_skipped + 1; continue;
    end if;

    -- même run reçu via 2 applis (Garmin + Strava) : on garde le plus long
    select * into v_overlap from runs
    where user_id = v_uid and started_at < v_end and ended_at > v_start
    order by distance_m desc limit 1;
    if v_overlap.id is not null then
      if v_overlap.distance_m >= v_dist then v_skipped := v_skipped + 1; continue; end if;
      delete from runs where user_id = v_uid and started_at < v_end and ended_at > v_start;
    end if;

    insert into runs (user_id, source, external_id, data_origin, recording_method,
                      started_at, ended_at, duration_s, distance_m)
    values (v_uid, v_run ->> 'source', v_run ->> 'external_id', v_run ->> 'data_origin',
            v_run ->> 'recording_method', v_start, v_end, (v_run ->> 'duration_s')::int, v_dist);
    v_inserted := v_inserted + 1;
    if v_overlap.id is not null then continue; end if;

    for ch in
      select chn.id from participations p
      join challenges c on c.id = p.challenge_id and c.status = 'en_cours'
        and v_start >= c.starts_at and v_start < c.ends_at
      join channels chn on chn.team_id = p.team_id
      where p.user_id = v_uid
    loop
      insert into messages (channel_id, user_id, type, content)
      values (ch.id, null, 'run',
              v_pseudo || ' vient de claquer ' || replace(round(v_dist / 1000.0, 1)::text, '.', ',') || ' km');
    end loop;
  end loop;

  return jsonb_build_object('inserted', v_inserted, 'skipped', v_skipped);
end;
$$;

-- =========================================================
-- 10. DROITS D'EXÉCUTION
-- =========================================================

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.launch_challenge(uuid) from authenticated;
revoke execute on function public.close_challenge(uuid) from authenticated;
revoke execute on function public.tick_challenges() from authenticated;
revoke execute on function public.form_missions() from authenticated;
revoke execute on function public.create_mission(uuid, uuid, date) from authenticated;
revoke execute on function public.handle_new_user() from authenticated;

-- =========================================================
-- 11. TEMPS RÉEL + MÉDIAS
-- =========================================================

alter publication supabase_realtime add table public.runs, public.messages;

insert into storage.buckets (id, name, public) values ('chat-media', 'chat-media', false)
on conflict (id) do nothing;

-- Chemin : {channel_id}/{message_id}.{ext}
create policy chat_media_read on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and public.can_read_channel((storage.foldername(name))[1]::uuid));
create policy chat_media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and public.can_read_channel((storage.foldername(name))[1]::uuid));
