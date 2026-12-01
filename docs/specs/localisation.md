# Spec · Localisation (ville de rattachement et mode en déplacement)

> Retour de Max (01/12) : on dit « près de chez toi » sans jamais demander où on est. **Décision de Geoffrey (01/12, 4h) : chaque coureur choisit la ville qu'il représente, chaque club la ville qu'il représente, et il y a un mode « En déplacement ».** Fait sur la branche `retours-max`, SQL dans `supabase/a-appliquer/` (pas encore appliqué).

## Fait (branche `retours-max`)

- Étape « Ta ville » dans « Ton premier pas » et champ « Ma ville » dans Réglages. Juste la ville, jamais d'adresse.
- Liste des clubs filtrée sur ta ville par défaut, recherche par nom **ou** par ville.
- « La ville que tu représentes » : étape de « Ton premier pas » et champ dans Réglages (`profiles.home_city`, `set_home_city`).
- « La ville que représente le club » : à la création du club et dans l'onglet Réglages du club, pour le capitaine (`sectes.city`). Sans ville choisie, on garde celle devinée depuis les runs des membres.
- Mode « En déplacement » (Réglages) : une ville pour 3, 7 ou 14 jours (`away_city`, `away_until`, `set_away_city`). Pendant ce temps : clubs, classement des clubs, Quartiers et courses ouvertes de cette ville ; bandeau sur l'accueil ; retour à la maison en un bouton ou tout seul à la date de fin.
- Courses ouvertes : elles prennent la ville du créateur (`challenges.city`, `set_challenge_city`) ; filtre « À ma ville / Partout ».
- Sorties ouvertes aux coureurs de passage : le capitaine coche l'option en créant la sortie (`outings.open_to_guests`) ; les coureurs en déplacement la voient (« Sorties ouvertes à Lyon ») et disent « Je viens » sans entrer dans le club (`city_outings`, `answer_guest_outing`).
- Les km ne changent pas : ils comptent toujours pour ton club, et pour le quartier où le run démarre.
- Tant que le SQL n'est pas appliqué, ces champs et blocs ne s'affichent pas : rien ne casse.

## Règles déjà décidées (rappel)

- Le secteur, c'est la ville ; Paris, Lyon, Marseille sont découpées en arrondissements.
- Le lieu d'un run, c'est son point de départ (pour Quartiers).

## Ce que la spec propose

| Sujet | Proposition |
|---|---|
| Ville de rattachement | Choisie à l'inscription, modifiable dans Réglages. Sert à : filtrer les clubs, les sorties et les courses ouvertes, et à dire « ta ville » dans les classements |
| Ville d'un club | Aujourd'hui devinée depuis les runs de ses membres (`secte_ranking`). Proposé : un champ `city` choisi par le capitaine à la création, la devinette en secours |
| Ville d'une course ouverte | Celle du créateur par défaut, modifiable. La liste des courses montre d'abord celles de ta ville |
| Mode « En déplacement » | Dans Réglages : « Je suis à Lyon jusqu'au 8/12 ». Pendant ce temps, l'app montre les clubs, sorties et courses de Lyon. Tu restes membre de ton club |
| Fin du mode | Automatique à la date choisie (14 jours max), retour à la ville de rattachement |

## Décisions prises par Claude (à valider)

1. **En déplacement, mes km comptent pour qui ?** Claude recommande : toujours pour ton club (c'est le principe « chacun court de son côté »), et pour le quartier où le run démarre (c'est déjà le cas). Rien à changer côté calcul.
2. **Découverte : carte ou recherche ?**

| | Carte interactive façon Airbnb | Recherche par ville + rayon |
|---|---|---|
| Effet démo | Fort | Moyen |
| Coût de dev | Élevé (librairie de carte web + Android, coordonnées des clubs) | Faible (déjà en partie fait) |
| Données nécessaires | Coordonnées précises des clubs et des sorties | Juste un nom de ville |
| Vie privée | Attention à ne pas montrer de points de départ de runs | Rien de sensible |

**Recommandation pour la V1 : recherche par ville** (déjà en place), la carte en V2 une fois que les clubs ont une ville propre.
3. Durée max du mode En déplacement : 14 jours ?
4. Faut-il un rayon (« clubs à moins de 10 km ») ? Il faudrait les coordonnées des villes : une table de communes (INSEE) suffit, pas besoin de GPS.
