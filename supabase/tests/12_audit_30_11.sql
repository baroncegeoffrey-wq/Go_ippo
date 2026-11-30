-- Tests des migrations du 30/11 (14 : scores spectateurs, 15 : classement complet d'un secteur).
-- À lancer sur la vraie base : tout est annulé par l'erreur finale, qui affiche le résultat.
-- Résultat du 30/11 à 12h45 : 16/16 OK (après la correction member_total_strict), + 11_social.sql 14/14 OK.
do $t$
declare
  r text[] := '{}'; n int; n2 int; j jsonb; c uuid;
  u_spect uuid := (select id from profiles where pseudo = 'Testeur Un');      -- ne joue aucune course terminée
  u_karim uuid := (select id from profiles where pseudo = 'Karim');
  u_ines uuid := (select id from profiles where pseudo = 'Inès');            -- profil secret
  c_fous uuid := (select id from challenges where name = 'Les fous du dimanche');
  c_mission uuid := (select c2.id from challenges c2 join teams t on t.challenge_id = c2.id join sectes s on s.id = t.secte_id
                     where c2.mode = 'mission_divine' and c2.status = 'en_cours' and s.name = 'Les Moines du Fractionné' limit 1);
  c_br uuid := (select id from challenges where mode = 'battle_royale' order by created_at desc limit 1);
  ch_team uuid;
begin
  if u_spect is null then raise exception 'compte Testeur Un introuvable'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u_spect, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u_spect::text, true);
  set local role authenticated;

  -- 1. un spectateur voit les vrais scores d'une course ouverte terminée
  select coalesce(sum(total_m), 0) into n from team_scores where challenge_id = c_fous;
  r := array_append(r, case when n > 0 then 'OK    | Spectateur : scores réels (' || n || ' m)' else 'ÉCHEC | Spectateur : scores à 0' end);

  -- 2. score d'équipe = somme des coureurs
  select coalesce(sum(total_m), 0) into n2 from member_scores where challenge_id = c_fous;
  r := array_append(r, case when n = n2 then 'OK    | Score d''équipe = somme des coureurs' else 'ÉCHEC | équipes ' || n || ' / coureurs ' || n2 end);

  -- 3. mais il ne lit toujours pas les runs eux-mêmes
  select count(*) into n from runs r2 join participations p on p.user_id = r2.user_id where p.challenge_id = c_fous;
  r := array_append(r, case when n = 0 then 'OK    | Spectateur : runs des autres toujours cachés' else 'ÉCHEC | Spectateur lit ' || n || ' runs' end);

  -- 4. mission divine visible par tous (score), chat d'équipe toujours fermé
  select count(*) into n from challenges where id = c_mission;
  r := array_append(r, case when n = 1 then 'OK    | Mission divine visible par un spectateur' else 'ÉCHEC | Mission invisible' end);
  select coalesce(sum(total_m), 0) into n from team_scores where challenge_id = c_mission;
  r := array_append(r, case when n > 0 then 'OK    | Mission : scores visibles' else 'ÉCHEC | Mission : scores à 0' end);
  select count(*) into n from messages m join channels ch on ch.id = m.channel_id where ch.challenge_id = c_mission;
  r := array_append(r, case when n = 0 then 'OK    | Mission : chats fermés au spectateur' else 'ÉCHEC | Spectateur lit ' || n || ' messages' end);

  -- 5. battle royale d'une autre secte : toujours invisible, et pas de total par la fonction
  if c_br is not null then
    select count(*) into n from challenges where id = c_br;
    select count(*) into n2 from member_challenge_total(c_br, (select user_id from participations where challenge_id = c_br limit 1));
    r := array_append(r, case when n = 0 and n2 = 0 then 'OK    | Battle royale d''une autre secte : invisible, aucun total'
                              else 'ÉCHEC | Battle royale visible (' || n || ') ou total (' || n2 || ')' end);
  end if;

  -- 6. la fonction ne donne rien pour quelqu'un qui n'est pas dans la course
  select count(*) into n from member_challenge_total(c_fous, u_spect);
  r := array_append(r, case when n = 0 then 'OK    | Pas de total pour un non-participant' else 'ÉCHEC | total d''un non-participant' end);

  -- 7. classement complet d'un secteur : tous les coureurs, triés, sans profil secret
  j := zone_full_ranking('Paris', null);
  r := array_append(r, case when jsonb_array_length(j) > 5 then 'OK    | Classement de Paris complet (' || jsonb_array_length(j) || ' coureurs)' else 'ÉCHEC | classement Paris : ' || jsonb_array_length(j) end);
  r := array_append(r, case when (j->0->>'rank')::int = 1 and (j->0->>'total_m')::int >= (j->1->>'total_m')::int then 'OK    | Classement trié, 1er en tête' else 'ÉCHEC | ordre du classement' end);
  r := array_append(r, case when not exists (select 1 from jsonb_array_elements(j) e where (e->>'user_id')::uuid = u_ines)
                            then 'OK    | Profil secret absent du classement' else 'ÉCHEC | profil secret classé' end);
  r := array_append(r, case when (j->0->>'user_id') = (select x->>'user_id' from jsonb_array_elements(zone_legends()->'cities') x where x->>'city' = 'Paris')
                            then 'OK    | Même divinité de Paris que zone_legends' else 'ÉCHEC | divinités différentes' end);
  j := zone_full_ranking('Paris', '15e arr.');
  r := array_append(r, case when jsonb_array_length(j) between 1 and 77 then 'OK    | Classement d''un arrondissement (' || jsonb_array_length(j) || ')' else 'ÉCHEC | arrondissement' end);
  j := zone_full_ranking('Ville qui n''existe pas', null);
  r := array_append(r, case when jsonb_array_length(j) = 0 then 'OK    | Ville inconnue : liste vide' else 'ÉCHEC | ville inconnue' end);

  -- 8. un visiteur non connecté ne peut pas appeler les nouvelles fonctions
  reset role; set local role anon;
  begin perform zone_full_ranking('Paris', null); r := array_append(r, 'ÉCHEC | anon appelle zone_full_ranking');
  exception when others then r := array_append(r, 'OK    | Non connecté : zone_full_ranking refusé'); end;
  begin perform member_challenge_total(c_fous, u_karim); r := array_append(r, 'ÉCHEC | anon appelle member_challenge_total');
  exception when others then r := array_append(r, 'OK    | Non connecté : member_challenge_total refusé'); end;
  reset role;

  raise exception E'AUDIT 30/11\n%', array_to_string(r, E'\n');
end $t$;
