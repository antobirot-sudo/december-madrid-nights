/* Journal : calendrier, activités du jour choisi, records, puis l’historique. */
import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSharedValue } from 'react-native-reanimated';
import { C, S } from '../theme';
import { TabParams, useNav } from '../nav';
import { SPRING, spring } from '../motion';
import { canon, iconOf } from '../data/sports';
import { marks, showValue } from '../lib/analysis';
import { dayLabel, dur } from '../lib/format';
import { sportOf } from '../lib/nival';
import { addDays, dateKey, longDate, parseKey } from '../lib/time';
import { WorkoutEntry } from '../types';
import { Ruler } from '../instruments/Ruler';
import { Button, Glass, Item, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { useDays } from '../ui/pickers';
import { Rise, Screen, useData } from '../ui/Screen';

const distance = (w: WorkoutEntry) => (w.details?.distanceKm ? `${String(w.details.distanceKm).replace('.', ',')} km` : w.details?.distanceM ? `${w.details.distanceM} m` : '');
export const meta = (w: WorkoutEntry) => [w.time, distance(w), w.rpe ? `effort ${w.rpe}/10` : ''].filter(Boolean).join('  ·  ');

export default function SportScreen() {
  const d = useData(), nav = useNav(), route = useRoute<RouteProp<TabParams, 'Sport'>>(), { width } = useWindowDimensions(), now = new Date(), today = dateKey(now), drift = useSharedValue(0), [more, setMore] = useState(14);
  const done = useMemo(() => d.workouts.filter((w) => w.status !== 'rest').sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '')), [d.workouts]);
  const first = done.length ? done[done.length - 1].date : today, from = first < dateKey(addDays(now, -60)) ? first : dateKey(addDays(now, -60));
  const days = useDays(from, now), x = useSharedValue(days.today), [day, setDay] = useState(today), [live, setLive] = useState(today);
  useEffect(() => { const k = route.params?.date; if (k && k <= today) { x.value = spring(days.index(k), SPRING.smooth); setDay(k); setLive(k); } }, [route.params]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = done.filter((w) => w.date === day), old = done.filter((w) => w.date < day), before = old.slice(0, more), best = marks(d).filter((m) => m.top).slice(0, 2);
  const groups = before.reduce<{ key: string; items: WorkoutEntry[] }[]>((a, w) => { const l = a[a.length - 1]; if (l?.key === w.date) l.items.push(w); else a.push({ key: w.date, items: [w] }); return a; }, []);
  return (
    <Screen scene="journal" line={0.335} tall={0.74} fadeFrom={0.55} drift={drift} title="Mon journal" sub={longDate(parseKey(live))}>
      <View style={{ marginHorizontal: -S.edge, marginTop: 10 }}>
        <Ruler value={x} width={Math.min(width, 480)} min={0} max={days.labels.length - 1} softMax={days.today} step={54} minor={3} major={1} bulb labels={days.labels} drift={drift} onTick={(i) => setLive(days.key(Math.min(i, days.today)))} onEnd={(i) => { const k = days.key(i); setDay(k); setLive(k); }} label={`Calendrier, ${dayLabel(day)}`} />
      </View>
      <View style={{ height: 118 }} />
      <Rise key={day}>
        {list.length === 0 ? <Glass strong style={{ paddingHorizontal: 18, paddingVertical: 15, marginBottom: 16 }}><T v="strong">{dayLabel(day)}, aucune activité notée</T><T v="small" style={{ marginTop: 3 }}>{day === today ? 'Ajoute-la une fois terminée.' : 'Tu peux encore l’ajouter à cette date.'}</T></Glass> : <Glass strong style={{ paddingHorizontal: 18, paddingVertical: 6, marginBottom: 16 }}>{list.map((w, i) => (
          <Press key={w.id} onPress={() => nav.navigate('Activity', { id: w.id })} scale={0.985} glow={null} label={`${canon(sportOf(w))}, ${dur(w.durationSec / 60)}, ${meta(w)}. Ouvrir`} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 82, borderBottomWidth: i < list.length - 1 ? 1 : 0, borderBottomColor: C.line }}>
            <Icon name={iconOf(sportOf(w))} size={34} stroke={1.4} /><View style={{ flex: 1 }}><T v="strong">{canon(sportOf(w))}</T>{meta(w) ? <T v="small">{meta(w)}</T> : null}</View><Roll text={dur(w.durationSec / 60)} size={30} font="Inter_400Regular" />
          </Press>))}</Glass>}
        <Button label="Ajouter une activité" icon="plus" onPress={() => nav.navigate('Pick', day === today ? undefined : { date: day })} />
        <Press onPress={() => nav.navigate('Records')} scale={0.985} glow={null} label="Mes records" style={{ marginTop: 14 }}><Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, height: 72 }}><Icon name="flag" size={23} /><View style={{ flex: 1 }}><T v="strong">Mes records</T><T v="small" numberOfLines={1}>{best.length ? best.map((m) => `${m.def.name} ${showValue(m.def, m.top!)}`).join('  ·  ') : 'Suis tes exercices clés'}</T></View><Icon name="chevron" size={17} color={C.second} /></Glass></Press>
        {groups.length > 0 && <T v="day" accessibilityRole="header" style={{ marginTop: 26 }}>Historique</T>}
        {groups.map((g) => <View key={g.key} style={{ marginTop: 10 }}><T v="small">{dayLabel(g.key)}</T>{g.items.map((w) => <Item key={w.id} icon={iconOf(sportOf(w))} title={canon(sportOf(w))} sub={meta(w) || undefined} value={dur(w.durationSec / 60)} onPress={() => nav.navigate('Activity', { id: w.id })} />)}</View>)}
        {old.length > more && <Button kind="plain" height={48} label="Voir plus" onPress={() => setMore(more + 30)} style={{ marginTop: 8 }} />}
      </Rise>
    </Screen>
  );
}
