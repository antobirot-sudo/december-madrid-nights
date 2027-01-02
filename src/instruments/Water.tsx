/* Eau : jauge verticale graduée et verre réaliste. Le niveau est toujours calculé à partir de la quantité, jamais estimé. */
import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurMask, Canvas, Circle, Group, LinearGradient, Path, RoundedRect, Skia, rect, rrect, vec } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Easing, SharedValue, useAnimatedReaction, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ease, reduced } from '../motion';
import { clamp } from '../lib/dial';
import { heightFor, volumeFor } from '../lib/glass';
import { haptic } from '../lib/haptics';
import { T } from '../ui/base';

/** Sans objectif personnel, la jauge va jusqu’à 2 litres, puis s’agrandit : une échelle de lecture, pas une recommandation. */
export const scaleOf = (ml: number, goal: number | null) => Math.max(goal ?? 2000, Math.ceil(ml / 500) * 500);

/** Ondulation et bulles, lancées à chaque ajout puis immobiles. */
function useSplash(ml: number) {
  const phase = useSharedValue(0.6), amp = useSharedValue(1), bubble = useSharedValue(1), prev = useRef<number | null>(null);
  useEffect(() => {
    const d = prev.current === null ? 0 : ml - prev.current; prev.current = ml; if (!d || reduced.value) return;
    phase.value = withTiming(phase.value + 7.5, { duration: 1700, easing: Easing.out(Easing.quad) });
    amp.value = withSequence(withTiming(d > 0 ? 4.6 : 3, { duration: 170 }), withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
    if (d > 0) { bubble.value = 0; bubble.value = withDelay(60, withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) })); }
  }, [ml, phase, amp, bubble]);
  return { phase, amp, bubble };
}
const BUBBLES = [[0.24, 2.1, 0], [0.62, 1.5, 0.12], [0.44, 2.6, 0.2], [0.76, 1.8, 0.28], [0.34, 1.3, 0.36]];
function Bubbles({ x, w, bottom, level, t }: { x: number; w: number; bottom: number; level: SharedValue<number>; t: SharedValue<number> }) {
  return <>{BUBBLES.map(([px, r, d], i) => <Bubble key={i} cx={x + px * w} r={r} d={d} bottom={bottom} level={level} t={t} />)}</>;
}
function Bubble({ cx, r, d, bottom, level, t }: { cx: number; r: number; d: number; bottom: number; level: SharedValue<number>; t: SharedValue<number> }) {
  const k = useDerivedValue(() => clamp((t.value - d) / (1 - d), 0, 1)), y = useDerivedValue(() => bottom - 8 - (bottom - 12 - level.value) * k.value), x = useDerivedValue(() => cx + Math.sin(k.value * 9 + d * 20) * 2.2), o = useDerivedValue(() => (k.value <= 0 || k.value >= 1 ? 0 : 0.85 * (1 - k.value * 0.7)));
  return <Circle cx={x} cy={y} r={r} opacity={o} style="stroke" strokeWidth={0.9} color="#FFFFFF" />;
}

