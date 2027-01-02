/* Les sept jours : une lentille de verre se déplace et agrandit le jour choisi. On peut aussi glisser le doigt. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, F, GLASS, SHADOW } from '../theme';
import { SPRING, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { DAY_NAME, DAY_SHORT, dateKey, weekdayOf } from '../lib/time';

const H = 70, PAD = 5;
export function WeekStrip({ days, value, today, marked, onPick, drift }: { days: Date[]; value: string; today: string; marked: Set<string>; onPick: (k: string) => void; drift?: SharedValue<number> }) {
  const [w, setW] = useState(0), cell = (w - PAD * 2) / 7, keys = days.map(dateKey), i = Math.max(0, keys.indexOf(value)), last = Math.max(0, keys.filter((k) => k <= today).length - 1);
  const lead = useSharedValue(i * 48), trail = useSharedValue(i * 48), cur = useSharedValue(i), lift = useSharedValue(0), dx = useSharedValue(0), bad = useSharedValue(0);
  const to = (x: number) => { 'worklet'; lead.value = spring(x, SPRING.firm); trail.value = spring(x, SPRING.trail); };
  useEffect(() => { if (w) { if (!lead.value && !trail.value && i) { lead.value = i * cell; trail.value = i * cell; } else to(i * cell); } cur.value = i; if (drift) drift.value = spring((3 - i) * 1.9, SPRING.trail); }, [i, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (n: number) => { haptic.light(); onPick(keys[n]); };
  const pan = usePanGesture({
    minDistance: 0, failOffsetY: [-16, 16],
    onBegin: () => { 'worklet'; dx.value = 0; bad.value = 0; lift.value = spring(1, SPRING.firm); },
    onUpdate: (e) => { 'worklet'; dx.value = Math.max(dx.value, Math.abs(e.translationX)); bad.value = Math.abs(e.translationY); const x = clamp(e.x - PAD - cell / 2, -4, last * cell + 4), n = clamp(Math.round(x / cell), 0, last); if (Math.abs(e.translationX) > 6) { lead.value = spring(x, SPRING.firm); trail.value = spring(x, SPRING.trail); if (n !== cur.value) { cur.value = n; scheduleOnRN(pick, n); } } },
    onFinalize: (e) => { 'worklet'; lift.value = spring(0, SPRING.smooth); if (e.canceled || bad.value > 14) { to(cur.value * cell); return; } const n = clamp(Math.floor((e.x - PAD) / cell), 0, 6); if (dx.value <= 6 && n <= last && n !== cur.value) { cur.value = n; scheduleOnRN(pick, n); } to(cur.value * cell); },
  });
  const lens = useAnimatedStyle(() => { const a = Math.min(lead.value, trail.value), s = Math.abs(lead.value - trail.value), t = Math.min(6, s * 0.08) - lift.value * 2; return { left: PAD + a - lift.value * 2, width: cell + s + lift.value * 4, top: PAD + t, bottom: PAD + t }; }, [cell]);
  const inner = useAnimatedStyle(() => { const a = Math.min(lead.value, trail.value), s = Math.abs(lead.value - trail.value), z = 1.16, mid = a + (cell + s) / 2, t = Math.min(6, s * 0.08) - lift.value * 2; return { transform: [{ translateX: -a + lift.value * 2 - (z - 1) * (mid - (cell * 7) / 2) }, { translateY: -t }, { scale: z }] }; }, [cell]);
  const Row = ({ lit }: { lit?: boolean }) => <View style={{ flexDirection: 'row', width: cell * 7, height: H - PAD * 2 }}>{days.map((d, n) => { const off = keys[n] > today, c = lit ? C.ink : off ? 'rgba(86,100,115,0.45)' : '#465361'; return (
    <View key={n} style={{ width: cell, alignItems: 'center', justifyContent: 'center' }}>
      <Text allowFontScaling={false} style={{ fontFamily: F.medium, fontSize: 11, lineHeight: 15, color: lit ? C.second : c, opacity: lit ? 1 : 0.85 }}>{DAY_SHORT[weekdayOf(d)]}</Text>
      <Text allowFontScaling={false} style={{ fontFamily: lit ? F.title : F.medium, fontSize: 16.5, lineHeight: 22, color: c, fontVariant: ['tabular-nums'] }}>{d.getDate()}</Text>
      <View style={{ width: 4, height: 4, borderRadius: 4, marginTop: 1, backgroundColor: marked.has(keys[n]) ? (lit ? C.ink : C.alpine) : 'transparent' }} />
    </View>); })}</View>;
  return (
    <GestureDetector gesture={pan}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H, borderRadius: H, backgroundColor: GLASS.fill, borderWidth: 1, borderColor: GLASS.rim, boxShadow: SHADOW.glass }}>
        {w > 0 && <>
          <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']} locations={[0, 0.5]} style={[StyleSheet.absoluteFill, { borderRadius: H }]} />
          <View pointerEvents="none" style={{ position: 'absolute', left: PAD - 1, top: PAD - 1 }}><Row /></View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', marginLeft: -1, borderRadius: H, overflow: 'hidden', backgroundColor: 'rgba(253,254,255,0.97)' }, lens]}><Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, inner]}><Row lit /></Animated.View></Animated.View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', marginLeft: -1, borderRadius: H, borderWidth: 1, borderColor: '#FFFFFF', boxShadow: `0px 5px 14px rgba(23,42,64,0.16), ${SHADOW.lens}` }, lens]} />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { flexDirection: 'row', paddingHorizontal: PAD }]}>{days.map((d, n) => <View key={n} accessible accessibilityRole="tab" accessibilityLabel={`${DAY_NAME[weekdayOf(d)]} ${d.getDate()}${marked.has(keys[n]) ? ', activité notée' : ''}`} accessibilityState={{ selected: n === i, disabled: n > last }} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => n <= last && pick(n)} style={{ flex: 1 }} />)}</View>
        </>}
      </View>
    </GestureDetector>
  );
}
