/* Détail de la semaine : le cadran de l’accueil y prend sa place, puis les jours se déploient dessous. */
import React, { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import Animated from 'react-native-reanimated';
import { C } from '../theme';
import { RootParams, useNav } from '../nav';
import { canon, iconOf } from '../data/sports';
import { dayLabel, dur, plural, shortDay, signedDur } from '../lib/format';
import { covers, series, span } from '../lib/analysis';
import { minutesOf, sportOf, weekDates, workoutsOn } from '../lib/nival';
import { addDays, dateKey } from '../lib/time';
import { Chart } from '../instruments/Chart';
import { WeekOrbit } from '../instruments/WeekOrbit';
import { Arrows, Button, Empty, Item, Section, T } from '../ui/base';
import { Screen, useData, useHero } from '../ui/Screen';

export default function WeekScreen() {
  const nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Week'>>(), d = useData(), { width } = useWindowDimensions(), hero = useHero(params?.from);
  const [off, setOff] = useState(0), now = new Date(), start = d.settings.weekStart ?? 0;
  const keys = weekDates(addDays(now, off * 7), start).map(dateKey), last = weekDates(addDays(now, off * 7 - 7), start).map(dateKey);
  const list = keys.flatMap((k) => workoutsOn(d, k).slice().reverse()), total = minutesOf(list), goal = d.settings.weekGoalMin ?? null;
  const prev = last.flatMap((k) => workoutsOn(d, k)), pts = useMemo(() => series(d, 'sport', span(keys[0], keys[6])).points, [d.workouts, keys[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  const title = off === 0 ? 'Cette semaine' : off === -1 ? 'Semaine dernière' : 'Semaine';
  return (
    <Screen back={hero.close} title={title} sub={`${shortDay(keys[0])} – ${shortDay(keys[6])}`} right={<Arrows back="Semaine précédente" next="Semaine suivante" onBack={() => setOff(off - 1)} onNext={off < 0 ? () => setOff(off + 1) : undefined} />}>
      <View style={{ alignItems: 'center', marginTop: 4 }} ref={hero.ref} onLayout={hero.onLayout} collapsable={false}><Animated.View style={hero.hero}><WeekOrbit size={Math.min(width - 84, 300)} parts={list.map((w) => w.durationSec / 60)} goal={goal} label={off === 0 ? 'CETTE SEMAINE' : 'TOTAL'} caption={list.length ? plural(list.length, 'activité') : 'Aucune activité'} /></Animated.View></View>
      <Animated.View style={hero.rest}>
        <T v="small" style={{ textAlign: 'center', marginTop: 4 }}>{goal ? (total >= goal ? `Objectif de ${dur(goal)} atteint` : `Encore ${dur(goal - total)} pour ton objectif de ${dur(goal)}`) : `Une graduation = ${dur(Math.max(1, Math.ceil(total / 600)) * 10)}`}</T>
        {prev.length > 0 && list.length > 0 && covers(d.workouts.map((w) => w.date), span(last[0], last[6])) && <T v="small" style={{ textAlign: 'center' }}>{total === minutesOf(prev) ? 'Autant que la semaine d’avant' : `${signedDur(total - minutesOf(prev))} par rapport à la semaine d’avant`}</T>}
        <View style={{ marginTop: 10 }}><Chart points={pts} kind="bars" format={dur} height={120} caption="par jour" label="Sport par jour" missing="Aucune activité" empty="Aucune activité cette semaine" /></View>
        <Section title="Activités">{list.length === 0 ? <Empty title="Rien de noté" /> : list.slice().reverse().map((w, i) => <Item key={w.id} icon={iconOf(sportOf(w))} title={canon(sportOf(w))} sub={dayLabel(w.date)} value={dur(w.durationSec / 60)} tall last={i === list.length - 1} onPress={() => nav.navigate('Activity', { id: w.id })} />)}</Section>
        <Button kind="soft" label="Voir mon évolution" icon="bars" onPress={() => nav.navigate('Tabs', { screen: 'Evolution' })} style={{ marginTop: 20 }} />
        {!goal && <T v="small" style={{ textAlign: 'center', marginTop: 12, color: C.second }}>Tu peux fixer un objectif hebdomadaire dans les réglages.</T>}
      </Animated.View>
    </Screen>
  );
}
