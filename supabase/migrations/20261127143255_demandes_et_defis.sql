-- Kill KM v3 (27/11)
-- 1. Entrer dans une secte = demande du disciple, validée ou refusée par le gourou (fin du code d'invitation)
-- 2. Mission divine facultative :
--    a. Défi direct : un gourou défie une autre secte pour le lundi suivant, l'autre accepte ou décline
--    b. Inscription libre : la secte cherche un adversaire au hasard
--    Pas d'adversaire / défi pas accepté au lundi 00:00 = annulé automatiquement

-- =========================================================
-- 1. DEMANDES D'ENTRÉE
-- =========================================================

drop function if exists public.join_secte(text);
drop function if exists public.add_secte_member(uuid);

alter table public.sectes drop column invite_code;
drop function if exists public.new_code();

create or replace function public.create_secte(p_name text, p_description text default null, p_color text default '#E63946')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if my_secte_id() is not null then raise exception 'Tu es déjà dans une secte'; end if;
  insert into sectes (name, description, color, created_by)
  values (trim(p_name), p_description, p_color, auth.uid())
  returning id into v_id;
  insert into secte_members (secte_id, user_id, role) values (v_id, auth.uid(), 'gourou');
  delete from secte_join_requests where user_id = auth.uid() and status = 'en_attente';
  return v_id;
end;
$$;

create table public.secte_join_requests (
  id uuid primary key default gen_random_uuid(),
  secte_id uuid not null references public.sectes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  message text,
  status text not null default 'en_attente' check (status in ('en_attente', 'acceptee', 'refusee')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create unique index one_pending_request on public.secte_join_requests (secte_id, user_id) where status = 'en_attente';

alter table public.secte_join_requests enable row level security;
create policy join_requests_select on public.secte_join_requests for select to authenticated
  using (user_id = auth.uid() or is_gourou_of(secte_id) or is_admin());

grant select (id, name, description, logo_url, color, created_by, created_at) on public.sectes to authenticated;

-- Liste des sectes à rejoindre
create or replace function public.search_sectes(p_query text default '')
returns table (id uuid, name text, description text, logo_url text, color text,
               members_count int, gourou_pseudo text, my_request text)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.description, s.logo_url, s.color,
         (select count(*)::int from secte_members m where m.secte_id = s.id),
         (select p.pseudo from secte_members m join profiles p on p.id = m.user_id
           where m.secte_id = s.id and m.role = 'gourou'),
         (select r.status from secte_join_requests r where r.secte_id = s.id and r.user_id = auth.uid()
           order by r.created_at desc limit 1)
  from sectes s
  where s.name ilike '%' || coalesce(trim(p_query), '') || '%'
  order by s.name limit 30;
$$;

create or replace function public.request_join_secte(p_secte_id uuid, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if my_secte_id() is not null then raise exception 'Tu es déjà dans une secte'; end if;
  if not exists (select 1 from sectes where id = p_secte_id) then raise exception 'Secte introuvable'; end if;
  insert into secte_join_requests (secte_id, user_id, message) values (p_secte_id, auth.uid(), p_message)
  on conflict (secte_id, user_id) where status = 'en_attente' do nothing
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.cancel_join_request(p_secte_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from secte_join_requests where secte_id = p_secte_id and user_id = auth.uid() and status = 'en_attente';
$$;

create or replace function public.answer_join_request(p_request_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_r secte_join_requests;
begin
  select * into v_r from secte_join_requests where id = p_request_id and status = 'en_attente' for update;
  if v_r.id is null then raise exception 'Demande introuvable'; end if;
  if not (is_gourou_of(v_r.secte_id) or is_admin()) then raise exception 'Réservé au gourou'; end if;

  if p_accept then
    if exists (select 1 from secte_members where user_id = v_r.user_id) then
      update secte_join_requests set status = 'refusee', answered_at = now() where id = p_request_id;
      raise exception 'Ce joueur a déjà rejoint une autre secte';
    end if;
    insert into secte_members (secte_id, user_id) values (v_r.secte_id, v_r.user_id);
    update secte_join_requests set status = 'acceptee', answered_at = now() where id = p_request_id;
    -- ses autres demandes en attente tombent
    delete from secte_join_requests where user_id = v_r.user_id and status = 'en_attente';
  else
    update secte_join_requests set status = 'refusee', answered_at = now() where id = p_request_id;
  end if;
end;
$$;

-- =========================================================
-- 2. MISSION DIVINE : DÉFIS DIRECTS + INSCRIPTION LIBRE
-- =========================================================

alter table public.mission_entries drop constraint mission_entries_status_check;
alter table public.mission_entries add constraint mission_entries_status_check
  check (status in ('en_attente', 'appariee', 'annulee'));

create table public.mission_duels (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  challenger_secte_id uuid not null references public.sectes (id) on delete cascade,
  defender_secte_id uuid not null references public.sectes (id) on delete cascade,
  team_size int not null check (team_size between 3 and 5),
  status text not null default 'propose'
    check (status in ('propose', 'accepte', 'decline', 'annule', 'lance')),
  challenge_id uuid references public.challenges (id) on delete set null,
  created_at timestamptz not null default now(),
  check (challenger_secte_id <> defender_secte_id)
);

create table public.mission_duel_players (
  duel_id uuid not null references public.mission_duels (id) on delete cascade,
  secte_id uuid not null references public.sectes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (duel_id, user_id)
);

alter table public.mission_duels enable row level security;
alter table public.mission_duel_players enable row level security;
create policy duels_select on public.mission_duels for select to authenticated
  using (challenger_secte_id = my_secte_id() or defender_secte_id = my_secte_id() or is_admin());
create policy duel_players_select on public.mission_duel_players for select to authenticated
  using (exists (select 1 from mission_duels d where d.id = duel_id
                 and (d.challenger_secte_id = my_secte_id() or d.defender_secte_id = my_secte_id() or is_admin())));

-- une secte est-elle déjà prise pour ce lundi ?
create or replace function public.secte_busy(p_secte uuid, p_week date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from mission_duels where week_start = p_week and status = 'accepte'
                 and p_secte in (challenger_secte_id, defender_secte_id));
$$;

create or replace function public.check_runners(p_secte uuid, p_player_ids uuid[])
returns int language plpgsql stable security definer set search_path = public as $$
declare v_n int := coalesce(array_length(p_player_ids, 1), 0);
begin
  if v_n not between 3 and 5 then raise exception 'Choisis entre 3 et 5 coureurs'; end if;
  if (select count(distinct user_id) from secte_members where secte_id = p_secte and user_id = any (p_player_ids)) <> v_n then
    raise exception 'Tous les coureurs doivent être membres de la secte';
  end if;
  return v_n;
end;
$$;

create or replace function public.challenge_secte(p_defender_secte_id uuid, p_player_ids uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_secte uuid := my_secte_id(); v_n int; v_id uuid; v_week date := next_monday();
begin
  if v_secte is null or not is_gourou_of(v_secte) then raise exception 'Réservé au gourou'; end if;
  if p_defender_secte_id = v_secte then raise exception 'Tu ne peux pas défier ta propre secte'; end if;
  if not exists (select 1 from sectes where id = p_defender_secte_id) then raise exception 'Secte introuvable'; end if;
  if secte_busy(v_secte, v_week) then raise exception 'Ta secte a déjà une mission divine lundi'; end if;
  if secte_busy(p_defender_secte_id, v_week) then raise exception 'Cette secte a déjà une mission divine lundi'; end if;
  if exists (select 1 from mission_duels where week_start = v_week and status = 'propose'
             and challenger_secte_id = v_secte and defender_secte_id = p_defender_secte_id) then
    raise exception 'Défi déjà envoyé';
  end if;
  v_n := check_runners(v_secte, p_player_ids);

  insert into mission_duels (week_start, challenger_secte_id, defender_secte_id, team_size)
  values (v_week, v_secte, p_defender_secte_id, v_n) returning id into v_id;
  insert into mission_duel_players (duel_id, secte_id, user_id) select v_id, v_secte, unnest(p_player_ids);
  return v_id;
end;
$$;

create or replace function public.answer_duel(p_duel_id uuid, p_accept boolean, p_player_ids uuid[] default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_d mission_duels;
begin
  select * into v_d from mission_duels where id = p_duel_id and status = 'propose' for update;
  if v_d.id is null then raise exception 'Défi introuvable ou déjà traité'; end if;
  if not is_gourou_of(v_d.defender_secte_id) then raise exception 'Réservé au gourou de la secte défiée'; end if;

  if not p_accept then
    update mission_duels set status = 'decline' where id = p_duel_id;
    return;
  end if;

  if check_runners(v_d.defender_secte_id, p_player_ids) <> v_d.team_size then
    raise exception 'Il faut aligner % coureurs, comme l''adversaire', v_d.team_size;
  end if;
  if secte_busy(v_d.defender_secte_id, v_d.week_start) or secte_busy(v_d.challenger_secte_id, v_d.week_start) then
    raise exception 'Une des deux sectes a déjà une mission divine ce lundi';
  end if;

  insert into mission_duel_players (duel_id, secte_id, user_id)
    select p_duel_id, v_d.defender_secte_id, unnest(p_player_ids);
  update mission_duels set status = 'accepte' where id = p_duel_id;

  -- les deux sectes sont prises : leurs autres défis et inscriptions libres de la semaine tombent
  update mission_duels set status = 'annule'
  where week_start = v_d.week_start and status = 'propose' and id <> p_duel_id
    and (challenger_secte_id in (v_d.challenger_secte_id, v_d.defender_secte_id)
         or defender_secte_id in (v_d.challenger_secte_id, v_d.defender_secte_id));
  delete from mission_entries where week_start = v_d.week_start and status = 'en_attente'
    and secte_id in (v_d.challenger_secte_id, v_d.defender_secte_id);
end;
$$;

create or replace function public.cancel_duel(p_duel_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update mission_duels set status = 'annule'
  where id = p_duel_id and status = 'propose' and is_gourou_of(challenger_secte_id);
end;
$$;

-- Inscription libre : refusée si la secte a déjà un défi accepté ce lundi
create or replace function public.register_mission(p_player_ids uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_secte uuid := my_secte_id(); v_entry uuid;
begin
  if v_secte is null or not is_gourou_of(v_secte) then raise exception 'Réservé au gourou'; end if;
  perform check_runners(v_secte, p_player_ids);
  if secte_busy(v_secte, next_monday()) then raise exception 'Ta secte a déjà une mission divine lundi'; end if;

  insert into mission_entries (secte_id, week_start) values (v_secte, next_monday())
  on conflict (secte_id, week_start) do update set status = 'en_attente'
  returning id into v_entry;

  delete from mission_entry_players where entry_id = v_entry;
  insert into mission_entry_players (entry_id, user_id) select v_entry, unnest(p_player_ids);
  return v_entry;
end;
$$;

-- Crée une mission entre deux sectes à partir de leurs coureurs
create or replace function public.create_mission_v2(p_week date, p_secte_a uuid, p_players_a uuid[], p_secte_b uuid, p_players_b uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_ch uuid; v_team uuid; v_s sectes; i int; v_players uuid[];
begin
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, status)
  values ('Mission divine', 'mission_divine', array_length(p_players_a, 1), 2, 7,
          paris_midnight(p_week), paris_midnight(p_week + 7), 'en_cours')
  returning id into v_ch;

  for i in 1..2 loop
    select * into v_s from sectes where id = case i when 1 then p_secte_a else p_secte_b end;
    v_players := case i when 1 then p_players_a else p_players_b end;
    insert into teams (challenge_id, secte_id, name, color) values (v_ch, v_s.id, v_s.name, v_s.color)
    returning id into v_team;
    insert into channels (challenge_id, team_id, type) values (v_ch, v_team, 'team');
    insert into participations (user_id, challenge_id, team_id) select unnest(v_players), v_ch, v_team;
  end loop;

  insert into channels (challenge_id, type) values (v_ch, 'general');
  update challenges set name = 'Mission divine : ' ||
    (select string_agg(name, ' vs ' order by name) from teams where challenge_id = v_ch)
  where id = v_ch;
  return v_ch;
end;
$$;

drop function if exists public.create_mission(uuid, uuid, date);

-- Lundi 00:00 : 1) défis acceptés lancés, défis sans réponse annulés
--               2) inscriptions libres appariées au hasard, les autres annulées
create or replace function public.form_missions()
returns int language plpgsql security definer set search_path = public as $$
declare
  v_week date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
  d record; v_size int; v_ids uuid[]; i int; v_count int := 0; v_ch uuid;
begin
  for d in select * from mission_duels where week_start <= v_week and status = 'accepte' loop
    v_ch := create_mission_v2(v_week,
      d.challenger_secte_id, array(select user_id from mission_duel_players where duel_id = d.id and secte_id = d.challenger_secte_id),
      d.defender_secte_id, array(select user_id from mission_duel_players where duel_id = d.id and secte_id = d.defender_secte_id));
    update mission_duels set status = 'lance', challenge_id = v_ch where id = d.id;
    v_count := v_count + 1;
  end loop;
  update mission_duels set status = 'annule' where week_start <= v_week and status = 'propose';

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
      v_ch := create_mission_v2(v_week,
        (select secte_id from mission_entries where id = v_ids[i]),
        array(select user_id from mission_entry_players where entry_id = v_ids[i]),
        (select secte_id from mission_entries where id = v_ids[i + 1]),
        array(select user_id from mission_entry_players where entry_id = v_ids[i + 1]));
      update mission_entries set status = 'appariee', challenge_id = v_ch where id in (v_ids[i], v_ids[i + 1]);
      v_count := v_count + 1;
      i := i + 2;
    end loop;
  end loop;

  -- pas d'adversaire : annulé
  update mission_entries set status = 'annulee' where status = 'en_attente' and week_start <= v_week;
  return v_count;
end;
$$;

create or replace function public.form_missions_now()
returns int language plpgsql security definer set search_path = public as $$
declare v_week date := date_trunc('week', now() at time zone 'Europe/Paris')::date;
begin
  if not is_admin() then raise exception 'Réservé à l''admin'; end if;
  update mission_entries set week_start = v_week where status = 'en_attente';
  update mission_duels set week_start = v_week where status in ('propose', 'accepte');
  return form_missions();
end;
$$;

-- Ma secte : membres, demandes en attente (gourou), défis et inscription de la semaine
create or replace function public.my_secte()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'secte', to_jsonb(s),
    'my_role', m.role,
    'members', (select jsonb_agg(jsonb_build_object('user_id', p.id, 'pseudo', p.pseudo,
                                 'avatar_url', p.avatar_url, 'role', sm.role) order by sm.role desc, p.pseudo)
                from secte_members sm join profiles p on p.id = sm.user_id where sm.secte_id = s.id),
    'join_requests', case when m.role = 'gourou' then
        (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'user_id', p.id, 'pseudo', p.pseudo,
                 'avatar_url', p.avatar_url, 'message', r.message, 'created_at', r.created_at) order by r.created_at), '[]'::jsonb)
         from secte_join_requests r join profiles p on p.id = r.user_id
         where r.secte_id = s.id and r.status = 'en_attente') end,
    'duels', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', d.id, 'week_start', d.week_start, 'status', d.status, 'team_size', d.team_size,
                 'direction', case when d.challenger_secte_id = s.id then 'envoye' else 'recu' end,
                 'opponent', (select jsonb_build_object('id', o.id, 'name', o.name, 'color', o.color) from sectes o
                              where o.id = case when d.challenger_secte_id = s.id then d.defender_secte_id else d.challenger_secte_id end)
               ) order by d.created_at desc), '[]'::jsonb)
              from mission_duels d where s.id in (d.challenger_secte_id, d.defender_secte_id)
                and d.week_start >= date_trunc('week', now() at time zone 'Europe/Paris')::date),
    'mission_entry', (select jsonb_build_object('week_start', e.week_start, 'status', e.status,
                        'players', (select jsonb_agg(user_id) from mission_entry_players where entry_id = e.id))
                      from mission_entries e where e.secte_id = s.id order by e.week_start desc limit 1)
  )
  from secte_members m join sectes s on s.id = m.secte_id
  where m.user_id = auth.uid();
$$;

-- Droits
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.launch_challenge(uuid) from authenticated;
revoke execute on function public.close_challenge(uuid) from authenticated;
revoke execute on function public.tick_challenges() from authenticated;
revoke execute on function public.form_missions() from authenticated;
revoke execute on function public.create_mission_v2(date, uuid, uuid[], uuid, uuid[]) from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
