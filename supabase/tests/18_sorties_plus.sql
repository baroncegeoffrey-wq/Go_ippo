-- Tests de la migration sorties_plus_objectif (public d'une sortie, objectif du mois). Tout est annulé.
-- Résultat du 01/12 : 13/13 OK.
do $t$
declare r text[] := '{}'; o uuid; n int; j jsonb;
  u_cap uuid := (select id from profiles where role = 'admin' order by created_at limit 1);
  u_mem uuid := (select id from profiles where pseudo = 'Mehdi');
  u_autre uuid := (select id from profiles where pseudo = 'Karim');
  u_seul uuid := (select id from profiles where pseudo = 'Testeur Un');
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  begin perform create_outing('Footing', now() + interval '2 days', 'Parc'); r := array_append(r, 'ÉCHEC | membre crée');
  exception when others then r := array_append(r, 'OK    | Un membre ne peut pas proposer de sortie'); end;
  perform set_config('request.jwt.claim.sub', u_cap::text, true);
  begin perform create_outing('Footing', now() - interval '1 day', 'Parc'); r := array_append(r, 'ÉCHEC | passé');
  exception when others then r := array_append(r, 'OK    | Date passée refusée'); end;
  o := create_outing('Footing du samedi', now() + interval '3 days', 'Entrée du parc', 'Paris', 5000, 'tranquille', true, 'Café après', 'debutants');
  select count(*) into n from outings where id = o and audience = 'debutants';
  r := array_append(r, case when n = 1 then 'OK    | Sortie « débutants » enregistrée' else 'ÉCHEC | audience' end);
  begin perform create_outing('X', now() + interval '3 days', 'Parc', null, null, 'tranquille', false, null, 'nimporte'); r := array_append(r, 'ÉCHEC | public inconnu');
  exception when others then r := array_append(r, 'OK    | Public inconnu refusé'); end;
  select count(*) into n from outing_rsvps where outing_id = o and user_id = u_cap and answer = 'oui';
  r := array_append(r, case when n = 1 then 'OK    | Le capitaine vient d''office' else 'ÉCHEC | capitaine' end);
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  perform answer_outing(o, 'oui'); perform answer_outing(o, 'non');
  select count(*) into n from outing_rsvps where outing_id = o and user_id = u_mem and answer = 'non';
  r := array_append(r, case when n = 1 then 'OK    | Un membre répond et change d''avis' else 'ÉCHEC | réponse' end);
  j := my_club_outings();
  r := array_append(r, case when exists (select 1 from jsonb_array_elements(j) e where e->>'id' = o::text and e->>'audience' = 'debutants') then 'OK    | Liste des sorties avec le public' else 'ÉCHEC | liste' end);
  perform set_config('request.jwt.claim.sub', u_autre::text, true);
  select count(*) into n from outings where id = o;
  r := array_append(r, case when n = 0 then 'OK    | Un autre club ne voit pas la sortie' else 'ÉCHEC | autre club voit' end);
  perform set_config('request.jwt.claim.sub', u_cap::text, true);
  j := my_club_goal();
  r := array_append(r, case when (j->>'target_m')::int > 0 and not (j->>'is_set')::boolean then 'OK    | Objectif proposé par défaut : ' || ((j->>'target_m')::int / 1000) || ' km' else 'ÉCHEC | objectif défaut' end);
  perform set_club_goal(300);
  j := my_club_goal();
  r := array_append(r, case when (j->>'target_m')::int = 300000 and (j->>'is_set')::boolean then 'OK    | Le capitaine fixe 300 km' else 'ÉCHEC | set goal' end);
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  begin perform set_club_goal(50); r := array_append(r, 'ÉCHEC | membre fixe l''objectif');
  exception when others then r := array_append(r, 'OK    | Un membre ne fixe pas l''objectif'); end;
  r := array_append(r, case when (my_club_goal()->>'target_m')::int = 300000 then 'OK    | Le membre voit la même jauge' else 'ÉCHEC | jauge membre' end);
  perform set_config('request.jwt.claim.sub', u_seul::text, true);
  r := array_append(r, case when my_club_goal() is null then 'OK    | Sans club : pas d''objectif' else 'ÉCHEC | sans club' end);
  reset role;
  raise exception E'SORTIES PLUS\n%', array_to_string(r, E'\n');
end $t$;
