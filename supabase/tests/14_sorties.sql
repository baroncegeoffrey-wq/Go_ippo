-- Tests de la migration sorties_run_club (sorties en vrai d'un club). Sur la vraie base, tout est annulé
-- par l'erreur finale, qui affiche le résultat. Résultat du 30/11 : 10/10 OK (tout est annulé, rien ne reste dans la base).
do $t$
declare r text[] := '{}'; o uuid; o2 uuid; n int; j jsonb;
  u_cap uuid := (select id from profiles where role = 'admin' order by created_at limit 1);  -- capitaine de Clan Clan Qlan
  u_mem uuid := (select id from profiles where pseudo = 'Mehdi');                           -- membre du même club
  u_autre uuid := (select id from profiles where pseudo = 'Karim');                         -- membre d'un autre club
  u_seul uuid := (select id from profiles where pseudo = 'Testeur Un');                     -- sans club
begin
  set local role authenticated;

  -- 1. un membre simple ne peut pas proposer de sortie
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  begin perform create_outing('Footing', now() + interval '2 days', 'Parc'); r := array_append(r, 'ÉCHEC | un membre crée une sortie');
  exception when others then r := array_append(r, 'OK    | Un membre ne peut pas proposer de sortie'); end;

  -- 2. le capitaine ne peut pas proposer une sortie dans le passé
  perform set_config('request.jwt.claim.sub', u_cap::text, true);
  begin perform create_outing('Footing', now() - interval '1 day', 'Parc'); r := array_append(r, 'ÉCHEC | sortie dans le passé');
  exception when others then r := array_append(r, 'OK    | Date passée refusée'); end;

  -- 3. le capitaine propose une sortie : il est inscrit d'office, un message part dans le chat du club
  o := create_outing('Footing du samedi', now() + interval '3 days', 'Entrée du parc', 'Paris', 5000, 'tranquille', true, 'Café après');
  select count(*) into n from outing_rsvps where outing_id = o and user_id = u_cap and answer = 'oui';
  r := array_append(r, case when n = 1 then 'OK    | Le capitaine vient d''office' else 'ÉCHEC | capitaine pas inscrit' end);
  select count(*) into n from messages where channel_id = secte_channel() and content ilike '%Footing du samedi%';
  r := array_append(r, case when n >= 1 then 'OK    | Message automatique dans le chat du club' else 'ÉCHEC | pas de message' end);

  -- 4. un membre répond, puis change d'avis
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  perform answer_outing(o, 'oui'); perform answer_outing(o, 'non');
  select count(*) into n from outing_rsvps where outing_id = o and user_id = u_mem and answer = 'non';
  r := array_append(r, case when n = 1 then 'OK    | Un membre répond et change d''avis' else 'ÉCHEC | réponse' end);

  -- 5. un autre club ne voit pas la sortie et ne peut pas répondre
  perform set_config('request.jwt.claim.sub', u_autre::text, true);
  select count(*) into n from outings where id = o;
  r := array_append(r, case when n = 0 then 'OK    | Un autre club ne voit pas la sortie' else 'ÉCHEC | autre club voit' end);
  begin perform answer_outing(o, 'oui'); r := array_append(r, 'ÉCHEC | autre club répond');
  exception when others then r := array_append(r, 'OK    | Un autre club ne peut pas répondre'); end;

  -- 6. sans club : liste vide
  perform set_config('request.jwt.claim.sub', u_seul::text, true);
  j := my_club_outings();
  r := array_append(r, case when jsonb_array_length(coalesce(j, '[]'::jsonb)) = 0 then 'OK    | Sans club : aucune sortie' else 'ÉCHEC | sans club voit des sorties' end);

  -- 7. écrire directement dans la table est interdit (tout passe par les fonctions)
  perform set_config('request.jwt.claim.sub', u_cap::text, true);
  begin insert into outings (secte_id, title, starts_at, meeting_place) values ((select my_secte_id()), 'Direct', now() + interval '2 days', 'Ici');
    r := array_append(r, 'ÉCHEC | insertion directe');
  exception when others then r := array_append(r, 'OK    | Insertion directe refusée'); end;

  -- 8. une sortie annulée ne prend plus de réponse
  o2 := create_outing('Fractionné', now() + interval '4 days', 'Stade');
  perform cancel_outing(o2);
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  begin perform answer_outing(o2, 'oui'); r := array_append(r, 'ÉCHEC | réponse à une sortie annulée');
  exception when others then r := array_append(r, 'OK    | Sortie annulée : plus de réponse'); end;

  reset role;
  raise exception E'SORTIES\n%', array_to_string(r, E'\n');
end $t$;
