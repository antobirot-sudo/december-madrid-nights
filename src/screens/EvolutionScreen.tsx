/* Évolution : sport, sommeil, eau, records. Tout est calculé à partir des données notées ; un jour sans donnée reste un vide. */
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { C } from '../theme';
import { useNav } from '../nav';
import { SceneKey } from '../art/scenes';
import { dur, fullDay, hm, plural, shortDay, signedDur, water } from '../lib/format';
import { Period, covers, gapOf, lastDays, marks, previous, series, span, summary } from '../lib/analysis';
import { waterGoal } from '../lib/nival';
import { addDays, dateKey } from '../lib/time';
import { Chart } from '../instruments/Chart';
import { Button, Chip, Item, Line, Press, Row, Section, Segmented, T, Toggle } from '../ui/base';
import { Roll } from '../ui/Digits';
import { DateSheet } from '../ui/pickers';
import { Sheet } from '../ui/Sheet';
import { Rise, Screen, useData } from '../ui/Screen';
import { ShareBar } from './DayScreen';
import { MarkForm, MarkRow } from './MarkScreen';

type Key = '7' | '30' | '90' | '365' | 'x';
type Tab = 'sport' | 'sleep' | 'water' | 'marks';
const SCENE: Record<Tab, SceneKey> = { sport: 'lake', sleep: 'dawn', water: 'water', marks: 'summit' };
const Stat = ({ label, value, sub }: { label: string; value: string; sub?: string }) => <View style={{ flex: 1 }}><T v="small">{label}</T><T v="num" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 24, lineHeight: 33, fontFamily: 'Inter_400Regular' }}>{value}</T>{sub ? <T v="small" style={{ fontSize: 12.5, lineHeight: 17 }}>{sub}</T> : null}</View>;

