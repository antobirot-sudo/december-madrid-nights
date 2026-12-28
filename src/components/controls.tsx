import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View, ViewStyle, StyleProp } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, Line, LinearGradient as SG, Path, Stop } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { C, F, S } from '../theme';
import { useTone } from '../signal/tone';
import { engine } from '../signal/engine';
import { ANCHOR } from '../signal/engine';
import type { SceneName } from '../signal/shapes';
import { haptic } from '../lib/haptics';
import { Btn, IconBtn, Row, Sheet, T } from './ui';
import { NumField } from './forms';
import { DAY_SHORT, MONTHS, addDays, dateKey, fmtDuration, parseKey, toMin, fromMin, weekdayOf } from '../lib/time';

/* ───────── Curseur ───────── */
export function Slider({ value, min = 1, max = 10, step = 1, onChange, label }: { value: number; min?: number; max?: number; step?: number; onChange: (n: number) => void; label: string }) {
  const t = useTone();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current, big = useRef(new Animated.Value(1)).current;
  const L = useRef({ w: 0, v: value, x0: 0 }); L.current.w = w; L.current.v = value;
  const usable = Math.max(1, w - 28), at = (v: number) => ((v - min) / (max - min)) * usable;
  useEffect(() => { if (w) Animated.spring(x, { toValue: at(value), damping: 20, stiffness: 320, mass: 0.6, useNativeDriver: false }).start(); }, [value, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (px: number) => { const u = Math.max(1, L.current.w - 28); const v = Math.round((min + (Math.max(0, Math.min(u, px - 14)) / u) * (max - min)) / step) * step; if (v !== L.current.v) { L.current.v = v; haptic.tick(); cb.current(v); } };
  const cb = useRef(onChange); cb.current = onChange;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { L.current.x0 = e.nativeEvent.locationX; Animated.spring(big, { toValue: 1.22, damping: 14, stiffness: 320, mass: 0.5, useNativeDriver: false }).start(); set(L.current.x0); },
    onPanResponderMove: (_, g) => set(L.current.x0 + g.dx),
    onPanResponderRelease: () => Animated.spring(big, { toValue: 1, damping: 12, stiffness: 260, mass: 0.6, useNativeDriver: false }).start(),
    onPanResponderTerminate: () => Animated.spring(big, { toValue: 1, damping: 12, stiffness: 260, mass: 0.6, useNativeDriver: false }).start(),
  })).current;
  return (
    <View {...pan.panHandlers} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 44, justifyContent: 'center' }} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(Math.max(min, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))}>
      <View pointerEvents="none" style={st.track} />
      <Animated.View pointerEvents="none" style={[st.fill, { width: Animated.add(x, 14) }]}><LinearGradient colors={[t.d, t.b, t.a]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} /></Animated.View>
      <Animated.View pointerEvents="none" style={[st.knob, { transform: [{ translateX: x }, { scale: big }], shadowColor: t.b }]}><LinearGradient colors={['#FFFFFF', t.a, t.b]} style={{ flex: 1 }} /></Animated.View>
    </View>
  );
}

/* ───────── Position à l’écran d’un bloc (repère de la toile) ───────── */
export function usePlace(onPlace: (p: { x: number; y: number; w: number; h: number }) => void) {
  const ref = useRef<any>(null), cb = useRef(onPlace); cb.current = onPlace;
  const measure = useCallback(() => ref.current?.measure?.((_x: number, _y: number, w: number, h: number, px: number, py: number) => { if (w) cb.current({ x: px, y: py, w, h }); }), []);
  return { ref, onLayout: measure, measure };
}

