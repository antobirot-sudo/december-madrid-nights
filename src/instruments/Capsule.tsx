/* Durée ou heure dans une capsule de verre. On glisse n’importe où dessus : le verre gonfle sous le doigt et la valeur suit.
   Les deux lentilles des bouts ajustent d’un cran ; maintenues, elles répètent. Un toucher au centre ouvre le clavier. */
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { BlurMask, Canvas, LinearGradient as Shade, RoundedRect, vec } from '@shopify/react-native-skia';
import { SHADOW, useTone } from '../theme';
import { SPRING, reduced, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { Icon } from '../ui/Icon';
import { Liquid } from '../ui/Liquid';

const H = 96, LENS = 64, PAD = (H - LENS) / 2;
export function Capsule({ value, min, max, step, full, pace = 3.4, onEnd, onTap, label, text, children }: {
  value: SharedValue<number>; min: number; max: number; /** cran des lentilles */ step: number; /** valeur qui remplit la capsule de lumière */ full: number; /** dp par unité quand on glisse lentement */ pace?: number;
  onEnd?: (v: number) => void; onTap?: () => void; label: string; text: (v: number) => string; children: React.ReactNode;
}) {
  const tone = useTone(), x = useSharedValue(0), y = useSharedValue(0), on = useSharedValue(0), lean = useSharedValue(0), last = useSharedValue(0), exact = useSharedValue(0), w = useSharedValue(300);
  const end = () => onEnd?.(Math.round(value.value));
  useAnimatedReaction(() => Math.round(value.value), (v, p) => { if (p !== null && v !== p && on.value > 0.2) scheduleOnRN(v % 5 === 0 ? haptic.step : haptic.tick); });
  const pan = usePanGesture({
    activeOffsetX: [-6, 6], failOffsetY: [-18, 18],
    onBegin: (e) => { 'worklet'; x.value = e.x; y.value = e.y; on.value = spring(reduced.value ? 0 : 1, SPRING.jelly); },
    onActivate: (e) => { 'worklet'; last.value = e.x; exact.value = Math.round(value.value); },
    onUpdate: (e) => {
      'worklet';
      // plus le doigt va vite, plus une même distance compte : précis lentement, rapide sur une longue durée
      const d = e.x - last.value, k = 1 + Math.min(3.2, Math.abs(e.velocityX) / 420); last.value = e.x;
      exact.value = clamp(exact.value + (d / pace) * k, min, max); value.value = exact.value; x.value = e.x; y.value = e.y; lean.value = clamp(e.translationX * 0.05, -7, 7);
    },
    onFinalize: () => { 'worklet'; on.value = spring(0, SPRING.jelly); lean.value = spring(0, SPRING.jelly); value.value = clamp(Math.round(value.value), min, max); scheduleOnRN(end); },
  });
  const open = () => onTap?.();
  const tap = useTapGesture({ maxDistance: 6, onDeactivate: (e) => { 'worklet'; if (!e.canceled) scheduleOnRN(open); } });
  const gesture = useSimultaneousGestures(pan, tap);
  const body = useAnimatedStyle(() => ({ transform: [{ translateX: lean.value }, { scaleX: 1 + 0.018 * on.value }, { scaleY: 1 + 0.03 * on.value }] }));
  const long = useDerivedValue(() => 30 + LENS + Math.max(0, w.value - LENS) * clamp(value.value / full, 0, 1)), vlong = useDerivedValue(() => vec(long.value, 0)), power = useDerivedValue(() => 0.75 + 0.25 * clamp(on.value, 0, 1));
  const mid = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * on.value }, { translateX: lean.value * 0.6 }] }));
  const bump = (n: number) => { const v = clamp(Math.round(value.value / step) * step + n * step, min, max); value.value = spring(v, SPRING.firm); haptic.light(); onEnd?.(v); };
  const warm = tone.key === 'aube' ? ['#F7B48E', '#C99BE0', '#8EA0EA'] : ['#4FC3FF', '#4C97EC', '#8CC4F6'];
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: text(Math.round(value.value)) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Saisir au clavier' }]}
      onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'activate') onTap?.(); else bump(e.nativeEvent.actionName === 'increment' ? 1 : -1); }}>
      <Animated.View onLayout={(e) => { w.value = e.nativeEvent.layout.width; }} style={[{ height: H, borderRadius: H, boxShadow: SHADOW.glass }, body]}>
        <Liquid radius={H / 2} blur={2} bend={34} milk={0.26} finger={{ x, y, on }} swell={11} />
        {/* lumière liquide au fond du verre : elle s’étend avec la valeur */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: H, overflow: 'hidden' }]}><Canvas style={StyleSheet.absoluteFill}><RoundedRect x={-30} y={H * 0.66} width={long} height={H * 0.7} r={H * 0.35} opacity={power}><Shade start={vec(0, 0)} end={vlong} colors={warm} /><BlurMask blur={13} style="normal" /></RoundedRect></Canvas></View>
        <GestureDetector gesture={gesture}><View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><Animated.View pointerEvents="none" style={mid}>{children}</Animated.View></View></GestureDetector>
        <Lens icon="minus" side="left" go={() => bump(-1)} /><Lens icon="plus" side="right" go={() => bump(1)} />
      </Animated.View>
    </View>
  );
}
function Lens({ icon, side, go }: { icon: string; side: 'left' | 'right'; go: () => void }) {
  const on = useSharedValue(0), x = useSharedValue(LENS / 2), y = useSharedValue(LENS / 2), timer = useRef<ReturnType<typeof setInterval> | null>(null), act = useRef(go);
  act.current = go;
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.07 * on.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', top: PAD, [side]: PAD, width: LENS, height: LENS, borderRadius: LENS, boxShadow: '0px 2px 5px rgba(23,42,64,0.14), 0px 6px 16px rgba(23,42,64,0.14)' }, a]}>
      <Pressable importantForAccessibility="no" accessible={false} onPressIn={() => { on.value = spring(1, SPRING.jelly); }} onPressOut={() => { on.value = spring(0, SPRING.jelly); stop(); }} onPress={() => act.current()} delayLongPress={320} onLongPress={() => { stop(); timer.current = setInterval(() => act.current(), 110); }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Liquid radius={LENS / 2} blur={1} bend={30} zoom={1.15} milk={0.34} shine={1.2} finger={{ x, y, on }} swell={3} /><Icon name={icon} size={25} stroke={1.8} />
      </Pressable>
    </Animated.View>
  );
}
