/* LINEAR : règle légèrement courbe qui défile sous une lentille fixe. Sert aux durées, aux dates et aux mesures. */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurMask, Canvas, Circle, Group, LinearGradient, Path, PathOp, Picture, RoundedRect, Skia, SkFont, createPicture, rrect, rect, useFont, vec } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import { Easing, SharedValue, cancelAnimation, useAnimatedReaction, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C } from '../theme';
import { SPRING, reduced, spring } from '../motion';
import { clamp, fling } from '../lib/dial';
import { haptic } from '../lib/haptics';

export interface RulerProps {
  /** position, en unités (une unité = un cran sélectionnable) */
  value: SharedValue<number>;
  width: number;
  min: number;
  max: number;
  /** écart entre deux crans, en dp */
  step: number;
  /** petits traits entre deux crans */
  minor?: number;
  /** un grand trait légendé tous les `major` crans */
  major: number;
  /** légende des grands traits, indexée par (cran − min) / major ; sans elle, la valeur elle-même */
  labels?: string[];
  /** lentille prolongée autour de la légende (dates) */
  bulb?: boolean;
  /** crans au-delà desquels tout pâlit (jours à venir) */
  softMax?: number;
  onEnd?: (v: number) => void;
  /** à chaque cran franchi pendant le geste */
  onTick?: (v: number) => void;
  label: string;
}

const H = 118, TOP = 16, RADIUS = 850, BULB = 75;

export function Ruler({ value, width, min, max, step, minor = 0, major, labels, bulb = false, softMax, onEnd, onTick, label }: RulerProps) {
  const font = useFont(require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'), 13);
  const cx = width / 2, lensW = useSharedValue(bulb ? 29 : 31), start = useSharedValue(0), moving = useSharedValue(0);
  const edge = width / 2, lensH = bulb ? 62 : 61, lensY = bulb ? 2 : 3, limit = softMax ?? max;

  const settle = (v: number, vel: number) => {
    'worklet';
    const f = fling(v, vel, min, limit);
    // arrivée exacte sur un cran : la courbe part à la vitesse du doigt et s’arrête d’elle-même
    value.value = withTiming(f.to, { duration: reduced.value ? 1 : f.ms, easing: Easing.out(Easing.poly(4)) }, (ok) => { if (ok) { moving.value = 0; if (onEnd) scheduleOnRN(onEnd, f.to); } });
  };
  const pan = usePanGesture({
    activeOffsetX: [-5, 5], failOffsetY: [-14, 14],
    onBegin: () => { 'worklet'; if (moving.value) cancelAnimation(value); },
    onActivate: () => { 'worklet'; start.value = value.value; moving.value = 1; },
    onUpdate: (e) => {
      'worklet';
      const v = start.value - e.translationX / step;
      // résistance douce aux extrémités
      value.value = v < min ? min + (v - min) * 0.28 : v > limit ? limit + (v - limit) * 0.28 : v;
    },
    onDeactivate: (e) => { 'worklet'; settle(value.value, -e.velocityX / step); },
    onFinalize: (e) => { 'worklet'; if (moving.value && !Number.isInteger(value.value) && e.canceled) settle(value.value, 0); },
  });
  const tap = useTapGesture({
    maxDistance: 8,
    onDeactivate: (e) => { 'worklet'; if (e.canceled) return; moving.value = 1; const to = clamp(Math.round(value.value + (e.x - cx) / step), min, limit); value.value = withTiming(to, { duration: reduced.value ? 1 : 420, easing: Easing.out(Easing.poly(4)) }, (ok) => { if (ok) { moving.value = 0; if (onEnd) scheduleOnRN(onEnd, to); } }); },
  });
  const gesture = useSimultaneousGestures(pan, tap);

  useAnimatedReaction(() => Math.round(value.value), (v, p) => {
    if (p === null || v === p || !moving.value) return;
    if (onTick) scheduleOnRN(onTick, v);
    scheduleOnRN(major > 1 && v % (major * 12) === 0 ? haptic.mark : haptic.tick);
  });
  // le verre s’élargit avec la vitesse puis reprend sa forme
  const prev = useSharedValue(0);
  useAnimatedReaction(() => value.value, (v) => {
    const d = Math.abs(v - prev.value) * step; prev.value = v;
    const base = bulb ? 29 : 31;
    if (d > 0.6 && d < 90) { const w = base + Math.min(13, d * 1.5); if (w > lensW.value) lensW.value = lensW.value + (w - lensW.value) * 0.4; }
    else if (lensW.value > base + 0.4 && d <= 0.6) lensW.value = spring(base, SPRING.smooth);
  });

  const picture = useDerivedValue(() => createPicture((canvas) => {
    'worklet';
    draw(canvas, font, value.value, cx, edge, step, minor, major, min, max, limit, labels);
  }, { x: 0, y: 0, width, height: H }), [font, width, labels, step, min, max, limit]);

  const lens = useDerivedValue(() => rrect(rect(cx - lensW.value / 2, lensY, lensW.value, lensH), lensW.value / 2, lensW.value / 2));
  const lensX = useDerivedValue(() => cx - lensW.value / 2), lensR = useDerivedValue(() => lensW.value / 2);
  // contour unique : la lentille seule, ou soudée à la bulle qui porte la date
  const rim = useDerivedValue(() => {
    const a = Skia.PathBuilder.Make().addRRect(lens.value).build();
    if (!bulb) return a;
    return Skia.Path.MakeFromOp(a, Skia.PathBuilder.Make().addCircle(cx, BULB, 21).build(), PathOp.Union) ?? a;
  }, [bulb, cx]);
  const zoom = useMemo(() => [{ translateX: cx }, { translateY: TOP + 20 }, { scale: 1.14 }, { translateX: -cx }, { translateY: -(TOP + 20) }], [cx]);

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height: H }} accessible accessibilityRole="adjustable" accessibilityLabel={label}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => { const v = clamp(Math.round(value.value) + (e.nativeEvent.actionName === 'increment' ? major : -major), min, limit); value.value = v; onEnd?.(v); }}>
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Picture picture={picture} />
          {bulb && <Circle cx={cx} cy={BULB} r={21} color="#EDF5FD" />}
          {/* lentille : ombre, verre, graduations réfractées, liserés */}
          <RoundedRect x={lensX} y={lensY + 3} width={lensW} height={lensH} r={lensR} color="rgba(17, 98, 191, 0.14)"><BlurMask blur={6} style="normal" /></RoundedRect>
          <Group clip={lens}>
            <RoundedRect x={lensX} y={lensY} width={lensW} height={lensH} r={lensR}><LinearGradient start={vec(cx - 20, 0)} end={vec(cx + 20, lensH)} colors={['#F4F9FE', '#DCEAF9', '#EAF3FC']} /></RoundedRect>
            <Group transform={zoom} opacity={0.62}><Picture picture={picture} /></Group>
            <RoundedRect x={lensX} y={lensY} width={lensW} height={lensH} r={lensR}><LinearGradient start={vec(0, lensY)} end={vec(0, lensH)} colors={['rgba(255,255,255,0.75)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.35)']} positions={[0, 0.4, 1]} /></RoundedRect>
          </Group>
          <Path path={rim} style="stroke" strokeWidth={0.9} color="rgba(131, 178, 215, 0.75)" />
          <RoundedRect x={cx - 1.15} y={lensY + 7} width={2.3} height={bulb ? 43 : 47} r={1.2} color={C.blue} />
          <Circle cx={cx} cy={lensY + 0.5} r={2.7} color={C.blue} />
          {bulb && <BulbLabel font={font} value={value} cx={cx} min={min} major={major} labels={labels} />}
        </Canvas>
      </View>
    </GestureDetector>
  );
}

