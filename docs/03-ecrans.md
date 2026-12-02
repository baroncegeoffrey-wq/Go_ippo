# 3. Écrans, prototype et tests utilisateurs · Go Ippo

> Étapes 3 (écrans et parcours), 4 (prototype) et 7 (tests utilisateurs) de la démarche. État au 30/11/2026. La liste de départ est dans [`annexes/03-ecrans.md`](annexes/03-ecrans.md).

## Navigation

Une barre de 5 onglets en bas de l'écran (à portée de pouce) : **Accueil · Courses · Quartiers · Club · Profil**. Les réglages s'ouvrent depuis le Profil. Un visiteur non connecté est toujours renvoyé vers la connexion.

## Les écrans

| Écran | Adresse | Qui le voit | Ce qu'on y fait |
|---|---|---|---|
| Entrée (présentation + connexion) | `/login` | Tout le monde | Écran 1, plein écran façon pub : un coureur arrive jusqu'à ce que sa chaussure se fige devant la caméra, puis « Fais ton premier pas. Pas tout seul. » apparaît, puis **un seul gros bouton « Je me lance »** en bas. Puis « Comment ça marche » en 3 étapes (le nom ippo expliqué, vidéo drone, vidéo duo). Le formulaire n'apparaît qu'après le clic |
| Nouveau mot de passe | `/nouveau-mot-de-passe` | Celui qui a cliqué le lien de l'email | Choisir un nouveau mot de passe |
| Accueil | `/` | Connecté | Km de la semaine avec une phrase qui encourage (selon les km, jamais l'allure), « Ton premier pas » en 3 étapes avec un vrai bouton chacune (trouve ta bande : club, ton club ou course ouverte en solo / connecte ton téléphone / fais ton premier run), **prochaine sortie du club** (répondre en un geste), **série** (semaines d'affilée avec au moins un run), **Mes messages** (tous ses chats, non-lus en rouge), courses en cours et à venir, synchro des runs (Android) |
| Courses | `/courses` | Connecté | ta course, les courses ouvertes aux inscriptions (cartes à bandeau orange et jauge), les courses « En ce moment », puis en bas **Envie de courir ?** (dire où et quand tu cours, les coureurs de ta ville viennent d'un pouce, 48 h). Partout, la pastille d'un coureur ouvre son profil |
| Course | `/course/:id` | Les coureurs ; tout le monde pour une course ouverte ou une mission | Score des équipes sur la piste, coureurs, chat d'équipe et général, carte de partage ; boutons admin (démarrer, terminer) |
| Quartiers | `/secteurs` | Connecté | Légendes : qui a couru le plus dans ta ville et tes arrondissements (30 jours), classement complet avec recherche |
| Club (sans club) | `/secte` | Connecté sans club | Chercher un club, classement des clubs, fonder le sien |
| Mon club | `/secte` | Membre d'un club | Onglets **Actu** (ouvert par défaut : objectif du mois, sorties, « Je viens » / « Pas cette fois »), **Membres** (demandes d'entrée pour le capitaine, chiffres du club comme le profil, « Ça court dans le club » avec un pouce façon Strava, liste des membres capitaines en tête), Chat, Défis (défi entre clubs), **Classement** (sous-onglets « Dans le club », « Clubs : km », « Clubs : victoires »), Réglages. Toutes les listes montrent 5 lignes et défilent |
| Page d'un club | `/secte/:id` | Connecté | Membres, dernières courses, « Demander à entrer » avec un petit mot |
| Questionnaire | `/questionnaire` | **Tout le monde, sans compte** | Interview de personas en 11 questions, 1 par écran, « Suivant » sous le pouce. Lien à partager (`?src=insta` pour savoir d'où viennent les réponses) |
| Réponses au questionnaire | `/admin-questionnaire` | Admin | Chaque question en barres (combien ont choisi quoi), les réponses libres, les contacts à rappeler |
| Réglages du club | `/secte-reglages` | Capitaine (modifier, dissoudre) ; membre (quitter) | Nom, devise, couleur, quitter, dissoudre |
| Profil coureur | `/profil/:id` | Connecté (perfs cachées si profil secret et non abonné) | Km, palmarès, graphiques semaine / mois / année, derniers runs, suivre |
| Réglages | `/compte` | Connecté | Pseudo, profil public ou secret, abonnements, envoyer un avis, déconnexion ; bloc admin |
| Avis | `/avis` | Connecté | Envoyer un avis (Top, Bof, Bug) |
| Avis des testeurs | `/admin-avis` | **Admin** | Lire les avis, filtrer par type |
| Ajouter un run | `/run` | Connecté (adresse directe seulement) | Secours pour la démo : import GPX ou capture. Plus de lien dans l'interface depuis le 30/11 |

## Le parcours principal

1. **Entrée** : la vidéo du premier pas et un seul bouton « Je me lance » ; en dessous, le principe en 3 étapes ; le formulaire seulement après le clic.
2. **Accueil** : le bloc « Ton premier pas » guide en 3 étapes : trouver sa bande (un club, créer le sien, ou une course ouverte pour courir seul), connecter son téléphone, faire son premier run. Il disparaît tout seul une fois les 3 faites.
3. **Courses** : rejoindre une course ouverte ou en créer une. Au départ, la base tire les équipes au sort et ouvre les chats.
4. On court avec son appli habituelle : le run remonte tout seul (Health Connect), un message automatique part dans le chat d'équipe.
5. **Course** : le score bouge en direct sur la piste. À la fin, la carte de partage en story.
6. **Club** : faire connaissance dans le chat, répondre aux sorties, et un jour courir ensemble en vrai. Le capitaine peut aussi défier un autre club pour la semaine.
7. **Quartiers** : devenir la Légende de son quartier.

## Prototype

| Version | Lien | Ce qu'elle a apporté |
|---|---|---|
| 3 directions artistiques (27/11) | [Kill KM · 3 directions DA](https://claude.ai/artifact/Sq1hKZ5MrBGPpgtsqMQufv) | Choix de l'ambiance : running hype plutôt que tech pure ou manga |
| Refonte « Piste » (28/11) | [Kill KM : refonte design](https://claude.ai/artifact/UAC2TTmKie9B4jki1Kisht) | Maquettes des écrans clés : connexion tartan, accueil, couloirs de piste, secteurs, secte. Base de la DA gardée pour Go Ippo |
| Go Ippo (30/11 et 01/12) | La préprod elle-même, et des captures dans [`captures/`](captures) : [entrée en vidéo](captures/entree-video.png), [questionnaire](captures/questionnaire.png), [mode sombre](captures/mode-sombre.png) | Passage au run club : page d'entrée plein écran, sorties, guide « Ton premier pas », mode sombre. **C'est la version développée** |

Les règles visuelles qui en sont sorties sont dans [`04-design-system.md`](04-design-system.md).

## Tests utilisateurs

### 1. Testeurs dans l'appli (29 et 30/11)

Le lien « Donner ton avis » (accueil, réglages) envoie un message dans la table `feedback`, lu par l'admin sur `/admin-avis`.

| Date | Écran | Avis | Ce qu'on a changé |
|---|---|---|---|
| 29/11 | Accueil | « Ce n'est pas clair du tout » (Bof) | Bloc « Pour bien démarrer » en 3 étapes, profil sans compteurs vides, puis retouches le 30/11 |
| 30/11 | Accueil | « Où finissent les messages ? » (Bug) | Fait (Go Ippo) : « Mes messages » sur l'accueil, avec les non-lus |

### 2. Audit de Claude contre les applis concurrentes (30/11, matin)

| Constat | Ce qu'on a changé |
|---|---|
| Un spectateur voyait toutes les courses à 0 km | Corrigé dans la base (migration 14), avec des tests |
| 20 tailles de texte, 11 arrondis, 8 couleurs de boutons | Échelle unique (voir [`04-design-system.md`](04-design-system.md)) |
| Rien pour revenir dans l'appli | Idées Strava reprises : « Il te manque X km pour détrôner… », carte de partage en story |

### 3. Geoffrey sur son téléphone Android (30/11)

| Ce qui coinçait | Ce qu'on a changé |
|---|---|
| Le haut de l'écran passait sous la barre du téléphone (heure, batterie) : bouton Retour impossible à toucher | Marges de sécurité sur tous les écrans |
| « SECTEURS » rétréci et collé à « COURSES » dans la barre du bas | 5 onglets de même largeur, même taille de texte |
| Page Secteurs vide sans ville choisie | Ouverture directe sur sa ville, classement complet qu'on fait défiler, recherche d'un coureur |
| Encadré « Pour bien démarrer » : étapes barrées incomprises, impossible à fermer | « ✓ FAIT » au lieu du barré, secte facultative, bloc qui se ferme |
| La page de secte obligeait à tout faire défiler | Onglets Disciples / Courses / Chat / Classement |
| La carte de partage ne marchait pas sur l'APK | Capture refaite avec l'outil recommandé par Expo |

### 4. Test en direct avec le formateur et la promo (30/11, après-midi)

Scénario : un inconnu installe l'appli, se connecte et découvre l'accueil, puis rejoint une secte. Sans aide.

| Ce que le test a montré | Gravité | Suite |
|---|---|---|
| Avant de s'inscrire, on ne sait pas ce qu'on va gagner : il manque une présentation (site vitrine, visuels, vidéo d'une minute) | Fort | Fait (Go Ippo) : page d'entrée en vidéo plein écran, un seul bouton, « Comment ça marche » en 3 étapes |
| Sur l'accueil, on ne sait pas avec qui on court ; « Course test Claude 2/6 » et la semaine vide ne parlent pas | Fort | Fait (Go Ippo) : « Avec toi : … » et la consigne « cours quand tu veux, chaque km s'ajoute à ton équipe » sur la carte de course ; guide « Ton premier pas » |
| Le mot « secte » n'est pas compris sans explication (le délire marche une fois expliqué) | Fort | Fait (Go Ippo) : vocabulaire de run club (club, capitaine, membre) |
| La barre de progression de la piste est trop discrète ; un petit coureur parlerait plus qu'un rond | Moyen | Fait (Go Ippo) : trace épaisse, numéros de couloir peints dans le sens de la course, « Jour X sur Y » et une phrase « ton équipe est 2e, à 3,2 km de l'équipe devant ». Pas de petit coureur (jugé kitsch) |
| Rejoindre une secte (demande, petit mot, membres, courses) : simple, ça marche | Positif | Rien |
| Peur d'être « le boulet » de son équipe ; une équipe de cracks contre des débutants, c'est plié d'avance | Moyen | Fait (Go Ippo) : tirage équilibré selon les km des 8 dernières semaines, « L'effort de la semaine » sur chaque course |
| Le créneau est libre : beaucoup d'applis individuelles, pas de compétition d'équipes sur les km | Positif | Confirme le brief |
| Méthode : interviewer de vrais coureurs (fréquence, seul ou en groupe, ce qui manque, la question de la baguette magique), lire les avis des concurrents sur les stores | Conseil | Prochaine étape après le démo day |

### 5. Tests croisés du J11

| Testeur | Scénario | Ce qui a coincé |
|---|---|---|
| *(à remplir le jour J)* | | |

### 6. Max, test complet de l'appli (01/12)

Max a parcouru toute l'appli et noté ce qui coinçait écran par écran. 15 retours, tous traités dans la nuit du 01/12 (détail et procédure de vérification : [`annexes/retours-max-01-12.md`](annexes/retours-max-01-12.md)).

| Ce qui coinçait | Ce qu'on a changé |
|---|---|
| Mode sombre : texte blanc sur blanc dans les puces | Couleurs des puces revues |
| « Entrée » ne validait pas la connexion | Corrigé |
| Boutons « Je viens » / « Pas cette fois » qui ne changeaient pas | « Annuler » et « J'ai changé d'avis » |
| Le « Bravo » n'apparaissait nulle part | Cloche en haut à droite (messages, sorties, demandes, défis, bravos) |
| Liste brute des membres, « inutile » | Chiffres du club en haut (km, membres, défis, rang), puis listes courtes qui défilent |
| « Envoyé » incompréhensible dans les défis | « Vous les défiez » / « Ils vous défient » |
| Un coureur pouvait demander à entrer dans plusieurs clubs | Une seule demande à la fois, avec « Annuler » |
| Ton à trouver | Décision : « bienveillant, mais compétitif » (couronne, « détrôner », chambrage gentil) |
| Idées : représenter sa ville, mode vacances | « La ville que tu représentes », mode « En déplacement » |

### 7. Audits automatiques et croisés (01 et 02/12)

| Audit | Résultat |
|---|---|
| Audit visuel page par page (Playwright, 4 comptes jury + visiteur, téléphone et ordinateur, 313 captures) | 7 problèmes trouvés et corrigés (voir [`06-tests.md`](06-tests.md)) |
| Audit croisé par Gemini sur le code, les docs et les captures | 5 corrections, 3 faux positifs écartés après vérification, idées produit mises dans « Plus tard » ([`annexes/audit-gemini.md`](annexes/audit-gemini.md)) |

### Avis négatifs des applis concurrentes (30/11, soir)

Ce que les gens reprochent à Strava, Nike Run Club, INTVL et aux clubs Strava, et ce que Go Ippo en fait (allure visible par soi seul, compétition expliquée « pour le fun », sorties rassurantes) : [`annexes/avis-concurrents.md`](annexes/avis-concurrents.md).

## Médias de la page d'entrée

Trois vidéos libres de droit (Pexels), réduites pour le web (de 15 à 34 Mo à moins de 1 Mo chacune, sans le son) dans [`app/public/media/`](../app/public/media). Elles ne sont chargées que sur le site web, pas dans l'appli Android.

| Fichier | Contenu | Usage |
|---|---|---|
| `premier-pas.mp4` (téléphone), `premier-pas-hd.mp4` (grand écran) | Caméra au ras d'une piste, un coureur arrive jusqu'à ce que sa chaussure se pose devant l'objectif (8 s) | Écran 1, **plein écran façon pub** : lue une fois, figée sur la chaussure, puis « Fais ton / premier pas. / Pas tout seul. » apparaissent ligne par ligne, et enfin le bouton. Filet : tout apparaît au bout de 9 s, ou tout de suite si la vidéo ne se lance pas ou si le mouvement réduit est demandé |
| `chacun-son-rythme.mp4` | Vue de drone, des coureurs chacun à son rythme sur la même route | Étape 2, en boucle |
| `ensemble.mp4` | Deux coureuses côte à côte sur une piste | Étape 3, en boucle |

Pourquoi cette page : au test du 30/11, un testeur ne savait pas où cliquer sur la première page. Un écran = un choix.
