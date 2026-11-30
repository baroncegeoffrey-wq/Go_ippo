-- Tests social et secteurs (transaction annulée par l'erreur finale)
do $t$
declare r text[] := '{}'; j jsonb; s text;
  u_geo uuid := (select id from profiles where role = 'admin' order by created_at limit 1);
  u_ines uuid := (select id from profiles where pseudo = 'Inès');
  u_yanis uuid := (select id from profiles where pseudo = 'Yanis');
  u_lucas uuid := (select id from profiles where pseudo = 'Lucas');
begin
  perform set_config('request.jwt.claim.sub', u_geo::text, true);
  -- profil secret : perfs cachées
  j := get_profile(u_ines);
  r := array_append(r, case when (j->>'can_see')::boolean = false and j->'dashboard' = 'null'::jsonb and j->'runs' = 'null'::jsonb then 'OK    | Profil secret : perfs cachées' else 'ÉCHEC | Profil secret : perfs visibles' end);
  -- profil public : perfs visibles
  j := get_profile(u_yanis);
  r := array_append(r, case when (j->>'can_see')::boolean and (j->'dashboard'->>'total_m')::int > 0 then 'OK    | Profil public : perfs visibles' else 'ÉCHEC | Profil public' end);
  -- suivre un public : accepté direct
  s := follow_user(u_yanis);
  r := array_append(r, case when s = 'accepte' then 'OK    | Suivre un profil public : direct' else 'ÉCHEC | Suivre public : ' || s end);
  -- suivre un secret : en attente
  s := follow_user(u_ines);
  r := array_append(r, case when s = 'en_attente' then 'OK    | Suivre un profil secret : en attente' else 'ÉCHEC | Suivre secret : ' || s end);
  -- un tiers ne peut pas valider à sa place
  begin perform set_config('request.jwt.claim.sub', u_lucas::text, true); perform answer_follow(u_geo, true);
    r := array_append(r, 'ÉCHEC | Un tiers a validé la demande');
  exception when others then r := array_append(r, 'OK    | Un tiers ne valide pas (refusé : ' || sqlerrm || ')'); end;
  -- Inès voit la demande et accepte
  perform set_config('request.jwt.claim.sub', u_ines::text, true);
  j := my_follows();
  r := array_append(r, case when j->'requests' @> jsonb_build_array(jsonb_build_object('user_id', u_geo)) then 'OK    | La demande apparaît chez le coureur secret' else 'ÉCHEC | Demande absente' end);
  perform answer_follow(u_geo, true);
  perform set_config('request.jwt.claim.sub', u_geo::text, true);
  r := array_append(r, case when (get_profile(u_ines)->>'can_see')::boolean then 'OK    | Après acceptation : perfs visibles' else 'ÉCHEC | Toujours caché après acceptation' end);
  -- ne plus suivre
  perform unfollow_user(u_ines);
  r := array_append(r, case when not (get_profile(u_ines)->>'can_see')::boolean then 'OK    | Ne plus suivre : perfs recachées' else 'ÉCHEC | Unfollow' end);
  -- se suivre soi-même
  begin perform follow_user(u_geo); r := array_append(r, 'ÉCHEC | Se suivre soi-même');
  exception when others then r := array_append(r, 'OK    | Se suivre soi-même (refusé : ' || sqlerrm || ')'); end;
  -- passer en public valide les demandes en attente
  perform follow_user(u_ines);
  perform set_config('request.jwt.claim.sub', u_ines::text, true); perform set_visibility('public');
  r := array_append(r, case when (select status from follows where follower_id = u_geo and followed_id = u_ines) = 'accepte' then 'OK    | Passer en public accepte les demandes' else 'ÉCHEC | set_visibility' end);
  -- écrire directement dans follows : interdit
  begin set local role authenticated; insert into follows values (u_ines, u_yanis, 'accepte'); reset role;
    r := array_append(r, 'ÉCHEC | Insertion directe dans follows');
  exception when others then reset role; r := array_append(r, 'OK    | Insertion directe refusée'); end;
  -- divinités
  perform set_config('request.jwt.claim.sub', u_geo::text, true);
  j := zone_legends();
  r := array_append(r, case when jsonb_array_length(j->'districts') >= 5 and jsonb_array_length(j->'cities') >= 2 then 'OK    | Divinités : ' || jsonb_array_length(j->'districts') || ' secteurs, ' || jsonb_array_length(j->'cities') || ' villes' else 'ÉCHEC | zone_legends' end);
  r := array_append(r, case when not (j::text like '%' || (select pseudo from profiles where pseudo = 'Bastien') || '%') then 'OK    | Profils secrets hors classement' else 'ÉCHEC | Bastien (secret) apparaît' end);
  j := sync_runs(jsonb_build_array(jsonb_build_object('source','gpx','external_id','soc-1','started_at',now()-interval '2 hour','ended_at',now()-interval '1 hour','duration_s',3600,'distance_m',9000,'city','Paris','district','14e arr.','start_lat',48.83,'start_lng',2.33)));
  r := array_append(r, case when exists (select 1 from runs where external_id = 'soc-1' and district = '14e arr.' and start_lat is not null) then 'OK    | Le lieu du run est enregistré' else 'ÉCHEC | Lieu du run' end);
  raise exception E'SOCIAL\n%', array_to_string(r, E'\n');
end $t$;