export default function EvolutionScreen() {
  const d = useData(), nav = useNav(), now = new Date(), today = dateKey(now), [k, setK] = useState<Key>('30'), [tab, setTab] = useState<Tab>('sport'), [x, setX] = useState<Period>(() => span(dateKey(addDays(now, -59)), today)), [custom, setCustom] = useState(false), [date, setDate] = useState<'from' | 'to' | null>(null);
  const [cmp, setCmp] = useState(false), [add, setAdd] = useState(false), ws = d.settings.weekStart ?? 0, unit = d.settings.waterUnit ?? 'L';
  const p = k === 'x' ? x : lastDays(now, Number(k)), q = previous(p);
  const A = useMemo(() => summary(d, p), [d, p.from, p.to]), B = useMemo(() => summary(d, q), [d, q.from, q.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const main = useMemo(() => series(d, tab === 'water' ? 'water' : tab === 'sleep' ? 'sleep' : 'sport', p, ws), [d, tab, p.from, p.to, ws]), before = useMemo(() => series(d, tab === 'water' ? 'water' : 'sport', q, ws).points, [d, tab, q.from, q.to, ws]); // eslint-disable-line react-hooks/exhaustive-deps
  const beds = useMemo(() => series(d, 'bed', p, ws).points.map((a) => a.value), [d, p.from, p.to, ws]), wakes = useMemo(() => series(d, 'wake', p, ws).points.map((a, i) => ({ ...a, value: a.value === null || beds[i] === null ? null : a.value + 1440 })), [d, p.from, p.to, ws, beds]); // eslint-disable-line react-hooks/exhaustive-deps
  const sportOk = covers(d.workouts.map((w) => w.date), q), nightsOk = covers([...Object.keys(d.sleep), ...Object.keys(d.logs).filter((y) => d.logs[y]?.sleep)], q), waterOk = covers(Object.keys(d.hydration), q);
  const per = main.unit === 'jour' ? 'par jour' : main.unit === 'semaine' ? 'par semaine' : 'par mois', list = marks(d), goal = waterGoal(d);
  const gS = sportOk ? gapOf(A.sport.minutes, B.sport.minutes, A.sport.count, B.sport.count) : null, gN = nightsOk ? gapOf(A.sleep.avg, B.sleep.avg, A.sleep.n, B.sleep.n, 3) : null, gW = waterOk ? gapOf(A.water.avg, B.water.avg, A.water.n, B.water.n, 3) : null;
  const vs = `par rapport aux ${p.days} jours d’avant`, spread = (s: number | null) => (s === null ? undefined : `± ${s} min`);
  const big = tab === 'sport' ? hm(A.sport.minutes) : tab === 'sleep' ? (A.sleep.avg ? hm(A.sleep.avg) : '–') : tab === 'water' ? (A.water.avg ? water(A.water.avg, unit) : '–') : String(list.filter((m) => m.top).length);
  const cap = { sport: 'Temps cumulé', sleep: 'Nuit moyenne', water: 'Moyenne par jour', marks: 'Exercices suivis' }[tab];
  const note = tab === 'sport' ? (gS === null ? (A.sport.count ? 'Pas encore assez d’historique pour comparer' : 'Aucune activité sur la période') : gS === 0 ? 'Autant que la période précédente' : `${signedDur(gS)} ${vs}`)
    : tab === 'sleep' ? (gN === null ? plural(A.sleep.n, 'nuit notée', 'nuits notées') : Math.abs(gN) < 5 ? `Stable ${vs}` : `${signedDur(gN)} par nuit ${vs}`)
      : tab === 'water' ? (gW === null ? plural(A.water.n, 'jour noté', 'jours notés') : Math.abs(gW) < 50 ? `Stable ${vs}` : `${gW > 0 ? '+' : '−'}${water(Math.abs(gW), unit)} ${vs}`) : list.length ? 'Meilleure valeur de chaque exercice' : 'Aucun exercice suivi pour l’instant';
  return (
    <Screen key={tab === 'sleep' || tab === 'water' ? 'aube' : 'glacier'} tone={tab === 'sleep' || tab === 'water' ? 'aube' : 'glacier'} scene={SCENE[tab]} line={tab === 'marks' ? 0.46 : 0.435} tall={0.84} fadeFrom={0.52} title="Évolution" sub={tab === 'marks' ? undefined : k === 'x' ? `${shortDay(p.from)} – ${shortDay(p.to)}` : `Depuis le ${shortDay(p.from)}`}>
      <Segmented value={tab} onChange={setTab} options={[{ key: 'sport', label: 'Sport' }, { key: 'sleep', label: 'Sommeil' }, { key: 'water', label: 'Eau' }, { key: 'marks', label: 'Records' }]} style={{ marginTop: 14 }} />
      <Rise key={`${tab}${p.from}${p.to}`}>
        <View style={{ marginTop: 18 }}><T v="caps">{cap}</T><Roll text={big} size={62} /><T v="small" style={{ fontSize: 15 }}>{note}</T></View>
        <View style={{ height: tab === 'marks' ? 236 : 138 }} />
        {tab !== 'marks' && <>
          <Segmented value={k} onChange={(v) => { if (v === 'x') setCustom(true); setK(v); }} options={[{ key: '7', label: '7 j' }, { key: '30', label: '30 j' }, { key: '90', label: '90 j' }, { key: '365', label: 'Année' }, { key: 'x', label: 'Perso' }]} />
          {k === 'x' && <Press onPress={() => setCustom(true)} label="Changer la période" hitSlop={8} style={{ alignSelf: 'flex-end', paddingHorizontal: 6, paddingTop: 10, borderRadius: 10 }}><T v="small" style={{ color: C.deep }}>Changer la période</T></Press>}
        </>}
        {tab === 'sport' && <>
          <View style={{ marginTop: 6 }}><Chart points={main.points} before={cmp ? main.points.map((_, i) => before[i]?.value ?? null) : undefined} kind="bars" format={(v) => (v ? dur(v) : 'Repos')} caption={per} label={`Sport ${per}`} missing="Rien de noté" empty="Aucune activité sur cette période" /></View>
          <Row style={{ justifyContent: 'space-between', height: 46 }}><T v="small">Comparer à la période précédente</T><Toggle value={cmp} onChange={setCmp} label="Comparer à la période précédente" /></Row>
          <Line style={{ marginBottom: 14 }} />
          <Row style={{ alignItems: 'flex-start', gap: 8 }}><Stat label="Activités" value={String(A.sport.count)} sub={sportOk && B.sport.count ? `${B.sport.count} avant` : undefined} /><Stat label="Durée moyenne" value={A.sport.avg ? dur(A.sport.avg) : '–'} /><Stat label="Effort moyen" value={A.sport.rpe ? `${String(A.sport.rpe).replace('.', ',')}/10` : '–'} sub={A.sport.rpeN ? `sur ${plural(A.sport.rpeN, 'activité')}` : undefined} /></Row>
          {A.sport.share.length > 0 && <Section title="Répartition"><ShareBar rows={A.sport.share} total={A.sport.minutes} /></Section>}
        </>}
        {tab === 'sleep' && <>
          <View style={{ marginTop: 6 }}><Chart points={wakes} low={beds} kind="nights" format={hm} tipText={(i) => (main.points[i]?.value ? hm(main.points[i].value!) : '')} height={190} caption="du coucher au réveil" label="Plages nocturnes" missing="Nuit non notée" empty="Aucun horaire noté sur cette période" /></View>
          <Row style={{ alignItems: 'flex-start', gap: 8, marginTop: 12 }}><Stat label="Coucher" value={A.sleep.bed.avg ?? '–'} sub={spread(A.sleep.bed.spread)} /><Stat label="Réveil" value={A.sleep.wake.avg ?? '–'} sub={spread(A.sleep.wake.spread)} /><Stat label="Nuits" value={String(A.sleep.n)} sub={`sur ${p.days}`} /></Row>
          <T v="small" style={{ marginTop: 14 }}>Plus l’écart (±) est petit, plus tes horaires sont réguliers.</T>
        </>}
        {tab === 'water' && <>
          <View style={{ marginTop: 6 }}><Chart points={main.points} kind="glass" goal={goal} format={(v) => water(v, unit)} height={190} caption={main.unit === 'jour' ? 'par jour' : `moyenne ${per}`} label="Eau" missing="Rien de noté" /></View>
          <Row style={{ alignItems: 'flex-start', gap: 8, marginTop: 12 }}><Stat label="Jours notés" value={String(A.water.n)} sub={`sur ${p.days}`} />{goal ? <Stat label="Objectif atteint" value={plural(A.water.goalDays ?? 0, 'jour')} sub={`${water(goal, unit)} par jour`} /> : null}</Row>
        </>}
        {tab === 'marks' && <>
          {list.map((m, i) => <MarkRow key={m.def.id} m={m} last={i === list.length - 1} onPress={() => nav.navigate('Mark', { id: m.def.id })} />)}
          <Button kind={list.length ? 'soft' : 'dark'} icon="plus" label="Suivre un exercice" onPress={() => setAdd(true)} style={{ marginTop: 16 }} />
        </>}
      </Rise>
      <Sheet visible={custom && !date} onClose={() => setCustom(false)} title="Période" footer={<Button label="Voir cette période" onPress={() => { setK('x'); setCustom(false); }} />}>
        <Item title="Du" value={fullDay(x.from)} onPress={() => setDate('from')} /><Item title="Au" value={fullDay(x.to)} onPress={() => setDate('to')} last />
        <Row style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>{([['Ce mois-ci', new Date(now.getFullYear(), now.getMonth(), 1), now], ['Mois dernier', new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0)], ['6 mois', addDays(now, -181), now]] as const).map(([l, a, b]) => <Chip key={l} small label={l} on={x.from === dateKey(a) && x.to === dateKey(b)} onPress={() => setX(span(dateKey(a), dateKey(b)))} />)}</Row>
      </Sheet>
      <DateSheet visible={!!date} onClose={() => setDate(null)} title={date === 'to' ? 'Au' : 'Du'} value={date === 'to' ? x.to : x.from} onPick={(v) => setX(date === 'to' ? span(v < x.from ? v : x.from, v) : span(v, v > x.to ? v : x.to))} />
      <MarkForm visible={add} onClose={() => setAdd(false)} onDone={(id) => { setAdd(false); nav.navigate('Mark', { id, add: true }); }} />
    </Screen>
  );
}
