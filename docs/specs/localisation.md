# Spec · Localisation (ville de rattachement et mode en déplacement)

> Retour de Max (01/12) : on dit « près de chez toi » sans jamais demander où on est, et ni les clubs ni les courses ouvertes n'ont de ville. **À trancher par Geoffrey.** Rédigé de nuit par Claude.

## Déjà fait cette nuit (branche `retours-max`)

- Étape « Ta ville » dans « Ton premier pas » et champ « Ma ville » dans Réglages. Juste la ville, jamais d'adresse.
- Liste des clubs filtrée sur ta ville par défaut, recherche par nom **ou** par ville.
- Base : colonnes `profiles.home_city` / `home_district` et fonction `set_home_city` dans `supabase/a-appliquer/` (**pas encore appliqué**). Tant que ce n'est pas appliqué, l'étape et le champ ne s'affichent pas.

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

## À trancher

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
