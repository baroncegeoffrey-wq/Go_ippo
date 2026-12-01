# 2. Modèle de données · Go Ippo

> Étape 2 de la démarche. État réel de la base au 30/11/2026 (22 tables, 16 migrations dans [`supabase/migrations/`](../supabase/migrations)). Base : Supabase (Postgres). La version de départ, faite à la main et validée avant de coder, est dans [`annexes/02-modele-donnees.md`](annexes/02-modele-donnees.md).

## Les tables

| Table | Ce qu'elle contient | Clés vers |
|---|---|---|
| `profiles` | Les joueurs (une ligne par compte `auth.users`) : pseudo, photo, **rôle global** (`user` / `admin`), profil public ou secret | `auth.users` |
| `sectes` | Les clubs : nom, devise, couleur | `profiles` (créateur) |
| `secte_members` | Qui est dans quelle secte, avec quel **rôle sur la secte** (`gourou` / `disciple`). Une secte par joueur | `sectes`, `profiles` |
| `secte_join_requests` | Les demandes d'entrée dans une secte, avec un petit mot, et la réponse du gourou | `sectes`, `profiles` |
| `challenges` | Une course, quel que soit son mode (`ouverte`, `battle_royale`, `mission_divine`) : dates, taille et nombre d'équipes, statut | `sectes` (battle royale), `profiles` (créateur) |
| `teams` | Les équipes d'une course (nom inventé et couleur ; en mission divine, une équipe = une secte) | `challenges`, `sectes` |
| `participations` | Un joueur inscrit à une course, et l'équipe où le tirage l'a placé | `profiles`, `challenges`, `teams` |
| `runs` | Les séances de course à pied lues dans Health Connect : début, fin, durée, distance, ville et quartier | `profiles` |
| `channels` | Les salons de chat : 1 général et 1 par équipe pour chaque course, 1 par secte | `challenges`, `teams`, `sectes` |
| `messages` | Les messages : texte, photo, ou message automatique « X a couru 8 km » | `channels`, `profiles` |
| `mission_duels` | Un défi lancé par une secte à une autre pour le lundi suivant | `sectes` (×2), `challenges` |
| `mission_duel_players` | Les coureurs choisis de chaque côté pour ce défi | `mission_duels`, `sectes`, `profiles` |
| `mission_entries` | L'inscription d'une secte au tirage au sort du lundi | `sectes`, `challenges` |
| `mission_entry_players` | Les coureurs choisis pour ce tirage | `mission_entries`, `profiles` |
| `follows` | Les abonnements entre coureurs (`en_attente` si le profil est secret, sinon `accepte`) | `profiles` (×2) |
| `feedback` | Les avis envoyés par les testeurs depuis l'appli | `profiles` |
| `outings` | **Les sorties en vrai d'un club** (run club, 30/11) : titre, date et heure, point de rendez-vous, ville, distance, allure (`tranquille` / `modere` / `soutenu`), ouverte aux familles, statut (`prevue` / `annulee`) | `sectes`, `profiles` (créateur) |
| `channel_reads` | Jusqu'où chaque joueur a lu chaque chat (pour « Mes messages » et les non-lus) | `profiles`, `channels` |
| `run_cheers` | Les « Bravo » donnés sur le run d'un membre de son club (un par personne et par run) | `runs`, `profiles` |
| `club_goals` | L'objectif commun du mois d'un club (km), fixé par un capitaine | `sectes`, `profiles` |
| `interviews` | Les réponses au questionnaire public (personas) : réponses en JSON, contact facultatif, d'où vient le lien | aucune (anonyme) |
| `outing_rsvps` | La réponse de chaque membre à une sortie : `oui` ou `non`, modifiable tant que la sortie n'a pas eu lieu | `outings`, `profiles` |

## Le schéma

