import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, useTone } from '../theme';
import { RootParams, useNav } from '../nav';
import { isReduced } from '../motion';
import { useStore } from '../store';
import { clockOf, dayLabel, favContainer, water } from '../lib/format';
import { gapOf, lastDays, previous, series, summary } from '../lib/analysis';
import { waterGoal, waterOf } from '../lib/nival';
import { addDays, atTime, dateKey, fromMin, nowMin, parseKey, uid } from '../lib/time';
import { haptic } from '../lib/haptics';
import { WaterContainer, WaterEntry } from '../types';
import { Chart } from '../instruments/Chart';
import { Tumbler, WaterGauge } from '../instruments/Water';
import { BtnState, Button, Chip, Empty, Field, IconButton, Item, Press, Row, Section, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { TimeSheet } from '../ui/pickers';
import { Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';
import { DayArrows } from './DayScreen';

const ml = (t: string) => { const v = Math.round(Number(t.replace(',', '.')) || 0); return v > 0 && v <= 5000 ? v : 0; };

export default function WaterScreen() {
  const d = useData(), nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Water'>>(), { height } = useWindowDimensions(), now = new Date(), today = dateKey(now);
  const [day, setDay] = useState(params?.date ?? today), [edit, setEdit] = useState<WaterEntry | null>(null), [amount, setAmount] = useState(''), [time, setTime] = useState(false);
  const add = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), change = useStore((s) => s.editWaterEntry), restore = useStore((s) => s.restoreWaterEntry);
  const total = waterOf(d, day), goal = waterGoal(d), unit = d.settings.waterUnit ?? 'L', fav = favContainer(d), log = d.waterLog[day] ?? [], known = log.reduce((a, e) => a + e.ml, 0);
  useEffect(() => { if (edit) setAmount(String(edit.ml)); }, [edit]);
  const pour = () => { const id = add(day, fav.ml, fav.label, day === today ? undefined : atTime(parseKey(day), '12:00').toISOString()); island(`+ ${fav.ml} ml`, { icon: 'drop', feel: 'light', undo: () => drop(day, id) }); };
  const del = (e: WaterEntry) => { drop(day, e.id); setEdit(null); island('Ajout supprimé', { icon: 'trash', feel: 'remove', undo: () => restore(day, e) }); };
  const p = lastDays(now, 14), pts = useMemo(() => series(d, 'water', p).points, [d.hydration, today]), sum = summary(d, lastDays(now, 7)), old = summary(d, previous(lastDays(now, 7))), gap = gapOf(sum.water.avg, old.water.avg, sum.water.n, old.water.n, 3); // eslint-disable-line react-hooks/exhaustive-deps
  const tall = Math.round(Math.max(270, Math.min(420, height * 0.44)));
  return (
    <Screen back scene="water" tone="aube" line={0.37} tall={0.94} fadeFrom={0.66} title="Hydratation" sub={dayLabel(day)} right={<DayArrows day={day} onDay={setDay} />}>
      <Row style={{ alignItems: 'flex-start', marginTop: 14, height: tall }}>
        <View style={{ flex: 1 }}><Roll text={water(total, unit)} size={unit === 'ml' ? 50 : 62} /><T v="small" style={{ fontSize: 15, marginTop: 2 }}>{goal ? (total >= goal ? `Objectif de ${water(goal, unit)} atteint` : `Encore ${water(goal - total, unit)} sur ${water(goal, unit)}`) : day === today ? 'bus aujourd’hui' : 'bus ce jour-là'}</T></View>
        <WaterGauge ml={total} goal={goal} height={tall} />
      </Row>
      <Row style={{ gap: 12, marginTop: 14 }}><Button label={`+ ${fav.ml} ml`} icon="drop" onPress={pour} style={{ flex: 1 }} /><IconButton name="plus" label="Autre quantité" size={58} icon={24} onPress={() => nav.navigate('WaterAdd', { date: day })} /></Row>
      <Section title={day === today ? 'Derniers verres' : 'Verres de la journée'}>
        {log.length === 0 && !total ? <Empty title="Rien de noté" /> : <>{[...log].reverse().map((e, i) => <Item key={e.id} icon="drop" title={clockOf(e.at)} sub={e.label} value={`${e.ml} ml`} last={i === log.length - 1} onPress={() => setEdit(e)} />)}{total - known > 0 && <T v="small" style={{ marginTop: 8 }}>{total - known} ml notés sans horaire.</T>}</>}
      </Section>
      <Section title="14 derniers jours" right={<T v="small">{sum.water.avg ? `Moyenne 7 j : ${water(sum.water.avg, unit)}` : ''}</T>}>
        <Chart points={pts} kind="glass" goal={goal} format={(v) => water(v, unit)} height={130} caption="par jour" label="Eau par jour" missing="Rien de noté" />
        {gap !== null && Math.abs(gap) >= 50 && <T v="small" style={{ marginTop: 6 }}>{gap > 0 ? '+' : '−'}{water(Math.abs(gap), unit)} par jour par rapport aux 7 jours d’avant.</T>}
      </Section>
      <Sheet visible={!!edit && !time} onClose={() => setEdit(null)} title="Modifier" footer={<View style={{ gap: 4 }}><Button label="Enregistrer" disabled={!ml(amount)} onPress={() => { change(day, edit!.id, { ml: ml(amount), at: edit!.at }); setEdit(null); island('Modification enregistrée'); }} /><Button kind="plain" height={48} label="Supprimer" onPress={() => del(edit!)} /></View>}>
        {edit && <><Item title="Heure" value={clockOf(edit.at)} onPress={() => setTime(true)} last /><T v="caps" style={{ marginTop: 8, marginBottom: 8 }}>Quantité (ml)</T><Field value={amount} onChangeText={setAmount} keyboardType="number-pad" accessibilityLabel="Quantité en millilitres" /><Row style={{ gap: 8, marginTop: 10 }}>{[150, 250, 330, 500].map((v) => <Chip small key={v} label={String(v)} on={amount === String(v)} onPress={() => setAmount(String(v))} style={{ flex: 1, paddingHorizontal: 4 }} />)}</Row></>}
      </Sheet>
      <TimeSheet visible={time} onClose={() => setTime(false)} title="Heure" value={edit ? clockOf(edit.at) : '12:00'} onPick={(t) => edit && setEdit({ ...edit, at: atTime(parseKey(day), t).toISOString() })} />
    </Screen>
  );
}

/** Ajout personnalisé : le niveau du verre suit exactement la quantité. */
export function WaterAddScreen() {
  const d = useData(), nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'WaterAdd'>>(), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), today = dateKey(new Date()), day = params?.date ?? today, fav = favContainer(d);
  const [v, setV] = useState(fav.ml), [at, setAt] = useState(day === today ? fromMin(nowMin()) : '12:00'), [time, setTime] = useState(false), [box, setBox] = useState<WaterContainer | null>(null), [state, setState] = useState<BtnState>('idle');
  const add = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), setBoxes = useStore((s) => s.setContainers), set = useStore((s) => s.setSettings), max = v > 500 ? (v > 1000 ? Math.ceil(v / 500) * 500 : 1000) : 500;
  const step = (n: number) => { haptic.step(); setV(Math.max(10, Math.min(3000, Math.round((v + n) / 10) * 10))); };
  const save = () => { if (state !== 'idle') return; setState('success'); const id = add(day, v, d.containers.find((c) => c.ml === v)?.label, atTime(parseKey(day), at).toISOString()); setTimeout(() => { nav.goBack(); island(`+ ${v} ml`, { icon: 'drop', undo: () => drop(day, id) }); }, isReduced() ? 0 : 560); };
  const H = Math.round(Math.max(230, Math.min(380, height - insets.top - insets.bottom - 448)));
  return (
    <Screen back nav={false} gear={false} scene="water" tone="aube" line={0.37} tall={0.96} fadeFrom={0.7} title="Ajouter de l’eau" sub={dayLabel(day)}>
      <View style={{ alignItems: 'center', marginTop: 6 }}><Roll text={`${v} ml`} size={60} /></View>
      <View style={{ marginHorizontal: -22 }}><Tumbler ml={v} max={max} width={width} height={H} onDrag={setV} /></View>
      <Row style={{ justifyContent: 'center', gap: 22, marginTop: 4 }}><IconButton name="minus" label="Moins 10 millilitres" size={58} icon={24} onPress={() => step(-10)} /><Press onPress={() => setTime(true)} label={`Heure ${at}. Modifier`} style={{ height: 50, borderRadius: 50, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="clock" size={18} /><T v="strong">{at}</T></Press><IconButton name="plus" label="Plus 10 millilitres" size={58} icon={24} onPress={() => step(10)} /></Row>
      <Row style={{ gap: 8, marginTop: 18, flexWrap: 'wrap' }}>{d.containers.slice(0, 7).map((c) => <Chip key={c.id} small label={String(c.ml)} on={c.ml === v} onPress={() => setV(c.ml)} onLongPress={() => setBox(c)} style={{ flexGrow: 1, minWidth: 58, paddingHorizontal: 8 }} />)}<Chip small label="+" onPress={() => setBox({ id: uid(), label: '', ml: v })} style={{ width: 46, paddingHorizontal: 0 }} /></Row>
      <View style={{ flex: 1, minHeight: 14 }} />
      <Button label="Ajouter" state={state} onPress={save} />
      <TimeSheet visible={time} onClose={() => setTime(false)} title="Heure" value={at} onPick={setAt} />
      <BoxSheet box={box} isNew={!!box && !d.containers.some((c) => c.id === box.id)} fav={fav.id} onClose={() => setBox(null)} onSave={(c, main) => { setBoxes(d.containers.some((x) => x.id === c.id) ? d.containers.map((x) => (x.id === c.id ? c : x)) : [...d.containers, c].sort((a, b) => a.ml - b.ml)); if (main) set({ favContainer: c.id }); setBox(null); setV(c.ml); }} onDelete={(id) => { setBoxes(d.containers.filter((c) => c.id !== id)); setBox(null); }} />
    </Screen>
  );
}
export function BoxSheet({ box, isNew, fav, onClose, onSave, onDelete }: { box: WaterContainer | null; isNew: boolean; fav: string; onClose: () => void; onSave: (c: WaterContainer, main: boolean) => void; onDelete: (id: string) => void }) {
  const [label, setLabel] = useState(''), [v, setV] = useState('');
  useEffect(() => { if (box) { setLabel(box.label); setV(String(box.ml)); } }, [box]);
  const ok = !!label.trim() && !!ml(v), c = box ? { id: box.id, label: label.trim(), ml: ml(v) } : null;
  return (
    <Sheet visible={!!box} onClose={onClose} title={isNew ? 'Nouveau contenant' : 'Contenant'} footer={<View style={{ gap: 4 }}><Button label="Enregistrer" disabled={!ok} onPress={() => onSave(c!, false)} />{box && box.id !== fav && <Button kind="soft" icon="star" height={50} label="En faire le bouton principal" disabled={!ok} onPress={() => onSave(c!, true)} />}{!isNew && box && box.id !== fav && <Button kind="plain" height={46} label="Supprimer" onPress={() => onDelete(box.id)} />}</View>}>
      <T v="caps" style={{ marginBottom: 8 }}>Nom</T><Field value={label} onChangeText={setLabel} placeholder="Gourde de sport" maxLength={24} accessibilityLabel="Nom du contenant" />
      <T v="caps" style={{ marginTop: 16, marginBottom: 8 }}>Contenance (ml)</T><Field value={v} onChangeText={setV} keyboardType="number-pad" accessibilityLabel="Contenance en millilitres" />
    </Sheet>
  );
}
