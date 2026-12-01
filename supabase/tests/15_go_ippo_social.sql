-- Tests de la migration go_ippo_social (messages, bravos, effort, série, total du club, tirage équilibré).
-- Résultat du 30/11 : 13/13 OK (tirage : 1 % d'écart entre les 2 équipes).
do $t$
declare r text[] := '{}'; n int; j jsonb; v_c uuid; v_run uuid; ok boolean; rec record; v_max numeric; v_min numeric;
  u_cap uuid := (select id from profiles where role = 'admin' order by created_at limit 1);
  u_mem uuid := (select id from profiles where pseudo = 'Mehdi');
  u_autre uuid := (select id from profiles where pseudo = 'Karim');
  u_seul uuid := (select id from profiles where pseudo = 'Testeur Un');
begin
  -- 1. tirage équilibré : 12 coureurs (6 forts, 6 sans historique), 2 équipes de 6 attendues à niveau égal
  insert into challenges (name, mode, team_size, nb_teams, duration_days, starts_at, ends_at, status, created_by)
  values ('Test tirage', 'ouverte', 5, 2, 3, now(), now() + interval '3 days', 'inscriptions', u_cap) returning id into v_c;
  insert into participations (user_id, challenge_id)
  select id, v_c from (
    (select p.id from profiles p join runs x on x.user_id = p.id and x.started_at >= now() - interval '56 days'
      group by p.id order by sum(x.distance_m) desc limit 6)
    union all
    (select p.id from profiles p where not exists (select 1 from runs x where x.user_id = p.id) limit 4)
  ) z;
  perform launch_challenge(v_c);
  select max(s), min(s) into v_max, v_min from (
    select pa.team_id, sum((select coalesce(sum(x.distance_m), 0) from runs x where x.user_id = pa.user_id and x.started_at >= now() - interval '56 days')) s
    from participations pa where pa.challenge_id = v_c group by pa.team_id) t;
  r := array_append(r, case when v_min > 0 and v_max / v_min < 1.35 then 'OK    | Tirage équilibré (écart entre équipes ' || round((v_max / v_min - 1) * 100) || ' %)'
    else 'ÉCHEC | tirage déséquilibré ' || v_max || ' / ' || v_min end);
  select count(distinct team_id) into n from participations where challenge_id = v_c;
  r := array_append(r, case when n = 2 then 'OK    | 2 équipes formées' else 'ÉCHEC | ' || n || ' équipes' end);

  set local role authenticated;

  -- 2. bravo : un membre encourage un run d'un autre membre du club
  perform set_config('request.jwt.claim.sub', u_cap::text, true);
  select id into v_run from runs where user_id = u_mem order by started_at desc limit 1;
  ok := toggle_cheer(v_run);
  r := array_append(r, case when ok then 'OK    | Bravo donné sur le run d''un membre du club' else 'ÉCHEC | bravo' end);
  ok := toggle_cheer(v_run);
  r := array_append(r, case when not ok then 'OK    | Bravo retiré au 2e appui' else 'ÉCHEC | retrait' end);
  select id into v_run from runs where user_id = u_cap order by started_at desc limit 1;
  begin perform toggle_cheer(v_run); r := array_append(r, 'ÉCHEC | bravo à soi-même');
  exception when others then r := array_append(r, 'OK    | Pas de bravo sur son propre run'); end;
  select id into v_run from runs where user_id = u_autre order by started_at desc limit 1;
  begin perform toggle_cheer(v_run); r := array_append(r, 'ÉCHEC | bravo hors du club');
  exception when others then r := array_append(r, 'OK    | Pas de bravo hors de son club'); end;
  j := club_recent_runs();
  r := array_append(r, case when jsonb_array_length(j) > 0 and not (j -> 0 ? 'duration_s') then 'OK    | Fil du club : ' || jsonb_array_length(j) || ' runs, sans durée ni allure' else 'ÉCHEC | fil du club' end);

  -- 3. mes messages
  j := my_inbox();
  r := array_append(r, case when exists (select 1 from jsonb_array_elements(j) e where e->>'kind' = 'club') then 'OK    | Mes messages : le chat du club y est (' || jsonb_array_length(j) || ' chats)' else 'ÉCHEC | inbox' end);
  perform mark_channel_read(((j -> 0) ->> 'id')::uuid);
  j := my_inbox();
  r := array_append(r, case when ((j -> 0) ->> 'unread')::int = 0 then 'OK    | Lu : plus de non-lus' else 'ÉCHEC | non-lus' end);
  perform set_config('request.jwt.claim.sub', u_autre::text, true);
  -- depuis l'audit du 01/12, la fonction ne fait rien (au lieu d'échouer) sur un salon qu'on ne lit pas
  perform mark_channel_read((select id from channels where type = 'secte' and secte_id = (select secte_id from secte_members where user_id = u_cap)));
  r := array_append(r, case when not exists (select 1 from channel_reads where user_id = u_autre
      and channel_id = (select id from channels where type = 'secte' and secte_id = (select secte_id from secte_members where user_id = u_cap)))
    then 'OK    | Un autre club ne touche pas à ce chat' else 'ÉCHEC | marque lu le chat d''un autre club' end);

  -- 4. effort, série, total
  perform set_config('request.jwt.claim.sub', u_seul::text, true);
  select count(*) into n from challenge_efforts((select id from challenges where status = 'en_cours' and mode = 'ouverte' limit 1));
  r := array_append(r, case when n > 0 then 'OK    | Effort : ' || n || ' coureurs comparés à leurs habitudes' else 'ÉCHEC | effort' end);
  j := my_streak();
  r := array_append(r, 'INFO  | Série de Testeur Un : ' || (j ->> 'weeks') || ' semaine(s)');
  select count(*) into n from club_totals() where total_m > 0;
  r := array_append(r, case when n > 0 then 'OK    | Total depuis la création : ' || n || ' clubs avec des km' else 'ÉCHEC | totaux' end);
  begin insert into run_cheers (run_id, user_id) values (v_run, u_seul); r := array_append(r, 'ÉCHEC | écriture directe');
  exception when others then r := array_append(r, 'OK    | Écriture directe dans les bravos refusée'); end;

  reset role;
  raise exception E'GO IPPO SOCIAL\n%', array_to_string(r, E'\n');
end $t$;
