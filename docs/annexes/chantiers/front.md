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
- [ ] Init Expo (TypeScript, Expo Router), build de dev Android
- [ ] Client Supabase (`app/src/lib/supabase.ts`) avec `.env`
- [ ] Navigation : 4 onglets (Accueil, Équipe, Général, Compte)
- [ ] Thème : couleurs, typo, composants de base (bouton, carte, barre de progression)

### J2
- [ ] E1 Connexion / inscription
- [ ] E3 Accueil sans défi (défis publics, créer, code d'invitation)
- [ ] E5 Créer un défi + partage du lien
- [ ] E4 Salle d'attente
- [ ] E7 Accueil défi en cours (scores en temps réel, compte à rebours, bouton "Synchroniser")
- [ ] E2 Connecte ta montre : l'écran seulement, le bouton appelle `requestHealthAccess()` du chantier Santé

### J3
- [ ] E8 Équipe (classement interne)
- [ ] E9 Chat d'équipe : texte + photo, message auto `type = "run"` stylé à part
- [ ] E10 Chat général : texte
- [ ] E11 Compte (`my_stats`, liste des runs, déconnexion)
- [ ] E12 Fin de défi
- [ ] Boutons du mode démo, visibles uniquement pour les admins

### J4
- [ ] Finitions DA, états vides, chargements, erreurs
- [ ] Build APK pour la démo

## Terminé quand

- Le parcours de `03-ecrans.md` §4 marche de bout en bout sur un vrai téléphone Android
- Les scores bougent tout seuls quand un run arrive
- Deux comptes peuvent se parler dans le chat d'équipe

## Ne touche pas

`supabase/`, `app/src/health/`, les docs (sauf `journal.md` et ce brief)
