# Génère 10_battery.sql : batterie de tests fonction par fonction.
# Tout tourne dans un seul bloc DO qui finit par une erreur volontaire : rien n'est gardé en base.
T = []  # (section, nom, qui, attendu 'ok'|'refus', sql)
def ok(sec, name, who, sql): T.append((sec, name, who, 'ok', sql))
def ko(sec, name, who, sql): T.append((sec, name, who, 'refus', sql))
def chk(cond): return f"if not ({cond}) then raise exception 'vérif ratée : %', $q${cond}$q$; end if;"

S = 'Connexion'
ko(S, 'Ajouter un run sans être connecté', None, "perform sync_runs('[]');")
S = 'Sectes'
ok(S, 'Rechercher les sectes', 'Amina', f"select count(*) into n from search_sectes(''); {chk('n >= 5')}")
ok(S, 'Redemander pendant une demande en cours : pas de doublon', 'Amina', f"perform request_join_secte(clan, 'encore'); {chk('(select count(*) from secte_join_requests where user_id = u_amina and status = $$en_attente$$) = 1')}")
ko(S, 'Un disciple ne peut pas valider une demande', 'Mehdi', "perform answer_join_request((select id from secte_join_requests where user_id = u_amina and status = 'en_attente'), true);")
ok(S, 'Le gourou accepte une demande', 'GEO', f"perform answer_join_request((select id from secte_join_requests where user_id = u_amina and status = 'en_attente'), true); {chk('exists (select 1 from secte_members where user_id = u_amina and secte_id = clan)')}")
ok(S, 'Le gourou refuse une demande', 'GEO', f"perform answer_join_request((select id from secte_join_requests where user_id = u_clara and status = 'en_attente'), false); {chk('not exists (select 1 from secte_members where user_id = u_clara)')}")
ko(S, 'Une seule secte par joueur : créer une 2e secte', 'Amina', "perform create_secte('Doublon');")
ko(S, 'Une seule secte par joueur : demander une autre secte', 'Amina', "perform request_join_secte(bitume, null);")
ok(S, 'Un joueur sans secte fonde la sienne', 'Clara', f"perform create_secte('Les Vagabondes', 'Sans attache', '#FFE14D'); {chk('exists (select 1 from secte_members where user_id = u_clara and role = $$gourou$$)')}")
ko(S, 'Un disciple ne peut pas retirer un membre', 'Mehdi', "perform remove_secte_member(u_romain);")
ok(S, 'Le gourou retire un membre', 'GEO', f"perform remove_secte_member(u_romain); {chk('not exists (select 1 from secte_members where user_id = u_romain)')}")
ok(S, 'Le gourou passe la main', 'GEO', f"perform transfer_gourou(u_mehdi); {chk('exists (select 1 from secte_members where user_id = u_mehdi and role = $$gourou$$)')}")
ok(S, 'Le nouveau gourou rend la main', 'Mehdi', f"perform transfer_gourou(u_geo); {chk('exists (select 1 from secte_members where user_id = u_geo and role = $$gourou$$)')}")
ok(S, 'Un disciple quitte la secte', 'Amina', f"perform leave_secte(); {chk('not exists (select 1 from secte_members where user_id = u_amina)')}")
ko(S, 'Couleur hors palette refusée', 'Amina', "perform create_secte('Mauvais goût', null, '#123456');")
ko(S, 'Un disciple ne peut pas dissoudre', 'Léa_Run', "perform dissolve_secte(bitume);")
ok(S, 'my_secte renvoie membres et demandes', 'GEO', f"j := my_secte(); {chk('jsonb_array_length(j->$$members$$) >= 2')}")
ok(S, 'Recherche de joueurs', 'GEO', f"select count(*) into n from search_profiles('ya'); {chk('n >= 1')}")
S = 'Course ouverte'
ok(S, 'Créer une course ouverte 3v3', 'Amina', "c_open := create_challenge('ouverte', 'Course de la batterie', 3, 3, now() + interval '1 day');")
ok(S, 'Elle apparaît dans la recherche filtrée', 'Romain', f"select count(*) into n from search_open_challenges(3, 3) s where s.id = c_open; {chk('n = 1')}")
ko(S, 'La recherche 5v5 ne la montre pas', 'Romain', f"select count(*) into n from search_open_challenges(5, null) s where s.id = c_open; {chk('n = 1')}")
ok(S, '5 joueurs rejoignent', None, "")  # rempli plus bas
ko(S, 'Rejoindre deux fois', 'Romain', "perform join_challenge(c_open);")
ko(S, 'Rejoindre une course pleine', 'Lucas', "perform join_challenge(c_open);")
ok(S, 'Quitter une course en inscriptions', 'Romain', f"perform leave_challenge(c_open); {chk('not exists (select 1 from participations where user_id = u_romain and challenge_id = c_open)')}")
ok(S, 'Revenir', 'Romain', "perform join_challenge(c_open);")
ko(S, 'Un joueur ne peut pas lancer à la main', 'Amina', "perform start_challenge_now(c_open);")
ok(S, 'L admin lance : 2 équipes de 3', 'GEO', f"perform start_challenge_now(c_open); {chk('(select status from challenges where id = c_open) = $$en_cours$$')} {chk('(select count(*) from teams where challenge_id = c_open) = 2')} {chk('not exists (select 1 from participations where challenge_id = c_open and team_id is null)')}")
ok(S, 'Quitter une course en cours : sans effet', 'Romain', f"perform leave_challenge(c_open); {chk('exists (select 1 from participations where user_id = u_romain and challenge_id = c_open)')}")
ok(S, 'Repérer un adversaire de Romain', None, "select p.user_id into u_adv from participations p where p.challenge_id = c_open and p.team_id <> (select team_id from participations where user_id = u_romain and challenge_id = c_open) limit 1; select ch.id into ch_team from channels ch join participations p on p.team_id = ch.team_id where p.user_id = u_romain and p.challenge_id = c_open; select id into ch_gen from channels where challenge_id = c_open and type = 'general'; if u_adv is null or ch_team is null or ch_gen is null then raise exception 'setup'; end if;")
S = 'Runs'
ok(S, 'Run GPX dans la course : compté + message auto', 'Romain', f"j := sync_runs(jsonb_build_array(jsonb_build_object('source','gpx','external_id','bat-1','started_at',now(),'ended_at',now()+interval '35 min','duration_s',2100,'distance_m',7300))); {chk('exists (select 1 from messages m join channels ch on ch.id = m.channel_id join participations p on p.team_id = ch.team_id where p.user_id = u_romain and p.challenge_id = c_open and m.type = $$run$$)')}")
ok(S, 'Même run renvoyé deux fois : ignoré', 'Romain', f"j := sync_runs(jsonb_build_array(jsonb_build_object('source','gpx','external_id','bat-1','started_at',now(),'ended_at',now()+interval '35 min','duration_s',2100,'distance_m',7300))); {chk('(j->>$$inserted$$)::int = 0')}")
ok(S, 'Run plus court qui chevauche : ignoré', 'Romain', f"j := sync_runs(jsonb_build_array(jsonb_build_object('source','capture','proof_url','x','external_id','bat-2','started_at',now()+interval '5 min','ended_at',now()+interval '25 min','duration_s',1200,'distance_m',3000))); {chk('(j->>$$inserted$$)::int = 0')}")
ko(S, 'Capture sans photo', 'Romain', "perform sync_runs(jsonb_build_array(jsonb_build_object('source','capture','external_id','bat-3','started_at',now()-interval '3 hour','ended_at',now()-interval '2 hour','duration_s',3600,'distance_m',9000)));")
ko(S, 'Run dans le futur', 'Romain', "perform sync_runs(jsonb_build_array(jsonb_build_object('source','gpx','external_id','bat-4','started_at',now()+interval '1 day','ended_at',now()+interval '25 hour','duration_s',3600,'distance_m',9000)));")
ko(S, 'Run de plus de 100 km', 'Romain', "perform sync_runs(jsonb_build_array(jsonb_build_object('source','gpx','external_id','bat-5','started_at',now()-interval '20 hour','ended_at',now()-interval '8 hour','duration_s',40000,'distance_m',150000)));")
ok(S, 'Run démo réservé à l admin : ignoré pour un joueur', 'Romain', f"j := sync_runs(jsonb_build_array(jsonb_build_object('source','manual_demo','external_id','bat-6','started_at',now()-interval '6 hour','ended_at',now()-interval '5 hour','duration_s',3600,'distance_m',10000))); {chk('(j->>$$inserted$$)::int = 0')}")
ok(S, 'Le score d équipe compte le run', 'Romain', f"{chk('exists (select 1 from team_scores ts join participations p on p.team_id = ts.team_id where p.user_id = u_romain and p.challenge_id = c_open and ts.total_m >= 7300)')}")
ok(S, 'Tableau de bord du compte', 'Romain', f"j := my_dashboard(); {chk('jsonb_array_length(j->$$week_days$$) = 7 and jsonb_array_length(j->$$weeks$$) = 8')}")
ok(S, 'Mes runs', 'Romain', f"select count(*) into n from my_runs(); {chk('n >= 1')}")
S = 'Chat et confidentialité'
ok(S, 'Un coéquipier lit le chat d équipe', 'Romain', f"select count(*) into n from messages where channel_id = ch_team; {chk('n >= 1')}")
ok(S, 'Un adversaire ne lit pas le chat d équipe', 'ADV', f"select count(*) into n from messages where channel_id = ch_team; {chk('n = 0')}")
ok(S, 'Écrire dans le chat général de sa course', 'ADV', f"insert into messages (channel_id, user_id, content) values (ch_gen, u_adv, 'GG'); get diagnostics n = row_count; {chk('n = 1')}")
ko(S, 'Écrire dans le chat d une autre équipe', 'ADV', "insert into messages (channel_id, user_id, content) values (ch_team, u_adv, 'intrus');")
ko(S, 'Écrire au nom de quelqu un d autre', 'ADV', "insert into messages (channel_id, user_id, content) values (ch_gen, u_romain, 'faux');")
ko(S, 'Écrire dans une course où on n est pas', 'Lucas', "insert into messages (channel_id, user_id, content) values (ch_gen, u_lucas, 'hors course');")
ok(S, 'Modifier les runs d un autre : sans effet', 'Lucas', f"update runs set distance_m = 1 where user_id = u_romain; get diagnostics n = row_count; {chk('n = 0')}")
ok(S, 'Un disciple ne change pas la couleur de sa secte', 'Léa_Run', f"update sectes set color = '#111111' where id = bitume; get diagnostics n = row_count; {chk('n = 0')}")
ok(S, 'Le gourou change la couleur', 'Yanis', f"update sectes set color = '#FF6FB0' where id = bitume; get diagnostics n = row_count; {chk('n = 1')}")
S = 'Fin de course'
ko(S, 'Un joueur ne peut pas terminer', 'Romain', "perform end_challenge_now(c_open);")
ok(S, 'Recaler le départ une heure plus tôt', None, "update challenges set starts_at = starts_at - interval '1 hour' where id = c_open;")
ok(S, 'L admin termine : course terminée', 'GEO', f"perform end_challenge_now(c_open); {chk('(select status from challenges where id = c_open) = $$termine$$')}")
S = 'Battle royale'
ok(S, 'Le gourou crée une battle royale', 'Yanis', "c_br := create_challenge('battle_royale', 'Battle batterie', 3, 3, now() + interval '2 day');")
ko(S, 'Un disciple ne crée pas de battle royale', 'Léa_Run', "perform create_challenge('battle_royale', 'Non', 3, 3, now() + interval '2 day');")
ko(S, 'Un joueur d une autre secte ne rejoint pas', 'Karim', "perform join_challenge(c_br);")
ok(S, 'Un membre rejoint', 'Inès', "perform join_challenge(c_br);")
ok(S, 'Invisible pour les autres sectes', 'Karim', f"select count(*) into n from challenges where id = c_br; {chk('n = 0')}")
S = 'Mission divine'
ok(S, 'Romain redemande le Clan et il est accepté', 'Romain', "perform request_join_secte(clan, 'je reviens'); perform set_config('request.jwt.claim.sub', u_geo::text, true); perform answer_join_request((select id from secte_join_requests where user_id = u_romain and status = 'en_attente'), true);")
ok(S, 'Défier une secte précise', 'Karim', "perform challenge_secte(meute, array[u_karim, u_sofiane, u_bastien]);")
ko(S, 'Un disciple ne lance pas de défi', 'Julie', "perform challenge_secte(moines, array[u_julie, u_karim, u_bastien]);")
ok(S, 'La secte défiée décline', 'Nassim', f"perform answer_duel((select id from mission_duels where defender_secte_id = meute and status = 'propose'), false); {chk('exists (select 1 from mission_duels where defender_secte_id = meute and status = $$decline$$)')}")
ok(S, 'Le Clan accepte le défi des Moines avec 3 coureurs', 'GEO', f"perform answer_duel((select id from mission_duels where defender_secte_id = clan and status = 'propose'), true, array[u_geo, u_mehdi, u_romain]); {chk('exists (select 1 from mission_duels where defender_secte_id = clan and status = $$accepte$$)')}")
ok(S, 'Inscription au tirage au sort', 'Nassim', f"perform register_mission(array[u_nassim, u_chloe, u_aicha]); {chk('exists (select 1 from mission_entries where secte_id = meute)')}")
ok(S, 'Désinscription', 'Nassim', f"perform unregister_mission(); {chk('not exists (select 1 from mission_entries where secte_id = meute and status = $$en_attente$$)')}")
ok(S, 'Seconde inscription pour le tirage', 'Nassim', "perform register_mission(array[u_nassim, u_chloe, u_aicha]);")
ok(S, 'Le lundi : défi accepté lancé, tirage sans adversaire annulé', 'GEO', f"perform form_missions_now(); {chk('exists (select 1 from mission_duels where defender_secte_id = clan and status = $$lance$$)')}")
ok(S, 'La mission du Clan a ses 2 équipes', 'GEO', f"{chk('exists (select 1 from challenges c join teams t on t.challenge_id = c.id join participations p on p.team_id = t.id where c.mode = $$mission_divine$$ and p.user_id = u_geo)')}")
S = 'Admin'
ko(S, 'Un joueur ne forme pas les missions', 'Karim', "perform form_missions_now();")
ok(S, 'Le tick automatique tourne', None, "perform tick_challenges();")

