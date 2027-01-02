/* Géométrie d’un verre évasé (tronc de cône). */
import { clamp } from './dial';

/** Hauteur de l’eau (0 à 1) dans un verre évasé, pour une part `f` de son volume, et l’inverse. `k` = rayon du bas / rayon du haut. */
export function heightFor(f: number, k: number) { 'worklet'; const a = k * k * k; return (Math.cbrt(a + clamp(f, 0, 1) * (1 - a)) - k) / (1 - k); }
export function volumeFor(h: number, k: number) { 'worklet'; const a = k * k * k, r = k + clamp(h, 0, 1) * (1 - k); return (r * r * r - a) / (1 - a); }
