/* Points qui se réorganisent : anneau → coche, nuage → monogramme. Chaque point part de sa place et rejoint la nouvelle. */
import React, { useMemo } from 'react';
import { Points, SkPoint } from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';
import { C } from '../theme';
import { TAU } from '../lib/dial';

/** Répartit `n` points à intervalles réguliers le long d’une ligne brisée. */
export function along(line: [number, number][], n: number): [number, number][] {
  const seg = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])), total = seg.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, k) => {
    let d = (k / (n - 1)) * total, i = 0;
    while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
    const t = seg[i] ? d / seg[i] : 0;
    return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t];
  });
}
export function onCircle(n: number, r: number, c: number, turn = 0): [number, number][] { return Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU; return [c + Math.sin(a) * r, c - Math.cos(a) * r]; }); }
/** Monogramme : deux montants, une diagonale, et la bille d’Orbit au sommet du second montant. */
export const N_LINES: [number, number][][] = [[[0, 1], [0, 0]], [[0, 0], [0.78, 1]], [[0.78, 1], [0.78, 0.14]]];
export const N_BEAD: [number, number] = [0.78, 0.01];

export function Morph({ from, to, t, size = 4, color = C.blue, stagger = 0.35 }: { from: [number, number][]; to: [number, number][]; t: SharedValue<number>; size?: number; color?: string; stagger?: number }) {
  const n = Math.min(from.length, to.length);
  const a = useMemo(() => from.flat(), [from]), b = useMemo(() => to.flat(), [to]);
  const pts = useDerivedValue(() => {
    const out: SkPoint[] = [];
    for (let i = 0; i < n; i++) {
      const d = (i / n) * stagger, k0 = Math.min(1, Math.max(0, (t.value - d) / (1 - stagger))), k = k0 * k0 * (3 - 2 * k0);
      const x0 = a[i * 2], y0 = a[i * 2 + 1], dx = b[i * 2] - x0, dy = b[i * 2 + 1] - y0, bow = Math.sin(k * Math.PI) * 0.16;
      out.push({ x: x0 + dx * k - dy * bow, y: y0 + dy * k + dx * bow });
    }
    return out;
  }, [a, b, n, stagger]);
  return <Points points={pts} mode="points" style="stroke" strokeWidth={size} strokeCap="round" color={color} />;
}