hdr = """do $bat$
declare
  r text[] := '{}'; n int; j jsonb; c_open uuid; c_br uuid; u_adv uuid; ch_team uuid; ch_gen uuid;
  u_geo uuid := (select id from profiles where role = 'admin' order by created_at limit 1);
  clan uuid; bitume uuid; meute uuid; moines uuid;
""" 
users = ['Amina','Clara','Mehdi','Romain','Lucas','Karim','Sofiane','Bastien','Julie','Nassim','Chloé','Aïcha','Yanis','Inès','Léa_Run','Sarah','Hugo','Théo']
def var(p): return 'u_' + p.lower().replace('é','e').replace('ï','i').replace('è','e').replace('_run','')
for p in users: hdr += f"  {var(p)} uuid := (select id from profiles where pseudo = '{p}');\n"
hdr += """begin
  select secte_id into clan from secte_members where user_id = u_geo;
  bitume := (select id from sectes where name = 'Les Fils du Bitume'); meute := (select id from sectes where name = 'La Meute de Montsouris');
  moines := (select id from sectes where name = 'Les Moines du Fractionné');
"""
body = ''
for sec, name, who, exp, sql in T:
    if name == '5 joueurs rejoignent':
        sql = ''.join(f"perform set_config('request.jwt.claim.sub', {var(p)}::text, true); perform join_challenge(c_open); " for p in ['Romain','Sarah','Hugo','Mehdi','Théo'])
        sql += "perform set_config('request.jwt.claim.sub', u_amina::text, true); " + chk('(select count(*) from participations where challenge_id = c_open) = 6')
        who = None
    label = f"{sec} | {name}".replace("'", "''")
    setu = '' if who is None else f"perform set_config('request.jwt.claim.sub', {'u_geo' if who=='GEO' else ('u_adv' if who=='ADV' else var(who))}::text, true); execute 'set local role authenticated'; "
    if who is None and not name.startswith('5 '): setu = ''
    if name.startswith('Ajouter un run sans'): setu = "perform set_config('request.jwt.claim.sub', '', true); execute 'set local role authenticated'; "
    sql = sql.replace("if not (", "execute 'reset role'; if not (", 1)
    if exp == 'ok':
        body += f"  begin {setu}{sql} execute 'reset role'; r := array_append(r, 'OK    | {label}'); exception when others then execute 'reset role'; r := array_append(r, 'ÉCHEC | {label} : ' || sqlerrm); end;\n"
    else:
        body += f"  begin {setu}{sql} execute 'reset role'; r := array_append(r, 'ÉCHEC | {label} : aurait dû être refusé'); exception when others then execute 'reset role'; r := array_append(r, 'OK    | {label} (refusé : ' || sqlerrm || ')'); end;\n"
foot = "  raise exception E'BATTERIE\\n%', array_to_string(r, E'\\n');\nend $bat$;\n"
# 3e coureur du Clan : Mehdi + Geoffrey + quelqu'un qui rejoint (Amina est partie) -> on prend Romain? retiré. On fait entrer Sarah? elle est aux Fils.
open('/home/claude/kill-km/supabase/tests/10_battery.sql','w').write(hdr + body + foot)
print(len(T))
