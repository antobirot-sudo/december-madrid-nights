import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { Btn, Chip, Field, IconBtn, Row, Sheet, Stepper, T, success, tap } from './ui';
import { Icon } from './Icon';
import { useStore } from '../store';
import { useData } from './layout';
import { LoggedExercise, Session } from '../types';
import { allTemplates, firstNumber } from '../data/muscu';
import { lastLoad, newRecords, recordsOf } from '../lib/records';

const TYPE_ICON: Record<string, string> = { strength: 'sport', swim: 'wave', climb: 'mountain', mobility: 'bolt', rest: 'moon' };

type Draft = LoggedExercise & { key: string };
let k = 0;
const nk = () => `d${++k}`;

/* Noter une séance : 1) choisir une ou plusieurs séances (Combo) ou en créer une, 2) régler séries, répétitions et charge. */
export function LogWorkoutSheet({ visible, day, dayLabel, onClose, onSaved }: { visible: boolean; day: string; dayLabel: string; onClose: () => void; onSaved: (records: { name: string; kg?: number; reps: number }[]) => void }) {
  const data = useData();
  const addWorkout = useStore((s) => s.addWorkout);
  const updateLog = useStore((s) => s.updateLog);
  const modes = useStore((s) => s.modes);
  const addDiscipline = useStore((s) => s.addDiscipline);
  const removeDiscipline = useStore((s) => s.removeDiscipline);
  const [newDisc, setNewDisc] = useState<string | null>(null);
  const templates = useMemo(() => [
    ...allTemplates(data.sessions),
    ...data.disciplines.map((n): Session => ({ id: `disc-${n}`, title: n, type: 'strength', durationMin: 45, slot: 'flex', focus: 'Discipline', exercises: [] })),
  ], [data.sessions, data.disciplines]);
  const [step, setStep] = useState<'pick' | 'edit'>('pick');
  const [combo, setCombo] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [rows, setRows] = useState<Draft[]>([]);
  const [minutes, setMinutes] = useState(45);
  const [rpe, setRpe] = useState(6);
  const [custom, setCustom] = useState(false);
  const [title, setTitle] = useState('');

  useEffect(() => {
    const d = templates.filter((t) => sel.includes(t.id)).reduce((a, t) => a + t.durationMin, 0);
    if (d > 0) setMinutes(d);
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (visible) { setStep('pick'); setCombo(false); setSel([]); setRows([]); setMinutes(45); setRpe(6); setCustom(false); setTitle(''); } }, [visible]);

  const toggle = (id: string) => {
    tap();
    setSel((cur) => (combo ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : cur[0] === id && !custom ? [] : [id]));
  };

  const goEdit = () => {
    const chosen = templates.filter((t) => sel.includes(t.id));
    const list: Draft[] = [];
    for (const t of chosen) {
      for (const e of t.exercises) {
        const last = lastLoad(data, e.name);
        list.push({ key: nk(), name: e.name, sets: e.sets, reps: last?.reps ?? firstNumber(e.reps), kg: last?.kg });
      }
    }
    if (custom && list.length === 0) list.push({ key: nk(), name: '', sets: 3, reps: 10 });
    setRows(list);
    setStep('edit');
  };

  const upd = (key: string, p: Partial<Draft>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));

  const chosen = templates.filter((t) => sel.includes(t.id));
  const autoTitle = custom && chosen.length === 0 ? (title.trim() || 'Séance perso') : chosen.map((t) => t.title).join(' + ') + (custom && title.trim() ? ` + ${title.trim()}` : '');

  const save = () => {
    const ex = rows.filter((r) => r.name.trim()).map(({ key, ...e }) => ({ ...e, name: e.name.trim(), kg: e.kg && e.kg > 0 ? e.kg : undefined }));
    const hits = newRecords(data, ex.filter((e) => e.kg || e.reps > 0));
    addWorkout({
      date: day, sessionId: chosen[0]?.id ?? 'custom', title: autoTitle || 'Séance', status: 'done', durationSec: minutes * 60, rpe,
      setsDone: ex.reduce((a, e) => a + e.sets, 0), setsPlanned: ex.reduce((a, e) => a + e.sets, 0),
      exercises: ex, parts: chosen.length > 1 ? chosen.map((t) => t.title) : undefined,
    });
    const sportStepIds = Object.values(modes).flatMap((m) => m.steps.filter((s) => s.kind === 'sport').map((s) => s.id));
    updateLog(day, (l) => { const d = { ...l.done }; sportStepIds.forEach((id) => (d[id] = true)); return { ...l, done: d, habits: { ...l.habits, 'h-train': true } }; });
    success();
    onSaved(hits);
    onClose();
  };

  const knownNames = useMemo(() => recordsOf(data).map((r) => r.name).slice(0, 12), [data]);

  return (
    <Sheet visible={visible} onClose={onClose} title={step === 'pick' ? `Ma séance · ${dayLabel}` : autoTitle || 'Ma séance'}>
      {step === 'pick' ? (
        <>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <T v="small" style={{ flex: 1 }}>{combo ? 'Combo : touche plusieurs séances, elles s’additionnent.' : 'Touche la séance que tu as faite.'}</T>
            <Chip label="Combo" icon="bolt" active={combo} onPress={() => { setCombo(!combo); if (combo) setSel((c) => c.slice(0, 1)); }} />
          </Row>
          <View>
            <View style={{ gap: 8 }}>
              {templates.map((t) => {
                const on = sel.includes(t.id);
                return (
                  <Pressable key={t.id} onPress={() => toggle(t.id)} onLongPress={t.id.startsWith('disc-') ? () => { removeDiscipline(t.title); setSel((c) => c.filter((x) => x !== t.id)); } : undefined} style={[styles.pick, on && styles.pickOn]}>
                    <Icon name={TYPE_ICON[t.type] ?? 'sport'} size={18} color={on ? C.ink : C.champagne} />
                    <T v="h3" style={{ flex: 1, color: on ? C.ink : C.ivory }}>{t.title}</T>
                    {combo && <View style={[styles.box, on && { backgroundColor: C.ink, borderColor: C.ink }]}>{on && <Icon name="check" size={13} color={C.champagne} stroke={2.6} />}</View>}
                    {!combo && <T v="small" style={{ color: on ? C.ink : C.ivory50 }}>{t.id.startsWith('disc-') ? 'ma discipline' : `${t.durationMin} min`}</T>}
                  </Pressable>
                );
              })}
              {newDisc === null ? (
                <Pressable onPress={() => { tap(); setNewDisc(''); }} style={[styles.pick, { borderStyle: 'dashed' }]}>
                  <Icon name="plus" size={18} color={C.champagne} />
                  <T v="h3" style={{ flex: 1 }}>Ajouter une discipline</T>
                </Pressable>
              ) : (
                <Row style={{ gap: 8 }}>
                  <View style={{ flex: 1 }}><Field value={newDisc} onChangeText={setNewDisc} placeholder="Ex. Foot, Hand, Course à pied…" autoFocus /></View>
                  <Btn small label="Ajouter" icon="check" disabled={!newDisc.trim()} onPress={() => { const n = newDisc.trim(); addDiscipline(n); setSel((c) => (combo ? [...c, `disc-${n}`] : [`disc-${n}`])); setNewDisc(null); success(); }} />
                </Row>
              )}
              <Pressable onPress={() => { tap(); setCustom(!custom); }} style={[styles.pick, custom && styles.pickOn, { borderStyle: 'dashed' }]}>
                <Icon name="edit" size={18} color={custom ? C.ink : C.champagne} />
                <T v="h3" style={{ flex: 1, color: custom ? C.ink : C.ivory }}>Personnaliser : ma propre séance</T>
              </Pressable>
            </View>
          </View>
          {custom && <Field value={title} onChangeText={setTitle} placeholder="Nom (ex. Pecs lourds, Salle avec Léo…)" style={{ marginTop: 10 }} />}
          <T v="eyebrow" style={{ marginTop: S.md }}>Durée</T>
          <Row style={{ marginTop: 8 }}>
            <Stepper value={minutes} onChange={setMinutes} step={5} min={5} max={240} format={(n) => `${n} min`} />
          </Row>
          <T v="eyebrow" style={{ marginTop: S.md }}>Difficulté : {rpe}/10</T>
          <Row style={{ gap: 4, marginTop: 8 }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <Pressable key={n} onPress={() => { tap(); setRpe(n); }} style={[styles.num, n === rpe && styles.numOn]}>
                <T style={{ fontFamily: F.semi, fontSize: 14, color: n === rpe ? C.ink : C.ivory70 }}>{n}</T>
              </Pressable>
            ))}
          </Row>
          <Btn label="Enregistrer" icon="check" style={{ marginTop: S.lg }} onPress={save} disabled={sel.length === 0 && !custom} />
          <Pressable onPress={goEdit} disabled={sel.length === 0 && !custom} style={{ alignSelf: 'center', marginTop: 12, opacity: sel.length === 0 && !custom ? 0.4 : 1 }}>
            <T v="small" style={{ color: C.champagne }}>Ajouter les charges (facultatif, pour les records)</T>
          </Pressable>
        </>
      ) : (
        <>
          <View>
            {rows.map((r, i) => (
              <View key={r.key} style={[styles.row, i > 0 && styles.sep]}>
                <Row style={{ gap: 8 }}>
                  <View style={{ flex: 1 }}><Field value={r.name} onChangeText={(t) => upd(r.key, { name: t })} placeholder="Exercice" /></View>
                  <IconBtn name="trash" size={16} color={C.ivory30} onPress={() => setRows((x) => x.filter((y) => y.key !== r.key))} />
                </Row>
                <Row style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <Stepper value={r.sets} onChange={(n) => upd(r.key, { sets: n })} min={1} max={20} format={(n) => `${n} séries`} />
                  <Stepper value={r.reps} onChange={(n) => upd(r.key, { reps: n })} min={1} max={500} format={(n) => `${n} rép.`} />
                  <Stepper value={r.kg ?? 0} onChange={(n) => upd(r.key, { kg: n })} step={2.5} min={0} max={500} format={(n) => (n ? `${String(n).replace('.', ',')} kg` : 'Poids du corps')} />
                </Row>
              </View>
            ))}
            <Row style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <Chip label="Ajouter un exercice" icon="plus" onPress={() => setRows((x) => [...x, { key: nk(), name: '', sets: 3, reps: 10 }])} />
              {knownNames.filter((n) => !rows.some((r) => r.name.toLowerCase() === n.toLowerCase())).slice(0, 4).map((n) => (
                <Chip key={n} label={n} onPress={() => { const last = lastLoad(data, n); setRows((x) => [...x, { key: nk(), name: n, sets: 3, reps: last?.reps ?? 10, kg: last?.kg }]); }} />
              ))}
            </Row>
          </View>
          <Row style={{ gap: 10, marginTop: S.md, flexWrap: 'wrap' }}>
            <Stepper value={minutes} onChange={setMinutes} step={5} min={5} max={240} format={(n) => `${n} min`} />
            <Stepper value={rpe} onChange={setRpe} min={1} max={10} format={(n) => `effort ${n}/10`} />
          </Row>
          <Row style={{ gap: 10, marginTop: S.md }}>
            <Btn label="Retour" kind="ghost" style={{ flex: 1 }} onPress={() => setStep('pick')} />
            <Btn label="Enregistrer" icon="check" style={{ flex: 2 }} onPress={save} />
          </Row>
        </>
      )}
    </Sheet>
  );
}

