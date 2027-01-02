/* Navigation en verre, reprise du menu de NOX : capsule stable, verre qui floute ce qui passe dessous, reflet supérieur, liseré lumineux.
   La lentille est portée par deux ressorts de raideurs différentes, un par bord : l’écart entre eux l’étire dans le sens du mouvement. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient as Veil } from 'expo-linear-gradient';
import { BlurMask, Canvas, Circle, Group, LinearGradient, RadialGradient, RoundedRect, rect, rrect, vec } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { C, F, SIZE } from '../theme';
import { MS, SPRING, reduced, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { Icon } from './Icon';

export const TABS = [{ key: 'Home', label: 'Accueil', icon: 'home' }, { key: 'Sport', label: 'Sport', icon: 'sport' }, { key: 'Health', label: 'Santé', icon: 'heart' }, { key: 'Evolution', label: 'Évolution', icon: 'bars' }] as const;
export type TabKey = (typeof TABS)[number]['key'];
const PAD = 6, H = SIZE.nav, GLOW = 30;
export const useNavSpace = () => H + Math.max(12, useSafeAreaInsets().bottom) + 16;

function Items({ cell, lit }: { cell: number; lit?: boolean }) {
  return <View style={{ flexDirection: 'row', width: cell * TABS.length, height: H - PAD * 2 }}>{TABS.map((t) => (
    <View key={t.key} style={{ width: cell, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <Icon name={t.icon} size={24} color={lit ? C.ink : '#4A5663'} stroke={lit ? 1.8 : 1.5} />
      <Text allowFontScaling={false} style={{ fontFamily: lit ? F.title : F.medium, fontSize: 11, letterSpacing: 0, color: lit ? C.ink : '#4A5663' }}>{t.label}</Text>
    </View>
  ))}</View>;
}

export function NavBar({ active, onGo, visible, target }: { active: TabKey; onGo: (k: TabKey, again: boolean) => void; visible: boolean; target?: React.RefObject<React.ComponentRef<typeof View> | null> }) {
  const { width } = useWindowDimensions(), insets = useSafeAreaInsets();
  const W = Math.min(width - 32, 460), cell = (W - PAD * 2) / TABS.length, max = cell * (TABS.length - 1), idx = TABS.findIndex((t) => t.key === active), h0 = H - PAD * 2;
  const lead = useSharedValue(idx * cell), trail = useSharedValue(idx * cell), held = useSharedValue(0), lift = useSharedValue(0), dip = useSharedValue(0), over = useSharedValue(idx);
  const wave = useSharedValue(1), waveX = useSharedValue(0), show = useSharedValue(visible ? 0 : 1);
  const [hover, setHover] = useState(idx);

  const to = (x: number) => { 'worklet'; lead.value = spring(x, SPRING.firm); trail.value = spring(x, SPRING.trail); };
  useEffect(() => { if (!held.value) to(idx * cell); over.value = idx; setHover(idx); }, [idx, cell]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { show.value = spring(visible ? 0 : 1, SPRING.smooth); }, [visible, show]);

  const go = (i: number, again: boolean) => { if (again) haptic.tick(); else haptic.light(); onGo(TABS[i].key, again); };
  const ripple = (x: number) => { 'worklet'; if (reduced.value) return; waveX.value = x; wave.value = 0; wave.value = withTiming(1, { duration: MS.wave + 180, easing: Easing.out(Easing.quad) }); dip.value = 1; dip.value = spring(0, SPRING.smooth); };
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => { 'worklet'; held.value = 1; over.value = clamp(Math.floor((e.x - PAD) / cell), 0, TABS.length - 1); if (over.value !== idx) to(over.value * cell); },
    onUpdate: (e) => {
      'worklet';
      if (Math.abs(e.translationX) < 7 && held.value === 1) return;
      if (held.value !== 2) { held.value = 2; lift.value = spring(1, SPRING.firm); }
      const raw = e.x - PAD - cell / 2, x = raw < 0 ? raw * 0.25 : raw > max ? max + (raw - max) * 0.25 : raw;
      lead.value = spring(x, SPRING.firm); trail.value = spring(x, SPRING.trail);
      over.value = clamp(Math.round(x / cell), 0, TABS.length - 1);
    },
    onFinalize: (e) => {
      'worklet';
      const i = over.value, again = i === idx && held.value === 1;
      held.value = 0; lift.value = spring(0, SPRING.smooth);
      to(i * cell);
      if (again) ripple(e.x);
      scheduleOnRN(go, i, again);
    },
  });
  useAnimatedReaction(() => over.value, (v, p) => { if (p !== null && v !== p && held.value === 2) scheduleOnRN(haptic.tick); if (v !== p) scheduleOnRN(setHover, v); });

  // géométrie de la lentille, partagée par le verre et par les icônes qu’elle contient
  const box = useDerivedValue(() => {
    const a = Math.min(lead.value, trail.value), s = Math.abs(lead.value - trail.value), thin = Math.min(7, s * 0.085), up = lift.value * 3 - dip.value * 2.5;
    return { x: PAD + a - lift.value * 3 + dip.value * 3, y: PAD + thin - up, w: cell + s + lift.value * 6 - dip.value * 6, h: h0 - 2 * thin + 2 * up };
  }, [cell]);
  const lens = useAnimatedStyle(() => ({ left: box.value.x, top: box.value.y, width: box.value.w, height: box.value.h }));
  const inner = useAnimatedStyle(() => { const b = box.value, mid = b.x - PAD + b.w / 2, z = 1 + 0.10 * lift.value; return { transform: [{ translateX: -b.x + PAD - (z - 1) * (mid - (cell * TABS.length) / 2) }, { translateY: PAD - b.y }, { scale: z }] }; }, [cell]);
  const G = GLOW, x = useDerivedValue(() => box.value.x + G), y = useDerivedValue(() => box.value.y + G), w = useDerivedValue(() => box.value.w), h = useDerivedValue(() => box.value.h), r = useDerivedValue(() => box.value.h / 2);
  const top = useDerivedValue(() => vec(x.value + w.value * 0.1, y.value)), end = useDerivedValue(() => vec(x.value + w.value * 0.9, y.value + h.value));
  const sy = useDerivedValue(() => y.value + 3), cap = rrect(rect(G, G, W, H), H / 2, H / 2);
  const wx = useDerivedValue(() => waveX.value + G), wr = useDerivedValue(() => 12 + wave.value * W * 0.62), wo = useDerivedValue(() => (1 - wave.value) * 0.9), warm = useDerivedValue(() => 0.72 - 0.34 * lift.value);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateY: show.value * (H + insets.bottom + 50) }] }), [insets.bottom]);

  return (
    <Animated.View pointerEvents={visible ? 'box-none' : 'none'} style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', zIndex: 20 }, bar]}>
      <Veil pointerEvents="none" colors={['rgba(250,251,254,0)', 'rgba(250,251,254,0.90)', '#FAFBFE']} locations={[0, 0.5, 0.86]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H + Math.max(12, insets.bottom) + 10 }} />
      <GestureDetector gesture={pan}>
        <View style={{ width: W, height: H, marginBottom: Math.max(12, insets.bottom) }}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: H, boxShadow: '0px 14px 34px rgba(23, 42, 64, 0.18), 0px 2px 6px rgba(23, 42, 64, 0.08)' }]} />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: H, overflow: 'hidden', backgroundColor: 'rgba(250, 252, 255, 0.42)' }]}><BlurView blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" intensity={42} tint="light" style={StyleSheet.absoluteFill} /></View>
          <Canvas pointerEvents="none" style={{ position: 'absolute', left: -G, top: -G, width: W + 2 * G, height: H + 2 * G }}>
            <Group clip={cap}>
              {/* épaisseur : clair en haut, ombre de contact en bas, bords qui dévient la lumière */}
              <RoundedRect rect={cap}><LinearGradient start={vec(0, G)} end={vec(0, G + H)} colors={['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.22)', 'rgba(232,241,250,0.30)']} positions={[0, 0.5, 1]} /></RoundedRect>
              <RoundedRect x={G + 2} y={G + 2} width={W - 4} height={H - 4} r={H / 2 - 2} style="stroke" strokeWidth={7} opacity={0.55}><LinearGradient start={vec(0, G)} end={vec(0, G + H)} colors={['rgba(255,255,255,0.9)', 'rgba(157,203,243,0.10)', 'rgba(112,168,223,0.22)']} positions={[0, 0.5, 1]} /><BlurMask blur={4} style="normal" /></RoundedRect>
              <Circle cx={wx} cy={G + H / 2} r={wr} style="stroke" strokeWidth={16} opacity={wo} color="rgba(255,255,255,0.95)"><BlurMask blur={9} style="normal" /></Circle>
            </Group>
            {/* lentille */}
            <RoundedRect x={x} y={sy} width={w} height={h} r={r} color="rgba(23, 42, 64, 0.17)"><BlurMask blur={7} style="normal" /></RoundedRect>
            <RoundedRect x={x} y={y} width={w} height={h} r={r} opacity={warm}><LinearGradient start={top} end={end} colors={['#FFFFFF', '#EAF3FC', '#FFFFFF']} /></RoundedRect>
            <RoundedRect x={x} y={y} width={w} height={h} r={r} style="stroke" strokeWidth={1.3}><LinearGradient start={top} end={end} colors={['#FFFFFF', 'rgba(157,203,243,0.55)', 'rgba(255,255,255,0.35)', '#FFFFFF']} positions={[0, 0.4, 0.62, 1]} /></RoundedRect>
            {/* liseré de la capsule */}
            <RoundedRect x={G + 0.6} y={G + 0.6} width={W - 1.2} height={H - 1.2} r={H / 2} style="stroke" strokeWidth={1.2}><LinearGradient start={vec(G, G)} end={vec(G + W, G + H)} colors={['rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 'rgba(157,203,243,0.35)', 'rgba(255,255,255,0.95)']} positions={[0, 0.38, 0.62, 1]} /></RoundedRect>
            <Group clip={cap} opacity={0.5}><Circle cx={G + W * 0.3} cy={G - H * 0.5} r={W * 0.36}><RadialGradient c={vec(G + W * 0.3, G - H * 0.5)} r={W * 0.36} colors={['rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']} /></Circle></Group>
          </Canvas>
          <View pointerEvents="none" style={{ position: 'absolute', left: PAD, top: PAD }}><Items cell={cell} /></View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', borderRadius: H, overflow: 'hidden', backgroundColor: 'rgba(246, 250, 254, 0.94)' }, lens]}><Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, inner]}><Items cell={cell} lit /></Animated.View><View style={[StyleSheet.absoluteFill, { borderRadius: H, borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', boxShadow: 'inset 0px 1px 2px rgba(255,255,255,1), inset 0px -4px 9px rgba(112,168,223,0.20)' }]} /></Animated.View>
          {/* lecteurs d’écran : quatre vrais onglets, sans gêner le geste */}
          <View pointerEvents="none" style={{ position: 'absolute', left: PAD, right: PAD, top: 0, bottom: 0, flexDirection: 'row' }}>{TABS.map((t, i) => <View key={t.key} accessible accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: i === hover }} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => go(i, i === idx)} style={{ flex: 1 }} />)}</View>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}