export function WaterGauge({ ml, goal, height, width = 148 }: { ml: number; goal: number | null; height: number; width?: number }) {
  const W = 66, x = width - W - 10, top = 12, bottom = height - 14, full = scaleOf(ml, goal), span = bottom - top - 18, { phase, amp, bubble } = useSplash(ml);
  // niveau linéaire : chaque graduation vaut exactement la même quantité
  const yOf = (v: number) => bottom - (v / full) * span, level = useSharedValue(yOf(0));
  useEffect(() => { level.value = ease(yOf(ml), 720); }, [ml, full, height]); // eslint-disable-line react-hooks/exhaustive-deps
  const tube = rrect(rect(x, top, W, bottom - top), W / 2, W / 2);
  const surf = (ph: number, k: number) => useDerivedValue(() => { const b = Skia.PathBuilder.Make(), y = level.value; b.moveTo(x, bottom + 4); for (let i = 0; i <= W; i += 3) b.lineTo(x + i, y + Math.sin(i * 0.105 * k + phase.value + ph) * amp.value * 0.9); b.lineTo(x + W, bottom + 4); b.close(); return b.build(); }, [x, bottom]); // eslint-disable-line react-hooks/rules-of-hooks
  const back = surf(2.1, 0.8), front = surf(0, 1), on = useDerivedValue(() => (ml > 0 ? 1 : 0)), every = full > 4000 ? 1000 : 500, marks = Array.from({ length: Math.floor(full / 250) + 1 }, (_, i) => i * 250);
  const ticks = useMemo(() => { const a = Skia.PathBuilder.Make(), b = Skia.PathBuilder.Make(); for (const v of marks) { const big = v % every === 0, y = yOf(v), p = big ? b : a; p.moveTo(x - 8, y); p.lineTo(x - (big ? 22 : 15), y); } return [a.build(), b.build()]; }, [full, height]); // eslint-disable-line react-hooks/exhaustive-deps
  const goalY = goal ? yOf(goal) : 0;
  return (
    <View style={{ width, height }} accessible accessibilityLabel={`Jauge : ${ml} millilitres sur une échelle de ${full}`}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <RoundedRect x={x} y={top + 8} width={W} height={bottom - top} r={W / 2} color="rgba(49, 75, 120, 0.20)"><BlurMask blur={12} style="normal" /></RoundedRect>
        <Group clip={tube}>
          <RoundedRect rect={tube}><LinearGradient start={vec(x, 0)} end={vec(x + W, 0)} colors={['rgba(255,255,255,0.72)', 'rgba(255,255,255,0.30)', 'rgba(255,255,255,0.58)']} /></RoundedRect>
          <Path path={back} opacity={on} color="rgba(157, 203, 243, 0.62)" />
          <Path path={front} opacity={on}><LinearGradient start={vec(0, top)} end={vec(0, bottom)} colors={['#BFE0F8', '#8FC1EC', '#5F9FD8']} /></Path>
          <Bubbles x={x + 8} w={W - 16} bottom={bottom} level={level} t={bubble} />
          {/* volume : ombre des bords, reflet vertical */}
          <RoundedRect rect={tube} style="stroke" strokeWidth={9} color="rgba(49, 95, 137, 0.20)"><BlurMask blur={6} style="normal" /></RoundedRect>
          <RoundedRect x={x + 9} y={top + 20} width={6} height={bottom - top - 50} r={3}><LinearGradient start={vec(0, top)} end={vec(0, bottom)} colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.35)']} /><BlurMask blur={1.6} style="normal" /></RoundedRect>
          <RoundedRect x={x + W - 11} y={top + 34} width={2.5} height={bottom - top - 90} r={2} color="rgba(255,255,255,0.6)" />
        </Group>
        <RoundedRect rect={tube} style="stroke" strokeWidth={1.4}><LinearGradient start={vec(x, top)} end={vec(x + W, bottom)} colors={['#FFFFFF', 'rgba(157,203,243,0.75)', '#FFFFFF']} /></RoundedRect>
        <Path path={ticks[0]} style="stroke" strokeWidth={1} color="rgba(44, 51, 80, 0.38)" strokeCap="round" /><Path path={ticks[1]} style="stroke" strokeWidth={1.4} color="rgba(44, 51, 80, 0.75)" strokeCap="round" />
        {goal ? <RoundedRect x={x - 6} y={goalY - 1} width={W + 12} height={2} r={1} color="rgba(13, 15, 18, 0.75)" /> : null}
      </Canvas>
      {marks.filter((v) => v % every === 0 && v > 0).map((v) => <View key={v} pointerEvents="none" style={{ position: 'absolute', right: width - x + 28, top: yOf(v) - 9 }}><T v="small" style={{ fontSize: 12, lineHeight: 18 }}>{String(v / 1000).replace('.', ',')}</T></View>)}
    </View>
  );
}

