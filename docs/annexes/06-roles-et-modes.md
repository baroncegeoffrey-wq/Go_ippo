# 06 · Rôles, sectes et modes de course : Go Ippo (ex-Kill KM)

> v0.1 (27/11/2026). Les points **[À valider]** sont des choix par défaut, à confirmer.

## 1. Les rôles

| Rôle | Qui | Portée |
|---|---|---|
| **Admin** | Geoffrey | Toute l'app. Rôle global stocké dans `profiles.role` |
| **Gourou** | Le créateur d'une secte (ou celui à qui il l'a transmise) | Sa secte uniquement. Rôle stocké dans `secte_members.role` |
| **Disciple** | Tout utilisateur. Membre d'une secte ou non | Lui-même |

- Tout le monde peut devenir gourou : il suffit de créer une secte.
- Un utilisateur appartient à **une seule secte à la fois** **[À valider]**.
- Une secte a toujours **exactement un gourou**.

## 2. Les sectes

Une secte, c'est un club permanent : un nom, une description, un logo, un gourou et des disciples.

| Action | Comment |
|---|---|
| Créer | N'importe quel disciple sans secte. Il devient gourou |
| Entrer | Avec le code d'invitation de la secte, ou ajouté directement par le gourou (recherche par pseudo) |
| Retirer un membre | Le gourou (ou l'admin) |
| Quitter | Un disciple quitte quand il veut. Le gourou doit d'abord transmettre son rôle ou dissoudre la secte |
| Dissoudre | Le gourou ou l'admin. Les courses en cours continuent |

## 3. Les 3 modes de course

| | **Course ouverte** | **Battle royale divine** | **Mission divine** |
|---|---|---|---|
| Pour qui | Tout le monde, avec ou sans secte | Les membres d'une secte, entre eux | Secte contre secte |
| Créée par | N'importe quel joueur | Le gourou | Le gourou inscrit sa secte, l'app fait les duels |
| Quand | Date de départ choisie par le créateur | Date de départ choisie par le gourou | **Chaque lundi 00:00**, pour 7 jours |
| Durée | 3 à 7 jours | 3 à 7 jours | 7 jours (lundi au dimanche) |
| Équipes | 2 équipes de 3, 4 ou 5 | 2 équipes ou plus, de 3 à 5 | 1 équipe = 1 secte, avec le même nombre de coureurs de chaque côté |
| Composition | Tirage au sort au départ | Tirage au sort au départ | Le gourou choisit ses 3 à 5 coureurs |
| Trouver la course | Page "Rechercher une course" | Page "Ma secte" | Automatique |

### Course ouverte (mode sans secte)

1. Le joueur ouvre **Rechercher une course** et choisit ses filtres : taille d'équipe (3, 4, 5) et durée (3 à 7 jours).
2. L'app affiche les **courses en attente de joueurs** qui correspondent : places restantes, date de départ.
3. Il en rejoint une. S'il n'y en a aucune, il en **crée une** avec ces paramètres et une date de départ. Les joueurs suivants la trouveront dans leur recherche.
4. Quand toutes les places sont prises, la course n'apparaît plus dans les recherches.
5. À la date de départ : tirage au sort des équipes, et c'est parti.

### Battle royale divine

Le gourou crée une course réservée à sa secte : nom, taille des équipes, nombre d'équipes, durée, date de départ. Les membres s'inscrivent depuis "Ma secte". Tirage au sort au départ.

### Mission divine

1. Avant le lundi 00:00, le gourou **engage sa secte** : il choisit 3 à 5 coureurs parmi ses membres.
2. Le lundi 00:00, l'app forme des duels au hasard entre sectes engagées **avec le même nombre de coureurs** (3 contre 3, 4 contre 4, 5 contre 5).
3. Une secte sans adversaire est prévenue et reste engagée pour le lundi suivant **[À valider]**.
4. Chaque équipe porte le nom et la couleur de sa secte.

## 4. Règles communes à tous les modes

| Règle | Détail |
|---|---|
| Ce qui compte | Les runs Health Connect de type course à pied, commencés pendant la course |
| Score d'équipe | Total des km de ses coureurs |
| Joueurs minimum au départ | 2 équipes de 3, soit 6 joueurs. Sinon la course est annulée |
| Équipes incomplètes au départ | Rééquilibrées (1 joueur d'écart max) |
| Plusieurs courses en même temps | Autorisé : un même run compte pour toutes les courses en cours du joueur (ex : une mission divine + une course ouverte) |
| Chats | Un chat général par course + un chat par équipe |

## 5. Matrice des droits

| Action | Admin | Gourou | Disciple |
|---|---|---|---|
| Créer une secte | ✓ | (en a déjà une) | ✓, il devient gourou |
| Modifier la secte (nom, description, logo) | ✓ | ✓ la sienne | ✗ |
| Ajouter un membre | ✓ | ✓ la sienne | ✗ |
| Retirer un membre | ✓ | ✓ la sienne | ✗ |
| Rejoindre une secte avec un code | | | ✓ s'il n'en a pas |
| Quitter sa secte | | ✗ (transmettre ou dissoudre d'abord) | ✓ |
| Transmettre le rôle de gourou | ✓ | ✓ | ✗ |
| Dissoudre une secte | ✓ toutes | ✓ la sienne | ✗ |
| Créer une battle royale divine | ✓ | ✓ sa secte | ✗ |
| Engager sa secte en mission divine | ✓ | ✓ | ✗ |
| Créer une course ouverte | ✓ | ✓ | ✓ |
| Rechercher / rejoindre une course ouverte | ✓ | ✓ | ✓ |
| Rejoindre une battle royale | | ✓ | ✓ membres de la secte |
| Écrire dans un chat | ✓ dans ses courses | ✓ dans ses courses | ✓ dans ses courses |
| Voir le chat de l'équipe adverse | ✗ | ✗ | ✗ |
| Lancer / terminer une course de force (démo) | ✓ | ✗ | ✗ |
| Nommer un admin | Via la base uniquement | ✗ | ✗ |
