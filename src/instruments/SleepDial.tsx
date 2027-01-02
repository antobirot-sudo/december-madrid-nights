/* SOMMEIL : cadran de 24 heures, minuit en haut. Une lune pour le coucher, un soleil pour le réveil, l’arc entre les deux en points. */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, SHADOW } from '../theme';
import { SPRING, spring } from '../motion';
import { angleAt, angleDelta, dayAngle, mod, snapDay } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { fromMin } from '../lib/time';
import { T } from '../ui/base';
import { Icon } from '../ui/Icon';
import { Ring, Ticks, geometry } from './parts';

const STEP = 5;
/** `bed` et `wake` en minutes d’horloge. `compact` : vignette sans poignées ni geste. */
export function SleepDial({ size, bed, wake, empty, compact, onEnd, children }: { size: number; bed: SharedValue<number>; wake: SharedValue<number>; empty?: boolean; compact?: boolean; onEnd?: (bed: number, wake: number) => void; children?: React.ReactNode }) {
  const g = useMemo(() => geometry(size, compact ? 4 : 6), [size, compact]);
  const hold = useSharedValue(0), last = useSharedValue(0), raw = useSharedValue(0);
  // positions affichées : suivent les valeurs par le chemin le plus court
  const a = useSharedValue(dayAngle(bed.value)), b = useSharedValue(dayAngle(wake.value));
  useAnimatedReaction(() => bed.value, (v) => { const t = a.value + angleDelta(mod(a.value, 2 * Math.PI), dayAngle(v)); a.value = hold.value === 1 ? t : spring(t, SPRING.firm); });
  useAnimatedReaction(() => wake.value, (v) => { const t = b.value + angleDelta(mod(b.value, 2 * Math.PI), dayAngle(v)); b.value = hold.value === 2 ? t : spring(t, SPRING.firm); });
  const arc = useDerivedValue(() => [mod(a.value, 2 * Math.PI), mod(b.value, 2 * Math.PI)]);
  const tick = (v: number) => (v % 60 === 0 ? haptic.mark() : haptic.tick());

  const pan = usePanGesture({
    manualActivation: true, enabled: !compact,
    onTouchesDown: (e) => {
      'worklet';
      const t = e.allTouches[0], r = Math.hypot(t.x - g.c, t.y - g.c), th = angleAt(t.x, t.y, g.c, g.c);
      const da = Math.abs(angleDelta(a.value, th)), db = Math.abs(angleDelta(b.value, th));
      if (r < g.R * 0.66 || r > g.c * 1.12 || Math.min(da, db) > 0.42) { GestureStateManager.fail(e.handlerTag); return; }
      hold.value = da <= db ? 1 : 2;
    },
    onTouchesMove: (e) => { 'worklet'; if (hold.value) GestureStateManager.activate(e.handlerTag); },
    onActivate: (e) => { 'worklet'; last.value = angleAt(e.x, e.y, g.c, g.c); raw.value = hold.value === 1 ? a.value : b.value; },
    onUpdate: (e) => {
      'worklet';
      const th = angleAt(e.x, e.y, g.c, g.c);
      raw.value += angleDelta(last.value, th) + angleDelta(mod(raw.value, 2 * Math.PI), last.value) * 0.25; last.value = th;
      const v = snapDay(mod(raw.value, 2 * Math.PI), STEP), s = hold.value === 1 ? bed : wake, other = hold.value === 1 ? wake : bed;
      if (v !== s.value && v !== other.value) { s.value = v; scheduleOnRN(tick, v); }
    },
    onFinalize: () => { 'worklet'; if (!hold.value) return; hold.value = 0; if (onEnd) scheduleOnRN(onEnd, bed.value, wake.value); },
  });

  const line = useMemo(() => Skia.PathBuilder.Make().addArc({ x: g.c - g.R * 0.985, y: g.c - g.R * 0.985, width: g.R * 1.97, height: g.R * 1.97 }, -90, 359.99).build(), [g]);
  const s1 = useDerivedValue(() => arc.value[0] / (2 * Math.PI)), e1 = useDerivedValue(() => (arc.value[1] > arc.value[0] ? arc.value[1] / (2 * Math.PI) : 1)), e2 = useDerivedValue(() => (arc.value[1] > arc.value[0] ? 0 : arc.value[1] / (2 * Math.PI)));
  const knob = Math.max(38, g.R * 0.27);
  const body = (
    <View style={{ width: size, height: size }}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Ring g={g} arc={empty ? undefined : arc} dim={empty ? 0.5 : 1} count={compact ? 84 : 180} />
        <Ticks g={g} n={compact ? 24 : 48} every={compact ? 6 : 4} />
        {!empty && <><Path path={line} style="stroke" strokeWidth={compact ? 1.6 : 2.2} color={C.blue} start={s1} end={e1} /><Path path={line} style="stroke" strokeWidth={compact ? 1.6 : 2.2} color={C.blue} start={0} end={e2} /></>}
      </Canvas>
      {!compact && [['0 h', 0], ['6 h', 1], ['12 h', 2], ['18 h', 3]].map(([t, i]) => { const th = (Number(i) * Math.PI) / 2, r = g.R * (Number(i) % 2 ? 0.74 : 0.79); return <View key={String(t)} pointerEvents="none" style={{ position: 'absolute', width: 48, height: 20, left: g.c + Math.sin(th) * r - 24, top: g.c - Math.cos(th) * r - 10, alignItems: 'center' }}><T v="small" style={{ fontSize: 13.5 }}>{t}</T></View>; })}
      {!compact && !empty && <><Knob at={a} r={g.R * 1.03} c={g.c} size={knob} icon="moon" held={hold} me={1} label={() => `Coucher ${fromMin(bed.value)}`} /><Knob at={b} r={g.R * 1.03} c={g.c} size={knob} icon="rise" held={hold} me={2} label={() => `Réveil ${fromMin(wake.value)}`} /></>}
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
  return compact ? body : <GestureDetector gesture={pan}>{body}</GestureDetector>;
}
function Knob({ at, r, c, size, icon, held, me, label }: { at: SharedValue<number>; r: number; c: number; size: number; icon: string; held: SharedValue<number>; me: number; label: () => string }) {
  const grow = useSharedValue(0);
  useAnimatedReaction(() => held.value === me, (v, p) => { if (v !== p) grow.value = spring(v ? 1 : 0, SPRING.firm); });
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: c + Math.sin(at.value) * r - size / 2 }, { translateY: c - Math.cos(at.value) * r - size / 2 }, { scale: 1 + 0.14 * grow.value }] }), [c, r, size]);
  return <Animated.View pointerEvents="none" accessible accessibilityLabel={label()} style={[{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: 'rgba(250, 253, 255, 0.96)', borderWidth: 1, borderColor: 'rgba(203,223,244,0.9)', boxShadow: `0px 4px 12px rgba(17,98,191,0.20), ${SHADOW.lens}`, alignItems: 'center', justifyContent: 'center' }, st]}><Icon name={icon} size={size * 0.56} color={C.blue} fill={icon === 'moon' ? C.blue : 'none'} stroke={1.8} /></Animated.View>;
}
