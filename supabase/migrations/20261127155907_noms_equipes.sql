-- Noms d'équipe sans faute d'accord ("Météores Bleues") et sans couleur trompeuse :
-- un nom de bande, la couleur est portée par l'équipe elle-même.
create or replace function public.launch_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_c challenges; v_n int; v_teams int; v_team_ids uuid[] := '{}'; v_tid uuid;
  v_names text[] := array['Les Foudres','Les Comètes','Les Guépards','Les Tornades','Les Éclairs','Les Missiles','Les Furies','Les Rafales','Les Météores','Les Fusées'];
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
    values (p_challenge_id, v_names[((i + v_offset) % 10) + 1], v_colors[(i % 10) + 1])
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
