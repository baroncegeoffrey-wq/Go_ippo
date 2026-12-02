# Journal · Go Ippo (ex-Kill KM)

> Mis à jour par chaque chantier à la fin de chaque tâche. Lu par le chef de projet chaque matin.

## État des chantiers

| Chantier | Responsable | Jour | Dernière tâche faite | En cours | Bloqué par |
|---|---|---|---|---|---|
| Back | Geoffrey | J2 | Schéma v2 (sectes, rôles, 3 modes) testé en local et **déployé sur Supabase Kill Km** | Correctifs au fil du front | |
| Front | Geoffrey | J0 | | | Attend l'URL Supabase (Back J1) |
| Santé | Geoffrey | J2 | APK Android compilé (GitHub Actions) | Test terrain Health Connect sur téléphone (`docs/test-android.md`) | Geoffrey (téléphone) |

## Test E2E du 27/11 (site en ligne, compte admin + 6 joueurs de test)

| Parcours | Résultat |
|---|---|
| Créer une course ouverte, 5 joueurs rejoignent, lancement admin, tirage 3v3 | ✓ |
| Chat d'équipe (envoi + temps réel) | ✓ |
| Run d'un coéquipier : score en direct + message auto dans le chat de son équipe uniquement | ✓ |
| Run commencé avant le départ : ne compte pas | ✓ (règle respectée) |
| Secte : 3 demandes d'entrée, 2 acceptées, 1 refusée | ✓ |
| Défi secte contre secte, acceptation adverse, formation des missions, affichage accueil | ✓ |
| Fin de course, écran de victoire | ✓ |
| Création battle royale | ✓ |
| Lecture GPX (course acceptée 4,62 km, vélo refusé, fichier vide refusé) | ✓ (test local) |
| Import GPX / capture / photo du chat dans le navigateur | Non testé à distance (sélecteur de fichier) : à tester à la main |

Corrigé : run démo daté dans le passé, liste "Mes runs" pas rafraîchie, noms d'équipe mal accordés ("Météores Bleues"), avertissement battle royale si moins de 6 membres.

## Demandes entre chantiers

| Date | De | À | Demande | Statut |
|---|---|---|---|---|
| | | | | |

## Décisions du chef de projet

| Date | Décision |
|---|---|
| 26/11 | Android uniquement pour le rendu. Chat d'équipe texte + photo, chat général texte |
| 26/11 | Health Connect comme source des km. Strava / Garmin API écartés |
| 27/11 | Rôles admin / gourou / disciple, sectes, 3 modes : course ouverte, battle royale divine, mission divine du lundi. Durée 3 à 7 j, date de départ choisie. Tout est codé pour le rendu |
| 27/11 | Choix par défaut à valider : 1 secte max par joueur, secte sans adversaire reportée au lundi suivant |
| 01/12 | Deux bases Supabase : la préprod (`uscchgrbobwcuqealzkk`) sert les prévisualisations Netlify, la prod reste sur `iipuoyedjdotnlfulbmk`. Toute migration passe d'abord par la préprod (voir `docs/07-mise-en-ligne.md`) |
| 26/11 | Geoffrey seul pour l'instant. Ordre : Back, puis Santé, puis Front. Nico et le dev front en renfort plus tard |

## Plus tard (hors rendu)

- Rappel la veille d'une sortie (notification), conseils de sécurité pour les sorties (lieu public, de jour)
- Carte des clubs et des sorties

- **Classement des sectes** (précision de Geoffrey le 30/11) : le classement reste sur **30 jours glissants**, mais on garde et on affiche aussi le **total de km depuis la création de la secte**. À faire lors d'une prochaine passe, pas tout de suite.

- iOS (Apple Santé + compte Apple Developer)
- Vidéo et vocaux dans les chats
- Synchro en arrière-plan, notifications
- Révélation animée des équipes, historique des défis
- Clubs vs clubs

## 27/11 soir : données, tests, design

