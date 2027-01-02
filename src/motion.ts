/* Système de mouvement. Une seule source pour les durées et les ressorts ; tout est interruptible. */
import { AccessibilityInfo } from 'react-native';
import { Easing, WithSpringConfig, makeMutable, withSpring, withTiming } from 'react-native-reanimated';

export const MS = { press: 90, release: 180, tab: 260, sheet: 360, island: 320, digits: 280, wave: 420, fill: 450, calm: 800, step: 350 } as const;

export const SPRING = {
  /** suit le doigt ou rejoint une cible proche */
  firm: { damping: 30, stiffness: 420, mass: 0.8 },
  /** déplacements d’ensemble */
  smooth: { damping: 26, stiffness: 210, mass: 1 },
  /** gelée : dépasse un peu sa cible puis se pose */
  jelly: { damping: 13, stiffness: 260, mass: 0.9 },
  /** ouverture d’une fiche : la goutte s’étire, dépasse, se pose */
  pour: { damping: 19, stiffness: 185, mass: 1 },
  /** traîne volontairement derrière `firm` : c’est l’écart qui étire le verre */
  trail: { damping: 22, stiffness: 130, mass: 1 },
} satisfies Record<string, WithSpringConfig>;

export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/** 1 quand les mouvements sont réduits (réglage NIVAL ou Android). Lisible depuis les deux fils. */
export const reduced = makeMutable(0);
let app = false, system = false;
const sync = () => { reduced.value = app || system ? 1 : 0; };
export const setReduced = (on: boolean) => { app = on; sync(); };
export const isReduced = () => app || system;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { system = !!v; sync(); }).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => { system = v; sync(); });

export function spring(to: number, cfg: WithSpringConfig = SPRING.smooth, velocity?: number) {
  'worklet';
  if (reduced.value) return withTiming(to, { duration: 1 });
  return withSpring(to, velocity === undefined ? cfg : { ...cfg, velocity });
}
export function ease(to: number, ms: number, done?: (finished?: boolean) => void) {
  'worklet';
  return withTiming(to, { duration: reduced.value ? 1 : ms, easing: EASE }, done);
}
