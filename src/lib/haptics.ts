/* Vibrations de NIVAL : un vocabulaire court et constant, limité en fréquence, entièrement désactivable. */
import { Platform } from 'react-native';
import * as H from 'expo-haptics';

let enabled = true;
export const setHaptics = (on: boolean) => { enabled = on; };
let last = 0;
const A = H.AndroidHaptics;
const run = (droid: H.AndroidHaptics, other: () => Promise<void>, gap = 0) => {
  if (!enabled || Platform.OS === 'web') return;
  const t = Date.now(); if (t - last < gap) return; last = t;
  (Platform.OS === 'android' ? H.performAndroidHapticsAsync(droid) : other()).catch(() => {});
};
export const haptic = {
  /** changement de valeur */ value: () => run(A.Clock_Tick, H.selectionAsync, 24),
  /** passage d’une graduation */ tick: () => run(A.Segment_Tick, H.selectionAsync, 28),
  /** changement d’onglet */ tab: () => run(A.Virtual_Key, () => H.impactAsync(H.ImpactFeedbackStyle.Light), 40),
  /** validation */ confirm: () => run(A.Confirm, () => H.notificationAsync(H.NotificationFeedbackType.Success)),
  /** appui prolongé reconnu */ long: () => run(A.Long_Press, () => H.impactAsync(H.ImpactFeedbackStyle.Medium)),
  /** erreur */ error: () => run(A.Reject, () => H.notificationAsync(H.NotificationFeedbackType.Error)),
  /** confirmation importante */ double: () => { haptic.confirm(); setTimeout(haptic.confirm, 130); },
  /** fin de minuteur : trois impulsions */ timerEnd: () => { [0, 220, 440].forEach((d) => setTimeout(() => { if (enabled && Platform.OS !== 'web') H.notificationAsync(H.NotificationFeedbackType.Success).catch(() => {}); }, d)); },
};
