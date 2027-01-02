/* ORBIT : couronne rotative pour saisir la durée d’une activité déjà faite. Un tour = 60 minutes, autant de tours que nécessaire. */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Canvas, Path, Skia, interpolateColors } from '@shopify/react-native-skia';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import { SharedValue, useAnimatedReaction, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, F } from '../theme';
import { SPRING, ease, spring } from '../motion';
import { TAU, angleAt, angleDelta, clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { Clock } from '../ui/Digits';
import { Bead, Ring, Ticks, geometry, useBeadAt } from './parts';

export interface DurationProps {
  minutes: SharedValue<number>;
  max?: number;
  onEnd?: (minutes: number) => void;
  onPressValue?: () => void;
  label?: string;
}

export function OrbitDial({ minutes, size, max = 720, onEnd, onPressValue, label = 'DURÉE', wave, waveAt }: DurationProps & { size: number; wave?: SharedValue<number>; waveAt?: SharedValue<number> }) {
  const g = useMemo(() => geometry(size), [size]);
  const angle = useDerivedValue(() => ((minutes.value % 60) / 60) * TAU);
  const press = useSharedValue(0), speed = useSharedValue(0);
  const last = useSharedValue(0), raw = useSharedValue(0), gap = useSharedValue(0);
  const glow = useSharedValue(0), heat = useSharedValue(1);

  const pan = usePanGesture({
    manualActivation: true,
    onTouchesDown: (e) => {
      'worklet';
      const t = e.allTouches[0], d = Math.hypot(t.x - g.c, t.y - g.c);
      // le centre reste libre pour la saisie directe et le défilement de la page
      if (d < g.R * 0.62 || d > g.c * 1.08) GestureStateManager.fail(e.handlerTag);
    },
    onTouchesMove: (e) => {
      'worklet';
      if (press.value === 0) GestureStateManager.activate(e.handlerTag);
    },
    onActivate: (e) => {
      'worklet';
      const a = angleAt(e.x, e.y, g.c, g.c);
      last.value = a; raw.value = minutes.value;
      const off = angleDelta(angle.value, a);
      // saisie près de la bille : elle vient se placer exactement sous le doigt ; ailleurs, on tourne sans saut
      gap.value = Math.abs(off) < 0.55 ? off : 0;
      press.value = spring(1, SPRING.firm);
    },
    onUpdate: (e) => {
      'worklet';
      const a = angleAt(e.x, e.y, g.c, g.c), d = angleDelta(last.value, a);
      last.value = a;
      const catchUp = gap.value * 0.28;
      gap.value -= catchUp;
      raw.value = clamp(raw.value + ((d + catchUp) / TAU) * 60, 0, max);
      minutes.value = raw.value;
      speed.value = clamp(speed.value * 0.6 + d * 4, -1, 1);
      speed.value = withTiming(0, { duration: 260 });
    },
    onFinalize: () => {
      'worklet';
      if (press.value === 0) return;
      press.value = spring(0, SPRING.firm);
      const v = Math.round(minutes.value);
      minutes.value = spring(v, SPRING.firm);
      if (onEnd) scheduleOnRN(onEnd, v);
    },
  });

  // très léger toutes les 5 minutes, plus marqué à l’heure
  useAnimatedReaction(() => Math.floor((Math.round(minutes.value) + 0.001) / 5), (v, p) => {
    if (p === null || v === p || press.value === 0) return;
    scheduleOnRN(Math.floor(v / 12) !== Math.floor(p / 12) ? haptic.mark : haptic.tick);
  });
  // passage d’une heure : l’arc complet pâlit au lieu de disparaître
  useAnimatedReaction(() => Math.floor((minutes.value + 0.0001) / 60), (v, p) => {
    if (p === null || v === p) return;
    if (v > p) { glow.value = 1; glow.value = ease(0, 620); } else { heat.value = 0; heat.value = ease(1, 420); }
  });

  const circle = useMemo(() => Skia.PathBuilder.Make().addArc({ x: g.c - g.arcR, y: g.c - g.arcR, width: g.arcR * 2, height: g.arcR * 2 }, -90, 359.99).build(), [g]);
  const end = useDerivedValue(() => (minutes.value % 60) / 60);
  const line = useDerivedValue(() => interpolateColors(heat.value, [0, 1], [C.mist, C.blue]));
  const bead = useBeadAt(angle, g);
  const num = g.R * 0.56;

  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: size, height: size }} accessible={false}>
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Ring g={g} cursor={angle} near={1} speed={speed} wave={wave} waveAt={waveAt ?? angle} />
          <Ticks g={g} />
          <Path path={circle} style="stroke" strokeWidth={2.4} color={C.blue} opacity={glow} />
          <Path path={circle} style="stroke" strokeWidth={2.4} strokeCap="round" color={line} start={0} end={end} />
          <Bead x={bead.x} y={bead.y} r={Math.max(12, g.R * 0.108)} press={press} />
        </Canvas>
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, s.center]}>
          <Pressable onPress={onPressValue} accessibilityRole="adjustable" accessibilityLabel="Durée. Touche pour saisir au clavier" hitSlop={12}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => { const v = clamp(Math.round(minutes.value / 5) * 5 + (e.nativeEvent.actionName === 'increment' ? 5 : -5), 0, max); minutes.value = v; onEnd?.(v); }}
            style={{ alignItems: 'center' }}>
            <Text style={[s.label, { marginBottom: g.R * 0.05 }]}>{label}</Text>
            <Clock value={minutes} size={num} />
            <View style={[s.units, { width: num * 2.9, marginTop: g.R * 0.06 }]}><Text style={s.unit}>heures</Text><Text style={s.unit}>minutes</Text></View>
          </Pressable>
        </View>
      </View>
    </GestureDetector>
  );
}
const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: F.title, fontSize: 12, letterSpacing: 2, color: C.second },
  units: { flexDirection: 'row', justifyContent: 'space-around' },
  unit: { fontFamily: F.text, fontSize: 12.5, color: C.second, flex: 1, textAlign: 'center' },
});
