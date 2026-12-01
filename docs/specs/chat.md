# Spec · Le chat

> Retour de Max (01/12) : « soit tu fais un vrai chat, soit tu n'en fais pas ». C'est une feature à part entière, avec des risques (drague insistante, contenus déplacés). **V1 faite sur la branche `retours-max` (01/12, 4h)** : gros mots masqués à l'affichage, mentions `@pseudo` mises en valeur avec suggestions, bulle encadrée quand on te cite, bouton « Signaler », liste des messages signalés pour l'admin (Réglages > Admin). Côté base (SQL à appliquer) : filtre à l'envoi (numéros, emails et insultes refusés, gros mots masqués), table `message_reports`, suppression d'un message par l'admin. **Reste la V2** (messages privés, modération par le capitaine).

## Ce qui existe

Chat du club, chat d'équipe et chat général sur une course, « Mes messages » sur l'accueil avec les non-lus, notifications de messages non lus (cloche de l'accueil, ajoutée cette nuit).

## Deux versions

| | V1 minimale (avant d'ouvrir au public) | V2 complète |
|---|---|---|
| Canaux | Club, équipe d'une course, général d'une course (existe) | + messages privés, conversations à plusieurs |
| Mentions | `@pseudo` avec notification | idem |
| Non-lus | Pastilles (existe) | idem |
| Où | Page club, page course, accueil | + onglet Messages dans le profil (parler à quelqu'un hors club) |
| Modération | Mots bannis bloqués, mots sensibles masqués (`m***e`), bouton Signaler | + le capitaine peut masquer un message et exclure du chat |
| Sanction | Signalements traités par l'admin (page admin) | + blocage d'un utilisateur par n'importe qui |
| Charge estimée | 1 à 2 jours | 1 à 2 semaines |

## Base de données (V1)

| Ajout | Rôle |
|---|---|
| Table `message_reports` (message, auteur du signalement, motif, statut) | Signaler un message |
| Table `banned_words` (mot, niveau `bloque` / `masque`) | Liste tenue par l'admin |
| Trigger sur `messages` avant insertion | Bloque ou masque selon la liste |
| Colonne `mentions uuid[]` sur `messages` | Notifier les personnes citées |

Le temps réel passe déjà par Supabase Realtime, rien à changer.

## Règles de modération proposées

- Bloqué : insultes graves, propos haineux, contenus sexuels explicites, numéros de téléphone et adresses (protège aussi des rencontres non voulues).
- Masqué avec astérisques : gros mots courants.
- 3 signalements sur un même message : masqué en attendant l'admin.
- Messages privés (V2) : seulement entre personnes qui se suivent, ou membres d'un même club. Bouton « Bloquer » toujours visible.

## Ce qu'il faut écrire dans les CGU

- Le chat est modéré automatiquement et par signalement ; les messages signalés sont lus par l'équipe.
- Interdits : harcèlement, propos haineux, contenus sexuels, drague insistante après un refus, partage de coordonnées d'autrui.
- Sanctions : message supprimé, compte suspendu, compte supprimé.
- Go Ippo n'est pas responsable des rencontres hors appli ; conseils de sécurité pour les sorties (lieu public, de jour).

**À faire relire par un juriste** : la responsabilité d'hébergeur (LCEN), le traitement des signalements (DSA pour les plateformes), la durée de conservation des messages.

## À trancher

1. V1 avant d'ouvrir l'app au public, V2 plus tard ? (recommandation de Claude)
2. Messages privés : entre abonnés seulement, ou entre membres d'un même club aussi ?
3. Le capitaine modère-t-il son club, ou seulement l'admin ?
