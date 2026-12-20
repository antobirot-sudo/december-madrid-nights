import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, IS_DARK } from '../theme';
import { AppData } from '../lib/logic';
import { DayStat, fmtLiters, periodSeries, periodStats, waterGoal } from '../lib/nival';
import { DAY_NAME, MONTHS_SHORT, dateKey, fmtDuration } from '../lib/time';
import { Icon } from './Icon';
import { Row, T, tap } from './ui';

/* ─────────────────────────────────────────────────────────────
   Widget « Statistiques » : une carte compacte qui s’agrandit sur place
   (ressort organique), avec 7 j / 30 j, graphique tactile, jour choisi et détails.
   ───────────────────────────────────────────────────────────── */

type Metric = 'sport' | 'sleep' | 'water';
type Period = 7 | 30;

const HC = 96; // hauteur repliée
const OPEN_SPRING = { damping: 15, stiffness: 125, mass: 0.95 } as const;
const CLOSE_SPRING = { damping: 22, stiffness: 190, mass: 0.9 } as const;

const METRICS: { id: Metric; label: string; icon: string }[] = [
  { id: 'sport', label: 'Sport', icon: 'dumbbell' },
  { id: 'sleep', label: 'Sommeil', icon: 'moon' },
  { id: 'water', label: 'Eau', icon: 'drop' },
];

