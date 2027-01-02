import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { add as ask } from '../add/Add';
import { C, useTone } from '../theme';
import { useNav } from '../nav';
import { useStore } from '../store';
import { favContainer, hm, water } from '../lib/format';
import { sleepOf, waterGoal, waterOf } from '../lib/nival';
import { SLOT, Slot, slotState } from '../lib/routine';
import { dateKey, longDate, toMin } from '../lib/time';
import { haptic } from '../lib/haptics';
import { scaleOf } from '../instruments/Water';
import { Button, Check, Glass, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { Screen, useData } from '../ui/Screen';

const Head = ({ icon, title }: { icon: string; title: string }) => { const tone = useTone(); return <Row style={{ gap: 9, height: 28 }}><Icon name={icon} size={19} stroke={1.6} /><T v="strong" style={{ flex: 1 }}>{title}</T><Icon name="chevron" size={17} color={tone.second} /></Row>; };
export default function HealthScreen() {
  const d = useData(), nav = useNav(), now = new Date(), today = dateKey(now), { height } = useWindowDimensions(), unit = d.settings.waterUnit ?? 'L';
  const sleep = sleepOf(d, today), ml = waterOf(d, today), goal = waterGoal(d), full = scaleOf(ml, goal), fav = favContainer(d);
  const add = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), tick = useStore((s) => s.tickSteps);
  const pour = () => { const id = add(today, fav.ml, fav.label); island(`+ ${fav.ml} ml`, { icon: 'drop', undo: () => drop(today, id) }); };
  const face = (slot: Slot) => { const st = slotState(d, today, slot); if (!st.total) return nav.navigate('RoutineEdit'); const ids = st.steps.filter((x) => (st.complete ? true : !x.done)).map((x) => x.step.id); tick(today, ids, !st.complete); if (st.complete) haptic.light(); else island(`Routine du ${SLOT[slot].toLowerCase()} terminée`, { undo: () => tick(today, ids, false) }); };
  // la nuit sur une échelle de midi à midi
  const at = (t: string) => ((toMin(t) + 720) % 1440) / 1440, n0 = sleep?.bed ? at(sleep.bed) : 0, n1 = sleep?.wake ? at(sleep.wake) : 0;
  return (
    <Screen scene="dawn" tone="aube" line={0.30} tall={0.8} fadeFrom={0.5} title="Santé" sub={longDate(now)}>
      <View style={{ flex: 1, minHeight: Math.max(150, height * 0.235) }} />
      <View style={{ gap: 12 }}>
        <Press onPress={() => (sleep ? nav.navigate('Sleep') : ask('sleep'))} glow={null} scale={0.98} label={`Sommeil, ${sleep ? hm(sleep.minutes) : 'à noter'}. Ouvrir`}><Glass style={{ padding: 18 }}>
          <Head icon="moon" title="Sommeil" />
          <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>{sleep ? <Roll text={hm(sleep.minutes)} size={42} /> : <T v="sub" style={{ lineHeight: 48 }}>Noter ma nuit</T>}{sleep?.bed && sleep.wake ? <T v="small" style={{ marginBottom: 9 }}>{sleep.bed} – {sleep.wake}</T> : null}</Row>
          <View style={{ height: 8, borderRadius: 8, backgroundColor: 'rgba(95,116,190,0.14)', marginTop: 8 }}>{n1 > n0 ? <View style={{ position: 'absolute', left: `${n0 * 100}%`, width: `${(n1 - n0) * 100}%`, top: 0, bottom: 0, borderRadius: 8, overflow: 'hidden' }}><LinearGradient colors={['#8FA3E3', '#C9B8E4', '#FFCBA8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} /></View> : null}</View>
        </Glass></Press>
        <Press onPress={() => nav.navigate('Water')} glow={null} scale={0.98} label={`Eau, ${water(ml, unit)}. Ouvrir`}><Glass style={{ padding: 18 }}>
          <Head icon="drop" title="Eau" />
          <Row style={{ justifyContent: 'space-between' }}><Roll text={water(ml, unit)} size={42} /><Button label={`+ ${fav.ml} ml`} height={46} onPress={pour} style={{ minWidth: 112 }} /></Row>
          <View style={{ height: 8, borderRadius: 8, backgroundColor: 'rgba(95,159,216,0.16)', marginTop: 8 }}><LinearGradient colors={['#BFE0F8', '#5F9FD8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 8, width: `${Math.min(100, (ml / full) * 100)}%` }} /></View>
        </Glass></Press>
        <Press onPress={() => nav.navigate('Face')} glow={null} scale={0.98} label="Visage. Ouvrir"><Glass style={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10 }}>
          <Head icon="face" title="Visage" />
          <Row style={{ gap: 10 }}>{(['am', 'pm'] as const).map((slot) => { const st = slotState(d, today, slot); return <Press key={slot} onPress={() => face(slot)} role="checkbox" state={{ checked: st.complete }} label={`Routine du ${SLOT[slot].toLowerCase()}, ${st.done} sur ${st.total}`} style={{ flex: 1, height: 50, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 11 }}><Check on={st.complete} size={24} /><T style={{ color: C.ink }}>{SLOT[slot]}</T><T v="small">{st.total ? `${st.done}/${st.total}` : ''}</T></Press>; })}</Row>
        </Glass></Press>
      </View>
    </Screen>
  );
}
