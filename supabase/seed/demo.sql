-- Données de démo Kill KM : 20 coureurs, 4 sectes, 8 semaines de runs, courses en cours.
-- Comptes sans mot de passe (email @killkm.dev) : ils servent d'adversaires, pas à se connecter.
-- Suppression : delete from auth.users where email like '%@killkm.dev'; puis les sectes et courses orphelines.

select setseed(0.42);

-- 1. Coureurs -------------------------------------------------------------
insert into auth.users (id, instance_id, email, raw_user_meta_data, aud, role, email_confirmed_at, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', lower(p) || '@killkm.dev',
       jsonb_build_object('pseudo', p), 'authenticated', 'authenticated', now(), now() - interval '60 days', now()
from unnest(array['Yanis','Lea_Run','Ines','Karim','Sofiane','Camille','Theo','Manon','Nassim','Chloe',
                  'Bastien','Aicha','Lucas','Sarah','Mehdi','Julie','Hugo','Amina','Romain','Clara']) p;

create temp table demo_p as
select p.id, p.pseudo from profiles p join auth.users u on u.id = p.id where u.email like '%@killkm.dev';

-- jolis pseudos
update profiles set pseudo = case pseudo
  when 'Lea_Run' then 'Léa_Run' when 'Ines' then 'Inès' when 'Theo' then 'Théo' when 'Chloe' then 'Chloé'
  when 'Aicha' then 'Aïcha' else pseudo end
where id in (select id from demo_p);
update demo_p d set pseudo = p.pseudo from profiles p where p.id = d.id;

create or replace function pg_temp.pid(p text) returns uuid language sql as $$ select id from demo_p where pseudo = p $$;

-- 2. Sectes ---------------------------------------------------------------
insert into sectes (name, description, color, created_by) values
  ('Les Fils du Bitume', 'On ne court pas, on avale la ville.', '#2D5BFF', pg_temp.pid('Yanis')),
  ('Ordre du Dernier Kilomètre', 'Le dernier est toujours le plus beau.', '#C8FF00', pg_temp.pid('Karim')),
  ('Les Moines du Fractionné', 'Silence. Souffle. 30/30.', '#9DB38A', pg_temp.pid('Camille')),
  ('La Meute de Montsouris', 'On chasse en groupe, on rentre en groupe.', '#FF6FB0', pg_temp.pid('Nassim'));

insert into secte_members (secte_id, user_id, role)
select s.id, pg_temp.pid(m.p), m.r
from (values
  ('Les Fils du Bitume','Yanis','gourou'),('Les Fils du Bitume','Léa_Run','disciple'),('Les Fils du Bitume','Inès','disciple'),
  ('Les Fils du Bitume','Hugo','disciple'),('Les Fils du Bitume','Sarah','disciple'),
  ('Ordre du Dernier Kilomètre','Karim','gourou'),('Ordre du Dernier Kilomètre','Sofiane','disciple'),
  ('Ordre du Dernier Kilomètre','Bastien','disciple'),('Ordre du Dernier Kilomètre','Julie','disciple'),
  ('Les Moines du Fractionné','Camille','gourou'),('Les Moines du Fractionné','Théo','disciple'),
  ('Les Moines du Fractionné','Manon','disciple'),('Les Moines du Fractionné','Lucas','disciple'),
  ('La Meute de Montsouris','Nassim','gourou'),('La Meute de Montsouris','Chloé','disciple'),('La Meute de Montsouris','Aïcha','disciple')
) m(s, p, r) join sectes s on s.name = m.s;

-- la secte de Geoffrey (si elle existe) reçoit 2 membres et 2 demandes d'entrée
do $$ declare v_clan uuid; begin
  select id into v_clan from sectes where name = 'Clan Clan Qlan';
  if v_clan is null then return; end if;
  insert into secte_members (secte_id, user_id) values (v_clan, pg_temp.pid('Mehdi')), (v_clan, pg_temp.pid('Romain'))
  on conflict do nothing;
  insert into secte_join_requests (secte_id, user_id, message) values
    (v_clan, pg_temp.pid('Amina'), 'J''ai vu vos chronos, je veux en être.'),
    (v_clan, pg_temp.pid('Clara'), 'Dispo pour les missions du lundi !');
end $$;

-- 3. Runs : 8 semaines, 2 à 4 sorties par semaine ------------------------
insert into runs (user_id, source, external_id, data_origin, recording_method, started_at, ended_at, duration_s, distance_m)
select d.id, 'gpx', 'demo-' || d.id || '-' || n, 'com.garmin.android.apps.connectmobile', 'gpx',
       r.st, r.st + make_interval(secs => x.dur), x.dur, r.dist
from demo_p d
cross join generate_series(1, 26) n
cross join lateral (
  select (now() - make_interval(days => floor(random() * 55)::int, hours => floor(random() * 10)::int + 6)) as st,
         (4000 + floor(random() * 11000))::int as dist,
         (270 + floor(random() * 120))::int as pace
  where d.id is not null and n > 0
) r
cross join lateral (select (r.dist / 1000.0 * r.pace)::int as dur) x
where random() < 0.55;

-- quelques runs cette semaine pour animer les scores
insert into runs (user_id, source, external_id, data_origin, recording_method, started_at, ended_at, duration_s, distance_m)
select d.id, 'gpx', 'demo-wk-' || d.id || '-' || n, 'com.strava', 'gpx', r.st, r.st + make_interval(secs => x.dur), x.dur, r.dist
from demo_p d
cross join generate_series(1, 2) n
cross join lateral (
  select greatest(date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris' + interval '7 hours',
                  now() - make_interval(hours => (floor(random() * 80) + 2)::int)) as st,
         (5000 + floor(random() * 9000))::int as dist
  where d.id is not null and n > 0
) r
cross join lateral (select (r.dist / 1000.0 * (290 + floor(random() * 90)))::int as dur where r.dist > 0) x
where not exists (select 1 from runs o where o.user_id = d.id and o.started_at < r.st + make_interval(secs => x.dur)
                  and o.ended_at > r.st);

-- 4. Missions divines de cette semaine ------------------------------------
select create_mission_v2(
  date_trunc('week', now() at time zone 'Europe/Paris')::date,
  (select id from sectes where name = 'Les Fils du Bitume'),
  array[pg_temp.pid('Yanis'), pg_temp.pid('Léa_Run'), pg_temp.pid('Inès'), pg_temp.pid('Hugo')],
  (select id from sectes where name = 'Ordre du Dernier Kilomètre'),
  array[pg_temp.pid('Karim'), pg_temp.pid('Sofiane'), pg_temp.pid('Bastien'), pg_temp.pid('Julie')]);
select create_mission_v2(
  date_trunc('week', now() at time zone 'Europe/Paris')::date,
  (select id from sectes where name = 'Les Moines du Fractionné'),
  array[pg_temp.pid('Camille'), pg_temp.pid('Théo'), pg_temp.pid('Manon')],
  (select id from sectes where name = 'La Meute de Montsouris'),
  array[pg_temp.pid('Nassim'), pg_temp.pid('Chloé'), pg_temp.pid('Aïcha')]);

-- 5. Défi reçu par Clan Clan Qlan pour lundi prochain ----------------------
do $$ declare v_clan uuid; v_moines uuid; v_duel uuid; begin
  select id into v_clan from sectes where name = 'Clan Clan Qlan';
  select id into v_moines from sectes where name = 'Les Moines du Fractionné';
  if v_clan is null then return; end if;
  insert into mission_duels (week_start, challenger_secte_id, defender_secte_id, team_size)
  values (next_monday(), v_moines, v_clan, 3) returning id into v_duel;
  insert into mission_duel_players (duel_id, secte_id, user_id)
  values (v_duel, v_moines, pg_temp.pid('Camille')), (v_duel, v_moines, pg_temp.pid('Théo')), (v_duel, v_moines, pg_temp.pid('Lucas'));
end $$;

-- 6. Courses ouvertes ------------------------------------------------------
-- en cours : 3v3, lancée mardi, 5 jours
do $$ declare v_id uuid; p text; begin
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, created_by)
  values ('Les fous du dimanche', 'ouverte', 3, 2, 5,
          date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris' + interval '1 day',
          date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris' + interval '6 days', pg_temp.pid('Mehdi'))
  returning id into v_id;
  foreach p in array array['Mehdi','Romain','Amina','Clara','Sarah','Lucas'] loop
    insert into participations (user_id, challenge_id) values (pg_temp.pid(p), v_id);
  end loop;
  perform launch_challenge(v_id);
end $$;

-- en attente de joueurs : 4v4, départ lundi, 7 jours (2/8)
do $$ declare v_id uuid; begin
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, created_by)
  values ('Paris by night', 'ouverte', 4, 2, 7, paris_midnight(next_monday()), paris_midnight(next_monday()) + interval '7 days', pg_temp.pid('Hugo'))
  returning id into v_id;
  insert into participations (user_id, challenge_id) values (pg_temp.pid('Hugo'), v_id), (pg_temp.pid('Chloé'), v_id);
