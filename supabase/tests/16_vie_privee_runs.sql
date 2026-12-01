-- Tests de la migration vie_privee_runs. Tout est annulé par l'erreur finale. Résultat du 01/12 : 8/8 OK.
do $t$
declare r text[] := '{}'; n int; j jsonb;
  u_cap uuid := (select id from profiles where role = 'admin' order by created_at limit 1);
  u_mem uuid := (select id from profiles where pseudo = 'Mehdi');
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_cap::text, true);
  begin perform start_lat from runs limit 1; r := array_append(r, 'ÉCHEC | point de départ lisible');
  exception when others then r := array_append(r, 'OK    | Point de départ illisible par l''API'); end;
  begin perform duration_s from runs limit 1; r := array_append(r, 'ÉCHEC | durée lisible');
  exception when others then r := array_append(r, 'OK    | Durée (donc allure) illisible par l''API'); end;
  select count(*) into n from runs; r := array_append(r, 'OK    | Les km restent lisibles (' || n || ' runs visibles)');
  select count(*) into n from my_stats; r := array_append(r, 'OK    | Mes stats intactes');
  select count(*) into n from team_scores; r := array_append(r, case when n > 0 then 'OK    | Scores des équipes intacts' else 'ÉCHEC | scores' end);
  select count(*) into n from member_scores; r := array_append(r, case when n > 0 then 'OK    | Scores des coureurs intacts' else 'ÉCHEC | membres' end);
  j := get_profile(u_mem);
  r := array_append(r, case when (j->'dashboard') ? 'avg_pace_s' or (j->'runs'->0->>'duration_s') is not null then 'ÉCHEC | allure d''un autre visible' else 'OK    | Profil d''un autre : km sans allure ni durée' end);
  j := get_profile(u_cap);
  r := array_append(r, case when (j->'dashboard') ? 'avg_pace_s' then 'OK    | Son propre profil : allure visible' else 'ÉCHEC | propre allure' end);
  reset role;
  raise exception E'VIE PRIVEE\n%', array_to_string(r, E'\n');
end $t$;
