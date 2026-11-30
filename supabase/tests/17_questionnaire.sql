-- Tests du questionnaire public. Tout est annulé par l'erreur finale. Résultat du 01/12 : 7/7 OK.
do $t$
declare r text[] := '{}'; n int;
begin
  set local role anon;
  perform submit_interview('{"freq":"Jamais","brakes":["La motivation"]}'::jsonb, 'test@example.com', 'test');
  r := array_append(r, 'OK    | Un visiteur sans compte peut répondre');
  begin perform count(*) from interviews; r := array_append(r, 'ÉCHEC | un visiteur lit les réponses');
  exception when others then r := array_append(r, 'OK    | Un visiteur ne lit pas les réponses'); end;
  begin perform submit_interview('{}'::jsonb); r := array_append(r, 'ÉCHEC | réponse vide acceptée');
  exception when others then r := array_append(r, 'OK    | Réponse vide refusée'); end;
  begin perform submit_interview(jsonb_build_object('magic', repeat('x', 7000))); r := array_append(r, 'ÉCHEC | réponse géante acceptée');
  exception when others then r := array_append(r, 'OK    | Réponse trop longue refusée'); end;
  begin insert into interviews (answers) values ('{"a":1}'); r := array_append(r, 'ÉCHEC | écriture directe');
  exception when others then r := array_append(r, 'OK    | Écriture directe refusée'); end;
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', (select id::text from profiles where role = 'admin' limit 1), true);
  select count(*) into n from interviews;
  r := array_append(r, case when n >= 1 then 'OK    | L''admin lit les réponses' else 'ÉCHEC | admin' end);
  perform set_config('request.jwt.claim.sub', (select id::text from profiles where pseudo = 'Mehdi'), true);
  select count(*) into n from interviews;
  r := array_append(r, case when n = 0 then 'OK    | Un coureur connecté ne lit pas les réponses' else 'ÉCHEC | coureur lit' end);
  reset role;
  raise exception E'QUESTIONNAIRE\n%', array_to_string(r, E'\n');
end $t$;