/* ───────── Sélecteur de durée : chiffres en points, inertie, crans ───────── */
const ROW = 74;
export function DurationPicker({ value, onChange, step = 5, max = 300, style }: { value: number; onChange: (m: number) => void; step?: number; max?: number; style?: StyleProp<ViewStyle> }) {
  const n = Math.floor(max / step), snap = (v: number) => Math.max(1, Math.min(n, v));
  const [idx, setIdx] = useState(snap(Math.round(value / step)));
  const [exact, setExact] = useState<number | null>(value % step ? value : null);
  const [edit, setEdit] = useState(false), [draft, setDraft] = useState<number | undefined>(value);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const frac = useRef(new Animated.Value(0)).current;
  const raw = useRef(idx), cur = useRef(idx), start = useRef(idx), run = useRef<Animated.CompositeAnimation | null>(null), focus = useRef(false);
  const drive = useRef(new Animated.Value(idx)).current;
  const cb = useRef(onChange); cb.current = onChange;
  const place = usePlace((b) => { setBox(b); engine.setAnchor('sport', (b.y + b.h / 2) / engine.H); }); // le tunnel se referme autour du chiffre

  const apply = useCallback((r: number) => {
    const lim = Math.max(0.6, Math.min(n + 0.4, r)); engine.setFlow((lim - raw.current) * 0.55); raw.current = lim;
    const i = snap(Math.round(lim)); frac.setValue(lim - i);
    if (i !== cur.current) { cur.current = i; setIdx(i); setExact(null); haptic.tick(); cb.current(i * step); }
  }, [n, step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = drive.addListener(({ value: v }) => apply(v)); return () => { drive.removeListener(id); run.current?.stop(); }; }, [drive, apply]);
  useEffect(() => { const i = snap(Math.round(value / step)); if (i !== cur.current || value % step) { cur.current = i; raw.current = i; drive.setValue(i); frac.setValue(0); setIdx(i); setExact(value % step ? value : null); } }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const settle = (to: number, v: number) => { run.current = Animated.spring(drive, { toValue: to, velocity: v, damping: 24, stiffness: Math.abs(to - raw.current) > 2 ? 70 : 170, mass: 0.9, useNativeDriver: false }); run.current.start(); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { run.current?.stop(); start.current = raw.current; },
    onPanResponderMove: (_, g) => apply(start.current - g.dy / ROW),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) { drive.setValue(raw.current); settle(snap(Math.round(raw.current)), 0); setEdit(true); return; }
      const v = (-g.vy * 1000) / ROW; drive.setValue(raw.current); settle(snap(Math.round(raw.current + v * 0.22)), v);
    },
    onPanResponderTerminate: () => { drive.setValue(raw.current); settle(snap(Math.round(raw.current)), 0); },
  })).current;
  const shown = exact ?? idx * step, txt = `${shown} min`;
  const draw = useCallback(() => { if (box && focus.current) engine.setText('duration', { str: txt, x: box.x + box.w / 2, y: box.y + box.h / 2, size: Math.min(58, box.w / 6), dot: 1.75 }); }, [box, txt]);
  useEffect(draw, [draw]);
  const drawRef = useRef(draw); drawRef.current = draw;
  useFocusEffect(useCallback(() => { focus.current = true; place.measure(); drawRef.current(); return () => { focus.current = false; engine.setText('duration', null); }; }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (edit) setDraft(shown); }, [edit]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View ref={place.ref} onLayout={place.onLayout} style={[{ minHeight: 170, justifyContent: 'center', overflow: 'hidden' }, style]} {...pan.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel="Durée" accessibilityValue={{ text: txt }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'activate' ? setEdit(true) : settle(snap(cur.current + (e.nativeEvent.actionName === 'increment' ? 1 : -1)), 0))}>
      {[-2, -1, 1, 2].map((k) => { const v = (idx + k) * step; if (v < step || v > max) return null; const pos = frac.interpolate({ inputRange: [-0.5, 0.5], outputRange: [k * ROW + ROW * 0.5, k * ROW - ROW * 0.5] }); const far = Math.abs(k);
        return <Animated.Text key={`${idx + k}`} pointerEvents="none" style={[st.near, { opacity: far === 1 ? frac.interpolate({ inputRange: [-0.5, 0, 0.5], outputRange: k < 0 ? [0, 0.75, 0.75] : [0.75, 0.75, 0] }) : 0.22, textShadowRadius: far * 5, transform: [{ translateY: pos }, { scale: far === 1 ? 1 : 0.8 }] }]}>{v} min</Animated.Text>; })}
      {engine.failed && <Text style={[st.near, { color: C.text, fontSize: 46, textShadowRadius: 0 }]}>{txt}</Text>}
      <Sheet visible={edit} onClose={() => setEdit(false)} title="Durée exacte">
        <NumField key={String(edit)} value={draft} onChange={setDraft} suffix="minutes" />
        <Btn label="Valider" style={{ marginTop: S.lg }} disabled={!draft || draft < 1 || draft > 600} onPress={() => { const m = Math.round(draft!); setExact(m % step ? m : null); cb.current(m); setEdit(false); }} />
      </Sheet>
    </View>
  );
}

