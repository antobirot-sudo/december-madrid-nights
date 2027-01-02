import React, { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { RootParams, useNav } from '../nav';
import { useStore } from '../store';
import { dayLabel } from '../lib/format';
import { EVERY, SLOT, Slot, regularity, slotState } from '../lib/routine';
import { DAY_SHORT, dateKey, uid } from '../lib/time';
import { haptic } from '../lib/haptics';
import { RoutineStep, Weekday } from '../types';
import { FaceOrbit } from '../instruments/FaceOrbit';
import { Button, Check, Chip, Empty, Field, IconButton, Press, Row, Section, Segmented, T, Toggle } from '../ui/base';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { useNavSpace } from '../ui/NavBar';
import { Confirm, Sheet } from '../ui/Sheet';
import { Screen, useData, useHero } from '../ui/Screen';
import { DayArrows } from './WaterScreen';

export const daysText = (d: Weekday[]) => (d.length === 7 ? 'Tous les jours' : d.length === 0 ? 'Jamais' : [...d].sort().map((x) => ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'][x]).join(', '));

export default function FaceScreen() {
  const d = useData(), nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Face'>>(), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), space = useNavSpace(), hero = useHero(params?.from), now = new Date(), today = dateKey(now);
  const [day, setDay] = useState(today), [slot, setSlot] = useState<Slot>(now.getHours() < 15 ? 'am' : 'pm'), tick = useStore((s) => s.tickSteps);
  const am = slotState(d, day, 'am'), pm = slotState(d, day, 'pm'), cur = slot === 'am' ? am : pm, reg = regularity(d, now, 30);
  const flip = (id: string, on: boolean) => { tick(day, [id], on); if (on && cur.done + 1 === cur.total) island(`Routine du ${SLOT[slot].toLowerCase()} terminée`); else haptic.light(); };
  const all = () => { const ids = cur.steps.filter((s) => !s.done).map((s) => s.step.id); tick(day, ids, true); island(`Routine du ${SLOT[slot].toLowerCase()} terminée`, { undo: () => tick(day, ids, false) }); };
  return (
    <Screen back={hero.close} title="Visage" sub={dayLabel(day)} right={<DayArrows day={day} onDay={setDay} />}>
      <View style={{ alignItems: 'center', marginTop: 6 }} ref={hero.ref} onLayout={hero.onLayout} collapsable={false}><Animated.View style={hero.hero}><FaceOrbit size={Math.round(Math.max(210, Math.min(width - 72, height - insets.top - space - 444, 296)))} am={am.steps.map((s) => s.done)} pm={pm.steps.map((s) => s.done)} focus={slot} /></Animated.View></View>
      <Animated.View style={hero.rest}>
        <Segmented value={slot} onChange={setSlot} options={[{ key: 'am', label: 'Matin' }, { key: 'pm', label: 'Soir' }]} style={{ marginTop: 14 }} />
        <View style={{ marginTop: 8 }}>
          {cur.steps.length === 0 ? <Empty title="Aucun geste prévu" text="Ajoute ceux que tu fais vraiment, dans l’ordre qui te convient." /> : cur.steps.map(({ step, done }, i) => (
            <Press key={step.id} onPress={() => flip(step.id, !done)} role="checkbox" state={{ checked: done }} label={step.name} scale={0.985} style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: i < cur.steps.length - 1 ? 1 : 0, borderBottomColor: C.line }}><Check on={done} size={27} /><T style={{ flex: 1, fontSize: 17, color: done ? C.second : C.ink }}>{step.name}</T></Press>
          ))}
        </View>
        {cur.total > 0 && <Button label={cur.complete ? 'Terminé' : 'Tout cocher'} disabled={cur.complete} onPress={all} style={{ marginTop: 12 }} />}
        <Button kind="plain" height={50} icon="pencil" label="Modifier mes gestes" onPress={() => nav.navigate('RoutineEdit')} style={{ marginTop: 4 }} />
        <Section title="30 derniers jours">
          {(['am', 'pm'] as const).map((s) => <Row key={s} style={{ marginTop: 10 }}><T v="small" style={{ width: 52 }}>{SLOT[s]}</T><Row style={{ flex: 1, justifyContent: 'space-between' }}>{reg.days.map((x) => { const v = x[s]; return <View key={x.key} style={{ width: 7, height: 7, borderRadius: 7, backgroundColor: v === null ? 'transparent' : v === 1 ? C.blue : C.steel, borderWidth: v === null ? 1 : 0, borderColor: C.mist, opacity: v !== null && v < 1 ? 0.35 + v * 0.5 : 1 }} />; })}</Row></Row>)}
          <T v="small" style={{ marginTop: 12 }}>{reg.logged ? `${reg.am} matin${reg.am > 1 ? 's' : ''} et ${reg.pm} soir${reg.pm > 1 ? 's' : ''} complets. Un cercle vide signifie que rien n’a été noté.` : 'Ton historique apparaîtra ici dès le premier geste noté.'}</T>
        </Section>
      </Animated.View>
    </Screen>
  );
}

const IDEAS = ['Nettoyant', 'Crème hydratante', 'Protection solaire', 'Brossage des dents', 'Baume à lèvres'];
export function RoutineEditor() {
  const d = useData(), set = useStore((s) => s.setRoutine), [edit, setEdit] = useState<RoutineStep | null>(null), [name, setName] = useState(''), [ask, setAsk] = useState(false);
  useEffect(() => { if (edit) setName(edit.name); }, [edit?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const isNew = !!edit && !d.routine.some((r) => r.id === edit.id);
  const move = (s: RoutineStep, n: number) => { const same = d.routine.filter((r) => r.slot === s.slot), i = same.findIndex((r) => r.id === s.id), o = same[i + n]; if (!o) return; haptic.light(); set(d.routine.map((r) => (r.id === s.id ? o : r.id === o.id ? s : r))); };
  const save = () => { const r = { ...edit!, name: name.trim() }; set(isNew ? [...d.routine, r] : d.routine.map((x) => (x.id === r.id ? r : x))); setEdit(null); haptic.success(); };
  return (
    <>
      {(['am', 'pm'] as const).map((slot) => { const list = d.routine.filter((r) => r.slot === slot); return (
        <Section key={slot} title={SLOT[slot]} right={<Press onPress={() => setEdit({ id: uid(), name: '', slot, days: [...EVERY], active: true })} label={`Ajouter un geste du ${SLOT[slot].toLowerCase()}`} hitSlop={10} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', height: 34, paddingHorizontal: 6, borderRadius: 12 }}><Icon name="plus" size={18} color={C.blue} /><T v="small" style={{ color: C.blue }}>Ajouter</T></Press>}>
          {list.length === 0 && <T v="small" style={{ paddingVertical: 10 }}>Aucun geste.</T>}
          {list.map((r, i) => <Row key={r.id} style={{ minHeight: 62, borderBottomWidth: i < list.length - 1 ? 1 : 0, borderBottomColor: C.line, gap: 2 }}>
            <View style={{ opacity: i ? 1 : 0.25 }}><IconButton name="up" label={`Monter ${r.name}`} bg="transparent" size={34} icon={17} onPress={() => move(r, -1)} /></View><View style={{ opacity: i < list.length - 1 ? 1 : 0.25 }}><IconButton name="down" label={`Descendre ${r.name}`} bg="transparent" size={34} icon={17} onPress={() => move(r, 1)} /></View>
            <Press onPress={() => setEdit(r)} label={`Modifier ${r.name}`} style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 12 }}><T style={{ color: r.active ? C.ink : C.steel }}>{r.name}</T><T v="small">{daysText(r.days)}</T></Press>
            <Toggle value={r.active} label={`${r.name} actif`} onChange={(active) => set(d.routine.map((x) => (x.id === r.id ? { ...x, active } : x)))} />
          </Row>)}
        </Section>); })}
      <Sheet visible={!!edit && !ask} onClose={() => setEdit(null)} title={isNew ? 'Nouveau geste' : 'Modifier le geste'} footer={<View style={{ gap: 4 }}><Button label="Enregistrer" disabled={!name.trim() || !edit?.days.length} onPress={save} />{!isNew && <Button kind="plain" height={46} label="Supprimer" onPress={() => setAsk(true)} />}</View>}>
        {edit && <>
          <Field value={name} onChangeText={setName} placeholder="Nom du geste" maxLength={40} accessibilityLabel="Nom du geste" />
          {isNew && <Row style={{ flexWrap: 'wrap', gap: 8, marginTop: 10 }}>{IDEAS.map((x) => <Chip key={x} small label={x} on={name === x} onPress={() => setName(x)} />)}</Row>}
          <T v="caps" style={{ marginTop: 18, marginBottom: 8 }}>Moment</T><Segmented value={edit.slot} onChange={(slot) => setEdit({ ...edit, slot })} options={[{ key: 'am', label: 'Matin' }, { key: 'pm', label: 'Soir' }]} />
          <Row style={{ justifyContent: 'space-between', marginTop: 18, marginBottom: 8 }}><T v="caps">Jours</T><T v="small">{daysText(edit.days)}</T></Row>
          <Row style={{ justifyContent: 'space-between' }}>{DAY_SHORT.map((l, i) => { const on = edit.days.includes(i as Weekday); return <Press key={i} onPress={() => { haptic.light(); setEdit({ ...edit, days: on ? edit.days.filter((x) => x !== i) : [...edit.days, i as Weekday] }); }} role="checkbox" state={{ checked: on }} label={['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][i]} scale={0.92} hitSlop={2} style={{ width: 44, height: 44, borderRadius: 44, backgroundColor: on ? C.night : C.ice, alignItems: 'center', justifyContent: 'center' }}><T style={{ color: on ? C.white : C.ink }}>{l}</T></Press>; })}</Row>
        </>}
      </Sheet>
      <Confirm visible={ask} title="Supprimer ce geste ?" text="Il disparaît de ta routine. Les jours déjà notés gardent leur total. Tu peux aussi simplement le désactiver." action="Supprimer" onClose={() => setAsk(false)} onConfirm={() => { set(d.routine.filter((r) => r.id !== edit!.id)); setAsk(false); setEdit(null); }} />
    </>
  );
}
export function RoutineEditScreen() { return <Screen back gear={false} title="Mes gestes" sub="Ordre, jours et activation"><RoutineEditor /></Screen>; }
