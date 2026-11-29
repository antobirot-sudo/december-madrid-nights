# DECEMBER — Madrid Nights

Application mobile personnelle (React Native + Expo, TypeScript) pour décembre à Madrid : routines du matin et du soir, programme sportif, sommeil, alimentation, habitudes et rappels programmés.

Tout reste sur le téléphone : aucun compte, aucun serveur, fonctionne hors ligne.

---

## Installer sur ton Samsung (sans ordinateur)

À chaque `push` sur `main`, GitHub compile l'APK automatiquement (≈ 15 min).

1. Sur le téléphone, ouvre **github.com/antobirot-sudo/december-madrid-nights** → **Releases** (colonne de droite, ou bas de page sur mobile).
2. Dans la dernière release, touche **DECEMBER-Madrid-Nights.apk** pour le télécharger.
3. Ouvre le fichier téléchargé. Si Android bloque : *Paramètres → autoriser l'installation depuis cette source* (Chrome ou Mes fichiers), puis reviens et touche **Installer**.
4. Lance **DECEMBER**, fais l'onboarding et touche **Activer les rappels** → *Autoriser*.

Le build en cours est visible dans l'onglet **Actions** du dépôt. Pas de release ? Ouvre le dernier run vert et télécharge l'artefact `DECEMBER-Madrid-Nights` (fichier zip contenant l'APK).

### Réglages Samsung indispensables pour des rappels à l'heure

One UI met en veille les applis agressivement. Une fois l'appli installée :

- **Paramètres → Applications → DECEMBER → Batterie → Non restreinte.**
- **Paramètres → Applications → DECEMBER → Notifications** : activées, catégorie « Routines » en *Alerte*.
- Si l'option existe : **Paramètres → Applications → DECEMBER → Alarmes et rappels → Autoriser.**

### Vérifier que ça marche

1. *Profil → Notifications → Notification de test* : elle arrive en 5 secondes, même écran verrouillé.
2. Même écran : le compteur indique « N rappels programmés jusqu'au … » (14 jours d'avance).
3. Change une heure (ex. réveil à +2 min de maintenant), verrouille le téléphone, attends : la notification arrive avec les boutons *Fait ✓ / +5 / +15 / +30 min*.

### Mettre à jour

Pousse une modification sur `main` → nouvelle release → installe l'APK par-dessus. La signature est fixe (`keystore/`), donc **tes données sont conservées**.

> Le keystore est volontairement dans le dépôt pour que chaque build soit signé à l'identique. C'est acceptable pour une appli personnelle installée hors Play Store. Pour une diffusion publique, il faudrait le déplacer dans un *secret* GitHub.

---

## Nouveautés v1.5

- **Partie Visage · Objectif Noël** (onglet Habitudes) : photo de départ et photos hebdomadaires (rappel le dimanche 10:30), 6 objectifs avec statut et conseils (cheveux, dents, cernes, cou, joues, entrées), routine cou & posture de 5 minutes.
- **Habitudes regroupées** : Visage, Corps & énergie, Travail. Nouvelles : dents + fil, soin des cheveux, cou & posture, marche après un repas, écrans coupés 1 h avant de dormir.
- **Journée épurée** : départ, arrivée au lycée, temps libre et étapes de remplissage retirés ; dents et soins intégrés aux routines.
- **Accueil plus lisible** : tuiles Avent / Visage et Sport / Sommeil côte à côte.

## Nouveautés v1.4

- **Nouveau logo** : boule de Noël dorée, dôme de Metrópolis gravé, nuit madrilène.
- **7 widgets Android**, tous redimensionnables : Noël (1×1 → 4×4), Maintenant (2×1 → 4×2), Ma journée en anneaux (2×2 → 4×4), Avent (2×2 → 4×2), Habitudes cochables depuis l'écran d'accueil (4×1 → 4×2), Planning (3×3 → 4×4), Madrid avec ta photo du moment (2×2 → 4×4).
  - Profil → *Widgets de l'écran d'accueil* → **Ajouter**, ou appui long sur l'écran d'accueil → Widgets → DECEMBER.
  - Mise à jour à chaque utilisation de l'appli et toutes les 30 minutes.
- Chaque APK est lancé dans un émulateur Android avant publication.

## Nouveautés v1.3

- **Stats synchronisées avec ton Google Sheet** « Tracking habitudes » (onglet « tableau prod. 1/2 heure ») : notes et créneaux viennent du Sheet, les habitudes restent dans l'appli. Lecture à l'ouverture, à chaque retour dans l'appli et en arrière-plan (au plus souvent toutes les heures, Android choisit le moment).
  - **À faire une fois** : dans Google Sheets, *Partager → Accès général → Tous les utilisateurs disposant du lien → Lecteur*.
  - Le Sheet fait foi ; un bilan saisi dans l'appli ne compte que pour un jour absent du Sheet.
- **Design plus Apple** : police Inter (proche de San Francisco), cartes « matière » sans bordure, sélecteurs et interrupteurs aux proportions iOS, anneaux concentriques façon Apple Forme, bulle de navigation translucide.

## Nouveautés v1.2

