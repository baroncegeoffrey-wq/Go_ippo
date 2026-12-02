# 01 · Cadrage : Go Ippo (ex-Kill KM)

> Statut : v0.4 (27/11/2026). Rôles, sectes et modes de course détaillés dans `06-roles-et-modes.md`. (23/11/2026). Les points marqués **[À valider]** sont des hypothèses.

## 1. Le problème

Courir seul, c'est dur de tenir dans la durée. Les défis entre potes existent déjà, mais ils se font à la main : un groupe WhatsApp, quelqu'un qui additionne les km chaque soir, un tableau posté en story. Ça marche (on l'a vu sur Insta avec 4 équipes de couleur), mais c'est du boulot pour l'organisateur et rien n'est automatique.

## 2. La cible

- Coureurs loisir de 20 à 40 ans, qui courent déjà avec une montre ou leur téléphone
- Groupes de potes, collègues, communautés Insta
- Plus tard : clubs de running (On, Nike Run Club...)

## 3. Le concept en une phrase

**Des équipes s'affrontent sur une semaine : celle qui cumule le plus de km en courant gagne.**

## 4. Règles du jeu (V1)

| Règle | Choix |
|---|---|
| Modes | Course ouverte (tout le monde), Battle royale divine (entre membres d'une secte), Mission divine (secte contre secte, chaque lundi) |
| Durée | 3 à 7 jours au choix (mission divine : 7 jours, du lundi au dimanche) |
| Départ | Date choisie par le créateur (mission divine : lundi 00:00) |
| Rôles | Admin, gourou (chef d'une secte), disciple (tout joueur) |
| Constitution des équipes | Aléatoire, chaque équipe reçoit un nom inventé et une couleur |
| Chef d'équipe | Aucun |
| Ce qui compte | Uniquement les sessions de course à pied (pas les pas, pas le vélo) |
| Score d'une équipe | Somme des km de ses membres pendant le défi |
| Équipes | 2 équipes minimum, de 3 à 5 joueurs chacune (3v3, 4v4, 5v5). Tirage au sort au lancement, équipes équilibrées (1 joueur d'écart max) |
| Minimum pour lancer | 6 joueurs (3v3). Sinon le défi ne démarre pas |
| Qui crée une course | Course ouverte : tout le monde. Battle royale : le gourou. Mission divine : formée automatiquement |

## 5. Périmètre

### Dans la V1 (MVP)
1. Inscription / connexion
2. Rejoindre un défi public, ou créer un défi privé et inviter ses potes par lien
3. Attribution aléatoire dans une équipe (nom + couleur)
4. Remontée automatique des runs via Apple Santé / Health Connect
5. Classement des équipes en direct + compte à rebours
6. Chat général (toutes les équipes)
7. Chat d'équipe : texte, photos, vidéos, vocaux

### Pas dans la V1
- Monter sa propre équipe
- Clubs vs clubs
- Défis personnalisés, badges, récompenses
- Podomètre / pas

## 6. User stories

| # | En tant que... | Je veux... | Pour... |
|---|---|---|---|
| US1 | coureur | m'inscrire en 1 minute | rejoindre vite un défi |
| US2 | coureur | être placé automatiquement dans une équipe | ne pas avoir à m'organiser |
| US3 | coureur | que mes runs remontent tout seuls | ne rien saisir |
| US4 | coureur | voir le classement et le temps restant | savoir si on doit accélérer |
| US5 | coureur | parler à mon équipe (photos, vocaux) | se motiver |
| US6 | coureur | chambrer les autres équipes dans le chat général | le fun |
| US7 | coureur | voir ma contribution aux km de l'équipe | savoir ce que j'apporte |

## 7. Contraintes techniques (bloquant n°1)

| Source | Situation (nov. 2026) | Utilisable ? |
|---|---|---|
| API Strava | Depuis nov. 2024, une app tierce ne peut montrer les données d'un user qu'à ce user. Un classement d'équipe est donc interdit. | Non |
| API Garmin Connect | Fermée aux nouvelles demandes depuis sept. 2026. L'API perso ne donne que ses propres données. | Non |
| Apple Santé (iOS) | Garmin, Strava, Nike... y synchronisent déjà les runs. Lecture sur le téléphone avec accord du user. | Oui |
| Health Connect (Android) | Même principe côté Android. | Oui |
| Saisie manuelle + capture | Zéro intégration, mais triche facile. | Secours caché pour la démo uniquement |

**Décision** : sync Apple Santé / Health Connect dès la première version. Il faut donc une vraie app mobile (pas juste un site).

## 8. Stack proposée **[À valider avec Nico]**

| Brique | Choix |
|---|---|
| App mobile | Expo (React Native). **Android d'abord** (Health Connect), iOS ensuite (Apple Santé + compte Apple Developer) |
| Back + BDD + auth + temps réel (chat, classement) | Supabase, ou back maison hébergé chez Scaleway |
| Stockage médias (photos, vidéos, vocaux) | Supabase Storage ou Scaleway Object Storage |
| Code et docs | GitHub (organisation + repo) |

## 9. Direction artistique

Inspiration : le manga *100m* (Hyakuemu). On reprend l'esprit, pas les persos :
- Un aplat de couleur vive par équipe
- Typo énorme, grasse, penchée
- Diagonales et effet vitesse
- Nos propres personnages / illustrations

## 10. Organisation

Méthode Alegria pour le cadrage (un doc par étape dans `docs/`), méthode Julien pour l'exécution (un chef de projet, un chantier par personne).

| Qui | Chantier |
|---|---|
| Nico | Back, base de données, classement, hébergement |
| Dev front | Écrans, chats, DA |
| Geoffrey | Produit, pilotage Claude (chef de projet), tests utilisateurs |

## 11. Rendu Alegria

Docs de cadrage (ce dossier `docs/`) + une app fonctionnelle. **Deadline : ~30/11/2026 (4 jours)**. Périmètre du rendu : voir `04-architecture.md`, section Plan 4 jours.

## 12. Étapes

1. Cadrage (ce doc) + modèle de données (`02-modele-donnees.md`)
2. Maquettes des écrans clés
3. V1 : app mobile avec sync santé, testée sur 1 semaine entre potes
4. Défis publics ouverts à tous
5. Plus tard : clubs vs clubs

## 13. Questions ouvertes

- Test Health Connect à confirmer : un run Garmin/Strava apparaît bien dans "Exercice"
- Plus de 10 inscrits : on fait 3 équipes ou plus ?
