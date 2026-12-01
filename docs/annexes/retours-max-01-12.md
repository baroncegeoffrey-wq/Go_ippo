# Retours de Max (01/12) : ce qui a été fait cette nuit

Branche **`retours-max`** (partie de `dev`). Rien n'est fusionné, rien n'est appliqué dans Supabase. Vérifié : TypeScript sans erreur, tests unitaires 24/24, site web construit sans erreur, page d'entrée affichée en clair et en sombre. Les tests d'intégration n'ont pas pu tourner (la machine de Claude n'accède pas à Supabase).

## Pour tester (15 minutes)

Lancer la branche en local (`cd app && npx expo start --web`) ou la pousser sur `dev` pour avoir la prévisualisation Netlify.

| # | Où | Quoi vérifier | Retour de Max |
|---|---|---|---|
| 1 | Réglages > Affichage > Sombre | Les puces choisies (thème, Paris / France, Public / Secret) sont lisibles | Texte blanc sur blanc |
| 2 | Connexion | Taper email + mot de passe puis **Entrée** : ça connecte | Entrée ne validait pas |
| 3 | Quartiers, colonne de droite | Cliquer une ville du top 5 : le classement ne change pas d'ordre, la ville est surlignée, « Revenir à ma ville » | Gentilly n°1 devenait Paris |
| 4 | Page d'entrée | Titres des 3 étapes sur une ligne, bloc « Dans l'appli » | Une ligne / deux lignes ; « les gens aiment savoir » |
| 5 | Courses | « Courses en cours », badge « En cours », phrase sur les noms d'équipe | « Les courses qui tournent », « Course ouverte » flou |
| 6 | Club > Actu > une sortie | « Je viens » puis « Annuler », « Pas cette fois » puis « J'ai changé d'avis » | Boutons qui ne changeaient pas |
| 7 | Club | Onglets Actu, Membres, Chat, Défis, Classement, Réglages ; plus de roue dans la cartouche | Roue = « je gère le club » |
| 8 | Club > Membres | Stats du club en haut (km, total, membres, défis gagnés/perdus, rang) | Liste brute inutile |
| 9 | Club > Défis | « Vous les défiez » / « Ils vous défient » | « Envoyé » incompréhensible |
| 10 | Club sans club (compte `jury.coureur`) | Recherche par nom ou ville, filtres, stats par club, une seule demande à la fois avec « Annuler » | Pas de ville ni de stats, plusieurs demandes |
| 11 | Accueil | Cloche en haut à droite (messages non lus, sorties à répondre, demandes, défis, bravos) ; « Mes prochaines sorties » | Le « Bravo » n'apparaissait nulle part |
| 12 | Profil | Nom en gros d'abord, club en dessous ; « Mes prochaines sorties » à droite | Ordre inversé |
| 13 | Réglages | « Mes données » : télécharger (fichier JSON) | RGPD |
| 14 | Quartiers, chat, défis | Ton « bienveillant, mais compétitif » (décision finale de Geoffrey) : couronne et « détrôner » gardés dans Quartiers, chat « chambrer, oui ; méchant, jamais », défis annulés « Ce sera pour la prochaine ! » | Fait |
| 15 | Un chat | Écrire « merde » : affiché « m**** » ; taper « @ » : suggestions de pseudos ; « Signaler » sous les messages des autres | Chat V1 |

**Après avoir appliqué le SQL** (sinon ces blocs restent cachés) :

| # | Où | Quoi vérifier |
|---|---|---|
| 16 | Accueil, « Ton premier pas » | Étape « La ville que tu représentes » |
| 17 | Réglages | « La ville que tu représentes », « En déplacement » (Lyon, 7 jours), puis « Je rentre » |
| 18 | En déplacement | Bandeau sur l'accueil ; Club : clubs de Lyon et « Sorties ouvertes à Lyon » ; Courses : « À Lyon / Partout » ; Quartiers ouvre sur Lyon |
| 19 | Club (capitaine) > Réglages | « La ville que représente le club » ; elle s'affiche dans la cartouche |
| 20 | Club (capitaine) > Actu > Proposer une sortie | Option « Ouvrir aux coureurs de passage » |
| 21 | Club > Membres | Classement interne sur 30 jours et dernière activité |
| 22 | Un chat | Un numéro de téléphone est refusé avec un message clair |
| 23 | Réglages > Admin | « Messages signalés » |

## Le SQL à appliquer (après relecture)

Fichier [`supabase/migrations/20261201084751_retours_max.sql`](../../supabase/migrations/20261201084751_retours_max.sql) (**appliqué le 01/12 à 9h47**), ajouts seulement :

| Ajout | Débloque dans l'appli |
|---|---|
| `club_member_stats()` | Classement interne du club et date du dernier run (onglet Membres) |
| `expire_join_requests()` + tâche planifiée chaque jour à 4h | Les demandes d'entrée sans réponse tombent à 7 jours (vaut aussi pour kill-km, même table) |
| `profiles.home_city`, `home_district`, `set_home_city()` | Étape « Ta ville » et champ « Ma ville » |
| `delete_my_account()` | Bouton « Supprimer mon compte » (sans ça, il affiche « bientôt disponible ») |
| `sectes.city`, `challenges.city` + `set_challenge_city()` | Ville du club, ville des courses ouvertes |
| `away_city`, `away_until` + `set_away_city()` | Mode « En déplacement » |
| `outings.open_to_guests` + `set_outing_open()`, `city_outings()`, `answer_guest_outing()` | Sorties ouvertes aux coureurs de passage |
| Trigger `messages_filter`, tables `chat_words` et `message_reports`, `report_message()`, policy `messages_admin_delete` | Chat V1 côté base (vaut aussi pour les chats de kill-km) |

Ensuite : lancer [`19_retours_max.sql`](../../supabase/tests/19_retours_max.sql) (13/13), ranger les deux fichiers dans `supabase/migrations/` et `supabase/tests/` avec la version donnée par Supabase.

## Pas fait cette nuit, et pourquoi

| Sujet | Pourquoi |
|---|---|
| Carte interactive façon Airbnb | V2, une fois que les clubs ont une ville : [`docs/specs/localisation.md`](../specs/localisation.md) |
| Messages privés, modération par le capitaine | Chat V2 + CGU à faire relire : [`docs/specs/chat.md`](../specs/chat.md) |
| « Course ouverte » ou « course libre » | À trancher : [`docs/specs/ton.md`](../specs/ton.md) |
| Notifications push | Viendront avec l'appli mobile ; la cloche est dans l'appli |
| Suppression des clubs inactifs | Règle à décider (combien de jours, qui est prévenu) |
| Liste des membres visible avant d'entrer | Max hésitait : laissé tel quel |
| Mon identifiant ne marchait plus | Probablement les comptes jury sans mot de passe, corrigé à 1h45 (voir journal) |
