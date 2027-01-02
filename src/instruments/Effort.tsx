/* Effort ressenti : dix positions, toujours facultatif. Sans réponse, la lentille attend au début, effacée. */
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, SHADOW } from '../theme';
import { SPRING, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { T } from '../ui/base';
import { Roll } from '../ui/Digits';

const LENS = 30;
export function Effort({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [w, setW] = useState(0), run = Math.max(1, w - LENS), at = (v: number) => ((v - 1) / 9) * run;
  const x = useSharedValue(0), press = useSharedValue(0), on = useSharedValue(value === null ? 0 : 1), cur = useSharedValue(value ?? 0);
  useEffect(() => { on.value = spring(value === null ? 0 : 1, SPRING.smooth); if (w && press.value === 0) x.value = spring(value === null ? 0 : at(value), SPRING.smooth); cur.value = value ?? 0; }, [value, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (v: number) => { haptic.tick(); onChange(v); };
  const follow = (px: number) => { 'worklet'; const p = clamp(px - LENS / 2, 0, run), v = Math.round((p / run) * 9) + 1; x.value = p; on.value = 1; if (v !== cur.value) { cur.value = v; scheduleOnRN(set, v); } };
  const pan = usePanGesture({
    activeOffsetX: [-4, 4], failOffsetY: [-12, 12],
    onActivate: (e) => { 'worklet'; press.value = spring(1, SPRING.firm); follow(e.x); },
    onUpdate: (e) => { 'worklet'; follow(e.x); },
    onDeactivate: () => { 'worklet'; x.value = spring(((cur.value - 1) / 9) * run, SPRING.firm); },
    onFinalize: () => { 'worklet'; press.value = spring(0, SPRING.smooth); },
  });
  // un simple toucher place la lentille ; un nouveau toucher au même endroit ne change rien
  const tap = useTapGesture({ maxDistance: 8, onDeactivate: (e) => { 'worklet'; if (e.canceled) return; const v = Math.round((clamp(e.x - LENS / 2, 0, run) / run) * 9) + 1; if (v !== cur.value) { cur.value = v; scheduleOnRN(set, v); } } });
  const gesture = useSimultaneousGestures(pan, tap);
  const fill = useAnimatedStyle(() => ({ width: on.value * (x.value + LENS / 2), opacity: on.value }));
  const lens = useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * on.value, transform: [{ translateX: x.value }, { scale: 1 + 0.2 * press.value }] }));
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 30 }}>
        <T v="head">Effort ressenti</T>
        {value === null ? <T v="small">Facultatif</T> : <Pressable onPress={() => { haptic.light(); onChange(null); }} accessibilityRole="button" accessibilityLabel={`Effort ${value} sur 10. Toucher pour effacer`} hitSlop={12} style={{ flexDirection: 'row', alignItems: 'center' }}><Roll text={String(value)} size={20} /><T v="num" style={{ fontSize: 20, lineHeight: 26 }}>/10</T></Pressable>}
      </View>
      <GestureDetector gesture={gesture}>
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel="Effort ressenti, facultatif" accessibilityValue={{ min: 1, max: 10, now: value ?? undefined, text: value ? `${value} sur 10` : 'non renseigné' }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(clamp((value ?? 0) + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 1, 10))} style={{ height: 48, justifyContent: 'center' }}>
          <View pointerEvents="none" style={{ height: 5, borderRadius: 5, backgroundColor: C.ice }} />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, height: 5, borderRadius: 5, backgroundColor: C.blue }, fill]} />
          <View pointerEvents="none" style={{ position: 'absolute', left: LENS / 2, right: LENS / 2, top: 37, height: 8 }}>{w > 0 && Array.from({ length: 10 }, (_, i) => <Grad key={i} i={i} run={run} x={x} on={on} />)}</View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, width: LENS, height: LENS, borderRadius: LENS, backgroundColor: 'rgba(237, 245, 253, 0.92)', borderWidth: 1, borderColor: 'rgba(131,178,215,0.65)', boxShadow: SHADOW.lens, alignItems: 'center', justifyContent: 'center' }, lens]}><View style={{ width: 2.6, height: 17, borderRadius: 2, backgroundColor: C.blue }} /></Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}
/** Graduation : grandit un peu quand la lentille passe au-dessus. */
function Grad({ i, run, x, on }: { i: number; run: number; x: SharedValue<number>; on: SharedValue<number> }) {
  const at = (i / 9) * run;
  const a = useAnimatedStyle(() => { const k = Math.max(0, 1 - Math.abs(x.value - at) / 26) * on.value; return { transform: [{ scaleY: 1 + k * 0.7 }], backgroundColor: x.value + 1 >= at && on.value > 0.5 ? C.blue : C.steel, opacity: 0.55 + 0.45 * k }; }, [at]);
  return <Animated.View style={[{ position: 'absolute', left: at - 0.6, width: 1.2, height: 6, borderRadius: 1 }, a]} />;
}
