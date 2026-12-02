# 02 · Modèle de données et relations : Go Ippo (ex-Kill KM)

> v0.4 (27/11/2026). Ajout des sectes, des rôles et des 3 modes de course (voir `06-roles-et-modes.md`). Base : Supabase (Postgres).

## 1. Les tables

| Table | Rôle |
|---|---|
| `profiles` | Les joueurs (liée à `auth.users` de Supabase). Contient le rôle global (`user` / `admin`) |
| `sectes` | Les clubs permanents |
| `secte_members` | Qui est dans quelle secte, avec quel rôle (`gourou` / `disciple`) |
| `mission_entries` | L'inscription d'une secte à la mission divine du lundi suivant |
| `mission_entry_players` | Les coureurs choisis par le gourou pour cette mission |
| `challenges` | Une course, quel que soit son mode (`ouverte`, `battle_royale`, `mission_divine`) |
| `teams` | Les équipes d'une course. En mission divine, une équipe = une secte |
| `participations` | Un joueur inscrit à une course, et l'équipe où il est placé |
| `runs` | Les sessions de course à pied lues dans Health Connect |
| `channels` | Les salons de chat : 1 général par course + 1 par équipe |
| `messages` | Les messages (texte, photo, vidéo, vocal, run auto) |

## 2. Tableau des relations

| Table A | Relation | Table B | Clé étrangère | Explication |
|---|---|---|---|---|
| `profiles` | 1 → 0..1 | `secte_members` | `secte_members.user_id` (unique) | Un joueur est dans une secte au maximum |
| `sectes` | 1 → N | `secte_members` | `secte_members.secte_id` | Une secte a plusieurs membres, dont exactement un gourou |
| `profiles` ↔ `sectes` | N ↔ 1 | via `secte_members` | | |
| `sectes` | 1 → N | `mission_entries` | `mission_entries.secte_id` | Une secte s'engage chaque semaine (une fois par semaine max) |
| `mission_entries` | 1 → N | `mission_entry_players` | `mission_entry_players.entry_id` | Les 3 à 5 coureurs choisis |
| `profiles` | 1 → N | `mission_entry_players` | `mission_entry_players.user_id` | |
| `sectes` | 1 → N | `challenges` | `challenges.secte_id` | Une secte organise des battles royales (vide pour les autres modes) |
| `profiles` | 1 → N | `challenges` | `challenges.created_by` | Le créateur d'une course |
| `challenges` | 1 → N | `teams` | `teams.challenge_id` | 2 équipes ou plus par course |
| `sectes` | 1 → N | `teams` | `teams.secte_id` | En mission divine, l'équipe représente une secte |
| `profiles` ↔ `challenges` | N ↔ N | via `participations` | `user_id`, `challenge_id` | Un joueur fait plusieurs courses, une course a plusieurs joueurs |
| `teams` | 1 → N | `participations` | `participations.team_id` | Vide tant que le tirage n'est pas fait |
| `profiles` | 1 → N | `runs` | `runs.user_id` | Un run n'est pas lié à une course : il compte pour toutes les courses en cours du joueur |
| `challenges` | 1 → N | `channels` | `channels.challenge_id` | 1 salon général + 1 par équipe |
| `teams` | 1 → 0..1 | `channels` | `channels.team_id` | `team_id` vide = salon général |
| `channels` | 1 → N | `messages` | `messages.channel_id` | |
| `profiles` | 1 → N | `messages` | `messages.user_id` | Vide = message automatique |

## 3. Schéma

