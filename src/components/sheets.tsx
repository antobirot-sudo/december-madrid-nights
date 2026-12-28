import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { Btn, Chip, Field, IconBtn, Row, Sheet, Stepper, T, success, tap } from './ui';
import { DatePick, Label, MultiChips, NumField, OneChip, Scale } from './forms';
import { Icon } from './Icon';
import { useStore } from '../store';
import { useData } from './layout';
import { FEELINGS, GROUP_SUGGESTIONS, MEAL_TAGS, SPORTS, UNIT_SUGGESTIONS } from '../data/nival';
import { DayOverride, Goal, PlanExercise, RecordDef, WorkoutEntry } from '../types';
import { beats, entriesOf, fmtVal, sleepOf } from '../lib/nival';
import { SleepDial } from './controls';
import { toast } from './toast';
import { DAY_NAME, MONTHS, addMin, dateKey, fmtDuration, nowMin, pad, parseKey, toMin, uid } from '../lib/time';

/* ───────── Sommeil : deux heures à faire glisser, le reste est facultatif ───────── */
export function SleepSheet({ visible, onClose, date }: { visible: boolean; onClose: () => void; date: string; morning?: boolean }) {
  const data = useData();
  const setSleep = useStore((s) => s.setSleep);
  const cur = sleepOf(data, date);
  const [bed, setBed] = useState('22:30'), [wake, setWake] = useState('07:15'), [lat, setLat] = useState(15), [aw, setAw] = useState(0), [q, setQ] = useState<number | undefined>(), [en, setEn] = useState<number | undefined>(), [nap, setNap] = useState(0), [more, setMore] = useState(false);
  useEffect(() => {
    if (!visible) return;
    // préremplissage : la nuit déjà notée, sinon les horaires habituels
    const last = Object.entries(data.sleep).filter(([, v]) => v.bed && v.wake).sort((a, b) => b[0].localeCompare(a[0]))[0]?.[1];
    const w = cur?.wake ?? last?.wake ?? data.settings.wakeGoal ?? '07:15';
    setWake(w); setBed(cur?.bed ?? (cur ? addMin(w, -cur.minutes) : last?.bed ?? data.settings.bedGoal ?? '22:30'));
    setLat(cur?.bed && cur?.asleep ? (toMin(cur.asleep) - toMin(cur.bed) + 1440) % 1440 : cur ? 0 : 15); setAw(cur?.awakenings ?? 0); setQ(cur?.quality); setEn(cur?.energy); setNap(cur?.naps ?? 0); setMore(false);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = Math.max(0, ((toMin(wake) - toMin(bed) + 1440) % 1440) - lat);
  const d = parseKey(date);
  const save = () => {
    const before = data.sleep[date];
    setSleep(date, { minutes: total, bed, wake, asleep: addMin(bed, lat), quality: q, energy: en, awakenings: aw || undefined, naps: nap || undefined, source: 'feel' });
    success(); toast(`Sommeil : ${fmtDuration(total)}`, () => setSleep(date, before ?? null)); onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={`Nuit du ${d.getDate()} ${MONTHS[d.getMonth()]}`}>
      <SleepDial bed={bed} wake={wake} onChange={(b, w) => { setBed(b); setWake(w); }} />
      <T v="small" style={{ textAlign: 'center', marginTop: 4 }}>Fais glisser une bille, ou l’arc entier.</T>
      <Label>Temps pour t’endormir (estimé)</Label>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>{[0, 10, 15, 30, 45, 60].map((m) => <Chip key={m} label={m ? `${m} min` : 'Aucun'} active={lat === m} onPress={() => setLat(m)} />)}</Row>
      <T v="label" style={{ textAlign: 'center', marginTop: 18, fontSize: 18 }}>Sommeil estimé : {fmtDuration(total)}</T>
      <Label>Qualité ressentie</Label><Scale max={5} value={q} onChange={setQ} labels={['Mauvaise', 'Excellente']} />
      <Label>Énergie au réveil</Label><Scale max={5} value={en} onChange={setEn} labels={['À plat', 'En forme']} />
      <View style={{ height: 14 }} />
      {!more ? <Chip label="Réveils, sieste" icon="plus" onPress={() => setMore(true)} /> : <>
        <Row style={{ justifyContent: 'space-between' }}><T v="label">Réveils dans la nuit</T><Stepper value={aw} onChange={setAw} max={12} /></Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 10 }}><T v="label">Sieste</T><Stepper value={nap} onChange={setNap} step={10} max={240} format={(n) => (n ? `${n} min` : 'Non')} /></Row></>}
      <Btn label="Enregistrer" style={{ marginTop: S.lg }} onPress={save} />
      {cur && <Pressable accessibilityRole="button" onPress={() => { const before = data.sleep[date]; setSleep(date, null); toast('Nuit supprimée', () => before && setSleep(date, before)); onClose(); }} style={{ alignSelf: 'center', padding: 14 }}><T v="small" style={{ color: C.bad }}>Supprimer cette nuit</T></Pressable>}
    </Sheet>
  );
}

