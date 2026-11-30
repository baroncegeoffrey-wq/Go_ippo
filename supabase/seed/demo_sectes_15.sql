-- Démo (30/11) : 15 membres par secte et 8 demandes d'entrée chez Clan Clan Qlan, pour tester les listes longues.
-- Même principe que demo.sql : comptes @killkm.dev sans mot de passe, quelques runs récents chacun.
-- Suppression : delete from auth.users where email like '%.d2@killkm.dev';

do $$
declare
  v_names text[] := array['Adam','Alix','Anaïs','Antoine','Arthur','Axel','Basile','Bilal','Capucine','Célia',
    'Charlie','Dalia','Diane','Elias','Elsa','Emma','Enzo','Éva','Farah','Gabin','Hana','Héloïse','Ilyes','Inaya',
    'Iris','Jade','Jules','Kenza','Laïa','Léon','Lina','Lisa','Louis','Luna','Maël','Malik','Margaux','Marius',
    'Maya','Milo','Mina','Nathan','Nina','Noah','Noé','Nour','Oscar','Paul','Rayan','Rose','Ruben','Salomé',
    'Sami','Selma','Simon','Soline','Tom','Victor','Yasmine','Youssef','Zoé','Zakaria','Lou','Ambre'];
  v_places text[][] := array[['Paris','11e arr.'],['Paris','12e arr.'],['Paris','13e arr.'],['Paris','14e arr.'],
    ['Paris','15e arr.'],['Paris','18e arr.'],['Paris','19e arr.'],['Paris','20e arr.'],['Gentilly','Gentilly'],
    ['Vincennes','Vincennes'],['Montrouge','Montrouge']];
  v_id uuid; v_n text; i int := 0; k int; v_dist int; v_start timestamptz; v_p int;
  s record; v_need int;
begin
  perform setseed(0.77);
  create temp table new_p (id uuid, rank int) on commit drop;
  foreach v_n in array v_names loop
    i := i + 1;
    v_id := gen_random_uuid();
    insert into auth.users (id, instance_id, email, raw_user_meta_data, aud, role, email_confirmed_at, created_at, updated_at)
    values (v_id, '00000000-0000-0000-0000-000000000000', 'demo' || i || '.d2@killkm.dev',
            jsonb_build_object('pseudo', v_n), 'authenticated', 'authenticated', now(), now() - interval '40 days', now());
    insert into new_p values (v_id, i);
    -- 2 à 4 runs sur les 25 derniers jours, 4 à 9 km, 5'00 à 6'30 au km
    for k in 1 .. 2 + floor(random() * 3)::int loop
      v_dist := 4000 + floor(random() * 5000)::int;
      v_start := now() - make_interval(days => 1 + floor(random() * 24)::int, hours => floor(random() * 10)::int);
      v_p := 1 + floor(random() * array_length(v_places, 1))::int;
      insert into runs (user_id, source, external_id, data_origin, recording_method, started_at, ended_at, duration_s, distance_m, city, district)
      values (v_id, 'gpx', 'demo2-' || v_id || '-' || k, 'com.strava', 'gpx', v_start,
              v_start + make_interval(secs => round(v_dist * (0.30 + random() * 0.09))::int),
              round(v_dist * (0.30 + random() * 0.09))::int, v_dist, v_places[v_p][1], v_places[v_p][2]);
    end loop;
  end loop;

  -- compléter chaque secte jusqu'à 15 membres
  for s in select se.id, se.name, (select count(*) from secte_members m where m.secte_id = se.id) n from sectes se order by se.name loop
    v_need := 15 - s.n;
    if v_need > 0 then
      insert into secte_members (secte_id, user_id, role)
      select s.id, p.id, 'disciple' from new_p p
      where not exists (select 1 from secte_members m where m.user_id = p.id)
      order by p.rank limit v_need;
    end if;
  end loop;

  -- 8 demandes d'entrée de plus chez Clan Clan Qlan (coureurs restés sans secte)
  insert into secte_join_requests (secte_id, user_id, message)
  select (select id from sectes where name = 'Clan Clan Qlan'), p.id,
         (array['Je cours tous les matins, prenez-moi.','On m''a dit que vous étiez les meilleurs.','Prêt pour les missions du lundi.',
                'Je veux une revanche contre les Moines.','10 km par jour, minimum.','Je ramène les croissants.',
                'Mon chrono parle pour moi.','Je cherche une famille.'])[row_number() over (order by p.rank)]
  from new_p p
  where not exists (select 1 from secte_members m where m.user_id = p.id)
  order by p.rank limit 8;
end $$;
