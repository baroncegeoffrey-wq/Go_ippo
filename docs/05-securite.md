# 5. Sécurité · Go Ippo

> Étape 6 de la démarche. Toutes les règles d'accès sont vérifiées **dans la base** (RLS et fonctions Postgres), pas seulement dans l'écran. État au 30/11/2026, relevé directement dans la base de prod.

## Les rôles

| Rôle | Type | Où il est stocké | Ce qu'il permet |
|---|---|---|---|
| **Admin** | Global (toute l'appli) | `profiles.role = 'admin'` | Voir toutes les courses et tous les chats, lire les avis et les réponses au questionnaire, démarrer ou terminer une course pour la démo, modifier tout club |
| **Capitaine** (`gourou` dans le code) | Sur une entité : **un club** | `secte_members.role = 'gourou'` (jusqu'à 3 par club) | Accepter ou refuser les entrées, retirer un membre, nommer un co-capitaine, modifier ou dissoudre le club, **proposer et annuler des sorties**, fixer l'objectif du mois, défier un autre club |
| **Membre** (`disciple` dans le code) | Sur une entité : **un club** | `secte_members.role = 'disciple'` | Lire le chat du club, répondre aux sorties, dire bravo aux runs des autres membres, quitter |
| **Coureur d'une course** | Sur une entité : **une course** et **une équipe** | `participations` (`challenge_id`, `team_id`) | Lire le chat général de sa course et le chat de **son** équipe (jamais celui de l'équipe adverse), voir les runs de ses adversaires |
| Joueur | Par défaut | `profiles.role = 'user'` | Son profil, ses runs, rejoindre ou créer une course ouverte, fonder un club |
| Visiteur | Sans compte | aucun | La page d'entrée et le questionnaire (`submit_interview`), rien d'autre |

Le rôle admin ne se donne que dans la base. Un joueur ne peut pas modifier son propre rôle.

## Comptes de test

| Type | Email | Ce qu'il montre |
|---|---|---|
| Admin | `jury.admin@killkm.dev` | Bloc admin dans Réglages, page `/admin-avis`, boutons Démarrer / Terminer sur une course |
| Gourou | `jury.gourou@killkm.dev` | Co-gourou des Moines du Fractionné (en mission divine cette semaine) : demandes d'entrée, gestion des disciples |
| Disciple | `jury.disciple@killkm.dev` | Disciple des Moines du Fractionné : chat de secte, pas de bouton de gestion |
| Coureur sans secte | `jury.coureur@killkm.dev` | Rejoindre une secte, suivre les courses en spectateur |

Les mots de passe sont donnés avec le rendu, pas dans le repo. Comptes créés par [`supabase/seed/comptes_jury.sql`](../supabase/seed/comptes_jury.sql).

## RLS : table par table

RLS est **activée sur les 26 tables**. Règle générale : **lecture** par des politiques RLS, **écriture** par des fonctions de la base qui vérifient les droits. Il n'existe que 4 politiques d'écriture directe, toutes limitées à ses propres lignes.

| Table | Lecture | Écriture directe |
|---|---|---|
| `run_invites`, `run_invite_joins` | Aucune lecture directe : seulement `run_invites_near()` (ta ville, 48 h) | Aucune : `create_run_invite`, `toggle_run_invite`, `cancel_run_invite` |
| `profiles` | Tout le monde connecté (pseudo, photo) ; les perfs d'un profil secret passent par `get_profile()`, qui les masque | Sa propre ligne seulement, et pas la colonne `role` |
| `sectes`, `secte_members` | Tout le monde connecté (vitrine des sectes) | `sectes` : un gourou de la secte ou l'admin. Le reste par fonctions |
| `secte_join_requests` | Le demandeur, les gourous de la secte, l'admin | Par fonctions (`request_join_secte`, `answer_join_request`) |
| `challenges`, `teams`, `participations` | `can_see_challenge()` : courses ouvertes et missions divines pour tous ; battle royale pour les membres de la secte ; sinon les participants et l'admin | Par fonctions (`create_challenge`, `join_challenge`…) |
| `runs` | `shares_challenge()` : ses propres runs, ceux des coureurs avec qui on partage une course, et l'admin | **Aucune**. Uniquement par `sync_runs()`, qui contrôle tout (voir plus bas) |
| `channels`, `messages` | `can_read_channel()` : général de ses courses, **son** équipe, **sa** secte ; l'admin | `messages` : en son nom, dans un salon qu'on peut lire, jamais un faux message « run » |
| `mission_duels`, `mission_duel_players`, `mission_entries`, `mission_entry_players` | Les deux sectes concernées et l'admin | Par fonctions (`challenge_secte`, `register_mission`…) |
| `follows` | Les deux personnes concernées | Par fonctions (`follow_user`, `answer_follow`…) |
| `feedback` | Son propre avis ; tous pour l'admin | Son propre avis |
| `message_reports` | L'admin seulement | **Aucune** directe. Par `report_message` (seulement un message qu'on peut lire) ; l'admin le marque traité |
| `chat_words` | L'admin seulement | L'admin seulement. Sert au filtre `filter_message` (déclencheur sur `messages` : gros mots masqués ou refusés, numéros et emails refusés) |
| `club_goals` | Les membres du club, l'admin | **Aucune**. Par `set_club_goal` (capitaine, 10 à 10 000 km) |
| `interviews` | L'admin seulement | **Aucune**. Par `submit_interview`, ouverte aux visiteurs sans compte : réponses non vides, 6 000 caractères au plus, 30 réponses par minute au plus pour tout le site |
| `channel_reads`, `run_cheers` | Ses propres lignes seulement | **Aucune**. Par fonctions (`mark_channel_read`, `toggle_cheer`) |
| `outings`, `outing_rsvps` | Les membres du club de la sortie, et l'admin | **Aucune**. Par fonctions (`create_outing`, `answer_outing`, `cancel_outing`) |

