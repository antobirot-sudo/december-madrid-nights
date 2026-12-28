import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { C, S } from '../theme';
import { Head, LineRow, Screen, useData } from '../components/layout';
import { Btn, Field, Glass, IconBtn, Row, SettingRow, Sheet, T, Toggle } from '../components/ui';
import { OneChip } from '../components/forms';
import { fmtShort } from '../components/repere';
import { toast } from '../components/toast';
import { useStore } from '../store';
import { useNav } from '../nav';
import { EchoMemory, Reminder } from '../types';
import { DAY_SHORT, dateKey, uid } from '../lib/time';
import { summary, span } from '../lib/analysis';

const KINDS = ['sport', 'objectif', 'habitude', 'préférence', 'contrainte', 'expérience', 'autre'];
export default function EchoMemoryScreen() {
  const data = useData(), nav = useNav(), e = data.echo, set = useStore((s) => s.setEcho), save = useStore((s) => s.saveMemory), rm = useStore((s) => s.removeMemory), saveR = useStore((s) => s.saveReminder), rmR = useStore((s) => s.removeReminder), saveX = useStore((s) => s.saveExperiment), rmX = useStore((s) => s.removeExperiment);
  const [edit, setEdit] = useState<EchoMemory | null>(null); const today = dateKey(new Date());
  return (
    <Screen title="Mémoire d’ECHO" subtitle="Tu vois tout, tu changes tout" tone="echo" right={<IconBtn name="plus" label="Ajouter un souvenir" onPress={() => setEdit({ id: uid(), text: '', kind: 'préférence', createdAt: new Date().toISOString(), source: 'moi' })} style={{ backgroundColor: C.fill }} />}>
      <Glass style={{ paddingVertical: 4 }}><SettingRow label="Utiliser mes souvenirs" hint="Joints aux questions, sauf en conversation privée" right={<Toggle value={e.settings.memory} onChange={(memory) => set({ memory })} />} /><SettingRow label="Partager mes données sensibles" hint="Journal de peau et douleurs. Coupé par défaut. Jamais le journal de santé ni les photos" right={<Toggle value={e.settings.shareSensitive} onChange={(shareSensitive) => set({ shareSensitive })} />} /><LineRow label="Connexion et budget" onPress={() => nav.navigate('EchoSetup')} last /></Glass>
      <Head title="Souvenirs" />
      <Glass style={{ paddingVertical: e.memories.length ? 4 : 18 }}>{e.memories.length === 0 ? <T v="body">Rien pour l’instant. ECHO propose, tu confirmes. Tu peux aussi écrire toi-même.</T> : e.memories.map((m, i) => <Row key={m.id} style={[s.row, i > 0 && s.sep]}><LineRow label={m.text} sub={`${m.kind} · ${m.source === 'echo' ? 'proposé par ECHO' : 'écrit par toi'} · ${fmtShort(dateKey(new Date(m.createdAt)))}`} last /><IconBtn name="edit" label="Modifier" size={15} color={C.text2} onPress={() => setEdit(m)} /><IconBtn name="trash" label="Supprimer" size={15} color={C.text2} onPress={() => { rm(m.id); toast('Souvenir supprimé', () => save(m)); }} /></Row>)}</Glass>
      {data.experiments.length > 0 && <><Head title="Expériences" /><Glass style={{ paddingVertical: 4 }}>{data.experiments.map((x, i) => { const p = summary(data, span(x.start, x.end < today ? x.end : today)); const n = { sport: p.sport.sessions, sleep: p.sleep.nights, water: p.water.days, energy: p.recovery.n }[x.metric as 'sport'] ?? 0; return <Row key={x.id} style={[s.row, i > 0 && s.sep]}><LineRow label={x.title} sub={`${fmtShort(x.start)} → ${fmtShort(x.end)} · ${n} mesures${x.closed || x.end < today ? ' · finie' : ''}`} last /><IconBtn name="check" label="Terminer" size={16} color={x.closed ? C.good : C.text2} onPress={() => saveX({ ...x, closed: !x.closed })} /><IconBtn name="trash" label="Supprimer" size={15} color={C.text2} onPress={() => { rmX(x.id); toast('Expérience supprimée', () => saveX(x)); }} /></Row>; })}</Glass></>}
      {data.reminders.length > 0 && <><Head title="Rappels" /><Glass style={{ paddingVertical: 4 }}>{data.reminders.map((r: Reminder, i) => <Row key={r.id} style={[s.row, i > 0 && s.sep]}><LineRow label={r.title} sub={`${r.time} · ${r.days.map((d) => DAY_SHORT[d]).join(' ')}`} last /><Toggle value={r.enabled} onChange={(enabled) => saveR({ ...r, enabled })} /><IconBtn name="trash" label="Supprimer" size={15} color={C.text2} onPress={() => { rmR(r.id); toast('Rappel supprimé', () => saveR(r)); }} /></Row>)}</Glass></>}
      <Sheet visible={!!edit} onClose={() => setEdit(null)} title="Souvenir">{edit && <><Field value={edit.text} onChangeText={(text) => setEdit({ ...edit, text: text.slice(0, 240) })} multiline placeholder="Ex. Je m’entraîne le matin avant les cours" /><Row style={{ height: 14 }}><></></Row><OneChip value={edit.kind} options={KINDS} onChange={(kind) => setEdit({ ...edit, kind })} /><Btn label="Enregistrer" style={{ marginTop: S.lg }} disabled={!edit.text.trim()} onPress={() => { save({ ...edit, text: edit.text.trim() }); setEdit(null); }} /></>}</Sheet>
    </Screen>
  );
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 4 }, sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep } });
