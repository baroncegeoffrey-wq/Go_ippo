# Kill KM

**Des équipes tirées au sort s'affrontent sur 3 à 7 jours : celle qui cumule le plus de km en courant gagne. Les runs remontent tout seuls depuis Strava, Garmin ou Samsung (Health Connect).**

Projet final du AI Builder Program (Alegria) de Geoffrey, démo day du mercredi 2 décembre 2026.

## Le rendu en un coup d'œil

| | Lien |
|---|---|
| **Préprod** (dernière version, branche `piste`) | https://deploy-preview-2--kill-km.netlify.app |
| **Prod** (branche `main`) | https://kill-km.netlify.app |
| Appli Android (APK) | Onglet [Actions](https://github.com/baroncegeoffrey-wq/kill-km/actions/workflows/android-apk.yml) > dernier run > Artifacts > `kill-km-apk` ([mode d'emploi](docs/annexes/test-android.md)) |
| Repo | https://github.com/baroncegeoffrey-wq/kill-km |

### Comptes de test (un par type d'utilisateur)

| Type | Email | À regarder |
|---|---|---|
| Admin (rôle global) | `jury.admin@killkm.dev` | Réglages > bloc admin, page « Lire les avis », boutons Démarrer / Terminer sur une course |
| Gourou (rôle sur une secte) | `jury.gourou@killkm.dev` | Onglet Secte : demandes d'entrée, gestion des disciples, sa secte est en mission divine contre Clan Clan Qlan cette semaine |
| Disciple (rôle sur une secte) | `jury.disciple@killkm.dev` | Onglet Secte : chat de secte, aucun bouton de gestion |
| Coureur sans secte | `jury.coureur@killkm.dev` | Courses > « En ce moment », rejoindre une secte, Secteurs |

Mots de passe : donnés avec le rendu.

## Le minimum attendu, point par point

| Exigence du brief | Où le voir |
|---|---|
| Une authentification | Connexion et inscription par email, mot de passe oublié : [`ecrans.md`](docs/ecrans.md#les-écrans) · [`login.tsx`](app/src/app/login.tsx) |
| Un modèle de données (au moins 3 tables reliées) | 16 tables reliées, schéma et relations : [`modele.md`](docs/modele.md) · [migrations](supabase/migrations) |
| Un design system | Couleurs, échelle de texte, arrondis, 4 rôles de boutons, composants : [`design-system.md`](docs/design-system.md) |
| Un prototype | Maquettes Claude Design : [`ecrans.md` > Prototype](docs/ecrans.md#prototype) |
| Des tests utilisateurs et ce qu'ils ont montré | 4 séries de retours, ce qui a changé, et la place pour les tests croisés du J11 : [`ecrans.md` > Tests utilisateurs](docs/ecrans.md#tests-utilisateurs) |
| Un rôle global et un rôle sur entité, avec RLS | Admin (global) ; gourou et disciple (sur une secte) ; coureur d'une équipe (sur une course) : [`securite.md`](docs/securite.md#les-rôles) |
| Une préprod et une prod en ligne | Tableau ci-dessus · limites : [`securite.md` > Limites connues](docs/securite.md#limites-connues) |
| 3 types de tests : unitaire, intégration, end-to-end | [`tests.md`](docs/tests.md) · résultats : onglet [Actions > Tests](https://github.com/baroncegeoffrey-wq/kill-km/actions/workflows/tests.yml) |
| Les fichiers `docs/` à jour | Voir ci-dessous |

## Les fichiers `docs/`

| Fichier | Étape de la démarche | Contenu |
|---|---|---|
| [`brief.md`](docs/brief.md) | 1. Le besoin | Problème, pour qui, règles du jeu, user stories, choix techniques |
| [`modele.md`](docs/modele.md) | 2. Les données | 16 tables, schéma, relations, ce qui se calcule |
| [`ecrans.md`](docs/ecrans.md) | 3, 4, 7. Écrans, prototype, tests utilisateurs | Les 15 écrans, le parcours, les maquettes, les retours des testeurs |
| [`design-system.md`](docs/design-system.md) | 5. Le design | Jetons, typo, boutons, composants, règles |
| [`securite.md`](docs/securite.md) | 6. Les droits | Rôles, RLS table par table, fonctions, tests, limites, attaques du J11 |
| [`tests.md`](docs/tests.md) | 8. Les tests | Unitaires, intégration, end-to-end, SQL |

**Annexes** (l'historique de la démarche) : [`annexes/`](docs/annexes) : le cadrage du 23/11, le modèle de départ fait à la main, l'architecture, le contrat entre la base et l'appli, les rôles et modes en détail, et le [journal](docs/annexes/journal.md) de chaque session de travail.

## La technique en bref

| Partie | Outil |
|---|---|
| Appli (Android + web) | Expo / React Native, TypeScript, Expo Router : [`app/`](app) |
| Base, connexion, temps réel, fichiers, minuterie | Supabase (Postgres, RLS, Realtime, Storage, pg_cron) : [`supabase/`](supabase) |
| Runs | Health Connect (Android), lu sur le téléphone puis envoyé à la fonction `sync_runs` |
| Hébergement | Netlify (préprod à chaque push sur `piste`, prod sur `main`) |
| APK et tests automatiques | GitHub Actions : [`.github/workflows/`](.github/workflows) |

Pour les sessions Claude qui travaillent sur le projet : [`CLAUDE.md`](CLAUDE.md).
