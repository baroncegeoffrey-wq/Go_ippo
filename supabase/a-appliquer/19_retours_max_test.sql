-- Test de 20261201_retours_max.sql, à lancer APRÈS l'avoir appliqué. Tout est annulé à la fin (erreur volontaire).
-- Ne supprime aucun vrai compte : la suppression de compte est testée sur un compte créé pour l'occasion.
do $t$
declare r text[] := '{}'; n int; t_user uuid := gen_random_uuid(); v text;
  u_mem uuid := (select id from profiles where pseudo = 'Mehdi');
  u_seul uuid := (select id from profiles where pseudo = 'Testeur Un');
begin
  -- 1. stats des membres
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  select count(*) into n from club_member_stats();
  r := array_append(r, case when n > 0 then 'OK    | Stats des membres de mon club (' || n || ' lignes)' else 'ÉCHEC | stats membres vides' end);
  select count(*) into n from club_member_stats() s where s.km30_m < 0;
  r := array_append(r, case when n = 0 then 'OK    | Km jamais négatifs' else 'ÉCHEC | km' end);
  perform set_config('request.jwt.claim.sub', u_seul::text, true);
  select count(*) into n from club_member_stats();
  r := array_append(r, case when n = 0 then 'OK    | Sans club : aucune ligne' else 'ÉCHEC | sans club voit des stats' end);

  -- 3. ville de rattachement
  perform set_home_city('  gentilly ');
  select home_city into v from profiles where id = u_seul;
  r := array_append(r, case when v = 'Gentilly' then 'OK    | Ville enregistrée proprement : ' || v else 'ÉCHEC | ville : ' || coalesce(v, 'null') end);
  begin perform set_home_city(''); r := array_append(r, 'ÉCHEC | ville vide acceptée');
  exception when others then r := array_append(r, 'OK    | Ville vide refusée'); end;
  reset role;

  -- 2. expiration des demandes
  insert into auth.users (id, email) values (t_user, 'test-retours-max@killkm.dev');
  insert into profiles (id, pseudo) values (t_user, 'Test Max') on conflict (id) do nothing;
  insert into secte_join_requests (secte_id, user_id, created_at)
    values ((select secte_id from secte_members where user_id = u_mem), t_user, now() - interval '8 days');
  perform expire_join_requests();
  select count(*) into n from secte_join_requests where user_id = t_user and status = 'refusee';
  r := array_append(r, case when n = 1 then 'OK    | Demande de plus de 7 jours refusée toute seule' else 'ÉCHEC | expiration' end);

  -- 4. suppression de compte (compte de test, sans club)
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', t_user::text, true);
  perform delete_my_account();
  reset role;
  select count(*) into n from profiles where id = t_user;
  r := array_append(r, case when n = 0 then 'OK    | Compte supprimé avec son profil' else 'ÉCHEC | profil encore là' end);

  -- 7. mode déplacement
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_seul::text, true);
  perform set_away_city('lyon', 5);
  select away_city into v from profiles where id = u_seul;
  r := array_append(r, case when v = 'Lyon' then 'OK    | En déplacement à Lyon' else 'ÉCHEC | déplacement' end);
  begin perform set_away_city('Lyon', 30); r := array_append(r, 'ÉCHEC | 30 jours acceptés');
  exception when others then r := array_append(r, 'OK    | Plus de 14 jours refusé'); end;
  perform set_away_city(null);
  select count(*) into n from profiles where id = u_seul and away_city is null and away_until is null;
  r := array_append(r, case when n = 1 then 'OK    | Retour à la maison' else 'ÉCHEC | retour' end);

  -- 8. chat : filtre et signalement (dans le chat du club de Mehdi)
  perform set_config('request.jwt.claim.sub', u_mem::text, true);
  begin
    insert into messages (channel_id, user_id, content) values (secte_channel(), u_mem, 'appelle moi au 06 12 34 56 78');
    r := array_append(r, 'ÉCHEC | numéro accepté');
  exception when others then r := array_append(r, 'OK    | Numéro de téléphone refusé'); end;
  insert into messages (channel_id, user_id, content) values (secte_channel(), u_mem, 'oh merde j''ai oublié mes baskets');
  select content into v from messages where user_id = u_mem order by created_at desc limit 1;
  r := array_append(r, case when v like '%m****%' then 'OK    | Gros mot masqué : ' || v else 'ÉCHEC | masque : ' || coalesce(v, 'null') end);
  perform report_message((select id from messages where user_id = u_mem order by created_at desc limit 1), 'test');
  reset role;
  select count(*) into n from message_reports where reporter_id = u_mem;
  r := array_append(r, case when n >= 1 then 'OK    | Message signalé' else 'ÉCHEC | signalement' end);

  raise exception E'RETOURS MAX\n%', array_to_string(r, E'\n');
end $t$;
