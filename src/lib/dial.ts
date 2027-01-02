/* Mathématiques des cadrans. Fonctions pures, utilisables sur le fil graphique (worklets) et testées. */
export const TAU = Math.PI * 2;

/** Angle horaire depuis midi, 0..2π. */
export function angleAt(x: number, y: number, cx: number, cy: number) {
  'worklet';
  const a = Math.atan2(x - cx, cy - y);
  return a < 0 ? a + TAU : a;
}
/** Écart le plus court entre deux angles, −π..π : franchir midi n’est jamais un saut. */
export function angleDelta(from: number, to: number) {
  'worklet';
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
export function clamp(v: number, lo: number, hi: number) {
  'worklet';
  return v < lo ? lo : v > hi ? hi : v;
}
export function mod(v: number, n: number) {
  'worklet';
  return ((v % n) + n) % n;
}
/** Position continue la plus proche de `pos` qui affiche `digit` dans une colonne de `base` chiffres. */
export function rollTo(pos: number, digit: number, base: number) {
  'worklet';
  const turn = Math.round((pos - digit) / base);
  return digit + turn * base;
}
/** Chiffre affiché par chaque colonne de HH:MM. */
export function clockDigit(minutes: number, col: 0 | 1 | 2 | 3) {
  'worklet';
  const t = Math.max(0, Math.round(minutes)), h = Math.floor(t / 60), m = t % 60;
  return col === 0 ? Math.floor(h / 10) % 10 : col === 1 ? h % 10 : col === 2 ? Math.floor(m / 10) : m % 10;
}
/** Minutes d’horloge (0..1439) → angle sur un cadran de 24 h, minuit en haut. */
export function dayAngle(min: number) {
  'worklet';
  return (mod(min, 1440) / 1440) * TAU;
}
/** Arrondi au pas, sur 24 h. */
export function snapDay(angle: number, step: number) {
  'worklet';
  return mod(Math.round(((angle / TAU) * 1440) / step) * step, 1440);
}
/** Durée coucher → réveil, minuit compris. Coucher = réveil compte pour 24 h. */
export function nightLength(bed: number, wake: number) {
  'worklet';
  const d = mod(wake - bed, 1440);
  return d === 0 ? 1440 : d;
}
/** Arrivée d’un lancer : la vitesse initiale de la courbe (sortie en puissance 4) égale celle du doigt. */
export function fling(value: number, velocity: number, lo: number, hi: number) {
  'worklet';
  const ms = clamp(360 + Math.abs(velocity) * 9, 360, 1300);
  return { to: clamp(Math.round(value + (velocity * ms) / 4000), lo, hi), ms };
}
/** Un tour du cadran de la semaine : l’objectif s’il existe, sinon une échelle fixe de 10 h (puis 20, 30…). */
export function weekScale(total: number, goal: number | null) {
  'worklet';
  return goal && goal > 0 ? goal : Math.max(1, Math.ceil(total / 600)) * 600;
}
