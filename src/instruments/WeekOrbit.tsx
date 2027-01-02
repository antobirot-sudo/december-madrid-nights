/* WEEKLY ORBIT : le temps de sport de la semaine. Un segment par activité, proportionnel à sa durée. */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { C } from '../theme';
import { SPRING, ease, spring } from '../motion';
import { TAU, weekScale } from '../lib/dial';
import { T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Bead, Ring, Ticks, geometry, useBeadAt } from './parts';

const MAX = 24;
export function WeekOrbit({ size, parts, goal, caption, label = 'CETTE SEMAINE', wave }: { size: number; parts: number[]; goal: number | null; caption: string; label?: string; wave?: SharedValue<number> }) {
  const g = useMemo(() => geometry(size), [size]);
  const total = Math.round(parts.reduce((a, b) => a + b, 0)), full = weekScale(total, goal), ratio = Math.min(1, total / full);
  const end = useSharedValue(0), reveal = useSharedValue(0);
  useEffect(() => { reveal.value = ease(1, 900); }, [reveal]);
  useEffect(() => { end.value = spring(ratio, SPRING.trail); }, [ratio, end]);
  const angle = useDerivedValue(() => Math.min(0.99999, end.value) * TAU);
  const bead = useBeadAt(angle, g, g.R * 0.93);
  const edges = useMemo(() => { let a = 0; const k = total > full ? total : full; return parts.slice(0, MAX).map((m) => { const s = a; a += m / k; return [s, a] as const; }); }, [parts, full, total]);
  const num = g.R * (total >= 600 ? 0.5 : 0.58), h = Math.floor(total / 60), m = String(total % 60).padStart(2, '0');
  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Ring g={g} cursor={angle} near={0.55} reveal={reveal} wave={wave} waveAt={angle} />
        <Ticks g={g} inset={g.R * 0.01} />
        {edges.map(([a, b], i) => <Segment key={i} a={a} b={b} end={end} g={g} last={i === edges.length - 1} />)}
        <Bead x={bead.x} y={bead.y} r={Math.max(11, g.R * 0.1)} />
      </Canvas>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <T v="caps" style={{ marginBottom: g.R * 0.04 }}>{label}</T>
        <Roll text={`${h} h ${m}`} size={num} />
        <T v="sub" style={{ marginTop: g.R * 0.05, fontSize: 16 }}>{caption}</T>
      </View>
    </View>
  );
}
function Segment({ a, b, end, g, last }: { a: number; b: number; end: SharedValue<number>; g: ReturnType<typeof geometry>; last: boolean }) {
  const w = g.R * 0.075, r = g.R * 0.905, gap = 0.0038;
  const path = useMemo(() => Skia.PathBuilder.Make().addArc({ x: g.c - r, y: g.c - r, width: r * 2, height: r * 2 }, -90, 359.99).build(), [g, r]);
  const s = a + (a > 0 ? gap : 0);
  const e = useDerivedValue(() => Math.max(s, Math.min(b - (last ? 0 : gap), end.value)), [s, b, last]);
  const o = useDerivedValue(() => (end.value > s + 0.0005 ? 1 : 0), [s]);
  return <Path path={path} style="stroke" strokeWidth={w} strokeCap="butt" color={C.blue} start={s} end={e} opacity={o} />;
}
