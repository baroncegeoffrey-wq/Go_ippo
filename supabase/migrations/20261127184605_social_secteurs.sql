-- Social : profils public / secret, abonnements, lieux des runs, divinités de secteur.

-- 1. Profil public ou secret ------------------------------------------------
alter table public.profiles add column if not exists visibility text not null default 'public'
  check (visibility in ('public', 'secret'));
grant update (visibility) on public.profiles to authenticated;

-- 2. Abonnements -----------------------------------------------------------
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followed_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'en_attente' check (status in ('en_attente', 'accepte')),
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index if not exists follows_followed on public.follows (followed_id, status);
alter table public.follows enable row level security;
-- lecture : ce qui me concerne ; écriture uniquement par les fonctions
drop policy if exists follows_select on public.follows;
create policy follows_select on public.follows for select to authenticated
  using (follower_id = auth.uid() or followed_id = auth.uid());
revoke insert, update, delete on public.follows from authenticated, anon;

create or replace function public.can_see_perfs(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_user = auth.uid()
    or exists (select 1 from profiles where id = p_user and visibility = 'public')
    or exists (select 1 from follows where follower_id = auth.uid() and followed_id = p_user and status = 'accepte');
$$;

create or replace function public.follow_user(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if p_user = auth.uid() then raise exception 'Tu ne peux pas te suivre toi-même'; end if;
  select case visibility when 'public' then 'accepte' else 'en_attente' end into v_status from profiles where id = p_user;
  if v_status is null then raise exception 'Coureur introuvable'; end if;
  insert into follows (follower_id, followed_id, status) values (auth.uid(), p_user, v_status)
  on conflict (follower_id, followed_id) do nothing;
  return (select status from follows where follower_id = auth.uid() and followed_id = p_user);
end;
$$;

create or replace function public.unfollow_user(p_user uuid)
returns void language sql security definer set search_path = public as $$
  delete from follows where follower_id = auth.uid() and followed_id = p_user;
$$;

-- le coureur suivi accepte / refuse, ou retire un abonné
create or replace function public.answer_follow(p_follower uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_accept then
    update follows set status = 'accepte' where follower_id = p_follower and followed_id = auth.uid();
  else
    delete from follows where follower_id = p_follower and followed_id = auth.uid();
  end if;
  if not found then raise exception 'Demande introuvable'; end if;
end;
$$;

-- passer en public valide les demandes en attente
create or replace function public.set_visibility(p_visibility text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_visibility not in ('public', 'secret') then raise exception 'Valeur inconnue'; end if;
  update profiles set visibility = p_visibility where id = auth.uid();
  if p_visibility = 'public' then
    update follows set status = 'accepte' where followed_id = auth.uid() and status = 'en_attente';
  end if;
end;
$$;

create or replace function public.my_follows()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'visibility', (select visibility from profiles where id = auth.uid()),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('user_id', p.id, 'pseudo', p.pseudo, 'avatar_url', p.avatar_url) order by f.created_at desc)
                 from follows f join profiles p on p.id = f.follower_id where f.followed_id = auth.uid() and f.status = 'en_attente'), '[]'),
    'followers', coalesce((select jsonb_agg(jsonb_build_object('user_id', p.id, 'pseudo', p.pseudo) order by p.pseudo)
                 from follows f join profiles p on p.id = f.follower_id where f.followed_id = auth.uid() and f.status = 'accepte'), '[]'),
    'following', coalesce((select jsonb_agg(jsonb_build_object('user_id', p.id, 'pseudo', p.pseudo, 'status', f.status) order by p.pseudo)
                 from follows f join profiles p on p.id = f.followed_id where f.follower_id = auth.uid()), '[]'));
$$;

-- 3. Lieu des runs ------------------------------------------------------------
alter table public.runs add column if not exists city text;
alter table public.runs add column if not exists district text;
alter table public.runs add column if not exists start_lat double precision;
alter table public.runs add column if not exists start_lng double precision;
create index if not exists runs_zone on public.runs (city, district, started_at);