end $$;

-- en attente : 3v3, départ après-demain, 3 jours (5/6, il manque une personne)
do $$ declare v_id uuid; p text; begin
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, created_by)
  values ('Sprint du week-end', 'ouverte', 3, 2, 3, paris_midnight((now() at time zone 'Europe/Paris')::date + 2),
          paris_midnight((now() at time zone 'Europe/Paris')::date + 5), pg_temp.pid('Julie'))
  returning id into v_id;
  foreach p in array array['Julie','Théo','Aïcha','Bastien','Inès'] loop
    insert into participations (user_id, challenge_id) values (pg_temp.pid(p), v_id);
  end loop;
end $$;

-- 7. Battle royale chez les Fils du Bitume (inscriptions, 4/6) ---------------
do $$ declare v_id uuid; p text; begin
  insert into challenges (name, mode, secte_id, team_size, nb_teams, duration_days, starts_at, ends_at, created_by)
  values ('Le Grand Jugement', 'battle_royale', (select id from sectes where name = 'Les Fils du Bitume'), 3, 2, 4,
          paris_midnight((now() at time zone 'Europe/Paris')::date + 1), paris_midnight((now() at time zone 'Europe/Paris')::date + 5),
          pg_temp.pid('Yanis'))
  returning id into v_id;
  foreach p in array array['Yanis','Léa_Run','Hugo','Sarah'] loop
    insert into participations (user_id, challenge_id) values (pg_temp.pid(p), v_id);
  end loop;
