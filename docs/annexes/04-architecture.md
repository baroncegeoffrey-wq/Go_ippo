# 04 · Architecture : Go Ippo (ex-Kill KM)

> Statut : v0.1 (26/11/2026). À relire avec Nico.

## 1. Comment un run va de la montre à Supabase

```mermaid
flowchart LR
    W[Montre Garmin] --> GC[Appli Garmin Connect / Strava]
    GC --> HC[Health Connect<br/>sur le téléphone]
    HC -->|lecture avec autorisation| APP[App Go Ippo]
    APP -->|envoi des runs| SB[(Supabase<br/>table runs)]
    SB --> V[Vue team_scores]
    V -->|temps réel| APP2[Écrans de tous les joueurs]
```

| Étape | Ce qui se passe | Outil |
|---|---|---|
| 1 | La montre envoie le run à Garmin Connect (ou Strava) | Automatique |
| 2 | Garmin Connect / Strava écrit la séance dans Health Connect | Automatique, une fois la synchro activée |
| 3 | Go Ippo lit les séances de type **course à pied** depuis la dernière synchro | `react-native-health-connect` |
| 4 | Go Ippo envoie chaque run à Supabase (distance, durée, date, appli d'origine, id unique) | `supabase-js`, upsert sur `external_id` |
| 5 | Supabase recalcule les scores d'équipe | Vue SQL `team_scores` |
| 6 | Tous les téléphones reçoivent le nouveau score sans recharger | Supabase Realtime |

### Quand l'app va lire Health Connect

| Moment | Comment |
|---|---|
| À l'ouverture de l'app | Synchro automatique |
| Bouton "Synchroniser maintenant" | Synchro manuelle |
| En arrière-plan (plus tard) | Tâche de fond toutes les ~15 min (minimum imposé par Android) |

### Anti-triche

| Règle | Comment |
|---|---|
| Que de la course à pied | Filtre sur le type `RUNNING` |
| Pas de runs saisis à la main | Health Connect indique si la séance est enregistrée automatiquement ou manuellement |
| Pas de doublons (Garmin + Strava pour le même run) | Si deux runs se chevauchent dans le temps, on garde le plus long |
| Que pendant le défi | Seuls les runs commencés entre `starts_at` et `ends_at` comptent |

> Limite assumée : les données viennent du téléphone du joueur. Un tricheur motivé pourrait les trafiquer. Pour une app entre potes, c'est acceptable.

## 2. Stack

| Brique | Choix |
|---|---|
| App | Expo (React Native) + build de dev (Expo Go ne lit pas Health Connect) |
| Santé | Android : `react-native-health-connect`. iOS plus tard : une lib HealthKit |
| Back | Supabase : Postgres, Auth, Realtime (chats + scores), Storage (photos, vocaux) |
| Tâches planifiées | Lancement du défi le lundi 00:00, clôture le dimanche 23:59 (pg_cron ou Edge Function planifiée) |
| Code | GitHub, une branche par chantier |

## 3. Plan 4 jours (rendu Alegria)

**Réalité : 4 jours, c'est très serré pour une app mobile native avec synchro santé.** On coupe tout ce qui n'est pas indispensable.

| Dans le rendu | Coupé pour plus tard |
|---|---|
| Android uniquement | iOS |
| Synchro à l'ouverture + bouton | Synchro en arrière-plan |
| Chat d'équipe texte + photo | Vidéo, vocaux |
| Chat général texte | Médias dans le chat général |
| Mode démo (lancer / terminer le défi) | Révélation animée des équipes, historique |
| Saisie manuelle cachée (secours si Health Connect plante en démo) | Notifications |

| Jour | Nico (back) | Dev front | Toi |
|---|---|---|---|
| J1 | Projet Supabase, tables, règles d'accès | Init Expo, navigation, DA de base | Repo GitHub, `CLAUDE.md`, briefs des chantiers, test Health Connect |
| J2 | Vue `team_scores`, tirage des équipes, mode démo | Connexion, Accueil, salle d'attente, créer / rejoindre | Lecture Health Connect + envoi des runs (avec Claude) |
| J3 | Realtime scores + chats, Storage photos | Équipe, chats, Compte, Fin de défi | Tests sur ton téléphone avec de vrais runs |
| J4 | Correctifs | Correctifs, finitions DA | Démo enregistrée, docs à jour, rendu |

> **Mise à jour 26/11 : Geoffrey est seul pour l'instant.** Les chantiers tournent l'un après l'autre (Back, Santé, Front) avec Claude, et Geoffrey valide. Si le retard s'accumule, on coupe dans l'ordre : photo dans le chat, chat général, mode Créer un défi (on garde un défi unique créé en base).

> Si J2 se passe mal sur Health Connect : on bascule la démo sur la saisie manuelle et on montre Health Connect en vidéo.