- Données de démo en base : 20 coureurs (@killkm.dev, sans mot de passe), 4 sectes (Fils du Bitume, Ordre du Dernier Kilomètre, Moines du Fractionné, Meute de Montsouris), 312 runs sur 8 semaines, 2 missions en cours, 3 courses ouvertes, 1 battle royale, 1 course terminée, un défi des Moines reçu par Clan Clan Qlan, 2 demandes d'entrée. Script : `supabase/seed/demo.sql`.
- Batterie de 69 tests fonction par fonction (`supabase/tests/gen_battery.py` → `10_battery.sql`), passée en local et sur la vraie base en transaction annulée : 69/69.
- Design : fond quadrillé, rails défilants sur les côtés (grand écran), 2 colonnes au-dessus de 980 px, bandeaux défilants, effets au survol (ombre d'encre), apparition des pages, barres de score animées.
- Univers de secte : 8 univers liés aux couleurs (nom, devise, emblème, motif) dans `app/src/lib/universes.ts`. Bannière de secte, choix en cartes avec aperçu, emblèmes dans les classements.
- Connexion Google : bouton prêt, trigger qui prend le prénom et la photo Google. **À activer côté Google Cloud + Supabase (Geoffrey).**

## 27/11 soir (2) : profils, abonnements, Divinités du secteur

- Profil coureur `/profil/[id]` : bannière thermique, titres, stats, graphiques, derniers runs. Profil public ou secret (réglage dans Compte).
- Abonnements : direct si public, demande à accepter si secret. Demandes, abonnés et recherche de coureurs dans Compte.
- Pseudos cliquables : demandes d'entrée en secte, membres, coureurs d'une course.
- Onglet **Secteurs** : Divinité de chaque quartier et de chaque ville (plus de km sur 30 jours, au point de départ).
- Lieu du run : trouvé automatiquement depuis le GPX, tapé à la main pour une capture.
- Tests : `supabase/tests/11_social.sql`, 14/14 sur la vraie base (transaction annulée). Données démo : `supabase/seed/demo_social.sql` (runs localisés, Inès, Bastien et Aïcha en secret, abonnements).

## 27/11 soir (3) : app Android + Health Connect

- Module `app/src/health/` : Health Connect (Android) lit les séances de course (Strava, Garmin Connect, Samsung Health…) et les envoie à `sync_runs`. Version web vide (le site garde GPX + capture).
- Synchro automatique à l'ouverture de l'app et à chaque retour dedans (5 min mini entre deux), plus un bouton « Synchroniser ».
- APK fabriqué par GitHub Actions (`.github/workflows/android-apk.yml`), sans compte Expo. Il faut 2 secrets dans le dépôt : `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_KEY`.
- Page de connexion : dégradé thermique plein écran, sans les bandes latérales.
- Couleurs de secte : une composition thermique différente par couleur.

## 27/11 soir (4) : reprise, local, APK

- Local : `app/.env` créé (copie de `.env.example`), `npm install`, `npx tsc --noEmit` OK, `npx expo start --web` sur http://localhost:8081.
- Vérifié dans le navigateur : page de connexion (téléphone, 950 px, 1440 px), garde de sécurité (`/secteurs` non connecté renvoie vers `/login`), aucune erreur console. **Pas vérifié** (connexion requise) : accueil, Courses, Secteurs, Secte, Compte, profil coureur.
- Corrigé : titre de la page de connexion coupé au milieu des mots entre 900 et 1100 px de large.
- Pas de Java ni de SDK Android sur le PC : APK fabriqué par GitHub Actions.
  - Les secrets du dépôt n'existent pas : le workflow reprend maintenant `app/.env.example` (valeurs publiques) quand ils manquent.
  - Le bouton « Run workflow » n'existe que quand le fichier est sur `main` : on déclenche en poussant une étiquette `apk-…` depuis `dev` (`git tag apk-AAAA-MM-JJ && git push origin apk-AAAA-MM-JJ`).
  - 1er build échoué : les modules Expo 58 exigent `compileSdkVersion` 37. Corrigé dans `app/app.json` (cible toujours 36).
  - 2e build OK. APK téléchargé dans `apk/app-release.apk` (33 Mo, ignoré par git), aussi dans GitHub > Actions > run « APK Android » > Artifacts (30 jours).
- Guide pas à pas du test réel : `docs/test-android.md`.

## 28/11 : refonte design "Piste" (branche `piste`, pas encore dans `dev` ni `main`)

- Maquettes de référence : page Design claude.ai « Kill KM : refonte design », rangée « V2 Piste : running hype, tartan et kaki ».
- Codé sur la branche **`piste`** (partie de `dev`). `dev` reste sur l'ancien design pour la démo tant que Geoffrey n'a pas tranché.
- Thème : crème `#EEEDE8`, encre `#1C1C1A`, rouge tartan `#C7432C`, kaki `#5E6B43`. Polices Archivo (étirée, très grasse) et Instrument Serif (phrases d'ambiance). Motif tartan en bandes biaisées.
- Kit commun (`ui.tsx`, `NavBar`, `Scoreboard`, `Charts`, `SecteUniverse`, `HealthSync`) refait : tous les écrans basculent, y compris course et réglages.
- Écrans refaits d'après les maquettes : connexion (tartan rouge), accueil (km de la semaine en géant, courses en couloirs de piste), Courses (onglets, dossards), Secteurs (carte de chaleur des quartiers + divinité), Secte (bannière tartan, demandes, disciples, bloc Mission divine), Profil, Ajouter un run.
- Onglet du bas « Compte » devenu « Profil » (ton profil public) ; les réglages sont derrière la roue crantée du profil.
- Couleurs de secte : la valeur en base ne change pas, l'écran la traduit en ton Piste (ex : Citron → kaki, Soleil → tartan).
- Vérifié dans le navigateur (téléphone 375 px et ordinateur 1280 px) avec de fausses données locales, pas avec la vraie base.
- La photo « Run de la semaine » de la maquette n'existe pas (pas de données).

## 29/11 soir : Piste sur Android, prévisualisation, APK Piste

- Polices sur Android : Archivo (6 graisses), Archivo Expanded (titres pré-étirés, 4 graisses) et Instrument Serif embarquées dans l'APK via le plugin `expo-font` (`app/app.json`, fichiers dans `app/assets/fonts/`, tirés de la police variable officielle Google Fonts, licence OFL). `theme.ts` : noms de police web ou Android selon la plateforme.
- Vérifié : `tsc` OK, `expo prebuild` Android génère bien les 3 familles et les enregistre au démarrage. **Pas vérifié sur un vrai téléphone.**
- Pull request `piste` → `main` ouverte pour la **prévisualisation Netlify gratuite**. Ne pas la merger tant que Geoffrey n'a pas validé : `main` = site officiel.
- APK Piste : le workflow se lance aussi à chaque push sur `piste` qui touche `app/` (les étiquettes ne passent pas depuis Claude en ligne). Résultat dans GitHub > Actions > « APK Android » > Artifacts. L'APK du 27/11 (ancien design) reste dispo pour la démo.

## 29/11, 22h40 : premier test sur un vrai téléphone (APK Piste)

- **Validé par Geoffrey sur son Android** : connexion, polices Piste (Archivo étirée + Instrument Serif), Health Connect connecté, runs Strava remontés tout seuls (4 runs, 13,0 km cette semaine, 27 km au total), bouton Synchroniser OK.
- Bugs vus dans la vidéo et corrigés :
  - Profil, « Derniers runs » affichait « undefined NaN » : `new Date(x.toLocaleString(...))` ne marche pas sous Hermes (Android). Nouveau `parisWall()` dans `lib/format.ts` (Intl.formatToParts), utilisé aussi par `parisMidnightIn` / `nextMondayParis` (dates de départ des courses, même bug latent).
  - Barre du bas : « SECTEURS » se coupait sur 2 lignes. Libellés sur 1 ligne, taille réduite si besoin.
  - Secte : les prénoms se coupaient (« Meh / di ») à côté des boutons. Le prénom garde sa largeur, les boutons passent dessous si besoin.
  - « km. » tout seul sur sa ligne dans le slogan : espace insécable.
- Nouvel APK fabriqué automatiquement par ce push.

## 29/11, 23h : audit complet (sécurité, boutons, parcours) + avis testeurs

**Sécurité (base)**
- OK : RLS active sur les 15 tables. Un joueur ne peut modifier que pseudo, avatar, source santé et visibilité de son profil (pas son rôle). Les fonctions admin vérifient `is_admin()`. Les runs ne s'insèrent que par `sync_runs` (doublons, chevauchements, 100 km max, pas dans le futur, saisie manuelle Health Connect refusée).
- Les 44 alertes « SECURITY DEFINER exécutable » de Supabase sont voulues : chaque fonction vérifie elle-même qui appelle.
- Migration `20261129000010_audit_securite_avis.sql` **appliquée en prod le 29/11 à 23h57** (accord de Geoffrey) :
  - les runs à plus de 24 km/h de moyenne, à distance ou durée nulle, sont refusés (anti-vélo / anti-triche) ; vérifié : aucun run existant ne bloque ;
  - les fichiers envoyés (captures, photos du chat) : images uniquement, 8 Mo max (avant : n'importe quel fichier, sans limite, et le seau des captures est public) ;
  - table `feedback` pour les avis des testeurs (chacun écrit les siens, l'admin lit tout).
- À faire par Geoffrey dans Supabase : Authentication > Settings, activer « Leaked password protection ».

**Front**
- Confirmation en 2 appuis sur ce qui ne se défait pas : dissoudre / quitter la secte, retirer un membre, passer gourou, refuser une demande, quitter une course, terminer une course (admin), se déconnecter.
- Nouvel écran `/avis` (humeur + message, plateforme notée) ; accès depuis l'accueil (« Tu testes Kill KM ? ») et les Réglages.
- Réglages (`/compte`) allégé : pseudo, visibilité et abonnements, avis, admin, déconnexion. Les stats en double (ancien style) sont retirées, elles sont sur le Profil.
- Connexion : bouton Google caché tant que `EXPO_PUBLIC_GOOGLE` ne vaut pas 1 (il menait à une erreur).
- Accueil : « Pour commencer / Ma secte » remplacé par « Pas encore de secte » seulement si tu n'en as pas.
- Page course : « 6 joueurs minimum » remplacé par le vrai minimum (2 équipes complètes), textes sans « · » ni « → ».
- Chat : boutons photo et envoi lisibles par les lecteurs d'écran.
- Vérifié : `tsc` OK, export web OK. Pas pu tester connecté (pas de compte de test avec mot de passe) : à passer à la main.

**Plus tard (repéré, hors rendu)** : mot de passe oublié, onglet admin pour lire les avis (en attendant : Supabase > Table Editor > feedback). Note : les comptes sont confirmés automatiquement à l'inscription, pas d'email à valider.

## 30/11, 0h30 : test complet sur la prévisualisation (2 comptes de test)

- Prévisualisation rendue **publique** (Netlify > Visitor access > Deploy Preview : Public) pour les testeurs externes. Le site officiel n'a pas bougé.
- **Barre « Netlify Drawer » désactivée** sur les prévisualisations : sa fenêtre transparente bloquait les clics sur la barre d'onglets du bas (testé : plus aucun iframe).
- Comptes de test (mots de passe non stockés dans le repo) : `testeur1.killkm@example.com` (« Testeur Un »), `testeur2.killkm@example.com` (« Testeur Deux »).
- **Testé et OK** : inscription (compte actif tout de suite), connexion, déconnexion (double confirmation), accueil, prendre un dossard, quitter une course (double confirmation), fonder une secte, recherche de secte, demande d'entrée puis acceptation par le gourou, dissoudre la secte (double confirmation, secte de test supprimée), profil, réglages, recherche de coureur, suivre / ne plus suivre, Secteurs, écran Avis (avis bien enregistré dans `feedback`), barre d'onglets, version ordinateur.
- **Testé en base** : un run à 40 km/h est refusé, une course normale passe (transaction annulée, rien n'est resté).
- Corrigé après test :
  - les messages vides passaient tout en minuscules (« …l'instant. trouve un couloir ») ;
  - Courses : le filtre Durée est remonté au-dessus de la liste (il était sous les courses sur téléphone) ;
  - page course : retour au vrai minimum, **6 joueurs (2 équipes de 3)** quel que soit le format (vérifié dans `launch_challenge`) ;
  - Réglages : bouton « Voir mon profil » en double retiré, textes abonnés / suivis en français normal ;
  - boutons, filtres et onglets lisibles par les lecteurs d'écran.
- Pas testé : import GPX et capture d'écran (envoi de fichier), chat d'une course en cours, battle royale et mission divine (il faut 6 membres).
- Premier avis réel reçu (Geoffrey, accueil) : « Ce n'est pas clair du tout » → à préciser.
- Plus tard : message facultatif quand on demande à entrer dans une secte (la base le prévoit, l'écran ne le propose pas).

## 30/11, 0h20 : « je crée une course, elle n'apparaît pas »

- Cause 1 : `search_open_challenges` exclut les courses où l'on est déjà inscrit (`not is_participant`). Le créateur étant inscrit d'office, sa course n'apparaissait jamais dans sa liste Courses. → Nouvelle section **« Tes courses en attente »** en haut de Courses (joueurs inscrits, dossards, combien il en manque pour atteindre 6, bouton Voir la course).
- Cause 2 : les 4 courses créées par Geoffrey le 29/11 vers minuit ont été **annulées quelques secondes après leur création** : le bouton admin « Lancer maintenant » avance le départ à maintenant, et avec 1 joueur sur 6 minimum, `launch_challenge` annule la course. → Bouton renommé « Forcer le départ maintenant », avec un texte qui dit qu'une course publiée apparaît déjà, et une confirmation qui prévient « N joueurs sur 6 min : elle sera ANNULÉE ».
- Nom par défaut d'une course : « Course 3 contre 3, 7 jours » (sans « · »).

## 30/11, 0h45 : Secteurs réorganisé (retour de Geoffrey)

- Ordre : **classement noir d'abord** (divinité + top 5), puis la carte de chaleur, puis les 5 villes les plus en feu.
- **Choix de la ville en bas d'écran**, au-dessus des onglets (à portée de pouce), au lieu d'un mélange de toutes les villes. Ville par défaut : celle où tu cours, sinon la plus chaude.
- **Carte de chaleur seulement si la ville a plusieurs quartiers** (Gentilly n'en a qu'un : pas de carte), avec une phrase qui explique la carte.
- En bas : **« Divinités des villes »** + phrase rouge « Les 5 villes les plus en feu ces 30 jours », chaque ville avec sa case de chaleur, ses km cumulés et sa divinité. Toucher une ville la sélectionne.
- 0h55, suite du retour : **par défaut on voit tout** (toutes les villes, tous les quartiers, le plus chaud en premier). Le choix de ville en bas est remplacé par une **barre de recherche** (sans accents ni majuscules) : on tape, les villes correspondantes s'affichent au-dessus, on touche, ça filtre ; la **croix** remet tout. Pensé pour des centaines de villes.

## 30/11, 1h : Profil, boutons unifiés

- **Secteurs : mis de côté, à refaire ensemble à la prochaine session** (Geoffrey). La version actuelle (tout par défaut + recherche de ville en bas) reste en attendant.
- Profil :
  - doublon corrigé : l'écran ajoutait « Divinité » devant un libellé qui le contenait déjà (« Divinité Divinité · 15e arr. »), et une ville d'un seul quartier (Gentilly, Vincennes) donnait deux fois le même titre. Maintenant : « Divinité du 15e arr. », « Divinité de Paris » ;
  - en haut : **km aujourd'hui / cette semaine / ce mois-ci** (nouvelle fonction `user_period_km`, migration `20261130000011`, appliquée en prod, mêmes droits que les perfs), puis une ligne « km au total, courses, victoires » ;
  - **7 derniers runs**, puis « Voir tous les runs » (tes 50 derniers sur ton profil, les 12 partagés sur celui d'un autre).
- Boutons unifiés (`components/ui.tsx`) : un seul jeu d'**icônes SVG** (retour, réglages, plus, croix) à la place des caractères ← ⚙ + × ; **`BackButton`** identique sur toutes les pages (course, profil d'un autre, réglages, avis, ajouter un run) ; **`IconButton`** rond de 44 px ; petits boutons ramenés à 36 px de haut pour ne plus écraser le texte d'à côté.

## 30/11, 1h40 : page Secte refaite (retours de Geoffrey)

- **Données de démo** : 64 coureurs de plus (`supabase/seed/demo_sectes_15.sql`, comptes `*.d2@killkm.dev` sans mot de passe, 2 à 4 runs chacun) : **15 membres dans chaque secte**, **10 demandes d'entrée** chez Clan Clan Qlan.
- Listes longues : **5 premiers puis « Afficher les X autres »** (demandes d'entrée, disciples, liste des sectes, membres d'une secte).
- **Mission divine** et **Battle royale** : une cartouche qui explique (rouge / kaki), puis un bouton « + Préparer une mission divine » / « + Lancer une battle royale divine » qui ouvre le formulaire (fermable). **Battle royale grisée sous 6 membres**, avec la raison.
- Mission : **recherche** dans les coureurs de la secte (choisis d'abord, 8 résultats max) et dans les sectes à défier (6 max). Pensé pour des sectes de 100 membres.
- Historique : défis reçus à traiter toujours affichés ; puis **les 3 derniers défis** et **les 3 dernières courses** de la secte, **statut en couleur** (`StatusBadge` : En attente, Accepté, En cours, Refusé / Annulée en rouge sombre). Une course annulée a un cadre rouge et la raison écrite.
- **Plus de pastilles de couleur** sur les cartes (supprimées dans `Card`, donc partout).
- **Réglages de la secte** (roue sous la bannière, nouvel écran `/secte-reglages`) : nom, devise, couleur avec aperçu, puis zone dangereuse (dissoudre pour le gourou, quitter pour un disciple).
- **Nom d'une secte = lien** vers sa page publique (nouvel écran `/secte/[id]` : bannière, gourou, membres, 3 dernières courses, « Demander à entrer »). Liens depuis la liste des sectes, les défis, et le « Gourou / Disciple de … » du profil.
- Boutons : « Voir ses perfs » et « Ajouter » (profil) deviennent de vrais boutons (même typo : majuscules, gras).
- Règle de la mission divine **confirmée par Geoffrey** (30/11) : on prépare le défi pendant la semaine, la mission part le lundi à minuit si les conditions sont réunies. Pas de changement côté base.

## 30/11, 2h : Secte, deuxième passe (retours de Geoffrey en direct)

- Roue des réglages **dans la bannière, en bas à droite** (bouton clair sur fond foncé).
- Cartouches **« MISSION / DIVINE »** et **« BATTLE ROYALE / DIVINE »** : titre sur 2 lignes, même DA, bouton **« + » en haut à droite** qui ouvre le formulaire (devient une croix pour fermer). Battle royale : « + » grisé sous 6 membres.
- Choix des coureurs et de la secte à défier : **plus de noms affichés d'office**. En touchant la recherche, une **liste déroulante** s'ouvre (coureurs de A à Z ; sectes **de ta ville d'abord**, puis les plus actives, avec ville, membres et km), et se filtre en tapant. Les choix apparaissent en puces (× pour retirer).
- Nouvelle fonction `sectes_for_mission()` (migration `20261130000012`, appliquée en prod, lecture seule) : ville d'une secte = ville où ses membres courent le plus (90 jours), ta ville = celle où tu cours le plus.
- Cartes de défi : titre = **nom de la secte (lien)**, + badge **« Reçu » / « Envoyé »** à côté du statut.
- « Dernières courses de la secte » devient **« Dernières battles royales »**.
- « Veulent entrer » : **3 visibles**, le reste dans « Afficher les X autres ».
- « Voir ses perfs » : **lien texte** (nouveau `TextLink`), plus un gros bouton.

## 30/11, 2h30 : Profil et Secte, troisième passe

- « Voir ses perfs » : texte orange (`C.orange`), petit, sans bouton.
- Profil : 4 compteurs (aujourd'hui, semaine, mois, **total**), palmarès en grand (courses jouées, victoires), graphique à onglets **Semaine / Mois / Année** (janvier à décembre).
- Secte : section **Gourous** à part (jusqu'à 3), « Nommer gourou » / « Rendre disciple ». Les gourous ne sont plus dans la liste des disciples.
- Listes longues (disciples, demandes) dans une **boîte qui défile**, la suite se charge en descendant (`ScrollList`).
- Migration `20261130000013` (co-gourous + stats profil) **appliquée en prod** (go de Geoffrey, 30/11 1h52).

## 30/11, 2h10 : boutons harmonisés + recherche disciples

- **Règle unique des boutons** (kit `ui.tsx`, `BTN_TEXT`) : Archivo gras 800, majuscules, 13 px, 44 px de haut. Vaut pour boutons, puces, onglets, bouton retour. `small` ne rapetisse plus, il rend juste le bouton un peu moins large.
- Réglages : les abonnements deviennent des puces, « Voir le profil » devient un lien orange.
- Secte (page de gestion et page publique) : barre « Chercher un disciple… » dès 6 disciples (`SearchField`, partagé avec les listes de la mission).

## 30/11, 10h-12h : audit + toutes les corrections (branche `piste`)

**Démo du 1er décembre**
- Plus aucune course en cours ce lundi matin (missions de démo finies dimanche, mission Clan Clan Qlan vs Moines terminée par erreur à 00:05). Script **`supabase/seed/demo_semaine.sql`** (à relancer chaque lundi avant une démo, ne touche qu'aux comptes `@killkm.dev`) : mission Clan Clan Qlan vs Moines remise en cours jusqu'à dimanche, nouvelle mission Fils du Bitume vs Ordre du Dernier Kilomètre, course ouverte « Les Lève-tôt » (3v3, 5 jours), un run ce matin par coureur engagé, messages dans les chats. **Appliqué en prod.**

**Base** : migration `20261130000014_scores_spectateurs.sql` **appliquée en prod**
- Bug : un spectateur voyait toutes les courses à 0 km (« Les Comètes remportent avec 0,0 km ») car les vues de score lisaient `runs` avec ses droits. Les totaux passent par `member_challenge_total()` (sommes seulement, seulement pour une course visible). Vérifié avec le compte testeur 1 : 97,7 km contre 88,7 km.
- Les missions divines sont visibles par tous (score et équipes). Les chats restent réservés aux coureurs.

**Kit visuel** (`lib/theme.ts`, `components/ui.tsx`)
- Échelle de texte `FS` : 12, 13 (boutons), 15, 17, 22, 28, 34, 50. Plus aucune taille en dur (il y en avait 20 différentes).
- Arrondis `R` : 4 (cases), 10 (cartes), 22 (boutons ronds), 999 (pilules). Il y en avait 11.
- Boutons : 4 rôles (`tone`) : principal encre, mise en avant rouge, secondaire contour, danger, + crème sur fond foncé. Les anciens `color`/`variant` sont convertis automatiquement.
- Un seul rouge (l'orange des liens est supprimé), plus de couleurs en dur hors palette, plus de « · » ni de « → ». Les anciens alias de couleur (`red`, `yellow`, `blue`, `green`, `violet`, `orange`) sont supprimés.

**Écrans**
- Accueil : bloc **« Pour commencer » en 3 étapes** (runs qui remontent, dossard, secte), cochées toutes seules, disparaît quand tout est fait.
- Profil sans run : une phrase et « Ajouter un run » au lieu de 8 compteurs à zéro.
- Course : couleurs d'équipe visibles (bande à gauche de chaque couloir, carré devant chaque équipe), page « introuvable » avec bouton retour, message des chats correct pour un spectateur.
- **Carte de partage** (idée Strava) : bouton « Partager le score / le résultat » sur une course, image story 1080 x 1920 (web : partage ou téléchargement PNG ; Android : menu de partage via `expo-sharing` + `expo-file-system`, nouvelles dépendances, l'APK se refait tout seul).
- Courses : filtre de durée replié en une seule puce.
- Secte (sans secte) : titre « Secte », cartes compactes cliquables ; « Demander à entrer » et « Demande envoyée / Annuler » sur la page de la secte.
- Secteurs : sans filtre, seulement le classement des villes (plus de doublon carte + liste) ; avec une ville : **« Il te manque X km pour détrôner … »** et « à X km de la couronne » dans Mes positions (idée Local Legends de Strava).

**Pas vérifié** : la carte de partage sur un vrai téléphone Android (conversion PNG par react-native-svg).

## 30/11, 11h30 : retours de Geoffrey sur l'audit

- Missions divines : titre court partout (`courseName()` dans `lib/format.ts`) : « Clan Clan Qlan vs Moines », « Fils vs Ordre ». Le nom complet reste en base.
- Accueil : bloc **« Pour bien démarrer »** : plus de texte barré (une étape faite affiche ✓ FAIT), la secte est marquée **facultatif**, le bloc disparaît dès que les runs remontent et qu'on a un dossard, et il se ferme avec la croix (mémorisé sur l'appareil).
- **GPX et capture retirés de l'interface** (lien de l'accueil, bouton « + Ajouter » du profil, étape 1). Seul Health Connect reste. L'écran `/run` existe encore (accessible par l'adresse) en secours pour une démo.
- Profil : retour aux compteurs et graphiques même à zéro ; « Lance-toi : ton premier run apparaîtra ici. » à la place de la liste vide.
- Secteurs : la page s'ouvre **sur ta ville** (sinon la plus chaude), plus de page « toutes les villes ». Le cadre noir montre **tous les coureurs** du secteur (on fait défiler dans le cadre) avec une **recherche de coureur**. Puce « Tout Paris » / arrondissement. La barre du bas sert à changer de ville. Nouvelle fonction `zone_full_ranking(ville, arrondissement)` (migration `20261130000015`, **appliquée en prod**, lecture seule, mêmes règles : 30 jours, profils publics).

## 30/11, 13h : tests, suivi des courses, mot de passe oublié, avis admin

- **Tests SQL** : `supabase/tests/12_audit_30_11.sql` (scores spectateurs, missions visibles, chats fermés, battle royale invisible, classement complet, refus pour un non-connecté) : 16/16 après correction ; `11_social.sql` : 14/14. La grosse batterie `10_battery` (69 tests) dépend des données de démo du 27/11 qui ont changé : à régénérer avec `gen_battery.py` avant de la relancer.
- Correction base (**appliquée en prod**) : `member_challenge_total` ne renvoie plus de ligne à 0 pour une course invisible ou un non-participant (aucune donnée ne fuyait, mais c'est plus propre).
- Courses : section **« En ce moment »** (courses ouvertes et missions en cours, score des équipes, temps restant) : on suit une course sans y être.
- Titres : un nom long rapetisse pour tenir sur 3 lignes (28 px minimum).
- Secte publique : champ **« Un mot pour le gourou (facultatif) »** avec la demande d'entrée ; le gourou le voit déjà dans ses demandes.
- Connexion : **« Mot de passe oublié ? »** envoie un lien vers `/nouveau-mot-de-passe` (écran pour choisir le nouveau mot de passe). **À régler dans Supabase** : (1) Authentication > URL Configuration, ajouter `https://kill-km.netlify.app/**` et `https://deploy-preview-2--kill-km.netlify.app/**` aux Redirect URLs ; (2) sans SMTP perso, Supabase n'envoie les emails qu'aux membres de l'équipe Supabase, 2 par heure : brancher un SMTP (Brevo, Resend…) avant d'ouvrir aux vrais utilisateurs.
- Réglages (admin) : bouton **« Lire les avis »** vers `/admin-avis` (filtres Bugs / Bof / Top, auteur, écran, plateforme).

## 30/11, 14h : sectes (retours de Geoffrey)

- Migration `20261130000016_chat_et_classement_sectes.sql` **appliquée en prod** :
  - **chat de secte** : un canal par secte (`channels.type = 'secte'`, `secte_id`), créé au premier passage par `secte_channel()`. Seuls les membres de la secte lisent et écrivent (`can_read_channel` étendu) ;
  - **classement des sectes** `secte_ranking()` : km des membres actuels sur 30 jours, victoires en mission divine (plus de km que l'adversaire, course terminée, pas d'égalité), missions jouées, ville de la secte (là où ses membres courent le plus sur 90 jours) et ta ville.
  - Testé (transaction annulée) : un seul canal par secte, le gourou écrit, un disciple lit, une autre secte ne lit pas et ne peut pas écrire, sans secte pas de canal.
- Page **Ma secte en onglets** : Disciples (demandes d'entrée, gourous, disciples), Courses (mission divine, battle royale, historique), **Chat**, **Classement**. Le chiffre à côté de Disciples / Courses = demandes ou défis à traiter. Les onglets (`Tabs`) tiennent sur une ligne et glissent si l'écran est trop étroit.
- Classement des sectes aussi visible sans secte (page Secte, sous la liste), avec Km (30 jours) / Victoires et ta ville / France.
- Pas vérifié en vrai : la page Ma secte en onglets et le chat (le compte de test n'a pas de secte).

## 30/11, 17h : rangement pour le démo day (mercredi 2/12)

- Règle : plus de nouveautés tant que le rendu n'est pas carré.
- **Docs rangés selon le brief** : `docs/01-brief.md`, `02-modele.md`, `03-ecrans.md`, `04-design-system.md`, `05-securite.md`, `06-tests.md`, à jour de la vraie base (16 tables, relevé direct). Les anciens docs sont dans `docs/annexes/` (ce journal = l'ancien `SUIVI.md`). `README.md` = le rendu en une page : liens, comptes de test, chaque exigence du brief et où la voir.
- **Comptes de test** créés (`supabase/seed/comptes_jury.sql`) : `jury.admin`, `jury.gourou` et `jury.disciple` (Moines du Fractionné), `jury.coureur` (sans secte), tous `@killkm.dev`, sans mot de passe : Geoffrey le choisit dans Supabase.
- **3 types de tests** dans GitHub Actions (workflow « Tests ») : unitaires Vitest (24, OK), intégration sur la vraie base (5 OK en visiteur, 6 en attente du compte de test), end-to-end Playwright sur la préprod (2 OK, 3 en attente du compte de test). Les tests d'intégration vérifient le code d'erreur des refus : sans ça, une panne réseau passait pour un refus de droits (faux positif repéré et corrigé).
- `13_sectes_chat_classement.sql` ajouté au repo (le test du chat de secte n'existait que dans la conversation).
- Prod (`main`) : pas encore mise à jour, décision de Geoffrey.

## 30/11 soir : pivot « run club » (nouveau repo `Go_ippo`)

Décision de Geoffrey : même concept de km cumulés, mais grand public. On garde le nom Kill KM, la DA (piste, tartan rouge) et les règles ; on change le vocabulaire et on remplace la battle royale par des **sorties en vrai**.

- Base : tables `outings` et `outing_rsvps` + fonctions `create_outing`, `answer_outing`, `cancel_outing`, `my_club_outings` (migration `20261130192542_sorties_run_club`, ajouts seulement). Test [`14_sorties.sql`](../../supabase/tests/14_sorties.sql) : 10/10.
- Migrations : 19 fichiers renommés à la version exacte enregistrée dans Supabase.
- Écrans : vocabulaire (club, capitaine, membre, défi entre clubs, quartiers, légende) ; onglet Sorties ouvert par défaut dans le club ; prochaine sortie sur l'accueil ; page d'entrée qui explique le principe en 3 étapes, avec un petit groupe de coureurs animé.
- Docs numérotées dans l'ordre de la démarche (01 à 07), nouveau `07-mise-en-ligne.md` (migrations, préprod, prod).
- Branches : `dev` (préprod) et `main` (prod) ; la version sectes reste sur `kill-km` / `piste`.
- Repo GitHub `Go_ippo` créé par Geoffrey, code poussé (`main` et `dev`). Reste à faire : le site Netlify ; variable `BASE_URL` et secrets `TEST_EMAIL` / `TEST_PASSWORD` pour les tests end-to-end.

## 30/11, 21h30 : Kill KM devient Go Ippo, page d'entrée en vidéo

- Nom affiché partout : **Go Ippo** (« vas-y, fais le premier pas »). Restent : `slug`, paquet Android `com.killkm.app` et schéma `killkm` (les changer casserait l'APK et Health Connect), noms des tables.
- Page d'entrée refaite : vidéo du premier pas figée sur la chaussure, un seul bouton « Je me lance », « Comment ça marche » en 3 étapes (一歩 expliqué, vidéo drone, vidéo duo), formulaire seulement après le clic.

## 30/11, 22h : parcours d'un nouveau venu (retour de Geoffrey)

- Accueil : « Ton premier pas » en 3 étapes dans l'ordre d'un débutant (trouve ta bande, connecte ton téléphone, fais ton premier run), un vrai bouton par étape ; on peut rester solo (course ouverte).
- Une phrase sous le titre de chaque page dit à quoi elle sert (Accueil, Courses, Club, Quartiers). Phrase d'accueil qui encourage selon les km de la semaine.
- Club sans club : rejoindre, puis créer, puis le classement ; lien vers les courses ouvertes pour courir seul.

## 30/11, 23h : cohérence et avis des concurrents

- Accueil : ordre téléphone > bande > premier run. Barre d'onglets plus haute ; Netlify Drawer coupé sur les prévisualisations (sa barre couvrait les onglets, d'où les clics ratés).
- La compétition expliquée : bloc « Un peu de jeu, beaucoup de plaisir » sur la page d'entrée, « pour le fun » sur Courses et Défis.
- Avis négatifs des concurrents lus ([`avis-concurrents.md`](avis-concurrents.md)) : allure visible par soi seul sur les profils, conseils de sécurité et badge « Personne ne reste derrière » sur les sorties, profil « Capitaine / Membre de » (il restait « Gourou / Disciple »).
- Plus tard : ne plus renvoyer l'allure des autres depuis la base (`get_profile`), barre de progression plus lisible sur une course.

## 30/11, minuit : tout ce qui restait des retours (migration `go_ippo_social`)

- « Mes messages » sur l'accueil (tous ses chats, non-lus) ; « Bravo » sur les runs du club (onglet Membres) ; « L'effort de la semaine » sur une course ; série de semaines sur l'accueil ; total de km du club depuis sa création dans le classement.
- Tirage des équipes équilibré (km des 8 dernières semaines, serpentin). Testé : 1 % d'écart entre deux équipes de 5. Vaut aussi pour la version kill-km (même fonction).
- Noms des coureurs : plus de soulignement rouge, liste des coureurs d'une course refaite.
- Test [`15_go_ippo_social.sql`](../../supabase/tests/15_go_ippo_social.sql) : 13/13.
- Trouvé en relisant : la base expose le point de départ des runs aux coureurs d'une même course (noté en limite).

## 01/12, 1h : vie privée, questionnaire, souhaits des coureurs

- Vie privée : le point de départ et la durée des runs ne sortent plus de la base ; profil d'un autre sans allure (test 16, 8/8).
- Questionnaire public `/questionnaire` (11 questions, sans compte) et page admin `/admin-questionnaire` (barres + réponses libres + contacts). Test 17, 7/7.
- Ce que les coureurs réclament ailleurs : ajouté à [`avis-concurrents.md`](avis-concurrents.md).
- Pour partager le questionnaire : le site doit être public (aujourd'hui « Private » sur Netlify) et la prod à jour (merge dans `main`).

## 01/12, 2h : mode sombre, e2e en CI, contrôle final

- Mode sombre (Réglages > Affichage sur le web, réglage du téléphone sur Android). Vérifié sur l'accueil, une course, Quartiers, la page d'entrée et le questionnaire.
- Tests : unitaires 24/24, intégration OK, **end-to-end qui tourne enfin en CI** (le site est construit sur la machine de test) : 3/3 sans compte, 3 « connectés » en attente des secrets. SQL relancés : 12 (16/16), 13 (7/7), 15 (13/13), 16 (8/8), 17 (7/7).
- Sortie de démo ajoutée dans « Les Moines du Fractionné » ([`seed/sortie_demo.sql`](../../supabase/seed/sortie_demo.sql)).
- En attente de Geoffrey : la migration `sorties_plus_objectif` (sorties « débutants » / « entre femmes », « couru ensemble », objectif du mois) demande une confirmation dans Supabase ; le code de l'écran est prêt mais pas poussé tant qu'elle n'est pas appliquée.
- Trouvé au contrôle : **les 4 comptes jury n'ont pas de mot de passe** (impossible de se connecter) ; le site est privé sur Netlify ; la prod est restée sur la version du 30/11.

## 01/12, 1h45 : tout en prod

- Mots de passe des 4 comptes jury créés (note dans les Documents de Geoffrey, pas dans le repo). Vérifiés dans la base.
- Migration `sorties_plus_objectif` appliquée et testée (18 : 13/13) ; écran poussé.
- Devises des clubs de démo adoucies (`seed/devises_douces.sql`).
- Site rendu public par Geoffrey ; **PR #1 fusionnée, prod à jour** (https://go-ippo.netlify.app, questionnaire public vérifié).
- Reste à Geoffrey : les secrets GitHub `TEST_EMAIL` / `TEST_PASSWORD` (le proxy de Claude ne peut pas écrire de secret), installer le dernier APK, se connecter une fois avec chaque compte jury.

## 01/12, 3h45-5h : retours de Max (branche `retours-max`, pas fusionnée)

Fait de nuit par Claude, sur une branche à part (`retours-max`, partie de `dev`). Rien n'est poussé sur `dev` ni sur `main`, rien n'est appliqué dans Supabase. Détail et liste de tests : [`retours-max-01-12.md`](retours-max-01-12.md).

- Bugs : texte blanc sur blanc en mode sombre (puces sélectionnées, cause unique `textOn`), touche Entrée sur la connexion, top 5 des villes qui changeait d'ordre au clic (Gentilly n°1 devenait Paris).
- Club : onglets Actu (ex-Sorties), Membres, Chat, Défis, Classement, Réglages (la roue quitte la cartouche) ; une phrase en tête de chaque onglet ; stats du club et classement interne ; « Vous les défiez / Ils vous défient » au lieu de « Envoyé ».
- Recherche de clubs par nom ou ville, filtres et stats sur chaque carte, une seule demande d'entrée à la fois.
- Sorties : « Annuler » / « J'ai changé d'avis » ; mes prochaines sorties sur l'accueil et le profil ; cloche de notifications sur l'accueil.
- Profil : nom d'abord, club en dessous. Réglages : ma ville, télécharger mes données, supprimer mon compte.
- Courses : « Courses en cours » avec statut « En cours », noms d'équipe expliqués.
- SQL **à appliquer** : `supabase/a-appliquer/` (rangé depuis dans `migrations/`) (stats des membres, expiration des demandes à 7 jours, ville de rattachement, suppression de compte) + son test. L'appli marche sans : les blocs concernés se cachent.
- Specs à trancher : [`docs/specs/`](../specs) (ton, localisation, chat).

## 01/12, 4h15-5h : décisions de Geoffrey appliquées (branche `retours-max`)

- **Ton bienveillant** partout (Quartiers, chat, défis) : [`docs/specs/ton.md`](../specs/ton.md). Corrigé ensuite : « bienveillant, mais compétitif » (couronne et « détrôner » gardés).
- **Ville représentée** par chaque coureur et chaque club, **mode En déplacement**, villes des courses ouvertes, sorties ouvertes aux coureurs de passage : [`docs/specs/localisation.md`](../specs/localisation.md).
- **Chat V1** : mots masqués, mentions, signalement, vue admin : [`docs/specs/chat.md`](../specs/chat.md).
- Tests unitaires 29/29 (5 nouveaux pour le chat). SQL complété dans `supabase/a-appliquer/` (sections 5 à 9 + policy admin), test SQL complété. Toujours rien d'appliqué ni de fusionné.

## 01/12, 4h30 : branche `retours-max` fusionnée dans `dev`

- Ton : « bienveillant, mais compétitif » (Geoffrey) : Quartiers garde la couronne et « détrôner », le chat invite à chambrer gentiment.
- SQL `supabase/a-appliquer/20261201_retours_max.sql` : **pas encore appliqué** (Supabase a demandé une confirmation à 4h30, personne pour répondre). Les écrans qui en dépendent se cachent tant qu'il manque. À appliquer, tester (19), ranger dans `migrations/`, puis merger en prod.

## 01/12, 9h50 : base et modèle à jour

- Migration `retours_max` appliquée (version 20261201084751), test 19 : 13/13. Fichiers rangés dans `migrations/` et `tests/`, dossier `a-appliquer/` supprimé.
- [`02-modele.md`](../02-modele.md) refait : 24 tables, nouvelles colonnes (villes, déplacement, public des sorties, sortie ouverte), schéma avec les nouvelles relations et les champs clés, calculs (série, effort, objectif, non-lus, couru ensemble).
- Préprod rendue publique (plus de connexion Netlify sur les prévisualisations).

## 01/12 : page de connexion

- Onglets « J'ai un compte / Je crée mon compte » en haut de la carte (un testeur jury était sur « Créer » et a eu « User already registered »).
- Si l'email existe déjà à l'inscription : connexion automatique avec le mot de passe tapé, sinon message en français et bascule sur « J'ai un compte ».
- « Je me lance » remonte bien au formulaire. Test e2e mis à jour (textes des 3 étapes).
- Ville déjà remplie pour les comptes existants (migration villes_par_defaut : ville où on court le plus, sinon celle du club). Un membre de club n'a plus l'étape « ta ville » à l'accueil.
- Club : les bravos deviennent un pouce + le nombre (façon Strava), le rang 10 ne se coupe plus en deux lignes.
- Onglet Membres refait comme la page profil : chiffres en grille (km 30 j, km au total, membres, rang), défis gagnés/perdus, puis listes de 5 qui défilent (classement, fil, membres). Capitaines et membres dans une seule liste. Nouvelle fonction club_alltime_km (le « km depuis la création » était plus petit que les km sur 30 jours).
- Actu : l'objectif du club a le même bandeau orange que les sorties (avec le % atteint).
- Classement interne déplacé dans l'onglet Classement (sous-onglet « Dans le club », par défaut), classement des clubs au même design (rond coloré, km à droite, ton club surligné). Onglet Membres réorganisé : demandes en haut, chiffres, puis fil et membres côte à côte. Textes d'explication revus.
- Membres : fil et liste des membres harmonisés (mêmes lignes avec rond et initiale que le classement), les deux listes démarrent à la même hauteur (recherche sous la liste).

## 01/12 midi : audit et harmonisation

- Une seule ligne de liste partout (rang, rond avec initiale, nom en gras, petite ligne grise, valeur à droite) : classement du club, classement des clubs, fil du club, membres, autres villes (Quartiers), derniers runs (Profil).
- Un seul style de titre de section (celui de H2) : accueil (Mes messages, Prochaine sortie du club), club, profil.
- Plus aucun lien souligné : club sur le profil (« Capitaine de … ›»), adversaire dans les défis.
- Défis du club dans le même ordre que le profil : joués en noir, victoires en orange.
- Actions du capitaine en petits liens sous le nom (Nommer capitaine, Retirer avec confirmation) : plus de boutons qui se chevauchent sur téléphone.
- Audit fait en local avec les vraies données du compte jury gourou (lues en base), écran ordi et téléphone. À noter : aucun compte jury n'est inscrit à une course en cours, donc la page d'une course est vide pour le jury.
- Démo : « La course du jury » (3 contre 3, semaine du 30/11) avec jury.coureur dans Les Comètes, 2 runs par coureur depuis lundi et quelques messages (supabase/seed/course_jury.sql). Page course : coureurs au même format de lignes, fin affichée « dim. 6 déc., 23:59 ».
- Page d'une course en inscriptions refaite : carte à bandeau orange (jour et heure de départ), jauge des inscrits, liste au format commun, chats annoncés à droite. Avant, la carte prenait toute la largeur et le texte des chats flottait dessous.
- Page d'une course en cours refaite : « Classement » dans une carte à bandeau orange (fin dans…, km de ton équipe), chats à droite pour les coureurs ; pour un spectateur, les coureurs à droite et une carte « Envie d'en être ? » à la place du chat. Plus de ligne « Fin dans » isolée.
- Page Courses refaite (maquette validée) : filtres en une rangée de puces, « Ta course », « Ouvertes aux inscriptions » en cartes à bandeau orange avec jauge (plus de cases de dossards), « En ce moment » en lignes communes. Plus de badge EN COURS répété, plus de bouton Actualiser.
- Accueil harmonisé (à l'essai, à retirer si Geoffrey n'aime pas : git revert de ce commit) : course en carte à bandeau (équipe, fin, km), sortie en version courte en haut à droite, courses en attente en lignes communes. Toutes les infos et phrases d'explication gardées.
- Club : bandeau compact (initiale, nom, devise, membres, ton rôle) à la place du grand bandeau. Onglet Défis refait : défi en cours en carte à bandeau avec le score des deux clubs, « Lancer un défi » clair, historique en lignes.
- Profil : rond avec l'initiale, et une phrase utile quand la période n'a pas de km (dernier run, série) au lieu d'un graphique vide.
- **Envie de courir ?** (idée de Geoffrey, lancée la veille du démo day à sa demande) : en haut de Courses, tu dis où (lieu public) et quand tu cours dans les 48 h ; les coureurs de ta ville le voient et viennent d'un pouce. Tables run_invites et run_invite_joins (fermées, tout passe par 4 fonctions), test SQL 20 : 12/12 OK, test unitaire de l'heure de Paris (32 tests). Deux envies de démo (Nina demain midi à Montsouris, Karim demain soir aux Buttes-Chaumont).
- Profil : graphique remis même vide (choix de Geoffrey).
- « Envie de courir ? » descend en bas de Courses (la compète d'abord). La pastille avec l'initiale d'un coureur ouvre son profil (classements, fil, membres, course, envies).
- 01/12 16h46 : lot du jour mergé en prod (PR #2, 15 crédits Netlify), https://go-ippo.netlify.app à jour.
- Tests : les secrets GitHub fonctionnent (jury.coureur se connecte). Le test « run écrit en direct » envoyait un run de 42 km en 60 s : le contrôle de vraisemblance le refusait avant la RLS (P0001). Il envoie maintenant un run crédible pour tester vraiment le refus d'accès (42501).
- 01/12 18h : tous les tests au vert sur GitHub avec les secrets : unitaires 32/32, intégration 12/12 (vraie base, connecté en jury.coureur), end-to-end 6/6 (dont les 3 connectés). Tests e2e mis à jour avec les pages refaites.

## 01/12 soir : base de préprod

- Projet Supabase « Go Ippo preprod » créé, 28 migrations rejouées, schéma identique à la prod.
- Données de démo copiées (comptes jury avec leurs mots de passe, clubs, courses dont « La course du jury », 550 runs). Vérifié : Jury_Coureur voit sa course et le chat de son équipe.
- Netlify : les deploy previews pointent sur la préprod, la prod ne change pas.

## 01/12 nuit : audit complet avant le démo day

- Audit visuel automatique (`app/tests/audit/`, workflow `audit.yml`) : chaque page, les 4 comptes jury et un visiteur, téléphone et ordinateur, sur la base de préprod. 313 captures, relues une à une.
- 7 problèmes corrigés (détail dans `docs/06-tests.md`) : droit de lecture manquant sur la ville des clubs (403), erreur de l'admin sur les chats, page publique d'un club (défis absents, nombre de membres), « 0:00 » sur le profil des autres, bandeaux et noms coupés sur téléphone.
- Base : migration `20261201210000_club_ville_lisible` jouée sur la préprod, testée (`15_go_ippo_social.sql` 13/13), puis sur la prod.
- Données : « Course test Claude » renommée « La course de décembre » (préprod et prod).
- Second passage de l'audit : 0 erreur de console, 0 requête refusée, 0 débordement.
- Briefs de chantier remis à jour. Reste pour Geoffrey (chantier Santé) : test terrain Health Connect, run du jour qui remonte, vidéo de secours.
- Merge dans `main` (PR #3) le 01/12 à 22h33 : prod à jour avec l'audit, toujours sur la base de prod. Tests au vert sur le commit fusionné.
- 02/12 midi : renommage visible en Go Ippo, puis identité Android `com.goippo.app` (décision de Geoffrey : il réinstalle et redonne les accès Health Connect).
- 02/12, 13h : audit croisé avec Gemini (`docs/annexes/audit-gemini.md`). Corrigé : reste de l'objectif du mois, jour de la semaine en heure de Paris, « onze questions », code mort de `secte.tsx`, `/run` réservé à l'admin. Plus tard : restreindre `capture` dans `sync_runs` (fonction partagée avec kill-km), lecture `content://` sur Android, test doublons Garmin + Strava, iOS, lien d'invitation, monétisation, options de sécurité sur « Envie de courir ? », changer les mots de passe jury.