**Les scores** (`team_scores`, `member_scores`) sont des vues en mode « droits de celui qui regarde ». Les totaux passent par `member_challenge_total()`, qui ne renvoie que des sommes, et seulement pour une course qu'on a le droit de voir. Un spectateur voit donc le score d'une course ouverte sans pouvoir lire les runs eux-mêmes.

**Fichiers (Storage)** : `chat-media` (photos du chat) est privé, lecture et envoi réservés aux membres du salon. `run-proofs` (captures de secours) : chacun dépose seulement dans son propre dossier, mais le seau est public en lecture.

## Les fonctions qui écrivent

Les 83 fonctions sensibles tournent avec les droits de la base (`security definer`), toutes avec un `search_path` fixé (vérifié le 30/11 : 0 sans). Chacune commence par vérifier **qui appelle** (`auth.uid()`, `is_admin()`, `is_gourou_of()`, `my_secte_id()`). Les nouvelles sont fermées aux visiteurs non connectés. Exemples :

| Fonction | Ce qu'elle vérifie |
|---|---|
| `create_run_invite` | Connecté, ville connue, départ dans les 48 h, 3 envies à venir maximum, pas de numéro ni d'email dans le lieu ou le mot |
| `toggle_run_invite` | Envie pas passée ni annulée, pas la tienne, et dans ta ville (sinon refus) |
| `cancel_run_invite` | Seul l'auteur annule |
| `sync_runs` | Seul chemin pour créer un run : connecté et en son nom, pas de doublon (même séance), deux séances qui se chevauchent = on garde la plus longue, 100 km max, pas dans le futur, saisie manuelle dans Health Connect refusée. Une contrainte en base refuse aussi plus de 24 km/h de moyenne et les distances ou durées nulles |
| `answer_join_request` | L'appelant est gourou de cette secte (ou admin) ; le demandeur n'a pas déjà rejoint une autre secte |
| `remove_secte_member`, `set_gourou` | L'appelant est gourou de la même secte ; un gourou ne se retire pas ; il reste toujours au moins un gourou ; 3 gourous maximum (contrainte en base) |
| `join_challenge` | Connecté, course en inscriptions, places restantes ; battle royale réservée aux membres de la secte ; mission divine seulement via le gourou |
| `start_challenge_now`, `end_challenge_now` | Admin uniquement |
| `secte_channel` | Renvoie le salon de **sa** secte, rien sans secte |
| `create_outing` | Capitaine du club ; date au moins 1 h dans le futur et au plus 60 jours ; distance entre 1 et 42,195 km. Inscrit le capitaine d'office et poste un message dans le chat du club |
| `answer_outing` | Membre du club de la sortie ; sortie prévue (pas annulée) et pas encore passée |
| `cancel_outing` | Capitaine du club ou admin |
| `delete_my_account` | Soi-même seulement ; un capitaine seul d'un club avec des membres doit d'abord nommer un autre capitaine |
| `set_home_city`, `set_away_city` | Soi-même ; ville tapée à la main, jamais de GPS ; déplacement 14 jours max |
| `city_outings`, `answer_guest_outing`, `set_outing_open` | Une sortie n'est visible des coureurs de passage que si son capitaine l'a ouverte ; ils voient le lieu et le nombre d'inscrits, jamais les noms |
| `club_member_stats` | Les membres de **son** club : km sur 30 jours et dernier run, jamais l'allure ni le lieu |
| `my_inbox`, `mark_channel_read` | Seulement les chats qu'on a le droit de lire (`can_read_channel`) |
| `toggle_cheer`, `club_recent_runs` | Bravo seulement sur le run d'un autre membre de **son** club ; le fil du club ne renvoie ni durée ni allure |
| `challenge_efforts` | Seulement pour une course qu'on a le droit de voir (`can_see_challenge`) ; renvoie des km et un rapport, pas de run |
| `launch_challenge` (tirage) | Lancée par la minuterie ou l'admin. Depuis le 30/11, tirage équilibré (voir [`01-brief.md`](01-brief.md)) |

