# 03 · Écrans et parcours : Go Ippo (ex-Kill KM)

> Statut : v0.1 (26/11/2026). ★ = proposé en plus de la liste de départ. **[Rendu]** = indispensable pour le rendu Alegria.

## 1. Navigation

Barre en bas avec 4 onglets : **Accueil · Équipe · Général · Compte**

## 2. Liste des écrans

| # | Écran | Ce qu'on y voit / fait | Rendu |
|---|---|---|---|
| E1 | ★ Connexion / inscription | Email + mot de passe (ou Google). Pseudo + avatar | **[Rendu]** |
| E2 | ★ Connecte ta montre | 3 étapes illustrées : Garmin Connect ou Strava → Health Connect → Go Ippo. Bouton "Autoriser l'accès", puis "C'est bon, j'ai un run qui remonte" | **[Rendu]** |
| E3 | Accueil, pas de défi en cours | Défis publics ouverts, bouton "Créer un défi privé", champ "J'ai un code d'invitation" | **[Rendu]** |
| E4 | ★ Salle d'attente | Défi rejoint, liste des inscrits, compteur "4/6 minimum", compte à rebours jusqu'au lundi 00:00, bouton "Inviter" (partage du lien) | **[Rendu]** |
| E5 | ★ Créer un défi privé | Nom du défi, taille des équipes (3, 4 ou 5), semaine de départ. Génère le lien d'invitation | **[Rendu]** |
| E6 | ★ Révélation des équipes | Lundi matin : "Tu es chez les **Foudres Rouges**", couleur + coéquipiers. Le moment fun, à soigner côté DA | Bonus |
| E7 | Accueil, défi en cours | Ton équipe vs l'autre : km de chaque équipe, grosse barre de progression, temps restant, ta contribution du jour | **[Rendu]** |
| E8 | Équipe | Total de l'équipe, classement interne (km par membre), derniers runs | **[Rendu]** |
| E9 | Chat d'équipe | Texte, photo, vidéo, vocal. ★ Message auto quand un coéquipier finit un run : "Paul vient de claquer 8,2 km" | **[Rendu]** texte + photo |
| E10 | Chat général | Toutes les équipes du défi, pour chambrer | **[Rendu]** texte |
| E11 | Compte | Total de km, nombre de participations, nombre de victoires, liste de tes runs, réglages (montre, notifications, déconnexion) | **[Rendu]** |
| E12 | ★ Fin de défi | Dimanche minuit : équipe gagnante, podium des meilleurs coureurs, écart final, bouton "Rejouer la semaine prochaine" | **[Rendu]** |
| E13 | ★ Historique | Les défis passés, avec le résultat de chacun | Bonus |

## 2 bis. Écrans ajoutés le 27/11 (sectes et modes)

| # | Écran | Ce qu'on y voit / fait | Rendu |
|---|---|---|---|
| E14 | Rechercher une course | Filtres taille d'équipe (3, 4, 5) et durée (3 à 7 j). Liste des courses ouvertes en attente de joueurs (places restantes, date de départ). Bouton Rejoindre. Si rien : Créer une course avec ces paramètres + date | **[Rendu]** |
| E15 | Ma secte | Nom, logo, membres et rôles, courses de la secte. Gourou : code d'invitation, ajouter (recherche par pseudo), retirer, transmettre, dissoudre | **[Rendu]** |
| E16 | Créer / rejoindre une secte | Nom, description, couleur. Ou champ code d'invitation | **[Rendu]** |
| E17 | Créer une battle royale (gourou) | Nom, taille des équipes, nombre d'équipes, durée, date de départ | **[Rendu]** |
| E18 | Engager la mission divine (gourou) | Choix de 3 à 5 coureurs, statut de l'inscription pour lundi | **[Rendu]** |
| E19 | Admin (caché) | Lancer / terminer une course, former les missions maintenant | **[Rendu]** |

Navigation mise à jour : **Accueil · Courses · Secte · Compte** (les chats sont accessibles depuis chaque course).

## 3. Ce que j'ajouterais à ta liste (et pourquoi)

| Ajout | Pourquoi |
|---|---|
| E2 Connecte ta montre | Sans ça, zéro km. C'est l'écran le plus important de l'app |
| E4 Salle d'attente + E5 Créer un défi | Sinon on ne sait pas comment on entre dans un défi |
| E12 Fin de défi | C'est le moment de gloire, il pousse à rejouer |
| Message auto dans le chat à chaque run | Ça fait vivre le chat sans effort, comme dans la vidéo Insta |
| ★ Notifications (plus tard) | "Les Bleus vous ont dépassés", "Il reste 3 h" |
| ★ Bouton "Synchroniser maintenant" sur l'Accueil | Pour ne pas attendre la synchro auto après un run |

## 4. Parcours principal

```mermaid
flowchart LR
    A[E1 Connexion] --> B[E2 Connecte ta montre]
    B --> C[E3 Accueil sans défi]
    C -->|rejoint ou crée| D[E4 Salle d'attente]
    D -->|lundi 00:00, 6 inscrits min| E[E6 Révélation équipes]
    E --> F[E7 Accueil défi en cours]
    F --> G[E8 Équipe + E9 Chat]
    F --> H[E10 Chat général]
    F -->|dimanche 23:59| I[E12 Fin de défi]
    I -->|rejouer| C
```

## 5. Pour la démo du rendu

Une démo ne peut pas attendre un vrai lundi. Il faut un **mode démo** côté admin : un bouton "Lancer le défi maintenant" et "Terminer le défi maintenant".
