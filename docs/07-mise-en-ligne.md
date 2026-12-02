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

Depuis le 01/12, **deux bases Supabase** :

| Base | Projet | Sert à |
|---|---|---|
| Prod | `iipuoyedjdotnlfulbmk` (« Kill Km », partagée avec `kill-km`) | Le site en ligne (`main`) |
| Préprod | `uscchgrbobwcuqealzkk` (« Go Ippo preprod », eu-west-3) | Les prévisualisations Netlify (pull request `dev` → `main`) |

Netlify choisit la base selon le contexte : variables `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_KEY` réglées à part pour `deploy-preview` (préprod), `production`, `branch-deploy` et `dev` restent sur la prod. Un test en préprod n'écrit donc plus dans la vraie base.

Comment la préprod a été montée (01/12) :

1. Les 28 migrations rejouées dans l'ordre, regroupées en 10 passes. Les numéros de version dans l'historique Supabase de la préprod ne sont pas ceux des noms de fichiers (normal, l'outil date chaque passe). Schéma vérifié identique à la prod : 26 tables, 94 fonctions, 30 règles RLS, 2 tâches planifiées, mêmes empreintes.
2. Les données de démo copiées depuis la prod : 95 comptes (les 4 comptes jury gardent leur mot de passe, les autres ne peuvent pas se connecter), 5 clubs et 81 membres, 9 courses (dont « La course du jury »), 16 équipes, 57 inscriptions, 26 salons, 20 messages, 550 runs (4 538 km, comme en prod), la sortie du samedi et ses réponses, les abonnements, les demandes d'adhésion, les défis, les 2 « Envie de courir ? ».
3. Pas copiés : les retours testeurs et entretiens, les photos, les messages de test.

Règle : **toute nouvelle migration se joue d'abord en préprod**, on teste sur la prévisualisation, puis on la joue en prod au moment du merge.

## État au 01/12

| Élément | État |
|---|---|
| Repo `Go_ippo` | Créé le 30/11, code poussé sur `main` et `dev` : https://github.com/baroncegeoffrey-wq/Go_ippo |
| Prod | Publique depuis le 01/12. Dernier lot fusionné le 01/12 à 22h33 (PR #3). Prévisualisations réservées à l'équipe Netlify |
| Site Netlify `go-ippo` | Créé le 30/11 (réglages dans [`netlify.toml`](../netlify.toml), variables `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_KEY`). Prod : https://go-ippo.netlify.app. Préprod : https://deploy-preview-3--go-ippo.netlify.app (base préprod) |
| Bon à savoir | Netlify ne reconstruit la préprod que si le dossier `app/` a changé : un commit qui ne touche que les docs ne lance pas de build (gratuit, et normal) |
| Migrations | 29 fichiers, jouées sur la préprod puis sur la prod (01/12) |
| Version `kill-km` (sectes) | Intacte sur la branche `piste`, toujours en ligne |

## Ce qui garde l'ancien nom Kill KM (exprès)

Tout ce qu'on voit s'appelle Go Ippo : l'appli, le site, l'APK (`go-ippo-apk` > `go-ippo.apk`), les docs. Restent sous le capot, parce que les changer casserait quelque chose le jour du démo day :

| Élément | Pourquoi on n'y touche pas |
|---|---|
| Paquet Android `com.killkm.app`, schéma `killkm`, slug `kill-km` (`app/app.json`) | C'est l'identité de l'appli pour Android : la changer en fait une nouvelle appli, à réinstaller, avec les autorisations Health Connect à redonner. Invisible pour l'utilisateur. À faire après le démo day si on publie sur le Play Store |
| Projet Supabase « Kill Km », tâche planifiée `kill-km-tick` | Base partagée avec la version `kill-km` |
| Comptes `@killkm.dev` | Ce sont les comptes jury, déjà distribués |
| Repo local `kill-km-club`, commentaires des migrations | Historique : une migration déjà jouée ne se réécrit pas |
