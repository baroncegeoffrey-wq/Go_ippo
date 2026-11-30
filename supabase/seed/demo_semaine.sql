-- Démo : une semaine vivante (à relancer chaque lundi avant une démo).
-- 1. Remet en cours la mission de la semaine de Clan Clan Qlan (terminée par erreur le 30/11 à 00:05).
-- 2. Lance 1 autre mission divine (Fils du Bitume vs Ordre du Dernier Kilomètre) et 1 course ouverte 3v3.
-- 3. Ajoute un run aujourd'hui (entre 6h et 10h, heure de Paris) à chaque coureur de démo engagé, et un peu de chat.
-- Ne touche jamais aux vrais comptes (seulement les @killkm.dev). Relançable : les runs ont un external_id fixe.

create temp table demo_p as
select p.id, p.pseudo from profiles p join auth.users u on u.id = p.id where u.email like '%@killkm.dev';
create or replace function pg_temp.pid(p text) returns uuid language sql as $$ select id from demo_p where pseudo = p limit 1 $$;
create or replace function pg_temp.week() returns date language sql as $$
  select date_trunc('week', now() at time zone 'Europe/Paris')::date $$;

-- 1. Mission de Clan Clan Qlan : de nouveau en cours jusqu'à dimanche minuit
update challenges c set status = 'en_cours', ends_at = c.starts_at + interval '7 days'
where c.mode = 'mission_divine' and c.starts_at = paris_midnight(pg_temp.week())
  and c.status = 'termine' and c.ends_at < c.starts_at + interval '1 day';

-- 2a. Mission Fils du Bitume vs Ordre du Dernier Kilomètre (si pas déjà là cette semaine)
do $$ begin
  if exists (select 1 from challenges c join teams t on t.challenge_id = c.id join sectes s on s.id = t.secte_id
             where c.mode = 'mission_divine' and c.starts_at = paris_midnight(pg_temp.week()) and s.name = 'Les Fils du Bitume') then
    return;
  end if;
  perform create_mission_v2(pg_temp.week(),
    (select id from sectes where name = 'Les Fils du Bitume'),
    array[pg_temp.pid('Yanis'), pg_temp.pid('Léa_Run'), pg_temp.pid('Inès'), pg_temp.pid('Hugo')],
    (select id from sectes where name = 'Ordre du Dernier Kilomètre'),
    array[pg_temp.pid('Karim'), pg_temp.pid('Sofiane'), pg_temp.pid('Bastien'), pg_temp.pid('Julie')]);
end $$;

-- 2b. Course ouverte 3v3, 5 jours, partie ce matin
do $$ declare v_id uuid; p text; begin
  if exists (select 1 from challenges where name = 'Les Lève-tôt' and status = 'en_cours') then return; end if;
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, created_by)
  values ('Les Lève-tôt', 'ouverte', 3, 2, 5, now() - interval '1 minute', now() + interval '5 days', pg_temp.pid('Sarah'))
  returning id into v_id;
  foreach p in array array['Sarah','Amina','Clara','Aïcha','Manon','Chloé'] loop
    insert into participations (user_id, challenge_id) values (pg_temp.pid(p), v_id);
  end loop;
  perform launch_challenge(v_id);
  -- départ affiché : ce matin minuit, fin vendredi minuit
  update challenges set starts_at = paris_midnight(pg_temp.week()), ends_at = paris_midnight(pg_temp.week() + 5) where id = v_id;
end $$;

-- 3. Un run ce matin pour chaque coureur de démo engagé dans une course en cours, dans sa ville habituelle
insert into runs (user_id, source, external_id, data_origin, recording_method, started_at, ended_at, duration_s, distance_m, city, district)
select d.id, 'gpx', 'demo-s' || to_char(pg_temp.week(), 'IYYYIW') || '-' || d.id, 'com.strava', 'gpx',
       r.st, r.st + make_interval(secs => r.dur), r.dur, r.dist, loc.city, loc.district
from demo_p d
cross join lateral (
  select paris_midnight(pg_temp.week()) + make_interval(hours => 6, mins => (abs(hashtext(d.pseudo)) % 240)) as st,
         4000 + abs(hashtext(d.pseudo || 'km')) % 9000 as dist
) r0
cross join lateral (select r0.st, r0.dist, (r0.dist / 1000.0 * (280 + abs(hashtext(d.pseudo)) % 80))::int as dur) r
left join lateral (
  select city, district from runs x where x.user_id = d.id and x.city is not null
  group by city, district order by count(*) desc limit 1
) loc on true
where r.st < now()
  and exists (select 1 from participations pa join challenges c on c.id = pa.challenge_id
              where pa.user_id = d.id and c.status = 'en_cours')
  and not exists (select 1 from runs o where o.user_id = d.id and o.started_at < r.st + make_interval(secs => r.dur) and o.ended_at > r.st)
on conflict do nothing;

-- 4. Un peu de vie dans les chats (une fois par semaine)
insert into messages (channel_id, user_id, type, content, created_at)
select ch.id, pg_temp.pid(m.p), 'texte', m.t, now() - make_interval(mins => m.mn)
from (values
  ('Les Fils du Bitume','Yanis','Lundi matin, on attaque fort. Personne ne dort.', 150),
  ('Les Fils du Bitume','Léa_Run','8 km avant le boulot, à vous.', 90),
  ('Ordre du Dernier Kilomètre','Karim','Ils partent trop vite. On verra jeudi.', 120),
  ('Les Moines du Fractionné','Camille','Respirez. Le km vient à nous.', 100),
  ('Les Moines du Fractionné','Théo','Fractionné fait. Jambes en feu.', 40)
) m(team, p, t, mn)
join teams t on t.name = m.team
join challenges c on c.id = t.challenge_id and c.mode = 'mission_divine' and c.status = 'en_cours'
join channels ch on ch.team_id = t.id
where not exists (select 1 from messages x where x.channel_id = ch.id and x.content = m.t);

select c.name, c.status, (select coalesce(sum(total_m),0) from team_scores ts where ts.challenge_id = c.id) total_m
from challenges c where c.status = 'en_cours';
