# NIVAL · Signal

Application personnelle de sport, de santé et de progression pour Android. Expo SDK 58, React Native, TypeScript.

**Installer :** ouvrir la page [Releases](../../releases/latest) sur le téléphone et toucher `NIVAL.apk`. La mise à jour se pose par-dessus l’ancienne version, sans rien effacer.

| Dossier | Rôle |
|---|---|
| `src/signal/` | Moteur graphique WebGL : scènes, shaders, chiffres en points, navigation en verre |
| `src/screens/`, `src/components/` | Écrans et composants |
| `src/lib/` | Logique pure et testée : statistiques, minuteurs, import, export |
| `src/store.ts`, `src/vault.ts` | Données sur le téléphone, migrations, coffre chiffré |
| `src/echo/` | Conversation, outils exécutés localement, analyses sans IA |
| `src/widgets/` | Sept widgets Android |
| `supabase/` | Serveur ECHO, base et règles d’accès |

```bash
npm ci
npm test            # logique, statistiques, serveur et base
npx tsc --noEmit
npx expo start
```

Chaque envoi sur `main` lance les tests, compile l’APK, l’ouvre dans un téléphone virtuel, puis le publie. Activer l’IA : [docs/ECHO.md](docs/ECHO.md).

Règle de base : une mise à jour ajoute et convertit, elle n’efface jamais une donnée. Une copie complète est faite avant chaque changement de format.
