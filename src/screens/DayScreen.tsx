/* Ma journée : chronologie des événements réels. Bilan du jour : ce qui a été noté, et rien d’autre. */
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { add } from '../add/Add';
import { C, S, useTone } from '../theme';
import { RootParams, useNav } from '../nav';
import { iconOf } from '../data/sports';
import { useStore } from '../store';
import { DayEvent, dayEvents, dayRecap } from '../lib/day';
import { dayLabel, dur, hm, plural, water } from '../lib/format';
import { addDays, dateKey, longDate, parseKey } from '../lib/time';
import { Arrows, Button, Glass, Press, Row, Segmented, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { Rise, Screen, useData } from '../ui/Screen';
import { FEEL, feelOf } from './SleepScreen';

/** Flèches jour précédent / suivant, communes à tous les écrans datés. */
export function DayArrows({ day, onDay }: { day: string; onDay: (k: string) => void }) {
  const today = dateKey(new Date()), go = (n: number) => { const k = dateKey(addDays(parseKey(day), n)); if (k <= today) onDay(k); };
  return <Arrows back="Jour précédent" next="Jour suivant" onBack={() => go(-1)} onNext={day < today ? () => go(1) : undefined} />;
}
export default function DayScreen() {
  const d = useData(), nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Day'>>(), today = dateKey(new Date()), [day, setDay] = useState(params?.date ?? today), [page, setPage] = useState<'day' | 'recap'>(params?.page ?? 'day');
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } if (params?.date) setDay(params.date); }, [params?.date]);
  const recap = page === 'recap', r = dayRecap(d, day);
  return (
    <Screen key={page} back scene={recap ? 'recap' : 'day'} line={recap ? 0.47 : 0.335} tall={0.86} fadeFrom={recap ? 0.72 : 0.62} title={recap ? 'Bilan du jour' : 'Ma journée'} sub={longDate(parseKey(day))} right={<DayArrows day={day} onDay={setDay} />}>
      <Segmented value={page} onChange={setPage} options={[{ key: 'day', label: 'Chronologie' }, { key: 'recap', label: 'Bilan' }]} style={{ marginTop: 14 }} />
      {recap ? <>
        <Rise key={day}><View style={{ marginTop: 20 }}><T v="caps">Sport</T><Roll text={hm(r.minutes)} size={64} /><T v="small" style={{ fontSize: 15, color: C.ink }}>{r.count ? plural(r.count, 'activité') : 'Aucune activité notée'}{r.rpe ? `  ·  effort ${String(r.rpe).replace('.', ',')}/10` : ''}</T></View></Rise>
        <View style={{ height: 284 }} />
        {r.share.length > 1 && <View style={{ marginBottom: 18 }}><T v="day" style={{ marginBottom: 10 }}>Répartition</T><ShareBar rows={r.share} total={r.minutes} /></View>}
        {r.share.length === 1 && <Line1 icon={iconOf(r.share[0].label)} title={r.share[0].label} value={dur(r.share[0].minutes)} />}
        <Line1 icon="moon" title="Sommeil" value={r.sleep ? hm(r.sleep.minutes) : 'Non noté'} sub={r.sleep?.bed && r.sleep.wake ? `${r.sleep.bed} – ${r.sleep.wake}` : undefined} onPress={() => nav.navigate('Sleep', { date: day })} />
        <Line1 icon="drop" title="Eau" value={r.water ? water(r.water, d.settings.waterUnit ?? 'L') : 'Non notée'} sub={r.goal && r.water ? `Objectif ${water(r.goal)}` : undefined} onPress={() => nav.navigate('Water', { date: day })} />
        <Line1 icon="face" title="Visage" value={r.am.done + r.pm.done ? [r.am.complete ? 'Matin' : r.am.done ? `Matin ${r.am.done}/${r.am.total}` : '', r.pm.complete ? 'Soir' : r.pm.done ? `Soir ${r.pm.done}/${r.pm.total}` : ''].filter(Boolean).join(' · ') : 'Non notée'} onPress={() => nav.navigate('Face', { date: day })} last={!r.sleep?.quality} />
        {r.sleep?.quality ? <Line1 icon="sun" title="Ressenti au réveil" value={FEEL.find((f) => f.key === feelOf(r.sleep?.quality))?.label ?? ''} last /> : null}
      </> : <><View style={{ height: 176 }} /><Timeline day={day} /></>}
    </Screen>
  );
}
function Line1({ icon, title, value, sub, onPress, last }: { icon: string; title: string; value: string; sub?: string; onPress?: () => void; last?: boolean }) {
  const tone = useTone(), body = <Row style={{ minHeight: 62, gap: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: tone.line }}><Icon name={icon} size={23} /><View style={{ flex: 1 }}><T>{title}</T>{sub ? <T v="small">{sub}</T> : null}</View><T v="strong" style={{ color: /^Non/.test(value) ? tone.second : C.ink, fontFamily: /^Non/.test(value) ? 'Inter_400Regular' : 'Inter_500Medium' }}>{value}</T>{onPress && <Icon name="chevron" size={16} color={tone.second} />}</Row>;
  return onPress ? <Press onPress={onPress} scale={0.985} label={`${title}, ${value}`}>{body}</Press> : body;
}
const SHADES = ['#315F89', '#5B93CB', '#8FC1EC', '#B9DAF5', '#D4E8FA'];
/** Répartition par sport : une seule barre, lisible d’un coup d’œil, puis le détail. */
export function ShareBar({ rows, total }: { rows: { label: string; minutes: number; count: number }[]; total: number }) {
  return <View><View style={{ flexDirection: 'row', height: 14, gap: 3 }}>{rows.map((r, i) => <View key={r.label} style={{ flex: Math.max(r.minutes, total * 0.02), borderRadius: 7, backgroundColor: SHADES[Math.min(i, 4)] }} />)}</View>
    <View style={{ marginTop: 10 }}>{rows.map((r, i) => <Row key={r.label} style={{ height: 40, gap: 12 }}><View style={{ width: 9, height: 9, borderRadius: 9, backgroundColor: SHADES[Math.min(i, 4)] }} /><T style={{ flex: 1 }}>{r.label}</T><T v="small">{total ? `${Math.round((r.minutes / total) * 100)} %` : ''}</T><T v="strong" style={{ width: 84, textAlign: 'right' }}>{dur(r.minutes)}</T></Row>)}</View></View>;
}

