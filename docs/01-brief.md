# 1. Brief · Go Ippo

> Étape 1 de la démarche : le besoin. Version run club (30/11/2026). La première version (des « sectes » qui s'affrontent) reste sur le repo `kill-km`, branche `piste`. L'historique du cadrage est dans [`annexes/01-cadrage.md`](annexes/01-cadrage.md).

## Le nom

**Go Ippo** : « Go » (vas-y, en anglais) + « ippo » (一歩, « un pas » en japonais). Vas-y, fais le premier pas. Le nom dit à qui s'adresse l'appli : ceux qui n'ont pas encore commencé. Il remplace « Kill KM », jugé trop agressif pour des débutants (code et base gardent les anciens noms).

## Le problème

Beaucoup de gens ont envie de se mettre à courir, mais **pas tout seuls**. Courir seul, on lâche vite. Et rejoindre un vrai run club, c'est intimidant : on a peur d'être trop lent, de ne connaître personne, de ne pas avoir le niveau ou le temps d'y aller chaque semaine.

Les applis existantes ne règlent pas ça : Strava, Nike Run Club ou INTVL sont **individuelles** (ton chrono, ton allure). Les run clubs, eux, demandent d'être là à heure fixe. Entre les deux, rien.

Ce qu'ont montré les tests utilisateurs du 30/11 :

- « il y a beaucoup d'individuel, pas de compétition en groupe avec le nombre de km »
- l'ancien vocabulaire (secte, gourou, battle royale) amusait les coureurs, mais **faisait peur aux débutants** et brouillait le principe
- on ne comprenait pas le concept avant de s'inscrire : il manquait une page qui l'explique

## Pour qui

| Qui | Ce qui le bloque | Ce que Go Ippo lui donne |
|---|---|---|
| Le débutant, la débutante | Peur de ne pas suivre un groupe | Ses km comptent pour le club, à son rythme, sans jamais être comparé sur l'allure |
| Le parent (mamans, papas en garde alternée) | Pas d'horaire fixe | Courir quand il peut, et des sorties « familles et poussettes bienvenues » |
| Le timide | Pas envie d'arriver seul devant 30 inconnus | Faire connaissance dans le chat avant la première sortie |
| Le nouvel arrivant dans une ville | Ne connaît personne | Un club près de chez lui, des gens du quartier |
| Le coureur régulier | Envie d'un objectif collectif | Le classement des clubs et les défis entre clubs |

## La solution en une phrase

**Un run club sans pression : chacun court de son côté, les km s'additionnent pour le club, on fait connaissance dans le chat, et un jour on se retrouve pour courir ensemble en vrai.**

## Les règles du jeu (inchangées, seul le vocabulaire change)

| Règle | Choix |
|---|---|
| Ce qui compte | Les séances de course à pied (dehors et tapis), pas la marche ni le vélo. **Les km, jamais l'allure** |
| Un club | Un nom, une devise, une couleur. Jusqu'à 3 capitaines, des membres. Un club par personne |
| Entrer dans un club | Tu demandes avec un petit mot, le capitaine accepte |
| Classement des clubs | Les km des 30 derniers jours, par ville et en France |
| Course ouverte | Ouverte à tous : équipes de 3 à 5, 3 à 7 jours, 6 coureurs minimum sinon elle est annulée |
| Tirage des équipes | **Équilibré** (30/11) : les coureurs sont classés par km des 8 dernières semaines, puis distribués en serpentin (1-2-3, 3-2-1…). Chaque équipe a des forts et des débutants ; au hasard entre nouveaux. Plus il y a d'historique, plus c'est juste |
| L'effort de la semaine | Sur une course, on met en avant celui qui court le plus **par rapport à ses habitudes** (28 jours avant), pas celui qui court le plus |
| Défi entre clubs | Club contre club, du lundi 00:00 au dimanche 23:59 (heure de Paris). Le capitaine défie un club ou s'inscrit au tirage |
| **Sorties (nouveau)** | Le capitaine propose une sortie (date, lieu, distance, allure, pour tout le monde, spéciale débutants ou entre femmes, ouverte aux familles ou non). Chaque membre répond « Je viens » ou « Pas cette fois ». Après la sortie : combien ont « couru ensemble » (un run à l'heure de la sortie) |
| Objectif du mois | Une jauge commune : tous les km du club ce mois-ci. Le capitaine fixe le chiffre (par défaut 20 km par membre) |
| Quartiers | Celui qui cumule le plus de km dans son quartier en devient la Légende |

## Ancien et nouveau vocabulaire

| Avant (version `piste`) | Maintenant | Dans le code et la base (inchangé) |
|---|---|---|
| Secte | Club | `sectes` |
| Gourou | Capitaine | `gourou` |
| Disciple | Membre | `disciple` |
| Mission divine | Défi entre clubs | `mission_divine` |
| Battle royale divine | Remplacée par les **sorties** | `battle_royale` (reste en base, plus proposée à l'écran) |
| Divinité de secteur | Légende de quartier | `titles` |

Le code garde les anciens noms : la base est partagée avec la version `piste`, et renommer des tables à 2 jours du rendu, c'est risquer de tout casser. Seuls les textes affichés changent.

## User stories (MVP)

| # | En tant que… | Je veux… | Pour… | Fait |
|---|---|---|---|---|
| US1 | visiteur | comprendre le principe avant de m'inscrire, et savoir où cliquer | savoir si c'est pour moi | ✓ page d'entrée : un seul bouton, puis le principe en 3 étapes |
| US2 | débutant | créer un compte en 1 minute | essayer sans engagement | ✓ |
| US3 | coureur | trouver un club près de chez moi et demander à entrer | ne plus courir seul | ✓ |
| US4 | coureur | que mes runs remontent tout seuls (Health Connect) | ne rien saisir | ✓ (Android) |
| US5 | membre | parler avec les autres dans le chat du club | faire connaissance avant de courir ensemble | ✓ |
| US6 | capitaine | proposer une sortie (lieu, heure, allure, familles) | réunir le club en vrai | ✓ |
| US7 | membre | répondre « Je viens » ou « Pas cette fois » | que le capitaine sache qui vient | ✓ |
| US8 | membre | voir la prochaine sortie dès l'accueil | ne pas la rater | ✓ |
| US9 | capitaine | accepter ou refuser les demandes d'entrée | garder un club sympa | ✓ |
| US10 | capitaine | défier un autre club sur une semaine | donner un objectif commun | ✓ |
| US11 | coureur | voir le classement des clubs de ma ville | avoir envie de faire monter le sien | ✓ |
| US13 | membre | voir tous mes chats et ce qui est non lu | ne rien rater | ✓ « Mes messages » |
| US14 | membre | dire bravo au run d'un autre membre | encourager sans comparer | ✓ |
| US15 | coureur | voir qui fait le plus d'effort par rapport à ses habitudes | ne pas me sentir le boulet | ✓ « L'effort de la semaine » |
| US16 | capitaine | proposer une sortie « débutants » ou « entre femmes » et fixer un objectif du mois au club | rassurer et réunir | ✓ |
| US17 | visiteur | répondre à un questionnaire sans compte | aider à construire l'appli | ✓ `/questionnaire` |
| US12 | admin | lire les avis des testeurs, lancer ou finir une course pour la démo | piloter l'appli | ✓ |

## Hors MVP (plus tard)

iPhone (Apple Santé), notifications (rappel la veille d'une sortie), carte des clubs, total de km depuis la création du club, rappel de sécurité pour les sorties (lieu public, horaire de jour). Liste complète : [`annexes/journal.md`](annexes/journal.md), section « Plus tard ».

## Contraintes et choix techniques

| Sujet | Choix | Pourquoi |
|---|---|---|
| Récupérer les runs | **Health Connect** (Android) | L'API Strava interdit depuis fin 2024 de montrer les données d'un coureur à d'autres (donc pas de classement de club), et celle de Garmin est fermée aux nouveaux. Health Connect lit sur le téléphone ce que Strava, Garmin ou Samsung y déposent |
| Appli | Expo (React Native) : une base de code pour Android et le web | Android pour la synchro, le web pour la démo |
| Base, connexion, temps réel | Supabase (Postgres + RLS + Realtime + Storage + Cron) | Les règles d'accès sont dans la base, pas seulement à l'écran |
| Même base que la version `piste` | Oui, ajouts seulement | Pas de migration de données, les deux versions tournent côte à côte |
| Hébergement web | Netlify | Prévisualisation gratuite à chaque pull request |

Schéma du flux d'un run : [`annexes/04-architecture.md`](annexes/04-architecture.md).
