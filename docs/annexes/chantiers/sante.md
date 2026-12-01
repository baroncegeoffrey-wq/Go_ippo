# Chantier Santé · Geoffrey

> Tu es le chef de chantier Santé de Kill KM. Lis d'abord `CLAUDE.md` à la racine. Ton dossier : `app/src/health/`. Ta branche : `sante`. L'humain qui valide débute en code : explique ce que tu fais simplement, et dis-lui exactement quoi tester sur son téléphone.

## Mission

Lire les runs dans Health Connect et les envoyer à Supabase via `sync_runs`. C'est la brique dont dépend toute l'app.

## Ce que tu exposes au chantier Front

Un seul fichier d'entrée : `app/src/health/index.ts`

| Fonction | Rôle |
|---|---|
| `isHealthAvailable(): Promise<boolean>` | Health Connect installé et dispo ? |
| `requestHealthAccess(): Promise<boolean>` | Demande les autorisations (exercice, distance) |
| `hasHealthAccess(): Promise<boolean>` | Autorisations déjà données ? |
| `syncRuns(): Promise<{ inserted: number; skipped: number }>` | Lit les runs depuis la dernière synchro et les envoie |
| `addManualRun(distance_m, duration_s, started_at)` | Secours démo uniquement, caché derrière un flag |

## Tâches

### J1
- [ ] **Test terrain** : un run Garmin/Strava apparaît dans Health Connect > Exercice. Noter le résultat dans `journal.md`
- [x] Ajouter `react-native-health-connect` + son plugin Expo, build de dev Android
- [x] `isHealthAvailable`, `requestHealthAccess`, `hasHealthAccess`

### J2
- [x] Lire les `ExerciseSession` de type course à pied depuis la date de la dernière synchro (stockée en local)
- [x] Pour chaque séance : distance totale, durée, appli d'origine, méthode d'enregistrement
- [x] Construire le format du contrat §4 et appeler `sync_runs`
- [ ] Écran de debug caché : liste des séances lues + ce que le back a accepté / refusé

### J3
- [x] Synchro à l'ouverture de l'app + bouton "Synchroniser"
- [x] Gestion des erreurs : Health Connect absent, autorisation refusée, pas de réseau
- [x] Run de démo : bouton admin « Ajouter le run démo » (Réglages > Admin), à la place du flag `DEMO_MANUAL_RUNS`
- [ ] Test réel : un run fait le jour même remonte dans le score de l'équipe

### J4
- [ ] Vidéo de secours de la synchro qui marche, au cas où la démo live plante

## Terminé quand

- Un run fait avec la montre apparaît dans Kill KM sans rien saisir
- Le même run synchronisé deux fois ne compte qu'une fois
- Un vélo ou une marche ne compte pas

## Ne touche pas

`supabase/`, le reste de `app/`, les docs (sauf `journal.md` et ce brief)
