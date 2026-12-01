# 4. Design system · Go Ippo

> Étape 5 de la démarche. Direction « Piste » (validée le 29/11), unifiée le 30/11 après l'audit. Le code source fait foi : [`app/src/lib/theme.ts`](../app/src/lib/theme.ts) (couleurs, textes, arrondis) et [`app/src/components/ui.tsx`](../app/src/components/ui.tsx) (composants). Maquettes : voir [`03-ecrans.md`](03-ecrans.md#prototype).

## L'idée

Le running hype (Circle, Ciele, une casquette, un mec à moustache) croisé avec la **piste d'athlétisme** : le rouge brique du tartan, le kaki, de grosses lettres étirées comme les numéros peints sur la piste. Rigoureux comme Apple, jamais « tech froide », jamais d'orange Strava.

## Couleurs (`C`)

| Jeton | Valeur | Usage |
|---|---|---|
| `bg` | `#EEEDE8` | Fond crème de toutes les pages |
| `panel` | `#F8F7F3` | Cartes |
| `panel2` | `#E2E0D8` | Champs, barres vides |
| `text` / `dark` | `#1C1C1A` | Texte, action principale, panneaux foncés, barre d'onglets |
| `dim` | `#6A6A62` | Texte secondaire |
| `line` | `#CFCDC4` | Séparateurs |
| `accent` | `#C7432C` | **Le seul rouge** : tartan, mise en avant, liens |
| `khaki` | `#5E6B43` | Calme, succès, badges des sorties |
| `cream` | `#F4EFE6` | Texte sur rouge, kaki ou encre |
| `danger` | `#9E3220` | Ce qui ne se défait pas (retirer, dissoudre) |
| `ok` | `#9DB38A` | « Fait », synchro prête (sur fond encre) |
| `ink` | `#1C1C1A` | Texte sur fond crème, le même dans les deux modes |

### Mode sombre (01/12)

La piste la nuit : `bg #141413`, `panel #1F1F1D`, `text #EEEDE8`, `dim #A6A499`, `line #34342F`, `dark #2E2E2A`, `accent #D24A32`. Règle : `text` s'inverse ; `dark` reste un panneau foncé où l'on écrit en `cream` (ce qui est « à moi » : mon couloir, ma bulle de chat, mon choix). Sur le web, le choix se fait dans Réglages > Affichage (comme l'appareil, clair, sombre) ; sur Android, l'appli suit le réglage du téléphone. Les couleurs sont fixées au démarrage (`IS_DARK` dans [`theme.ts`](../app/src/lib/theme.ts)) : changer recharge la page.

Équipes et sectes : 8 couleurs fixes (Lilas, Citron, Électrique, Sauge, Rose, Ciel, Soleil, Encre), traduites en teintes « Piste » à l'affichage ([`lib/universes.ts`](../app/src/lib/universes.ts)). Les mêmes valeurs sont imposées par une contrainte en base.

## Typographie

| Police | Usage |
|---|---|
| **Archivo** très grasse et étirée (`F.display`) | Titres, chiffres, logo, boutons. Sur Android : version « Expanded » embarquée, car Android ne sait pas étirer une police |
| **Archivo** (`F.body`) | Texte courant |
| **Instrument Serif** (`F.serif`) | Phrases d'ambiance, en rouge sous les titres (« Trouve ton couloir. ») |

Échelle unique (`FS`). On ne met jamais une taille en dur : il y avait 20 tailles différentes avant le 30/11.

| `xs` | `btn` | `sm` | `md` | `lg` | `xl` | `xxl` | `hero` |
|---|---|---|---|---|---|---|---|
| 12 | 13 | 15 | 17 | 22 | 28 | 34 | 50 |
| légendes | boutons, puces | texte | noms, champs | sous-titres | compteurs | gros chiffres | titres de page |

Seules exceptions : les chiffres géants (`BigNumber`, 50 ou 64) et la barre d'onglets (11, pour tenir 5 mots en capitales sur 360 px). Un titre trop long rapetisse tout seul pour tenir sur 3 lignes, jamais sous 28.

## Arrondis (`R`)

4 valeurs au lieu de 11 : `sq` 4 (cases, badges) · `card` 10 (cartes, champs) · `round` 22 (boutons ronds de 44 px) · `pill` 999 (boutons, puces, recherche).

## Boutons : 4 rôles

| Rôle (`tone`) | Aspect | Quand |
|---|---|---|
| `primary` | Pilule encre pleine | L'action principale. **Une seule par écran** |
| `accent` | Pilule rouge pleine | Créer, lancer, entrer : la mise en avant |
| `secondary` | Contour encre | Tout le reste |
| `danger` | Contour rouge sombre | Ce qui ne se défait pas, avec confirmation (« Retirer ? ») |
| `onDark` | Crème | Sur une bannière ou un panneau foncé |

Tous les boutons : 44 px de haut minimum (zone de toucher), texte en capitales grasses 13 px. Les anciens réglages `color` / `variant` sont convertis automatiquement vers ces rôles.

## Composants

| Composant | Rôle |
|---|---|
| `Screen` | Page : fond, marges, défilement, marge sous la barre du téléphone |
| `Title`, `H2`, `Serif`, `P`, `Mono` | Les niveaux de texte |
| `Button`, `IconButton`, `TextLink`, `Chip`, `Tabs` | Les actions. `Tabs` tient sur une ligne et glisse si l'écran est étroit |
| `Card`, `DataPanel` (encre), `KhakiPanel`, `Hero` (tartan) | Les surfaces |
| `Input`, `SearchField` | La saisie |
| `Badge`, `StatusBadge` | Les étiquettes (statut d'une course, rôle) |
| `ScrollList`, `useShowMore` | Les listes longues (on fait défiler dans un cadre ou « Voir plus ») |
| `Empty`, `Loading`, `ErrorText` | Les états vides, le chargement, les erreurs |
| `Scoreboard` | La piste : un couloir par équipe, bande de couleur, distance |
| `Icon` | Icônes dessinées en SVG (retour, réglages, plus, fermer, envoyer, partager, coche, chevrons). Pas d'emoji |

## Règles d'écriture et d'ergonomie

- Textes en français, tutoiement, ton direct.
- Pas de tiret long (—) dans l'appli. Pas de « · » ni de « → » en guise d'icône.
- Les actions importantes en bas de l'écran, à portée de pouce (barre d'onglets, recherche de ville, boutons des fenêtres).
- Une couleur seule ne porte jamais l'information : toujours un mot ou un chiffre à côté.
- Texte lisible sur sa couleur de fond (`textOn()` choisit noir ou blanc selon le contraste).