/* Ajouter ou noter un record à la main. */
export function RecordSheet({ visible, name: initial, onClose }: { visible: boolean; name?: string; onClose: () => void }) {
  const data = useData();
  const addPr = useStore((s) => s.addPr);
  const [name, setName] = useState('');
  const [kg, setKg] = useState(0);
  const [reps, setReps] = useState(5);
  useEffect(() => { if (visible) { setName(initial ?? ''); const l = initial ? lastLoad(data, initial) : null; setKg(l?.kg ?? 0); setReps(l?.reps ?? 5); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const names = useMemo(() => recordsOf(data).map((r) => r.name), [data]);
  const today = new Date();
  const dk = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return (
    <Sheet visible={visible} onClose={onClose} title="Ajouter un record">
      <T v="eyebrow">Exercice</T>
      <Field value={name} onChangeText={setName} placeholder="Ex. Développé couché" style={{ marginTop: 6 }} />
      {names.length > 0 && !initial && (
        <Row style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {names.slice(0, 8).map((n) => <Chip key={n} label={n} active={n === name} onPress={() => { setName(n); const l = lastLoad(data, n); setKg(l?.kg ?? 0); setReps(l?.reps ?? 5); }} />)}
        </Row>
      )}
      <T v="eyebrow" style={{ marginTop: S.md }}>Charge et répétitions</T>
      <Row style={{ gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
        <Stepper value={kg} onChange={setKg} step={2.5} min={0} max={500} format={(n) => (n ? `${String(n).replace('.', ',')} kg` : 'Poids du corps')} />
        <Stepper value={reps} onChange={setReps} min={1} max={500} format={(n) => `${n} rép.`} />
      </Row>
      <Btn label="Enregistrer le record" icon="check" style={{ marginTop: S.lg }} disabled={!name.trim()} onPress={() => { addPr({ name: name.trim(), kg: kg > 0 ? kg : undefined, reps, date: dk }); success(); onClose(); }} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 999, borderWidth: 1, borderColor: C.ivory12, backgroundColor: C.ivory06 },
  pickOn: { borderColor: C.champagne, backgroundColor: C.champagne },
  num: { flex: 1, height: 36, borderRadius: 18, backgroundColor: C.ivory06, alignItems: 'center', justifyContent: 'center' },
  numOn: { backgroundColor: C.champagne },
  box: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: C.ivory30, alignItems: 'center', justifyContent: 'center' },
  row: { paddingVertical: 12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator },
});
