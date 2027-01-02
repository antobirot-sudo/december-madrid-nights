import React, { useCallback, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { useNav } from '../nav';
import { useStore } from '../store';
import { dayLabel, favContainer, hm, plural, water } from '../lib/format';
import { minutesOf, sleepOf, waterOf, weekDates, workoutsOn } from '../lib/nival';
import { SLOT, Slot, slotState } from '../lib/routine';
import { dateKey, longDate } from '../lib/time';
import { haptic } from '../lib/haptics';
import { WeekOrbit } from '../instruments/WeekOrbit';
import { Button, Check, IconButton, Line, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { useNavSpace } from '../ui/NavBar';
import { Screen, useData, useSource } from '../ui/Screen';

export default function HomeScreen() {
  const d = useData(), nav = useNav(), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), space = useNavSpace();
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []));
  const today = dateKey(now), dial = useSource();
  const week = weekDates(now, d.settings.weekStart ?? 0).flatMap((x) => workoutsOn(d, dateKey(x)).slice().reverse());
  const sleep = sleepOf(d, today), ml = waterOf(d, today), fav = favContainer(d), unit = d.settings.waterUnit ?? 'L';
  // le cadran prend toute la place disponible sans jamais pousser le bouton hors de l’écran
  const size = Math.round(Math.max(232, Math.min(width - 16, height - insets.top - space - 372, 400)));
  const openWeek = () => { haptic.light(); dial.measure((from) => nav.navigate('Week', { from })); };
  const addWater = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), tick = useStore((s) => s.tickSteps);
  const pour = () => { const id = addWater(today, fav.ml, fav.label); island(`${water(ml + fav.ml, unit)} aujourd’hui`, { icon: 'drop', undo: () => drop(today, id) }); };
  const face = (slot: Slot) => {
    const st = slotState(d, today, slot); if (!st.total) return nav.navigate('RoutineEdit');
    const ids = st.steps.filter((x) => (st.complete ? true : !x.done)).map((x) => x.step.id); tick(today, ids, !st.complete);
    if (st.complete) haptic.light(); else island(`Routine du ${SLOT[slot].toLowerCase()} terminée`, { icon: 'check', undo: () => tick(today, ids, false) });
  };
  const Slot1 = ({ slot }: { slot: Slot }) => { const st = slotState(d, today, slot); return <Press onPress={() => face(slot)} role="checkbox" state={{ checked: st.complete }} label={`Routine du ${SLOT[slot].toLowerCase()}, ${st.done} sur ${st.total}`} style={{ height: 48, paddingHorizontal: 10, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 9 }}><T v="small" style={{ fontSize: 15.5 }}>{SLOT[slot]}{st.done > 0 && !st.complete ? ` ${st.done}/${st.total}` : ''}</T><Check on={st.complete} size={22} /></Press>; };
  return (
    <Screen title={`Bonjour${d.settings.name ? ` ${d.settings.name}` : ''}`} sub={longDate(now)}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 2, marginHorizontal: -14 }}>
        <Press onPress={openWeek} glow={null} scale={0.985} label={`Cette semaine, ${hm(minutesOf(week))}, ${plural(week.length, 'activité')}. Ouvrir le détail`}>
          <View ref={dial.ref} collapsable={false}><WeekOrbit size={size} parts={week.map((w) => w.durationSec / 60)} goal={d.settings.weekGoalMin ?? null} caption={week.length ? plural(week.length, 'activité') : 'Aucune activité notée'} /></View>
        </Press>
      </View>
      <Row>
        <Press onPress={() => nav.navigate('Sleep')} label={`Sommeil ${sleep ? hm(sleep.minutes) : 'à noter'}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, height: 64, borderRadius: 18 }}>
          <Icon name="moon" size={30} stroke={1.4} /><View><T v="small">Sommeil</T>{sleep ? <Roll text={hm(sleep.minutes)} size={24} /> : <T style={{ color: C.deep, lineHeight: 27 }}>Noter</T>}</View>
        </Press>
        <View style={{ width: 1, height: 46, backgroundColor: C.line, marginHorizontal: 10 }} />
        <Press onPress={() => nav.navigate('Water')} label={`Eau ${water(ml, unit)}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, height: 64, borderRadius: 18 }}>
          <Icon name="drop" size={29} stroke={1.4} /><View><T v="small">Eau</T><Roll text={water(ml, unit)} size={unit === 'ml' ? 20 : 24} /></View>
        </Press>
        <IconButton name="plus" label={`Ajouter ${fav.ml} millilitres`} size={46} color={C.blue} onPress={pour} />
      </Row>
      <Line style={{ marginTop: 6 }} />
      <Row style={{ justifyContent: 'space-between', height: 54 }}>
        <Press onPress={() => nav.navigate('Face')} label="Visage" style={{ height: 48, justifyContent: 'center', paddingRight: 24, borderRadius: 14 }}><T>Visage</T></Press>
        <Row style={{ marginRight: -10 }}><Slot1 slot="am" /><Slot1 slot="pm" /></Row>
      </Row>
      <Button label="Ajouter une activité" icon="plus" onPress={() => nav.navigate('Pick')} style={{ marginTop: 6, marginBottom: 4 }} hint={dayLabel(today)} />
    </Screen>
  );
}
