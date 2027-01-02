import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import Animated from 'react-native-reanimated';
import { C } from '../theme';
import { RootParams } from '../nav';
import { useStore } from '../store';
import { clockOf, dayLabel, favContainer, water } from '../lib/format';
import { gapOf, lastDays, previous, series, summary } from '../lib/analysis';
import { waterGoal, waterOf } from '../lib/nival';
import { addDays, atTime, dateKey, parseKey, uid } from '../lib/time';
import { WaterContainer, WaterEntry } from '../types';
import { Chart } from '../instruments/Chart';
import { WaterOrb } from '../instruments/WaterOrb';
import { Arrows, Button, Chip, Empty, Field, IconButton, Item, Press, Row, Section, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { TimeSheet } from '../ui/pickers';
import { Sheet } from '../ui/Sheet';
import { Screen, useData, useHero } from '../ui/Screen';

/** Flèches jour précédent / suivant, communes à l’eau, au sommeil et au visage. */
export function DayArrows({ day, onDay }: { day: string; onDay: (k: string) => void }) {
  const today = dateKey(new Date()), go = (n: number) => { const k = dateKey(addDays(parseKey(day), n)); if (k <= today) onDay(k); };
  return <Arrows back="Jour précédent" next="Jour suivant" onBack={() => go(-1)} onNext={day < today ? () => go(1) : undefined} />;
}
const ml = (t: string) => { const v = Math.round(Number(t.replace(',', '.')) || 0); return v > 0 && v <= 5000 ? v : 0; };

export default function WaterScreen() {
  const d = useData(), { params } = useRoute<RouteProp<RootParams, 'Water'>>(), { width, height } = useWindowDimensions(), hero = useHero(params?.from), now = new Date(), today = dateKey(now);
  const [day, setDay] = useState(params?.date ?? today), [more, setMore] = useState(false), [edit, setEdit] = useState<WaterEntry | null>(null), [amount, setAmount] = useState(''), [time, setTime] = useState(false), [box, setBox] = useState<WaterContainer | null>(null);
  const add = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), change = useStore((s) => s.editWaterEntry), restore = useStore((s) => s.restoreWaterEntry), setBoxes = useStore((s) => s.setContainers), set = useStore((s) => s.setSettings);
  const total = waterOf(d, day), goal = waterGoal(d), unit = d.settings.waterUnit ?? 'L', fav = favContainer(d), log = d.waterLog[day] ?? [], known = log.reduce((a, e) => a + e.ml, 0);
  useEffect(() => { if (edit) setAmount(String(edit.ml)); }, [edit]);
  const pour = (v: number, label?: string) => { const id = add(day, v, label, day === today ? undefined : atTime(parseKey(day), '12:00').toISOString()); island(`+ ${v} ml`, { icon: 'drop', undo: () => drop(day, id) }); };
  const del = (e: WaterEntry) => { drop(day, e.id); setEdit(null); island('Ajout supprimé', { icon: 'trash', feel: 'light', undo: () => restore(day, e) }); };
  const p = lastDays(now, 14), pts = useMemo(() => series(d, 'water', p).points, [d.hydration, today]), sum = summary(d, lastDays(now, 7)), old = summary(d, previous(lastDays(now, 7))), gap = gapOf(sum.water.avg, old.water.avg, sum.water.n, old.water.n, 3); // eslint-disable-line react-hooks/exhaustive-deps
  const size = Math.round(Math.max(250, Math.min(width - 24, height * 0.44, 372)));
  return (
    <Screen back={hero.close} title="Hydratation" sub={dayLabel(day)} right={<DayArrows day={day} onDay={setDay} />}>
      <View style={{ alignItems: 'center', marginHorizontal: -14 }} ref={hero.ref} onLayout={hero.onLayout} collapsable={false}><Animated.View style={hero.hero}><WaterOrb size={size} ml={total} goal={goal}><T v="caps">Eau</T><Roll text={water(total, unit)} size={size * (unit === 'ml' ? 0.13 : 0.165)} bg="#FFFFFF" /></WaterOrb></Animated.View></View>
      <Animated.View style={hero.rest}>
        {goal ? <T v="small" style={{ textAlign: 'center', marginBottom: 10, fontSize: 15 }}>{total >= goal ? `Objectif de ${water(goal, unit)} atteint` : `Encore ${water(goal - total, unit)} pour ton objectif de ${water(goal, unit)}`}</T> : <View style={{ height: 6 }} />}
        <Row style={{ gap: 14, justifyContent: 'center' }}><Button label={`+ ${fav.ml} ml`} onPress={() => pour(fav.ml, fav.label)} style={{ flex: 1, maxWidth: 250 }} /><IconButton name="more" label="Autres quantités" size={58} icon={26} onPress={() => setMore(true)} /></Row>
        <Section title={day === today ? 'Derniers verres' : 'Verres de la journée'}>
          {log.length === 0 && !total ? <Empty title="Rien de noté" /> : <View style={{ gap: 10 }}>
            {[...log].reverse().map((e) => <Press key={e.id} onPress={() => setEdit(e)} label={`${clockOf(e.at)}, ${e.ml} millilitres. Modifier`} style={{ height: 50, borderRadius: 50, backgroundColor: C.ice, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 }}><T style={{ flex: 1 }}>{clockOf(e.at)}</T><T style={{ width: 92, textAlign: 'right', marginRight: 24 }}>{e.ml} ml</T><Icon name="pencil" size={20} color={C.second} /></Press>)}
            {total - known > 0 && <T v="small">{total - known} ml notés sans horaire.</T>}
          </View>}
        </Section>
        <Section title="14 derniers jours" right={<T v="small">{sum.water.avg ? `Moyenne 7 j : ${water(sum.water.avg, unit)}` : ''}</T>}>
          <Chart points={pts} kind="bars" goal={goal} format={(v) => water(v, unit)} height={120} caption="par jour" label="Eau par jour" />
          {gap !== null && Math.abs(gap) >= 50 && <T v="small" style={{ marginTop: 6 }}>{gap > 0 ? '+' : '−'}{water(Math.abs(gap), unit)} par jour par rapport aux 7 jours d’avant.</T>}
        </Section>
      </Animated.View>

      <Sheet visible={more && !box} onClose={() => setMore(false)} title="Ajouter de l’eau">
        <Row style={{ flexWrap: 'wrap', gap: 10 }}>{d.containers.map((c) => <Press key={c.id} onPress={() => { pour(c.ml, c.label); setMore(false); }} onLongPress={() => setBox(c)} label={`${c.label}, ${c.ml} millilitres`} hint="Appui long pour modifier" style={{ width: '47%', flexGrow: 1, borderRadius: 22, backgroundColor: C.ice, padding: 16 }}><Row style={{ justifyContent: 'space-between' }}><T v="small">{c.label}</T>{c.id === fav.id && <Icon name="star" size={15} color={C.blue} fill={C.blue} />}</Row><T v="num" style={{ fontSize: 25, lineHeight: 34 }}>{c.ml} ml</T></Press>)}</Row>
        <Row style={{ gap: 10, marginTop: 16 }}><Field value={amount} onChangeText={setAmount} placeholder="Autre quantité, en ml" keyboardType="number-pad" accessibilityLabel="Quantité en millilitres" style={{ flex: 1 }} /><Button label="Ajouter" height={52} disabled={!ml(amount)} onPress={() => { pour(ml(amount)); setAmount(''); setMore(false); }} /></Row>
        <Item title="Nouveau contenant" right={<Icon name="plus" size={20} />} onPress={() => setBox({ id: uid(), label: '', ml: 400 })} />
        <T v="small" style={{ paddingBottom: 6 }}>Appui long sur un contenant pour le modifier ou en faire le bouton principal.</T>
      </Sheet>
      <BoxSheet box={box} isNew={!!box && !d.containers.some((c) => c.id === box.id)} fav={fav.id} onClose={() => setBox(null)} onSave={(c, main) => { setBoxes(d.containers.some((x) => x.id === c.id) ? d.containers.map((x) => (x.id === c.id ? c : x)) : [...d.containers, c].sort((a, b) => a.ml - b.ml)); if (main) set({ favContainer: c.id }); setBox(null); }} onDelete={(id) => { setBoxes(d.containers.filter((c) => c.id !== id)); setBox(null); }} />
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
