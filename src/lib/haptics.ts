/* Hiérarchie des vibrations. Très léger → léger → moyen → double. Désactivable, et Android garde le dernier mot. */
import { Platform } from 'react-native';
import * as H from 'expo-haptics';

let enabled = true;
export const setHaptics = (on: boolean) => { enabled = on; };
let last = 0;
const A = H.AndroidHaptics;
const run = (droid: H.AndroidHaptics, other: () => Promise<void>, gap = 0) => {
  if (!enabled || Platform.OS === 'web') return;
  const t = Date.now();
  if (t - last < gap) return;
  last = t;
  (Platform.OS === 'android' ? H.performAndroidHapticsAsync(droid) : other()).catch(() => {});
};
const impact = (s: H.ImpactFeedbackStyle) => () => H.impactAsync(s);

export const haptic = {
  /** très léger : graduation, changement de date, curseur */
  tick: () => run(A.Segment_Frequent_Tick, H.selectionAsync, 26),
  /** passage de cinq minutes : plus perceptible */
  step: () => run(A.Segment_Tick, H.selectionAsync, 26),
  /** passage d’une graduation longue (quart d’heure, heure, mois) */
  mark: () => run(A.Clock_Tick, impact(H.ImpactFeedbackStyle.Light), 30),
  /** léger : onglet, sport, case */
  light: () => run(A.Virtual_Key, impact(H.ImpactFeedbackStyle.Light), 40),
  /** moyen : enregistrement, routine terminée */
  success: () => run(A.Confirm, impact(H.ImpactFeedbackStyle.Medium)),
  /** double impulsion discrète : nouveau repère personnel */
  double: () => { haptic.success(); setTimeout(haptic.success, 140); },
  /** suppression : retour distinct, plus sourd */
  remove: () => run(A.Gesture_End ?? A.Virtual_Key_Release, impact(H.ImpactFeedbackStyle.Heavy)),
  error: () => run(A.Reject, () => H.notificationAsync(H.NotificationFeedbackType.Error)),
};