/* ───────── Enregistrer une séance (rapide : seule la durée est préremplie) ───────── */
type Perf = { key: string; recId?: string; name: string; unit: string; value?: number };

export function LogSheet({ visible, onClose, date, groups, editing, onSaved }: {
  visible: boolean; onClose: () => void; date: string; groups?: string[]; editing?: WorkoutEntry | null;
  onSaved: (r: { newRecords: string[] }) => void;
}) {
  const data = useData();
  const addWorkout = useStore((s) => s.addWorkout);
  const updateWorkout = useStore((s) => s.updateWorkout);
  const addRecordDef = useStore((s) => s.addRecordDef);
  const addRecordEntry = useStore((s) => s.addRecordEntry);
  const addDiscipline = useStore((s) => s.addDiscipline);
  const [sport, setSport] = useState('Musculation');
  const [muscles, setMuscles] = useState<string[]>([]);
  const [minutes, setMinutes] = useState(45);
  const [rpe, setRpe] = useState<number | undefined>();
  const [feeling, setFeeling] = useState<string | undefined>();
  const [note, setNote] = useState('');
  const [perfs, setPerfs] = useState<Perf[]>([]);
  const [day, setDay] = useState(date);
  const sports = useMemo(() => [...SPORTS, ...data.disciplines.filter((d) => !SPORTS.includes(d))], [data.disciplines]);

  useEffect(() => {
    if (!visible) return;
    if (editing) {
      setSport(editing.sport ?? 'Musculation'); setMuscles(editing.muscles ?? editing.parts ?? []); setMinutes(Math.max(5, Math.round(editing.durationSec / 60)) || 45);
      setRpe(editing.rpe); setFeeling(editing.feeling); setNote(editing.notes ?? ''); setDay(editing.date); setPerfs([]);
    } else {
      setSport('Musculation'); setMuscles(groups ?? []); setMinutes(45); setRpe(undefined); setFeeling(undefined); setNote(''); setPerfs([]); setDay(date);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    const title = muscles.length ? `${sport === 'Musculation' ? '' : sport + ' · '}${muscles.slice(0, 3).join(' · ')}` : sport;
    const base = { date: day, sport, muscles, durationSec: minutes * 60, rpe, feeling, notes: note.trim() || undefined, title };
    let id = editing?.id;
    if (editing) updateWorkout(editing.id, base);
    else id = addWorkout({ ...base, sessionId: 'nival', status: 'done', setsDone: 0, setsPlanned: 0 });
    if (!SPORTS.includes(sport)) addDiscipline(sport);
    const newRecords: string[] = [];
    for (const p of perfs) {
      if (!p.value || !p.name.trim()) continue;
      let def: RecordDef | undefined = p.recId ? data.recordDefs.find((d) => d.id === p.recId) : undefined;
      let recId = def?.id;
      if (!recId) { recId = addRecordDef({ name: p.name.trim(), unit: p.unit, better: 'up' }); def = { id: recId, name: p.name.trim(), unit: p.unit, better: 'up', createdAt: day }; }
      const had = entriesOf(data, recId);
      if (had.length && beats(def!, had, p.value)) newRecords.push(`${def!.name} : ${fmtVal(p.value, def!.unit)}`);
      addRecordEntry({ recId, value: p.value, date: day, workoutId: id });
    }
    success();
    onSaved({ newRecords });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={editing ? 'Modifier la séance' : 'Enregistrer ma séance'}>
      <Label first>Sport</Label>
      <OneChip value={sport} options={sports} onChange={setSport} />
      <Label>Muscles travaillés</Label>
      <MultiChips value={muscles} options={groups?.length ? [...groups, ...GROUP_SUGGESTIONS.filter((g) => !groups.includes(g)).slice(0, 6)] : GROUP_SUGGESTIONS.slice(0, 10)} onChange={setMuscles} />
      <Label>Durée</Label>
      <Row style={{ gap: 10, flexWrap: 'wrap' }}>
        <Stepper value={minutes} onChange={setMinutes} step={5} min={5} max={300} format={(n) => fmtDuration(n)} />
        {[30, 45, 60, 90].map((m) => <Chip key={m} label={`${m}`} active={minutes === m} onPress={() => setMinutes(m)} />)}
      </Row>
      <Label>Difficulté ressentie</Label>
      <Scale value={rpe} onChange={setRpe} labels={['Facile', 'Maximale']} />
      <Label>Sensations</Label>
      <OneChip value={feeling} options={FEELINGS} onChange={(f) => setFeeling(f === feeling ? undefined : f)} />

      <Label>Performances (facultatif)</Label>
      {perfs.map((p) => (
        <View key={p.key} style={styles.perf}>
          <Row style={{ gap: 8 }}>
            <View style={{ flex: 1 }}>
              {p.recId ? <T v="label">{p.name}</T> : <Field value={p.name} onChangeText={(t) => setPerfs((x) => x.map((y) => (y.key === p.key ? { ...y, name: t } : y)))} placeholder="Ex. Tractions, Développé couché" />}
            </View>
            <IconBtn name="trash" size={15} color={C.text3} onPress={() => setPerfs((x) => x.filter((y) => y.key !== p.key))} />
          </Row>
          {!p.recId && <View style={{ marginTop: 8 }}><OneChip value={p.unit} options={UNIT_SUGGESTIONS} onChange={(u) => setPerfs((x) => x.map((y) => (y.key === p.key ? { ...y, unit: u } : y)))} /></View>}
          <View style={{ marginTop: 8 }}><NumField value={p.value} onChange={(v) => setPerfs((x) => x.map((y) => (y.key === p.key ? { ...y, value: v } : y)))} placeholder="Valeur" suffix={p.unit} /></View>
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {data.recordDefs.filter((d) => !perfs.some((p) => p.recId === d.id)).slice(0, 8).map((d) => (
          <Chip key={d.id} label={d.name} icon="trophy" onPress={() => setPerfs((x) => [...x, { key: uid(), recId: d.id, name: d.name, unit: d.unit }])} />
        ))}
        <Chip label="Nouvelle perf" icon="plus" onPress={() => setPerfs((x) => [...x, { key: uid(), name: '', unit: 'rép.' }])} />
      </View>

      <Label>Note (facultatif)</Label>
      <Field value={note} onChangeText={setNote} placeholder="Ce que tu veux retenir" multiline />
      <Label>Date</Label>
      <DatePick value={day} onChange={setDay} />
      <Btn label={editing ? 'Enregistrer les modifications' : 'Enregistrer'} icon="check" style={{ marginTop: S.lg }} onPress={save} />
    </Sheet>
  );
}

/* ───────── Nouveau record (définition) ───────── */
export function RecordDefSheet({ visible, onClose, onCreated, def }: { visible: boolean; onClose: () => void; onCreated?: (id: string) => void; def?: RecordDef | null }) {
  const add = useStore((s) => s.addRecordDef);
  const update = useStore((s) => s.updateRecordDef);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('rép.');
  const [better, setBetter] = useState<'up' | 'down'>('up');
  useEffect(() => { if (visible) { setName(def?.name ?? ''); setUnit(def?.unit ?? 'rép.'); setBetter(def?.better ?? 'up'); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} title={def ? 'Modifier le record' : 'Nouveau record'}>
      <Label first>Nom</Label>
      <Field value={name} onChangeText={setName} placeholder="Ex. Pompes, 5 km, Tractions, Squat" autoFocus={!def} />
      <Row style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        {['Pompes', 'Burpees en 1 min', 'Gainage', 'Tractions', 'Course 5 km', 'Vélo 20 km', 'Natation 50 m'].map((n) => <Chip key={n} label={n} onPress={() => { setName(n); setUnit(n === 'Gainage' ? 's' : /km|50 m/.test(n) ? 'min' : 'rép.'); setBetter(/km|50 m/.test(n) ? 'down' : 'up'); }} />)}
      </Row>
      <Label>Unité</Label>
      <OneChip value={unit} options={UNIT_SUGGESTIONS} onChange={setUnit} />
      <Field value={unit} onChangeText={setUnit} placeholder="Ou tape ton unité" style={{ marginTop: 8 }} />
      <Label>Le record, c’est</Label>
      <Row style={{ gap: 8 }}>
        <Chip label="Plus c’est haut, mieux c’est" active={better === 'up'} onPress={() => setBetter('up')} />
        <Chip label="Plus c’est bas" active={better === 'down'} onPress={() => setBetter('down')} />
      </Row>
      <Btn label="Enregistrer" icon="check" disabled={!name.trim() || !unit.trim()} style={{ marginTop: S.lg }} onPress={() => {
        if (def) update(def.id, { name: name.trim(), unit: unit.trim(), better });
        else { const id = add({ name: name.trim(), unit: unit.trim(), better }); onCreated?.(id); }
        success(); onClose();
      }} />
    </Sheet>
  );
}

/* ───────── Nouvelle valeur pour un record ───────── */
export function RecordEntrySheet({ visible, onClose, def, onRecord }: { visible: boolean; onClose: () => void; def: RecordDef | null; onRecord: (isBest: boolean) => void }) {
  const data = useData();
  const addEntry = useStore((s) => s.addRecordEntry);
  const [value, setValue] = useState<number | undefined>();
  const [date, setDate] = useState(dateKey(new Date()));
  const [note, setNote] = useState('');
  useEffect(() => { if (visible) { setValue(undefined); setDate(dateKey(new Date())); setNote(''); } }, [visible]);
  if (!def) return null;
  return (
    <Sheet visible={visible} onClose={onClose} title={def.name}>
      <Label first>{`Valeur (${def.unit})`}</Label>
      <NumField key={String(visible)} value={value} onChange={setValue} placeholder="Ta performance" suffix={def.unit} />
      <Label>Date</Label>
      <DatePick value={date} onChange={setDate} />
      <Label>Note (facultatif)</Label>
      <Field value={note} onChangeText={setNote} placeholder="Conditions, ressenti…" />
      <Btn label="Ajouter" icon="check" disabled={!value} style={{ marginTop: S.lg }} onPress={() => {
        const es = entriesOf(data, def.id);
        const isBest = es.length > 0 && beats(def, es, value!);
        addEntry({ recId: def.id, value: value!, date, note: note.trim() || undefined });
        onRecord(isBest); onClose();
      }} />
    </Sheet>
  );
}

/* ───────── Objectif sportif ───────── */
export function GoalSheet({ visible, onClose, goal }: { visible: boolean; onClose: () => void; goal?: Goal | null }) {
  const save = useStore((s) => s.saveGoal);
  const remove = useStore((s) => s.removeGoal);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState(dateKey(new Date()));
  useEffect(() => { if (visible) { setTitle(goal?.title ?? ''); setDesc(goal?.description ?? ''); setDate(goal?.date ?? dateKey(new Date(Date.now() + 30 * 86400000))); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} title={goal ? 'Modifier l’objectif' : 'Nouvel objectif'}>
      <Label first>Nom</Label>
      <Field value={title} onChangeText={setTitle} placeholder="Ex. Road to HYROX" />
      <Row style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        {['Road to HYROX', 'Sélections multisports du lycée', 'Première compétition', 'Défi cycliste'].map((n) => <Chip key={n} label={n} onPress={() => setTitle(n)} />)}
      </Row>
      <Label>Description</Label>
      <Field value={desc} onChangeText={setDesc} placeholder="Pourquoi, et à quoi ressemble la réussite" multiline />
      <Label>Date</Label>
      <DatePick value={date} onChange={setDate} />
      <Btn label="Enregistrer" icon="check" disabled={!title.trim()} style={{ marginTop: S.lg }} onPress={() => { save({ id: goal?.id ?? uid(), title: title.trim(), description: desc.trim(), date, createdAt: goal?.createdAt ?? dateKey(new Date()), done: goal?.done }); success(); onClose(); }} />
      {goal && (
        <Row style={{ gap: 10, marginTop: 10 }}>
          <Btn label={goal.done ? 'Remettre en cours' : 'Marquer atteint'} kind="soft" style={{ flex: 1 }} onPress={() => { save({ ...goal, done: !goal.done }); onClose(); }} />
          <Btn label="Supprimer" kind="danger" style={{ flex: 1 }} onPress={() => { remove(goal.id); onClose(); }} />
        </Row>
      )}
    </Sheet>
  );
}

/* ───────── Mesures (facultatives, sans jugement) ───────── */
export function MeasureSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const data = useData();
  const add = useStore((s) => s.addMeasure);
  const last = data.measures[data.measures.length - 1];
  const [h, setH] = useState<number | undefined>();
  const [w, setW] = useState<number | undefined>();
  const [fat, setFat] = useState<number | undefined>();
  const [date, setDate] = useState(dateKey(new Date()));
  useEffect(() => { if (visible) { setH(last?.heightCm); setW(last?.weightKg); setFat(last?.fatPct); setDate(dateKey(new Date())); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} title="Mes mesures">
      <Label first>Taille</Label>
      <NumField key={`h${visible}`} value={h} onChange={setH} placeholder="Ex. 178" suffix="cm" />
      <Label>Poids</Label>
      <NumField key={`w${visible}`} value={w} onChange={setW} placeholder="Ex. 68,4" suffix="kg" />
      <Label>Masse grasse (facultatif)</Label>
      <NumField key={`f${visible}`} value={fat} onChange={setFat} placeholder="Ex. 14,8" suffix="%" />
      <Label>Date</Label>
      <DatePick value={date} onChange={setDate} />
      <T v="small" style={{ marginTop: 10, color: C.text3 }}>Juste un suivi. Aucun objectif de poids, aucune note.</T>
      <Btn label="Enregistrer" icon="check" disabled={!h && !w && !fat} style={{ marginTop: S.lg }} onPress={() => { add({ date, heightCm: h, weightKg: w, fatPct: fat }); success(); onClose(); }} />
    </Sheet>
  );
}

/* ───────── Repas (simple, sans calories) ───────── */
export function MealSheet({ visible, onClose, date }: { visible: boolean; onClose: () => void; date: string }) {
  const add = useStore((s) => s.addMeal);
  const [tag, setTag] = useState<string | undefined>();
  const [text, setText] = useState(''), [full, setFull] = useState<number | undefined>(), [en, setEn] = useState<number | undefined>();
  useEffect(() => {
    if (!visible) return;
    setText(''); setFull(undefined); setEn(undefined);
    const m = nowMin();
    setTag(m < 630 ? 'Petit-déjeuner' : m < 900 ? 'Déjeuner' : m < 1110 ? 'Goûter' : 'Dîner');
  }, [visible]);
  return (
    <Sheet visible={visible} onClose={onClose} title="Noter un repas">
      <OneChip value={tag} options={MEAL_TAGS} onChange={setTag} />
      <Label>Ce que tu as mangé, ou une observation</Label>
      <Field value={text} onChangeText={setText} placeholder="Ex. pâtes, poulet, une pomme" multiline />
      <Label>Satiété (facultatif)</Label><Scale max={5} value={full} onChange={setFull} labels={['Encore faim', 'Rassasié']} />
      <Label>Énergie après (facultatif)</Label><Scale max={5} value={en} onChange={setEn} labels={['Basse', 'Haute']} />
      <Btn label="Enregistrer" icon="check" disabled={!text.trim()} style={{ marginTop: S.lg }} onPress={() => { const d = new Date(); add({ date, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, text: text.trim(), tag, fullness: full, energy: en }); success(); onClose(); }} />
    </Sheet>
  );
}

/* ───────── Récupération du jour ───────── */
export function RecoverySheet({ visible, onClose, date }: { visible: boolean; onClose: () => void; date: string }) {
  const data = useData();
  const setRec = useStore((s) => s.setRecovery);
  const r = data.recovery[date] ?? {};
  const [pain, setPain] = useState(r.pain ?? '');
  useEffect(() => { if (visible) setPain(data.recovery[date]?.pain ?? ''); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} title="Récupération">
      <Label first>Énergie</Label>
      <Scale max={5} value={r.energy} onChange={(n) => setRec(date, { energy: n })} labels={['Vide', 'À fond']} />
      <Label>Fatigue</Label>
      <Scale max={5} value={r.fatigue} onChange={(n) => setRec(date, { fatigue: n })} labels={['Aucune', 'Épuisé']} />
      <Label>Courbatures</Label>
      <Scale max={5} value={r.soreness} onChange={(n) => setRec(date, { soreness: n })} labels={['Aucune', 'Fortes']} />
      <Label>Douleur éventuelle</Label>
      <Field value={pain} onChangeText={setPain} placeholder="Ex. genou droit en descendant les escaliers" />
      <T v="small" style={{ marginTop: 8, color: C.text3 }}>Une douleur qui dure ou qui augmente : parles-en à un médecin ou un kiné.</T>
      <Btn label="Fermer" icon="check" style={{ marginTop: S.lg }} onPress={() => { setRec(date, { pain: pain.trim() || undefined }); success(); onClose(); }} />
    </Sheet>
  );
}

/* ───────── Programme d’un jour de la semaine ───────── */
export function ProgramDaySheet({ visible, onClose, weekday }: { visible: boolean; onClose: () => void; weekday: number }) {
  const data = useData();
  const setDay = useStore((s) => s.setProgramDay);
  const day = data.program[weekday] ?? { groups: [] };
  const [groups, setGroups] = useState<string[]>([]);
  const [extra, setExtra] = useState('');
  useEffect(() => { if (visible) { setGroups([...day.groups]); setExtra(day.extra ?? ''); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (i: number, d: number) => setGroups((g) => { const x = [...g]; const j = i + d; if (j < 0 || j >= x.length) return x; [x[i], x[j]] = [x[j], x[i]]; return x; });
  return (
    <Sheet visible={visible} onClose={onClose} title={DAY_NAME[weekday]}>
      <Label first>Groupes, par ordre de priorité</Label>
      {groups.length === 0 && <T v="body">Jour de repos.</T>}
      {groups.map((g, i) => (
        <Row key={g + i} style={styles.line}>
          <Text style={styles.idx}>{i + 1}</Text>
          <T v="label" style={{ flex: 1 }}>{g}</T>
          <IconBtn name="back" size={14} color={C.text3} onPress={() => move(i, -1)} style={{ transform: [{ rotate: '90deg' }] }} />
          <IconBtn name="back" size={14} color={C.text3} onPress={() => move(i, 1)} style={{ transform: [{ rotate: '-90deg' }] }} />
          <IconBtn name="close" size={14} color={C.text3} onPress={() => setGroups((x) => x.filter((_, j) => j !== i))} />
        </Row>
      ))}
      <Label>Ajouter</Label>
      <MultiChips value={[]} options={GROUP_SUGGESTIONS.filter((g) => !groups.includes(g))} onChange={(v) => setGroups((x) => [...x, ...v.filter((n) => !x.includes(n))])} addLabel="Autre groupe" />
      <Label>Précision (facultatif)</Label>
      <Field value={extra} onChangeText={setExtra} placeholder="Ex. Piscine l’après-midi" />
      <Btn label="Enregistrer" icon="check" style={{ marginTop: S.lg }} onPress={() => { setDay(weekday, { groups, extra: extra.trim() || undefined }); success(); onClose(); }} />
    </Sheet>
  );
}

/* ───────── Adapter la séance d’un jour ───────── */
export function AdaptSheet({ visible, onClose, date, groups }: { visible: boolean; onClose: () => void; date: string; groups: string[] }) {
  const data = useData();
  const setOverride = useStore((s) => s.setOverride);
  const cur = data.overrides[date];
  const [replace, setReplace] = useState<string[] | null>(null);
  useEffect(() => { if (visible) setReplace(null); }, [visible]);
  const apply = (o: DayOverride | null) => { setOverride(date, o); tap(); onClose(); };
  return (
    <Sheet visible={visible} onClose={onClose} title="Adapter la séance">
      {replace === null ? (
        <View style={{ gap: 10 }}>
          <Option icon="leaf" title="Alléger" sub="Moins de séries, intensité modérée. Récupération ou sport à l’école." on={cur?.status === 'light'} onPress={() => apply({ status: 'light' })} />
          <Option icon="edit" title="Remplacer" sub="Choisir d’autres groupes pour aujourd’hui." on={cur?.status === 'replace'} onPress={() => setReplace(cur?.groups ?? [])} />
          <Option icon="moon" title="Annuler" sub="Repos aujourd’hui. Le programme reprend demain." on={cur?.status === 'cancel'} onPress={() => apply({ status: 'cancel' })} />
          {cur && <Btn label="Revenir au programme" kind="ghost" style={{ marginTop: 6 }} onPress={() => apply(null)} />}
        </View>
      ) : (
        <>
          <Label first>Groupes du jour</Label>
          <MultiChips value={replace} options={[...groups, ...GROUP_SUGGESTIONS.filter((g) => !groups.includes(g))]} onChange={setReplace} />
          <Btn label="Valider" icon="check" disabled={!replace.length} style={{ marginTop: S.lg }} onPress={() => apply({ status: 'replace', groups: replace })} />
        </>
      )}
    </Sheet>
  );
}

function Option({ icon, title, sub, on, onPress }: { icon: string; title: string; sub: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.opt, on && { borderColor: C.accent }]}>
      <View style={styles.optIc}><Icon name={icon} size={18} color={C.accent} /></View>
      <View style={{ flex: 1 }}>
        <T v="h3">{title}</T>
        <T v="small">{sub}</T>
      </View>
      {on && <Icon name="check" size={18} color={C.accent} stroke={2.2} />}
    </Pressable>
  );
}

/* ───────── Exercice personnel ───────── */
export function ExerciseSheet({ visible, onClose, group, ex }: { visible: boolean; onClose: () => void; group: string; ex?: PlanExercise | null }) {
  const save = useStore((s) => s.saveGroupExercise);
  const remove = useStore((s) => s.removeGroupExercise);
  const [name, setName] = useState('');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState('10');
  const [kg, setKg] = useState<number | undefined>();
  const [rest, setRest] = useState(90);
  const [video, setVideo] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!visible) return;
    setName(ex?.name ?? ''); setSets(ex?.sets ?? 3); setReps(ex?.reps ?? '10'); setKg(ex?.kg); setRest(ex?.restSec ?? 90); setVideo(ex?.video ?? ''); setNote(ex?.note ?? '');
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose} title={ex ? 'Modifier l’exercice' : `Exercice · ${group}`}>
      <Label first>Nom</Label>
      <Field value={name} onChangeText={setName} placeholder="Ex. Curl incliné haltères" autoFocus={!ex} />
      <Label>Séries et répétitions</Label>
      <Row style={{ gap: 10 }}>
        <Stepper value={sets} onChange={setSets} min={1} max={15} format={(n) => `${n} séries`} />
        <View style={{ flex: 1 }}><Field value={reps} onChangeText={setReps} placeholder="10 ou 8-12 ou 45 s" /></View>
      </Row>
      <Label>Charge (facultatif)</Label>
      <NumField key={`kg${visible}`} value={kg} onChange={setKg} placeholder="Poids du corps si vide" suffix="kg" />
      <Label>Repos entre les séries</Label>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        <Stepper value={rest} onChange={setRest} step={15} min={0} max={600} format={(n) => (n >= 60 ? `${Math.floor(n / 60)} min${n % 60 ? ` ${n % 60}` : ''}` : `${n} s`)} />
        {[60, 90, 120].map((s) => <Chip key={s} label={`${s} s`} active={rest === s} onPress={() => setRest(s)} />)}
      </Row>
      <Label>Vidéo de référence (facultatif)</Label>
      <Field value={video} onChangeText={setVideo} placeholder="Lien YouTube, Instagram…" keyboardType="url" />
      <Label>Consigne (facultatif)</Label>
      <Field value={note} onChangeText={setNote} placeholder="Ex. coudes fixes, descente lente" />
      <Btn label="Enregistrer" icon="check" disabled={!name.trim()} style={{ marginTop: S.lg }} onPress={() => { save(group, { id: ex?.id ?? uid(), name: name.trim(), sets, reps: reps.trim() || '10', kg, restSec: rest, video: video.trim() || undefined, note: note.trim() || undefined }); success(); onClose(); }} />
      {ex && <Btn label="Supprimer l’exercice" kind="danger" style={{ marginTop: 10 }} onPress={() => { remove(group, ex.id); onClose(); }} />}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  round: { backgroundColor: C.cardStrong, padding: 12 },
  big: { fontFamily: F.display, fontSize: 40, color: C.text, fontVariant: ['tabular-nums'] },
  perf: { backgroundColor: C.fill, borderRadius: 18, padding: 12, marginBottom: 10 },
  line: { gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  idx: { fontFamily: F.semi, fontSize: 13, color: C.accent, width: 18 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.fill, borderWidth: 1, borderColor: 'transparent' },
  optIc: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
