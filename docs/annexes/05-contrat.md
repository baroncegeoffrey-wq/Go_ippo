# 05 · Contrat back / front : Go Ippo (ex-Kill KM)

> Source de vérité entre les chantiers. Modifiable uniquement par le chef de projet. v0.2 (27/11/2026), aligné sur la base Supabase **Kill Km** (déployée).

## 1. Tables (lecture directe autorisée, filtrée par la RLS)

`profiles`, `sectes` (sans `invite_code`), `secte_members`, `challenges`, `teams`, `participations`, `runs`, `channels`, `messages`, `mission_entries`, `mission_entry_players`.

Écriture directe autorisée uniquement pour :
- `profiles` : `pseudo`, `avatar_url`, `health_source` (son propre profil)
- `sectes` : `name`, `description`, `logo_url`, `color` (gourou ou admin)
- `messages` : insertion de ses messages (`type` ≠ `run`) dans un salon où on a accès

Tout le reste passe par les fonctions §3.

## 2. Vues

| Vue | Colonnes |
|---|---|
| `team_scores` | `challenge_id`, `team_id`, `team_name`, `team_color`, `secte_id`, `total_m`, `rank` |
| `member_scores` | `challenge_id`, `team_id`, `user_id`, `pseudo`, `avatar_url`, `total_m`, `runs_count` |
| `my_stats` | `total_m`, `challenges_count`, `wins_count` |

## 3. Fonctions (`supabase.rpc(nom, params)`)

### Sectes
| Fonction | Paramètres | Retour | Qui |
|---|---|---|---|
| `create_secte` | `p_name`, `p_description?`, `p_color?` | id de la secte | Joueur sans secte (devient gourou) |
| `my_secte` | | `{ secte, my_role, invite_code (gourou seulement), members[] }` ou null | Tous |
| `join_secte` | `p_invite_code` | id de la secte | Joueur sans secte |
| `search_profiles` | `p_query` (début du pseudo) | `user_id, pseudo, avatar_url, has_secte` | Gourou (pour ajouter) |
| `add_secte_member` | `p_user_id` | | Gourou |
| `remove_secte_member` | `p_user_id` | | Gourou, admin |
| `leave_secte` | | | Disciple |
| `transfer_gourou` | `p_user_id` | | Gourou |
| `dissolve_secte` | `p_secte_id` | | Gourou, admin |

### Courses
| Fonction | Paramètres | Retour | Qui |
|---|---|---|---|
| `create_challenge` | `p_mode` (`ouverte` / `battle_royale`), `p_name`, `p_team_size` (3-5), `p_duration_days` (3-7), `p_starts_at`, `p_nb_teams?` (battle royale) | id | Ouverte : tous. Battle royale : gourou |
| `search_open_challenges` | `p_team_size?`, `p_duration_days?` | `id, name, team_size, duration_days, starts_at, players, places_left` | Tous |
| `join_challenge` | `p_challenge_id` | | Tous (battle royale : membres de la secte) |
| `leave_challenge` | `p_challenge_id` | | Avant le départ |
| `get_my_challenges` | | liste `{ challenge, team, players, places }` | Tous |

### Mission divine
| Fonction | Paramètres | Qui |
|---|---|---|
| `register_mission` | `p_player_ids` (3 à 5 membres) | Gourou. Engage la secte pour le lundi suivant |
| `unregister_mission` | | Gourou |

### Runs
| Fonction | Paramètres | Retour |
|---|---|---|
| `sync_runs` | `p_runs` (tableau, format §4) | `{ inserted, skipped }` |

### Mode démo (admin uniquement)
`start_challenge_now(p_challenge_id)`, `end_challenge_now(p_challenge_id)`, `form_missions_now()`

### Automatique (pg_cron, chaque minute)
Départ des courses à `starts_at` (tirage des équipes, 6 joueurs min sinon `annule`), clôture à `ends_at`, formation des missions divines le lundi 00:00 (Paris).

## 4. Format d'un run (chantier Santé → `sync_runs`)

```json
{
  "external_id": "id de la séance Health Connect",
  "source": "health_connect",
  "data_origin": "com.garmin.android.apps.connectmobile",
  "recording_method": "auto",
  "started_at": "2026-11-30T07:12:00Z",
  "ended_at": "2026-11-30T07:58:30Z",
  "duration_s": 2790,
  "distance_m": 8240
}
```
Refusés : `recording_method = "manual"`, doublons, chevauchement avec un run plus long. `source = "manual_demo"` : admin uniquement (secours démo).

## 5. Temps réel

| Écoute | Pour |
|---|---|
| `runs` (insert) | Recharger `team_scores` / `member_scores` |
| `messages` (insert, filtre `channel_id`) | Chats. `type = "run"` = message auto, style à part |

## 6. Médias

Bucket privé `chat-media`, chemin `{channel_id}/{uuid}.{ext}`, lecture et upload réservés aux membres du salon.

## Ajout v0.3 : social et secteurs

| Fonction | Entrée | Sortie | Règle |
|---|---|---|---|
| `get_profile(p_user)` | id | profil, secte, abonnés, titres, `dashboard` et `runs` seulement si `can_see` | Perfs visibles si public, si c'est moi, ou si je suis abonné accepté |
| `follow_user(p_user)` | id | `accepte` ou `en_attente` | Direct si public, demande si secret |
| `unfollow_user(p_user)` | id | - | Annule une demande ou un abonnement |
| `answer_follow(p_follower, p_accept)` | id, bool | - | Seul le coureur suivi répond |
| `set_visibility(p_visibility)` | `public` / `secret` | - | Passer en public accepte les demandes en attente |
| `my_follows()` | - | visibility, requests, followers, following | |
| `zone_legends(p_city?)` | ville facultative | cities (divinités des villes), districts (top 5 par quartier), mine | 30 jours glissants, profils publics |
| `sync_runs` | + `city`, `district`, `start_lat`, `start_lng` facultatifs | inchangé | Le lieu vient du GPX (Nominatim) ou est tapé pour une capture |