const shortDay = (d: Date) => DAY_NAME[(d.getDay() + 6) % 7].slice(0, 3) + '.';
const dayLabel = (d: Date) => `${DAY_NAME[(d.getDay() + 6) % 7]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;

/* Apparition échelonnée des sections : une fenêtre [a,b] de la progression d’ouverture. */
function stage(p: Animated.Value, a: number, b: number, dy = 12) {
  return {
    opacity: p.interpolate({ inputRange: [a, b], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: p.interpolate({ inputRange: [a, b], outputRange: [dy, 0], extrapolate: 'clamp' }) }],
  };
}

/* ───────── sélecteur animé 7 j / 30 j ───────── */
function Segmented({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(value === 7 ? 0 : 1)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: value === 7 ? 0 : 1, damping: 15, stiffness: 220, mass: 0.7, useNativeDriver: true }).start();
  }, [value, x]);
  const half = w / 2;
  return (
    <View style={styles.seg} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Animated.View style={[styles.segThumb, { width: half - 4, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [2, half + 2] }) }] }]}>
          <LinearGradient colors={IS_DARK ? ['#C9DDEE', '#8FB0CF'] : ['#A47B5E', '#74523D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
      {([7, 30] as Period[]).map((p) => (
        <Pressable key={p} style={styles.segItem} onPress={() => { if (p !== value) { tap(); onChange(p); } }} accessibilityRole="button" accessibilityState={{ selected: value === p }}>
          <Text style={[styles.segTxt, { color: value === p ? C.onAccent : C.text2 }]}>{p} jours</Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ───────── une barre du graphique ───────── */
function BarCol({ ratio, selected, delay, w, h, none }: { ratio: number; selected: boolean; delay: number; w: number; h: number; none: boolean }) {
  const g = useRef(new Animated.Value(0)).current;
  const s = useRef(new Animated.Value(selected ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(g, { toValue: ratio, delay, damping: 13, stiffness: 150, mass: 0.8, useNativeDriver: false }).start();
  }, [ratio, delay, g]);
  useEffect(() => {
    Animated.timing(s, { toValue: selected ? 1 : 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [selected, s]);
  const rad = Math.min(8, w / 2);
  return (
    <View style={{ width: w, height: h, justifyContent: 'flex-end' }}>
      <Animated.View style={[styles.track, { borderRadius: rad, backgroundColor: s.interpolate({ inputRange: [0, 1], outputRange: [C.track, C.accentSoft] }) }]} />
      {!none && (
        <Animated.View
          style={{
            height: g.interpolate({ inputRange: [0, 1], outputRange: [rad > 3 ? 6 : 3, h], extrapolate: 'clamp' }),
            borderRadius: rad,
            backgroundColor: s.interpolate({ inputRange: [0, 1], outputRange: [C.accent2, C.accent] }),
            opacity: s.interpolate({ inputRange: [0, 1], outputRange: [0.62, 1] }),
          }}
        />
      )}
    </View>
  );
}

/* ───────── graphique tactile ───────── */
function Chart({ series, metric, sel, onSel, goalMin, goalMl }: { series: DayStat[]; metric: Metric; sel: number; onSel: (i: number) => void; goalMin: number; goalMl: number }) {
  const n = series.length;
  const [w, setW] = useState(0);
  const H = 112;
  const gap = n <= 7 ? 9 : 3;
  const bw = w ? (w - gap * (n - 1)) / n : 0;
  const vals = series.map((d) => (metric === 'sport' ? d.minutes : metric === 'sleep' ? d.sleepMin : d.waterMl));
  const goal = metric === 'sleep' ? goalMin : metric === 'water' ? goalMl : 0;
  const max = Math.max(goal, ...vals.map((v) => v ?? 0), metric === 'sport' ? 30 : 1) * 1.08;
  const bx = useRef(new Animated.Value(0)).current;
  const bubbleOp = useRef(new Animated.Value(0)).current;
  const live = useRef({ w: 0, n, onSel, sel });
  live.current = { w, n, onSel, sel };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx) + 8,
      onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
      onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
    }),
  ).current;
  function pick(x: number) {
    const { w: cw, n: cn, onSel: cb, sel: cs } = live.current;
    if (!cw) return;
    const i = Math.max(0, Math.min(cn - 1, Math.floor((x / cw) * cn)));
    if (i !== cs) { tap(); cb(i); }
  }
  useEffect(() => {
    if (!bw) return;
    Animated.spring(bx, { toValue: sel * (bw + gap) + bw / 2, damping: 16, stiffness: 240, mass: 0.6, useNativeDriver: false }).start();
    Animated.timing(bubbleOp, { toValue: 1, duration: 220, delay: 380, useNativeDriver: false }).start();
  }, [sel, bw, gap, bx, bubbleOp]);
  const v = vals[sel];
  const txt = metric === 'sport' ? (v ? fmtDuration(v) : '0 min') : metric === 'sleep' ? (v ? fmtDuration(v) : '—') : fmtLiters(v ?? 0);
  const labelEvery = n <= 7 ? 1 : 7;
  const goalY = goal ? (1 - goal / max) * H : 0;
  return (
    <View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers} style={{ height: H + 34 }}>
        {w > 0 && (
          <>
            <Animated.View pointerEvents="none" style={[styles.bubble, { opacity: bubbleOp, left: Animated.subtract(bx, 36) }]}>
              <Text style={styles.bubbleTxt}>{txt}</Text>
              <View style={styles.bubbleTail} />
            </Animated.View>
            <View pointerEvents="none" style={{ position: 'absolute', top: 30, left: 0, right: 0, height: H, flexDirection: 'row', alignItems: 'flex-end', gap }}>
              {series.map((d, i) => {
                const val = vals[i];
                return <BarCol key={`${metric}-${n}-${d.key}`} ratio={val ? Math.min(1, val / max) : 0} none={!val} selected={i === sel} delay={i * (n <= 7 ? 32 : 11)} w={bw} h={H} />;
              })}
            </View>
            {goal > 0 && <View pointerEvents="none" style={[styles.goal, { top: 30 + goalY }]} />}
            <View pointerEvents="none" style={{ position: 'absolute', top: 30 + H + 6, left: 0, right: 0, height: 18 }}>
              {series.map((d, i) => {
                const fromEnd = n - 1 - i;
                const show = n <= 7 ? true : fromEnd % labelEvery === 0 || (i === sel && fromEnd % labelEvery >= 3 && fromEnd % labelEvery <= 4);
                if (!show) return null;
                const on = i === sel;
                return (
                  <Text key={d.key} numberOfLines={1} style={[styles.xl, { left: i * (bw + gap) + bw / 2 - 20, color: on ? C.accent : C.text3, fontFamily: on ? F.semi : F.body }]}>
                    {n <= 7 ? shortDay(d.date).slice(0, 1).toUpperCase() : `${d.date.getDate()}/${d.date.getMonth() + 1}`}
                  </Text>
                );
              })}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

/* ───────── petites tuiles ───────── */
const Tile = ({ icon, label, value, sub }: { icon: string; label: string; value: string; sub?: string }) => (
  <View style={styles.tile}>
    <Row style={{ gap: 6 }}>
      <Icon name={icon} size={14} color={C.accent} stroke={1.8} />
      <T v="small" style={{ flex: 1 }} numberOfLines={1}>{label}</T>
    </Row>
    <Text style={styles.tileVal} numberOfLines={1}>{value}</Text>
    {sub ? <T v="small" style={{ color: C.text3 }} numberOfLines={1}>{sub}</T> : null}
  </View>
);

/* ───────── widget ───────── */
export function StatsWidget({ data, now, open, onToggle }: { data: AppData; now: Date; open: boolean; onToggle: () => void }) {
  const [period, setPeriod] = useState<Period>(7);
  const [metric, setMetric] = useState<Metric>('sport');
  const dayK = dateKey(now);
  const series = useMemo(() => periodSeries(data, now, period), [data, dayK, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const gMl = waterGoal(data);
  const gMin = (data.settings.sleepTargetH || 8) * 60;
  const st = useMemo(() => periodStats(series, gMl), [series, gMl]);
  const [sel, setSel] = useState(series.length - 1);
  useEffect(() => { setSel(series.length - 1); }, [period]); // eslint-disable-line react-hooks/exhaustive-deps
  const day = series[Math.min(sel, series.length - 1)];

  // Progression d’ouverture + hauteur dépliée mesurée (elle change avec le contenu).
  const p = useRef(new Animated.Value(0)).current;
  const hx = useRef(new Animated.Value(HC)).current;
  const press = useRef(new Animated.Value(0)).current;
  const [xh, setXh] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    Animated.spring(p, { toValue: open ? 1 : 0, ...(open ? OPEN_SPRING : CLOSE_SPRING), useNativeDriver: false }).start();
  }, [open, p]);
  useEffect(() => {
    if (!xh) return;
    if (first.current) { hx.setValue(xh); first.current = false; return; }
    Animated.spring(hx, { toValue: xh, damping: 20, stiffness: 210, mass: 0.8, useNativeDriver: false }).start();
  }, [xh, hx]);

  // Fondu doux des zones qui changent (période, métrique, jour).
  const swap = useRef(new Animated.Value(1)).current;
  const swapDay = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    swap.setValue(0);
    Animated.spring(swap, { toValue: 1, damping: 18, stiffness: 170, mass: 0.8, useNativeDriver: true }).start();
  }, [metric, period, swap]);
  useEffect(() => {
    swapDay.setValue(0);
    Animated.spring(swapDay, { toValue: 1, damping: 16, stiffness: 260, mass: 0.7, useNativeDriver: true }).start();
  }, [sel, period, metric, swapDay]);

  const height = Animated.add(HC, Animated.multiply(p, Animated.subtract(hx, HC)));
  const radius = p.interpolate({ inputRange: [0, 1], outputRange: [28, 36], extrapolate: 'clamp' });
  const collapsedStyle = {
    opacity: p.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }),
    transform: [{ translateY: p.interpolate({ inputRange: [0, 0.3], outputRange: [0, -10], extrapolate: 'clamp' }) }],
  };
  const expandedFade = p.interpolate({ inputRange: [0.12, 0.4], outputRange: [0, 1], extrapolate: 'clamp' });

  // Contenu de la période pour le métrique choisi
  const tiles =
    metric === 'sport'
      ? [
          { icon: 'dumbbell', label: 'Séances', value: String(st.sessions), sub: `sur ${period} jours` },
          { icon: 'timer', label: 'Temps total', value: st.minutes ? fmtDuration(st.minutes) : '—', sub: st.avgPerSession ? `${st.avgPerSession} min / séance` : undefined },
          { icon: 'check', label: 'Jours actifs', value: `${st.activeDays} / ${period}` },
          { icon: 'trophy', label: 'Régularité', value: `${Math.round((st.activeDays / period) * 100)} %`, sub: 'jours avec sport' },
        ]
      : metric === 'sleep'
        ? [
            { icon: 'moon', label: 'Moyenne', value: st.sleepAvg ? fmtDuration(st.sleepAvg) : '—', sub: st.sleepNights ? `${st.sleepNights} nuit${st.sleepNights > 1 ? 's' : ''} notée${st.sleepNights > 1 ? 's' : ''}` : 'Rien noté' },
            { icon: 'sparkle', label: 'Meilleure nuit', value: st.sleepBest ? fmtDuration(st.sleepBest) : '—' },
            { icon: 'target', label: 'Objectif', value: fmtDuration(gMin), sub: st.sleepAvg ? `moyenne à ${Math.round((st.sleepAvg / gMin) * 100)} %` : undefined },
            { icon: 'heart', label: 'Qualité', value: st.sleepQuality ? `${String(st.sleepQuality).replace('.', ',')} / 5` : '—' },
          ]
        : [
            { icon: 'drop', label: 'Moyenne / jour', value: st.waterAvg ? fmtLiters(st.waterAvg) : '—', sub: st.loggedWaterDays ? `${st.loggedWaterDays} jour${st.loggedWaterDays > 1 ? 's' : ''} noté${st.loggedWaterDays > 1 ? 's' : ''}` : 'Rien noté' },
            { icon: 'target', label: 'Objectif atteint', value: `${st.waterDays} / ${period}`, sub: `objectif ${fmtLiters(gMl)}` },
            { icon: 'sparkle', label: 'Meilleur jour', value: st.waterBest ? fmtLiters(st.waterBest) : '—' },
            { icon: 'progress', label: 'Total', value: st.waterTotal ? fmtLiters(st.waterTotal) : '—' },
          ];

  const isToday = day.key === dayK;
  const mini = periodSeries(data, now, 7);
  const miniMax = Math.max(30, ...mini.map((d) => d.minutes));
  const wk = periodStats(mini, gMl);

  return (
    <Animated.View style={{ transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.982] }) }] }}>
      <Animated.View style={[styles.card, { height, borderRadius: radius }]}>
        <View style={styles.sheen} pointerEvents="none" />

        {/* ── état replié ── */}
        <Animated.View style={[styles.collapsed, collapsedStyle]} pointerEvents={open ? 'none' : 'auto'}>
          <Pressable
            style={styles.collapsedIn}
            onPress={() => { tap(); onToggle(); }}
            onPressIn={() => Animated.spring(press, { toValue: 1, damping: 14, stiffness: 320, mass: 0.5, useNativeDriver: true }).start()}
            onPressOut={() => Animated.spring(press, { toValue: 0, damping: 9, stiffness: 240, mass: 0.6, useNativeDriver: true }).start()}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir les statistiques"
          >
            <View style={styles.badge}><Icon name="progress" size={20} color={C.accent} stroke={1.8} /></View>
            <View style={{ flex: 1 }}>
              <T v="h3">Statistiques</T>
              <T v="small" numberOfLines={1}>{wk.sessions} séance{wk.sessions > 1 ? 's' : ''} · {wk.minutes ? fmtDuration(wk.minutes) : '0 min'} sur 7 jours</T>
            </View>
            <View style={styles.mini}>
              {mini.map((d, i) => (
                <View key={d.key} style={[styles.miniBar, { height: Math.max(4, (d.minutes / miniMax) * 34), opacity: i === 6 ? 1 : 0.55, backgroundColor: C.accent }]} />
              ))}
            </View>
            <View style={styles.chev}><Icon name="chevron" size={15} color={C.text2} stroke={2} /></View>
          </Pressable>
        </Animated.View>

        {/* ── état déplié ── */}
        <Animated.View
          style={[styles.expanded, { opacity: expandedFade }]}
          pointerEvents={open ? 'auto' : 'none'}
          onLayout={(e) => setXh(Math.ceil(e.nativeEvent.layout.height))}
        >
          <Animated.View style={stage(p, 0.15, 0.5)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T v="eyebrow">Statistiques</T>
                <T v="h2">{period === 7 ? '7 derniers jours' : '30 derniers jours'}</T>
              </View>
              <Pressable onPress={() => { tap(); onToggle(); }} style={styles.closeBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Fermer les statistiques">
                <Icon name="close" size={16} color={C.text} stroke={2} />
              </Pressable>
            </Row>
          </Animated.View>

          <Animated.View style={[{ marginTop: 14 }, stage(p, 0.25, 0.6)]}>
            <Segmented value={period} onChange={setPeriod} />
          </Animated.View>

          <Animated.View style={[{ marginTop: 12 }, stage(p, 0.32, 0.68)]}>
            <Row style={{ gap: 8 }}>
              {METRICS.map((m) => {
                const on = m.id === metric;
                return (
                  <Pressable key={m.id} onPress={() => { if (!on) { tap(); setMetric(m.id); } }} style={[styles.chip, on && { backgroundColor: C.accentSoft, borderColor: C.accent }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                    <Icon name={m.icon} size={14} color={on ? C.accent : C.text3} stroke={1.8} />
                    <Text style={[styles.chipTxt, { color: on ? C.text : C.text2 }]}>{m.label}</Text>
                  </Pressable>
                );
              })}
            </Row>
          </Animated.View>

          <Animated.View style={[{ marginTop: 8 }, stage(p, 0.4, 0.8)]}>
            <Chart series={series} metric={metric} sel={sel} onSel={setSel} goalMin={gMin} goalMl={gMl} />
          </Animated.View>

          {/* jour sélectionné */}
          {/* un driver par nœud : p (JS) sur l'enveloppe, swapDay (natif) sur le contenu */}
          <Animated.View style={[styles.dayCard, stage(p, 0.5, 0.9)]}>
            <Animated.View style={{ opacity: swapDay.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <T v="label">{dayLabel(day.date)}</T>
              {isToday && <View style={styles.today}><Text style={styles.todayTxt}>Aujourd’hui</Text></View>}
            </Row>
            <Row style={{ gap: 8 }}>
              <View style={styles.dayCell}><Icon name="dumbbell" size={14} color={C.accent} stroke={1.8} /><Text style={styles.dayVal}>{day.minutes ? fmtDuration(day.minutes) : '—'}</Text></View>
              <View style={styles.dayCell}><Icon name="moon" size={14} color={C.accent} stroke={1.8} /><Text style={styles.dayVal}>{day.sleepMin ? fmtDuration(day.sleepMin) : '—'}</Text></View>
              <View style={styles.dayCell}><Icon name="drop" size={14} color={C.accent} stroke={1.8} /><Text style={styles.dayVal}>{day.waterMl ? fmtLiters(day.waterMl) : '—'}</Text></View>
            </Row>
            {day.sessions.length > 0 ? (
              <View style={{ marginTop: 8, gap: 4 }}>
                {day.sessions.map((w) => (
                  <Row key={w.id} style={{ gap: 8 }}>
                    <View style={styles.dot} />
                    <T v="small" style={{ flex: 1, color: C.text }} numberOfLines={1}>{w.title}</T>
                    <T v="small">{w.durationSec ? fmtDuration(Math.round(w.durationSec / 60)) : ''}</T>
                  </Row>
                ))}
              </View>
            ) : (
              <T v="small" style={{ marginTop: 8, color: C.text3 }}>{day.sleepMin || day.waterMl ? 'Pas de séance ce jour-là.' : 'Rien d’enregistré ce jour-là.'}</T>
            )}
                      </Animated.View>
          </Animated.View>

          {/* statistiques de la période */}
          <Animated.View style={[{ marginTop: 12 }, stage(p, 0.6, 1)]}>
            <T v="eyebrow" style={{ marginBottom: 8 }}>Sur la période</T>
            <Animated.View style={{ opacity: swap, transform: [{ translateY: swap.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
              <View style={styles.grid}>
                {tiles.map((t) => <Tile key={t.label} {...t} />)}
              </View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', backgroundColor: C.cardStrong, borderWidth: IS_DARK ? StyleSheet.hairlineWidth : 1, borderColor: C.border },
  sheen: { position: 'absolute', top: 0, left: 24, right: 24, height: StyleSheet.hairlineWidth, backgroundColor: IS_DARK ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,1)' },
  collapsed: { position: 'absolute', top: 0, left: 0, right: 0, height: HC },
  collapsedIn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accentSoft },
  mini: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 36 },
  miniBar: { width: 5, borderRadius: 3 },
  chev: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  expanded: { position: 'absolute', top: 0, left: 0, right: 0, padding: 18, paddingBottom: 20 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  seg: { flexDirection: 'row', height: 40, borderRadius: 20, backgroundColor: C.fill, padding: 0 },
  segThumb: { position: 'absolute', top: 2, bottom: 2, borderRadius: 18, overflow: 'hidden' },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  segTxt: { fontFamily: F.semi, fontSize: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: 'transparent', backgroundColor: C.fill },
  chipTxt: { fontFamily: F.medium, fontSize: 13 },
  track: { ...(StyleSheet.absoluteFill as object) },
  bubble: { position: 'absolute', top: 0, width: 72, alignItems: 'center' },
  bubbleTxt: { fontFamily: F.semi, fontSize: 12.5, color: C.onAccent, backgroundColor: C.accent, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  bubbleTail: { width: 8, height: 8, backgroundColor: C.accent, transform: [{ rotate: '45deg' }], marginTop: -4 },
  goal: { position: 'absolute', left: 0, right: 0, height: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.text3, opacity: 0.55 },
  xl: { position: 'absolute', width: 40, textAlign: 'center', fontSize: 11 },
  dayCard: { marginTop: 4, padding: 14, borderRadius: 22, backgroundColor: C.fill },
  today: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: C.accentSoft },
  todayTxt: { fontFamily: F.semi, fontSize: 11, color: C.accent },
  dayCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 14, backgroundColor: C.card },
  dayVal: { fontFamily: F.display, fontSize: 16, color: C.text },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48.6%', padding: 12, borderRadius: 18, backgroundColor: C.fill, gap: 2 },
  tileVal: { fontFamily: F.display, fontSize: 24, color: C.text, letterSpacing: -0.3, marginTop: 2 },
});
