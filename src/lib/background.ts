import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';

/* L’ancienne synchro du Google Sheet n’existe plus : on désinscrit la tâche de fond si elle traîne encore. */
export const SHEET_TASK = 'december-sheet-sync';

if (Platform.OS !== 'web') {
  TaskManager.defineTask(SHEET_TASK, async () => BackgroundTask.BackgroundTaskResult.Success);
}

export async function cleanupBackgroundTask() {
  if (Platform.OS === 'web') return;
  try {
    if (await TaskManager.isTaskRegisteredAsync(SHEET_TASK)) await BackgroundTask.unregisterTaskAsync(SHEET_TASK);
  } catch {}
}
