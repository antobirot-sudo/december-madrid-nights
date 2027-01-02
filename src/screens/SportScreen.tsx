/* Journal : règle des jours, activités du jour choisi, puis les précédentes. */
import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSharedValue } from 'react-native-reanimated';
import { C, F, S } from '../theme';
import { TabParams, useNav } from '../nav';
import { SPRING, spring } from '../motion';
import { canon, iconOf } from '../data/sports';
import { dayLabel, dur } from '../lib/format';
import { sportOf } from '../lib/nival';
import { addDays, dateKey, longDate, parseKey } from '../lib/time';
import { WorkoutEntry } from '../types';
import { Ruler } from '../instruments/Ruler';
import { Button, Empty, Item, Line, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { useDays } from '../ui/pickers';
import { Rise, Screen, useData } from '../ui/Screen';

export function EffortBar({ value }: { value: number }) { return <Row style={{ gap: 7 }}>{Array.from({ length: 10 }, (_, i) => <View key={i} style={{ width: 6, height: 20, borderRadius: 4, backgroundColor: i < value ? C.blue : C.mist }} />)}</Row>; }

export default function SportScreen() {
  const d = useData(), nav = useNav(), route = useRoute<RouteProp<TabParams, 'Sport'>>(), { width } = useWindowDimensions(), now = new Date(), today = dateKey(now);
  const done = useMemo(() => d.workouts.filter((w) => w.status !== 'rest').sort((a, b) => b.date.localeCompare(a.date)), [d.workouts]);
  const first = done.length ? done[done.length - 1].date : today, from = first < dateKey(addDays(now, -60)) ? first : dateKey(addDays(now, -60));
  const days = useDays(from, now), x = useSharedValue(days.today), [day, setDay] = useState(today), [live, setLive] = useState(today);
  useEffect(() => { const k = route.params?.date; if (k && k <= today) { x.value = spring(days.index(k), SPRING.smooth); setDay(k); setLive(k); } }, [route.params]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = done.filter((w) => w.date === day), before = done.filter((w) => w.date < day).slice(0, 14);
  const groups = before.reduce<{ key: string; items: WorkoutEntry[] }[]>((a, w) => { const l = a[a.length - 1]; if (l?.key === w.date) l.items.push(w); else a.push({ key: w.date, items: [w] }); return a; }, []);
  const active = new Set(done.map((w) => w.date));
  return (
    <Screen title="Mon journal" sub={live === today ? longDate(now) : longDate(parseKey(live))}>
      <View style={{ marginHorizontal: -S.edge, marginTop: 14 }}>
        <Ruler value={x} width={Math.min(width, 480)} min={0} max={days.labels.length - 1} softMax={days.today} step={52} minor={4} major={1} bulb labels={days.labels} onTick={(i) => setLive(days.key(Math.min(i, days.today)))} onEnd={(i) => { const k = days.key(i); setDay(k); setLive(k); }} label={`Calendrier, ${dayLabel(day)}${active.has(day) ? '' : ', aucune activité'}`} />
      </View>
      <Rise key={day}>
        <T v="day" accessibilityRole="header">{dayLabel(day)}</T>
        {list.length === 0 ? <Empty title="Aucune activité notée" text={day === today ? 'Ajoute-la une fois terminée, en quelques secondes.' : 'Tu peux encore l’ajouter à cette date.'} /> : list.map((w, i) => (
          <Press key={w.id} onPress={() => nav.navigate('Activity', { id: w.id })} scale={0.985} label={`${canon(sportOf(w))}, ${dur(w.durationSec / 60)}${w.rpe ? `, effort ${w.rpe} sur 10` : ''}. Ouvrir`} style={{ borderRadius: 20, paddingTop: 12, paddingBottom: 14 }}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 66, paddingTop: 1 }}><Icon name={iconOf(sportOf(w))} size={44} stroke={1.5} /></View>
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between', minHeight: 40 }}><T v="head" style={{ fontSize: 18, flex: 1 }}>{canon(sportOf(w))}</T><Press onPress={() => nav.navigate('Entry', { sport: canon(sportOf(w)), id: w.id })} label="Modifier" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingHorizontal: 6, borderRadius: 12 }}><Icon name="pencil" size={17} color={C.second} /><T v="small" style={{ fontSize: 15 }}>Modifier</T></Press></Row>
                <Roll text={dur(w.durationSec / 60)} size={46} />
                {w.rpe ? <Row style={{ marginTop: 8, gap: 16 }}><T v="small" style={{ fontSize: 15 }}>Effort  {w.rpe}/10</T><EffortBar value={w.rpe} /></Row> : null}
                {w.notes ? <T v="small" numberOfLines={2} style={{ marginTop: 8, fontSize: 15 }}>{w.notes}</T> : null}
              </View>
            </Row>
            {i < list.length - 1 && <Line style={{ marginTop: 14 }} />}
          </Press>
        ))}
        <Button label="Ajouter une activité" icon="plus" onPress={() => nav.navigate('Pick', day === today ? undefined : { date: day })} style={{ marginTop: 10 }} />
        {groups.map((g) => <View key={g.key} style={{ marginTop: 20 }}><T v="day">{dayLabel(g.key)}</T>{g.items.map((w) => <Item key={w.id} icon={iconOf(sportOf(w))} title={`${canon(sportOf(w))} · ${dur(w.durationSec / 60)}`} onPress={() => nav.navigate('Activity', { id: w.id })} />)}</View>)}
      </Rise>
    </Screen>
  );
}
export const numStyle = { fontFamily: F.num, color: C.ink };
