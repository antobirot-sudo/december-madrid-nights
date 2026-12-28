import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { C, F, S } from '../theme';
import { Head, LineRow, TabPage, useData } from '../components/layout';
import { Btn, Chip, Field, Glass, IconBtn, Row, Segmented, Sheet, T } from '../components/ui';
import { Press } from '../components/anim';
import { Icon } from '../components/Icon';
import { DurationPicker, Slider } from '../components/controls';
import { DatePick, Label, MultiChips, NumField, OneChip } from '../components/forms';
import { LogSheet, ProgramDaySheet } from '../components/sheets';
import { WeekDots } from '../components/week';
import { RepereRow, RepereSheet, fmtShort } from '../components/repere';
import { toast } from '../components/toast';
import { useStore } from '../store';
import { useNav } from '../nav';
import { engine } from '../signal/engine';
import { haptic } from '../lib/haptics';
import { FEELINGS, GROUP_SUGGESTIONS } from '../data/nival';
import { WorkoutDetails, WorkoutEntry } from '../types';
import { benchmark, kmOf, lastDays } from '../lib/analysis';
import { minutesOf, planFor, planTitle, sportOf, weekDates, workoutsOn } from '../lib/nival';
import { DAY_NAME, addDays, dateKey, fmtDuration, parseKey, weekdayOf } from '../lib/time';

export const ACTIVITIES = ['Musculation', 'Course à pied', 'Natation', 'Vélo', 'Escalade', 'Boxe', 'Marche', 'Pliométrie', 'Ski', 'Sport à l’école', 'Mobilité'];
type Tab = 'log' | 'week' | 'marks' | 'past';

/* Champs propres à chaque sport, affichés seulement quand ils ont un sens. */
function Details({ sport, v, set }: { sport: string; v: WorkoutDetails; set: (d: WorkoutDetails) => void }) {
  const num = (k: keyof WorkoutDetails, label: string, suffix: string) => <View key={k}><Label>{label}</Label><NumField value={v[k] as number | undefined} onChange={(n) => set({ ...v, [k]: n })} placeholder="Facultatif" suffix={suffix} /></View>;
  if (/course|marche|ski/i.test(sport)) return <>{num('distanceKm', 'Distance', 'km')}{/ski/i.test(sport) && num('elevationM', 'Dénivelé', 'm')}</>;
  if (/natation/i.test(sport)) return <>{num('distanceM', 'Distance', 'm')}<Label>Nage</Label><OneChip value={v.stroke} options={['Crawl', 'Brasse', 'Dos', 'Papillon', 'Mixte']} onChange={(x) => set({ ...v, stroke: x === v.stroke ? undefined : x })} /></>;
  if (/vélo/i.test(sport)) return <>{num('distanceKm', 'Distance', 'km')}{num('elevationM', 'Dénivelé', 'm')}</>;
  if (/escalade/i.test(sport)) return <><Label>Cotation la plus haute</Label><Field value={v.grade ?? ''} onChangeText={(g) => set({ ...v, grade: g || undefined })} placeholder="Ex. 6B ou V4" />{num('blocks', 'Blocs ou voies réussis', '')}</>;
  if (/boxe/i.test(sport)) return num('rounds', 'Rounds', '');
  return null;
}
export function detailText(w: WorkoutEntry) {
  const d = w.details, out: string[] = []; if (!d) return '';
  const km = kmOf(w); if (km) { out.push(d.distanceM ? `${d.distanceM} m` : `${String(km).replace('.', ',')} km`); if (/course/i.test(sportOf(w)) && w.durationSec) { const p = Math.round(w.durationSec / km); out.push(`${Math.floor(p / 60)}:${String(p % 60).padStart(2, '0')} /km`); } }
  if (d.stroke) out.push(d.stroke); if (d.elevationM) out.push(`D+ ${d.elevationM} m`); if (d.grade) out.push(d.grade); if (d.blocks) out.push(`${d.blocks} blocs`); if (d.rounds) out.push(`${d.rounds} rounds`);
  return out.join(' · ');
}

