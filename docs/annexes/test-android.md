# Test réel de l'app Android (Health Connect)

Objectif : vérifier qu'une vraie course enregistrée avec Strava arrive toute seule dans Go Ippo.

Comment ça marche, en une image : Strava écrit ta course dans **Health Connect** (le « carnet de santé » commun d'Android). Go Ippo lit ce carnet, avec ta permission, et envoie la course à la base.

## 1. Récupérer l'APK sur le téléphone

Un APK, c'est le fichier d'installation d'une app Android (l'équivalent d'un `.exe` sur un PC).

> **Depuis le 02/12** : l'appli a une nouvelle identité Android (`com.goippo.app`). Si une ancienne « Go Ippo » est installée, désinstalle-la d'abord, puis redonne les autorisations Health Connect à la nouvelle (étape 4).

1. Sur le PC, le fichier est dans `~/Documents/01-Projets/kill-km/apk/app-release.apk` (dossier ignoré par git).
2. Envoie-le sur ton téléphone : le plus simple est de te l'envoyer par mail ou de le déposer sur Google Drive, puis de l'ouvrir depuis le téléphone.
   - Autre voie : sur GitHub, onglet **Actions** > run « APK Android » le plus récent > en bas, **Artifacts** > `go-ippo-apk` (c'est un .zip, à dézipper sur le téléphone : dedans, `go-ippo.apk`).
3. En ouvrant le fichier, Android dit « installation bloquée, source inconnue » : appuie sur **Paramètres**, active **Autoriser cette source**, reviens, **Installer**.
4. Si Google Play Protect affiche « App non vérifiée » : **Plus de détails** > **Installer quand même**. C'est normal : l'app est signée avec une clé de développement, pas publiée sur le Play Store.

## 2. Se connecter

1. Ouvre Go Ippo. Tu dois voir la page de connexion en dégradé plein écran.
2. Connecte-toi avec ton compte habituel (email + mot de passe).
3. Tu arrives sur l'accueil.

## 3. Autoriser Health Connect

1. Sur l'**accueil**, une carte affiche « À CONNECTER » (elle est aussi sur la page « Ajouter un run »).
2. Appuie sur **Connecter Health Connect**.
3. Android ouvre l'écran Health Connect : coche **Exercice** et **Distance**, puis **Autoriser**.
4. De retour dans Go Ippo, la carte passe au vert avec « Dernière synchro : … » et deux boutons, **Synchroniser** et **Réglages Health Connect**.

Si la carte dit « Health Connect indisponible » ou « mise à jour » : installe ou mets à jour **Health Connect** depuis le Play Store (sur Android 14 et plus, il est déjà intégré dans Paramètres > Sécurité et confidentialité > Health Connect).

## 4. Brancher Strava sur Health Connect

1. Ouvre **Strava** > ta photo de profil > **Paramètres** (roue dentée) > **Applications, services et appareils** > **Health Connect** > **Connecter**.
2. Autorise Strava à **écrire** les exercices et la distance.
3. Vérification : Paramètres du téléphone > Health Connect > **Autorisations des applis** : Strava (écriture) et Go Ippo (lecture) doivent y être.

## 5. La course test

1. Fais une petite course **avec Strava qui enregistre** (même 500 m suffisent ; sous 200 m, Go Ippo l'ignore).
2. Arrête et **enregistre** l'activité dans Strava. Type : **Course à pied** (le vélo et la marche ne comptent pas).
3. Attends 1 à 2 minutes que Strava l'écrive dans Health Connect.

## 6. Vérifier dans Go Ippo

1. Ouvre Go Ippo (ou reviens dedans) : la synchro se lance toute seule. Sinon, appuie sur **Synchroniser**.
2. La course doit apparaître dans tes runs, et compter dans ta course en cours si elle a démarré après le départ.

## Si ça ne marche pas

| Ce que tu vois | Ce que ça veut dire | Quoi faire |
|---|---|---|
| « 0 course lue » | Go Ippo ne voit rien dans Health Connect | Vérifie l'étape 4 (Strava doit écrire). Ouvre Health Connect > Données > Activité : la course doit y être |
| « lue » mais pas ajoutée | Le serveur l'a refusée | Course commencée avant le départ, déjà importée, ou saisie à la main dans Strava (refusée exprès) |
| L'app se ferme au clic sur « Connecter » | Bug à me remonter | Note le modèle du téléphone et la version d'Android |

Note : Strava saisi à la main (activité ajoutée sans GPS) est refusé, c'est une règle anti-triche.
