/* Navigation en verre. Deux ressorts de raideurs différentes portent les deux bords de la lentille : l’écart entre eux l’étire.
   La lentille réfracte : elle contient une copie bleue et agrandie des icônes, décalée en sens inverse. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { C, F, SHADOW, SIZE } from '../theme';
import { MS, SPRING, reduced, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { Icon } from './Icon';

export const TABS = [{ key: 'Home', label: 'Accueil', icon: 'home' }, { key: 'Sport', label: 'Sport', icon: 'sport' }, { key: 'Health', label: 'Santé', icon: 'heart' }, { key: 'Evolution', label: 'Évolution', icon: 'bars' }] as const;
export type TabKey = (typeof TABS)[number]['key'];
const PAD = 6;
export const useNavSpace = () => SIZE.nav + Math.max(12, useSafeAreaInsets().bottom) + 18;

function Items({ cell, lit }: { cell: number; lit?: boolean }) {
  return <View style={{ flexDirection: 'row', width: cell * TABS.length, height: SIZE.nav - PAD * 2 }}>{TABS.map((t) => (
    <View key={t.key} style={{ width: cell, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <Icon name={t.icon} size={25} color={lit ? C.blue : C.ink} stroke={lit ? 1.9 : 1.5} />
      <Text allowFontScaling={false} style={{ fontFamily: lit ? F.title : F.text, fontSize: 12, color: lit ? C.blue : C.ink }}>{t.label}</Text>
    </View>
  ))}</View>;
}

export function NavBar({ active, onGo, visible }: { active: TabKey; onGo: (k: TabKey, again: boolean) => void; visible: boolean }) {
  const { width } = useWindowDimensions(), insets = useSafeAreaInsets();
  const W = Math.min(width - 28, 460), cell = (W - PAD * 2) / TABS.length, max = cell * (TABS.length - 1), idx = TABS.findIndex((t) => t.key === active);
  // lead et trail : position visée par chacun des bords
  const lead = useSharedValue(idx * cell), trail = useSharedValue(idx * cell), held = useSharedValue(0), lift = useSharedValue(0), over = useSharedValue(idx);
  const wave = useSharedValue(1), waveX = useSharedValue(0), show = useSharedValue(visible ? 0 : 1);
  const [hover, setHover] = useState(idx);

  const to = (x: number, v?: number) => { 'worklet'; lead.value = spring(x, SPRING.firm, v); trail.value = spring(x, SPRING.trail, v); };
  useEffect(() => { if (!held.value) to(idx * cell); over.value = idx; setHover(idx); }, [idx, cell]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { show.value = spring(visible ? 0 : 1, SPRING.smooth); }, [visible, show]);

  const go = (i: number, again: boolean) => { if (!again) haptic.light(); onGo(TABS[i].key, again); };
  const ripple = (x: number) => { 'worklet'; if (reduced.value) return; waveX.value = x; wave.value = 0; wave.value = withTiming(1, { duration: MS.wave + 180, easing: Easing.out(Easing.quad) }); };
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => { 'worklet'; held.value = 1; lift.value = spring(1, SPRING.firm); over.value = clamp(Math.floor((e.x - PAD) / cell), 0, TABS.length - 1); },
    onUpdate: (e) => {
      'worklet';
      if (Math.abs(e.translationX) < 6 && held.value === 1) return;
      held.value = 2;
      const x = clamp(e.x - PAD - cell / 2, -6, max + 6);
      lead.value = spring(x, SPRING.firm); trail.value = spring(x, SPRING.trail);
      over.value = clamp(Math.round(x / cell), 0, TABS.length - 1);
    },
    onFinalize: (e) => {
      'worklet';
      const i = over.value, again = i === idx && held.value === 1;
      held.value = 0; lift.value = spring(0, SPRING.smooth);
      if (e.canceled && Math.abs(e.x) < 0) return;
      to(i * cell);
      if (again) ripple(e.x);
      scheduleOnRN(go, i, again);
    },
  });
  useAnimatedReaction(() => over.value, (v, p) => { if (p !== null && v !== p && held.value === 2) scheduleOnRN(haptic.tick); if (v !== p) scheduleOnRN(setHover, v); });

  const lens = useAnimatedStyle(() => { const a = Math.min(lead.value, trail.value), b = Math.max(lead.value, trail.value), stretch = b - a; return { left: PAD + a, width: cell + stretch, top: PAD + Math.min(5, stretch * 0.05) - lift.value * 2, bottom: PAD + Math.min(5, stretch * 0.05) - lift.value * 2 }; }, [cell]);
  const inner = useAnimatedStyle(() => { const a = Math.min(lead.value, trail.value), s = Math.abs(lead.value - trail.value), mid = a + (cell + s) / 2, z = 1 + 0.05 * lift.value; return { transform: [{ translateX: -a - (z - 1) * (mid - (cell * TABS.length) / 2) }, { scale: z }] }; }, [cell]);
  const ring = useAnimatedStyle(() => ({ opacity: (1 - wave.value) * 0.9, transform: [{ translateX: waveX.value - W }, { scale: wave.value }] }), [W]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateY: show.value * (SIZE.nav + insets.bottom + 40) }], opacity: 1 - show.value * 0.6 }), [insets.bottom]);

  return (
    <Animated.View pointerEvents={visible ? 'box-none' : 'none'} style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', zIndex: 20 }, bar]}>
      <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.94)', '#FFFFFF']} locations={[0, 0.4, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SIZE.nav + Math.max(12, insets.bottom) + 16 }} />
      <GestureDetector gesture={pan}>
        <View style={{ width: W, height: SIZE.nav, marginBottom: Math.max(12, insets.bottom), borderRadius: SIZE.nav, backgroundColor: 'rgba(255, 255, 255, 0.86)', boxShadow: SHADOW.contact }}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: SIZE.nav, overflow: 'hidden' }]}>
            <LinearGradient colors={['rgba(255,255,255,1)', 'rgba(237,245,253,0.55)', 'rgba(255,255,255,0.9)']} style={StyleSheet.absoluteFill} />
            <Animated.View style={[{ position: 'absolute', width: W * 2, height: W * 2, top: SIZE.nav / 2 - W, borderRadius: W, borderWidth: 26, borderColor: 'rgba(131, 178, 215, 0.34)', backgroundColor: 'rgba(203, 223, 244, 0.28)' }, ring]} />
          </View>
          <View pointerEvents="none" style={{ position: 'absolute', left: PAD, top: PAD }}><Items cell={cell} /></View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', borderRadius: SIZE.nav, overflow: 'hidden', backgroundColor: '#E6F0FC' }, lens]}>
            <LinearGradient colors={['#F0F7FF', '#DEECFB']} style={StyleSheet.absoluteFill} />
            <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, inner]}><Items cell={cell} lit /></Animated.View>
            <View style={[StyleSheet.absoluteFill, { borderRadius: SIZE.nav, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', boxShadow: 'inset 0px -2px 6px rgba(22,106,220,0.10), inset 0px 1px 2px rgba(255,255,255,0.9)' }]} />
          </Animated.View>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: SIZE.nav, borderWidth: 1, borderColor: 'rgba(203, 223, 244, 0.75)' }]} />
          {/* lecteurs d’écran : quatre vrais onglets, sans gêner le geste */}
          <View pointerEvents="none" style={{ position: 'absolute', left: PAD, right: PAD, top: 0, bottom: 0, flexDirection: 'row' }}>{TABS.map((t, i) => <View key={t.key} accessible accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: i === hover }} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => go(i, i === idx)} style={{ flex: 1 }} />)}</View>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}