```mermaid
erDiagram
  profiles ||--o| secte_members : "est dans (0 ou 1 secte)"
  sectes ||--|{ secte_members : "a des membres"
  sectes ||--o{ secte_join_requests : "reçoit"
  profiles ||--o{ secte_join_requests : "demande"
  profiles ||--o{ runs : "court"
  profiles ||--o{ participations : "s'inscrit"
  challenges ||--o{ participations : "réunit"
  challenges ||--|{ teams : "oppose"
  teams ||--o{ participations : "regroupe"
  sectes ||--o{ challenges : "organise (battle royale)"
  sectes ||--o{ teams : "représentée par (mission)"
  challenges ||--o{ channels : "a ses salons"
  teams ||--o| channels : "a son salon"
  sectes ||--o| channels : "a son salon"
  channels ||--o{ messages : "contient"
  profiles ||--o{ messages : "écrit"
  sectes ||--o{ mission_duels : "défie / est défiée"
  mission_duels ||--|{ mission_duel_players : "aligne"
  sectes ||--o{ mission_entries : "s'inscrit au tirage"
  mission_entries ||--|{ mission_entry_players : "aligne"
  mission_duels |o--o| challenges : "devient"
  mission_entries |o--o| challenges : "devient"
  profiles ||--o{ follows : "suit"
  profiles ||--o{ feedback : "envoie"
  sectes ||--o{ outings : "propose (sorties)"
  outings ||--o{ outing_rsvps : "reçoit les réponses"
  profiles ||--o{ outing_rsvps : "répond"
  channels ||--o{ channel_reads : "lu jusqu'à"
  runs ||--o{ run_cheers : "reçoit des bravos"
```

## Les relations clés

| Relation | Type | Comment |
|---|---|---|
| Joueur ↔ course | N ↔ N | via `participations` : un joueur fait plusieurs courses, une course a plusieurs joueurs |
| Joueur ↔ secte | N ↔ 1 | via `secte_members` (`user_id` unique : une seule secte par joueur) |
| Course → équipes | 1 → N | 2 équipes ou plus ; `participations.team_id` reste vide tant que le tirage n'a pas eu lieu |
| Joueur → runs | 1 → N | Un run n'est **pas** rattaché à une course : il compte pour toutes les courses en cours du joueur, selon sa date |
| Club ↔ sorties ↔ membres | 1 → N, puis N ↔ N | Un club propose plusieurs sorties ; chaque membre répond à chaque sortie via `outing_rsvps` (clé : sortie + membre, une seule réponse) |
| Salon | 1 parmi 3 | Général d'une course (`challenge_id`), d'équipe (`challenge_id` + `team_id`), ou de secte (`secte_id`). Une contrainte en base impose l'une des trois formes |

## Ce qui se calcule (et n'est pas stocké)

Comme vu au J4, on ne stocke pas ce qui se déduit des autres données.

| Valeur | Calculée par | À partir de |
|---|---|---|
| Km d'une équipe, rang des équipes | vue `team_scores` | runs des membres commencés entre le départ et la fin de la course |
| Km d'un coureur dans une course | vue `member_scores` | même règle, par coureur |
| Divinités (qui règne sur un quartier ou une ville) | `zone_legends()`, `zone_full_ranking()` | runs des 30 derniers jours, profils publics |
| Classement des sectes, victoires | `secte_ranking()` | km des membres sur 30 jours, missions divines terminées |
| Km du jour, de la semaine, du mois, du total | `my_dashboard()`, `user_dashboard()` | runs du joueur |
| Temps restant d'une course | dans l'appli | `ends_at` − maintenant |

**Le statut d'une course** (`inscriptions`, `en_cours`, `termine`, `annule`) est la seule exception : il est stocké, parce que son changement **déclenche des actions** (tirage au sort des équipes et ouverture des salons au départ, annulation s'il manque des coureurs). Une minuterie (`pg_cron`, chaque minute) le fait avancer selon les dates.

## Conventions

- Distances en **mètres** (entier), durées en **secondes** (entier), dates en **UTC**. Conversion en km et en heure de Paris seulement à l'affichage.
- Noms de tables et de colonnes en anglais, textes de l'appli en français.
- Les écritures sensibles (s'inscrire, rejoindre une secte, envoyer des runs…) passent par des **fonctions** de la base, qui vérifient les droits et les règles du jeu : voir [`05-securite.md`](05-securite.md).
