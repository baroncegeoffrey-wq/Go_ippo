# 6. Tests · Go Ippo

> Étape 8 de la démarche. Les 3 types demandés : unitaires, intégration, end-to-end. Plus les tests de sécurité écrits directement en SQL dans la base.
> Les 3 types tournent tout seuls sur GitHub à chaque push : onglet **Actions**, workflow **Tests** ([`.github/workflows/tests.yml`](../.github/workflows/tests.yml)).

## Vue d'ensemble

| Type | Ce qu'on teste | Outil | Fichiers | Où ça tourne | Résultat |
|---|---|---|---|---|---|
| **Unitaires** | Les fonctions de l'appli, seules, sans réseau : km, durées, allures, compte à rebours, titres courts des missions, règle des secteurs, lieu d'un run (réponse OpenStreetMap simulée) | Vitest | [`app/tests/unit/`](../app/tests/unit) | Ordinateur et GitHub | 32/32 le 01/12 |
| **Intégration** | L'appli parle à la **vraie base** comme le téléphone, et les règles d'accès tiennent : un visiteur ne voit pas les sectes, ne lit ni runs ni messages, un coureur ne se donne pas le rôle admin, n'écrit pas de run en direct, voit le score d'une course sans en lire les runs, ne lit pas les chats d'une mission dont il n'est pas | Vitest + supabase-js | [`app/tests/integration/`](../app/tests/integration) | GitHub (la base n'est pas joignable depuis l'environnement de Claude) | 12/12 le 01/12, voir Actions. Un refus doit être un vrai refus de la base (code de droits), pas une panne réseau : sinon le test échoue |
| **End-to-end** | Un vrai navigateur, format téléphone : page d'entrée (un seul bouton, 3 étapes, formulaire après le clic), questionnaire sans compte, redirection d'un visiteur ; connecté : suivre une course, Quartiers et recherche d'un coureur, Club sans club | Playwright (Chromium, Pixel 7) | [`app/tests/e2e/`](../app/tests/e2e) | GitHub, à chaque push : le site est construit et servi sur la machine de test (la préprod Netlify est privée). Variable `BASE_URL` pour viser une adresse en ligne | 6 tests, 6 passent le 01/12 à 18h (dont les 3 « connectés », avec les secrets `TEST_EMAIL` / `TEST_PASSWORD`) |
| **Audit visuel** (en plus) | Chaque page, avec chacun des 4 comptes jury et en visiteur, sur téléphone et sur ordinateur : captures en descendant la page, erreurs de la console, requêtes refusées par la base, contenu qui dépasse de l'écran | Playwright | [`app/tests/audit/`](../app/tests/audit), workflow [`audit.yml`](../.github/workflows/audit.yml) | GitHub, sur la **base de préprod**. Les captures sont poussées sur la branche `audit-resultats`. Le temps de l'audit, les 3 autres comptes jury de la préprod prennent le mot de passe de `jury.coureur` (seul secret disponible), puis on leur remet le leur | 01/12 : 313 captures, 7 problèmes trouvés et corrigés (voir plus bas) |
| **Sécurité en base** | Les fonctions et la RLS, rôle par rôle, dans une transaction annulée à la fin | SQL | [`supabase/tests/`](../supabase/tests) | Supabase > SQL Editor | 69 + 14 + 16 + 7 tests OK |

## Lancer les tests

Depuis le dossier `app` :

```bash
npm run test:unit          # unitaires
npm run test:integration   # intégration : il faut EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_KEY (voir .env.example)
npm run test:e2e           # end-to-end : npx playwright install chromium la première fois
```

Pour les parties « connecté » (intégration et end-to-end), il faut aussi `TEST_EMAIL` et `TEST_PASSWORD` : le compte `jury.coureur@killkm.dev`. Sur GitHub, ce sont deux secrets du repo (Settings > Secrets and variables > Actions). Sans eux, ces tests sont sautés, pas en échec.

Tests SQL : copier le fichier dans Supabase > SQL Editor et lancer. Le résultat s'affiche dans le message d'erreur final : c'est voulu, l'erreur annule tout ce que le test a modifié.

## Les tests SQL de sécurité

