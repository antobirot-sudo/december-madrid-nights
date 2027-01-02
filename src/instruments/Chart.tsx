/* Graphiques : colonnes de points (sport), tubes de verre (eau), plages nocturnes (sommeil), courbe (records). Une lentille de verre suit le doigt.
   Une valeur absente reste un vide, jamais un zéro. */
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Canvas, LinearGradient, Path, Picture, Skia, createPicture, vec } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C, F, GLASS, SHADOW, useTone } from '../theme';
import { SPRING, ease, spring } from '../motion';
import { clamp } from '../lib/dial';
import { haptic } from '../lib/haptics';
import { Point } from '../lib/analysis';
import { T } from '../ui/base';

export interface ChartProps { points: Point[]; kind: 'bars' | 'line' | 'glass' | 'nights'; /** heure de coucher de chaque point, en minutes ; `value` porte alors le réveil */ low?: (number | null)[]; format: (v: number) => string; before?: (number | null)[]; goal?: number | null; height?: number; label: string; /** rythme des points : « par jour » */ caption?: string; empty?: string; missing?: string; /** texte de l’infobulle, si différent de la valeur */ tipText?: (i: number) => string }
const TIP = 132;
export function Chart({ points, kind, format, low, before, goal, height = 168, label, caption, empty = 'Rien à afficher sur cette période', missing = 'Non renseigné', tipText }: ChartProps) {
  const tone = useTone(), [w, setW] = useState(0), [pick, setPick] = useState<number | null>(null);
  const n = points.length, cell = w / Math.max(1, n), t = useSharedValue(0), x = useSharedValue(0), idx = useSharedValue(-1), on = useSharedValue(0);
  const vals = useMemo(() => points.map((p) => (p.value === null ? -1 : p.value)), [points]), prev = useMemo(() => (before ? points.map((_, i) => before[i] ?? -1) : []), [before, points]);
  const lows = useMemo(() => (low ? points.map((_, i) => low[i] ?? -1) : []), [low, points]), has = vals.some((v) => v >= 0), solid = kind === 'bars' || kind === 'glass';
  const [lo, hi] = useMemo(() => {
    const all = [...vals, ...prev, ...lows].filter((v) => v >= 0); if (goal) all.push(goal);
    if (!all.length) return [0, 1];
    const max = Math.max(...all), min = Math.min(...all);
    if (solid) return [0, max || 1];
    if (kind === 'nights') return [Math.floor(min / 60) * 60, Math.ceil(max / 60) * 60];
    const pad = Math.max((max - min) * 0.25, max * 0.03, 1); return [min - pad, max + pad];
  }, [vals, prev, lows, kind, goal, solid]);
  useEffect(() => { t.value = 0; t.value = ease(1, 620); idx.value = -1; on.value = 0; setPick(null); }, [points, kind, t, idx, on]);

  const say = (i: number) => { haptic.tick(); setPick(i); };
  const at = (px: number) => { 'worklet'; const i = clamp(Math.floor(px / cell), 0, n - 1); x.value = spring((i + 0.5) * cell, SPRING.firm); if (on.value < 0.5) on.value = spring(1, SPRING.firm); if (i !== idx.value) { idx.value = i; scheduleOnRN(say, i); } };
  const pan = usePanGesture({ activeOffsetX: [-5, 5], failOffsetY: [-12, 12], onActivate: (e) => { 'worklet'; if (idx.value < 0) x.value = clamp(e.x, 0, w); at(e.x); }, onUpdate: (e) => { 'worklet'; at(e.x); } });
  const tap = useTapGesture({ maxDistance: 10, onDeactivate: (e) => { 'worklet'; if (e.canceled) return; const i = clamp(Math.floor(e.x / cell), 0, n - 1); if (i === idx.value) { idx.value = -1; on.value = spring(0, SPRING.firm); scheduleOnRN(setPick, null); } else { if (idx.value < 0) x.value = (i + 0.5) * cell; at(e.x); } } });
  const gesture = useSimultaneousGestures(pan, tap);

  const H = height, y = (v: number) => H - ((v - lo) / (hi - lo)) * (H - 10) - 2;
  // trame : la taille des points s’adapte au nombre de colonnes
  const pitch = clamp(cell * 0.72 / 4, 3.6, 5.6), cols = clamp(Math.floor((cell * 0.72) / pitch), 1, 6), rows = Math.floor((H - 8) / pitch);
  const DARK = kind === 'glass' ? '#5F9FD8' : tone.key === 'aube' ? '#6F86D6' : '#3F82C4', LIGHT = kind === 'glass' ? '#BFE0F8' : tone.key === 'aube' ? '#C9D4F6' : '#B7D9F6', WARM = '#FFC9A3';
  const bars = useDerivedValue(() => createPicture((c) => {
    'worklet';
    if (!w || kind === 'line') return;
    const p = Skia.Paint(); p.setAntiAlias(true); const dark = Skia.Color(DARK), light = Skia.Color(LIGHT), ghost = Skia.Color('#8FA6BC'), white = Skia.Color('#FFFFFF'), warm = Skia.Color(WARM), bw = Math.min(18, Math.max(3, cell * 0.56));
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * cell, x0 = cx - ((cols - 1) * pitch) / 2, sel = idx.value < 0 || idx.value === i, late = Math.min(1, Math.max(0, t.value * 1.5 - (i / n) * 0.5)), dimmed = sel ? 1 : 0.34;
      // pas de donnée : petit anneau vide. Zéro noté : trait plein
      if (vals[i] < 0) { p.setStyle(1); p.setStrokeWidth(1); p.setColor(ghost); p.setAlphaf(0.5 * dimmed); c.drawCircle(cx, H - 4, Math.min(2.4, cell * 0.2), p); p.setStyle(0); continue; }
      if (solid && vals[i] === 0) { p.setColor(ghost); p.setAlphaf(0.8 * dimmed); c.drawRRect({ rect: { x: cx - bw / 2, y: H - 5, width: bw, height: 2 }, rx: 1, ry: 1 }, p); continue; }
      if (kind === 'bars') {
        if (prev.length && prev[i] >= 0) { const yy = H - 3 - (prev[i] / hi) * (rows - 1) * pitch * t.value; p.setColor(ghost); p.setAlphaf(0.9); for (let k = -0.5; k < cols; k += 0.5) c.drawCircle(x0 + k * pitch, yy, pitch * 0.18, p); }
        const full = Math.max(1, (vals[i] / hi) * (rows - 1)), top = full * late;
        for (let r = 0; r <= Math.floor(top); r++) for (let k = 0; k < cols; k++) { p.setColor(dark); p.setAlphaf(dimmed * (0.30 + 0.70 * Math.min(1, (r + 1) / Math.max(1, full)))); c.drawCircle(x0 + k * pitch, H - 3 - r * pitch, pitch * 0.34, p); }
      } else if (kind === 'glass') {
        const x = cx - bw / 2, h = H - 6, r = bw / 2, fill = Math.max(bw, (vals[i] / hi) * h * late);
        p.setColor(white); p.setAlphaf(0.55); c.drawRRect({ rect: { x, y: 2, width: bw, height: h }, rx: r, ry: r }, p);
        p.setColor(light); p.setAlphaf(dimmed); c.drawRRect({ rect: { x, y: 2 + h - fill, width: bw, height: fill }, rx: r, ry: r }, p);
        p.setColor(dark); p.setAlphaf(0.62 * dimmed); c.drawRRect({ rect: { x, y: 2 + h - fill * 0.72, width: bw, height: fill * 0.72 }, rx: r, ry: r }, p);
        if (bw > 7) { p.setColor(white); p.setAlphaf(0.75); c.drawRRect({ rect: { x: x + bw * 0.2, y: 8, width: bw * 0.14, height: h - 14 }, rx: 1, ry: 1 }, p); }
        p.setStyle(1); p.setStrokeWidth(1); p.setColor(dark); p.setAlphaf(0.28); c.drawRRect({ rect: { x, y: 2, width: bw, height: h }, rx: r, ry: r }, p); p.setStyle(0);
      } else if (lows[i] >= 0) {
        // du coucher (haut) au réveil (bas)
        const y0 = ((lows[i] - lo) / (hi - lo)) * (H - 8) + 4, y1 = ((vals[i] - lo) / (hi - lo)) * (H - 8) + 4, m = (y0 + y1) / 2, a0 = m + (y0 - m) * late, a1 = m + (y1 - m) * late, r = Math.min(bw / 2, (a1 - a0) / 2);
        p.setColor(dark); p.setAlphaf(0.85 * dimmed); c.drawRRect({ rect: { x: cx - bw / 2, y: a0, width: bw, height: a1 - a0 }, rx: r, ry: r }, p);
        p.setColor(light); p.setAlphaf(0.8 * dimmed); c.drawRRect({ rect: { x: cx - bw / 2, y: a0 + (a1 - a0) * 0.45, width: bw, height: (a1 - a0) * 0.55 }, rx: r, ry: r }, p);
        p.setColor(warm); p.setAlphaf(0.95 * dimmed); c.drawCircle(cx, a1 - r, Math.max(1.4, bw * 0.24), p); p.setColor(white); p.setAlphaf(0.95 * dimmed); c.drawCircle(cx, a0 + r, Math.max(1.2, bw * 0.18), p);
      }
    }
  }, { x: 0, y: 0, width: Math.max(1, w), height: H }), [w, vals, prev, lows, lo, hi, cell, kind, H, DARK, LIGHT, solid]);

  const [line, area, dots] = useMemo(() => {
    if (kind !== 'line' || !w) return [null, null, [] as { x: number; y: number }[]];
    const l = Skia.PathBuilder.Make(), a = Skia.PathBuilder.Make(), d: { x: number; y: number }[] = []; let run: { x: number; y: number }[] = [];
    const flushRun = () => {
      if (run.length > 1) {
        l.moveTo(run[0].x, run[0].y); a.moveTo(run[0].x, H); a.lineTo(run[0].x, run[0].y);
        for (let i = 1; i < run.length; i++) { const p = run[i - 1], q = run[i], m = (p.x + q.x) / 2; l.cubicTo(m, p.y, m, q.y, q.x, q.y); a.cubicTo(m, p.y, m, q.y, q.x, q.y); }
        a.lineTo(run[run.length - 1].x, H); a.close();
      }
      run = [];
    };
    points.forEach((p, i) => { if (p.value === null) return flushRun(); const q = { x: (i + 0.5) * cell, y: y(p.value) }; run.push(q); d.push(q); });
    flushRun();
    return [l.build(), a.build(), d];
  }, [kind, w, points, lo, hi, H]); // eslint-disable-line react-hooks/exhaustive-deps
  const marksPic = useDerivedValue(() => createPicture((c) => { 'worklet'; if (kind !== 'line') return; const p = Skia.Paint(); p.setAntiAlias(true); const r = n > 20 ? 2 : 3; for (const d of dots) { p.setColor(Skia.Color('#FFFFFF')); c.drawCircle(d.x, d.y, r + 1.2, p); p.setColor(Skia.Color(DARK)); p.setAlphaf(t.value); c.drawCircle(d.x, d.y, r * t.value, p); } }, { x: 0, y: 0, width: Math.max(1, w), height: H }), [dots, kind, w, n, DARK]);
  const goalPath = useMemo(() => { if (!goal || !w) return null; const yy = solid ? H - 3 - (goal / hi) * (H - 9) : y(goal), b = Skia.PathBuilder.Make(); for (let k = 0; k < w; k += 7) { b.moveTo(k, yy); b.lineTo(k + 0.1, yy); } return b.build(); }, [goal, w, hi, lo, kind, H]); // eslint-disable-line react-hooks/exhaustive-deps

  const lens = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ translateX: x.value - Math.max(22, cell) / 2 }, { scaleY: 0.92 + 0.08 * on.value }] }), [cell]);
  const tip = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ translateX: clamp(x.value - TIP / 2, 0, Math.max(0, w - TIP)) }] }), [w]);
  const every = n <= 12 ? 1 : Math.ceil(n / 6), cur = pick === null ? null : points[pick];
  return (
    <View accessible accessibilityLabel={`${label}. ${points.filter((p) => p.value !== null).map((p) => `${p.title} : ${format(p.value!)}`).join('. ') || empty}`}>
      <View style={{ height: 50 }}>
        {has && pick === null && <View pointerEvents="none" style={{ flexDirection: 'row', justifyContent: 'space-between', position: 'absolute', left: 0, right: 0, bottom: 6 }}><T v="small" style={{ fontSize: 12.5 }}>{caption ?? ''}</T><T v="small" style={{ fontSize: 12.5 }}>{kind === 'nights' ? '' : `max ${format(Math.max(...vals))}`}</T></View>}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, width: TIP, height: 44, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: GLASS.rim, boxShadow: SHADOW.glass, alignItems: 'center', justifyContent: 'center' }, tip]}>
          {cur && <><T v="small" style={{ fontSize: 11.5, lineHeight: 15 }} numberOfLines={1}>{cur.title}</T><Text numberOfLines={1} style={{ fontFamily: F.title, fontSize: 14, color: cur.value === null ? C.second : C.ink }}>{cur.value === null ? missing : tipText ? tipText(pick!) : format(cur.value)}</Text></>}
        </Animated.View>
      </View>
      <GestureDetector gesture={gesture}>
        <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ height: H + 26 }}>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: -4, height: H + 30, width: Math.max(22, cell), borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.66)', borderWidth: 1, borderColor: '#FFFFFF', boxShadow: `0px 4px 14px rgba(49,95,137,0.16), ${SHADOW.lens}` }, lens]} />
          {w > 0 && <Canvas style={{ width: w, height: H }} pointerEvents="none">
            {goalPath && <Path path={goalPath} style="stroke" strokeWidth={2} strokeCap="round" color={C.steel} />}
            {area && <Path path={area} opacity={t}><LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={['rgba(112,168,223,0.34)', 'rgba(112,168,223,0)']} /></Path>}
            {line && <Path path={line} style="stroke" strokeWidth={2} strokeCap="round" strokeJoin="round" color={DARK} start={0} end={t} />}
            <Picture picture={bars} /><Picture picture={marksPic} />
          </Canvas>}
          <View pointerEvents="none" style={{ flexDirection: 'row', height: 22, marginTop: 4 }}>{points.map((p, i) => <View key={p.key} style={{ width: cell }}>{i % every === 0 && <View style={{ position: 'absolute', width: 48, left: clamp(cell / 2 - 24, -(i * cell) - 8, w - i * cell - 40) }}><Text numberOfLines={1} allowFontScaling={false} style={{ textAlign: 'center', fontFamily: pick === i ? F.title : F.text, fontSize: 11.5, color: pick === i ? C.ink : C.second }}>{p.label}</Text></View>}</View>)}</View>
          {!has && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><T v="small">{empty}</T></View>}
        </View>
      </GestureDetector>
    </View>
  );
}
/** Petite tendance : points seuls. */
export function Spark({ values, width = 92, height = 34, down }: { values: number[]; width?: number; height?: number; down?: boolean }) {
  const lo = Math.min(...values), hi = Math.max(...values), d = hi - lo || 1, v = values.slice(-10);
  return <View style={{ width, height }} importantForAccessibility="no-hide-descendants">{v.map((a, i) => { const k = (a - lo) / d, r = i === v.length - 1 ? 7 : 4.5; return <View key={i} style={{ position: 'absolute', width: r, height: r, borderRadius: r, backgroundColor: i === v.length - 1 ? C.ink : C.steel, left: v.length > 1 ? (i / (v.length - 1)) * (width - 8) : width - 8, top: (down ? k : 1 - k) * (height - 8) + (7 - r) / 2 }} />; })}</View>;
}
