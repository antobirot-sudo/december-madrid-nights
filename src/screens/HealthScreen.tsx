import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSharedValue } from 'react-native-reanimated';
import { C } from '../theme';
import { useNav } from '../nav';
import { useStore } from '../store';
import { favContainer, hm, water } from '../lib/format';
import { sleepOf, waterGoal, waterOf } from '../lib/nival';
import { SLOT, Slot, slotState } from '../lib/routine';
import { dateKey, toMin } from '../lib/time';
import { haptic } from '../lib/haptics';
import { FaceOrbit } from '../instruments/FaceOrbit';
import { SleepDial } from '../instruments/SleepDial';
import { WaterOrb } from '../instruments/WaterOrb';
import { Check, Chip, Line, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { useNavSpace } from '../ui/NavBar';
import { Screen, useData, useSource } from '../ui/Screen';

/** Une catégorie : l’instrument à gauche, la valeur à droite. Toucher ouvre le détail, l’instrument s’agrandit. */
function Block({ art, title, children, onOpen, label, last, size, src }: { art: React.ReactNode; title: string; children: React.ReactNode; onOpen: () => void; label: string; last?: boolean; size: number; src: ReturnType<typeof useSource> }) {
  return (
    <>
      <Row style={{ paddingVertical: 14 }}>
        <Press onPress={onOpen} label={label} glow={null} style={{ borderRadius: size }}><View ref={src.ref} collapsable={false} style={{ width: size, height: size }}>{art}</View></Press>
        <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 8, backgroundColor: C.line, marginHorizontal: 16 }} />
        <View style={{ flex: 1 }}><Press onPress={onOpen} label={label} glow={null} scale={0.985}><Row style={{ justifyContent: 'space-between' }}><T style={{ fontSize: 18 }}>{title}</T><Icon name="chevron" size={22} color={C.blue} /></Row></Press>{children}</View>
      </Row>
      {!last && <Line />}
    </>
  );
}
export default function HealthScreen() {
  const d = useData(), nav = useNav(), now = new Date(), today = dateKey(now), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), space = useNavSpace();
  const size = Math.round(Math.max(128, Math.min(width * 0.42, (height - insets.top - space - 220) / 3, 176)));
  const ml = waterOf(d, today), fav = favContainer(d), unit = d.settings.waterUnit ?? 'L', sleep = sleepOf(d, today), goal = waterGoal(d);
  const bed = useSharedValue(toMin(sleep?.bed ?? '22:30')), wake = useSharedValue(toMin(sleep?.wake ?? '07:00'));
  React.useEffect(() => { if (sleep?.bed && sleep.wake) { bed.value = toMin(sleep.bed); wake.value = toMin(sleep.wake); } }, [sleep?.bed, sleep?.wake, bed, wake]);
  const a = useSource(), b = useSource(), c = useSource(), add = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), tick = useStore((s) => s.tickSteps);
  const open = (to: 'Water' | 'Sleep' | 'Face', s: ReturnType<typeof useSource>) => { haptic.light(); s.measure((from) => nav.navigate(to, { from })); };
  const am = slotState(d, today, 'am'), pm = slotState(d, today, 'pm');
  const flip = (slot: Slot) => { const st = slot === 'am' ? am : pm; if (!st.total) return nav.navigate('RoutineEdit'); const ids = st.steps.filter((x) => st.complete || !x.done).map((x) => x.step.id); tick(today, ids, !st.complete); if (st.complete) haptic.light(); else island(`Routine du ${SLOT[slot].toLowerCase()} terminée`, { undo: () => tick(today, ids, false) }); };
  return (
    <Screen title="Santé" sub="Aujourd’hui">
      <View style={{ flex: 1, justifyContent: 'center', marginTop: 4 }}>
        <Block src={a} size={size} title="Eau" label={`Eau, ${water(ml, unit)}. Ouvrir le détail`} onOpen={() => open('Water', a)} art={<WaterOrb size={size} ml={ml} goal={goal} simple />}>
          <Roll text={water(ml, unit)} size={42} style={{ marginTop: 2 }} />
          <Chip small label={`+ ${fav.ml} ml`} style={{ alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 20 }} onPress={() => { const id = add(today, fav.ml, fav.label); island(`${water(ml + fav.ml, unit)} aujourd’hui`, { icon: 'drop', undo: () => drop(today, id) }); }} />
        </Block>
        <Block src={b} size={size} title="Sommeil" label={`Sommeil, ${sleep ? hm(sleep.minutes) : 'à noter'}. Ouvrir le détail`} onOpen={() => open('Sleep', b)} art={<SleepDial size={size} bed={bed} wake={wake} compact empty={!sleep?.bed || !sleep.wake}><Icon name="moon" size={size * 0.24} color={C.blue} stroke={1.3} /></SleepDial>}>
          {sleep ? <><Roll text={hm(sleep.minutes)} size={42} style={{ marginTop: 2 }} /><T v="sub">{sleep.bed && sleep.wake ? `${sleep.bed} – ${sleep.wake}` : 'Horaires non renseignés'}</T></> : <><T v="sub" style={{ marginTop: 6 }}>Pas encore noté</T><Chip small label="Noter ma nuit" style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() => open('Sleep', b)} /></>}
        </Block>
        <Block src={c} last size={size} title="Visage" label={`Visage, matin ${am.done} sur ${am.total}, soir ${pm.done} sur ${pm.total}. Ouvrir le détail`} onOpen={() => open('Face', c)} art={<FaceOrbit size={size} compact am={am.steps.map((x) => x.done)} pm={pm.steps.map((x) => x.done)} focus={now.getHours() < 15 ? 'am' : 'pm'} />}>
          <View style={{ gap: 8, marginTop: 10 }}>{(['am', 'pm'] as const).map((s) => { const st = s === 'am' ? am : pm; return <Press key={s} onPress={() => flip(s)} role="checkbox" state={{ checked: st.complete }} label={`Routine du ${SLOT[s].toLowerCase()}, ${st.done} sur ${st.total}`} hitSlop={3} style={{ alignSelf: 'flex-start', minWidth: 138, height: 44, borderRadius: 44, backgroundColor: C.ice, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 11 }}><T>{SLOT[s]}{st.done > 0 && !st.complete ? ` ${st.done}/${st.total}` : ''}</T><Check on={st.complete} size={22} /></Press>; })}</View>
        </Block>
      </View>
    </Screen>
  );
}