| Fichier | Contenu | Résultat |
|---|---|---|
| [`01_scenario.sql`](../supabase/tests/01_scenario.sql), [`02_demandes_et_defis.sql`](../supabase/tests/02_demandes_et_defis.sql) | Premiers scénarios du 27/11 (course de bout en bout, demandes d'entrée, défis entre sectes), sur une base locale avec [`00_stubs_local.sql`](../supabase/tests/00_stubs_local.sql) | Utilisés pendant le développement, résultat non consigné : remplacés par la batterie |
| [`10_battery.sql`](../supabase/tests/10_battery.sql) | 69 tests fonction par fonction, générés par [`gen_battery.py`](../supabase/tests/gen_battery.py) | 69/69 le 29/11. À régénérer avant de le relancer : il s'appuie sur les données de démo du 27/11 |
| [`11_social.sql`](../supabase/tests/11_social.sql) | Profils secrets, abonnements, divinités, lieu des runs | 14/14 le 30/11 |
| [`12_audit_30_11.sql`](../supabase/tests/12_audit_30_11.sql) | Scores visibles par un spectateur sans lire les runs, missions visibles, chats fermés, appels refusés sans connexion | 16/16 le 30/11 (après une correction trouvée par ce test) |
| [`13_sectes_chat_classement.sql`](../supabase/tests/13_sectes_chat_classement.sql) | Chat de secte réservé aux membres, classement des sectes | 7/7 le 30/11 |
| [`19_retours_max.sql`](../supabase/tests/19_retours_max.sql) | Stats des membres, ville de rattachement, demandes expirées, suppression de compte (sur un compte créé pour le test), mode En déplacement, chat : numéro refusé, gros mot masqué, signalement | 13/13 le 01/12 |
| [`18_sorties_plus.sql`](../supabase/tests/18_sorties_plus.sql) | Sortie « débutants », public inconnu refusé, objectif du mois proposé puis fixé par le capitaine, un membre ne le change pas, sans club rien | 13/13 le 01/12 |
| [`17_questionnaire.sql`](../supabase/tests/17_questionnaire.sql) | Un visiteur répond mais ne lit rien, réponse vide ou géante refusée, écriture directe refusée, seul l'admin lit | 7/7 le 01/12 |
| [`16_vie_privee_runs.sql`](../supabase/tests/16_vie_privee_runs.sql) | Point de départ et durée illisibles par l'API, km et scores intacts, pas d'allure sur le profil d'un autre | 8/8 le 01/12 |
| [`15_go_ippo_social.sql`](../supabase/tests/15_go_ippo_social.sql) | Tirage équilibré (écart entre équipes), bravos (pas à soi, pas hors du club, retrait), « Mes messages » et non-lus, effort, série, total des clubs, écriture directe refusée | 13/13 le 30/11, 13/13 le 01/12 sur la base de préprod |
| [`14_sorties.sql`](../supabase/tests/14_sorties.sql) | Sorties du club : seul le capitaine propose, pas de date passée, réponse et changement d'avis, un autre club ne voit ni ne répond, pas d'écriture directe, sortie annulée fermée | 10/10 le 30/11 |

## Ce que les tests ont attrapé

| Date | Test | Problème trouvé | Correction |
|---|---|---|---|
| 30/11 | `12_audit_30_11.sql` | Pour une course invisible, une fonction de score renvoyait une ligne à 0 au lieu de rien (aucune donnée ne fuyait) | Migration `member_total_strict` |
| 30/11 | Audit manuel avec un compte spectateur | Toutes les courses affichées à 0 km pour un spectateur | Migration 14, puis `12_audit_30_11.sql` pour que ça ne revienne pas |
| 01/12 | Audit visuel (préprod) | La colonne `sectes.city` n'avait pas de droit de lecture : erreur 403 sur la page Club, ville des clubs jamais lue, le capitaine ne pouvait pas la changer | Migration `20261201210000_club_ville_lisible` (préprod puis prod) |
| 01/12 | Audit visuel | L'admin (qui lit tous les chats pour la modération) faisait échouer `mark_channel_read` en ouvrant une course | Même migration : la fonction ne fait rien au lieu d'échouer ; `15_go_ippo_social.sql` adapté |
| 01/12 | Audit visuel | Page publique d'un club : « Aucune course » alors que le club a des défis (ils sont rattachés à l'équipe, pas à la course), et 16 membres listés sous un bandeau qui en annonce 18 | `secte/[id].tsx` : défis lus par les équipes, capitaines comptés et étiquetés |
| 01/12 | Audit visuel | Profil d'un autre coureur : « 0:00 » sous chaque run (la durée n'est pas partagée) | La ligne n'apparaît plus pour les autres |
| 01/12 | Audit visuel (téléphone) | Bandeaux coupés (« DÉPART LU… », « LES COMÈTES, FIN DANS… », « FIN DANS 5 J 2 / H »), nom de club coupé au milieu d'un mot (« FRACTION / NÉ »), vignette « ÉLECTRIQ / UE », pastille « L » pour « Les Moines » | Textes raccourcis, taille du nom calculée sur le mot le plus long, initiale sans l'article |