end $$;

-- 8. Une course terminée la semaine dernière (historique, victoires) --------
do $$ declare v_id uuid; p text; v_start timestamptz := date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris' - interval '7 days'; begin
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, created_by)
  values ('Course des Quais', 'ouverte', 3, 2, 7, v_start, v_start + interval '7 days', pg_temp.pid('Karim'))
  returning id into v_id;
  foreach p in array array['Karim','Yanis','Camille','Nassim','Manon','Sofiane'] loop
    insert into participations (user_id, challenge_id) values (pg_temp.pid(p), v_id);
  end loop;
  update challenges set starts_at = now() - interval '1 minute', ends_at = now() + interval '7 days' where id = v_id;
  perform launch_challenge(v_id);
  update challenges set starts_at = v_start, ends_at = v_start + interval '7 days', status = 'termine' where id = v_id;
end $$;

-- 9. Ambiance dans les chats des missions -----------------------------------
insert into messages (channel_id, user_id, type, content, created_at)
select ch.id, pg_temp.pid(m.p), 'texte', m.t, now() - make_interval(hours => m.h)
from (values
  ('Les Fils du Bitume','Yanis','Lundi on a pris de l''avance, on lâche rien.', 30),
  ('Les Fils du Bitume','Léa_Run','10 km ce matin, à vous les gars.', 20),
  ('Les Fils du Bitume','Hugo','Je sors ce soir, sortie longue.', 6),
  ('Ordre du Dernier Kilomètre','Karim','Ils dorment, on attaque jeudi.', 26),
  ('Ordre du Dernier Kilomètre','Julie','Fractionné fait, jambes en feu.', 9),
  ('Les Moines du Fractionné','Camille','Respirez. Le km vient à nous.', 28),
  ('La Meute de Montsouris','Nassim','Ce soir 19h Montsouris, tout le monde.', 12)
) m(team, p, t, h)
join teams t on t.name = m.team
join challenges c on c.id = t.challenge_id and c.mode = 'mission_divine' and c.status = 'en_cours'
join channels ch on ch.team_id = t.id;

insert into messages (channel_id, user_id, type, content, created_at)
select ch.id, pg_temp.pid(m.p), 'texte', m.t, now() - make_interval(hours => m.h)
from (values ('Karim','Les Fils du Bitume, profitez, ça va pas durer.', 18), ('Yanis','On verra dimanche minuit.', 17),
             ('Nassim','La Meute arrive.', 10), ('Camille','Nous ne courons pas contre vous. Nous courons.', 8)) m(p, t, h)
join challenges c on c.mode = 'mission_divine' and c.status = 'en_cours'
join channels ch on ch.challenge_id = c.id and ch.type = 'general'
where exists (select 1 from participations pa where pa.challenge_id = c.id and pa.user_id = pg_temp.pid(m.p));

select (select count(*) from demo_p) coureurs, (select count(*) from sectes) sectes,
       (select count(*) from runs) runs, (select count(*) from challenges) courses, (select count(*) from messages) messages;
