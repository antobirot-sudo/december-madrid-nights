/* Un repère : dernière mesure, écart avec la précédente, historique. */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { C } from '../theme';
import { RootParams, useNav } from '../nav';
import { useStore } from '../store';
import { dayLabel, fullDay, shortDay } from '../lib/format';
import { KINDS, MarkKind, Point, isBest, isTime, kindOf, markOf, num, showValue } from '../lib/analysis';
import { dateKey } from '../lib/time';
import { RecordDef, RecordEntry } from '../types';
import { Chart } from '../instruments/Chart';
import { Button, Chip, Empty, Field, Item, Line, Press, Row, Section, Segmented, T } from '../ui/base';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { DateSheet } from '../ui/pickers';
import { Confirm, Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';

const IDEAS: { name: string; kind: MarkKind; unit?: string }[] = [{ name: 'Tractions', kind: 'reps' }, { name: 'Pompes', kind: 'reps' }, { name: 'Développé couché', kind: 'load' }, { name: 'Squat', kind: 'load' }, { name: 'Gainage', kind: 'duration' }, { name: '5 km', kind: 'time' }, { name: '10 km', kind: 'time' }, { name: 'Natation', kind: 'distance', unit: 'm' }];
const n = (t: string) => Number(t.replace(',', '.')) || 0;

export function MarkForm({ visible, onClose, onDone, def }: { visible: boolean; onClose: () => void; onDone: (id: string) => void; def?: RecordDef }) {
  const d = useData(), add = useStore((s) => s.addRecordDef), upd = useStore((s) => s.updateRecordDef), lock = !!def && d.recordEntries.some((e) => e.recId === def.id);
  const [name, setName] = useState(''), [kind, setKind] = useState<MarkKind>('reps'), [unit, setUnit] = useState(''), [better, setBetter] = useState<'up' | 'down'>('up');
  useEffect(() => { if (!visible) return; setName(def?.name ?? ''); setKind(def ? kindOf(def) : 'reps'); setUnit(def?.unit ?? ''); setBetter(def?.better ?? 'up'); }, [visible, def]);
  const u = kind === 'reps' ? 'rép.' : kind === 'load' ? (unit === 'lb' || unit === 'kg' ? unit : d.settings.loadUnit ?? 'kg') : kind === 'duration' || kind === 'time' ? 's' : kind === 'distance' ? (unit === 'km' ? 'km' : 'm') : unit.trim();
  const save = () => { const v = { name: name.trim(), ...(lock ? {} : { unit: u, better: kind === 'time' ? ('down' as const) : kind === 'custom' ? better : ('up' as const) }) }; if (def) { upd(def.id, v); onDone(def.id); } else onDone(add({ unit: u, better: 'up', ...v })); };
  return (
    <Sheet visible={visible} onClose={onClose} title={def ? 'Modifier le repère' : 'Nouveau repère'} footer={<Button label={def ? 'Enregistrer' : 'Créer'} disabled={!name.trim() || !u} onPress={save} />}>
      <Field value={name} onChangeText={setName} placeholder="Nom : Tractions, 5 km…" maxLength={40} accessibilityLabel="Nom du repère" />
      {!def && <Row style={{ flexWrap: 'wrap', gap: 8, marginTop: 10 }}>{IDEAS.filter((x) => !d.recordDefs.some((r) => r.name.toLowerCase() === x.name.toLowerCase())).map((x) => <Chip key={x.name} small label={x.name} on={name === x.name} onPress={() => { setName(x.name); setKind(x.kind); setUnit(x.unit ?? ''); }} />)}</Row>}
      {lock ? <T v="small" style={{ marginTop: 16 }}>Le type de mesure ne change plus une fois la première valeur notée : les comparaisons resteraient fausses.</T> : <>
        <T v="caps" style={{ marginTop: 20, marginBottom: 4 }}>Type de mesure</T>
        {KINDS.map((k, i) => <Item key={k.key} title={k.label} sub={k.hint} last={i === KINDS.length - 1} onPress={() => { setKind(k.key); setUnit(''); }} right={kind === k.key ? <Icon name="check" color={C.blue} stroke={2} /> : <View />} />)}
        {kind === 'load' && <Segmented value={u} onChange={setUnit} options={[{ key: 'kg', label: 'Kilogrammes' }, { key: 'lb', label: 'Livres' }]} />}
        {kind === 'distance' && <Segmented value={u} onChange={setUnit} options={[{ key: 'm', label: 'Mètres' }, { key: 'km', label: 'Kilomètres' }]} />}
        {kind === 'custom' && <><Field value={unit} onChangeText={setUnit} placeholder="Unité : cm, points, km/h…" maxLength={12} accessibilityLabel="Unité" /><Segmented value={better} onChange={setBetter} options={[{ key: 'up', label: 'Plus haut, c’est mieux' }, { key: 'down', label: 'Plus bas, c’est mieux' }]} style={{ marginTop: 10 }} /></>}
      </>}
    </Sheet>
  );
}

function EntrySheet({ def, entry, visible, onClose, before }: { def: RecordDef; entry: RecordEntry | null; visible: boolean; onClose: () => void; before: RecordEntry[] }) {
  const add = useStore((s) => s.addRecordEntry), upd = useStore((s) => s.updateRecordEntry), del = useStore((s) => s.removeRecordEntry), kind = kindOf(def), time = isTime(def.unit), today = dateKey(new Date());
  const [a, setA] = useState(''), [b, setB] = useState(''), [c, setC] = useState(''), [note, setNote] = useState(''), [date, setDate] = useState(today), [pick, setPick] = useState(false), last = before[before.length - 1];
  useEffect(() => {
    if (!visible) return; setDate(entry?.date ?? today); setNote(entry?.note ?? '');
    if (time) { const t = Math.round(entry?.value ?? 0); setA(entry ? String(Math.floor(t / 3600) || '') : ''); setB(entry ? String(Math.floor((t % 3600) / 60)) : ''); setC(entry ? String(t % 60) : ''); }
    // la charge habituelle est proposée, jamais le résultat
    else { setA(entry ? num(entry.value) : kind === 'load' && last ? num(last.value) : ''); setB(entry?.reps ? String(entry.reps) : ''); }
  }, [visible, entry]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = time ? n(a) * 3600 + n(b) * 60 + n(c) : n(a), reps = kind === 'load' && n(b) > 0 ? Math.round(n(b)) : undefined;
  const save = () => {
    const v = { value, reps, date, note: note.trim() || undefined };
    if (entry) { upd(entry.id, v); island('Modification enregistrée'); } else {
      const best = isBest(def, before, v), id = add({ recId: def.id, ...v });
      island(best ? 'Nouveau repère personnel' : 'Mesure enregistrée', { icon: best ? 'star' : 'check', feel: best ? 'double' : 'success', undo: () => del(id) });
    }
    onClose();
  };
  const In = (label: string, v: string, set: (t: string) => void, int = true, focus = false) => <View style={{ flex: 1 }}><T v="caps" style={{ marginBottom: 8 }}>{label}</T><Field value={v} onChangeText={(t) => set(t.replace(int ? /\D/g : /[^\d.,]/g, ''))} keyboardType={int ? 'number-pad' : 'decimal-pad'} selectTextOnFocus autoFocus={focus} accessibilityLabel={label} style={{ fontSize: 24, height: 62, textAlign: 'center', paddingHorizontal: 6 }} /></View>;
  return (
    <>
      <Sheet visible={visible && !pick} onClose={onClose} title={entry ? 'Modifier la mesure' : 'Nouvelle mesure'} sub={def.name} footer={<View style={{ gap: 4 }}><Button label="Enregistrer" disabled={!(value > 0)} onPress={save} />{entry && <Button kind="plain" height={46} label="Supprimer" onPress={() => { del(entry.id); onClose(); island('Mesure supprimée', { icon: 'trash', feel: 'light', undo: () => add({ recId: def.id, value: entry.value, reps: entry.reps, date: entry.date, note: entry.note }) }); }} />}</View>}>
        <Row style={{ gap: 10, marginTop: 4 }}>{time ? <>{kind === 'time' && In('Heures', a, setA)}{In('Minutes', b, setB, true, !entry)}{In('Secondes', c, setC)}</> : kind === 'load' ? <>{In(`Charge (${def.unit})`, a, setA, false)}{In('Répétitions', b, setB, true, !entry)}</> : In(kind === 'reps' ? 'Répétitions' : def.unit, a, setA, kind === 'reps', !entry)}</Row>
        {last && !entry && <T v="small" style={{ marginTop: 10 }}>Dernière fois : {showValue(def, last)}, le {shortDay(last.date)}</T>}
        <Item title="Date" value={dayLabel(date)} onPress={() => setPick(true)} last /><Field value={note} onChangeText={setNote} placeholder="Note (facultatif)" maxLength={200} accessibilityLabel="Note" />
      </Sheet>
      <DateSheet visible={pick} onClose={() => setPick(false)} value={date} onPick={setDate} />
    </>
  );
}

export default function MarkScreen() {
  const nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Mark'>>(), d = useData(), def = d.recordDefs.find((x) => x.id === params.id), remove = useStore((s) => s.removeRecordDef);
  const [edit, setEdit] = useState<RecordEntry | null>(null), [open, setOpen] = useState(false), [form, setForm] = useState(false), [ask, setAsk] = useState(false);
  const pts = useMemo<Point[]>(() => (def ? markOf(d, def).entries.slice(-14).map((e) => ({ key: e.id, label: shortDay(e.date).replace(/ .*/, '') + '/' + Number(e.date.slice(5, 7)), title: shortDay(e.date), value: e.value, n: 1 })) : []), [d.recordEntries, def]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!def) return <Screen back gear={false} title="Repère introuvable">{null}</Screen>;
  const m = markOf(d, def), of = (v: number) => { const e = m.entries.find((x) => x.value === v); return e ? showValue(def, e) : showValue(def, { value: v }); };
  return (
    <Screen back title={def.name} sub={KINDS.find((k) => k.key === kindOf(def))!.label} right={<Press onPress={() => setForm(true)} label="Modifier le repère" style={{ width: 44, height: 44, borderRadius: 44, backgroundColor: C.ice, alignItems: 'center', justifyContent: 'center' }}><Icon name="pencil" size={20} /></Press>}>
      {m.last ? <>
        <Row style={{ marginTop: 18, alignItems: 'flex-start' }}>
          <View style={{ flex: 1.15 }}><T v="small">Dernière mesure</T><T v="num" adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: showValue(def, m.last).length > 9 ? 29 : 40, lineHeight: 52 }}>{showValue(def, m.last)}</T><T v="small">{fullDay(m.last.date)}</T></View>
          {m.prev && <><View style={{ width: 1, height: 84, backgroundColor: C.line, marginHorizontal: 16 }} /><View style={{ flex: 0.85 }}><T v="small">Précédente</T><T v="num" adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: showValue(def, m.prev).length > 9 ? 21 : 26, lineHeight: 52, color: C.second }}>{showValue(def, m.prev)}</T><T v="small">{fullDay(m.prev.date)}</T></View></>}
        </Row>
        {m.change && <><Line style={{ marginVertical: 16 }} /><T v="small">Évolution</T>{m.change.lines.map((l) => <T key={l} v="head" style={{ fontSize: 20, lineHeight: 28, color: m.change!.trend === 'up' ? C.blue : C.ink }}>{l}</T>)}{m.change.trend === null && <T v="small" style={{ marginTop: 4 }}>Charge et répétitions n’évoluent pas dans le même sens : ces deux mesures ne se comparent pas directement.</T>}</>}
        {pts.length > 1 && <View style={{ marginTop: 12 }}><Chart points={pts} kind="line" format={of} height={130} label={`Historique de ${def.name}`} />{kindOf(def) === 'load' && <T v="small" style={{ marginTop: 4 }}>La courbe montre la charge. Les répétitions sont dans la liste.</T>}</View>}
      </> : <Empty title="Aucune mesure" text="Note ta première valeur : elle servira de point de départ." />}
      <Button label="Nouvelle mesure" icon="plus" onPress={() => { setEdit(null); setOpen(true); }} style={{ marginTop: 18 }} />
      {m.entries.length > 0 && <Section title="Mesures">{[...m.entries].reverse().map((e, i) => <Item key={e.id} title={showValue(def, e)} sub={[fullDay(e.date), e.note].filter(Boolean).join(' · ')} last={i === m.entries.length - 1} onPress={() => { setEdit(e); setOpen(true); }} right={<Icon name="pencil" size={18} color={C.second} />} />)}</Section>}
      <Button kind="plain" height={48} label="Supprimer ce repère" onPress={() => setAsk(true)} style={{ marginTop: 14 }} />
      <EntrySheet def={def} entry={edit} visible={open} onClose={() => setOpen(false)} before={edit ? [] : m.entries} />
      <MarkForm visible={form} def={def} onClose={() => setForm(false)} onDone={() => { setForm(false); island('Modification enregistrée'); }} />
      <Confirm visible={ask} title={`Supprimer « ${def.name} » ?`} text={m.entries.length ? `Ses ${m.entries.length} mesure(s) seront supprimées aussi.` : 'Ce repère n’a encore aucune mesure.'} action="Supprimer" onClose={() => setAsk(false)} onConfirm={() => { setAsk(false); nav.goBack(); remove(def.id); }} />
    </Screen>
  );
}
