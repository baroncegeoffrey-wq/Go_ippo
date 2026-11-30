-- DA "D" : palette d'équipes et de sectes (lilas, citron, bleu électrique, sauge, rose, ciel, soleil, encre)
-- + tableau de bord du compte (graphiques)

alter table public.sectes alter column color set default '#B9A6FF';
update public.sectes set color = '#B9A6FF' where color not in
  ('#B9A6FF','#C8FF00','#2D5BFF','#9DB38A','#FF6FB0','#8FE3FF','#FFE14D','#111111');
alter table public.sectes add constraint sectes_color_palette check
  (color in ('#B9A6FF','#C8FF00','#2D5BFF','#9DB38A','#FF6FB0','#8FE3FF','#FFE14D','#111111'));

create or replace function public.create_secte(p_name text, p_description text default null, p_color text default '#B9A6FF')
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

create or replace function public.launch_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_c challenges; v_n int; v_teams int; v_team_ids uuid[] := '{}'; v_tid uuid;
  v_names text[] := array['Les Foudres','Les Comètes','Les Guépards','Les Tornades','Les Éclairs','Les Missiles','Les Furies','Les Rafales','Les Météores','Les Fusées'];
  v_colors text[] := array['#B9A6FF','#C8FF00','#2D5BFF','#FF6FB0','#9DB38A','#8FE3FF','#FFE14D','#111111'];
  v_offset int := floor(random() * 10)::int;
  v_coff int := floor(random() * 8)::int;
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
    values (p_challenge_id, v_names[((i + v_offset) % 10) + 1], v_colors[((i + v_coff) % 8) + 1])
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
revoke execute on function public.launch_challenge(uuid) from public, anon, authenticated;

-- Tableau de bord du compte
create or replace function public.my_dashboard()
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as uid),
  r as (select * from runs where user_id = (select uid from me)),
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
    'runs_count', (select count(*) from r)
  );
$$;
revoke execute on function public.my_dashboard() from public, anon;
grant execute on function public.my_dashboard() to authenticated;