function BulbLabel({ font, value, cx, min, major, labels }: { font: SkFont | null; value: SharedValue<number>; cx: number; min: number; major: number; labels?: string[] }) {
  const pic = useDerivedValue(() => createPicture((canvas) => {
    'worklet';
    if (!font) return;
    const i = Math.round((value.value - min) / major), t = labels?.[i] ?? String(i * major + min);
    const p = Skia.Paint(); p.setColor(Skia.Color('#061C3A')); p.setAntiAlias(true);
    const w = font.measureText(t).width; canvas.drawText(t, cx - w / 2, BULB + 5, p, font);
  }, { x: 0, y: 0, width: cx * 2, height: H }), [font, labels]);
  return <Picture picture={pic} />;
}

function draw(canvas: any, font: SkFont | null, v: number, cx: number, edge: number, step: number, minor: number, major: number, min: number, max: number, limit: number, labels?: string[]) {
  'worklet';
  const sub = minor + 1, unit = step / sub, span = Math.ceil((edge + 24) / unit), at = v * sub, from = Math.max(min * sub, Math.floor(at - span)), to = Math.min(max * sub, Math.ceil(at + span));
  const line = Skia.Paint(); line.setAntiAlias(true); line.setStyle(1); line.setStrokeCap(1);
  const text = Skia.Paint(); text.setAntiAlias(true);
  const steel = Skia.Color('#8DB6DD'), ink = Skia.Color('#091C33');
  const fade0 = edge * 0.6, fade1 = edge * 1.0;
  for (let i = from; i <= to; i++) {
    const x = (i - at) * unit, a = x / RADIUS, dx = Math.abs(x);
    let alpha = dx < fade0 ? 1 : Math.max(0, 1 - (dx - fade0) / (fade1 - fade0));
    if (alpha <= 0) continue;
    const q = i / sub, cran = Number.isInteger(q), long = cran && (q - min) % major === 0;
    if (q > limit) alpha *= 0.45;
    const sin = Math.sin(a), cos = Math.cos(a), px = cx + RADIUS * sin, py = TOP + RADIUS * (1 - cos);
    const r0 = long ? 0 : 7, r1 = long ? 34 : 29;
    line.setColor(long ? ink : steel); line.setAlphaf(alpha * (long ? 1 : 0.95)); line.setStrokeWidth(long ? 1.35 : 1.15);
    canvas.drawLine(px - sin * r0, py + cos * r0, px - sin * r1, py + cos * r1, line);
    if (long && font) {
      const t = labels?.[(q - min) / major] ?? String(q), w = font.measureText(t).width;
      // comme sur la référence : les légendes éloignées passent au gris
      const grey = dx > edge * 0.72 ? 0.55 : 1;
      text.setColor(ink); text.setAlphaf(Math.min(1, alpha * 1.5) * grey * (q > limit ? 0.6 : 1));
      canvas.save(); canvas.translate(px - sin * 59, py + cos * 59); canvas.rotate((a * 180) / Math.PI, 0, 0); canvas.drawText(t, -w / 2, 0, text, font); canvas.restore();
    }
  }
}
