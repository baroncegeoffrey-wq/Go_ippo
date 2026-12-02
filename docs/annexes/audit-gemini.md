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
