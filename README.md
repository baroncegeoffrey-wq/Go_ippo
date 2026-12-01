# Go Ippo · run club

**Tu veux te mettre à courir, mais pas tout seul ? Rejoins un run club près de chez toi : chacun court de son côté, les km s'additionnent pour le club, on fait connaissance dans le chat, et un jour on se retrouve pour courir ensemble en vrai.**

Projet final du AI Builder Program (Alegria) de Geoffrey, démo day du mercredi 2 décembre 2026.

## Le rendu en un coup d'œil

| | Lien |
|---|---|
| **Préprod** (branche `dev`, base Supabase de préprod) | https://deploy-preview-3--go-ippo.netlify.app (pull request n°3 `dev` → `main`). Réservée à l'équipe Netlify |
| **Prod** (branche `main`, base de prod) | https://go-ippo.netlify.app (public) |
| Appli Android (APK) | Onglet Actions > « APK Android » > dernier run sur `dev` > Artifacts ([mode d'emploi](docs/annexes/test-android.md)). Branchée sur la base de prod |
| Repo | https://github.com/baroncegeoffrey-wq/Go_ippo |
| **Questionnaire** (sans compte, à partager) | https://go-ippo.netlify.app/questionnaire (ajouter `?src=promo`, `?src=insta`… pour savoir d'où viennent les réponses). Résultats : Réglages > « Réponses au questionnaire » (admin) |
| Première version (sectes) | Repo `kill-km`, branche `piste` : https://deploy-preview-2--kill-km.netlify.app |

### Comptes de test (un par type d'utilisateur)

| Type | Email | À regarder |
|---|---|---|
| Admin (rôle global) | `jury.admin@killkm.dev` | Réglages > bloc admin : « Lire les avis », « Réponses au questionnaire », boutons Démarrer / Terminer sur une course |
| Capitaine (rôle sur un club) | `jury.gourou@killkm.dev` | Club > Sorties : proposer une sortie, l'annuler ; Membres : demandes d'entrée ; Défis |
| Membre (rôle sur un club) | `jury.disciple@killkm.dev` | Club > Sorties : « Je viens » / « Pas cette fois » ; Chat ; aucun bouton de gestion. Accueil : prochaine sortie |
| Coureur sans club | `jury.coureur@killkm.dev` | Club : chercher un club, demander à entrer ; Courses ; Quartiers |

Mots de passe : donnés avec le rendu (note de Geoffrey, hors du repo).

## Le minimum attendu, point par point

| Exigence du brief | Où le voir |
|---|---|
| Une authentification | Entrée, connexion, inscription, mot de passe oublié : [`03-ecrans.md`](docs/03-ecrans.md#les-écrans) · [`login.tsx`](app/src/app/login.tsx) |
| Un modèle de données (au moins 3 tables reliées) | 26 tables reliées, dont les sorties et « Envie de courir ? » : [`02-modele.md`](docs/02-modele.md) · [migrations](supabase/migrations) |
| Un design system | Couleurs, échelle de texte, arrondis, boutons, composants : [`04-design-system.md`](docs/04-design-system.md) |
| Un prototype | Maquettes : [`03-ecrans.md` > Prototype](docs/03-ecrans.md#prototype) |
| Des tests utilisateurs et ce qu'ils ont montré | Retours, ce qui a changé (dont le passage au run club) : [`03-ecrans.md` > Tests utilisateurs](docs/03-ecrans.md#tests-utilisateurs) |
| Un rôle global et un rôle sur entité, avec RLS | Admin (global) ; capitaine et membre (sur un club) ; coureur d'une équipe (sur une course) : [`05-securite.md`](docs/05-securite.md#les-rôles) |
| Une préprod et une prod en ligne | Tableau ci-dessus · comment ça marche : [`07-mise-en-ligne.md`](docs/07-mise-en-ligne.md) |
| 3 types de tests : unitaire, intégration, end-to-end | [`06-tests.md`](docs/06-tests.md) · résultats : onglet Actions > Tests |
| Les fichiers `docs/` à jour | Voir ci-dessous |

## Les fichiers `docs/`, dans l'ordre de la démarche

| Fichier | Étape | Contenu |
|---|---|---|
| [`01-brief.md`](docs/01-brief.md) | Le besoin | Problème, pour qui, règles du jeu, ancien et nouveau vocabulaire, user stories |
| [`02-modele.md`](docs/02-modele.md) | Les données | 26 tables, schéma, relations, ce qui se calcule |
| [`03-ecrans.md`](docs/03-ecrans.md) | Écrans, prototype, tests utilisateurs | Les écrans, le parcours, les maquettes, les retours des testeurs |
| [`04-design-system.md`](docs/04-design-system.md) | Le design | Jetons, typo, boutons, composants, règles |
| [`05-securite.md`](docs/05-securite.md) | Les droits | Rôles, RLS table par table, fonctions, limites |
| [`06-tests.md`](docs/06-tests.md) | Les tests | Unitaires, intégration, end-to-end, SQL, audit visuel page par page |
| [`07-mise-en-ligne.md`](docs/07-mise-en-ligne.md) | La mise en ligne | Migrations, préprod, prod |

**Annexes** (l'historique) : [`annexes/`](docs/annexes) : cadrage, modèle de départ, architecture, contrat base / appli, rôles et modes, [journal](docs/annexes/journal.md) des sessions.

## La technique en bref

| Partie | Outil |
|---|---|
| Appli (Android + web) | Expo / React Native, TypeScript, Expo Router : [`app/`](app) |
| Base, connexion, temps réel, fichiers, minuterie | Supabase (Postgres, RLS, Realtime, Storage, pg_cron) : [`supabase/`](supabase). Deux bases : prod (partagée avec la version `kill-km`) et préprod |
| Runs | Health Connect (Android), lu sur le téléphone puis envoyé à la fonction `sync_runs` |
| Hébergement | Netlify : préprod sur la pull request `dev` → `main`, prod sur `main` |
| APK et tests automatiques | GitHub Actions : [`.github/workflows/`](.github/workflows) |

Pour les sessions Claude qui travaillent sur le projet : [`CLAUDE.md`](CLAUDE.md).
