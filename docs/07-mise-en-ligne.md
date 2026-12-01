# 7. Mise en ligne · Go Ippo

> Étape 9 de la démarche : migrations, préprod, prod. Expliqué simplement.

## Les migrations : l'historique de la base

Une **migration**, c'est un fichier SQL qui décrit **un changement** de la base : créer une table, ajouter une colonne, écrire une fonction. Rangés dans l'ordre, ces fichiers racontent toute l'histoire de la base, du premier jour à aujourd'hui.

Pourquoi c'est important : avec le dossier [`supabase/migrations/`](../supabase/migrations), n'importe qui peut **recréer la base à l'identique** sur un autre projet (une base de test, la base d'un collègue). Sans ce dossier, la base n'existe que dans Supabase et personne ne sait comment elle a été construite.

| Règle | Pourquoi |
|---|---|
| Un fichier par changement, jamais modifié une fois appliqué | Si on corrige, on ajoute un nouveau fichier (ex : `member_total_strict` corrige `scores_spectateurs`) |
| Le nom commence par la date et l'heure (`20261130192542_sorties_run_club.sql`) | Les fichiers se lisent dans l'ordre. Ici, chaque nom est **exactement** la version enregistrée dans Supabase (vérifié le 01/12 à 20h30 : 28 fichiers = 28 versions en base) |
| Ajouts seulement | La base est partagée avec la version `kill-km` (`piste`) : on ajoute des tables et des fonctions, on n'en supprime ni n'en renomme aucune |

Comment ajouter un changement : on écrit le SQL, on l'applique dans Supabase (outil `apply_migration` ou SQL Editor), et on range le même fichier dans `supabase/migrations/` avec la version donnée par Supabase. Puis un test dans [`supabase/tests/`](../supabase/tests) prouve que ça marche.

## Préprod et prod : deux adresses pour le même site

| | C'est quoi | Branche | Adresse |
|---|---|---|---|
| **Préprod** (préproduction) | La version qu'on teste avant de la montrer à tout le monde | `dev` (pull request `dev` → `main`) | L'adresse de prévisualisation que Netlify colle dans la pull request (`deploy-preview-N--<site>.netlify.app`) |
| **Prod** (production) | La version officielle, celle que les vrais utilisateurs ouvrent | `main` | L'adresse principale du site Netlify |

Le chemin d'une modification :

1. On travaille et on pousse sur `dev` autant qu'on veut. **Gratuit.**
2. La pull request `dev` → `main` fabrique la préprod. On la teste : passage navigateur, tests automatiques (onglet Actions).
3. Si tout est bon, on **merge** dans `main` : la prod est mise à jour. **Coûte 15 crédits Netlify sur 300 par mois** : on le fait une fois par lot, jamais pour un petit correctif.

Une seule base Supabase sert la préprod et la prod (projet gratuit). C'est une limite connue : un test en préprod écrit dans la vraie base. Les tests SQL s'en protègent en annulant tout à la fin (ils finissent par une erreur volontaire qui défait leurs changements).

## État au 30/11

| Élément | État |
|---|---|
| Repo `Go_ippo` | Créé le 30/11, code poussé sur `main` et `dev` : https://github.com/baroncegeoffrey-wq/Go_ippo |
| Prod | Publique depuis le 01/12. Premier lot fusionné le 01/12 à 1h43 (PR #1). Prévisualisations réservées à l'équipe Netlify |
| Site Netlify `go-ippo` | Créé le 30/11 (réglages dans [`netlify.toml`](../netlify.toml), variables `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_KEY`). Prod : https://go-ippo.netlify.app. Préprod : https://deploy-preview-2--go-ippo.netlify.app |
| Bon à savoir | Netlify ne reconstruit la préprod que si le dossier `app/` a changé : un commit qui ne touche que les docs ne lance pas de build (gratuit, et normal) |
| Migrations | 28 fichiers alignés sur la base (01/12) |
| Version `kill-km` (sectes) | Intacte sur la branche `piste`, toujours en ligne |
