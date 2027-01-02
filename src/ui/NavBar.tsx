/* Navigation en verre, reprise du menu de NOX : capsule stable, verre qui floute ce qui passe dessous, reflet supérieur, liseré lumineux.
   La lentille est portée par deux ressorts de raideurs différentes, un par bord : l’écart entre eux l’étire dans le sens du mouvement. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient as Veil } from 'expo-linear-gradient';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { C, F, SIZE } from '../theme';
import { MS, SPRING, reduced, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { Icon } from './Icon';
import { APP_GLASS, Liquid } from './Liquid';

export const TABS = [{ key: 'Home', label: 'Accueil', icon: 'home' }, { key: 'Sport', label: 'Sport', icon: 'sport' }, { key: 'Health', label: 'Santé', icon: 'heart' }, { key: 'Evolution', label: 'Évolution', icon: 'bars' }] as const;
export type TabKey = (typeof TABS)[number]['key'];
const PAD = 6, H = SIZE.nav;
export const useNavSpace = () => H + Math.max(12, useSafeAreaInsets().bottom) + 16;

function Items({ cell, lit }: { cell: number; lit?: boolean }) {
  return <View style={{ flexDirection: 'row', width: cell * TABS.length, height: H - PAD * 2 }}>{TABS.map((t) => (
    <View key={t.key} style={{ width: cell, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <Icon name={t.icon} size={24} color={lit ? C.ink : '#4A5663'} stroke={lit ? 1.8 : 1.5} />
      <Text allowFontScaling={false} style={{ fontFamily: lit ? F.title : F.medium, fontSize: 11, letterSpacing: 0, color: lit ? C.ink : '#4A5663' }}>{t.label}</Text>
    </View>
  ))}</View>;
}

export function NavBar({ active, onGo, visible }: { active: TabKey; onGo: (k: TabKey, again: boolean) => void; visible: boolean }) {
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
  const ring = useAnimatedStyle(() => ({ opacity: (1 - wave.value) * 0.9, transform: [{ translateX: waveX.value - W / 2 }, { scale: 0.08 + wave.value * 0.92 }] }), [W]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateY: show.value * (H + insets.bottom + 50) }] }), [insets.bottom]);

  return (
    <Animated.View pointerEvents={visible ? 'box-none' : 'none'} style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', zIndex: 20 }, bar]}>
      <Veil pointerEvents="none" colors={['rgba(250,251,254,0)', 'rgba(250,251,254,0.72)', 'rgba(250,251,254,0.96)']} locations={[0, 0.6, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: Math.max(12, insets.bottom) + H * 0.55 }} />
      <GestureDetector gesture={pan}>
        <View style={{ width: W, height: H, marginBottom: Math.max(12, insets.bottom) }}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: H, boxShadow: '0px 14px 34px rgba(23, 42, 64, 0.18), 0px 2px 6px rgba(23, 42, 64, 0.08)' }]} />
          <Liquid target={APP_GLASS} radius={H / 2} blur={4} bend={32} milk={0.44} />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: H, overflow: 'hidden' }]}><Animated.View style={[{ position: 'absolute', left: 0, top: H / 2 - W / 2, width: W, height: W, borderRadius: W, borderWidth: 22, borderColor: 'rgba(255,255,255,0.85)' }, ring]} /></View>
          <View pointerEvents="none" style={{ position: 'absolute', left: PAD, top: PAD }}><Items cell={cell} /></View>
          {/* lentille : un second verre, plus clair, qui grossit ce qu’il recouvre et porte les icônes actives */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', borderRadius: H, boxShadow: '0px 1px 2px rgba(23,42,64,0.10), 0px 5px 14px rgba(23,42,64,0.17)' }, lens]}>
            <Liquid target={APP_GLASS} radius={H / 2} blur={1.2} bend={24} zoom={1.16} milk={0.50} shine={1.25} />
            <View style={[StyleSheet.absoluteFill, { borderRadius: H, overflow: 'hidden' }]}><Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, inner]}><Items cell={cell} lit /></Animated.View></View>
          </Animated.View>
          {/* lecteurs d’écran : quatre vrais onglets, sans gêner le geste */}
          <View pointerEvents="none" style={{ position: 'absolute', left: PAD, right: PAD, top: 0, bottom: 0, flexDirection: 'row' }}>{TABS.map((t, i) => <View key={t.key} accessible accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: i === hover }} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => go(i, i === idx)} style={{ flex: 1 }} />)}</View>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}