-- sync_runs garde les mêmes règles et enregistre en plus le lieu
create or replace function public.sync_runs(p_runs jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_run jsonb; v_inserted int := 0; v_skipped int := 0;
  v_start timestamptz; v_end timestamptz; v_dist int; v_src text;
  v_overlap runs; v_pseudo text; ch record;
begin
  if v_uid is null then raise exception 'Non connecté'; end if;
  select pseudo into v_pseudo from profiles where id = v_uid;

  for v_run in select * from jsonb_array_elements(p_runs) loop
    v_src := v_run ->> 'source';
    v_start := (v_run ->> 'started_at')::timestamptz;
    v_end := (v_run ->> 'ended_at')::timestamptz;
    v_dist := (v_run ->> 'distance_m')::int;

    -- Health Connect : les séances saisies à la main ne comptent pas
    if v_src in ('health_connect', 'apple_health') and coalesce(v_run ->> 'recording_method', '') = 'manual' then
      v_skipped := v_skipped + 1; continue;
    end if;
    if v_src = 'manual_demo' and not is_admin() then v_skipped := v_skipped + 1; continue; end if;
    if v_src = 'capture' and coalesce(v_run ->> 'proof_url', '') = '' then
      raise exception 'Une capture est obligatoire';
    end if;
    if v_start > now() + interval '10 minutes' then raise exception 'Un run ne peut pas être dans le futur'; end if;
    if v_dist > 100000 then raise exception 'Plus de 100 km ? Vraiment ?'; end if;

    if exists (select 1 from runs where user_id = v_uid and source = v_src and external_id = v_run ->> 'external_id') then
      v_skipped := v_skipped + 1; continue;
    end if;

    select * into v_overlap from runs
    where user_id = v_uid and started_at < v_end and ended_at > v_start
    order by distance_m desc limit 1;
    if v_overlap.id is not null then
      if v_overlap.distance_m >= v_dist then v_skipped := v_skipped + 1; continue; end if;
      delete from runs where user_id = v_uid and started_at < v_end and ended_at > v_start;
    end if;

    insert into runs (user_id, source, external_id, data_origin, recording_method,
                      started_at, ended_at, duration_s, distance_m, proof_url,
                      city, district, start_lat, start_lng)
    values (v_uid, v_src, v_run ->> 'external_id', v_run ->> 'data_origin',
            v_run ->> 'recording_method', v_start, v_end, (v_run ->> 'duration_s')::int, v_dist,
            v_run ->> 'proof_url',
            nullif(left(trim(v_run ->> 'city'), 60), ''), nullif(left(trim(v_run ->> 'district'), 60), ''),
            (v_run ->> 'start_lat')::double precision, (v_run ->> 'start_lng')::double precision);
    v_inserted := v_inserted + 1;
    if v_overlap.id is not null then continue; end if;

    for ch in
      select chn.id from participations p
      join challenges c on c.id = p.challenge_id and c.status = 'en_cours'
        and v_start >= c.starts_at and v_start < c.ends_at
      join channels chn on chn.team_id = p.team_id
      where p.user_id = v_uid
    loop
      insert into messages (channel_id, user_id, type, content, media_url)
      values (ch.id, null, 'run',
              v_pseudo || ' vient de claquer ' || replace(round(v_dist / 1000.0, 1)::text, '.', ',') || ' km'
                || case v_src when 'capture' then ' (capture)' when 'gpx' then ' (GPX)' else '' end,
              v_run ->> 'proof_url');
    end loop;
  end loop;

  return jsonb_build_object('inserted', v_inserted, 'skipped', v_skipped);
end;
$$;

revoke execute on function public.sync_runs(jsonb) from public, anon;

-- 4. Tableau de bord d'un coureur (réutilisé par mon compte et par les profils) ---
create or replace function public.user_dashboard(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  with r as (select * from runs where user_id = p_user),
  monday as (select (date_trunc('week', now() at time zone 'Europe/Paris'))::date as d)
  select jsonb_build_object(
    'week_days', (select jsonb_agg(coalesce((select sum(distance_m) from r
                     where (r.started_at at time zone 'Europe/Paris')::date = (select d from monday) + g), 0) order by g)
                  from generate_series(0, 6) g),
    'weeks', (select jsonb_agg(jsonb_build_object('week', to_char((select d from monday) - 7 * g, 'IW'),
                     'm', coalesce((select sum(distance_m) from r where (r.started_at at time zone 'Europe/Paris')::date
                                    >= (select d from monday) - 7 * g and (r.started_at at time zone 'Europe/Paris')::date
                                    < (select d from monday) - 7 * g + 7), 0)) order by g desc)
              from generate_series(0, 7) g),
    'by_mode', (select coalesce(jsonb_object_agg(mode, m), '{}'::jsonb) from (
                 select c.mode, sum(r.distance_m) as m
                 from r join participations p on p.user_id = r.user_id
                 join challenges c on c.id = p.challenge_id and r.started_at >= c.starts_at and r.started_at < c.ends_at
                 group by c.mode) x),
    'avg_pace_s', (select case when sum(distance_m) > 0 then round(sum(duration_s) / (sum(distance_m) / 1000.0)) end from r),
    'best_pace_s', (select min(round(duration_s / (distance_m / 1000.0))) from r where distance_m >= 1000),
    'longest_m', (select max(distance_m) from r),
    'runs_count', (select count(*) from r),
    'total_m', (select coalesce(sum(distance_m), 0) from r),
    'challenges_count', (select count(*) from participations p join challenges c on c.id = p.challenge_id
                         where p.user_id = p_user and c.status in ('en_cours', 'termine')),
    'wins_count', (select count(*) from participations p join challenges c on c.id = p.challenge_id and c.status = 'termine'
                   join team_scores ts on ts.team_id = p.team_id and ts.rank = 1 where p.user_id = p_user)
  );
$$;
revoke execute on function public.user_dashboard(uuid) from public, anon, authenticated;

create or replace function public.my_dashboard()
returns jsonb language sql stable security definer set search_path = public as $$
  select user_dashboard(auth.uid());
$$;

-- 5. Divinités de secteur (30 derniers jours, profils publics) ---------------------
create or replace view public.zone_ranking with (security_invoker = false) as
select r.city, r.district, r.user_id, p.pseudo, sum(r.distance_m)::int as total_m, count(*)::int as runs_count,
       rank() over (partition by r.city, r.district order by sum(r.distance_m) desc) as rank
from runs r join profiles p on p.id = r.user_id and p.visibility = 'public'
where r.city is not null and r.started_at >= now() - interval '30 days'
group by r.city, r.district, r.user_id, p.pseudo;
revoke all on public.zone_ranking from anon, authenticated;

create or replace function public.zone_legends(p_city text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with d as (
    select city, district, jsonb_agg(jsonb_build_object('user_id', user_id, 'pseudo', pseudo, 'total_m', total_m,
             'runs_count', runs_count, 'rank', rank) order by rank, pseudo) filter (where rank <= 5) as top,
           count(*) as runners, sum(total_m) as zone_m
    from zone_ranking where district is not null and (p_city is null or city = p_city)
    group by city, district
  ),
  c as (
    select city, user_id, pseudo, sum(total_m)::int as total_m,
           rank() over (partition by city order by sum(total_m) desc) as rank
    from zone_ranking where p_city is null or city = p_city group by city, user_id, pseudo
  )
  select jsonb_build_object(
    'cities', coalesce((select jsonb_agg(jsonb_build_object('city', city, 'user_id', user_id, 'pseudo', pseudo, 'total_m', total_m) order by total_m desc)
               from c where rank = 1), '[]'),
    'districts', coalesce((select jsonb_agg(jsonb_build_object('city', city, 'district', district, 'runners', runners,
               'zone_m', zone_m, 'top', top) order by zone_m desc) from d), '[]'),
    'mine', coalesce((select jsonb_agg(jsonb_build_object('city', city, 'district', district, 'rank', rank, 'total_m', total_m))
               from zone_ranking where user_id = auth.uid()), '[]'));
$$;

create or replace function public.user_titles(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(t), '[]') from (
    select jsonb_build_object('kind', 'secteur', 'label', 'Divinité · ' || district, 'city', city, 'total_m', total_m) as t
    from zone_ranking where user_id = p_user and rank = 1 and district is not null
    union all
    select jsonb_build_object('kind', 'ville', 'label', 'Divinité de ' || city, 'city', city, 'total_m', total_m)
    from (select city, user_id, sum(total_m)::int total_m, rank() over (partition by city order by sum(total_m) desc) rk
          from zone_ranking group by city, user_id) x where user_id = p_user and rk = 1
  ) s;
$$;
revoke execute on function public.user_titles(uuid) from public, anon, authenticated;

-- 6. Profil d'un coureur -------------------------------------------------------------
create or replace function public.get_profile(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_p profiles; v_see boolean; v_follow text; v_secte jsonb;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into v_p from profiles where id = p_user;
  if v_p.id is null then raise exception 'Coureur introuvable'; end if;
  v_see := can_see_perfs(p_user);
  select status into v_follow from follows where follower_id = auth.uid() and followed_id = p_user;
  select jsonb_build_object('id', s.id, 'name', s.name, 'color', s.color, 'role', m.role) into v_secte
  from secte_members m join sectes s on s.id = m.secte_id where m.user_id = p_user;
  return jsonb_build_object(
    'id', v_p.id, 'pseudo', v_p.pseudo, 'avatar_url', v_p.avatar_url, 'visibility', v_p.visibility,
    'is_me', p_user = auth.uid(), 'can_see', v_see, 'follow_status', v_follow, 'secte', v_secte,
    'followers_count', (select count(*) from follows where followed_id = p_user and status = 'accepte'),
    'following_count', (select count(*) from follows where follower_id = p_user and status = 'accepte'),
    'titles', case when v_see then user_titles(p_user) else '[]'::jsonb end,
    'dashboard', case when v_see then user_dashboard(p_user) end,
    'runs', case when v_see then (select coalesce(jsonb_agg(jsonb_build_object('started_at', started_at, 'distance_m', distance_m,
              'duration_s', duration_s, 'source', source, 'city', city, 'district', district) order by started_at desc), '[]')
              from (select * from runs where user_id = p_user order by started_at desc limit 12) r) end);
end;
$$;

do $$ declare f text; begin
  foreach f in array array['can_see_perfs(uuid)', 'follow_user(uuid)', 'unfollow_user(uuid)', 'answer_follow(uuid, boolean)',
                           'set_visibility(text)', 'my_follows()', 'my_dashboard()', 'zone_legends(text)', 'get_profile(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