export default function SportScreen() {
  const data = useData(), nav = useNav(), route = useRoute(), now = new Date(), today = dateKey(now);
  const [tab, setTab] = useState<Tab>('log');
  const want = (route.params as { sport?: string } | undefined);
  useEffect(() => { if (want) { setTab('log'); if (want.sport) setSport(want.sport); } }, [want]);
  const add = useStore((s) => s.addWorkout), remove = useStore((s) => s.removeWorkout), addDisc = useStore((s) => s.addDiscipline);
  const lastSport = data.workouts.find((w) => w.status !== 'rest');
  const [sport, setSport] = useState(lastSport ? sportOf(lastSport) : 'Musculation');
  const [min, setMin] = useState(45), [rpe, setRpe] = useState(6), [muscles, setMuscles] = useState<string[]>([]), [note, setNote] = useState(''), [feeling, setFeeling] = useState<string | undefined>(), [date, setDate] = useState(today), [det, setDet] = useState<WorkoutDetails>({});
  const [pick, setPick] = useState(false), [more, setMore] = useState(false), [custom, setCustom] = useState(''), [saved, setSaved] = useState(false);
  const busy = useRef(false);
  const mine = (data.settings.sports?.length ? data.settings.sports : ACTIVITIES), all = [...new Set([...mine, ...ACTIVITIES, ...data.disciplines])];
  const plan = planFor(data, parseKey(date));
  const extras = [date !== today ? fmtShort(date) : '', muscles.slice(0, 2).join(', ') + (muscles.length > 2 ? ` +${muscles.length - 2}` : ''), Object.values(det).some(Boolean) ? 'détails' : '', feeling ?? '', note ? 'note' : ''].filter(Boolean).join(' · ');

  const save = () => {
    if (busy.current) return; busy.current = true; // un double appui n’enregistre qu’une séance
    const clean = Object.fromEntries(Object.entries(det).filter(([, v]) => v !== undefined && v !== '')) as WorkoutDetails;
    const title = muscles.length ? `${sport === 'Musculation' ? '' : `${sport} · `}${muscles.slice(0, 3).join(' · ')}` : sport;
    const id = add({ date, sport, muscles, durationSec: min * 60, rpe, feeling, notes: note.trim() || undefined, title, sessionId: 'nival', status: 'done', setsDone: 0, setsPlanned: 0, ...(Object.keys(clean).length ? { details: clean } : {}) });
    if (!ACTIVITIES.includes(sport)) addDisc(sport);
    haptic.double(); engine.setFlow(5); setSaved(true);
    toast(`${sport} · ${fmtDuration(min)}`, () => remove(id));
    setMuscles([]); setNote(''); setFeeling(undefined); setDet({}); setDate(today);
    setTimeout(() => { setSaved(false); busy.current = false; }, 1300);
  };

  const tabs = <Segmented value={tab} onChange={(t) => { setTab(t); engine.setScroll(0); engine.setFade(t === 'log' ? 1 : 0.4); }} options={[{ key: 'log', label: 'Noter' }, { key: 'week', label: 'Semaine' }, { key: 'marks', label: 'Repères' }, { key: 'past', label: 'Passé' }]} />;
  const timers = <Press scaleTo={0.9} accessibilityLabel="Minuteurs et chronomètres" onPress={() => { haptic.value(); nav.navigate('Timer', {}); }} style={s.round}><Icon name="timer" size={25} color={C.text} stroke={1.6} /></Press>;

  if (tab !== 'log') return (
    <TabPage key={tab} route="Sport" tone="sport" scene="sport" title="Sport" right={timers} gap={12} fadeAt={200}>
      {tabs}
      {tab === 'week' && <Week />}
      {tab === 'marks' && <Marks />}
      {tab === 'past' && <Past />}
    </TabPage>
  );
  return (
    <TabPage route="Sport" tone="sport" scene="sport" title="Sport" right={timers} fixed>
      <View style={{ flex: 1, paddingHorizontal: S.lg, paddingTop: 10 }}>
        {tabs}
        <Glass strong onPress={() => setPick(true)} label={`Activité : ${sport}. Changer`} style={s.drop}><Row><Text style={s.sport}>{sport}</Text><View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={19} color={C.text} stroke={1.9} /></View></Row></Glass>
        <DurationPicker value={min} onChange={setMin} style={{ flex: 1 }} />
        <Row style={{ justifyContent: 'space-between' }}><Text style={s.lab}>Intensité</Text><Text style={s.lab}>{rpe}/10</Text></Row>
        <Slider label="Intensité ressentie" value={rpe} onChange={setRpe} />
        <Pressable accessibilityRole="button" onPress={() => { haptic.value(); setMore(true); }} style={s.more}><Icon name="plus" size={15} color={C.text2} stroke={1.9} /><Text style={s.moreTxt} numberOfLines={1}>{extras || (/muscu/i.test(sport) ? 'Muscles, note, date' : 'Distance, note, date')}</Text></Pressable>
        <Btn label={saved ? 'Enregistré' : 'Enregistrer'} icon={saved ? 'check' : undefined} trailing={saved ? undefined : 'arrow'} onPress={save} />
      </View>
      <Sheet visible={pick} onClose={() => setPick(false)} title="Activité">
        <View style={s.wrap}>{all.map((a) => <Chip key={a} label={a} active={a === sport} onPress={() => { setSport(a); setDet({}); setPick(false); }} />)}</View>
        <Label>Autre activité</Label>
        <Row style={{ gap: 10 }}><View style={{ flex: 1 }}><Field value={custom} onChangeText={setCustom} placeholder="Ex. Tennis" /></View><Btn small label="Choisir" disabled={!custom.trim()} onPress={() => { setSport(custom.trim()); addDisc(custom.trim()); setCustom(''); setPick(false); }} /></Row>
      </Sheet>
      <Sheet visible={more} onClose={() => setMore(false)} title={sport}>
        {/muscu|pliom|mobilit|école/i.test(sport) && <><Label first>Groupes musculaires</Label><MultiChips value={muscles} onChange={setMuscles} options={[...new Set([...plan.groups, ...GROUP_SUGGESTIONS])].slice(0, 14)} /></>}
        <Details sport={sport} v={det} set={setDet} />
        <Label>Sensations</Label><OneChip value={feeling} options={FEELINGS} onChange={(f) => setFeeling(f === feeling ? undefined : f)} />
        <Label>Note</Label><Field value={note} onChangeText={setNote} placeholder="Ce que tu veux retenir" multiline />
        <Label>Date</Label><DatePick value={date} onChange={(k) => k <= today && setDate(k)} />
        <Btn label="Valider" style={{ marginTop: S.lg }} onPress={() => setMore(false)} />
      </Sheet>
    </TabPage>
  );
}

