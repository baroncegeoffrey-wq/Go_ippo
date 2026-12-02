# Audit croisé avec Gemini (02/12)

Prompt à coller dans Gemini (gemini.google.com, sur ordinateur) après avoir importé le repo `baroncegeoffrey-wq/Go_ippo`, branche `dev`.

```
Tu es un relecteur senior (dev React Native / Supabase + product designer). Le repo joint est Go Ippo, une appli de run club (Expo SDK 58, Expo Router, Supabase avec RLS), présentée aujourd'hui à un jury de bootcamp.

Lis d'abord README.md, puis docs/01-brief.md à docs/07-mise-en-ligne.md. Le code est dans app/src (écrans dans app/src/app), la base dans supabase/migrations, les tests dans app/tests et supabase/tests.

Fais un audit critique, sans complaisance, en 5 parties :
1. Sécurité : RLS, fonctions SECURITY DEFINER, ce qu'un utilisateur connecté pourrait lire ou écrire sans y avoir droit, clés ou secrets dans le code.
2. Bugs probables : cas limites (dates et fuseau Europe/Paris, listes vides, utilisateur sans club, course terminée), erreurs non gérées.
3. Cohérence docs / code : ce que la doc promet et que le code ne fait pas (ou l'inverse).
4. UX et accessibilité : parcours d'un nouveau venu, textes, boutons hors de portée du pouce sur téléphone.
5. Ce qu'un jury pourrait reprocher, et les 5 corrections les plus rentables à faire en moins de 2 heures.

Pour chaque point : fichier et ligne, gravité (bloquant / important / détail), et la correction proposée. Termine par un tableau récapitulatif trié par gravité. Ne propose pas de réécrire l'appli : seulement des corrections ciblées.
```

Pour un audit visuel en plus : importer la branche `audit-resultats` du même repo (captures de chaque page, téléphone et ordinateur, 4 comptes jury) et demander : « Relis ces captures écran par écran : textes coupés, alignements, cohérence visuelle entre les pages, lisibilité. Donne le fichier de la capture pour chaque remarque. »

Les retours de Gemini sont à recopier ici, puis triés par le chef de projet (à corriger maintenant / section « Plus tard » du journal).

## Retours de Gemini (02/12, 12h50) et tri

Chaque point a été vérifié dans le code ou sur les captures avant d'être corrigé.

| Point soulevé | Vérifié ? | Décision |
|---|---|---|
| Marquage en coréen dans la vidéo `chacun-son-rythme.mp4` | Oui | On garde (choix de Geoffrey) |
| Page publique d'un club qui montre les boutons du capitaine | Non : un membre qui ouvre la page de son propre club est renvoyé sur son onglet Club (voulu). La capture porte le nom de l'adresse demandée, pas de la page affichée | Rien à corriger |
| Objectif du mois : 27 / 360 km, « encore 334 km » | Oui : le reste était arrondi à part | Corrigé : le reste se calcule sur les chiffres affichés (`Outings.tsx`) |
| « Il reste 31 jours » le 1er décembre | Oui, aujourd'hui compris | Gardé |
| « Ton avis » en double dans Réglages | Non : deux captures successives se chevauchent en bas de page | Rien à corriger |
| Code mort dans `secte.tsx` (`BattleRoyaleForm`, `Cartouche`) | Oui | Supprimé |
| « Il questions » dans le questionnaire | Le texte dit « 11 », mais dans la police serif, « 11 » se lit « Il » | Écrit « onze questions » |
| Jour surligné du graphique en heure du téléphone, pas de Paris | Oui (`index.tsx`, `profil/[id].tsx`) | Corrigé avec `parisWall()` |
| `/run` ouvert à tous par son adresse : capture déclarative = faux km possibles | Oui : `sync_runs` accepte `source = 'capture'` avec une image | Corrigé côté appli : `/run` réservé à l'admin. Côté base, la fonction est partagée avec `kill-km` : restriction à faire après le démo day (Plus tard) |
| Import GPX et capture : `fetch()` sur une adresse `content://` Android | Plausible, non testé | Plus tard (écran réservé à l'admin désormais) |
| Doublons Garmin + Strava et bravos déjà donnés | Le dédoublonnage par chevauchement existe en base | Plus tard : test dédié |
| Mot de passe de `jury.disciple` « partagé » | Le pack envoyé ne contient aucun mot de passe | Changer les mots de passe jury après le démo day par principe |
| iOS (HealthKit), lien d'invitation, monétisation (marques, entreprises, collectivités), lancement hyper-local, « Envie de courir ? » réservée aux abonnés ou aux femmes | Pistes produit | Plus tard, et à préparer pour les questions du jury |
