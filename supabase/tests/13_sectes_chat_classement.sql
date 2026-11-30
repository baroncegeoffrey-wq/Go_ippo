-- Tests de la migration 16 (chat de secte, classement des sectes). Sur la vraie base, tout est annulé
-- par l'erreur finale, qui affiche le résultat. Résultat du 30/11 : 7/7 OK.
do $t$
declare r text[] := '{}'; ch uuid; ch2 uuid; n int; rec record;
  u_geo uuid := (select id from profiles where role = 'admin' order by created_at limit 1);  -- gourou de Clan Clan Qlan
  u_mehdi uuid := (select id from profiles where pseudo = 'Mehdi');                         -- disciple de Clan Clan Qlan
  u_karim uuid := (select id from profiles where pseudo = 'Karim');                         -- autre secte
  u_spect uuid := (select id from profiles where pseudo = 'Testeur Un');                    -- sans secte
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', u_geo::text, true);
  ch := secte_channel(); ch2 := secte_channel();
  r := array_append(r, case when ch is not null and ch = ch2 then 'OK    | Un seul canal par secte, créé au 1er appel' else 'ÉCHEC | canal' end);
  insert into messages (channel_id, user_id, content) values (ch, u_geo, 'Salut la secte');
  r := array_append(r, 'OK    | Le gourou écrit dans le chat de secte');
  perform set_config('request.jwt.claim.sub', u_mehdi::text, true);
  select count(*) into n from messages where channel_id = ch;
  r := array_append(r, case when n >= 1 then 'OK    | Un disciple de la secte lit le chat' else 'ÉCHEC | disciple ne lit pas' end);
  perform set_config('request.jwt.claim.sub', u_karim::text, true);
  select count(*) into n from messages where channel_id = ch;
  r := array_append(r, case when n = 0 then 'OK    | Une autre secte ne lit pas le chat' else 'ÉCHEC | autre secte lit ' || n end);
  begin insert into messages (channel_id, user_id, content) values (ch, u_karim, 'intrus'); r := array_append(r, 'ÉCHEC | autre secte écrit');
  exception when others then r := array_append(r, 'OK    | Une autre secte ne peut pas écrire'); end;
  perform set_config('request.jwt.claim.sub', u_spect::text, true);
  r := array_append(r, case when secte_channel() is null then 'OK    | Sans secte : pas de canal' else 'ÉCHEC | sans secte a un canal' end);
  select count(*) into n from channels where id = ch;
  r := array_append(r, case when n = 0 then 'OK    | Sans secte : canal invisible' else 'ÉCHEC | canal visible' end);
  for rec in select name, city, km_30d, wins, missions from secte_ranking() loop
    r := array_append(r, 'INFO  | ' || rec.name || ' | ' || coalesce(rec.city, '?') || ' | ' || rec.km_30d || ' km | ' || rec.wins || ' victoires / ' || rec.missions);
  end loop;
  reset role;
  raise exception E'SECTES\n%', array_to_string(r, E'\n');
end $t$;