## Tests de sécurité

- `supabase/tests/20_envie_de_courir.sql` (01/12) : 12/12 OK (48 h, numéro refusé, autre ville invisible, table fermée, refus sans compte).

Lancés sur la base de prod dans une transaction **annulée à la fin** (rien n'est modifié). Détail et commandes : [`06-tests.md`](06-tests.md).

| Fichier | Ce qu'il prouve | Résultat |
|---|---|---|
| [`10_battery.sql`](../supabase/tests/10_battery.sql) | 69 tests sur tout le jeu, dont les droits (un disciple ne gère pas, un joueur ne s'auto-promeut pas, l'adversaire ne lit pas mon chat d'équipe…) | 69/69 le 29/11 |
| [`11_social.sql`](../supabase/tests/11_social.sql) | Profil secret masqué, un tiers ne valide pas une demande d'abonnement, pas d'écriture directe dans `follows` | 14/14 le 30/11 |
| [`12_audit_30_11.sql`](../supabase/tests/12_audit_30_11.sql) | Un spectateur voit les scores mais pas les runs, chats de mission fermés, battle royale d'une autre secte invisible, appels refusés sans connexion | 16/16 le 30/11 |
| [`13_sectes_chat_classement.sql`](../supabase/tests/13_sectes_chat_classement.sql) | Chat de secte : un membre lit et écrit, une autre secte ni l'un ni l'autre, sans secte rien | 7/7 le 30/11 |

## Audit du 29/11

| Constat | Correction (migration 10, appliquée le 29/11) |
|---|---|
| Un run à vélo ou trafiqué pouvait passer | Refus au-delà de 24 km/h de moyenne et des distances ou durées nulles ; vérifié : aucun run existant ne bloque |
| Fichiers envoyés sans limite | Images uniquement (JPEG, PNG, WebP, HEIC), 8 Mo max, sur les deux seaux |
| Les 44 alertes « SECURITY DEFINER exécutable » de Supabase | Voulues : chaque fonction vérifie elle-même qui appelle |
| Un joueur peut-il changer son rôle ? | Non : il ne peut modifier que `pseudo`, `avatar_url`, `health_source`, `visibility` (droits par colonne, vérifié le 30/11) |

## Limites connues

- **Point de départ et allure des runs** (corrigé le 01/12, migration `vie_privee_runs`, test `16_vie_privee_runs.sql` 8/8) : la table `runs` garde le point de départ (pour trouver le quartier) et la durée, mais l'API ne les donne plus à personne, même aux coureurs d'une même course (droits par colonne). Le profil d'un autre ne renvoie ni allure ni durée.

| Limite | Pourquoi | Suite |
|---|---|---|
| Le seau `run-proofs` est public en lecture | Les captures servaient de preuve affichée dans le chat ; l'import par capture n'est plus proposé dans l'interface | Le passer en privé avec des liens signés |
| Une seule base pour la préprod et la prod | Le plan gratuit de Supabase est limité à 2 projets, déjà utilisés. La préprod (prévisualisation Netlify) parle à la même base que la prod | Projet séparé ou branches Supabase si le projet continue |
| « Leaked password protection » désactivée | Réglage Supabase à activer à la main (Authentication > Settings) | À faire par Geoffrey |
| Emails (mot de passe oublié) limités | Sans SMTP à soi, Supabase n'envoie qu'aux membres de l'équipe, 2 par heure | Brancher un SMTP avant d'ouvrir au public |
| Un run en double venant de 2 applis (Strava et Garmin pour la même sortie) | On dédoublonne par séance et on refuse les chevauchements, mais 2 applis peuvent décaler l'heure de quelques secondes | Surveiller |

## Attaques des tests croisés (J11)

À remplir par le camarade qui attaque l'appli avec la clé publique et un compte simple.

| # | Attaque tentée | Résultat | Correction |
|---|---|---|---|
| 1 | | | |
