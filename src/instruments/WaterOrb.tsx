/* Hydratation : particules bleues à surface ondulée dans une couronne. Au repos, plus rien ne bouge. */
import React, { useEffect, useMemo, useRef } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { Canvas, Fill, Path, Shader, Skia } from '@shopify/react-native-skia';
import { cancelAnimation, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, Easing } from 'react-native-reanimated';
import { C } from '../theme';
import { MS, SPRING, ease, reduced, spring } from '../motion';
import { TAU } from '../lib/dial';
import { Bead, Ring, Ticks, geometry, useBeadAt } from './parts';
import { waterEffect } from './shaders';

/** Sans objectif personnel, le cercle plein vaut 2 litres : une échelle de lecture, pas une recommandation. */
export const SCALE_ML = 2000;
export function WaterOrb({ size, ml, goal, simple, children }: { size: number; ml: number; goal: number | null; simple?: boolean; children?: React.ReactNode }) {
  const g = useMemo(() => geometry(size, simple ? 4 : 6), [size, simple]);
  const full = goal ?? Math.max(SCALE_ML, Math.ceil(ml / SCALE_ML) * SCALE_ML), ratio = Math.min(1, ml / full);
  const level = useSharedValue(0), amp = useSharedValue(1), phase = useSharedValue(1.5), bubble = useSharedValue(0), end = useSharedValue(0), prev = useRef<number | null>(null);
  // la surface garde de la place pour le chiffre : de 6 % à 60 % de la hauteur
  const at = (r: number) => (r <= 0 ? 0 : simple ? 0.1 + r * 0.6 : 0.07 + r * 0.37);
  useEffect(() => {
    const first = prev.current === null, diff = ml - (prev.current ?? 0); prev.current = ml;
    end.value = spring(ratio, SPRING.trail);
    if (first || reduced.value) { level.value = ease(at(ratio), 700); return; }
    if (!diff) return;
    level.value = withTiming(at(ratio), { duration: MS.fill, easing: Easing.out(Easing.cubic) });
    cancelAnimation(amp); cancelAnimation(phase);
    amp.value = withSequence(withTiming(2.1, { duration: 160, easing: Easing.out(Easing.quad) }), withDelay(120, withTiming(1, { duration: MS.calm + 300, easing: Easing.out(Easing.cubic) })));
    phase.value = withTiming(phase.value + 7.5, { duration: MS.fill + MS.calm + 300, easing: Easing.out(Easing.cubic) });
    if (diff > 0) { bubble.value = 0.001; bubble.value = withTiming(1, { duration: 1250, easing: Easing.linear }); }
  }, [ml, ratio]); // eslint-disable-line react-hooks/exhaustive-deps
  const u = useDerivedValue(() => ({ c: [g.c, g.c], R: g.R * (simple ? 0.9 : 0.86), level: level.value, phase: phase.value, amp: g.R * (simple ? 0.17 : 0.11) * amp.value, s: Math.max(3, g.R * (simple ? 0.062 : 0.041)), aa: Math.max(0.28, 0.75 / PixelRatio.get()), bubble: bubble.value, show: level.value > 0.001 ? 1 : 0 }), [g, simple]);
  const angle = useDerivedValue(() => Math.min(0.99999, end.value) * TAU), bead = useBeadAt(angle, g);
  const arc = useMemo(() => Skia.PathBuilder.Make().addArc({ x: g.c - g.arcR, y: g.c - g.arcR, width: g.arcR * 2, height: g.arcR * 2 }, -90, 359.99).build(), [g]);
  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Fill><Shader source={waterEffect()} uniforms={u} /></Fill>
        <Ring g={g} cursor={angle} near={simple ? 0 : 0.5} count={simple ? 84 : 180} dim={simple ? 0.85 : 1} />
        {!simple && <Ticks g={g} />}
        {/* l’arc et la bille n’apparaissent qu’avec un objectif personnel : sans lui, il n’y a pas de progression à montrer */}
        {!simple && goal ? <><Path path={arc} style="stroke" strokeWidth={2.4} strokeCap="round" color={C.blue} start={0} end={end} /><Bead x={bead.x} y={bead.y} r={Math.max(12, g.R * 0.108)} /></> : null}
      </Canvas>
      {children ? <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { alignItems: 'center', paddingTop: size * 0.27 }]}>{children}</View> : null}
    </View>
  );
}
