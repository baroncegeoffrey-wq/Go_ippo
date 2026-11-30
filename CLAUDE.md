# CLAUDE.md · Kill KM

Ce fichier est lu par toutes les sessions Claude du projet. Il donne le contexte commun et les règles du jeu.

## Le projet en 3 lignes

Kill KM (version run club) : on rejoint un club près de chez soi, chacun court de son côté et les km s'additionnent pour le club, on fait connaissance dans le chat, et le capitaine propose des sorties pour courir ensemble en vrai. Les runs sont lus depuis Health Connect (Android). Même base Supabase que la version `kill-km` (branche `piste`) : **ajouts seulement, on ne casse rien de l'existant**. Les anciens noms restent dans le code (`sectes`, `gourou`, `disciple`) : seuls les textes affichés disent club, capitaine, membre.

**Démo day Alegria : mercredi 2 décembre 2026.** Ce qui est attendu et où le trouver : `README.md`.

## À lire avant toute tâche

1. `README.md` : le rendu en une page (liens, comptes de test, checklist du brief)
2. `docs/01-brief.md` : le problème, les règles du jeu, les user stories
3. `docs/02-modele.md` : tables et relations
4. `docs/03-ecrans.md` : écrans, prototype, tests utilisateurs
5. `docs/04-design-system.md` : couleurs, texte, boutons, composants (le code fait foi : `app/src/lib/theme.ts`, `app/src/components/ui.tsx`)
6. `docs/05-securite.md` : rôles, RLS, fonctions
7. `docs/06-tests.md` : les 3 types de tests
8. `docs/07-mise-en-ligne.md` : migrations, préprod, prod
9. `docs/annexes/journal.md` : où en est chaque chantier, la section « Plus tard » (ex-`SUIVI.md`)
10. `docs/annexes/05-contrat.md` : le contrat entre back et front ; ton brief de chantier dans `docs/annexes/chantiers/`

**Règle depuis le 30/11 (avant le démo day) :** on ne repart sur des nouveautés qu'une fois le rendu carré. Toute modification met à jour le fichier `docs/` concerné.

## Organisation (méthode chef de projet / chefs de chantier)

| Rôle | Session | Responsable humain | Périmètre |
|---|---|---|---|
| Chef de projet | Session lancée à la racine, sans brief | Geoffrey | Vision d'ensemble, découpe, arbitrages, mise à jour des docs et de `docs/annexes/journal.md` |
| Chantier Back | `docs/annexes/chantiers/back.md` | Geoffrey (Nico en renfort plus tard) | `supabase/` |
| Chantier Front | `docs/annexes/chantiers/front.md` | Geoffrey (dev front en renfort plus tard) | `app/` sauf `app/src/health/` |
| Chantier Santé | `docs/annexes/chantiers/sante.md` | Geoffrey | `app/src/health/` |

> Pour l'instant, Geoffrey est seul : il valide toutes les sessions. Il débute en code, donc chaque chantier explique simplement ce qu'il fait et dit exactement quoi tester.

### Règles pour tous les chantiers

- Tu ne modifies **que les dossiers de ton chantier**. Si tu as besoin d'un changement ailleurs, tu l'écris dans `docs/annexes/journal.md`, section "Demandes", et tu t'arrêtes là-dessus.
- Tu ne modifies **jamais** `docs/annexes/05-contrat.md` seul. Si le contrat doit changer, tu proposes le changement dans `docs/annexes/journal.md`. Le chef de projet tranche et met à jour.
- À la fin de chaque tâche : tu coches la case dans ton brief, tu mets à jour ta ligne dans `docs/annexes/journal.md`, tu fais un commit clair.
- Tu montres à l'humain ce que tu as fait et ce qu'il doit tester. L'humain valide, il ne recopie pas de code.
- En cas de doute sur une règle du jeu : tu demandes, tu n'inventes pas.

### Règles pour le chef de projet

- Tu ne codes pas. Tu lis `docs/annexes/journal.md`, tu traites les demandes, tu mets à jour les docs et les briefs.
- Chaque matin : point sur `docs/annexes/journal.md`, liste des blocages, priorités du jour pour chaque chantier.
- Tu protèges la deadline : tout ce qui n'est pas dans le périmètre du rendu part dans la section "Plus tard" de `docs/annexes/journal.md`.

## Git

- `main` = le site en ligne (site Netlify du repo `kill-km-club`, à créer). **Chaque merge dans `main` coûte 15 crédits Netlify sur 300 par mois** (plan gratuit, site mis en pause si on tombe à 0).
- `dev` = la branche de travail de tous les jours. On commit et on pousse sur `dev` autant qu'on veut : la pull request `dev` → `main` donne une **prévisualisation gratuite** (deploy preview Netlify).
- On teste sur la prévisualisation (tests SQL + passage navigateur), puis on merge dans `main` **une fois par lot**, jamais pour un petit correctif isolé.
- Plus tard : une branche par chantier (`back`, `front`, `sante`) qui part de `dev`.
- Jamais de clé secrète dans le code : `.env` (dans `.gitignore`) + `.env.example`

## Conventions

- Code en anglais (variables, fonctions, tables), textes de l'app et docs en français
- TypeScript partout côté app
- Distances stockées en **mètres** (entier), durées en **secondes** (entier), dates en **UTC**. Conversion en km et heure de Paris seulement à l'affichage
- Pas de tiret long (—) dans les textes de l'app
