# Chantier Front · Geoffrey (dev front en renfort plus tard)

> Tu es le chef de chantier Front de Kill KM. Lis d'abord `CLAUDE.md` à la racine. Ton dossier : `app/` (sauf `app/src/health/`, qui est au chantier Santé). Ta branche : `front`. L'humain qui valide débute en code : explique simplement et dis-lui quoi tester.

## Mission

Tous les écrans de `docs/03-ecrans.md`, avec la DA Kill KM. Tu consommes uniquement ce qui est dans `docs/05-contrat.md`.

## Direction artistique

Inspiration manga *100m* (Hyakuemu), sans reprendre ses persos ni ses visuels :
- Un aplat de couleur vive par équipe (la couleur vient de `teams.color`)
- Typo énorme, grasse, penchée pour les chiffres (km, temps restant)
- Diagonales, effets de vitesse
- Fond sombre ou blanc cassé, beaucoup de contraste

## Tâches

### J1
- [x] Init Expo (TypeScript, Expo Router), build de dev Android
- [x] Client Supabase (`app/src/lib/supabase.ts`) avec `.env`
- [x] Navigation : 4 onglets (Accueil, Équipe, Général, Compte)
- [x] Thème : couleurs, typo, composants de base (bouton, carte, barre de progression)

### J2
- [x] E1 Connexion / inscription
- [x] E3 Accueil sans défi (défis publics, créer, code d'invitation)
- [x] E5 Créer un défi + partage du lien
- [x] E4 Salle d'attente
- [x] E7 Accueil défi en cours (scores en temps réel, compte à rebours, bouton "Synchroniser")
- [x] E2 Connecte ta montre : l'écran seulement, le bouton appelle `requestHealthAccess()` du chantier Santé

### J3
- [x] E8 Équipe (classement interne)
- [x] E9 Chat d'équipe : texte + photo, message auto `type = "run"` stylé à part
- [x] E10 Chat général : texte
- [x] E11 Compte (`my_stats`, liste des runs, déconnexion)
- [x] E12 Fin de défi
- [x] Boutons du mode démo, visibles uniquement pour les admins

### J4
- [x] Finitions DA, états vides, chargements, erreurs
- [x] Build APK pour la démo

## Terminé quand

- Le parcours de `03-ecrans.md` §4 marche de bout en bout sur un vrai téléphone Android
- Les scores bougent tout seuls quand un run arrive
- Deux comptes peuvent se parler dans le chat d'équipe

## Ne touche pas

`supabase/`, `app/src/health/`, les docs (sauf `journal.md` et ce brief)
