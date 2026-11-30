-- Test v3 : demandes d'entrée, défis directs, inscription libre. Base vide + migrations 1, 3, 4.
\set ON_ERROR_STOP 0
create schema if not exists t; grant usage on schema t to authenticated;
create or replace function t.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function t.u(int) to authenticated;
create or replace function t.as_user(n int) returns void language sql as $$ select set_config('request.jwt.claim.sub', t.u(n)::text, false) $$;
grant execute on function t.as_user(int) to authenticated;
insert into auth.users (id, email, raw_user_meta_data)
  select t.u(g), 'u'||g||'@x.fr', jsonb_build_object('pseudo','User'||g) from generate_series(1,15) g;
update profiles set role = 'admin' where id = t.u(1);
set role authenticated;
\echo '=== DEMANDES ==='
select t.as_user(2); select create_secte('Les Illuminés') is not null as s1;
select t.as_user(5); select create_secte('Les Élus') is not null as s2;
select t.as_user(9); select create_secte('Les Zélés') is not null as s3;
select t.as_user(3);
select name, members_count, gourou_pseudo, my_request from search_sectes('') order by name;
select request_join_secte((select id from sectes where name = 'Les Illuminés'), 'Je cours vite') is not null as demande1;
select request_join_secte((select id from sectes where name = 'Les Élus')) is not null as demande2;
select my_secte() is null as pas_encore_membre;
\echo 'attendu ERREUR : un disciple ne valide pas'
select answer_join_request((select id from secte_join_requests where user_id = t.u(3) limit 1), true);
select t.as_user(2);
select jsonb_array_length(my_secte()->'join_requests') as demandes_visibles_gourou1;
select answer_join_request((select id from secte_join_requests where user_id = t.u(3) and secte_id = my_secte_id()), true);
select t.as_user(3);
select my_secte()->'secte'->>'name' as secte_u3, my_secte()->'join_requests' is null as disciple_sans_demandes;
select count(*) as autres_demandes_restantes from secte_join_requests where user_id = t.u(3) and status = 'en_attente';
\echo 'refus :'
select t.as_user(4); select request_join_secte((select id from sectes where name = 'Les Illuminés')) is not null;
select t.as_user(2); select answer_join_request((select id from secte_join_requests where user_id = t.u(4)), false);
select t.as_user(4); select my_request from search_sectes('Illu');
-- remplissage rapide : 4 et 8 chez Illuminés, 6 7 chez Élus, 10 11 chez Zélés
reset role;
insert into secte_members (secte_id, user_id) select s.id, t.u(x.n) from (values (4,'Les Illuminés'),(8,'Les Illuminés'),(6,'Les Élus'),(7,'Les Élus'),(10,'Les Zélés'),(11,'Les Zélés')) x(n, nm) join sectes s on s.name = x.nm;
set role authenticated;
\echo '=== DÉFI DIRECT ==='
select t.as_user(2);
select challenge_secte((select id from sectes where name = 'Les Élus'), array[t.u(2), t.u(3), t.u(4)]) is not null as defi_envoye;
select challenge_secte((select id from sectes where name = 'Les Zélés'), array[t.u(2), t.u(3), t.u(8)]) is not null as defi2_envoye;
select t.as_user(5);
select d->>'direction' dir, d->>'status' st, d->'opponent'->>'name' adv from jsonb_array_elements(my_secte()->'duels') d;
\echo 'attendu ERREUR : 4 coureurs au lieu de 3'
select answer_duel((select id from mission_duels where defender_secte_id = my_secte_id()), true, array[t.u(5), t.u(6), t.u(7), t.u(3)]);
select answer_duel((select id from mission_duels where defender_secte_id = my_secte_id()), true, array[t.u(5), t.u(6), t.u(7)]);
select t.as_user(9);
select d->>'status' as defi_vers_zeles_apres_acceptation from jsonb_array_elements(my_secte()->'duels') d;
\echo 'attendu ERREUR : Illuminés déjà pris'
select challenge_secte((select id from sectes where name = 'Les Illuminés'), array[t.u(9), t.u(10), t.u(11)]);
\echo '=== INSCRIPTION LIBRE sans adversaire ==='
select register_mission(array[t.u(9), t.u(10), t.u(11)]) is not null as zeles_inscrits;
select t.as_user(1);
select form_missions_now() as missions_lancees;
reset role;
select c.name, string_agg(t.name || ':' || (select count(*) from participations p where p.team_id = t.id), ', ') from challenges c join teams t on t.challenge_id = c.id group by c.name;
select status as inscription_zeles from mission_entries;
select status, count(*) from mission_duels group by status order by status;
