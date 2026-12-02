# 2. Modèle de données · Go Ippo

> **Schémas visuels (Whimsical, espace Alegria > Shared)** : [Go Ippo · Modèle de données](https://whimsical.com/KTyf7q9845uD6pfa95bJM2), 2 pages : le cœur du modèle (10 tables, pour présenter ; aussi en image : [`captures/modele-simplifie.png`](captures/modele-simplifie.png)) et le modèle complet (26 tables groupées par thème), générés depuis la base le 02/12.

> Étape 2 de la démarche. État réel de la base au 01/12/2026 à 16h (26 tables, 28 migrations dans [`supabase/migrations/`](../supabase/migrations)). Les noms de tables viennent de la 1re version (`sectes` = clubs, `gourou` = capitaine, `disciple` = membre) : on ne les renomme pas, la base est partagée avec la version `kill-km`. Base : Supabase (Postgres). La version de départ, faite à la main et validée avant de coder, est dans [`annexes/02-modele-donnees.md`](annexes/02-modele-donnees.md).

## Les tables

| Table | Ce qu'elle contient | Clés vers |
|---|---|---|
| `profiles` | Les joueurs (une ligne par compte `auth.users`) : pseudo, photo, **rôle global** (`user` / `admin`), profil public ou secret, **ville de rattachement** (`home_city`, `home_district`, choisie à la main, jamais par GPS), **mode En déplacement** (`away_city` jusqu'à `away_until`, 14 jours max) | `auth.users` |
| `sectes` | Les clubs : nom, devise, couleur, **ville représentée** (`city`, choisie par le capitaine) | `profiles` (créateur) |
| `secte_members` | Qui est dans quel club, avec quel **rôle sur le club** (`gourou` = capitaine / `disciple` = membre). Un club par joueur | `sectes`, `profiles` |
| `secte_join_requests` | Les demandes d'entrée dans un club, avec un petit mot, et la réponse du capitaine. Refusées toutes seules après 7 jours sans réponse | `sectes`, `profiles` |
| `challenges` | Une course, quel que soit son mode (`ouverte` = course ouverte, `mission_divine` = défi entre clubs, `battle_royale` = ancienne course interne) : dates, taille et nombre d'équipes, statut, **ville** | `sectes`, `profiles` (créateur) |
| `teams` | Les équipes d'une course (nom inventé et couleur ; en mission divine, une équipe = une secte) | `challenges`, `sectes` |
| `participations` | Un joueur inscrit à une course, et l'équipe où le tirage équilibré l'a placé | `profiles`, `challenges`, `teams` |
| `runs` | Les séances de course à pied lues dans Health Connect : début, fin, durée, distance, ville et quartier (le point de départ et la durée ne sortent pas de la base) | `profiles` |
| `channels` | Les salons de chat : 1 général et 1 par équipe pour chaque course, 1 par club | `challenges`, `teams`, `sectes` |
| `messages` | Les messages : texte, photo, ou message automatique « X a couru 8 km ». Filtrés à l'écriture : gros mots masqués ou refusés, pas de numéro ni d'email | `channels`, `profiles` |
| `mission_duels` | Un défi lancé par un club à un autre pour le lundi suivant | `sectes` (×2), `challenges` |
| `mission_duel_players` | Les coureurs choisis de chaque côté pour ce défi | `mission_duels`, `sectes`, `profiles` |
| `mission_entries` | L'inscription d'un club au tirage du lundi (adversaire au hasard) | `sectes`, `challenges` |
| `mission_entry_players` | Les coureurs choisis pour ce tirage | `mission_entries`, `profiles` |
| `follows` | Les abonnements entre coureurs (`en_attente` si le profil est secret, sinon `accepte`) | `profiles` (×2) |
| `feedback` | Les avis envoyés par les testeurs depuis l'appli | `profiles` |
| `outings` | **Les sorties en vrai d'un club** : titre, date et heure, point de rendez-vous, ville, distance, allure (`tranquille` / `modere` / `soutenu`), public (`tous` / `debutants` / `femmes`), ouverte aux familles, **ouverte aux coureurs de passage** (`open_to_guests`), statut (`prevue` / `annulee`) | `sectes`, `profiles` (créateur) |
| `channel_reads` | Jusqu'où chaque joueur a lu chaque chat (pour « Mes messages » et les non-lus) | `profiles`, `channels` |
| `run_cheers` | Les « Bravo » donnés sur le run d'un membre de son club (un par personne et par run) | `runs`, `profiles` |
| `club_goals` | L'objectif commun du mois d'un club (km), fixé par un capitaine | `sectes`, `profiles` |
| `message_reports` | Les messages signalés par les joueurs (raison facultative), traités par l'admin | `messages`, `profiles` |
| `chat_words` | La liste des mots filtrés dans le chat : `masque` (remplacé par des étoiles) ou `bloque` (message refusé). Gérée par l'admin | aucune |
| `interviews` | Les réponses au questionnaire public (personas) : réponses en JSON, contact facultatif, d'où vient le lien | aucune (anonyme) |
| `outing_rsvps` | La réponse de chaque membre (ou coureur de passage, si la sortie est ouverte) à une sortie : `oui` ou `non`, modifiable tant que la sortie n'a pas eu lieu | `outings`, `profiles` |
| `run_invites` | « Envie de courir ? » : un coureur dit où (lieu public) et quand il court, dans les 48 h ; visible par les coureurs de sa ville | `profiles` |
| `run_invite_joins` | Qui vient à une envie de courir (un pouce = je viens) ; l'auteur y est d'office | `run_invites`, `profiles` |

## Le schéma

```mermaid
erDiagram
  profiles ||--o| secte_members : "est dans (0 ou 1 club)"
  sectes ||--|{ secte_members : "a des membres"
  sectes ||--o{ secte_join_requests : "reçoit"
  profiles ||--o{ secte_join_requests : "demande"
  profiles ||--o{ runs : "court"
  runs ||--o{ run_cheers : "reçoit des bravos"
  profiles ||--o{ run_cheers : "dit bravo"
  profiles ||--o{ participations : "s'inscrit"
  challenges ||--o{ participations : "réunit"
  challenges ||--|{ teams : "oppose"
  teams ||--o{ participations : "regroupe"
  sectes ||--o{ teams : "représenté par (défi)"
  challenges ||--o{ channels : "a ses salons"
  teams ||--o| channels : "a son salon"
  sectes ||--o| channels : "a son salon"
  channels ||--o{ messages : "contient"
  profiles ||--o{ messages : "écrit"
  messages ||--o{ message_reports : "signalé"
  profiles ||--o{ message_reports : "signale"
  channels ||--o{ channel_reads : "lu jusqu'à"
  profiles ||--o{ channel_reads : "lit"
  sectes ||--o{ mission_duels : "défie / est défié"
  mission_duels ||--|{ mission_duel_players : "aligne"
  sectes ||--o{ mission_entries : "s'inscrit au tirage"
  mission_entries ||--|{ mission_entry_players : "aligne"
  mission_duels |o--o| challenges : "devient"
  mission_entries |o--o| challenges : "devient"
  sectes ||--o{ outings : "propose"
  outings ||--o{ outing_rsvps : "reçoit les réponses"
  profiles ||--o{ outing_rsvps : "répond"
  profiles ||--o{ run_invites : "poste"
  run_invites ||--o{ run_invite_joins : "reçoit les pouces"
  profiles ||--o{ run_invite_joins : "vient"
  sectes ||--o{ club_goals : "objectif du mois"
  profiles ||--o{ follows : "suit"
  profiles ||--o{ feedback : "envoie"
  challenges {
    uuid id PK
    text name
    text mode "ouverte | mission_divine | battle_royale"
    uuid secte_id FK
    int team_size
    int nb_teams
    int duration_days
    timestamptz starts_at
    timestamptz ends_at
    text status "inscriptions | en_cours | termine | annule"
    uuid created_by FK
    timestamptz created_at
    text city
  }
  channel_reads {
    uuid user_id PK, FK
    uuid channel_id PK, FK
    timestamptz last_read_at
  }
  channels {
    uuid id PK
    uuid challenge_id FK
    uuid team_id FK
    text type "general | team | secte"
    uuid secte_id FK
  }
  chat_words {
    text word PK
    text level "masque | bloque"
  }
  club_goals {
    uuid secte_id PK, FK
    date month PK
    int target_m "mètres"
    uuid set_by FK
  }
  feedback {
    uuid id PK
    uuid user_id FK
    text screen
    text platform
    text mood
    text message
    timestamptz created_at
  }
  follows {
    uuid follower_id PK, FK
    uuid followed_id PK, FK
    text status "en_attente | accepte"
    timestamptz created_at
  }
  interviews {
    uuid id PK
    jsonb answers
    text contact
    text source
    timestamptz created_at
  }
  message_reports {
    uuid id PK
    uuid message_id FK
    uuid reporter_id FK
    text reason
    text status
    timestamptz created_at
  }
  messages {
    uuid id PK
    uuid channel_id FK
    uuid user_id FK
    text type "texte | photo | run"
    text content
    text media_url
    timestamptz created_at
  }
  mission_duel_players {
    uuid duel_id PK, FK
    uuid secte_id FK
    uuid user_id PK, FK
  }
  mission_duels {
    uuid id PK
    date week_start
    uuid challenger_secte_id FK
    uuid defender_secte_id FK
    int team_size
    text status
    uuid challenge_id FK
    timestamptz created_at
  }
  mission_entries {
    uuid id PK
    uuid secte_id FK
    date week_start
    text status
    uuid challenge_id FK
    timestamptz created_at
  }
  mission_entry_players {
    uuid entry_id PK, FK
    uuid user_id PK, FK
  }
  run_invites {
    uuid id PK
    uuid user_id FK
    text city
    text meeting_place
    timestamptz starts_at
    int distance_m
    text pace "tranquille | modere | soutenu"
    text note
    boolean canceled
    timestamptz created_at
  }
  run_invite_joins {
    uuid invite_id PK, FK
    uuid user_id PK, FK
    timestamptz created_at
  }
  outing_rsvps {
    uuid outing_id PK, FK
    uuid user_id PK, FK
    text answer "oui | non"
    timestamptz answered_at
  }
  outings {
    uuid id PK
    uuid secte_id FK
    uuid created_by FK
    text title
    timestamptz starts_at
    text meeting_place
    text city
    int distance_m
    text pace "tranquille | modere | soutenu"
    bool family
    text notes
    text status "prevue | annulee"
    timestamptz created_at
    text audience "tous | debutants | femmes"
    bool open_to_guests
  }
  participations {
    uuid id PK
    uuid user_id FK
    uuid challenge_id FK
    uuid team_id FK
    timestamptz joined_at
  }
  profiles {
    uuid id PK, FK
    text pseudo
    text avatar_url
    text role "user | admin"
    text health_source
    timestamptz created_at
    text visibility "public | secret"
    text home_city "ville de rattachement"
    text home_district
    text away_city "en déplacement"
    timestamptz away_until
  }
  run_cheers {
    uuid run_id PK, FK
    uuid user_id PK, FK
    timestamptz created_at
  }
  runs {
    uuid id PK
    uuid user_id FK
    text source
    text external_id
    text data_origin
    text recording_method
    timestamptz started_at
    timestamptz ended_at
    int duration_s "secondes, jamais montrée aux autres"
    int distance_m "mètres"
    timestamptz created_at
    text proof_url
    text city
    text district
    float start_lat "reste dans la base"
    float start_lng "reste dans la base"
  }
  secte_join_requests {
    uuid id PK
    uuid secte_id FK
    uuid user_id FK
    text message
    text status "en_attente | acceptee | refusee"
    timestamptz created_at
    timestamptz answered_at
  }
  secte_members {
    uuid secte_id PK, FK
    uuid user_id PK, FK
    text role "gourou = capitaine | disciple = membre"
    timestamptz joined_at
  }
  sectes {
    uuid id PK
    text name
    text description "devise"
    text logo_url
    text color
    uuid created_by FK
    timestamptz created_at
    text city "ville représentée"
  }
  teams {
    uuid id PK
    uuid challenge_id FK
    uuid secte_id FK
    text name
    text color
  }
```

Le schéma donne **toutes les colonnes de toutes les tables**, relevées dans la base le 01/12 (PK = clé primaire, FK = clé vers une autre table). Tables à part, sans lien vers les autres : `interviews` (réponses anonymes au questionnaire) et `chat_words` (liste des mots filtrés).

## Les relations clés

| Relation | Type | Comment |
|---|---|---|
| Joueur ↔ course | N ↔ N | via `participations` : un joueur fait plusieurs courses, une course a plusieurs joueurs |
| Joueur ↔ secte | N ↔ 1 | via `secte_members` (`user_id` unique : une seule secte par joueur) |
| Course → équipes | 1 → N | 2 équipes ou plus ; `participations.team_id` reste vide tant que le tirage n'a pas eu lieu |
| Joueur → runs | 1 → N | Un run n'est **pas** rattaché à une course : il compte pour toutes les courses en cours du joueur, selon sa date |
| Club ↔ sorties ↔ membres | 1 → N, puis N ↔ N | Un club propose plusieurs sorties ; chaque membre répond à chaque sortie via `outing_rsvps` (clé : sortie + membre, une seule réponse). Une sortie ouverte accepte aussi les coureurs de passage |
| Coureur ↔ envies de courir | 1 → N, puis N ↔ N | Un coureur poste ses envies (3 à venir maximum) ; les coureurs de la même ville viennent d'un pouce via `run_invite_joins` (clé : envie + coureur) |
| Joueur ↔ runs ↔ bravos | N ↔ N | `run_cheers` : un bravo par personne et par run, seulement entre membres d'un même club |
| Club → objectif | 1 → N | Un objectif par mois (`club_goals`, clé : club + mois) |
| Salon | 1 parmi 3 | Général d'une course (`challenge_id`), d'équipe (`challenge_id` + `team_id`), ou de secte (`secte_id`). Une contrainte en base impose l'une des trois formes |

## Ce qui se calcule (et n'est pas stocké)

Comme vu au J4, on ne stocke pas ce qui se déduit des autres données.

| Valeur | Calculée par | À partir de |
|---|---|---|
| Km d'une équipe, rang des équipes | vue `team_scores` | runs des membres commencés entre le départ et la fin de la course |
| Km d'un coureur dans une course | vue `member_scores` | même règle, par coureur |
| Légendes (qui règne sur un quartier ou une ville) | `zone_legends()`, `zone_full_ranking()` | runs des 30 derniers jours, profils publics |
| Classement des clubs, victoires | `secte_ranking()` | km des membres sur 30 jours, défis entre clubs terminés |
| Total du club depuis sa création | `club_totals()` | runs des membres actuels depuis la création du club |
| Stats des membres (km 30 jours, dernier run) | `club_member_stats()` | runs des membres, jamais l'allure ni le lieu |
| Objectif du mois : fait / reste | `my_club_goal()` | runs des membres depuis le 1er du mois |
| Série de semaines | `my_streak()` | semaines (heure de Paris) avec au moins un run |
| Effort de la semaine | `challenge_efforts()` | km de la course comparés aux 28 jours d'avant |
| Non-lus de « Mes messages » | `my_inbox()` | messages après `channel_reads.last_read_at` |
| « Couru ensemble » après une sortie | `my_club_outings()` | runs des inscrits entre 30 min avant et 2 h après l'heure de la sortie |
| Km du jour, de la semaine, du mois, du total | `my_dashboard()`, `user_dashboard()` | runs du joueur |
| Temps restant d'une course | dans l'appli | `ends_at` − maintenant |

**Le statut d'une course** (`inscriptions`, `en_cours`, `termine`, `annule`) est la seule exception : il est stocké, parce que son changement **déclenche des actions** (tirage équilibré des équipes et ouverture des salons au départ, annulation s'il manque des coureurs). Une minuterie (`pg_cron`, chaque minute) le fait avancer selon les dates.

## Conventions

- Distances en **mètres** (entier), durées en **secondes** (entier), dates en **UTC**. Conversion en km et en heure de Paris seulement à l'affichage.
- Noms de tables et de colonnes en anglais, textes de l'appli en français.
- Les écritures sensibles (s'inscrire, rejoindre un club, envoyer des runs, proposer une sortie…) passent par des **fonctions** de la base, qui vérifient les droits et les règles du jeu : voir [`05-securite.md`](05-securite.md).
