# Chantier Back · Geoffrey (Nico en renfort plus tard)

> Tu es le chef de chantier Back de Kill KM. Lis d'abord `CLAUDE.md` à la racine. Ton dossier : `supabase/`. Ta branche : `back`. L'humain qui valide débute en code : explique simplement et dis-lui quoi tester.

## Mission

Toute la base Supabase : tables, sécurité, logique du jeu, temps réel. Le front et la santé ne parlent qu'à ce que tu exposes dans `docs/05-contrat.md`.

## Tâches

### J1
- [x] Lier le projet Supabase au repo (`supabase/migrations/`, jouées par le connecteur Supabase : 29 fichiers, préprod puis prod)
- [x] Migration : tables de `02-modele-donnees.md` (`profiles` à la place de `users`), contraintes uniques, index
- [x] Trigger : création d'un `profiles` à l'inscription
- [x] RLS : un user lit son profil, les profils des joueurs de ses défis, les salons de son équipe + le salon général
- [x] Remplir `.env.example` (URL + clé anon) et prévenir dans `journal.md`

### J2
- [x] RPC `create_challenge`, `join_challenge`, `leave_challenge`, `get_current_challenge`
- [x] Tirage des équipes : 6 joueurs minimum, équipes de 3 à 5, 1 joueur d'écart max, noms + couleurs tirés d'une liste
- [x] Création des salons (1 général + 1 par équipe) au lancement
- [x] Vues `team_scores`, `member_scores`, `my_stats`
- [x] RPC `sync_runs` avec les règles anti-triche du contrat §4
- [x] Mode démo : `start_challenge_now`, `end_challenge_now` (admin uniquement)

### J3
- [x] Realtime activé sur `runs` et `messages`
- [x] Message auto `type = "run"` dans le salon d'équipe à chaque run accepté
- [x] Bucket `chat-media` + règles d'accès
- [x] Tâches planifiées : lancement lundi 00:00, clôture dimanche 23:59 (Europe/Paris)
- [x] Données de démo : un défi en cours, 2 équipes de 3, des runs (script `supabase/seed.sql`)

### J4
- [x] Correctifs remontés dans `journal.md`
- [x] Tester les RLS avec 2 comptes différents (tests d'intégration + tests SQL, voir `docs/06-tests.md`)

## Terminé quand

- Toutes les fonctions du contrat marchent, testées avec 2 comptes
- Un joueur ne voit jamais le chat de l'équipe adverse
- Un run saisi à la main ou en double est refusé
- Le seed permet une démo complète en 2 minutes

## Ne touche pas

`app/`, les docs (sauf `journal.md` et ce brief)
