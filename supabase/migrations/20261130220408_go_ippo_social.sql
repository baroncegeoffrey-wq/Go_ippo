-- Go Ippo, 30/11 soir : messages, bravos, effort de la semaine, série, total du club, tirage équilibré.
-- Ajouts seulement (base partagée avec la version kill-km), sauf le tirage des équipes qui devient équilibré
-- (launch_challenge), une amélioration valable pour les deux versions.

-- ---------- 1. Mes messages : où en est chaque chat ----------
create table if not exists public.channel_reads (
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel_id uuid not null references public.channels(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, channel_id)
);
alter table public.channel_reads enable row level security;
create policy channel_reads_select on public.channel_reads for select to authenticated using (user_id = auth.uid());

create or replace function public.mark_channel_read(p_channel uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not can_read_channel(p_channel) then raise exception 'Salon introuvable'; end if;
  insert into channel_reads (user_id, channel_id, last_read_at) values (auth.uid(), p_channel, now())
  on conflict (user_id, channel_id) do update set last_read_at = now();
end $$;

-- tous mes chats ouverts : celui de mon club, et ceux de mes courses en cours ou finies depuis moins de 7 jours
create or replace function public.my_inbox()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with mine as (
    select ch.id, 'club' as kind, s.name as title, null::uuid as challenge_id, 0 as ord
    from channels ch join sectes s on s.id = ch.secte_id
    where ch.type = 'secte' and ch.secte_id = my_secte_id()
    union all
    select ch.id, case when ch.type = 'team' then 'equipe' else 'general' end,
      case when ch.type = 'team' then t.name || ' · ' || c.name else 'Général · ' || c.name end, c.id,
      case when ch.type = 'team' then 1 else 2 end
    from participations p
    join challenges c on c.id = p.challenge_id
    join channels ch on ch.challenge_id = c.id and (ch.type = 'general' or ch.team_id = p.team_id)
    left join teams t on t.id = ch.team_id
    where p.user_id = auth.uid() and (c.status = 'en_cours' or (c.status = 'termine' and c.ends_at > now() - interval '7 days'))
  )
  select coalesce(jsonb_agg(x order by x.ord, x.last_at desc nulls last), '[]'::jsonb) from (
    select m.id, m.kind, m.title, m.challenge_id, m.ord,
      lm.content as last_text, lp.pseudo as last_pseudo, lm.created_at as last_at,
      (select count(*) from messages mm where mm.channel_id = m.id and mm.user_id is distinct from auth.uid()
        and mm.created_at > coalesce((select r.last_read_at from channel_reads r where r.user_id = auth.uid() and r.channel_id = m.id), '-infinity'))::int as unread
    from mine m
    left join lateral (select * from messages where channel_id = m.id order by created_at desc limit 1) lm on true
    left join profiles lp on lp.id = lm.user_id
  ) x;
$$;

-- ---------- 2. Bravo sur un run ----------
create table if not exists public.run_cheers (
  run_id uuid not null references public.runs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (run_id, user_id)
);
alter table public.run_cheers enable row level security;
create policy run_cheers_select on public.run_cheers for select to authenticated using (user_id = auth.uid());

-- bravo / retirer le bravo, seulement sur le run d'un membre de mon club (pas sur le mien)
create or replace function public.toggle_cheer(p_run uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_owner uuid;
begin
  select user_id into v_owner from runs where id = p_run;
  if auth.uid() is null or v_owner is null or v_owner = auth.uid() or my_secte_id() is null
     or not exists (select 1 from secte_members where user_id = v_owner and secte_id = my_secte_id()) then
    raise exception 'Bravo impossible sur ce run';
  end if;
  if exists (select 1 from run_cheers where run_id = p_run and user_id = auth.uid()) then
    delete from run_cheers where run_id = p_run and user_id = auth.uid();
    return false;
  end if;
  insert into run_cheers (run_id, user_id) values (p_run, auth.uid());
  return true;
end $$;

-- les derniers runs du club : qui, quand, combien de km (jamais l'allure), et les bravos
create or replace function public.club_recent_runs()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x order by x.started_at desc), '[]'::jsonb) from (
    select r.id, r.user_id, pr.pseudo, r.started_at, r.distance_m, r.city, r.district,
      (select count(*) from run_cheers c where c.run_id = r.id)::int as cheers,
      exists (select 1 from run_cheers c where c.run_id = r.id and c.user_id = auth.uid()) as i_cheered
    from runs r
    join secte_members sm on sm.user_id = r.user_id and sm.secte_id = my_secte_id()
    join profiles pr on pr.id = r.user_id
    where r.started_at > now() - interval '14 days'
    order by r.started_at desc limit 15
  ) x;
$$;

-- ---------- 3. L'effort de la semaine : qui court plus que d'habitude ----------
-- habitude = km par jour sur les 28 jours avant le départ ; effort = km de la course / (habitude x jours écoulés).
-- Il faut au moins 4 km d'historique pour être comparé (sinon pas de rapport qui veuille dire quelque chose).
create or replace function public.challenge_efforts(p_challenge uuid)
returns table (user_id uuid, pseudo text, team_id uuid, race_m bigint, usual_m_per_day numeric, ratio numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  with c as (select * from challenges where id = p_challenge and can_see_challenge(p_challenge)),
  d as (select greatest(1, extract(epoch from (least(now(), c.ends_at) - c.starts_at)) / 86400.0) as days, c.* from c)
  select p.user_id, pr.pseudo, p.team_id,
    coalesce((select sum(r.distance_m) from runs r where r.user_id = p.user_id and r.started_at >= d.starts_at and r.started_at < d.ends_at), 0)::bigint,
    round(h.m / 28.0, 1),
    case when h.m >= 4000 then round(
      coalesce((select sum(r.distance_m) from runs r where r.user_id = p.user_id and r.started_at >= d.starts_at and r.started_at < d.ends_at), 0)
      / (h.m / 28.0 * d.days), 2) end
  from d
  join participations p on p.challenge_id = d.id
  join profiles pr on pr.id = p.user_id
  cross join lateral (select coalesce(sum(r.distance_m), 0)::numeric as m from runs r
    where r.user_id = p.user_id and r.started_at >= d.starts_at - interval '28 days' and r.started_at < d.starts_at) h;
$$;

-- ---------- 4. Ma série : semaines d'affilée avec au moins 1 run (heure de Paris) ----------
create or replace function public.my_streak()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_week date := date_trunc('week', now() at time zone 'Europe/Paris')::date; v_n int := 0; v_this boolean;
begin
  if auth.uid() is null then return jsonb_build_object('weeks', 0, 'this_week', false); end if;
  v_this := exists (select 1 from runs where user_id = auth.uid() and date_trunc('week', started_at at time zone 'Europe/Paris')::date = v_week);
  -- la semaine en cours compte si on a couru ; sinon la série court encore jusqu'à dimanche soir
  if not v_this then v_week := v_week - 7; end if;
  while exists (select 1 from runs where user_id = auth.uid() and date_trunc('week', started_at at time zone 'Europe/Paris')::date = v_week) loop
    v_n := v_n + 1; v_week := v_week - 7;
  end loop;
  return jsonb_build_object('weeks', v_n, 'this_week', v_this);
end $$;

-- ---------- 5. Total de km de chaque club depuis sa création (membres actuels) ----------
create or replace function public.club_totals()
returns table (secte_id uuid, total_m bigint, since timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, coalesce(sum(r.distance_m), 0)::bigint, s.created_at
  from sectes s
  left join secte_members sm on sm.secte_id = s.id
  left join runs r on r.user_id = sm.user_id and r.started_at >= s.created_at
  group by s.id, s.created_at;
$$;

-- ---------- 6. Tirage équilibré ----------
-- Avant : ordre au hasard. Maintenant : on classe les coureurs par km moyens par semaine sur les 8 dernières
-- semaines (au hasard à égalité, donc au hasard entre nouveaux), puis on distribue en serpentin
-- (1-2-3, 3-2-1, 1-2-3…) : chaque équipe reçoit un fort, un moyen, un débutant. Plus il y a d'historique, plus c'est fin.
create or replace function public.launch_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_c challenges; v_n int; v_teams int; v_team_ids uuid[] := '{}'; v_tid uuid;
  v_names text[] := array['Les Foudres','Les Comètes','Les Guépards','Les Tornades','Les Éclairs','Les Missiles','Les Furies','Les Rafales','Les Météores','Les Fusées'];
  v_colors text[] := array['#B9A6FF','#C8FF00','#2D5BFF','#FF6FB0','#9DB38A','#8FE3FF','#FFE14D','#111111'];
  v_offset int := floor(random() * 10)::int;
  v_coff int := floor(random() * 8)::int;
  i int; v_round int; v_pos int; r record;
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
    values (p_challenge_id, v_names[((i + v_offset) % 10) + 1], v_colors[((i + v_coff) % 8) + 1])
    returning id into v_tid;
    v_team_ids := v_team_ids || v_tid;
    insert into channels (challenge_id, team_id, type) values (p_challenge_id, v_tid, 'team');
  end loop;
  insert into channels (challenge_id, type) values (p_challenge_id, 'general');

  i := 0;
  for r in
    select p.id from participations p
    where p.challenge_id = p_challenge_id
    order by (select coalesce(sum(x.distance_m), 0) from runs x
              where x.user_id = p.user_id and x.started_at >= now() - interval '56 days') desc, random()
  loop
    v_round := i / v_teams; v_pos := i % v_teams;
    update participations
      set team_id = v_team_ids[(case when v_round % 2 = 0 then v_pos else v_teams - 1 - v_pos end) + 1]
      where id = r.id;
    i := i + 1;
  end loop;

  update challenges set status = 'en_cours' where id = p_challenge_id;
end;
$$;

revoke all on function public.mark_channel_read(uuid), public.my_inbox(), public.toggle_cheer(uuid), public.club_recent_runs(),
  public.challenge_efforts(uuid), public.my_streak(), public.club_totals() from public, anon;
grant execute on function public.mark_channel_read(uuid), public.my_inbox(), public.toggle_cheer(uuid), public.club_recent_runs(),
  public.challenge_efforts(uuid), public.my_streak(), public.club_totals() to authenticated;
