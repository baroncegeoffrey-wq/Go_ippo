-- Démo day (01/12) : une course en cours pour que le jury voie une page de course remplie.
-- 3 contre 3 sur la semaine (lundi 30/11 → dimanche 06/12, heure de Paris), avec jury.coureur.
-- Ajouts seulement ; relançable sans doublon (on ne fait rien si la course existe déjà).
do $$
declare c uuid; ta uuid; tb uuid; u record; n int := 0;
begin
  if exists (select 1 from challenges where name = 'La course du jury') then return; end if;
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, status, city)
  values ('La course du jury', 'ouverte', 3, 2, 7, '2026-11-29 23:00+00', '2026-12-06 23:00+00', 'en_cours', 'Paris')
  returning id into c;
  insert into teams (challenge_id, name, color) values (c, 'Les Comètes', '#C7432C') returning id into ta;
  insert into teams (challenge_id, name, color) values (c, 'Les Hiboux', '#111111') returning id into tb;
  insert into channels (challenge_id, team_id, type) values (c, ta, 'team'), (c, tb, 'team'), (c, null, 'general');
  for u in select id, pseudo from profiles where pseudo in ('Jury_Coureur','Nina','Maël','Nathan','Maya','Milo')
           order by array_position(array['Jury_Coureur','Nina','Maël','Nathan','Maya','Milo'], pseudo) loop
    insert into participations (user_id, challenge_id, team_id) values (u.id, c, case when n < 3 then ta else tb end);
    -- deux runs depuis lundi pour que la course ait déjà des km
    insert into runs (user_id, source, external_id, data_origin, recording_method, started_at, ended_at, duration_s, distance_m, city, district)
    values
      (u.id, 'gpx', 'demo-jury-' || u.id || '-1', 'com.strava', 'gpx', '2026-11-30 06:30+00'::timestamptz + n * interval '40 min',
       '2026-11-30 06:30+00'::timestamptz + n * interval '40 min' + interval '35 min', 2100, 5200 + n * 650, 'Paris', '14e arr.'),
      (u.id, 'gpx', 'demo-jury-' || u.id || '-2', 'com.strava', 'gpx', '2026-12-01 06:45+00'::timestamptz + n * interval '20 min',
       '2026-12-01 06:45+00'::timestamptz + n * interval '20 min' + interval '30 min', 1800, 4100 + ((n * 900) % 2500), 'Paris', '13e arr.')
    on conflict do nothing;
    n := n + 1;
  end loop;
end $$;
select c.name, t.name, string_agg(p.pseudo, ', ') from challenges c join teams t on t.challenge_id = c.id
join participations x on x.team_id = t.id join profiles p on p.id = x.user_id where c.name = 'La course du jury' group by 1, 2;

-- quelques messages pour que les chats de la course soient vivants
insert into messages (channel_id, user_id, content, created_at)
select ch.id, p.id, m.txt, m.at::timestamptz
from (values
  ('general', 'Milo',   'Les Hiboux prennent la tête, on vous attend au parc 🦉', '2026-12-01 07:40+00'),
  ('general', 'Maël',   'Profitez, on remonte ce soir. 6,5 km ça se reprend vite.', '2026-12-01 08:05+00'),
  ('team',    'Nina',   'Je fais 6 km ce soir, quelqu''un vient ?', '2026-12-01 09:10+00'),
  ('team',    'Maël',   'Moi ! 19h devant Montsouris ?', '2026-12-01 09:22+00')
) as m(kind, who, txt, at)
join profiles p on p.pseudo = m.who
join challenges c on c.name = 'La course du jury'
join channels ch on ch.challenge_id = c.id and ch.type = m.kind
  and (m.kind = 'general' or ch.team_id = (select x.team_id from participations x where x.challenge_id = c.id and x.user_id = p.id))
where not exists (select 1 from messages z where z.channel_id = ch.id and z.content = m.txt);