/* ───────── Zone de scène : réserve la place et donne la position des repères du dessin ───────── */
export function SceneZone({ scene, height, scrollY, children }: { scene: SceneName; height: number; scrollY: React.MutableRefObject<number>; children?: (at: (x: number, y: number) => { left: number; top: number }, page: (x: number, y: number) => { x: number; y: number }) => React.ReactNode }) {
  const [top, setTop] = useState<{ x: number; y: number } | null>(null);
  const place = usePlace((p) => setTop({ x: p.x, y: p.y + scrollY.current }));
  const k = engine.W / 2, ay = ANCHOR[scene] * engine.H;
  const page = (x: number, y: number) => ({ x: k + x * k, y: ay - y * k });
  return <View ref={place.ref} onLayout={place.onLayout} style={{ height, overflow: 'visible' }}>{top && children?.((x, y) => { const p = page(x, y); return { left: p.x - top.x, top: p.y - top.y }; }, page)}</View>;
}

/* ───────── Calendrier ───────── */
export function CalendarSheet({ visible, value, onClose, onPick, marks, max }: { visible: boolean; value: string; onClose: () => void; onPick: (k: string) => void; marks?: (k: string) => { sport?: boolean; sleep?: boolean; water?: boolean }; max?: string }) {
  const t = useTone(), d = parseKey(value);
  const [m, setM] = useState({ y: d.getFullYear(), m: d.getMonth() });
  useEffect(() => { if (visible) setM({ y: d.getFullYear(), m: d.getMonth() }); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = new Date(m.y, m.m, 1), pad = weekdayOf(first), days = new Date(m.y, m.m + 1, 0).getDate(), today = dateKey(new Date());
  const go = (n: number) => { haptic.value(); const x = new Date(m.y, m.m + n, 1); setM({ y: x.getFullYear(), m: x.getMonth() }); };
  const sw = useRef(PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5, onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 40) goRef.current(g.dx < 0 ? 1 : -1); } })).current;
  const goRef = useRef(go); goRef.current = go;
  return (
    <Sheet visible={visible} onClose={onClose} title={`${MONTHS[m.m][0].toUpperCase()}${MONTHS[m.m].slice(1)} ${m.y}`}>
      <View {...sw.panHandlers}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}><IconBtn name="back" label="Mois précédent" size={18} onPress={() => go(-1)} style={st.round} /><Pressable accessibilityRole="button" onPress={() => { onPick(today); onClose(); }} style={{ padding: 10 }}><T v="label" style={{ color: t.a }}>Aujourd’hui</T></Pressable><IconBtn name="chevron" label="Mois suivant" size={18} onPress={() => go(1)} style={st.round} /></Row>
        <Row>{DAY_SHORT.map((x, i) => <Text key={i} style={st.dow}>{x}</Text>)}</Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {Array.from({ length: pad }, (_, i) => <View key={`p${i}`} style={st.cell} />)}
          {Array.from({ length: days }, (_, i) => { const k = dateKey(new Date(m.y, m.m, i + 1)), on = k === value, off = !!max && k > max, mk = marks?.(k) ?? {};
            return <Pressable key={k} disabled={off} accessibilityRole="button" accessibilityLabel={`${i + 1} ${MONTHS[m.m]}`} onPress={() => { haptic.value(); onPick(k); onClose(); }} style={st.cell}><View style={[st.day, on && { backgroundColor: t.soft, borderColor: t.rim }, k === today && !on && { borderColor: C.border }]}><Text style={{ fontFamily: F.semi, fontSize: 15, color: off ? C.text3 : C.text, opacity: off ? 0.45 : 1 }}>{i + 1}</Text></View><Row style={{ gap: 3, height: 5 }}>{mk.sport && <View style={[st.mk, { backgroundColor: '#899BFF' }]} />}{mk.sleep && <View style={[st.mk, { backgroundColor: '#C9AEFF' }]} />}{mk.water && <View style={[st.mk, { backgroundColor: '#F1A2D3' }]} />}</Row></Pressable>; })}
        </View>
        {marks && <Row style={{ gap: 16, justifyContent: 'center', marginTop: 8 }}>{[['#899BFF', 'Sport'], ['#C9AEFF', 'Sommeil'], ['#F1A2D3', 'Eau']].map(([c, l]) => <Row key={l} style={{ gap: 6 }}><View style={[st.mk, { backgroundColor: c }]} /><T v="small">{l}</T></Row>)}</Row>}
      </View>
    </Sheet>
  );
}

