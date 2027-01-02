import React, { useCallback, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSharedValue } from 'react-native-reanimated';
import { add } from '../add/Add';
import { C } from '../theme';
import { useNav } from '../nav';
import { useStore } from '../store';
import { dayLabel, dur, favContainer, hm, plural, water } from '../lib/format';
import { minutesOf, sleepOf, waterOf, weekDates, workoutsOn } from '../lib/nival';
import { SLOT, Slot, slotState } from '../lib/routine';
import { atTime, dateKey, longDate, parseKey } from '../lib/time';
import { haptic } from '../lib/haptics';
import { Button, Check, IconButton, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { useNavSpace } from '../ui/NavBar';
import { Screen, useData } from '../ui/Screen';
import { WeekStrip } from '../ui/WeekStrip';

export default function HomeScreen() {
  const d = useData(), nav = useNav(), { height } = useWindowDimensions(), insets = useSafeAreaInsets(), space = useNavSpace();
  const [now, setNow] = useState(() => new Date()), today = dateKey(now), [sel, setSel] = useState(today), [seen, setSeen] = useState(today), drift = useSharedValue(0);
  useFocusEffect(useCallback(() => { const f = () => setNow(new Date()); f(); const t = setInterval(f, 60000); return () => clearInterval(t); }, []));
  // passage à un nouveau jour : on revient sur aujourd’hui
  if (seen !== today) { setSeen(today); setSel(today); }
  const days = weekDates(now, d.settings.weekStart ?? 0), keys = days.map(dateKey), week = keys.flatMap((k) => workoutsOn(d, k)), list = workoutsOn(d, sel), marked = new Set(keys.filter((k) => workoutsOn(d, k).length));
  const sleep = sleepOf(d, sel), ml = waterOf(d, sel), fav = favContainer(d), unit = d.settings.waterUnit ?? 'L';
  const addWater = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), tick = useStore((s) => s.tickSteps);
  const pour = () => { const id = addWater(sel, fav.ml, fav.label, sel === today ? undefined : atTime(parseKey(sel), '12:00').toISOString()); island(`+ ${fav.ml} ml`, { icon: 'drop', undo: () => drop(sel, id) }); };
  const face = (slot: Slot) => {
    const st = slotState(d, sel, slot); if (!st.total) return nav.navigate('RoutineEdit');
    const ids = st.steps.filter((x) => (st.complete ? true : !x.done)).map((x) => x.step.id); tick(sel, ids, !st.complete);
    if (st.complete) haptic.light(); else island(`Routine du ${SLOT[slot].toLowerCase()} terminée`, { icon: 'check', undo: () => tick(sel, ids, false) });
  };
  const slot1 = (slot: Slot) => { const st = slotState(d, sel, slot); return <Press key={slot} onPress={() => face(slot)} role="checkbox" state={{ checked: st.complete }} label={`Routine du ${SLOT[slot].toLowerCase()}, ${st.done} sur ${st.total}`} style={{ height: 46, paddingHorizontal: 9, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}><T v="small" style={{ fontSize: 15 }}>{SLOT[slot]}{st.done > 0 && !st.complete ? ` ${st.done}/${st.total}` : ''}</T><Check on={st.complete} size={21} /></Press>; };
  // le cycliste reste visible entre le chiffre et les jours, quelle que soit la hauteur d’écran
  const air = Math.max(70, height - insets.top - space - 560);
  return (
    <Screen scene="home" tall={0.86} line={(insets.top + 247) / height} fadeFrom={0.66} drift={drift} title={`Bonjour${d.settings.name ? ` ${d.settings.name}` : ''}`} sub={longDate(now)}>
      <Press onPress={() => nav.navigate('Tabs', { screen: 'Evolution' })} glow={null} scale={0.985} label={`Cette semaine, ${hm(minutesOf(week))}, ${plural(week.length, 'activité')}. Voir l’évolution`} style={{ marginTop: 14, alignSelf: 'flex-start' }}>
        <T v="caps">Sport cette semaine</T>
        <Roll text={hm(minutesOf(week))} size={66} style={{ marginTop: -2 }} />
      </Press>
      <View style={{ flex: 1, minHeight: air }} />
      <WeekStrip days={days} value={sel} today={today} marked={marked} onPick={setSel} drift={drift} />
      <Press onPress={() => nav.navigate('Day', { date: sel })} scale={0.985} label={`${dayLabel(sel)}, ${list.length ? `${dur(minutesOf(list))}, ${plural(list.length, 'activité')}` : 'aucune activité'}. Ouvrir ma journée`} style={{ flexDirection: 'row', alignItems: 'center', height: 50, marginTop: 8, borderRadius: 16 }}>
        <T v="strong">{dayLabel(sel)}</T><T v="small" numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontSize: 15, marginRight: 6 }}>{list.length ? `${plural(list.length, 'activité')}  ·  ${dur(minutesOf(list))}` : 'Aucune activité'}</T><Icon name="chevron" size={17} color={C.second} />
      </Press>
      <View style={{ height: 1, backgroundColor: C.line }} />
      <Row style={{ height: 70 }}>
        <Press onPress={() => (sleep ? nav.navigate('Sleep', { date: sel }) : add('sleep', { date: sel }))} label={`Sommeil ${sleep ? hm(sleep.minutes) : 'à noter'}`} style={{ flex: 1, height: 62, borderRadius: 18, justifyContent: 'center' }}>
          <Row style={{ gap: 6 }}><Icon name="moon" size={15} stroke={1.8} color={C.second} /><T v="small">Sommeil</T></Row>{sleep ? <Roll text={hm(sleep.minutes)} size={26} font="Inter_400Regular" /> : <T style={{ lineHeight: 30 }}>Noter</T>}
        </Press>
        <Press onPress={() => nav.navigate('Water', { date: sel })} label={`Eau ${water(ml, unit)}`} style={{ flex: 1, height: 62, borderRadius: 18, justifyContent: 'center' }}>
          <Row style={{ gap: 6 }}><Icon name="drop" size={15} stroke={1.8} color={C.second} /><T v="small">Eau</T></Row>{ml || sel === today ? <Roll text={water(ml, unit)} size={26} font="Inter_400Regular" /> : <T style={{ lineHeight: 30, color: C.second }}>Non notée</T>}
        </Press>
        <IconButton name="plus" label={`Ajouter ${fav.ml} millilitres`} size={46} bg={C.white} onPress={pour} />
      </Row>
      <View style={{ height: 1, backgroundColor: C.line }} />
      <Row style={{ justifyContent: 'space-between', height: 50 }}>
        <Press onPress={() => nav.navigate('Face', { date: sel })} label="Visage" style={{ height: 46, flexDirection: 'row', gap: 8, alignItems: 'center', paddingRight: 24, borderRadius: 14 }}><T>Visage</T></Press>
        <Row style={{ marginRight: -9 }}>{slot1('am')}{slot1('pm')}</Row>
      </Row>
      <Button label="Ajouter une activité" icon="plus" onPress={() => add('activity', { date: sel })} style={{ marginTop: 6 }} hint={dayLabel(sel)} />
    </Screen>
  );
}