function Timeline({ day }: { day: string }) {
  const d = useData(), nav = useNav(), list = dayEvents(d, day), timed = list.filter((e) => e.time), loose = list.filter((e) => !e.time), dropW = useStore((s) => s.removeWaterEntry), putW = useStore((s) => s.restoreWaterEntry);
  const open = (e: DayEvent) => { if (e.kind === 'sport') nav.navigate('Activity', { id: e.workout.id }); else if (e.kind === 'water') nav.navigate('Water', { date: day }); else if (e.kind === 'face') nav.navigate('Face', { date: day }); else nav.navigate('Sleep', { date: e.date }); };
  const swipe = (e: DayEvent) => { if (e.kind !== 'water') return open(e); dropW(day, e.entry.id); island('Ajout supprimé', { icon: 'trash', feel: 'remove', undo: () => putW(day, e.entry) }); };
  const row = (e: DayEvent, i: number, a: DayEvent[]) => (
    <Press key={e.id} onPress={() => open(e)} onLongPress={() => swipe(e)} scale={0.985} label={`${e.time ?? 'Sans horaire'}, ${e.title}, ${e.value}`} hint={e.kind === 'water' ? 'Appui long pour supprimer' : undefined}>
      <Row style={{ height: 62 }}>
        <T v="num" style={{ width: 54, fontSize: 15, lineHeight: 22, fontFamily: 'Inter_500Medium', color: C.second }}>{e.time ?? ''}</T>
        <View style={{ width: 36, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
          {e.time && <View style={{ position: 'absolute', width: 1.5, top: i ? 0 : 31, bottom: i < a.length - 1 ? 0 : 31, backgroundColor: 'rgba(112,168,223,0.55)' }} />}
          <View style={{ width: 32, height: 32, borderRadius: 32, backgroundColor: e.kind === 'sport' ? C.night : '#FFFFFF', borderWidth: 1, borderColor: e.kind === 'sport' ? C.night : 'rgba(157,203,243,0.6)', alignItems: 'center', justifyContent: 'center' }}><Icon name={e.icon} size={17} color={e.kind === 'sport' ? '#FFFFFF' : C.ink} /></View>
        </View>
        <T style={{ flex: 1, marginLeft: 14 }} numberOfLines={1}>{e.title}</T><T v="strong">{e.value}</T>
      </Row>
    </Press>);
  if (!list.length) return <Glass strong style={{ padding: 18, gap: 14 }}><View><T v="strong">Rien de noté {dayLabel(day).toLowerCase()}</T><T v="small" style={{ marginTop: 4 }}>Ce que tu enregistres apparaît ici, dans l’ordre de ta journée.</T></View><Button label="Ajouter une activité" icon="plus" onPress={() => add('activity', { date: day })} /></Glass>;
  return <Glass strong style={{ marginHorizontal: -S.xs, paddingHorizontal: 14, paddingVertical: 8 }}>{timed.map(row)}{loose.length > 0 && <View style={{ marginTop: timed.length ? 14 : 0 }}><T v="small" style={{ marginBottom: 2 }}>Sans horaire</T>{loose.map(row)}</View>}</Glass>;
}
