import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { add as ask } from '../add/Add';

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
      <Row style={{ gap: 12, marginTop: 14 }}><Button label={`+ ${fav.ml} ml`} icon="drop" onPress={pour} style={{ flex: 1 }} /><IconButton name="plus" label="Autre quantité" size={58} icon={24} onPress={() => ask('water', { date: day })} /></Row>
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
