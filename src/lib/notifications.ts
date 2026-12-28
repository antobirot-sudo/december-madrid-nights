import { Platform, Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AppData } from './logic';
import { buildPlan } from './notifPlan';

export const NOTIF_SUPPORTED = Platform.OS === 'android' || Platform.OS === 'ios';
const CHANNEL = 'routines';
export const CATEGORY = 'routine';

let configured = false;

export async function configureNotifications() {
  if (!NOTIF_SUPPORTED || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    // appelé seulement quand l’appli est ouverte : la fin d’un minuteur y est déjà annoncée par l’écran, le son et la vibration
    handleNotification: async (n) => { const show = !(n.request.content.data as { timer?: boolean } | undefined)?.timer; return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    }; },
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Rappels',
      description: 'Séance du jour et défis de l’Avent',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#8FB0CF',
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: 'snooze5', buttonTitle: '+5 min', options: { opensAppToForeground: true } },
    { identifier: 'snooze15', buttonTitle: '+15 min', options: { opensAppToForeground: true } },
    { identifier: 'snooze30', buttonTitle: '+30 min', options: { opensAppToForeground: true } },
  ]);
}

export type PermState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getPermission(): Promise<PermState> {
  if (!NOTIF_SUPPORTED) return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestPermission(): Promise<PermState> {
  if (!NOTIF_SUPPORTED) return 'unsupported';
  await configureNotifications();
  const p = await Notifications.requestPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

export const openSystemSettings = () => Linking.openSettings();

let running: Promise<number> | null = null;
let queued = false;

/** Annule tout et reprogramme selon l’état actuel. Retourne le nombre de notifications planifiées. */
export async function reschedule(data: AppData): Promise<number> {
  if (!NOTIF_SUPPORTED) return 0;
  if (running) {
    queued = true;
    return running;
  }
  running = (async () => {
    try {
      await configureNotifications();
      const perm = await getPermission();
      // On garde les reports (+5/+15/+30) et les tests en cours.
      const existing = await Notifications.getAllScheduledNotificationsAsync();
      for (const n of existing) {
        if (!n.identifier.startsWith('snooze_') && !n.identifier.startsWith('test_') && !n.identifier.startsWith('timer_')) {
          await Notifications.cancelScheduledNotificationAsync(n.identifier);
        }
      }
      if (perm !== 'granted') return 0;
      const cap = Platform.OS === 'ios' ? 60 : 400;
      const plan = buildPlan(data, new Date(), undefined, cap);
      for (const n of plan) {
        await Notifications.scheduleNotificationAsync({
          identifier: n.key,
          content: { title: n.title, body: n.body, data: n.data, categoryIdentifier: CATEGORY, sound: true },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date, channelId: CHANNEL },
        });
      }
      return plan.length;
    } finally {
      running = null;
    }
  })();
  const r = await running;
  if (queued) {
    queued = false;
    return reschedule(data);
  }
  return r;
}

export async function scheduledCount(): Promise<{ count: number; last?: Date }> {
  if (!NOTIF_SUPPORTED) return { count: 0 };
  const all = await Notifications.getAllScheduledNotificationsAsync();
  let last: number | undefined;
  for (const n of all) {
    const t = (n.trigger as { value?: number; date?: number | string } | null);
    const v = typeof t?.value === 'number' ? t.value : t?.date ? new Date(t.date).getTime() : undefined;
    if (v && (!last || v > last)) last = v;
  }
  return { count: all.length, last: last ? new Date(last) : undefined };
}

export async function sendTest(name: string) {
  if (!NOTIF_SUPPORTED) return false;
  await configureNotifications();
  await Notifications.scheduleNotificationAsync({
    identifier: `test_${Date.now()}`,
    content: {
      title: 'NIVAL',
      body: `Test réussi${name ? ', ' + name : ''}. Tes rappels arriveront comme celui-ci.`,
      categoryIdentifier: CATEGORY,
      data: { test: true },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, repeats: false, channelId: CHANNEL },
  });
  return true;
}

export async function snooze(content: Notifications.NotificationContent, minutes: number) {
  await Notifications.scheduleNotificationAsync({
    identifier: `snooze_${Date.now()}`,
    content: {
      title: content.title ?? 'Rappel',
      body: content.body ?? '',
      data: content.data,
      categoryIdentifier: CATEGORY,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: minutes * 60, repeats: false, channelId: CHANNEL },
  });
}
