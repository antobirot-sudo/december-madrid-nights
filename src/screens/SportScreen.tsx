/* Journal : calendrier, activités du jour choisi, records, puis l’historique. */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSharedValue } from 'react-native-reanimated';
import { add } from '../add/Add';
import { C } from '../theme';
import { TabParams, useNav } from '../nav';
import { canon, iconOf } from '../data/sports';
import { marks, showValue } from '../lib/analysis';
import { dayLabel, dur } from '../lib/format';
import { sportOf, weekDates } from '../lib/nival';
import { addDays, dateKey, longDate, parseKey } from '../lib/time';
import { WorkoutEntry } from '../types';
import { Arrows, Button, Glass, Item, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { WeekStrip } from '../ui/WeekStrip';
import { Rise, Screen, useData } from '../ui/Screen';

const distance = (w: WorkoutEntry) => (w.details?.distanceKm ? `${String(w.details.distanceKm).replace('.', ',')} km` : w.details?.distanceM ? `${w.details.distanceM} m` : '');
export const meta = (w: WorkoutEntry) => [w.time, distance(w), w.rpe ? `effort ${w.rpe}/10` : ''].filter(Boolean).join('  ·  ');

const keyOf = (days: Date[]) => dateKey(days[0]);

export default function SportScreen() {
  const d = useData(), nav = useNav(), route = useRoute<RouteProp<TabParams, 'Sport'>>(), now = new Date(), today = dateKey(now), drift = useSharedValue(0), [more, setMore] = useState(14);
  const done = useMemo(() => d.workouts.filter((w) => w.status !== 'rest').sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '')), [d.workouts]);
  const [day, setDay] = useState(today), start = d.settings.weekStart ?? 0, days = weekDates(parseKey(day), start), marked = new Set(done.map((w) => w.date)), later = dateKey(addDays(days[6], 1)) <= today;
  // changer de semaine garde le même jour de la semaine, sans dépasser aujourd’hui
  const shift = (n: number) => { const k = dateKey(addDays(parseKey(day), n * 7)); setDay(k > today ? today : k); };
  useEffect(() => { const k = route.params?.date; if (k && k <= today) setDay(k); }, [route.params]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = done.filter((w) => w.date === day), old = done.filter((w) => w.date < day), before = old.slice(0, more), best = marks(d).filter((m) => m.top).slice(0, 2);
  const groups = before.reduce<{ key: string; items: WorkoutEntry[] }[]>((a, w) => { const l = a[a.length - 1]; if (l?.key === w.date) l.items.push(w); else a.push({ key: w.date, items: [w] }); return a; }, []);
  return (
    <Screen scene="journal" line={0.335} tall={0.74} fadeFrom={0.55} drift={drift} title="Mon journal" sub={longDate(parseKey(day))} right={<Arrows back="Semaine précédente" next="Semaine suivante" onBack={() => shift(-1)} onNext={later ? () => shift(1) : undefined} />}>
      <View style={{ marginTop: 18 }}><WeekStrip key={keyOf(days)} days={days} value={day} today={today} marked={marked} onPick={setDay} drift={drift} /></View>
      <View style={{ height: 118 }} />
      <Rise key={day}>
        {list.length === 0 ? <Glass strong style={{ paddingHorizontal: 18, paddingVertical: 15, marginBottom: 16 }}><T v="strong">{dayLabel(day)}, aucune activité notée</T><T v="small" style={{ marginTop: 3 }}>{day === today ? 'Ajoute-la une fois terminée.' : 'Tu peux encore l’ajouter à cette date.'}</T></Glass> : <Glass strong style={{ paddingHorizontal: 18, paddingVertical: 6, marginBottom: 16 }}>{list.map((w, i) => (
          <Press key={w.id} onPress={() => nav.navigate('Activity', { id: w.id })} scale={0.985} glow={null} label={`${canon(sportOf(w))}, ${dur(w.durationSec / 60)}, ${meta(w)}. Ouvrir`} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 82, borderBottomWidth: i < list.length - 1 ? 1 : 0, borderBottomColor: C.line }}>
            <Icon name={iconOf(sportOf(w))} size={34} stroke={1.4} /><View style={{ flex: 1 }}><T v="strong">{canon(sportOf(w))}</T>{meta(w) ? <T v="small">{meta(w)}</T> : null}</View><Roll text={dur(w.durationSec / 60)} size={30} font="Inter_400Regular" />
          </Press>))}</Glass>}
        <Button label="Ajouter une activité" icon="plus" onPress={() => add('activity', { date: day })} />
        <Press onPress={() => nav.navigate('Records')} scale={0.985} glow={null} label="Mes records" style={{ marginTop: 14 }}><Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, height: 72 }}><Icon name="flag" size={23} /><View style={{ flex: 1 }}><T v="strong">Mes records</T><T v="small" numberOfLines={1}>{best.length ? best.map((m) => `${m.def.name} ${showValue(m.def, m.top!)}`).join('  ·  ') : 'Suis tes exercices clés'}</T></View><Icon name="chevron" size={17} color={C.second} /></Glass></Press>
        {groups.length > 0 && <T v="day" accessibilityRole="header" style={{ marginTop: 26 }}>Historique</T>}
        {groups.map((g) => <View key={g.key} style={{ marginTop: 10 }}><T v="small">{dayLabel(g.key)}</T>{g.items.map((w) => <Item key={w.id} icon={iconOf(sportOf(w))} title={canon(sportOf(w))} sub={meta(w) || undefined} value={dur(w.durationSec / 60)} onPress={() => nav.navigate('Activity', { id: w.id })} />)}</View>)}
        {old.length > more && <Button kind="plain" height={48} label="Voir plus" onPress={() => setMore(more + 30)} style={{ marginTop: 8 }} />}
      </Rise>
    </Screen>
  );
}
