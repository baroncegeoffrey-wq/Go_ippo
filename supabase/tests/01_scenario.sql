-- Scénario de test local (Postgres 16 + 00_stubs_local.sql). Lancer : psql -f
\set ON_ERROR_STOP 0
create schema if not exists t; grant usage on schema t to authenticated;
create or replace function t.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function t.u(int) to authenticated;
insert into auth.users (id, email, raw_user_meta_data)
  select t.u(g), 'u'||g||'@x.fr', jsonb_build_object('pseudo','User'||g) from generate_series(1,12) g;
update profiles set role = 'admin' where id = t.u(1);
\echo '=== A. SECTES ==='
select set_config('request.jwt.claim.sub', t.u(2)::text, false); set role authenticated;
select create_secte('Les Illuminés', 'On court vers la lumière') is not null as secte1_creee;
select my_secte()->>'my_role' as role_u2, (my_secte()->>'invite_code') is not null as voit_code;
select set_config('t.code', my_secte()->>'invite_code', false);
reset role;
select set_config('request.jwt.claim.sub', t.u(3)::text, false); set role authenticated;
select join_secte(current_setting('t.code')) is not null as u3_rejoint;
select my_secte()->>'invite_code' is null as disciple_ne_voit_pas_code;
\echo 'attendu ERREUR permission (code illisible en direct) :'
select invite_code from sectes;
\echo 'attendu ERREUR Réservé au gourou :'
select add_secte_member(t.u(4));
reset role;
select set_config('request.jwt.claim.sub', t.u(2)::text, false); set role authenticated;
select add_secte_member(t.u(4)); select add_secte_member(t.u(8));
select remove_secte_member(t.u(8));
\echo 'attendu ERREUR transmets ton rôle :'
select leave_secte();
select transfer_gourou(t.u(3)); select leave_secte();
reset role;
select set_config('request.jwt.claim.sub', t.u(3)::text, false); set role authenticated;
select add_secte_member(t.u(8));
select jsonb_array_length(my_secte()->'members') as membres_secte1, my_secte()->>'my_role' as role_u3;
reset role;
select set_config('request.jwt.claim.sub', t.u(5)::text, false); set role authenticated;
select create_secte('Les Élus') is not null as secte2_creee;
select add_secte_member(t.u(6)); select add_secte_member(t.u(7));
reset role;
\echo '=== B. MISSION DIVINE ==='
select set_config('request.jwt.claim.sub', t.u(3)::text, false); set role authenticated;
select register_mission(array[t.u(3), t.u(4), t.u(8)]) is not null as secte1_engagee;
\echo 'attendu ERREUR membres :'
select register_mission(array[t.u(3), t.u(4), t.u(9)]);
reset role;
select set_config('request.jwt.claim.sub', t.u(6)::text, false); set role authenticated;
\echo 'attendu ERREUR gourou :'
select register_mission(array[t.u(5), t.u(6), t.u(7)]);
reset role;
select set_config('request.jwt.claim.sub', t.u(5)::text, false); set role authenticated;
select register_mission(array[t.u(5), t.u(6), t.u(7)]) is not null as secte2_engagee;
reset role;
select set_config('request.jwt.claim.sub', t.u(1)::text, false); set role authenticated;
select form_missions_now() as missions_formees;
reset role;
select c.name, c.status, t.name as equipe, count(p.*) from challenges c join teams t on t.challenge_id = c.id
  join participations p on p.team_id = t.id where c.mode = 'mission_divine' group by 1,2,3 order by 3;
\echo '=== C. COURSE OUVERTE ==='
select set_config('request.jwt.claim.sub', t.u(9)::text, false); set role authenticated;
select create_challenge('ouverte', 'Course du dimanche', 3, 5, now() + interval '1 day') is not null as creee;
reset role;
select set_config('request.jwt.claim.sub', t.u(10)::text, false); set role authenticated;
select name, players, places_left from search_open_challenges(3, 5);
select count(*) as resultats_filtre_4 from search_open_challenges(4, null);
select join_challenge((select id from search_open_challenges(3, 5) limit 1));
reset role;
do $$ declare n int; begin
  foreach n in array array[11, 12, 2, 6] loop
    perform set_config('request.jwt.claim.sub', t.u(n)::text, true);
    perform join_challenge((select id from challenges where mode = 'ouverte'));
  end loop; end $$;
select set_config('request.jwt.claim.sub', t.u(1)::text, false); set role authenticated;
select count(*) as course_pleine_invisible from search_open_challenges(3, 5);
\echo 'attendu ERREUR complète :'
select join_challenge((select id from challenges where mode = 'ouverte'));
select start_challenge_now((select id from challenges where mode = 'ouverte'));
reset role;
select t.name, count(p.*) from teams t join participations p on p.team_id = t.id
  join challenges c on c.id = t.challenge_id where c.mode = 'ouverte' group by 1;
\echo '=== D. BATTLE ROYALE ==='
select set_config('request.jwt.claim.sub', t.u(4)::text, false); set role authenticated;
\echo 'attendu ERREUR seul un gourou :'
select create_challenge('battle_royale', 'BR', 3, 3, now() + interval '2 days');
reset role;
select set_config('request.jwt.claim.sub', t.u(3)::text, false); set role authenticated;
select create_challenge('battle_royale', 'Battle royale divine', 3, 4, now() + interval '2 days', 3) is not null as br_creee;
reset role;
select set_config('request.jwt.claim.sub', t.u(9)::text, false); set role authenticated;
\echo 'attendu ERREUR réservée aux membres :'
select join_challenge((select id from challenges where mode = 'battle_royale'));
select count(*) as br_invisible_pour_non_membre from challenges where mode = 'battle_royale';
reset role;
select set_config('request.jwt.claim.sub', t.u(4)::text, false); set role authenticated;
select join_challenge((select id from challenges where mode = 'battle_royale'));
select jsonb_array_length(get_my_challenges()) as nb_courses_u4;
\echo '=== E. RUNS ==='
select sync_runs(jsonb_build_array(jsonb_build_object('external_id','r1','source','health_connect',
  'recording_method','auto','started_at', now(), 'ended_at', now() + interval '45 min',
  'duration_s', 2700, 'distance_m', 9100)));
select team_name, total_m, rank from team_scores where challenge_id in (select id from challenges where mode = 'mission_divine') order by rank;
select content from messages where type = 'run';
\echo 'attendu ERREUR / ignoré : run démo par non-admin'
select sync_runs(jsonb_build_array(jsonb_build_object('external_id','d1','source','manual_demo',
  'recording_method','manual','started_at', now() + interval '2 h', 'ended_at', now() + interval '3 h',
  'duration_s', 3600, 'distance_m', 50000)));
reset role;
\echo '=== F. CHATS ==='
select set_config('request.jwt.claim.sub', t.u(5)::text, false); set role authenticated;
select type, count(*) from channels group by type order by type;
select count(*) as msgs_visibles_par_adversaire from messages where type = 'run';
reset role;
select set_config('request.jwt.claim.sub', t.u(12)::text, false); set role authenticated;
select count(*) as runs_visibles_non_concerne from runs;
reset role;
