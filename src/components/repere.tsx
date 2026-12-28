import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { useTone } from '../signal/tone';
import { Btn, Chip, Field, IconBtn, Row, Sheet, Stepper, T } from './ui';
import { DatePick, Label, NumField } from './forms';
import { useData } from './layout';
import { Press } from './anim';
import { DotText } from '../signal/DotText';
import { useStore } from '../store';
import { RecordDef } from '../types';
import { beats, entriesOf } from '../lib/nival';
import { Benchmark, isTime, showValue } from '../lib/analysis';
import { MONTHS_SHORT, dateKey, parseKey } from '../lib/time';
import { toast } from './toast';
import { haptic } from '../lib/haptics';

export const fmtShort = (k: string) => { const d = parseKey(k); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; };
const MODELS: { name: string; unit: string; better: 'up' | 'down' }[] = [
  { name: 'Développé couché', unit: 'kg', better: 'up' }, { name: 'Tractions', unit: 'rép.', better: 'up' }, { name: 'Pompes', unit: 'rép.', better: 'up' }, { name: 'Gainage', unit: 's', better: 'up' }, { name: 'Course 5 km', unit: 's', better: 'down' }, { name: 'Natation 100 m', unit: 's', better: 'down' }, { name: 'Bloc d’escalade', unit: 'cotation', better: 'up' },
];
const UNITS = [['kg', 'Charge'], ['rép.', 'Répétitions'], ['s', 'Temps'], ['km', 'Distance (km)'], ['m', 'Distance (m)'], ['cotation', 'Cotation']] as const;