```mermaid
erDiagram
    PROFILES ||--o| SECTE_MEMBERS : "appartient"
    SECTES ||--|{ SECTE_MEMBERS : "regroupe"
    SECTES ||--o{ MISSION_ENTRIES : "s'engage"
    MISSION_ENTRIES ||--|{ MISSION_ENTRY_PLAYERS : "aligne"
    PROFILES ||--o{ MISSION_ENTRY_PLAYERS : "court pour"
    SECTES ||--o{ CHALLENGES : "organise (battle royale)"
    PROFILES ||--o{ CHALLENGES : "crée"
    CHALLENGES ||--|{ TEAMS : "a"
    SECTES ||--o{ TEAMS : "représentée par (mission)"
    PROFILES ||--o{ PARTICIPATIONS : "s'inscrit"
    CHALLENGES ||--o{ PARTICIPATIONS : "contient"
    TEAMS ||--o{ PARTICIPATIONS : "regroupe"
    PROFILES ||--o{ RUNS : "enregistre"
    CHALLENGES ||--|{ CHANNELS : "a"
    TEAMS |o--o| CHANNELS : "a son salon"
    CHANNELS ||--o{ MESSAGES : "contient"
    PROFILES ||--o{ MESSAGES : "écrit"

    PROFILES {
        uuid id PK "= auth.users.id"
        text pseudo
        text avatar_url
        text role "user | admin"
        text health_source
    }
    SECTES {
        uuid id PK
        text name UK
        text description
        text logo_url
        text color
        text invite_code UK
        uuid created_by FK
    }
    SECTE_MEMBERS {
        uuid secte_id FK
        uuid user_id FK "unique : 1 secte max"
        text role "gourou | disciple"
        timestamp joined_at
    }
    MISSION_ENTRIES {
        uuid id PK
        uuid secte_id FK
        date week_start "lundi visé"
        text status "en_attente | appariee | sans_adversaire"
    }
    MISSION_ENTRY_PLAYERS {
        uuid entry_id FK
        uuid user_id FK
    }
    CHALLENGES {
        uuid id PK
        text name
        text mode "ouverte | battle_royale | mission_divine"
        uuid secte_id FK "battle royale uniquement"
        int team_size "3 à 5"
        int nb_teams "2 ou plus"
        int duration_days "3 à 7"
        timestamp starts_at
        timestamp ends_at
        text status "inscriptions | en_cours | termine | annule"
        uuid created_by FK
    }
    TEAMS {
        uuid id PK
        uuid challenge_id FK
        uuid secte_id FK "mission divine"
        text name
        text color
    }
    PARTICIPATIONS {
        uuid id PK
        uuid user_id FK
        uuid challenge_id FK
        uuid team_id FK
    }
    RUNS {
        uuid id PK
        uuid user_id FK
        text source
        text external_id
        text data_origin
        text recording_method
        timestamp started_at
        timestamp ended_at
        int duration_s
        int distance_m
    }
    CHANNELS {
        uuid id PK
        uuid challenge_id FK
        uuid team_id FK
        text type "general | team"
    }
    MESSAGES {
        uuid id PK
        uuid channel_id FK
        uuid user_id FK
        text type "texte | photo | video | vocal | run"
        text content
        text media_url
    }
```

## 4. Règles métier et où elles vivent

| Règle | Où |
|---|---|
| Un joueur dans une seule secte | Contrainte unique sur `secte_members.user_id` |
| Une secte a exactement un gourou | Index unique partiel sur (`secte_id`) où `role = 'gourou'` + fonctions qui gèrent la transmission |
| Un joueur une seule fois par course | Unique (`user_id`, `challenge_id`) |
| Une secte engagée une fois par semaine | Unique (`secte_id`, `week_start`) |
| Places limitées | `team_size × nb_teams`, vérifié dans `join_challenge` |
| Battle royale réservée aux membres | Vérifié dans `join_challenge` |
| Départ à la date choisie, 6 joueurs min, équipes rééquilibrées | Fonction `launch_challenge`, lancée chaque minute par pg_cron |
| Missions divines formées le lundi 00:00 (Paris) | Fonction `form_missions`, même tâche planifiée |
| Pas de run saisi à la main, pas de doublon | `sync_runs` |
| Seuls les membres d'une équipe lisent son chat | RLS |
| Seul l'admin peut changer un rôle global | Droits de colonne sur `profiles` |

## Ajout v0.5 : social et secteurs

| Table / colonne | Rôle |
|---|---|
| `profiles.visibility` | `public` (par défaut) ou `secret` |
| `follows` (follower_id, followed_id, status) | Abonnements. `status` : `en_attente` (profil secret) ou `accepte` |
| `runs.city`, `runs.district`, `runs.start_lat`, `runs.start_lng` | Lieu du point de départ du run |
| vue `zone_ranking` | Km par coureur, ville et quartier sur 30 jours, profils publics seulement |