- **Tes photos de Madrid intégrées** : balcon à l'aube, Plaza Mayor, Gran Vía, bureau de nuit, café. Hors ligne, remplaçables dans Profil.
- **Style de tes affiches** : titres en capitales or et ivoire (MORNING ROUTINE, NIGHT ROUTINE, HABITUDES, ALIMENTATION), sous-titres entre filets dorés, cartes bordées d'or, étapes numérotées en italique, phrase de fin sur chaque écran.
- **Alimentation** en grille 2 × 2 comme l'affiche.

## Nouveautés v1.1

- **Design arrondi** façon Apple : capsule de navigation avec bulle qui glisse, bulles à cocher, anneaux de progression animés, courbes lissées, ressorts au toucher.
- **Noël de nuit** : guirlandes rouges et or, bordeaux, Plaza Mayor la journée, Gran Vía le soir.
- **Calendrier de l'Avent** : 24 défis (facile 10 pts → épique 50 pts), rattrapage à moitié prix, récompenses à échanger contre tes points (modifiables).
- **Bilan du soir** : devoirs, business, scroll, vidéos (comme ton Google Sheet), énergie, victoire du jour. La note est calculée par un modèle ajusté sur tes 123 journées notées (écart moyen ±6 pts), ajustable à la main.
- **Stats** : anneaux de la semaine, courbe de tes notes (7 j / 30 j / tout), temps moyen par activité, leviers calculés sur tes données, moyenne par jour de la semaine.
- **Historique importé** du Google Sheet « Tracking habitudes » (27 avril → 23 novembre 2026).
- **Sport** : seul repos le mercredi, dimanche Bras · Pecs · Abdos.
- **Habitudes du Sheet** ajoutées : zéro scroll inutile, lecture 10 pages, douche froide.
- Tes données de la v1.0 sont conservées et migrées automatiquement.

## Fonctionnalités

| Écran | Contenu |
|---|---|
| **Aujourd'hui** | Anneaux Routine / Habitudes / Note du jour, action « Maintenant », défi de l'Avent, bilan du soir, timeline, sport, habitudes en bulles, sommeil. Profil via l'initiale en haut à droite |
| **Stats** | Voir ci-dessus |
| **Routines** | Matin · Après-midi · Soir, par mode. Horaires modifiables, ajout/suppression d'étapes, jours, rappels. Mode « Matin chargé », réveil décalé les jours sans séance, fenêtre de sommeil et bouton « Avancer le coucher de 15 min » |
| **Sport** | Semaine par mode, détail des séances, chronomètre, séries, temps de repos, difficulté ressentie (1–10), notes, historique, remplacement par du repos (compté comme récupération, jamais comme échec) |
| **Habitudes** | Liste du jour, vue semaine, calendrier mensuel, habitudes personnalisées (icône, jours, rappel, modes) |
| **Profil** | Mode actif en un clic, période intense avec date de fin, horaires de cours, silence pendant les cours, objectif de sommeil, photos perso par scène, réinitialisation |
| **Alimentation** | 4 moments, idées de repas, alternatives rapides, collations lycée, après le sport, liste de courses modifiable (ajout d'ingrédients en un geste). Aucun compteur de calories ni restriction |
| **Notifications** | Autorisation, test, rappels par mode (activer, heure, message, jours), silence pendant les cours, vérification du fuseau horaire |

### Comment les modes fonctionnent

- **Intense** : actif jusqu'à la date choisie (par défaut dimanche 13 décembre), puis retour automatique en **Normal**.
- **Week-end** : automatique le samedi et le dimanche (désactivable), ou manuel (vacances).
- Chaque mode a ses étapes, ses horaires, ses rappels, ses habitudes et son programme sportif.

### Notifications : ce qui est réel

- Notifications **locales** programmées par le système Android (`expo-notifications`) : elles arrivent appli fermée et téléphone verrouillé.
- Les 14 prochains jours sont programmés et **recalculés** à chaque modification (heure, mode, report, matin chargé, séance remplacée, étape validée) et à chaque ouverture de l'appli. Ouvre l'appli au moins une fois tous les 14 jours.
- Les boutons *+5/+15/+30 min* et *Fait ✓* ouvrent brièvement l'appli pour enregistrer l'action.
- Elles suivent l'heure du téléphone : il doit être réglé sur Europe/Madrid (l'écran Notifications le vérifie).

---

## Développement

```bash
npm install
npm test            # 25 tests de la logique (modes, sommeil, reports, notifications)
npm run typecheck
npx expo start      # puis « a » pour Android ou scanne le QR avec Expo Go
```

Structure :

```
App.tsx                    navigation + moteur de notifications
src/data/defaults.ts       programme, séances, habitudes par défaut
src/lib/logic.ts           logique pure : mode du jour, étapes, sommeil, bilan
src/lib/notifPlan.ts       calcul du planning de notifications (testé)
src/lib/notifications.ts   permissions, canal Android, programmation, report
src/store.ts               état + sauvegarde automatique (AsyncStorage)
src/components/Scene.tsx   scènes de Madrid vectorielles (Gran Vía, balcon, bureau, café, Plaza Mayor)
src/screens/               écrans
.github/workflows/         compilation de l'APK
```