/* ───────── Verre ───────── */
const K = 0.72;
export function Tumbler({ ml, max, width, height, onDrag }: { ml: number; max: number; width: number; height: number; onDrag: (ml: number) => void }) {
  const Rt = Math.min(92, width * 0.27), Rb = Rt * K, cx = width / 2 + 18, top = 20, bottom = height - 26, base = 11, inner = bottom - base, tall = inner - top - 10, { phase, amp, bubble } = useSplash(ml);
  const yOf = (v: number) => inner - heightFor(v / max, K) * tall, level = useSharedValue(yOf(ml)), cur = useSharedValue(ml);
  useEffect(() => { cur.value = ml; level.value = ease(yOf(ml), 380); }, [ml, max, height]); // eslint-disable-line react-hooks/exhaustive-deps
  useAnimatedReaction(() => cur.value, (v, p) => { if (p !== null && v !== p && v % 50 === 0) scheduleOnRN(haptic.step); });
  const pan = usePanGesture({ activeOffsetY: [-4, 4], failOffsetX: [-22, 22], onUpdate: (e) => { 'worklet'; const v = Math.max(10, Math.round((volumeFor((inner - e.y) / tall, K) * max) / 10) * 10); if (v !== cur.value) { cur.value = v; scheduleOnRN(onDrag, v); } } });
  const half = (y: number) => { 'worklet'; return Rb + ((inner - y) / (inner - top)) * (Rt - Rb); };
  const shape = useMemo(() => { const b = Skia.PathBuilder.Make(), q = 13; b.moveTo(cx - Rt, top); b.lineTo(cx - Rb, bottom - q); b.quadTo(cx - Rb + 1, bottom, cx - Rb + q, bottom); b.lineTo(cx + Rb - q, bottom); b.quadTo(cx + Rb - 1, bottom, cx + Rb, bottom - q); b.lineTo(cx + Rt, top); b.close(); return b.build(); }, [cx, Rt, Rb, bottom]);
  const body = useDerivedValue(() => { const y = level.value, w = half(y) - 5, b = Skia.PathBuilder.Make(), wb = Rb - 6; b.moveTo(cx - w, y); for (let i = 0; i <= 24; i++) { const u = i / 24; b.lineTo(cx - w + 2 * w * u, y + Math.sin(u * Math.PI) * 5 + Math.sin(u * 8 + phase.value) * amp.value * 0.55); } b.lineTo(cx + wb, inner - 9); b.quadTo(cx + wb - 1, inner, cx + wb - 10, inner); b.lineTo(cx - wb + 10, inner); b.quadTo(cx - wb + 1, inner, cx - wb, inner - 9); b.close(); return b.build(); }, [cx, Rb, Rt, inner]);
  const skin = useDerivedValue(() => { const y = level.value, w = half(y) - 5; return Skia.PathBuilder.Make().addOval({ x: cx - w, y: y - 5, width: w * 2, height: 10 }).build(); }, [cx, Rb, Rt, inner]);
  const rim = useMemo(() => Skia.PathBuilder.Make().addOval({ x: cx - Rt, y: top - 6, width: Rt * 2, height: 12 }).build(), [cx, Rt]), step = max > 500 ? 250 : 100, minor = max > 500 ? 50 : 25, scaleX = cx - Rt - 20;
  const grad = useMemo(() => { const a = Skia.PathBuilder.Make(), b = Skia.PathBuilder.Make(); for (let v = 0; v <= max; v += minor) { const y = yOf(v), big = v % step === 0, p = big ? b : a; p.moveTo(scaleX, y); p.lineTo(scaleX - (big ? 15 : 8), y); } return [a.build(), b.build()]; }, [max, height, width]); // eslint-disable-line react-hooks/exhaustive-deps
  const cursor = useDerivedValue(() => level.value - 1.2), labels: number[] = []; for (let v = step; v <= max; v += step) labels.push(v);
  return (
    <GestureDetector gesture={pan}>
      <View style={{ width, height }} accessible accessibilityRole="adjustable" accessibilityLabel={`Verre : ${ml} millilitres. Glisse verticalement pour changer`}>
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <RoundedRect x={cx - Rb} y={bottom - 6} width={Rb * 2} height={14} r={8} color="rgba(49, 75, 120, 0.34)"><BlurMask blur={10} style="normal" /></RoundedRect>
          <Path path={shape}><LinearGradient start={vec(cx - Rt, 0)} end={vec(cx + Rt, 0)} colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0.14)', 'rgba(255,255,255,0.56)']} positions={[0, 0.2, 0.78, 1]} /></Path>
          <Path path={body}><LinearGradient start={vec(0, top)} end={vec(0, bottom)} colors={['rgba(190,223,247,0.80)', 'rgba(126,184,232,0.84)', 'rgba(84,150,210,0.90)']} /></Path>
          <Group clip={shape}><Bubbles x={cx - Rb + 10} w={Rb * 2 - 20} bottom={inner} level={level} t={bubble} /></Group>
          <Path path={skin} color="rgba(226, 241, 252, 0.92)" /><Path path={skin} style="stroke" strokeWidth={1} color="rgba(255,255,255,0.95)" />
          {/* fond épais, parois et reflets */}
          <RoundedRect x={cx - Rb + 9} y={inner + 1} width={Rb * 2 - 18} height={base - 4} r={4} color="rgba(255,255,255,0.55)" />
          <Group clip={shape}><Path path={shape} style="stroke" strokeWidth={10} color="rgba(49, 95, 137, 0.20)"><BlurMask blur={6} style="normal" /></Path><RoundedRect x={cx - Rt * 0.74} y={top + 16} width={9} height={tall * 0.82} r={5} transform={[{ skewX: 0.10 }]} origin={vec(cx - Rt * 0.7, top)} color="rgba(255,255,255,0.62)"><BlurMask blur={2.4} style="normal" /></RoundedRect></Group>
          <Path path={shape} style="stroke" strokeWidth={1.5} strokeJoin="round"><LinearGradient start={vec(cx - Rt, top)} end={vec(cx + Rt, bottom)} colors={['#FFFFFF', 'rgba(157,203,243,0.8)', 'rgba(255,255,255,0.95)']} /></Path>
          <Path path={rim} color="rgba(255,255,255,0.35)" /><Path path={rim} style="stroke" strokeWidth={1.4} color="rgba(255,255,255,0.98)" />
          <Path path={grad[0]} style="stroke" strokeWidth={1} color="rgba(44, 51, 80, 0.40)" /><Path path={grad[1]} style="stroke" strokeWidth={1.4} color="rgba(44, 51, 80, 0.78)" />
          <RoundedRect x={scaleX - 22} y={cursor} width={28} height={2.4} r={1.2} color="#0D0F12" />
        </Canvas>
        {labels.map((v) => <View key={v} pointerEvents="none" style={{ position: 'absolute', right: width - scaleX + 26, top: yOf(v) - 9 }}><T v="small" style={{ fontSize: 12, lineHeight: 18 }}>{v}</T></View>)}
      </View>
    </GestureDetector>
  );
}
