# NIVAL

Journal personnel de sport et de santé pour Android. Expo SDK 58, React Native, TypeScript, Skia, Reanimated, Gesture Handler, SQLite. Hors ligne, sans compte, sans serveur.

**Installer :** ouvrir la page [Releases](../../releases/latest) sur le téléphone et toucher `NIVAL-A36.apk`. La mise à jour se pose par-dessus l’ancienne version, sans rien effacer.

| Dossier | Rôle |
|---|---|
| `src/theme.ts`, `src/motion.ts` | Couleurs, typographies, espacements, ombres, ressorts et durées |
| `src/lib/haptics.ts` | Hiérarchie des vibrations |
| `src/art/`, `assets/scenes/` | Paysages : `Landscape` (profondeur, nuit, soleil, lumière), `scenes.ts` (une ligne par fond) |
| `src/instruments/` | `Ruler` (durée, dates, heures), `Effort`, `SleepArc`, `Water` (jauge et verre), `Relief` (visage), `Flag` (records), `Chart` |
| `src/ui/` | Boutons, fiches, chiffres défilants, navigation en verre, capsule dynamique |
| `src/screens/` | Écrans |
| `src/lib/` | Logique pure et testée : cadrans, statistiques, routines, import, export |
| `src/lib/db.ts`, `src/store.ts` | Base SQLite, copies quotidiennes, migrations |
| `src/widgets/` | Six widgets Android |

```bash
npm ci
npm test
npx tsc --noEmit
npx expo run:android
```

Chaque envoi sur `main` lance les tests, compile l’APK, l’installe dans un téléphone virtuel par-dessus la version précédente, parcourt l’application, puis publie.

**Changer un fond :** remplacer le fichier dans `assets/scenes/` (941 × 1672), puis ajuster `line` dans `src/art/scenes.ts` si la ligne de crête n’est pas à la même hauteur.

Règles : une mise à jour ajoute et convertit, elle n’efface jamais une donnée ; une donnée absente n’est jamais affichée comme un zéro ; aucun objectif n’est inventé.
