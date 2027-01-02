import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { C, S } from '../theme';
import { useNav } from '../nav';
import { iconOf } from '../data/sports';
import { dur, fullDay, hm, plural, shortDay, signedDur, water } from '../lib/format';
import { Metric, Period, covers, gapOf, lastDays, marks, previous, series, showValue, span, summary } from '../lib/analysis';
import { waterGoal } from '../lib/nival';
import { addDays, dateKey, fromMin } from '../lib/time';
import { Chart, Spark } from '../instruments/Chart';
import { Button, Chip, Empty, Item, Line, Press, Row, Section, Segmented, T, Toggle } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { DateSheet } from '../ui/pickers';
import { Sheet } from '../ui/Sheet';
import { Rise, Screen, useData } from '../ui/Screen';
import { MarkForm } from './MarkScreen';

type Key = '7' | '30' | '90' | '365' | 'x';
const Stat = ({ label, value, sub }: { label: string; value: string; sub?: string }) => <View style={{ flex: 1 }}><T v="small">{label}</T><T v="num" style={{ fontSize: 25, lineHeight: 34 }}>{value}</T>{sub ? <T v="small" style={{ fontSize: 12.5, lineHeight: 17 }}>{sub}</T> : null}</View>;
/** Part de chaque sport : une ligne de points par sport. */
function Share({ rows, total }: { rows: { label: string; minutes: number; count: number }[]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r.minutes)), N = 34;
  return <View style={{ gap: 14 }}>{rows.map((r) => <View key={r.label} accessible accessibilityLabel={`${r.label}, ${dur(r.minutes)}, ${plural(r.count, 'activité')}`}><Row style={{ gap: 12 }}><Icon name={iconOf(r.label)} size={28} /><T style={{ flex: 1 }}>{r.label}</T><T v="small">{dur(r.minutes)}{total ? `  ·  ${Math.round((r.minutes / total) * 100)} %` : ''}</T></Row><Row style={{ marginTop: 7, marginLeft: 40, justifyContent: 'space-between' }}>{Array.from({ length: N }, (_, i) => <View key={i} style={{ width: 5, height: 5, borderRadius: 5, backgroundColor: i < Math.max(1, Math.round((r.minutes / max) * N)) ? C.blue : C.mist }} />)}</Row></View>)}</View>;
}
const HEALTH: { key: Exclude<Metric, 'sport'>; label: string }[] = [{ key: 'sleep', label: 'Sommeil' }, { key: 'bed', label: 'Coucher' }, { key: 'wake', label: 'Réveil' }, { key: 'water', label: 'Eau' }, { key: 'routine', label: 'Visage' }];

