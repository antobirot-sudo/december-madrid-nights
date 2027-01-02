import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useAnimatedReaction, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { RootParams } from '../nav';
import { useStore } from '../store';
import { flush } from '../lib/persist';
import { dayLabel, dur, hm, signedDur } from '../lib/format';
import { lastDays, series, summary } from '../lib/analysis';
import { sleepOf } from '../lib/nival';
import { nightMinutes } from '../lib/day';
import { clamp, mod } from '../lib/dial';
import { addDays, dateKey, fromMin, toMin } from '../lib/time';
import { Chart } from '../instruments/Chart';
import { SleepArc } from '../instruments/SleepArc';
import { BtnState, Button, Chip, Empty, Glass, Item, Press, Row, Section, Segmented, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { TimeSheet } from '../ui/pickers';
import { Screen, useData, usePalette } from '../ui/Screen';
import { DayArrows } from './DayScreen';

export const FEEL: { key: number; label: string }[] = [{ key: 2, label: 'Fatigué' }, { key: 4, label: 'Bien' }, { key: 5, label: 'Reposé' }];
/** Les notes sur 5 des anciennes versions se rangent dans ces trois ressentis. */
export const feelOf = (q?: number) => (!q ? null : q <= 2 ? 2 : q <= 4 ? 4 : 5);

export default function SleepScreen() {
  const d = useData(), { params } = useRoute<RouteProp<RootParams, 'Sleep'>>(), { width } = useWindowDimensions(), tone = usePalette('aube'), now = new Date(), today = dateKey(now);
  const [day, setDay] = useState(params?.date ?? today), saved = sleepOf(d, day), known = !!saved?.bed && !!saved.wake, put = useStore((s) => s.setSleep);
  // proposition : les horaires de la dernière nuit complète, sinon ceux choisis à l’accueil
  const guess = useMemo(() => { for (let i = 1; i < 30; i++) { const s = sleepOf(d, dateKey(addDays(now, -i))); if (s?.bed && s.wake) return { bed: s.bed, wake: s.wake }; } return { bed: d.settings.bedGoal ?? '22:30', wake: d.settings.wakeGoal ?? '07:00' }; }, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const bed = useSharedValue(toMin(saved?.bed ?? guess.bed)), wake = useSharedValue(toMin(saved?.wake ?? guess.wake));
  const [show, setShow] = useState({ bed: bed.value, wake: wake.value }), [touched, setTouched] = useState(false), [feel, setFeel] = useState<number | null>(feelOf(saved?.quality)), [time, setTime] = useState<'bed' | 'wake' | null>(null), [state, setState] = useState<BtnState>('idle'), [range, setRange] = useState(14);
  useEffect(() => { const s = sleepOf(d, day); bed.value = toMin(s?.bed ?? guess.bed); wake.value = toMin(s?.wake ?? guess.wake); setFeel(feelOf(s?.quality)); setTouched(false); setState('idle'); }, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = (b: number, w: number) => setShow({ bed: b, wake: w });
  useAnimatedReaction(() => [bed.value, wake.value] as const, (v, p) => { if (!p || v[0] !== p[0] || v[1] !== p[1]) scheduleOnRN(live, v[0], v[1]); });
  const total = saved && !known && !touched ? saved.minutes : nightMinutes(day, fromMin(show.bed), fromMin(show.wake)), dirty = touched || feel !== feelOf(saved?.quality) || !saved;
  const save = async () => {
    if (state === 'loading') return; setState('loading'); const before = d.sleep[day] ?? null;
    const times = saved && !known && !touched ? { minutes: saved.minutes } : { minutes: nightMinutes(day, fromMin(show.bed), fromMin(show.wake)), bed: fromMin(show.bed), wake: fromMin(show.wake) };
    // un ressenti inchangé garde la note exacte d’origine
    put(day, { ...(before ?? {}), ...times, quality: feel === feelOf(saved?.quality) ? saved?.quality : feel ?? undefined });
    try { await flush(); } catch { put(day, before); setState('error'); island('Enregistrement impossible', { icon: 'alert', feel: 'error' }); return; }
    setState('success'); setTouched(false); island('Sommeil enregistré', { icon: 'moon', undo: () => { put(day, before); setState('idle'); } }); setTimeout(() => setState('idle'), 1500);
  };
  const s7 = summary(d, lastDays(now, 7)).sleep, s30 = summary(d, lastDays(now, 30)).sleep, goal = d.settings.sleepGoalMin ?? null;
  const pts = useMemo(() => series(d, 'sleep', lastDays(now, range)).points, [d.sleep, d.logs, range, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const beds = useMemo(() => series(d, 'bed', lastDays(now, range)).points.map((p) => p.value), [d.sleep, d.logs, range, today]), wakes = useMemo(() => series(d, 'wake', lastDays(now, range)).points.map((p, i) => ({ ...p, value: p.value === null || beds[i] === null ? null : p.value + 1440 })), [d.sleep, d.logs, range, today, beds]); // eslint-disable-line react-hooks/exhaustive-deps
  const nights = Array.from({ length: 30 }, (_, i) => dateKey(addDays(now, -i))).filter((k) => k !== day && sleepOf(d, k)).slice(0, 8);
  // plus le coucher est tardif, plus le ciel est nocturne ; plus le réveil est tardif, plus l’horizon s’éclaire
  const held = useSharedValue(0), night = useDerivedValue(() => { const b = mod(bed.value - 720, 1440); return withTiming(clamp((b - 540) / 420, 0, 0.7) + (held.value === 1 ? 0.22 : 0), { duration: 260 }); }), sun = useDerivedValue(() => { const w = mod(wake.value - 180, 1440); return withTiming(clamp((w - 90) / 420, 0, 0.9) + (held.value === 2 ? 0.35 : 0), { duration: 260 }); });
  const Card = ({ k, label, icon }: { k: 'bed' | 'wake'; label: string; icon: string }) => <Press onPress={() => setTime(k)} glow={null} label={`${label} ${fromMin(show[k])}. Modifier`} style={{ flex: 1 }}><Glass style={{ paddingHorizontal: 18, paddingVertical: 11, borderRadius: 24 }}><Row style={{ gap: 7 }}><Icon name={icon} size={16} color={tone.second} /><T v="small">{label}</T></Row><T v="num" style={{ fontSize: 28, lineHeight: 36 }}>{fromMin(show[k])}</T></Glass></Press>;
  return (
    <Screen back scene="dawn" tone="aube" line={0.42} tall={0.92} fadeFrom={0.62} night={night} sun={sun} title="Sommeil" sub={day === today ? 'Dernière nuit' : `Nuit finie ${dayLabel(day).toLowerCase()}`} right={<DayArrows day={day} onDay={setDay} />}>
      <View style={{ alignItems: 'center', marginHorizontal: -22, marginTop: 4 }}><SleepArc width={Math.min(width, 440)} bed={bed} wake={wake} held={held} onEnd={() => setTouched(true)}><View pointerEvents="none" style={{ alignItems: 'center' }}><T v="caps">Durée</T><Roll text={hm(total)} size={50} /></View></SleepArc></View>
      <Row style={{ gap: 12, marginTop: 2 }}><Card k="bed" label="Coucher" icon="moon" /><Card k="wake" label="Réveil" icon="sun" /></Row>
      {saved && !known && !touched && <T v="small" style={{ marginTop: 10 }}>Seule la durée est connue pour cette nuit. Règle les horaires si tu t’en souviens.</T>}
      <T v="small" style={{ marginTop: 16, marginBottom: 8 }}>Ressenti au réveil</T>
      <Row style={{ gap: 8 }}>{FEEL.map((f) => <Chip key={f.key} label={f.label} on={feel === f.key} onPress={() => setFeel(feel === f.key ? null : f.key)} style={{ flex: 1, paddingHorizontal: 6 }} />)}</Row>
      <Button label={saved ? 'Mettre à jour' : 'Enregistrer'} state={state} disabled={!dirty && state === 'idle'} onPress={save} style={{ marginTop: 18 }} />

        <Section title="Tendance">
          <Row style={{ marginTop: 4 }}>{([['Moyenne 7 nuits', s7], ['Moyenne 30 nuits', s30]] as const).map(([l, s]) => <View key={l} style={{ flex: 1 }}><T v="small">{l}</T><T v="num">{s.avg ? hm(s.avg) : '–'}</T><T v="small" style={{ fontSize: 13 }}>{s.n ? `${s.n} nuit${s.n > 1 ? 's' : ''} notée${s.n > 1 ? 's' : ''}` : 'Aucune nuit notée'}</T></View>)}</Row>
          {goal && s7.avg ? <T v="small" style={{ marginTop: 10 }}>{Math.abs(s7.avg - goal) < 5 ? 'Pile ton objectif' : `${signedDur(s7.avg - goal)} par rapport à ton objectif de ${dur(goal)}`} cette semaine.</T> : null}
          <Segmented value={range} onChange={setRange} options={[{ key: 7, label: '7 nuits' }, { key: 14, label: '14 nuits' }, { key: 30, label: '30 nuits' }]} style={{ marginTop: 16, marginBottom: 12 }} />
          <Chart points={wakes} low={beds} kind="nights" format={hm} tipText={(i) => (pts[i]?.value ? hm(pts[i].value!) : '')} height={150} caption="du coucher au réveil" label="Plages de sommeil" missing="Nuit non notée" empty="Aucun horaire noté sur cette période" />
        </Section>
        <Section title="Régularité sur 30 nuits">
          <Item title="Coucher" value={s30.bed.avg ? `vers ${s30.bed.avg}${s30.bed.spread !== null ? ` ± ${s30.bed.spread} min` : ''}` : 'Pas assez de nuits'} />
          <Item title="Réveil" value={s30.wake.avg ? `vers ${s30.wake.avg}${s30.wake.spread !== null ? ` ± ${s30.wake.spread} min` : ''}` : 'Pas assez de nuits'} last />
        </Section>
        <Section title="Historique">{nights.length ? nights.map((k, i) => { const s = sleepOf(d, k)!; return <Item key={k} title={dayLabel(k)} sub={s.bed && s.wake ? `${s.bed} – ${s.wake}` : undefined} value={hm(s.minutes)} last={i === nights.length - 1} onPress={() => setDay(k)} />; }) : <Empty title="Aucune autre nuit notée" />}</Section>
        {d.sleep[day] && <Button kind="plain" height={48} label="Supprimer cette nuit" onPress={() => { const b = d.sleep[day]; put(day, null); setFeel(null); island('Nuit supprimée', { icon: 'trash', feel: 'remove', undo: () => put(day, b) }); }} style={{ marginTop: 14 }} />}
      <TimeSheet visible={time !== null} onClose={() => setTime(null)} title={time === 'wake' ? 'Réveil' : 'Coucher'} value={fromMin(time === 'wake' ? show.wake : show.bed)} onPick={(t) => { (time === 'wake' ? wake : bed).value = toMin(t); setTouched(true); }} />
    </Screen>
  );
}
