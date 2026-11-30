# Brief · Kill KM

> Étape 1 de la démarche. Version du rendu (30/11/2026). L'historique du cadrage est dans [`annexes/01-cadrage.md`](annexes/01-cadrage.md).

## Le problème

Courir seul, c'est dur de tenir dans la durée. Les défis entre potes existent déjà, mais ils se font à la main : un groupe WhatsApp, quelqu'un qui additionne les km de chacun le soir, un tableau posté en story. On l'a vu sur Instagram avec 4 équipes de couleur : ça motive, mais c'est du travail pour l'organisateur et rien n'est automatique.

Les applis existantes ne règlent pas ça : Strava, Nike Run Club ou INTVL sont **individuelles** (ton chrono, ton territoire). Les défis de groupe de Strava sont payants et sans équipes. Personne ne fait s'affronter des **équipes** sur des **km cumulés**, automatiquement. La promo l'a confirmé au test du 30/11 : « il y a beaucoup d'individuel, pas de compétition en groupe avec le nombre de km ».

## Pour qui

| Qui | Ce qu'il veut | Nommé |
|---|---|---|
| Un coureur loisir (20-40 ans) qui court déjà avec Strava, Garmin ou son téléphone | Une raison de sortir courir cette semaine | Geoffrey et ses potes coureurs |
| Un petit groupe déjà formé (potes, collègues, club) | Se défier sans tableur ni comptage à la main | Le groupe de Geoffrey, puis leurs clubs |
| Un organisateur de communauté (club, compte Insta) | Animer sa communauté chaque semaine | Rôle « gourou » dans l'appli |

Les deux profils types repérés au test utilisateur (à confirmer par des entretiens, voir [`ecrans.md`](ecrans.md#tests-utilisateurs)) : celui qui court en groupe une fois par semaine, et celle qui court seule trois fois par semaine avec un emploi du temps chargé. Les deux peuvent jouer : **on ne court pas ensemble, on court chacun de son côté pour son équipe.**

## La solution en une phrase

**Des équipes tirées au sort s'affrontent sur 3 à 7 jours : celle qui cumule le plus de km en courant gagne. Les runs remontent tout seuls depuis l'appli de course habituelle.**

## Les règles du jeu

| Règle | Choix |
|---|---|
| Ce qui compte | Les séances de course à pied (dehors et tapis), pas la marche ni le vélo |
| Score d'une équipe | Somme des km de ses coureurs pendant la course |
| Équipes | 2 équipes minimum, de 3 à 5 coureurs (3v3, 4v4, 5v5), tirées au sort au départ |
| Minimum pour partir | 6 coureurs, sinon la course est annulée |
| Durée | 3 à 7 jours, départ choisi par le créateur (mission divine : du lundi 00:00 au dimanche 23:59, heure de Paris) |
| Les sectes | Des clubs permanents : un gourou (jusqu'à 3), des disciples, une secte par joueur |

| Mode | Pour qui | Qui le crée |
|---|---|---|
| Course ouverte | Tout le monde, avec ou sans secte | N'importe quel joueur |
| Battle royale divine | Les membres d'une secte, entre eux | Le gourou |
| Mission divine | Secte contre secte, chaque lundi | Le gourou défie une secte ou s'inscrit au tirage, l'appli forme les duels |

Détail des rôles et des modes : [`annexes/06-roles-et-modes.md`](annexes/06-roles-et-modes.md).

## User stories (MVP)

| # | En tant que… | Je veux… | Pour… | Fait |
|---|---|---|---|---|
| US1 | coureur | créer un compte en 1 minute | rejoindre vite une course | ✓ |
| US2 | coureur | rejoindre une course ou en créer une | jouer cette semaine | ✓ |
| US3 | coureur | être placé automatiquement dans une équipe | ne rien organiser | ✓ |
| US4 | coureur | que mes runs remontent tout seuls (Health Connect) | ne rien saisir | ✓ (Android) |
| US5 | coureur | voir le classement et le temps restant | savoir s'il faut accélérer | ✓ |
| US6 | coureur | parler à mon équipe et chambrer les autres | se motiver | ✓ |
| US7 | coureur | voir ma part des km de l'équipe | savoir ce que j'apporte | ✓ |
| US8 | gourou | fonder une secte, accepter ou refuser les demandes d'entrée | animer mon club | ✓ |
| US9 | gourou | lancer une battle royale et défier une autre secte | faire vivre mon club | ✓ |
| US10 | coureur | voir qui règne sur mon quartier (Divinités) | avoir un objectif local | ✓ |
| US11 | admin | lire les avis des testeurs, lancer ou finir une course pour la démo | piloter l'appli | ✓ |

## Hors MVP (plus tard)

iPhone (Apple Santé), notifications, synchro en arrière-plan, équipes équilibrées selon le niveau, ligues de sectes par saison, page de présentation avant l'inscription. La liste complète est dans [`annexes/journal.md`](annexes/journal.md), section « Plus tard ».

## Contraintes et choix techniques

| Sujet | Choix | Pourquoi |
|---|---|---|
| Récupérer les runs | **Health Connect** (Android) | L'API Strava interdit depuis fin 2024 de montrer les données d'un coureur à d'autres (donc pas de classement d'équipe), et celle de Garmin est fermée aux nouveaux. Health Connect lit sur le téléphone ce que Strava, Garmin ou Samsung y déposent. |
| Appli | Expo (React Native) : une seule base de code pour Android et le web | Android pour la synchro, le web pour la démo et le partage |
| Base, connexion, temps réel | Supabase (Postgres + RLS + Realtime + Storage + Cron) | Les règles d'accès sont dans la base, pas seulement dans l'écran |
| Hébergement web | Netlify | Prévisualisation gratuite à chaque pull request |
| APK Android | GitHub Actions | Construit à chaque push, téléchargeable dans l'onglet Actions |

Schéma du flux d'un run : [`annexes/04-architecture.md`](annexes/04-architecture.md).
