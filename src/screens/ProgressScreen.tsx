import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, F, S, TONES } from '../theme';
import { Head, LineRow, TabPage, useData } from '../components/layout';
import { Btn, Chip, Glass, IconBtn, Row, Segmented, Sheet, T } from '../components/ui';
import { SignalChart } from '../components/controls';
import { DatePick, Label } from '../components/forms';
import { GoalSheet, MeasureSheet } from '../components/sheets';
import { RepereHero, RepereRow, RepereSheet, fmtShort } from '../components/repere';
import { HBar } from '../components/charts';
import { useStore } from '../store';
import { useNav } from '../nav';
import { haptic } from '../lib/haptics';
import { Goal } from '../types';
import { Delta, Metric, benchmark, compare, lastDays, loadVsFatigue, previous, series, sleepVsEnergy, span } from '../lib/analysis';
import { daysUntil, monthKey, waterGoal } from '../lib/nival';
import { dateKey, fmtDuration } from '../lib/time';
import { liters } from './HomeScreen';

const PERIODS: [string, number][] = [['7 jours', 7], ['14 jours', 14], ['30 jours', 30], ['90 jours', 90], ['6 mois', 182], ['1 an', 365]];
const n1 = (v: number) => String(v).replace('.', ',');

export default function ProgressScreen() {
  const data = useData(), nav = useNav(), now = new Date(), t = TONES.evo;
  const [days, setDays] = useState(30), [custom, setCustom] = useState<{ from: string; to: string } | null>(null), [pick, setPick] = useState(false), [cf, setCf] = useState(dateKey(now)), [ct, setCt] = useState(dateKey(now));
  const [metric, setMetric] = useState<Metric>('sport'), [rep, setRep] = useState(false), [goal, setGoal] = useState<Goal | 'new' | null>(null), [meas, setMeas] = useState(false);
  const rmM = useStore((s) => s.removeMeasure);
  const today = dateKey(now), p = useMemo(() => (custom ? span(custom.from, custom.to) : lastDays(new Date(), days)), [custom, days, today]);
  const cmp = useMemo(() => compare(data, p, previous(p)), [data, p]), sr = useMemo(() => series(data, metric, p), [data, metric, p]);
  const marks = useMemo(() => data.recordDefs.map((d) => benchmark(data, d, p)).filter((b) => b.last).sort((a, b) => Number(b.trend === 'up') - Number(a.trend === 'up') || b.n - a.n || b.last!.date.localeCompare(a.last!.date)), [data, p]);
  const A = cmp.a, f = metric === 'sport' || metric === 'sleep' ? fmtDuration : metric === 'water' ? liters : (v: number) => `${n1(v)}/5`;
  const M = data.measures, last = (k: 'weightKg' | 'heightCm') => [...M].reverse().find((m) => m[k]);
  const rel = [{ q: 'Sommeil et énergie du jour', r: sleepVsEnergy(data, lastDays(now, 90)) }, { q: 'Charge de la semaine et fatigue', r: loadVsFatigue(data, lastDays(now, 90)) }];
  const lab = p.days === 1 ? 'la veille' : `les ${p.days} jours d’avant`;
  return (
    <TabPage route="Progress" tone="evo" scene="evo" title="Évolution" fadeAt={300} onScrollY={undefined}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.lg, flexGrow: 0, marginTop: 8 }} contentContainerStyle={{ gap: 4, paddingHorizontal: S.lg }}>
        {PERIODS.map(([l, n]) => <Chip key={n} label={l} active={!custom && days === n} onPress={() => { setCustom(null); setDays(n); }} />)}<Chip label={custom ? `${fmtShort(custom.from)} – ${fmtShort(custom.to)}` : 'Autre'} active={!!custom} onPress={() => { setCf(p.from); setCt(p.to); setPick(true); }} />
      </ScrollView>
      <View style={{ minHeight: 330, justifyContent: 'flex-start', paddingTop: 22 }}>{marks[0] ? <RepereHero b={marks[0]} onPress={() => { haptic.value(); nav.navigate('Record', { id: marks[0].def.id }); }} /> : <><T v="h2">Tes repères</T><T v="body" style={{ marginTop: 6, maxWidth: 250 }}>Note un exercice une fois par semaine : sa progression s’affichera ici.</T></>}</View>
      <View>{marks.slice(1, 4).map((b, i) => <RepereRow key={b.def.id} b={b} last={i === Math.min(2, marks.length - 2)} onPress={() => { haptic.value(); nav.navigate('Record', { id: b.def.id }); }} />)}</View>
      <Btn label="Noter un repère" trailing="arrow" style={{ marginTop: 18 }} onPress={() => setRep(true)} />

      <Head eyebrow={`Comparé avec ${lab}`} title="En bref" />
      <View style={s.grid}>
        <Tile label="Sport" value={fmtDuration(A.sport.minutes)} d={cmp.minutes} f={fmtDuration} n={`${A.sport.sessions} séance${A.sport.sessions > 1 ? 's' : ''}`} />
        <Tile label="Régularité" value={`${A.sport.activeDays} j / ${p.days}`} n={`${A.sport.regularity} % des jours`} />
        <Tile label="Sommeil" value={A.sleep.avg ? fmtDuration(A.sleep.avg) : '–'} d={cmp.sleep} f={fmtDuration} n={`${A.sleep.nights} nuit${A.sleep.nights > 1 ? 's' : ''}`} />
        <Tile label="Eau par jour" value={A.water.avg ? liters(A.water.avg) : '–'} d={cmp.water} f={liters} n={`${A.water.days} jour${A.water.days > 1 ? 's' : ''} noté${A.water.days > 1 ? 's' : ''}`} />
        <Tile label="Énergie" value={A.recovery.energy ? `${n1(A.recovery.energy)}/5` : '–'} d={cmp.energy} f={(v) => n1(Math.round(v * 10) / 10)} n={`${A.recovery.n} jour${A.recovery.n > 1 ? 's' : ''}`} />
        <Tile label="Distance" value={A.sport.distanceKm ? `${n1(A.sport.distanceKm)} km` : '–'} n={A.sport.avgRpe ? `intensité moy. ${n1(A.sport.avgRpe)}/10` : 'aucune distance notée'} />
      </View>

      <Head title="Dans le temps" action={<T v="small">par {sr.unit}</T>} />
      <Segmented value={metric} onChange={(m) => setMetric(m as Metric)} options={[{ key: 'sport', label: 'Sport' }, { key: 'sleep', label: 'Sommeil' }, { key: 'water', label: 'Eau' }, { key: 'energy', label: 'Énergie' }]} />
      <Glass style={{ marginTop: 12 }}><SignalChart height={190} points={sr.points.map((q) => ({ label: q.label, value: q.value, detail: sr.unit === 'jour' ? fmtShort(q.from) : `${fmtShort(q.from)} – ${fmtShort(q.to)}` }))} format={f} goal={sr.unit === 'jour' || metric !== 'sport' ? (metric === 'sleep' ? (data.settings.sleepTargetH || 8) * 60 : metric === 'water' ? waterGoal(data) : undefined) : undefined} /></Glass>

      {A.sport.share.length > 0 && <><Head title="Par activité" /><Glass>{A.sport.share.slice(0, 8).map((a) => <HBar key={a.label} label={a.label} value={a.minutes} max={Math.max(1, ...A.sport.share.map((x) => x.minutes))} display={`${a.count} · ${fmtDuration(a.minutes)}`} color={t.b} />)}</Glass></>}

      <Head eyebrow="90 derniers jours" title="Ce qui va ensemble" />
      <Glass style={{ paddingVertical: 4 }}>{rel.map((x, i) => <LineRow key={x.q} label={x.q} sub={x.r.ok ? `${x.r.label} · ${x.r.n} jours` : x.r.label} last={i === rel.length - 1} />)}</Glass>
      <T v="small" style={{ marginTop: 8, color: C.text3 }}>Deux choses qui bougent ensemble ne prouvent pas que l’une cause l’autre.</T>

      <Head title="Raconte-moi" />
      <Glass style={{ paddingVertical: 4 }}><LineRow label="Rétrospective du mois" onPress={() => nav.navigate('Retro', { mode: 'month' })} /><LineRow label="Rétrospective de l’année" onPress={() => nav.navigate('Retro', { mode: 'year' })} /><LineRow label="Bilan détaillé du mois" onPress={() => nav.navigate('Report', { month: monthKey(now) })} last /></Glass>

      <Head title="Ce que je prépare" action={<IconBtn name="plus" label="Nouvel objectif" onPress={() => setGoal('new')} />} />
      <Glass style={{ paddingVertical: data.goals.length ? 4 : 18 }}>{data.goals.length === 0 ? <T v="body">Une course, un examen de sport, une date : le compte à rebours démarre ici.</T> : [...data.goals].sort((a, b) => Number(!!a.done) - Number(!!b.done) || a.date.localeCompare(b.date)).map((g, i) => { const l = daysUntil(g.date, now); return <LineRow key={g.id} label={g.title} sub={g.description || fmtShort(g.date)} value={g.done ? 'Fait' : l > 0 ? `J-${l}` : l === 0 ? 'Jour J' : 'Passé'} last={i === data.goals.length - 1} onPress={() => setGoal(g)} />; })}</Glass>

      <Head eyebrow="Facultatif" title="Corps" action={<IconBtn name="plus" label="Nouvelle mesure" onPress={() => setMeas(true)} />} />
      <Glass style={{ paddingVertical: 4 }}><LineRow label="Taille" sub={last('heightCm') ? fmtShort(last('heightCm')!.date) : undefined} value={last('heightCm') ? `${n1(last('heightCm')!.heightCm!)} cm` : '–'} onPress={() => setMeas(true)} /><LineRow label="Poids" sub={last('weightKg') ? fmtShort(last('weightKg')!.date) : undefined} value={last('weightKg') ? `${n1(last('weightKg')!.weightKg!)} kg` : '–'} onPress={() => setMeas(true)} last /></Glass>
      {M.length > 1 && <Glass style={{ marginTop: 10, paddingVertical: 4 }}>{[...M].reverse().slice(0, 8).map((m, i) => <Row key={m.id} style={[{ minHeight: 46, gap: 10 }, i > 0 && s.sep]}><T v="small" style={{ width: 60 }}>{fmtShort(m.date)}</T><T v="label" style={{ flex: 1 }}>{[m.heightCm && `${n1(m.heightCm)} cm`, m.weightKg && `${n1(m.weightKg)} kg`, m.fatPct && `${n1(m.fatPct)} %`].filter(Boolean).join(' · ')}</T><IconBtn name="trash" label="Supprimer" size={14} color={C.text3} onPress={() => rmM(m.id)} /></Row>)}</Glass>}
      <T v="small" style={{ marginTop: 8, color: C.text3 }}>À ton âge, le corps change vite et c’est normal. Un suivi, sans objectif ni jugement.</T>

      <RepereSheet visible={rep} onClose={() => setRep(false)} />
      <GoalSheet visible={goal !== null} goal={goal === 'new' ? null : goal} onClose={() => setGoal(null)} />
      <MeasureSheet visible={meas} onClose={() => setMeas(false)} />
      <Sheet visible={pick} onClose={() => setPick(false)} title="Période"><Label first>Du</Label><DatePick value={cf} onChange={setCf} /><Label>Au</Label><DatePick value={ct} onChange={setCt} /><Btn label="Afficher" style={{ marginTop: S.lg }} disabled={cf > ct || ct > today} onPress={() => { setCustom({ from: cf, to: ct }); setPick(false); }} /></Sheet>
    </TabPage>
  );
}
/* L’écart n’apparaît que s’il y a assez de données des deux côtés. */
function Tile({ label, value, d, f, n }: { label: string; value: string; d?: Delta; f?: (v: number) => string; n: string }) {
  const ok = d?.enough && d.diff !== null && Math.abs(d.diff) > 0.05;
  return <Glass style={s.tile}><T v="small">{label}</T><Text style={s.val} numberOfLines={1} adjustsFontSizeToFit>{value}</Text><T v="small" numberOfLines={1} style={{ color: C.text3 }}>{n}</T>{ok ? <Text style={s.delta}>{d!.diff! > 0 ? '+' : '−'} {f!(Math.abs(d!.diff!))}</Text> : d ? <Text style={[s.delta, { color: C.text3 }]}>{d.enough ? 'stable' : 'trop peu pour comparer'}</Text> : null}</Glass>;
}
const s = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, tile: { flexBasis: '47%', flexGrow: 1, padding: 15 }, val: { fontFamily: F.displayLight, fontSize: 25, color: C.text, letterSpacing: -0.5, marginVertical: 3 }, delta: { fontFamily: F.semi, fontSize: 12.5, color: C.text2, marginTop: 5 }, sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep } });
