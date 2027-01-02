/* ARC DE SOMMEIL. La plage affichée s’adapte aux horaires : elle s’ouvre autour de la nuit, même pour un réveil à midi.
   Temps linéaire interne : minutes depuis la veille à midi, donc minuit n’est jamais une rupture. */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurMask, Canvas, LinearGradient, Path, Picture, Skia, createPicture, useFont, vec } from '@shopify/react-native-skia';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, GLASS, SHADOW } from '../theme';
import { SPRING, spring } from '../motion';
import { angleDelta, clamp, mod } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { fromMin } from '../lib/time';
import { Icon } from '../ui/Icon';

const STEP = 5, OPEN = (98 * Math.PI) / 180, FULL = (168 * Math.PI) / 180, KNOB = 46, TOP = 34;
/** Plage affichée pour une nuit : 1 h 30 de marge de chaque côté, 12 h au minimum. */
export function windowOf(bed: number, wake: number): [number, number] {
  'worklet';
  let a = Math.floor((bed - 90) / 60) * 60, b = Math.ceil((wake + 90) / 60) * 60;
  const more = 720 - (b - a); if (more > 0) { a -= Math.ceil(more / 120) * 60; b = a + 720; }
  return [a, b];
}
export function SleepArc({ width, bed, wake, empty, onEnd, held, children }: { width: number; bed: SharedValue<number>; wake: SharedValue<number>; empty?: boolean; onEnd?: () => void; /** 1 : lune tenue, 2 : soleil tenu */ held?: SharedValue<number>; children?: React.ReactNode }) {
  const own = useSharedValue(0), hold = held ?? own, R = Math.min(width / 2 - 34, 168), cx = width / 2, cy = TOP + R, H = Math.round(cy + R * Math.sin(OPEN - Math.PI / 2) + 46);
  const font = useFont(require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'), 11.5);
  const lin = (b: number, w: number) => { 'worklet'; const B = mod(b - 720, 1440), d = mod(w - b, 1440); return [B, B + (d === 0 ? 1440 : d)]; };
  const first = useMemo(() => lin(bed.value, wake.value), []), w0 = useMemo(() => windowOf(first[0], first[1]), []); // eslint-disable-line react-hooks/exhaustive-deps
  const a = useSharedValue(first[0]), b = useSharedValue(first[1]), t0 = useSharedValue(w0[0]), t1 = useSharedValue(w0[1]), raw = useSharedValue(0), lastAt = useSharedValue(0);
  const fit = (B: number, W: number) => { 'worklet'; const w = windowOf(B, W); t0.value = spring(w[0], SPRING.smooth); t1.value = spring(w[1], SPRING.smooth); };
  useAnimatedReaction(() => [bed.value, wake.value] as const, (v, p) => {
    const l = lin(v[0], v[1]);
    if (hold.value) { a.value = l[0]; b.value = l[1]; return; }
    if (p && v[0] === p[0] && v[1] === p[1]) return;
    a.value = spring(l[0], SPRING.smooth); b.value = spring(l[1], SPRING.smooth); fit(l[0], l[1]);
  });
  const angle = (t: number) => { 'worklet'; return clamp(((t - t0.value) / (t1.value - t0.value)) * 2 * OPEN - OPEN, -FULL, FULL); };
  const tick = (v: number) => (v % 60 === 0 ? haptic.mark() : v % 15 === 0 ? haptic.step() : haptic.tick());
  const theta = (x: number, y: number) => { 'worklet'; return Math.atan2(x - cx, cy - y); };
  const pan = usePanGesture({
    manualActivation: true,
    onTouchesDown: (e) => {
      'worklet';
      const t = e.allTouches[0], r = Math.hypot(t.x - cx, t.y - cy), th = theta(t.x, t.y), da = Math.abs(angleDelta(angle(a.value), th)), db = Math.abs(angleDelta(angle(b.value), th));
      if (r < R * 0.66 || r > R + 46 || Math.min(da, db) > 0.36) { GestureStateManager.fail(e.handlerTag); return; }
      hold.value = da <= db ? 1 : 2; raw.value = hold.value === 1 ? a.value : b.value; lastAt.value = th;
    },
    onTouchesMove: (e) => { 'worklet'; if (hold.value) GestureStateManager.activate(e.handlerTag); },
    onUpdate: (e) => {
      'worklet';
      const th = theta(e.x, e.y), per = (t1.value - t0.value) / (2 * OPEN), me = hold.value;
      raw.value += angleDelta(lastAt.value, th) * per; lastAt.value = th;
      // la poignée rejoint doucement le doigt si elle a été saisie à côté
      raw.value += angleDelta(angle(raw.value), th) * per * 0.2;
      raw.value = me === 1 ? clamp(raw.value, Math.max(0, b.value - 1080), b.value - 15) : clamp(raw.value, a.value + 15, a.value + 1080);
      const v = Math.round(raw.value / STEP) * STEP, c = mod(v + 720, 1440), s = me === 1 ? bed : wake;
      if (c !== s.value) { s.value = c; scheduleOnRN(tick, c); }
    },
    onFinalize: () => { 'worklet'; if (!hold.value) return; hold.value = 0; fit(a.value, b.value); if (onEnd) scheduleOnRN(onEnd); },
  });

  const arc = useMemo(() => { const d = 180 / Math.PI; return Skia.PathBuilder.Make().addArc({ x: cx - R, y: cy - R, width: R * 2, height: R * 2 }, -90 - FULL * d, 2 * FULL * d).build(); }, [cx, cy, R]);
  const pos = (th: number) => { 'worklet'; return (th + FULL) / (2 * FULL); };
  const s = useDerivedValue(() => pos(angle(a.value))), e = useDerivedValue(() => pos(angle(b.value))), g0 = pos(-OPEN), g1 = pos(OPEN);
  const scale = useDerivedValue(() => createPicture((c) => {
    'worklet';
    const p = Skia.Paint(); p.setAntiAlias(true); p.setStyle(1); p.setStrokeCap(1); const ink = Skia.Color('#2C3350'), txt = Skia.Paint(); txt.setAntiAlias(true); txt.setColor(ink);
    const from = Math.ceil(t0.value / 15) * 15, span = t1.value - t0.value, every = span > 1080 ? 180 : 120;
    for (let t = from; t <= t1.value; t += 15) {
      const hour = t % 60 === 0, th = angle(t), edge = Math.min(1, (OPEN - Math.abs(th)) / 0.16 + 0.15), night = t >= a.value && t <= b.value;
      const r1 = R - 15, r0 = r1 - (hour ? 11 : 6); p.setColor(ink); p.setAlphaf((hour ? 0.75 : 0.34) * edge * (night ? 1 : 0.6)); p.setStrokeWidth(hour ? 1.4 : 1);
      c.drawLine(cx + Math.sin(th) * r0, cy - Math.cos(th) * r0, cx + Math.sin(th) * r1, cy - Math.cos(th) * r1, p);
      if (font && t % every === 0) { const l = `${mod(t / 60 + 12, 24)}`, w = font.measureText(l).width, rr = R - 42; txt.setAlphaf(0.72 * edge); c.drawText(l, cx + Math.sin(th) * rr - w / 2, cy - Math.cos(th) * rr + 4, txt, font); }
    }
  }, { x: 0, y: 0, width, height: H }), [font, width, R]);
  return (
    <GestureDetector gesture={pan}>
      <View style={{ width, height: H }}>
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* gorge de verre */}
          <Path path={arc} style="stroke" strokeWidth={17} strokeCap="round" color="rgba(255, 255, 255, 0.40)" start={g0} end={g1} />
          <Path path={arc} style="stroke" strokeWidth={17} strokeCap="round" color="rgba(70, 88, 155, 0.10)" start={g0} end={g1}><BlurMask blur={2} style="inner" /></Path>
          {!empty && <>
            <Path path={arc} style="stroke" strokeWidth={15} strokeCap="round" start={s} end={e} opacity={0.55}><LinearGradient start={vec(cx - R, 0)} end={vec(cx + R, 0)} colors={['#8FA3E3', '#F3B9C6', '#FFC79C']} /><BlurMask blur={9} style="normal" /></Path>
            <Path path={arc} style="stroke" strokeWidth={9} strokeCap="round" start={s} end={e}><LinearGradient start={vec(cx - R, cy)} end={vec(cx + R, cy)} colors={['#6F86D6', '#A9B2EA', '#F0C2CF', '#FFC69C', '#FFDDB5']} /></Path>
            <Path path={arc} style="stroke" strokeWidth={2} strokeCap="round" start={s} end={e} color="rgba(255,255,255,0.75)" />
          </>}
          <Picture picture={scale} />
        </Canvas>
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { height: cy + R * 0.18, alignItems: 'center', justifyContent: 'center', paddingTop: TOP + 30 }]}>{children}</View>
        {!empty && <><Knob at={a} angle={angle} r={R} cx={cx} cy={cy} icon="moon" me={1} hold={hold} label={`Coucher ${fromMin(bed.value)}`} /><Knob at={b} angle={angle} r={R} cx={cx} cy={cy} icon="sun" me={2} hold={hold} label={`Réveil ${fromMin(wake.value)}`} /></>}
      </View>
    </GestureDetector>
  );
}
function Knob({ at, angle, r, cx, cy, icon, me, hold, label }: { at: SharedValue<number>; angle: (t: number) => number; r: number; cx: number; cy: number; icon: string; me: number; hold: SharedValue<number>; label: string }) {
  const grow = useSharedValue(0), moon = me === 1;
  useAnimatedReaction(() => hold.value === me, (v, p) => { if (v !== p) grow.value = spring(v ? 1 : 0, SPRING.firm); });
  const st = useAnimatedStyle(() => { const th = angle(at.value); return { transform: [{ translateX: cx + Math.sin(th) * r - KNOB / 2 }, { translateY: cy - Math.cos(th) * r - KNOB / 2 }, { scale: 1 + 0.16 * grow.value }] }; }, [cx, cy, r]);
  return <Animated.View pointerEvents="none" accessible accessibilityLabel={label} style={[{ position: 'absolute', left: 0, top: 0, width: KNOB, height: KNOB, borderRadius: KNOB, backgroundColor: 'rgba(255,255,255,0.90)', borderWidth: 1.2, borderColor: GLASS.rim, boxShadow: `0px 6px 16px rgba(70, 88, 155, 0.28), ${SHADOW.lens}`, alignItems: 'center', justifyContent: 'center' }, st]}><Icon name={icon} size={23} color={moon ? '#5F74BE' : '#E9975F'} fill={moon ? '#8FA3E3' : '#FFD9BE'} stroke={1.6} /></Animated.View>;
}
export const sleepInk = C.ink;
