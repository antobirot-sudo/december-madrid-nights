import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { useStore } from '../store';
import { reschedule } from './notifications';
import { dataOf } from '../store';

export const SHEET_TASK = 'december-sheet-sync';

/* Exécutée par Android en arrière-plan, au moment qu’il choisit (au plus souvent toutes les heures). */
if (Platform.OS !== 'web') {
  TaskManager.defineTask(SHEET_TASK, async () => {
    try {
      await useStore.persist.rehydrate();
      const st = useStore.getState();
      if (!st.settings.sheetAuto) return BackgroundTask.BackgroundTaskResult.Success;
      await st.syncSheet();
      // en profite pour prolonger les rappels programmés
      await reschedule(dataOf(useStore.getState())).catch(() => {});
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function setupBackgroundSync(enabled: boolean) {
  if (Platform.OS === 'web') return;
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(SHEET_TASK);
    if (enabled && !registered) await BackgroundTask.registerTaskAsync(SHEET_TASK, { minimumInterval: 60 });
    if (!enabled && registered) await BackgroundTask.unregisterTaskAsync(SHEET_TASK);
  } catch {
    // tâches de fond indisponibles (ex. Expo Go) : la synchro à l’ouverture prend le relais
  }
}
