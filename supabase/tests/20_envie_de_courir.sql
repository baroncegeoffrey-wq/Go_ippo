-- Test « Envie de courir ? ». Résultat du 01/12 : 12/12 OK. Tout est annulé à la fin (erreur volontaire) : aucune donnée ne reste.
do $t$
declare r text[] := '{}'; n int; b boolean; v_id uuid;
  u_a uuid := (select id from profiles where pseudo = 'Jury_Coureur');   -- Paris
  u_b uuid := (select id from profiles where pseudo = 'Jury_Disciple');  -- Paris
  u_c uuid := (select id from profiles where pseudo = 'Mehdi');
begin
  update profiles set home_city = 'Lyon', away_city = null, away_until = null where id = u_c;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_a::text, true);
  v_id := create_run_invite('Parc Montsouris, entrée Jourdan', now() + interval '3 hours', 6000, 'tranquille', 'On papote');
  r := array_append(r, case when v_id is not null then 'OK    | Envie publiée' else 'ÉCHEC | création' end);
  begin perform create_run_invite('Parc', now() + interval '3 days'); r := array_append(r, 'ÉCHEC | +3 jours accepté');
  exception when others then r := array_append(r, 'OK    | Plus de 48 h refusé'); end;
  begin perform create_run_invite('Appelle 06 12 34 56 78', now() + interval '2 hours'); r := array_append(r, 'ÉCHEC | numéro accepté');
  exception when others then r := array_append(r, 'OK    | Numéro de téléphone refusé'); end;
  begin perform toggle_run_invite(v_id); r := array_append(r, 'ÉCHEC | auteur peut se retirer');
  exception when others then r := array_append(r, 'OK    | L''auteur ne se retire pas de sa propre envie'); end;

  perform set_config('request.jwt.claim.sub', u_b::text, true);
  select count(*) into n from run_invites_near() x where x.id = v_id;
  r := array_append(r, case when n = 1 then 'OK    | Visible par un coureur de la même ville' else 'ÉCHEC | pas visible à Paris' end);
  b := toggle_run_invite(v_id);
  select joiners into n from run_invites_near() x where x.id = v_id;
  r := array_append(r, case when b and n = 2 then 'OK    | Pouce : je viens (2 coureurs)' else 'ÉCHEC | pouce ' || n end);
  b := toggle_run_invite(v_id);
  r := array_append(r, case when not b then 'OK    | Second pouce : je ne viens plus' else 'ÉCHEC | retrait' end);
  begin perform cancel_run_invite(v_id); r := array_append(r, 'ÉCHEC | annulée par un autre');
  exception when others then r := array_append(r, 'OK    | Seul l''auteur peut annuler'); end;

  perform set_config('request.jwt.claim.sub', u_c::text, true);
  select count(*) into n from run_invites_near() x where x.id = v_id;
  r := array_append(r, case when n = 0 then 'OK    | Invisible depuis une autre ville' else 'ÉCHEC | visible à Lyon' end);
  begin perform toggle_run_invite(v_id); r := array_append(r, 'ÉCHEC | rejoint depuis Lyon');
  exception when others then r := array_append(r, 'OK    | Impossible de la rejoindre depuis une autre ville'); end;
  begin perform count(*) from run_invites; r := array_append(r, 'ÉCHEC | table lisible directement');
  exception when others then r := array_append(r, 'OK    | Table fermée : tout passe par les fonctions'); end;
  reset role;

  set local role anon;
  begin perform run_invites_near(); r := array_append(r, 'ÉCHEC | anonyme');
  exception when others then r := array_append(r, 'OK    | Refusé sans compte'); end;
  reset role;
  raise exception E'RESULTATS\n%', array_to_string(r, E'\n');
end $t$;
