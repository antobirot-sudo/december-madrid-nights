/* RÈGLE : instrument gradué qui défile sous une lentille de verre fixe. Les traits sont portés par un cylindre : ils s’inclinent, se resserrent et s’effacent vers les bords,
   et grandissent en approchant du centre. Sert aux durées, aux heures et aux dates. */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurMask, Canvas, Group, LinearGradient, Picture, RoundedRect, Skia, SkFont, createPicture, rrect, rect, useFont, vec } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { Easing, SharedValue, cancelAnimation, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, useTone } from '../theme';
import { SPRING, reduced, spring } from '../motion';
import { clamp, fling } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { Liquid } from '../ui/Liquid';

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
  /** déplacement du geste, de −1 à 1 : fait glisser le paysage de quelques pixels */
  drift?: SharedValue<number>;
}

const H = 124, MID = 46, BULB = 92;

export function Ruler({ value, width, min, max, step, minor = 0, major, labels, bulb = false, softMax, onEnd, onTick, label, drift }: RulerProps) {
  const font = useFont(require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'), 12.5), big = useFont(require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'), 21);
  const cx = width / 2, tone = useTone(), lensW = useSharedValue(bulb ? 40 : 34), start = useSharedValue(0), moving = useSharedValue(0);
  const edge = width / 2, lensH = bulb ? 92 : 84, lensY = bulb ? 14 : 4, limit = softMax ?? max;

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
    // minute : impulsion très courte ; cinq minutes : plus perceptible ; quinze : nette
    const a = Math.min(v, p), b = Math.max(v, p), cross = (n: number) => Math.floor(b / n) !== Math.floor(a / n) || v % n === 0;
    scheduleOnRN(major > 1 && cross(major * 3) ? haptic.mark : major > 1 && cross(major) ? haptic.step : haptic.tick);
  });
  // le verre s’élargit avec la vitesse puis reprend sa forme
  const prev = useSharedValue(0);
  useAnimatedReaction(() => value.value, (v) => {
    const d = Math.abs(v - prev.value) * step; prev.value = v;
    const base = bulb ? 40 : 34;
    if (drift && d < 90) drift.value = clamp(-(v - start.value) * step * 0.02, -8, 8);
    if (d > 0.6 && d < 90) { const w = base + Math.min(13, d * 1.5); if (w > lensW.value) lensW.value = lensW.value + (w - lensW.value) * 0.4; }
    else if (lensW.value > base + 0.4 && d <= 0.6) lensW.value = spring(base, SPRING.smooth);
  });

  const picture = useDerivedValue(() => createPicture((canvas) => {
    'worklet';
    draw(canvas, font, value.value, cx, edge, step, minor, major, min, max, limit, labels);
  }, { x: 0, y: 0, width, height: H }), [font, width, labels, step, min, max, limit]);

  const lens = useDerivedValue(() => rrect(rect(cx - lensW.value / 2, lensY, lensW.value, lensH), lensW.value / 2, lensW.value / 2));
  const lensX = useDerivedValue(() => cx - lensW.value / 2), lensR = useDerivedValue(() => lensW.value / 2);
  const body = useAnimatedStyle(() => ({ left: cx - lensW.value / 2, width: lensW.value }), [cx]);
  // le verre agrandit ce qu’il couvre
  const zoom = useMemo(() => [{ translateX: cx }, { translateY: MID }, { scaleX: 1.55 }, { scaleY: 1.16 }, { translateX: -cx }, { translateY: -MID }], [cx]);

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height: H }} accessible accessibilityRole="adjustable" accessibilityLabel={label}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => { const v = clamp(Math.round(value.value) + (e.nativeEvent.actionName === 'increment' ? major : -major), min, limit); value.value = v; onEnd?.(v); }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: lensY, height: lensH, borderRadius: 60 }, body]}><Liquid radius={60} blur={0.8} bend={22} zoom={1.12} milk={0.26} shine={1.2} /></Animated.View>
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Group clip={lens} invertClip><Picture picture={picture} /></Group>
          <Group clip={lens} invertClip><RoundedRect x={lensX} y={lensY + 5} width={lensW} height={lensH} r={lensR} color="rgba(23, 42, 64, 0.22)"><BlurMask blur={8} style="normal" /></RoundedRect></Group>
          <Group clip={lens}>
            <RoundedRect x={lensX} y={lensY} width={lensW} height={lensH} r={lensR}><LinearGradient start={vec(cx - 22, 0)} end={vec(cx + 22, lensH)} colors={['rgba(255,255,255,0.42)', 'rgba(232,241,250,0.18)', 'rgba(255,255,255,0.42)']} /></RoundedRect>
            {!bulb && <Group transform={zoom} opacity={0.75}><Picture picture={picture} /></Group>}
            {bulb && <BulbLabel font={big} value={value} cx={cx} min={min} major={major} labels={labels} />}
            {/* reflet haut et bord qui accroche la lumière */}
            <RoundedRect x={lensX} y={lensY} width={lensW} height={lensH} r={lensR}><LinearGradient start={vec(0, lensY)} end={vec(0, lensY + lensH)} colors={['rgba(255,255,255,0.85)', 'rgba(255,255,255,0)', 'rgba(157,203,243,0.22)']} positions={[0, 0.34, 1]} /></RoundedRect>
            <RoundedRect x={lensX} y={lensY} width={lensW} height={lensH} r={lensR} style="stroke" strokeWidth={5} color="rgba(112,168,223,0.30)"><BlurMask blur={3.5} style="normal" /></RoundedRect>
          </Group>
          <RoundedRect x={lensX} y={lensY} width={lensW} height={lensH} r={lensR} style="stroke" strokeWidth={1.2}><LinearGradient start={vec(cx - 18, lensY)} end={vec(cx + 18, lensY + lensH)} colors={['#FFFFFF', 'rgba(157,203,243,0.9)', 'rgba(255,255,255,0.7)', '#FFFFFF']} /></RoundedRect>
          {!bulb && <RoundedRect x={cx - 0.9} y={lensY + 11} width={1.8} height={lensH - 22} r={1} color={C.night} />}
          {bulb && <RoundedRect x={cx - 1} y={lensY + 9} width={2} height={20} r={1} color={tone.accent} />}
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
    const lensMid = 74, p = Skia.Paint(); p.setColor(Skia.Color('#17191D')); p.setAntiAlias(true);
    const w = font.measureText(t).width; canvas.drawText(t, cx - w / 2, lensMid, p, font);
  }, { x: 0, y: 0, width: cx * 2, height: H }), [font, labels]);
  return <Picture picture={pic} />;
}

function draw(canvas: any, font: SkFont | null, v: number, cx: number, edge: number, step: number, minor: number, major: number, min: number, max: number, limit: number, labels?: string[]) {
  'worklet';
  const sub = minor + 1, unit = step / sub, R = edge * 0.98, span = Math.ceil((R * 1.5) / unit), at = v * sub, from = Math.max(min * sub, Math.floor(at - span)), to = Math.min(max * sub, Math.ceil(at + span));
  const line = Skia.Paint(); line.setAntiAlias(true); line.setStyle(1); line.setStrokeCap(1);
  const text = Skia.Paint(); text.setAntiAlias(true);
  const soft = Skia.Color('#6E93B8'), ink = Skia.Color('#17191D');
  for (let i = from; i <= to; i++) {
    const a = ((i - at) * unit) / R; if (Math.abs(a) > 1.48) continue;
    const q = i / sub, notch = Number.isInteger(q), long = notch && (q - min) % major === 0, strong = long && major > 1 && (q - min) % (major * 3) === 0;
    // projection sur un cylindre : x se resserre, la hauteur et l’opacité diminuent vers les bords
    const x = Math.sin(a) * R, c = Math.cos(a), near = Math.exp(-((x / 46) * (x / 46)));
    let alpha = Math.max(0, (c - 0.08) / 0.92); alpha = alpha * alpha * (long ? 1 : 0.85); if (q > limit) alpha *= 0.42;
    if (alpha <= 0.01) continue;
    const half = ((long ? 17 : 9.5) + (strong ? 3 : 0) + near * (long ? 8 : 9)) * (0.62 + 0.38 * c), lift = (1 - c) * 13, y = MID + lift;
    line.setColor(long ? ink : soft); line.setAlphaf(alpha * (long ? 0.92 : 0.7 + 0.3 * near)); line.setStrokeWidth((long ? 1.5 : 1.1) + near * 0.35);
    canvas.drawLine(cx + x, y - half, cx + x, y + half, line);
    if (long && font && (major === 1 || labels || strong)) {
      const t = labels?.[(q - min) / major] ?? String(q), w = font.measureText(t).width;
      text.setColor(ink); text.setAlphaf(Math.min(1, alpha * 1.1) * (major === 1 ? 0.85 : 0.62) * Math.min(1, Math.max(0, (Math.abs(x) - 20) / 14)));
      canvas.drawText(t, cx + x - w / 2, MID + 47 + lift * 0.8, text, font);
    }
  }
}