/* Noter un repère : on part de la dernière valeur, on l’ajuste, c’est fini. */
export function RepereSheet({ visible, onClose, recId }: { visible: boolean; onClose: () => void; recId?: string | null }) {
  const data = useData();
  const addDef = useStore((s) => s.addRecordDef), addEntry = useStore((s) => s.addRecordEntry), rmEntry = useStore((s) => s.removeRecordEntry);
  const [id, setId] = useState<string | null>(null), [creating, setCreating] = useState(false);
  const [v, setV] = useState<number | undefined>(), [reps, setReps] = useState<number>(0), [mm, setMm] = useState(0), [ss, setSs] = useState(0);
  const [date, setDate] = useState(dateKey(new Date())), [note, setNote] = useState(''), [more, setMore] = useState(false), [k, setK] = useState(0);
  const [nn, setNn] = useState(''), [nu, setNu] = useState('rép.'), [nb, setNb] = useState<'up' | 'down'>('up');
  const def = data.recordDefs.find((d) => d.id === id) ?? null, last = def ? entriesOf(data, def.id).slice(-1)[0] : undefined;
  const choose = (d: RecordDef | null) => { setId(d?.id ?? null); setCreating(false); const l = d ? entriesOf(useStore.getState(), d.id).slice(-1)[0] : undefined; setV(l?.value); setReps(l?.reps ?? 0); setMm(l && d && isTime(d.unit) ? Math.floor(l.value / 60) : 0); setSs(l && d && isTime(d.unit) ? Math.round(l.value % 60) : 0); setK((x) => x + 1); };
  useEffect(() => { if (!visible) return; setDate(dateKey(new Date())); setNote(''); setMore(false); setNn(''); choose(data.recordDefs.find((d) => d.id === recId) ?? null); if (!data.recordDefs.length) setCreating(true); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = def && isTime(def.unit) ? mm * 60 + ss : v;
  const step = def?.unit === 'kg' ? 2.5 : def?.unit === 'km' ? 0.5 : 1;
  const save = () => {
    if (!def || !value) return;
    const before = entriesOf(data, def.id), best = before.length > 0 && beats(def, before, value);
    addEntry({ recId: def.id, value, date, ...(def.unit === 'kg' && reps ? { reps } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
    const nid = useStore.getState().recordEntries.slice(-1)[0].id;
    if (best) haptic.double(); else haptic.confirm();
    toast(`${def.name} : ${showValue(def, { value, reps: reps || undefined })}${best ? ' · nouveau record' : ''}`, () => rmEntry(nid)); onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={def ? def.name : creating ? 'Nouvel exercice repère' : 'Noter un repère'}>
      {!def && !creating && <><View style={st.wrap}>{data.recordDefs.map((d) => <Chip key={d.id} label={d.name} onPress={() => choose(d)} />)}<Chip label="Nouvel exercice" icon="plus" onPress={() => setCreating(true)} /></View><T v="small" style={{ marginTop: 14 }}>Une valeur par semaine suffit. Pas besoin d’un test maximal.</T></>}
      {creating && <>
        <Label first>Modèles</Label>
        <View style={st.wrap}>{MODELS.filter((m) => !data.recordDefs.some((d) => d.name.toLowerCase() === m.name.toLowerCase())).map((m) => <Chip key={m.name} label={m.name} active={nn === m.name} onPress={() => { setNn(m.name); setNu(m.unit); setNb(m.better); }} />)}</View>
        <Label>Nom</Label><Field value={nn} onChangeText={setNn} placeholder="Ex. Dips" />
        <Label>Unité</Label><View style={st.wrap}>{UNITS.map(([u, l]) => <Chip key={u} label={l} active={nu === u} onPress={() => setNu(u)} />)}{!UNITS.some(([u]) => u === nu) && <Chip label={nu} active />}</View>
        <View style={{ height: 8 }} /><Field value={UNITS.some(([u]) => u === nu) ? '' : nu} onChangeText={(x) => setNu(x || 'rép.')} placeholder="Autre unité (facultatif)" />
        <Label>Progresser, c’est</Label><View style={st.wrap}><Chip label="Augmenter" active={nb === 'up'} onPress={() => setNb('up')} /><Chip label="Diminuer (temps de course)" active={nb === 'down'} onPress={() => setNb('down')} /></View>
        <Btn label="Créer" style={{ marginTop: S.lg }} disabled={!nn.trim()} onPress={() => { const nid = addDef({ name: nn.trim(), unit: nu, better: nb }); choose({ id: nid, name: nn.trim(), unit: nu, better: nb, createdAt: date }); }} />
      </>}
      {def && <View key={k}>
        {last && <T v="small" style={{ marginBottom: 12 }}>Dernière fois : {showValue(def, last)}, le {fmtShort(last.date)}</T>}
        {isTime(def.unit) ? <Row style={{ justifyContent: 'space-around' }}><View style={{ alignItems: 'center', gap: 6 }}><T v="eyebrow">Minutes</T><Stepper value={mm} onChange={setMm} max={600} /></View><View style={{ alignItems: 'center', gap: 6 }}><T v="eyebrow">Secondes</T><Stepper value={ss} onChange={setSs} max={59} /></View></Row>
          : <><Label first>{def.unit === 'kg' ? 'Charge' : 'Valeur'}</Label><Row style={{ gap: 10 }}><IconBtn name="minus" label="Moins" onPress={() => { setV((x) => Math.max(0, +((x ?? 0) - step).toFixed(2))); setK((x) => x + 1); }} style={st.round} /><View style={{ flex: 1 }}><NumField value={v} onChange={setV} placeholder="0" suffix={def.unit} /></View><IconBtn name="plus" label="Plus" onPress={() => { setV((x) => +((x ?? 0) + step).toFixed(2)); setK((x) => x + 1); }} style={st.round} /></Row></>}
        {def.unit === 'kg' && <><Label>Répétitions</Label><Row><Stepper value={reps} onChange={setReps} max={100} format={(n) => (n ? `× ${n}` : '–')} /></Row><View style={{ height: 14 }} /></>}
        {def.unit === 'cotation' && <T v="small" style={{ marginTop: 8 }}>Écris la cotation en nombre : V4 → 4, 6B → 6,5.</T>}
        {more ? <><Label>Date</Label><DatePick value={date} onChange={setDate} /><Label>Note</Label><Field value={note} onChangeText={setNote} placeholder="Conditions, ressenti…" /></> : <Chip label="Date ou note" icon="edit" onPress={() => setMore(true)} />}
        <Btn label="Enregistrer" style={{ marginTop: S.lg }} disabled={!value} onPress={save} />
      </View>}
    </Sheet>
  );
}

/* Ligne d’un repère : dernière valeur en grand, tendance calculée. */
export function RepereRow({ b, onPress, last }: { b: Benchmark; onPress: () => void; last?: boolean }) {
  return (
    <Press onPress={onPress} scaleTo={0.985} accessibilityLabel={`${b.def.name}, ${b.last ? showValue(b.def, b.last) : 'aucune mesure'}`} style={[st.row, !last && st.sep]}>
      <View style={{ flex: 1 }}><Text style={st.name} numberOfLines={1}>{b.def.name}</Text><T v="small" numberOfLines={1} style={{ color: b.trend === 'up' ? C.good : C.text3 }}>{b.text}</T></View>
      <Text style={st.val}>{b.last ? showValue(b.def, b.last) : '—'}</Text><Text style={st.arrow}>→</Text>
    </Press>
  );
}
/* Repère mis en avant, chiffres en points. */
export function RepereHero({ b, onPress }: { b: Benchmark; onPress: () => void }) {
  const t = useTone(), e = b.last;
  const time = isTime(b.def.unit) && e, big = !e ? '—' : time ? (e.value >= 60 ? `${Math.floor(e.value / 60)}:${String(Math.round(e.value % 60)).padStart(2, '0')}` : String(Math.round(e.value))) : String(e.value).replace('.', ',');
  return (
    <Press onPress={onPress} scaleTo={0.985} accessibilityLabel={`${b.def.name}, ${e ? showValue(b.def, e) : 'aucune mesure'}, ${b.text}`} style={{ paddingVertical: 6, borderRadius: 24 }}>
      <Text style={[st.name, { fontSize: 20 }]}>{b.def.name}</Text>
      <Row style={{ alignItems: 'flex-end', gap: 8, marginTop: 8 }}><DotText text={big} size={62} />{e && <Text style={st.unit}>{time ? (e.value >= 60 ? 'min' : 's') : b.def.unit}</Text>}</Row>
      <Text style={[st.text, { color: b.trend === 'up' ? C.text : C.text2 }]}>{b.n > 1 && b.ref?.reps && e?.reps && b.comparable ? `${b.ref.reps} → ${e.reps} reps` : b.text}</Text>
      {b.trend === 'up' && <View style={[st.pill, { backgroundColor: t.soft, borderColor: t.line }]}><Text style={{ fontFamily: F.semi, fontSize: 12.5, color: C.good }}>En progression · {b.n} mesures</Text></View>}
    </Press>
  );
}
const st = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, round: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderRadius: 4 }, sep: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  name: { fontFamily: F.medium, fontSize: 16.5, color: C.text, letterSpacing: -0.2 }, val: { fontFamily: F.medium, fontSize: 17, color: C.text }, arrow: { fontFamily: F.medium, fontSize: 20, color: C.text2, marginTop: -3 },
  unit: { fontFamily: F.displayLight, fontSize: 36, color: C.text, marginBottom: 14 }, text: { fontFamily: F.medium, fontSize: 19, marginTop: 2 },
  pill: { alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
});
