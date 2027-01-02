/* Effort ressenti. Au repos : une petite bille de verre. Sous le doigt : elle devient une lentille ovale qui porte le chiffre et réfracte la barre.
   Toujours facultatif : sans réponse, la bille attend au début, effacée. */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BlurMask, Canvas, Circle, Group, LinearGradient, RadialGradient, RoundedRect, Text as SkText, rect, rrect, useFont, vec } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, useTone } from '../theme';
import { SPRING, reduced, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { T } from '../ui/base';
import { Roll } from '../ui/Digits';

const BEAD = 30, WIDE = 72, H = 84, Y = 40, EDGE = 18, BAR = 5;
export function Effort({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const tone = useTone(), [w, setW] = useState(0), run = Math.max(1, w - EDGE * 2), at = (v: number) => EDGE + ((v - 1) / 9) * run;
  const font = useFont(require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'), 22);
  const x = useSharedValue(EDGE), press = useSharedValue(0), on = useSharedValue(value === null ? 0 : 1), cur = useSharedValue(value ?? 0), pull = useSharedValue(0), last = useSharedValue(0), wave = useSharedValue(1), waveX = useSharedValue(0);
  useEffect(() => { on.value = spring(value === null ? 0 : 1, SPRING.smooth); if (w && press.value < 0.01) x.value = spring(value === null ? EDGE : at(value), SPRING.smooth); cur.value = value ?? 0; }, [value, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (v: number) => { haptic.tick(); onChange(v); };
  const ring = (px: number) => { 'worklet'; if (reduced.value) return; waveX.value = px; wave.value = 0; wave.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) }); };
  const follow = (px: number) => {
    'worklet';
    const p = clamp(px, EDGE, EDGE + run), v = Math.round(((p - EDGE) / run) * 9) + 1;
    // la vitesse étire un peu le verre, puis il reprend sa forme
    pull.value = pull.value * 0.7 + clamp((p - last.value) * 0.9, -14, 14) * 0.3; pull.value = withTiming(0, { duration: 260 }); last.value = p;
    x.value = p; on.value = 1; if (v !== cur.value) { cur.value = v; scheduleOnRN(set, v); }
  };
  const done = () => haptic.light();
  const pan = usePanGesture({
    activeOffsetX: [-3, 3], failOffsetY: [-14, 14],
    onActivate: (e) => { 'worklet'; last.value = e.x; press.value = spring(1, { damping: 24, stiffness: 420, mass: 0.7 }); ring(clamp(e.x, EDGE, EDGE + run)); follow(e.x); },
    onUpdate: (e) => { 'worklet'; follow(e.x); },
    onDeactivate: () => { 'worklet'; x.value = spring(EDGE + ((cur.value - 1) / 9) * run, SPRING.firm); ring(x.value); scheduleOnRN(done); },
    onFinalize: () => { 'worklet'; press.value = spring(0, { damping: 22, stiffness: 300, mass: 0.8 }); },
  });
  // un toucher simple place la bille ; un nouveau toucher au même endroit ne change rien
  const tap = useTapGesture({ maxDistance: 8, onDeactivate: (e) => { 'worklet'; if (e.canceled) return; const v = Math.round((clamp(e.x - EDGE, 0, run) / run) * 9) + 1; ring(EDGE + ((v - 1) / 9) * run); if (v !== cur.value) { cur.value = v; scheduleOnRN(set, v); } } });
  const gesture = useSimultaneousGestures(pan, tap);

  const lw = useDerivedValue(() => BEAD + (WIDE - BEAD) * press.value + Math.abs(pull.value) * press.value), lh = useDerivedValue(() => BEAD + 12 * press.value - Math.abs(pull.value) * 0.25 * press.value);
  const lx = useDerivedValue(() => clamp(x.value, lw.value / 2 + 1, Math.max(lw.value, w - lw.value / 2 - 1)) - lw.value / 2), ly = useDerivedValue(() => Y - lh.value / 2 - 2 * press.value), r = useDerivedValue(() => lh.value / 2);
  const clip = useDerivedValue(() => rrect(rect(lx.value, ly.value, lw.value, lh.value), lh.value / 2, lh.value / 2));
  const fill = useDerivedValue(() => Math.max(0, (x.value - EDGE + BAR) * on.value)), alpha = useDerivedValue(() => 0.5 + 0.5 * on.value);
  const top = useDerivedValue(() => vec(lx.value, ly.value)), low = useDerivedValue(() => vec(lx.value + lw.value * 0.7, ly.value + lh.value));
  // barre vue à travers le verre : plus épaisse, courbée vers le bas
  const bentY = useDerivedValue(() => Y - BAR / 2 + (1 + 11 * press.value)), bentH = useDerivedValue(() => BAR * (1 + 0.9 * press.value)), bentX = useDerivedValue(() => lx.value - 4), bentW = useDerivedValue(() => x.value - lx.value + 4), restX = useDerivedValue(() => x.value), restW = useDerivedValue(() => lx.value + lw.value - x.value + 4);
  const shY = useDerivedValue(() => ly.value + 4 + 3 * press.value), num = useDerivedValue(() => (cur.value ? String(cur.value) : '')), numX = useDerivedValue(() => lx.value + lw.value / 2 - (font?.measureText(num.value).width ?? 0) / 2), numO = useDerivedValue(() => clamp(press.value * 1.6 - 0.6, 0, 1)), numY = useDerivedValue(() => Y + 5 - 3 * press.value);
  const wr = useDerivedValue(() => 12 + wave.value * 46), wo = useDerivedValue(() => (1 - wave.value) * 0.75), hx = useDerivedValue(() => lx.value + lw.value * 0.3), hy = useDerivedValue(() => ly.value + lh.value * 0.25), hr = useDerivedValue(() => lh.value * 0.34), hc = useDerivedValue(() => vec(hx.value, hy.value));
  const warm = tone.key === 'aube' ? ['#AFC1ED', '#8A9EDB'] : ['#9DCBF3', '#5B93CB'];
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 28 }}>
        <T v="strong">Effort ressenti</T>
        {value === null ? <T v="small">Facultatif</T> : <Pressable onPress={() => { haptic.light(); onChange(null); }} accessibilityRole="button" accessibilityLabel={`Effort ${value} sur 10. Toucher pour effacer`} hitSlop={12} style={{ flexDirection: 'row', alignItems: 'baseline' }}><Roll text={String(value)} size={22} font="Inter_500Medium" /><T v="small">/10</T></Pressable>}
      </View>
      <GestureDetector gesture={gesture}>
        <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} accessible accessibilityRole="adjustable" accessibilityLabel="Effort ressenti, facultatif" accessibilityValue={{ min: 1, max: 10, now: value ?? undefined, text: value ? `${value} sur 10` : 'non renseigné' }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(clamp((value ?? 0) + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 1, 10))} style={{ height: H, marginHorizontal: -6 }}>
          {w > 0 && <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* barre */}
            <RoundedRect x={EDGE - BAR} y={Y - BAR / 2} width={run + BAR * 2} height={BAR} r={BAR / 2} color="rgba(112, 140, 168, 0.24)" />
            <RoundedRect x={EDGE - BAR} y={Y - BAR / 2 + 0.6} width={run + BAR * 2} height={1} r={0.5} color="rgba(23, 42, 64, 0.10)" />
            <RoundedRect x={EDGE - BAR} y={Y - BAR / 2} width={fill} height={BAR} r={BAR / 2}><LinearGradient start={vec(EDGE, 0)} end={vec(EDGE + run, 0)} colors={warm} /></RoundedRect>
            {font && Array.from({ length: 10 }, (_, i) => <Circle key={i} cx={at(i + 1)} cy={Y + 27} r={1.3} color="rgba(86, 100, 115, 0.55)" />)}
            {/* onde au contact */}
            <Circle cx={waveX} cy={Y} r={wr} opacity={wo} style="stroke" strokeWidth={7} color="#FFFFFF"><BlurMask blur={5} style="normal" /></Circle>
            <Group opacity={alpha}>
              <RoundedRect x={lx} y={shY} width={lw} height={lh} r={r} color="rgba(23, 42, 64, 0.26)"><BlurMask blur={7} style="normal" /></RoundedRect>
              <Group clip={clip}>
                <RoundedRect x={lx} y={ly} width={lw} height={lh} r={r}><LinearGradient start={top} end={low} colors={['rgba(255,255,255,0.97)', 'rgba(236,243,250,0.86)', 'rgba(255,255,255,0.95)']} /></RoundedRect>
                <RoundedRect x={restX} y={bentY} width={restW} height={bentH} r={2} color="rgba(112, 140, 168, 0.30)" opacity={numO} />
                <RoundedRect x={bentX} y={bentY} width={bentW} height={bentH} r={2} color={warm[1]} opacity={numO} />
                <RoundedRect x={lx} y={ly} width={lw} height={lh} r={r} style="stroke" strokeWidth={6} color="rgba(112, 168, 223, 0.38)"><BlurMask blur={4} style="normal" /></RoundedRect>
                <Circle cx={hx} cy={hy} r={hr}><RadialGradient c={hc} r={hr} colors={['rgba(255,255,255,1)', 'rgba(255,255,255,0)']} /></Circle>
              </Group>
              {font && <SkText x={numX} y={numY} text={num} font={font} color={C.ink} opacity={numO} />}
              <RoundedRect x={lx} y={ly} width={lw} height={lh} r={r} style="stroke" strokeWidth={1.3}><LinearGradient start={top} end={low} colors={['#FFFFFF', 'rgba(157,203,243,0.85)', 'rgba(255,255,255,0.8)']} /></RoundedRect>
            </Group>
          </Canvas>}
        </View>
      </GestureDetector>
    </View>
  );
}
