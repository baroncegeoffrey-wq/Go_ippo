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

## Le SQL à appliquer (après relecture)

Fichier [`supabase/a-appliquer/20261201_retours_max.sql`](../../supabase/a-appliquer/20261201_retours_max.sql), ajouts seulement :

| Ajout | Débloque dans l'appli |
|---|---|
| `club_member_stats()` | Classement interne du club et date du dernier run (onglet Membres) |
| `expire_join_requests()` + tâche planifiée chaque jour à 4h | Les demandes d'entrée sans réponse tombent à 7 jours (vaut aussi pour kill-km, même table) |
| `profiles.home_city`, `home_district`, `set_home_city()` | Étape « Ta ville » et champ « Ma ville » |
| `delete_my_account()` | Bouton « Supprimer mon compte » (sans ça, il affiche « bientôt disponible ») |

Ensuite : lancer [`19_retours_max_test.sql`](../../supabase/a-appliquer/19_retours_max_test.sql), ranger les deux fichiers dans `supabase/migrations/` et `supabase/tests/` avec la version donnée par Supabase.

## Pas fait cette nuit, et pourquoi

| Sujet | Pourquoi |
|---|---|
| Ton de l'app (guerre / bienveillance) | Choix de positionnement : [`docs/specs/ton.md`](../specs/ton.md) |
| Ville des clubs et des courses, mode « en déplacement », carte | Choix produit : [`docs/specs/localisation.md`](../specs/localisation.md) |
| Messages privés, mentions, modération | Gros chantier + CGU : [`docs/specs/chat.md`](../specs/chat.md) |
| Notifications push | Viendront avec l'appli mobile ; la cloche est dans l'appli |
| Suppression des clubs inactifs | Règle à décider (combien de jours, qui est prévenu) |
| Liste des membres visible avant d'entrer | Max hésitait : laissé tel quel |
| Mon identifiant ne marchait plus | Probablement les comptes jury sans mot de passe, corrigé à 1h45 (voir journal) |