function Week() {
  const data = useData(), nav = useNav(); const [off, setOff] = useState(0), [edit, setEdit] = useState<number | null>(null);
  const now = new Date(), base = addDays(now, off * 7), days = weekDates(base), ws = days.flatMap((d) => workoutsOn(data, dateKey(d)));
  return <>
    <Row style={{ justifyContent: 'space-between', marginTop: 18 }}><IconBtn name="back" label="Semaine précédente" size={18} onPress={() => setOff(off - 1)} style={s.nav} /><T v="h3">{off === 0 ? 'Cette semaine' : `${days[0].getDate()}/${days[0].getMonth() + 1} – ${days[6].getDate()}/${days[6].getMonth() + 1}`}</T><IconBtn name="chevron" label="Semaine suivante" size={18} onPress={() => setOff(off + 1)} style={s.nav} /></Row>
    <Glass style={{ marginTop: 10 }}><WeekDots data={data} now={base} showDates onSelect={(k) => nav.navigate('Session', { date: k })} /><T v="small" style={{ textAlign: 'center', marginTop: 14 }}>{ws.length} séance{ws.length > 1 ? 's' : ''} · {fmtDuration(minutesOf(ws))}</T></Glass>
    <Head eyebrow="Se répète chaque semaine" title="Mon programme" />
    <Glass style={{ paddingVertical: 4 }}>{data.program.map((p, i) => <LineRow key={i} label={DAY_NAME[i]} sub={p.groups.length ? p.groups.join(', ') : 'Repos'} value={p.extra ? '＋' : undefined} last={i === 6} onPress={() => { haptic.value(); setEdit(i); }} />)}</Glass>
    <T v="small" style={{ marginTop: 10 }}>Pour changer un seul jour, touche-le dans la semaine puis « Adapter » : le programme habituel ne bouge pas.</T>
    <ProgramDaySheet visible={edit !== null} weekday={edit ?? 0} onClose={() => setEdit(null)} />
  </>;
}
function Marks() {
  const data = useData(), nav = useNav(); const [days, setDays] = useState(30), [open, setOpen] = useState(false);
  const list = data.recordDefs.map((d) => benchmark(data, d, lastDays(new Date(), days))).sort((a, b) => (b.last?.date ?? '').localeCompare(a.last?.date ?? ''));
  return <>
    <View style={[s.wrap, { marginTop: 16 }]}>{[7, 14, 30, 90, 365].map((n) => <Chip key={n} label={n === 365 ? '1 an' : `${n} j`} active={days === n} onPress={() => setDays(n)} />)}</View>
    <Glass style={{ marginTop: 14, paddingVertical: list.length ? 4 : 18 }}>{list.length ? list.map((b, i) => <RepereRow key={b.def.id} b={b} last={i === list.length - 1} onPress={() => { haptic.value(); nav.navigate('Record', { id: b.def.id }); }} />) : <T v="body">Choisis quelques exercices à suivre : développé couché, tractions, 5 km… Une valeur par semaine suffit.</T>}</Glass>
    <Btn label="Noter un repère" trailing="arrow" style={{ marginTop: 16 }} onPress={() => setOpen(true)} />
    <RepereSheet visible={open} onClose={() => setOpen(false)} />
  </>;
}
function Past() {
  const data = useData(), remove = useStore((x) => x.removeWorkout); const [n, setN] = useState(30), [edit, setEdit] = useState<WorkoutEntry | null>(null);
  const list = useMemo(() => data.workouts.filter((w) => w.status !== 'rest').sort((a, b) => b.date.localeCompare(a.date)), [data.workouts]);
  const del = (w: WorkoutEntry) => { const go = () => remove(w.id); if (Platform.OS === 'web') return go(); Alert.alert('Supprimer cette séance ?', `${w.title}, ${fmtShort(w.date)}`, [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: go }]); };
  if (!list.length) return <Glass style={{ marginTop: 16 }}><T v="body">Ta première séance apparaîtra ici.</T></Glass>;
  return <>
    <Glass style={{ marginTop: 16, paddingVertical: 4 }}>{list.slice(0, n).map((w, i) => <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`Modifier ${w.title}`} onPress={() => { haptic.value(); setEdit(w); }} onLongPress={() => { haptic.long(); del(w); }} style={[s.row, i > 0 && s.sep]}><View style={{ width: 54 }}><Text style={s.dd}>{fmtShort(w.date)}</Text><T v="small" style={{ fontSize: 11.5, color: C.text3 }}>{DAY_NAME[weekdayOf(parseKey(w.date))].slice(0, 3)}.</T></View><View style={{ flex: 1 }}><T v="label" numberOfLines={1}>{w.title}</T><T v="small" numberOfLines={1}>{[fmtDuration(Math.round(w.durationSec / 60)), w.rpe ? `${w.rpe}/10` : '', detailText(w), w.notes ?? ''].filter(Boolean).join(' · ')}</T></View><Icon name="edit" size={15} color={C.text3} /></Pressable>)}</Glass>
    <T v="small" style={{ marginTop: 10, textAlign: 'center', color: C.text3 }}>Touche pour modifier, appui long pour supprimer.</T>
    {n < list.length && <Btn small kind="ghost" label={`Voir plus (${list.length - n})`} style={{ marginTop: 12, alignSelf: 'center' }} onPress={() => setN(n + 60)} />}
    <LogSheet visible={!!edit} editing={edit} date={edit?.date ?? dateKey(new Date())} onClose={() => setEdit(null)} onSaved={() => toast('Séance modifiée')} />
  </>;
}
const s = StyleSheet.create({
  round: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border, backgroundColor: 'rgba(16,15,26,0.85)' }, nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  drop: { borderRadius: 999, paddingVertical: 14, paddingHorizontal: 24, marginTop: 12 }, sport: { flex: 1, fontFamily: F.medium, fontSize: 20, color: C.text, letterSpacing: -0.3 }, lab: { fontFamily: F.medium, fontSize: 18, color: C.text, letterSpacing: -0.2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginBottom: 4 }, moreTxt: { flex: 1, fontFamily: F.medium, fontSize: 14.5, color: C.text2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62 }, sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep }, dd: { fontFamily: F.semi, fontSize: 13.5, color: C.text },
});