export default function EvolutionScreen() {
  const d = useData(), nav = useNav(), now = new Date(), today = dateKey(now), [k, setK] = useState<Key>('30'), [x, setX] = useState<Period>(() => span(dateKey(addDays(now, -59)), today)), [custom, setCustom] = useState(false), [date, setDate] = useState<'from' | 'to' | null>(null);
  const [cmp, setCmp] = useState(false), [m, setM] = useState<Exclude<Metric, 'sport'>>('sleep'), [add, setAdd] = useState(false), ws = d.settings.weekStart ?? 0, unit = d.settings.waterUnit ?? 'L';
  const p = k === 'x' ? x : lastDays(now, Number(k)), q = previous(p);
  const A = useMemo(() => summary(d, p), [d, p.from, p.to]), B = useMemo(() => summary(d, q), [d, q.from, q.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const sport = useMemo(() => series(d, 'sport', p, ws), [d.workouts, p.from, p.to, ws]), sportB = useMemo(() => series(d, 'sport', q, ws).points, [d.workouts, q.from, q.to, ws]); // eslint-disable-line react-hooks/exhaustive-deps
  const h = useMemo(() => series(d, m, p, ws), [d, m, p.from, p.to, ws]), hB = useMemo(() => series(d, m, q, ws).points, [d, m, q.from, q.to, ws]); // eslint-disable-line react-hooks/exhaustive-deps
  const sportOk = covers(d.workouts.map((w) => w.date), q), nightsOk = covers([...Object.keys(d.sleep), ...Object.keys(d.logs).filter((x) => d.logs[x]?.sleep)], q);
  const gap = !sportOk ? null : gapOf(A.sport.minutes, B.sport.minutes, A.sport.count, B.sport.count), list = marks(d), per = sport.unit === 'jour' ? 'par jour' : sport.unit === 'semaine' ? 'par semaine' : 'par mois';
  const fmt = (v: number) => (m === 'sleep' ? hm(v) : m === 'water' ? water(v, unit) : m === 'routine' ? `${v} %` : fromMin(v));
  const spread = (s: number | null) => (s === null ? undefined : `± ${s} min`);
  const line = { sleep: { a: A.sleep.avg ? hm(A.sleep.avg) : '–', s: plural(A.sleep.n, 'nuit notée', 'nuits notées'), g: gapOf(A.sleep.avg, B.sleep.avg, A.sleep.n, B.sleep.n, nightsOk ? 3 : Infinity) }, bed: { a: A.sleep.bed.avg ?? '–', s: spread(A.sleep.bed.spread) ?? plural(A.sleep.bed.n, 'nuit'), g: null }, wake: { a: A.sleep.wake.avg ?? '–', s: spread(A.sleep.wake.spread) ?? plural(A.sleep.wake.n, 'nuit'), g: null }, water: { a: A.water.avg ? water(A.water.avg, unit) : '–', s: plural(A.water.n, 'jour noté', 'jours notés'), g: null }, routine: { a: A.routine.days ? `${A.routine.am + A.routine.pm}` : '–', s: A.routine.days ? `routines complètes, ${A.routine.am} le matin et ${A.routine.pm} le soir` : 'Rien de noté', g: null } }[m];
  return (
    <Screen title="Évolution" sub={k === 'x' ? `${shortDay(p.from)} – ${shortDay(p.to)}` : `Depuis le ${shortDay(p.from)}`}>
      <Segmented value={k} onChange={(v) => { if (v === 'x') setCustom(true); setK(v); }} options={[{ key: '7', label: '7 j' }, { key: '30', label: '30 j' }, { key: '90', label: '90 j' }, { key: '365', label: 'Année' }, { key: 'x', label: 'Perso' }]} style={{ marginTop: 14 }} />
      <Rise key={`${p.from}${p.to}`}>
        <Section title="Sport" right={k === 'x' ? <Press onPress={() => setCustom(true)} label="Changer la période" hitSlop={10} style={{ paddingHorizontal: 6, paddingVertical: 4, borderRadius: 10 }}><T v="small" style={{ color: C.blue }}>Changer</T></Press> : undefined}>
          <Roll text={hm(A.sport.minutes)} size={60} />
          <T v="small" style={{ fontSize: 15 }}>{gap === null ? (A.sport.count ? 'Pas encore assez d’historique pour comparer' : 'Aucune activité sur la période') : gap === 0 ? 'Autant que la période précédente' : `${signedDur(gap)} par rapport aux ${p.days} jours d’avant`}</T>
          <View style={{ marginTop: 4 }}><Chart points={sport.points} before={cmp ? sport.points.map((_, i) => sportB[i]?.value ?? null) : undefined} kind="bars" format={dur} caption={per} label={`Sport ${per}`} missing="Aucune activité" empty="Aucune activité sur cette période" /></View>
          <Row style={{ justifyContent: 'space-between', height: 46 }}><T v="small">Comparer à la période précédente</T><Toggle value={cmp} onChange={setCmp} label="Comparer à la période précédente" /></Row>
          <Line style={{ marginBottom: 14 }} />
          <Row style={{ alignItems: 'flex-start' }}><Stat label="Activités" value={String(A.sport.count)} sub={sportOk && B.sport.count ? `${B.sport.count} avant` : undefined} /><Stat label="Durée moyenne" value={A.sport.avg ? dur(A.sport.avg) : '–'} /><Stat label="Effort moyen" value={A.sport.rpe ? `${String(A.sport.rpe).replace('.', ',')}/10` : '–'} sub={A.sport.rpeN ? `sur ${plural(A.sport.rpeN, 'activité')}` : undefined} /></Row>
        </Section>
        {A.sport.share.length > 0 && <Section title="Répartition"><Share rows={A.sport.share} total={A.sport.minutes} /></Section>}

        <Section title="Santé">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.edge }} contentContainerStyle={{ paddingHorizontal: S.edge, gap: 8 }}>{HEALTH.map((o) => <Chip key={o.key} small label={o.label} on={m === o.key} onPress={() => setM(o.key)} />)}</ScrollView>
          <Row style={{ marginTop: 14, alignItems: 'flex-end', gap: 12 }}><Roll text={line.a} size={44} /><T v="small" style={{ flex: 1, marginBottom: 8 }}>{line.s}</T></Row>
          {line.g !== null ? <T v="small">{Math.abs(line.g) < 5 ? 'Stable' : `${signedDur(line.g)} par nuit`} par rapport aux {p.days} jours d’avant</T> : null}
          <Chart key={m} points={h.points} before={cmp && (m === 'water' || m === 'routine') ? h.points.map((_, i) => hB[i]?.value ?? null) : undefined} kind={m === 'water' || m === 'routine' ? 'bars' : 'line'} goal={m === 'sleep' ? d.settings.sleepGoalMin : m === 'water' ? waterGoal(d) : null} format={fmt} caption={m === 'bed' || m === 'wake' ? undefined : per.replace('par', 'moyenne par').replace('moyenne par jour', 'par jour')} height={140} label={HEALTH.find((o) => o.key === m)!.label} />
        </Section>
      </Rise>
      <Section title="Mes repères" right={list.length ? <Press onPress={() => setAdd(true)} label="Ajouter un repère" hitSlop={10} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', height: 34, paddingHorizontal: 6, borderRadius: 12 }}><Icon name="plus" size={18} color={C.blue} /><T v="small" style={{ color: C.blue }}>Ajouter</T></Press> : undefined}>
        {list.length === 0 ? <><Empty title="Suis ce qui compte pour toi" text="Tractions, 5 km, gainage : une mesure toutes les une ou deux semaines suffit à voir la progression." /><Button kind="soft" icon="plus" label="Créer un repère" onPress={() => setAdd(true)} /></> : list.map((b, i) => (
          <Press key={b.def.id} onPress={() => nav.navigate('Mark', { id: b.def.id })} scale={0.985} label={`${b.def.name}, ${b.last ? showValue(b.def, b.last) : 'aucune mesure'}${b.change ? `, ${b.change.lines.join(', ')}` : ''}`} style={{ paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: i < list.length - 1 ? 1 : 0, borderBottomColor: C.line }}>
            <View style={{ flex: 1 }}><T v="strong" numberOfLines={1}>{b.def.name}</T><T v="num" style={{ fontSize: 24, lineHeight: 33 }}>{b.last ? showValue(b.def, b.last) : '–'}</T><T v="small" style={{ color: b.change?.trend === 'up' ? C.blue : C.second }}>{b.change ? b.change.lines.join(' · ') : b.last ? `Première mesure le ${shortDay(b.last.date)}` : 'À mesurer'}</T></View>
            {b.entries.length > 1 && <Spark values={b.entries.map((e) => e.value)} down={b.def.better === 'down'} />}<Icon name="chevron" size={18} color={C.second} />
          </Press>
        ))}
      </Section>

      <Sheet visible={custom && !date} onClose={() => setCustom(false)} title="Période" footer={<Button label="Voir cette période" onPress={() => { setK('x'); setCustom(false); }} />}>
        <Item title="Du" value={fullDay(x.from)} onPress={() => setDate('from')} /><Item title="Au" value={fullDay(x.to)} onPress={() => setDate('to')} last />
        <Row style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>{([['Ce mois-ci', new Date(now.getFullYear(), now.getMonth(), 1), now], ['Mois dernier', new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0)], ['6 mois', addDays(now, -181), now]] as const).map(([l, a, b]) => <Chip key={l} small label={l} on={x.from === dateKey(a) && x.to === dateKey(b)} onPress={() => setX(span(dateKey(a), dateKey(b)))} />)}</Row>
      </Sheet>
      <DateSheet visible={!!date} onClose={() => setDate(null)} title={date === 'to' ? 'Au' : 'Du'} value={date === 'to' ? x.to : x.from} onPick={(v) => setX(date === 'to' ? span(v < x.from ? v : x.from, v) : span(v, v > x.to ? v : x.to))} />
      <MarkForm visible={add} onClose={() => setAdd(false)} onDone={(id) => { setAdd(false); nav.navigate('Mark', { id }); }} />
    </Screen>
  );
}