/* ───────── Coucher et réveil sur un cadran de 24 h ───────── */
export function SleepDial({ bed, wake, onChange, size = 268 }: { bed: string; wake: string; onChange: (b: string, w: string) => void; size?: number }) {
  const t = useTone(), r = size / 2 - 26, c = size / 2;
  const L = useRef({ bed, wake, who: 'bed' as 'bed' | 'wake' | 'both', a0: 0, b0: 0, w0: 0, last: 0 }); L.current.bed = bed; L.current.wake = wake;
  const cb = useRef(onChange); cb.current = onChange;
  const ang = (m: number) => (m / 1440) * 2 * Math.PI - Math.PI / 2, pos = (m: number) => ({ x: c + Math.cos(ang(m)) * r, y: c + Math.sin(ang(m)) * r });
  const minAt = (x: number, y: number) => ((((Math.atan2(y - c, x - c) + Math.PI / 2) / (2 * Math.PI)) * 1440) + 1440) % 1440;
  const st0 = useRef({ x: 0, y: 0 });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { const { locationX: x, locationY: y } = e.nativeEvent; st0.current = { x, y }; const B = pos(toMin(L.current.bed)), W = pos(toMin(L.current.wake)); const db = Math.hypot(x - B.x, y - B.y), dw = Math.hypot(x - W.x, y - W.y); L.current.who = Math.min(db, dw) > 46 ? 'both' : db < dw ? 'bed' : 'wake'; L.current.a0 = minAt(x, y); L.current.b0 = toMin(L.current.bed); L.current.w0 = toMin(L.current.wake); haptic.value(); },
    onPanResponderMove: (_, g) => {
      const m = minAt(st0.current.x + g.dx, st0.current.y + g.dy), s = L.current, q = (v: number) => fromMin(Math.round(v / 5) * 5);
      const nb = s.who === 'wake' ? s.bed : q(s.who === 'both' ? s.b0 + m - s.a0 : m), nw = s.who === 'bed' ? s.wake : q(s.who === 'both' ? s.w0 + m - s.a0 : m);
      const d = (toMin(nw) - toMin(nb) + 1440) % 1440; if (d < 30 || d > 960) return;
      if (nb !== s.bed || nw !== s.wake) { s.bed = nb; s.wake = nw; haptic.tick(); cb.current(nb, nw); }
    },
  })).current;
  const B = pos(toMin(bed)), W = pos(toMin(wake)), d = (toMin(wake) - toMin(bed) + 1440) % 1440;
  const inside = (m: number) => (m - toMin(bed) + 1440) % 1440 <= d;
  return (
    <View {...pan.panHandlers} style={{ width: size, height: size, alignSelf: 'center' }} accessible accessibilityLabel={`Coucher ${bed}, réveil ${wake}, ${fmtDuration(d)}`}>
      <Svg width={size} height={size} pointerEvents="none">
        {Array.from({ length: 96 }, (_, i) => { const m = i * 15, p = pos(m), on = inside(m); return <Circle key={i} cx={p.x} cy={p.y} r={on ? 2.7 : 1.5} fill={on ? t.a : 'rgba(214,205,245,0.32)'} />; })}
        <Path d={`M ${B.x} ${B.y} A ${r} ${r} 0 ${d > 720 ? 1 : 0} 1 ${W.x} ${W.y}`} stroke={t.glow} strokeWidth={16} strokeOpacity={0.4} fill="none" strokeLinecap="round" />
        {[B, W].map((p, i) => <G key={i}><Circle cx={p.x} cy={p.y} r={21} fill={t.soft} /><Circle cx={p.x} cy={p.y} r={15} fill="#F3ECFF" /></G>)}
      </Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={st.dialBig}>{fmtDuration(d)}</Text><T v="small">au lit</T>
        <Row style={{ gap: 18, marginTop: 12 }}><View style={{ alignItems: 'center' }}><T v="small" style={{ color: C.text3 }}>Coucher</T><Text style={st.mono}>{bed}</Text></View><View style={{ alignItems: 'center' }}><T v="small" style={{ color: C.text3 }}>Réveil</T><Text style={st.mono}>{wake}</Text></View></Row>
      </View>
      <Text pointerEvents="none" style={[st.hour, { left: c - 14, top: 40 }]}>0 h</Text><Text pointerEvents="none" style={[st.hour, { left: c - 14, bottom: 40 }]}>12 h</Text>
    </View>
  );
}

/* ───────── Graphique : courbe fine, points lumineux, curseur au doigt ───────── */
export interface CPoint { label: string; value: number | null; detail?: string }
export function SignalChart({ points, format, height = 170, goal, unitLabel }: { points: CPoint[]; format: (v: number) => string; height?: number; goal?: number; unitLabel?: string }) {
  const t = useTone(); const [w, setW] = useState(0); const [sel, setSel] = useState<number | null>(null);
  const P = 14, H = height - 26, n = points.length;
  const vals = points.map((p) => p.value).filter((v): v is number => v !== null);
  const hi0 = Math.max(...vals, goal ?? 0, 1), lo0 = vals.length ? Math.min(...vals) : 0, lo = lo0 > hi0 * 0.5 && !vals.includes(0) ? Math.max(0, lo0 - (hi0 - lo0) * 0.35 - hi0 * 0.02) : 0, hi = hi0 + (hi0 - lo) * 0.12;
  const X = (i: number) => P + (n > 1 ? (i / (n - 1)) * (w - P * 2) : (w - P * 2) / 2);
  const Y = (v: number) => H - 6 - ((v - lo) / Math.max(1e-6, hi - lo)) * (H - 22);
  // passage d’une période à l’autre : la courbe se transforme (rééchantillonnée sur 48 points)
  const M = 48;
  const shape = useMemo(() => { const known = points.map((p, i) => ({ i, v: p.value })).filter((p): p is { i: number; v: number } => p.v !== null); return Array.from({ length: M }, (_, k) => { const x = (k / (M - 1)) * Math.max(1, n - 1); if (!known.length) return 0; let a = known[0], b = known[known.length - 1]; for (const q of known) { if (q.i <= x) a = q; if (q.i >= x) { b = q; break; } } const f = b.i === a.i ? 0 : Math.max(0, Math.min(1, (x - a.i) / (b.i - a.i))); return ((a.v + (b.v - a.v) * f) - lo) / Math.max(1e-6, hi - lo); }); }, [points, lo, hi, n]);
  const from = useRef(shape.map(() => 0)), live = useRef(shape), [k, setK] = useState(1);
  useEffect(() => { from.current = live.current === shape ? shape.map(() => 0) : live.current; setSel(null); let raf = 0; const t0 = Date.now(), D = engine.reduce ? 1 : 420; const go = () => { const u = Math.min(1, (Date.now() - t0) / D); setK(1 - Math.pow(1 - u, 3)); if (u < 1) raf = requestAnimationFrame(go); }; go(); return () => cancelAnimationFrame(raf); }, [shape]);
  const cur = shape.map((v, i) => from.current[i] + (v - from.current[i]) * k); live.current = k >= 1 ? shape.slice() : cur;
  const yy = (v: number) => H - 6 - v * (H - 22), xx = (i: number) => P + (i / (M - 1)) * (w - P * 2);
  let line = ''; if (w && vals.length > 1) { const sp = cur.map((v, i) => [xx(i), yy(v)]); line = `M${sp[0][0].toFixed(1)} ${sp[0][1].toFixed(1)}`; for (let i = 1; i < M; i++) line += `L${sp[i][0].toFixed(1)} ${sp[i][1].toFixed(1)}`; }
  const L = useRef({ w: 0, n: 0, sel: null as number | null, x0: 0 }); L.current.w = w; L.current.n = n;
  const pick = (x: number) => { const i = Math.max(0, Math.min(L.current.n - 1, Math.round(((x - P) / Math.max(1, L.current.w - P * 2)) * (L.current.n - 1)))); if (i !== L.current.sel) { L.current.sel = i; haptic.tick(); setSel(i); } };
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > 14, onPanResponderGrant: (e) => { L.current.x0 = e.nativeEvent.locationX; L.current.sel = null; pick(L.current.x0); }, onPanResponderMove: (_, g) => pick(L.current.x0 + g.dx) })).current;
  const s = sel !== null ? points[sel] : null, every = Math.max(1, Math.ceil(n / 7));
  return (
    <View {...pan.panHandlers} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }} accessible accessibilityLabel={vals.length ? `Graphique, ${vals.length} valeurs, de ${format(Math.min(...vals))} à ${format(Math.max(...vals))}` : 'Graphique sans donnée'}>
      {w > 0 && <Svg width={w} height={height} pointerEvents="none">
        <Defs><SG id="ar" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.b} stopOpacity={0.34} /><Stop offset="1" stopColor={t.b} stopOpacity={0} /></SG><SG id="li" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={t.b} /><Stop offset="1" stopColor="#FFFFFF" /></SG></Defs>
        {[0.25, 0.5, 0.75].map((g) => <Line key={g} x1={P} x2={w - P} y1={H * g} y2={H * g} stroke={C.sep} strokeWidth={0.6} />)}
        {goal ? <Line x1={P} x2={w - P} y1={Y(goal)} y2={Y(goal)} stroke={t.a} strokeOpacity={0.55} strokeWidth={1} strokeDasharray="3 5" /> : null}
        {line ? <><Path d={`${line}L${xx(M - 1)} ${H}L${xx(0)} ${H}Z`} fill="url(#ar)" /><Path d={line} stroke={t.b} strokeOpacity={0.3} strokeWidth={6} fill="none" strokeLinejoin="round" /><Path d={line} stroke="url(#li)" strokeWidth={1.8} fill="none" strokeLinejoin="round" /></> : null}
        {k > 0.85 && points.map((p, i) => (p.value !== null && (n <= 31 || i === sel) ? <Circle key={i} cx={X(i)} cy={Y(p.value)} r={i === sel ? 5 : 2.3} fill="#fff" fillOpacity={i === sel ? 1 : 0.9} /> : null))}
        {sel !== null && <Line x1={X(sel)} x2={X(sel)} y1={8} y2={H} stroke="#fff" strokeOpacity={0.35} strokeWidth={1} />}
      </Svg>}
      {!vals.length && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingBottom: 26 }]}><T v="small" style={{ color: C.text3 }}>Aucune donnée sur cette période</T></View>}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 18 }}>{w > 0 && points.map((p, i) => ((n - 1 - i) % every === 0 ? <Text key={i} style={[st.xl, { left: Math.max(0, Math.min(w - 36, X(i) - 18)) }]}>{p.label}</Text> : null))}</View>
      {s && <View pointerEvents="none" style={[st.bubble, { left: Math.max(0, Math.min(w - 128, X(sel!) - 64)), borderColor: t.line }]}><Text style={st.bv}>{s.value === null ? 'Pas de donnée' : format(s.value)}</Text><Text style={st.bl} numberOfLines={1}>{s.detail ?? s.label}</Text></View>}
      {unitLabel ? <Text style={st.unit}>{unitLabel}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  track: { position: 'absolute', left: 0, right: 0, height: 9, borderRadius: 5, backgroundColor: C.track },
  fill: { position: 'absolute', left: 0, height: 9, borderRadius: 5, overflow: 'hidden' },
  knob: { position: 'absolute', left: 0, width: 28, height: 28, borderRadius: 14, overflow: 'hidden' },
  near: { position: 'absolute', alignSelf: 'center', fontFamily: F.displayLight, fontSize: 32, color: 'rgba(235,235,255,0.50)', textShadowColor: 'rgba(228,226,250,0.55)', textShadowOffset: { width: 0, height: 0 }, textAlign: 'center', width: 180 },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  dow: { flex: 1, textAlign: 'center', fontFamily: F.semi, fontSize: 12, color: C.text3, marginBottom: 4 },
  cell: { width: '14.28%', height: 50, alignItems: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  mk: { width: 5, height: 5, borderRadius: 3 },
  dialBig: { fontFamily: F.display, fontSize: 32, color: C.text, letterSpacing: -0.5 },
  mono: { fontFamily: F.mono, fontSize: 18, color: C.text },
  hour: { position: 'absolute', width: 28, textAlign: 'center', fontFamily: F.medium, fontSize: 11, color: C.text3 },
  xl: { position: 'absolute', width: 36, textAlign: 'center', fontFamily: F.medium, fontSize: 10.5, color: C.text3 },
  bubble: { position: 'absolute', top: -6, width: 128, paddingVertical: 7, borderRadius: 16, alignItems: 'center', backgroundColor: 'rgba(24,21,34,0.96)', borderWidth: 1 },
  bv: { fontFamily: F.semi, fontSize: 15, color: C.text }, bl: { fontFamily: F.medium, fontSize: 11, color: C.text2, paddingHorizontal: 8 },
  unit: { position: 'absolute', right: 2, top: -20, fontFamily: F.medium, fontSize: 11, color: C.text3 },
});
