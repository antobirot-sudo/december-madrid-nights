/* Records : performances suivies, meilleure valeur, progression et relevés. */
import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { RouteProp, useRoute } from '@react-navigation/native';
import { C } from '../theme';
import { RootParams, useNav } from '../nav';
import { useStore } from '../store';
import { dayLabel, fullDay, shortDay } from '../lib/format';
import { KINDS, Mark, MarkKind, Point, isBest, isTime, kindOf, markOf, marks, num, showValue } from '../lib/analysis';
import { isReduced } from '../motion';
import { PEAK } from '../art/scenes';
import { Flag } from '../instruments/Flag';
import { dateKey, parseKey } from '../lib/time';
import { RecordDef, RecordEntry } from '../types';
import { Chart, Spark } from '../instruments/Chart';
import { Button, Chip, Empty, Field, Glass, IconButton, Item, Press, Row, Section, Segmented, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { DateSheet } from '../ui/pickers';
import { Confirm, Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';

const IDEAS: { name: string; kind: MarkKind; unit?: string }[] = [{ name: 'Tractions', kind: 'reps' }, { name: 'Pompes', kind: 'reps' }, { name: 'Développé couché', kind: 'load' }, { name: 'Squat', kind: 'load' }, { name: 'Dips', kind: 'reps' }, { name: 'Planche', kind: 'duration' }, { name: '5 km', kind: 'time' }, { name: '10 km', kind: 'time' }, { name: 'Natation', kind: 'distance', unit: 'm' }];
const n = (t: string) => Number(t.replace(',', '.')) || 0;

export function MarkForm({ visible, onClose, onDone, def }: { visible: boolean; onClose: () => void; onDone: (id: string) => void; def?: RecordDef }) {
  const d = useData(), add = useStore((s) => s.addRecordDef), upd = useStore((s) => s.updateRecordDef), lock = !!def && d.recordEntries.some((e) => e.recId === def.id);
  const [name, setName] = useState(''), [kind, setKind] = useState<MarkKind>('reps'), [unit, setUnit] = useState(''), [better, setBetter] = useState<'up' | 'down'>('up');
  useEffect(() => { if (!visible) return; setName(def?.name ?? ''); setKind(def ? kindOf(def) : 'reps'); setUnit(def?.unit ?? ''); setBetter(def?.better ?? 'up'); }, [visible, def]);
  const u = kind === 'reps' ? 'rép.' : kind === 'load' ? (unit === 'lb' || unit === 'kg' ? unit : d.settings.loadUnit ?? 'kg') : kind === 'duration' || kind === 'time' ? 's' : kind === 'distance' ? (unit === 'km' ? 'km' : 'm') : unit.trim();
  const save = () => { const v = { name: name.trim(), ...(lock ? {} : { unit: u, better: kind === 'time' ? ('down' as const) : kind === 'custom' ? better : ('up' as const) }) }; if (def) { upd(def.id, v); onDone(def.id); } else onDone(add({ unit: u, better: 'up', ...v })); };
  return (
    <Sheet visible={visible} onClose={onClose} title={def ? 'Modifier l’exercice' : 'Nouvel exercice suivi'} footer={<Button label={def ? 'Enregistrer' : 'Créer'} disabled={!name.trim() || !u} onPress={save} />}>
      <Field value={name} onChangeText={setName} placeholder="Nom : Tractions, 5 km…" maxLength={40} accessibilityLabel="Nom de l’exercice" />
      {!def && <Row style={{ flexWrap: 'wrap', gap: 8, marginTop: 10 }}>{IDEAS.filter((x) => !d.recordDefs.some((r) => r.name.toLowerCase() === x.name.toLowerCase())).map((x) => <Chip key={x.name} small label={x.name} on={name === x.name} onPress={() => { setName(x.name); setKind(x.kind); setUnit(x.unit ?? ''); }} />)}</Row>}
      {lock ? <T v="small" style={{ marginTop: 16 }}>Le type de mesure ne change plus une fois la première valeur notée : les comparaisons resteraient fausses.</T> : <>
        <T v="caps" style={{ marginTop: 20, marginBottom: 4 }}>Type de mesure</T>
        {KINDS.map((k, i) => <Item key={k.key} title={k.label} sub={k.hint} last={i === KINDS.length - 1} onPress={() => { setKind(k.key); setUnit(''); }} right={kind === k.key ? <Icon name="check" color={C.ink} stroke={2} /> : <View />} />)}
        {kind === 'load' && <Segmented value={u} onChange={setUnit} options={[{ key: 'kg', label: 'Kilogrammes' }, { key: 'lb', label: 'Livres' }]} />}
        {kind === 'distance' && <Segmented value={u} onChange={setUnit} options={[{ key: 'm', label: 'Mètres' }, { key: 'km', label: 'Kilomètres' }]} />}
        {kind === 'custom' && <><Field value={unit} onChangeText={setUnit} placeholder="Unité : cm, points, km/h…" maxLength={12} accessibilityLabel="Unité" /><Segmented value={better} onChange={setBetter} options={[{ key: 'up', label: 'Plus haut, c’est mieux' }, { key: 'down', label: 'Plus bas, c’est mieux' }]} style={{ marginTop: 10 }} /></>}
      </>}
    </Sheet>
  );
}

function EntrySheet({ def, entry, visible, onClose, before, onBest }: { def: RecordDef; entry: RecordEntry | null; visible: boolean; onClose: () => void; before: RecordEntry[]; onBest: () => void }) {
  const add = useStore((s) => s.addRecordEntry), upd = useStore((s) => s.updateRecordEntry), del = useStore((s) => s.removeRecordEntry), kind = kindOf(def), time = isTime(def.unit), today = dateKey(new Date());
  const [a, setA] = useState(''), [b, setB] = useState(''), [c, setC] = useState(''), [note, setNote] = useState(''), [cond, setCond] = useState(''), [date, setDate] = useState(today), [pick, setPick] = useState(false), last = before[before.length - 1];
  useEffect(() => {
    if (!visible) return; setDate(entry?.date ?? today); setNote(entry?.note ?? ''); setCond(entry?.cond ?? '');
    if (time) { const t = Math.round(entry?.value ?? 0); setA(entry ? String(Math.floor(t / 3600) || '') : ''); setB(entry ? String(Math.floor((t % 3600) / 60)) : ''); setC(entry ? String(t % 60) : ''); }
    // la charge habituelle est proposée, jamais le résultat
    else { setA(entry ? num(entry.value) : kind === 'load' && last ? num(last.value) : ''); setB(entry?.reps ? String(entry.reps) : ''); }
  }, [visible, entry]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = time ? n(a) * 3600 + n(b) * 60 + n(c) : n(a), reps = kind === 'load' && n(b) > 0 ? Math.round(n(b)) : undefined;
  const save = () => {
    const v = { value, reps, date, note: note.trim() || undefined, cond: cond.trim() || undefined };
    if (entry) { upd(entry.id, v); island('Modification enregistrée'); } else {
      const best = isBest(def, before, v), id = add({ recId: def.id, ...v });
      island(best ? 'Nouveau record' : 'Relevé enregistré', { icon: best ? 'flag' : 'check', feel: best ? 'double' : 'success', undo: () => del(id) }); if (best) setTimeout(onBest, 260);
    }
    onClose();
  };
  const In = (label: string, v: string, set: (t: string) => void, int = true, focus = false) => <View style={{ flex: 1 }}><T v="caps" style={{ marginBottom: 8 }}>{label}</T><Field value={v} onChangeText={(t) => set(t.replace(int ? /\D/g : /[^\d.,]/g, ''))} keyboardType={int ? 'number-pad' : 'decimal-pad'} selectTextOnFocus autoFocus={focus} accessibilityLabel={label} style={{ fontSize: 24, height: 62, textAlign: 'center', paddingHorizontal: 6 }} /></View>;
  return (
    <>
      <Sheet visible={visible && !pick} onClose={onClose} title={entry ? 'Modifier le relevé' : 'Nouveau relevé'} sub={def.name} footer={<View style={{ gap: 4 }}><Button label="Enregistrer" disabled={!(value > 0)} onPress={save} />{entry && <Button kind="plain" height={46} label="Supprimer" onPress={() => { del(entry.id); onClose(); island('Relevé supprimé', { icon: 'trash', feel: 'remove', undo: () => add({ recId: def.id, value: entry.value, reps: entry.reps, date: entry.date, note: entry.note, cond: entry.cond }) }); }} />}</View>}>
        <Row style={{ gap: 10, marginTop: 4 }}>{time ? <>{kind === 'time' && In('Heures', a, setA)}{In('Minutes', b, setB, true, !entry)}{In('Secondes', c, setC)}</> : kind === 'load' ? <>{In(`Charge (${def.unit})`, a, setA, false)}{In('Répétitions', b, setB, true, !entry)}</> : In(kind === 'reps' ? 'Répétitions' : def.unit, a, setA, kind === 'reps', !entry)}</Row>
        {last && !entry && <T v="small" style={{ marginTop: 10 }}>Dernière fois : {showValue(def, last)}, le {shortDay(last.date)}</T>}
        <Item title="Date" value={dayLabel(date)} onPress={() => setPick(true)} last /><Field value={note} onChangeText={setNote} placeholder="Note (facultatif)" maxLength={200} accessibilityLabel="Note" /><Field value={cond} onChangeText={setCond} placeholder="Conditions (facultatif) : barre, piste, à jeun…" maxLength={120} accessibilityLabel="Conditions" style={{ marginTop: 10 }} />
      </Sheet>
      <DateSheet visible={pick} onClose={() => setPick(false)} value={date} onPick={setDate} />
    </>
  );
}

const LINE = 0.40, TALL = 0.82;
/** Position du sommet à l’écran, pour y planter le drapeau. */
function usePeak() { const { width, height } = useWindowDimensions(); return PEAK(width, height * LINE); }
const ago = (k: string) => Math.round((parseKey(dateKey(new Date())).getTime() - parseKey(k).getTime()) / 86400000);

export function RecordsScreen() {
  const d = useData(), nav = useNav(), [add, setAdd] = useState(false), at = usePeak(), list = marks(d), every = d.settings.checkEvery ?? 14;
  return (
    <Screen back scene="summit" line={LINE} tall={TALL} fadeFrom={0.6} title="Mes records" sub={list.length ? 'Un relevé toutes les 1 à 2 semaines' : undefined} over={list.some((m) => m.top) ? <Flag x={at.x} y={at.y} fresh={0} /> : undefined} right={<IconButton name="plus" label="Suivre un exercice" onPress={() => setAdd(true)} />}>
      <View style={{ height: 352 }} />
      {list.length === 0 ? <View style={{ gap: 16 }}><View><T v="head">Suis ce qui compte pour toi</T><T v="small" style={{ marginTop: 4, fontSize: 15 }}>Tractions, 5 km, planche : note ton résultat de temps en temps, sans enregistrer toute la séance.</T></View><Button icon="plus" label="Choisir un exercice" onPress={() => setAdd(true)} /></View>
        : list.map((m, i) => <MarkRow key={m.def.id} m={m} due={!!m.last && ago(m.last.date) >= every} last={i === list.length - 1} onPress={() => nav.navigate('Mark', { id: m.def.id })} />)}
      <MarkForm visible={add} onClose={() => setAdd(false)} onDone={(id) => { setAdd(false); nav.navigate('Mark', { id, add: true }); }} />
    </Screen>
  );
}
export function MarkRow({ m, due, last, onPress }: { m: Mark; due?: boolean; last: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} scale={0.985} label={`${m.def.name}, ${m.top ? `record ${showValue(m.def, m.top)}` : 'aucun relevé'}${m.change ? `, ${m.change.lines.join(', ')}` : ''}`} style={{ minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1 }}><T v="strong" numberOfLines={1}>{m.def.name}</T><T v="small" numberOfLines={1}>{m.change ? m.change.lines.join(' · ') : m.last ? `Premier relevé le ${shortDay(m.last.date)}` : 'À mesurer'}{due ? '  ·  relevé à faire' : ''}</T></View>
      {m.entries.length > 1 && (!m.top || showValue(m.def, m.top).length < 8) && <Spark values={m.entries.map((e) => e.value)} down={m.def.better === 'down'} width={64} height={28} />}
      <T v="num" style={{ fontSize: 22, lineHeight: 30, fontFamily: 'Inter_400Regular', minWidth: 78, textAlign: 'right' }}>{m.top ? showValue(m.def, m.top) : '–'}</T><Icon name="chevron" size={16} color={C.second} />
    </Press>
  );
}

export default function MarkScreen() {
  const nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Mark'>>(), d = useData(), def = d.recordDefs.find((x) => x.id === params.id), remove = useStore((s) => s.removeRecordDef), at = usePeak();
  const [edit, setEdit] = useState<RecordEntry | null>(null), [open, setOpen] = useState(!!params.add), [form, setForm] = useState(false), [ask, setAsk] = useState(false), [fresh, setFresh] = useState(0), flash = useSharedValue(1);
  const pts = useMemo<Point[]>(() => (def ? markOf(d, def).entries.slice(-14).map((e) => ({ key: e.id, label: `${Number(e.date.slice(8))}/${Number(e.date.slice(5, 7))}`, title: shortDay(e.date), value: e.value, n: 1 })) : []), [d.recordEntries, def]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!def) return <Screen back gear={false} scene="summit" title="Exercice introuvable">{null}</Screen>;
  const m = markOf(d, def), of = (v: number) => { const e = m.entries.find((x) => x.value === v); return e ? showValue(def, e) : showValue(def, { value: v }); };
  // nouveau record : la lumière part du sommet, le drapeau se hisse, le chiffre se stabilise
  const celebrate = () => { setFresh((n) => n + 1); if (!isReduced()) { flash.value = 0.001; flash.value = withDelay(120, withTiming(1, { duration: 1500 })); } };
  return (
    <Screen back scene="summit" line={LINE} tall={TALL} fadeFrom={0.6} flash={flash} title={def.name} sub={KINDS.find((k) => k.key === kindOf(def))!.label} over={m.top ? <Flag key={fresh} x={at.x} y={at.y} fresh={fresh} /> : undefined} right={<IconButton name="pencil" label="Modifier l’exercice" onPress={() => setForm(true)} />}>
      {m.top ? <View style={{ marginTop: 16 }}><T v="caps">Record</T><Roll text={showValue(def, m.top)} size={showValue(def, m.top).length > 9 ? 44 : 60} /><T v="small" style={{ fontSize: 15 }}>{fullDay(m.top.date)}</T></View> : <Empty title="Aucun relevé" text="Note ta première valeur : elle servira de point de départ." />}
      <View style={{ height: m.top ? 214 : 230 }} />
      {m.last && <Glass strong style={{ paddingHorizontal: 18, paddingVertical: 14, marginBottom: 14 }}><Row style={{ alignItems: 'flex-start', gap: 16 }}><View style={{ flex: 1 }}><T v="small">Dernier relevé</T><T v="num" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 26, lineHeight: 36, fontFamily: 'Inter_400Regular' }}>{showValue(def, m.last)}</T><T v="small">{dayLabel(m.last.date)}</T></View>{m.change && <View style={{ flex: 1 }}><T v="small">Depuis le précédent</T>{m.change.lines.map((l) => <T key={l} v="strong" style={{ fontSize: 17, lineHeight: 26, color: m.change!.trend === 'up' ? C.deep : C.ink }}>{l}</T>)}</View>}</Row></Glass>}
      {m.change?.trend === null && <T v="small" style={{ marginBottom: 12 }}>Charge et répétitions n’évoluent pas dans le même sens : ces deux relevés ne se comparent pas directement.</T>}
      <Button label="Nouveau relevé" icon="plus" onPress={() => { setEdit(null); setOpen(true); }} />
      {pts.length > 1 && <View style={{ marginTop: 18 }}><Chart points={pts} kind="line" format={of} height={140} label={`Historique de ${def.name}`} />{kindOf(def) === 'load' && <T v="small" style={{ marginTop: 4 }}>La courbe montre la charge. Les répétitions sont dans la liste.</T>}</View>}
      {m.entries.length > 0 && <Section title="Relevés">{[...m.entries].reverse().map((e, i) => <Item key={e.id} title={showValue(def, e)} sub={[fullDay(e.date), e.cond, e.note].filter(Boolean).join(' · ')} last={i === m.entries.length - 1} onPress={() => { setEdit(e); setOpen(true); }} right={<Row style={{ gap: 10 }}>{e.id === m.top?.id && <Icon name="flag" size={17} />}<Icon name="pencil" size={17} color={C.second} /></Row>} />)}</Section>}
      <Button kind="plain" height={48} label="Supprimer cet exercice" onPress={() => setAsk(true)} style={{ marginTop: 14 }} />
      <EntrySheet def={def} entry={edit} visible={open} onClose={() => setOpen(false)} before={edit ? [] : m.entries} onBest={celebrate} />
      <MarkForm visible={form} def={def} onClose={() => setForm(false)} onDone={() => { setForm(false); island('Modification enregistrée'); }} />
      <Confirm visible={ask} title={`Supprimer « ${def.name} » ?`} text={m.entries.length ? `Ses ${m.entries.length} relevé(s) seront supprimés aussi.` : 'Aucun relevé n’y est encore attaché.'} action="Supprimer" onClose={() => setAsk(false)} onConfirm={() => { setAsk(false); nav.goBack(); remove(def.id); }} />
    </Screen>
  );
}
