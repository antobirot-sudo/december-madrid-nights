/* Pièces communes à tous les cadrans : couronne, graduations, bille de verre. */
import React, { useMemo } from 'react';
import { PixelRatio } from 'react-native';
import { BlurMask, Circle, Fill, Group, Path, RadialGradient, Shader, Skia, LinearGradient, vec } from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';
import { C } from '../theme';
import { TAU } from '../lib/dial';
import { ringEffect } from './shaders';

/** Lissage des points, selon la densité de l’écran. */
export const AA = Math.max(0.28, 0.75 / PixelRatio.get());

/** Géométrie d’un cadran de diamètre `size`, halo compris. */
export function geometry(size: number, rows = 6) {
  const c = size / 2;
  // couronne + halo tiennent dans la moitié de la toile
  const R = c / (1 + 0.029 * (rows + 1.9));
  return { c, R, gap: R * 0.029, rows, tickOut: R * 0.955, arcR: R * 0.835 };
}
export type Geo = ReturnType<typeof geometry>;

export interface RingProps {
  g: Geo;
  cursor?: SharedValue<number>;
  /** 0 = aucun effet de proximité, 1 = bille présente */
  near?: number;
  speed?: SharedValue<number>;
  wave?: SharedValue<number>;
  waveAt?: SharedValue<number>;
  arc?: SharedValue<number[]>;
  reveal?: SharedValue<number>;
  dim?: number;
  count?: number;
}
export function Ring({ g, cursor, near = 0, speed, wave, waveAt, arc, reveal, dim = 1, count = 180 }: RingProps) {
  const u = useDerivedValue(() => ({
    c: [g.c, g.c], R: g.R, gap: g.gap, count, rows: g.rows, aa: AA,
    cursor: cursor?.value ?? 0, near, speed: speed?.value ?? 0,
    wave: wave?.value ?? 0, waveAt: waveAt?.value ?? 0,
    arc: arc?.value ?? [0, 0], arcOn: arc ? 1 : 0, dim, reveal: reveal?.value ?? 1,
  }), [g, near, dim, count]);
  return <Fill><Shader source={ringEffect()} uniforms={u} /></Fill>;
}

/** Graduations. `n` au total, longue toutes les `every`. */
export function Ticks({ g, n = 60, every = 5, color = C.night, inset = 0, opacity = 1 }: { g: Geo; n?: number; every?: number; color?: string; inset?: number; opacity?: number }) {
  const [small, big] = useMemo(() => {
    const a = Skia.PathBuilder.Make(), b = Skia.PathBuilder.Make();
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU, long = i % every === 0, r1 = g.tickOut - inset, r0 = r1 - g.R * (long ? 0.085 : 0.045);
      const p = long ? b : a;
      p.moveTo(g.c + Math.sin(t) * r0, g.c - Math.cos(t) * r0);
      p.lineTo(g.c + Math.sin(t) * r1, g.c - Math.cos(t) * r1);
    }
    return [a.build(), b.build()];
  }, [g.c, g.R, n, every, inset]);
  return (
    <Group opacity={opacity}>
      <Path path={small} style="stroke" strokeWidth={Math.max(0.9, g.R * 0.0105)} strokeCap="round" color={color} opacity={0.72} />
      <Path path={big} style="stroke" strokeWidth={Math.max(1, g.R * 0.0125)} strokeCap="round" color={color} />
    </Group>
  );
}

/** Bille : socle blanc, sphère bleue, reflet. Le reflet reste en haut à gauche quelle que soit la position. */
export function Bead({ x, y, r, press }: { x: SharedValue<number>; y: SharedValue<number>; r: number; press?: SharedValue<number> }) {
  const tf = useDerivedValue(() => [{ translateX: x.value }, { translateY: y.value }, { scale: 1 + 0.16 * (press?.value ?? 0) }]);
  const s = r * 0.56;
  return (
    <Group transform={tf}>
      <Circle cx={0} cy={r * 0.22} r={r * 0.98} color="rgba(17, 98, 191, 0.30)"><BlurMask blur={r * 0.34} style="normal" /></Circle>
      <Circle cx={0} cy={0} r={r}><LinearGradient start={vec(0, -r)} end={vec(0, r)} colors={['#FFFFFF', '#E6F0FB']} /></Circle>
      <Circle cx={0} cy={0} r={r - 0.4} style="stroke" strokeWidth={0.8} color="rgba(131, 178, 215, 0.45)" />
      <Circle cx={0} cy={0} r={s}><RadialGradient c={vec(-s * 0.3, -s * 0.38)} r={s * 1.55} colors={['#5CA4FF', C.blue, '#0E54AC']} positions={[0, 0.55, 1]} /></Circle>
      <Circle cx={-s * 0.34} cy={-s * 0.38} r={s * 0.26} color="rgba(255, 255, 255, 0.95)"><BlurMask blur={s * 0.08} style="normal" /></Circle>
    </Group>
  );
}

/** Position de la bille pour un angle donné. */
export function useBeadAt(angle: SharedValue<number>, g: Geo, radius = g.R * 1.005) {
  const x = useDerivedValue(() => g.c + Math.sin(angle.value) * radius, [g, radius]);
  const y = useDerivedValue(() => g.c - Math.cos(angle.value) * radius, [g, radius]);
  return { x, y };
}
