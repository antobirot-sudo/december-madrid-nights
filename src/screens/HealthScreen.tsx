import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { C, F, S } from '../theme';
import { Head, LineRow, TabPage, useData } from '../components/layout';
import { Btn, Chip, Field, Glass, IconBtn, Row, Sheet, Stepper, T } from '../components/ui';
import { Press } from '../components/anim';
import { Icon } from '../components/Icon';
import { SceneZone, SignalChart } from '../components/controls';
import { DatePick, Label, OneChip, Scale } from '../components/forms';
import { MealSheet, SleepSheet } from '../components/sheets';
import { FaceCare } from '../components/FaceCare';
import { WaterSheet, pour } from '../components/water';
import { fmtShort } from '../components/repere';
import { toast } from '../components/toast';
import { useStore } from '../store';
import { useVault } from '../vault';
import { HealthTab, useNav } from '../nav';
import { engine } from '../signal/engine';
import type { SceneName } from '../signal/shapes';
import { haptic } from '../lib/haptics';
import { BODY_ZONES, FACE_ZONES, SKIN_FEELS, ZONE_FEELS } from '../data/zones';
import { SkinProduct, SkinSlot } from '../types';
import { lastDays, series, summary, workoutsIn } from '../lib/analysis';
import { sleepOf, waterGoal, waterOf } from '../lib/nival';
import { DAY_NAME, dateKey, fmtDuration, parseKey, uid, weekdayOf } from '../lib/time';
import { liters } from './HomeScreen';

const TABS: { key: HealthTab; label: string; scene: SceneName }[] = [{ key: 'eau', label: 'Eau', scene: 'drop' }, { key: 'sommeil', label: 'Sommeil', scene: 'moon' }, { key: 'visage', label: 'Visage', scene: 'face' }, { key: 'recup', label: 'Récupération', scene: 'body' }, { key: 'repas', label: 'Repas', scene: 'calm' }, { key: 'journal', label: 'Journal', scene: 'calm' }];
type P = { y: React.MutableRefObject<number>; zone: number };

export default function HealthScreen() {
  const route = useRoute(), want = (route.params as { tab?: HealthTab } | undefined);
  const [tab, setTab] = useState<HealthTab>(want?.tab ?? 'eau');
  useEffect(() => { if (want?.tab) setTab(want.tab); }, [want]);
  const y = useRef(0), sc = useRef<any>(null), { height } = useWindowDimensions();
  const cur = TABS.find((t) => t.key === tab)!;
  // la scène est ancrée à une fraction de l’écran : la place réservée suit la même fraction
  const zone = Math.max(250, height * (tab === 'recup' ? 0.44 : tab === 'visage' ? 0.42 : 0.41));
  const pick = (k: HealthTab) => { haptic.tab(); y.current = 0; sc.current?.scrollTo({ y: 0, animated: false }); engine.setScroll(0); setTab(k); };
  return (
    <TabPage route="Health" tone="health" scene={cur.scene} title="Santé" scrollRef={sc} onScrollY={(v) => { y.current = v; }} fadeAt={cur.scene === 'calm' ? 900 : 330} right={
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxWidth: '72%', marginRight: -S.lg }} contentContainerStyle={{ gap: 6, paddingRight: S.lg, paddingLeft: 10 }}>{TABS.map((t) => <Chip key={t.key} label={t.label} active={t.key === tab} onPress={() => pick(t.key)} />)}</ScrollView>}>
      {tab === 'eau' && <Water zone={zone} y={y} />}
      {tab === 'sommeil' && <Sleep zone={zone} y={y} />}
      {tab === 'visage' && <Face zone={zone} y={y} />}
      {tab === 'recup' && <Recovery zone={zone} y={y} />}
      {tab === 'repas' && <Meals />}
      {tab === 'journal' && <Journal />}
    </TabPage>
  );
}

/* ───────── Hydratation ───────── */
function Water({ zone }: P) {
  const data = useData(), today = dateKey(new Date()), ml = waterOf(data, today), goal = waterGoal(data), list = [...(data.waterLog[today] ?? [])].reverse();
  const set = useStore((s) => s.setSettings), rm = useStore((s) => s.removeWaterEntry), ed = useStore((s) => s.editWaterEntry);
  const [open, setOpen] = useState(false), [edit, setEdit] = useState<{ id: string; ml: number } | null>(null), [goalOpen, setGoalOpen] = useState(false);
  const first = data.containers[1] ?? data.containers[0] ?? { ml: 250, label: 'Verre' };
  useEffect(() => { engine.setLevel(Math.min(1, ml / goal)); }, [ml, goal]);
  const known = list.reduce((a, e) => a + e.ml, 0), w = series(data, 'water', lastDays(new Date(), 7));
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Ajouter ${first.ml} millilitres`} onPress={() => pour(first.ml, first.label)} onLongPress={() => { haptic.long(); setOpen(true); }} style={{ height: zone }} />
    <Text style={s.lab}>Hydratation</Text>
    <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}><Text style={s.huge}>{liters(ml)}</Text><Press scaleTo={0.95} onLongPress={() => { haptic.long(); setOpen(true); }}><Btn label={`+ ${first.ml} ml`} small style={{ minHeight: 52, paddingHorizontal: 22 }} onPress={() => pour(first.ml, first.label)} /></Press></Row>
    <Pressable accessibilityRole="button" onPress={() => { haptic.value(); setGoalOpen(true); }} hitSlop={8}><T v="small">Repère personnel : {liters(goal)} · {Math.round((ml / goal) * 100)} %</T></Pressable>
    <View style={[s.wrap, { marginTop: 14 }]}>{data.containers.map((c) => <Chip key={c.id} label={`${c.ml} ml`} onPress={() => pour(c.ml, c.label)} />)}<Chip label="Autre" icon="edit" onPress={() => setOpen(true)} /></View>
    <Head title="Aujourd’hui" />
    <Glass style={{ paddingVertical: 4 }}>{list.length === 0 && ml === 0 ? <T v="body" style={{ paddingVertical: 14 }}>Rien d’enregistré pour l’instant.</T> : <>{list.map((e, i) => <Row key={e.id} style={[s.row, i > 0 && s.sep]}><Text style={s.mono}>{new Date(e.at).toTimeString().slice(0, 5)}</Text><T v="label" style={{ flex: 1 }}>{e.ml > 0 ? '+' : ''}{e.ml} ml{e.label ? <Text style={{ color: C.text3 }}>  {e.label}</Text> : null}</T><IconBtn name="edit" label="Modifier" size={15} color={C.text2} onPress={() => setEdit({ id: e.id, ml: e.ml })} /><IconBtn name="trash" label="Retirer" size={15} color={C.text2} onPress={() => { rm(today, e.id); toast(`${e.ml} ml retirés`, () => pour(e.ml, e.label)); }} /></Row>)}{ml > known && <Row style={[s.row, list.length > 0 && s.sep]}><T v="small">{ml - known} ml enregistrés sans détail (widget ou version précédente)</T></Row>}</>}</Glass>
    <Head title="7 derniers jours" /><Glass><SignalChart points={w.points.map((p) => ({ label: p.label, value: p.value }))} format={liters} goal={goal} height={150} /></Glass>
    <T v="small" style={{ marginTop: 12, color: C.text3 }}>Ce total compte l’eau que tu enregistres. Il ne mesure pas l’état d’hydratation de ton corps : la soif reste ton meilleur signal.</T>
    <WaterSheet visible={open} onClose={() => setOpen(false)} />
    <Sheet visible={!!edit} onClose={() => setEdit(null)} title="Modifier l’ajout">{edit && <><Row style={{ justifyContent: 'center' }}><Stepper value={edit.ml} step={10} min={10} max={3000} onChange={(v) => setEdit({ ...edit, ml: v })} format={(v) => `${v} ml`} /></Row><Btn label="Enregistrer" style={{ marginTop: S.lg }} onPress={() => { ed(today, edit.id, edit.ml); haptic.confirm(); setEdit(null); }} /></>}</Sheet>
    <Sheet visible={goalOpen} onClose={() => setGoalOpen(false)} title="Repère personnel"><T v="body">Il sert seulement à remplir la goutte. Rien ne t’oblige à l’atteindre.</T><Row style={{ justifyContent: 'center', marginTop: 16 }}><Stepper value={goal} step={250} min={1000} max={3500} onChange={(v) => set({ waterGoalMl: v })} format={(v) => liters(v)} /></Row><Btn label="Terminé" style={{ marginTop: S.lg }} onPress={() => setGoalOpen(false)} /></Sheet>
  </>;
}

/* ───────── Sommeil ───────── */
function Sleep({ zone }: P) {
  const data = useData(), nav = useNav(), now = new Date(), today = dateKey(now), sl = sleepOf(data, today);
  const [open, setOpen] = useState<string | null>(null), [n, setN] = useState<7 | 30>(7);
  const sum = summary(data, lastDays(now, n)), sr = series(data, 'sleep', lastDays(now, n)), wide = summary(data, lastDays(now, 60));
  const gap = wide.sleep.weekGap;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Noter ou modifier cette nuit" onPress={() => { haptic.value(); setOpen(today); }} style={{ height: zone }} />
    <Text style={s.lab}>Cette nuit</Text>
    <Row style={{ justifyContent: 'space-between' }}><Text style={s.huge}>{sl ? fmtDuration(sl.minutes) : '–'}</Text><Btn small label={sl ? 'Modifier' : 'Noter ma nuit'} style={{ minHeight: 52, paddingHorizontal: 22 }} onPress={() => setOpen(today)} /></Row>
    {sl && <T v="small">{[sl.bed && sl.wake ? `${sl.bed} → ${sl.wake}` : '', sl.quality ? `qualité ${sl.quality}/5` : '', sl.energy ? `énergie ${sl.energy}/5` : '', sl.awakenings ? `${sl.awakenings} réveil${sl.awakenings > 1 ? 's' : ''}` : '', sl.naps ? `sieste ${sl.naps} min` : ''].filter(Boolean).join(' · ') || 'Estimation personnelle'}</T>}
    <Row style={{ gap: 8, marginTop: 20 }}><Chip label="7 jours" active={n === 7} onPress={() => setN(7)} /><Chip label="30 jours" active={n === 30} onPress={() => setN(30)} /></Row>
    <Glass style={{ marginTop: 12 }}><SignalChart points={sr.points.map((p) => ({ label: p.label, value: p.value }))} format={fmtDuration} goal={(data.settings.sleepTargetH || 8) * 60} height={160} /></Glass>
    <Glass style={{ marginTop: 12, paddingVertical: 4 }}>
      <LineRow label="Moyenne" sub={`${sum.sleep.nights} nuit${sum.sleep.nights > 1 ? 's' : ''} notée${sum.sleep.nights > 1 ? 's' : ''} sur ${n}`} value={sum.sleep.avg ? fmtDuration(sum.sleep.avg) : '–'} />
      <LineRow label="Régularité du coucher" sub={sum.sleep.bedSpread === null ? 'Il faut 3 nuits avec l’heure de coucher' : 'Écart habituel autour de ton heure moyenne'} value={sum.sleep.bedSpread === null ? '–' : `± ${sum.sleep.bedSpread} min`} />
      <LineRow label="Week-end et semaine" sub="60 derniers jours" value={gap === null ? '–' : gap === 0 ? 'Identiques' : `${gap > 0 ? '+' : '−'} ${fmtDuration(Math.abs(gap))}`} last />
    </Glass>
    <Btn label="Toutes mes nuits" kind="ghost" small style={{ marginTop: 14 }} onPress={() => nav.navigate('Sleep')} />
    <T v="small" style={{ marginTop: 12, color: C.text3 }}>Durées estimées à partir de tes horaires. NIVAL ne devine ni sommeil profond ni sommeil paradoxal.</T>
    <SleepSheet visible={!!open} date={open ?? today} onClose={() => setOpen(null)} />
  </>;
}

/* ───────── Visage ───────── */
function Face({ zone, y }: P) {
  const data = useData(), today = dateKey(new Date()), day = data.skin.days[today] ?? {};
  const setDay = useStore((s) => s.setSkinDay), saveP = useStore((s) => s.saveSkinProduct);
  const [z, setZ] = useState<string | null>(null), [prod, setProd] = useState<SkinProduct | null>(null), [note, setNote] = useState(day.note ?? '');
  const active = data.skin.products.filter((p) => !p.until), past = data.skin.products.filter((p) => p.until);
  const at = useRef<((x: number, y: number) => { x: number; y: number }) | null>(null);
  const zones = day.zones ?? {};
  const mark = useCallback(() => { if (at.current) engine.setMarks(FACE_ZONES.filter((q) => zones[q.id]?.length).map((q) => ({ ...at.current!(q.x, q.y), r: 17, color: '#FF7DBE', a: 1 }))); }, [day.zones]); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { const t = setTimeout(mark, 60); return () => { clearTimeout(t); engine.setMarks([]); }; }, [mark]));
  const done = (k: string) => (day.done ?? []).includes(k), flip = (k: string) => { haptic.confirm(); setDay(today, { done: done(k) ? (day.done ?? []).filter((x) => x !== k) : [...(day.done ?? []), k] }); };
  const cur = FACE_ZONES.find((q) => q.id === z);
  const Routine = ({ slot, title }: { slot: 'am' | 'pm'; title: string }) => { const list = active.filter((p) => p.slot === slot || p.slot === 'both'); return <><Head title={title} action={<T v="small">{list.filter((p) => done(`${slot}:${p.id}`)).length}/{list.length}</T>} /><Glass style={{ paddingVertical: 4 }}>{list.length === 0 ? <T v="body" style={{ paddingVertical: 14 }}>Ajoute les produits que tu utilises.</T> : list.map((p, i) => { const k = `${slot}:${p.id}`, on = done(k); return <Row key={p.id} style={[s.row, i > 0 && s.sep]}><Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={p.name} hitSlop={8} onPress={() => flip(k)} style={[s.check, on && { backgroundColor: 'rgba(178,140,250,0.35)', borderColor: '#C9AEFF' }]}>{on && <Icon name="check" size={15} color={C.text} stroke={2.4} />}</Pressable><Pressable style={{ flex: 1 }} onPress={() => setProd(p)}><T v="label">{p.name}</T><T v="small">{p.freq}</T></Pressable></Row>; })}</Glass></>; };
  return <>
    <SceneZone scene="face" height={zone} scrollY={y}>{(p, page) => { at.current = page; return FACE_ZONES.map((q) => <Pressable key={q.id} accessibilityRole="button" accessibilityLabel={`${q.label}. Noter une observation`} onPress={() => { haptic.value(); setZ(q.id); }} style={[s.zone, { left: p(q.x, q.y).left - 30, top: p(q.x, q.y).top - 24 }]} />); }}</SceneZone>
    <T v="small" style={{ textAlign: 'center' }}>Touche une zone pour noter ce que tu observes.</T>
    <Text style={[s.lab, { marginTop: 18 }]}>Ma peau aujourd’hui</Text>
    <View style={[s.wrap, { marginTop: 10 }]}>{SKIN_FEELS.map((f) => { const on = (day.feel ?? []).includes(f); return <Chip key={f} label={f} active={on} onPress={() => setDay(today, { feel: on ? (day.feel ?? []).filter((x) => x !== f) : [...(day.feel ?? []), f] })} />; })}</View>
    <View style={{ height: 10 }} /><Field value={note} onChangeText={(v) => { setNote(v); setDay(today, { note: v }); }} placeholder="Note personnelle (facultatif)" />
    <Routine slot="am" title="Matin" /><Routine slot="pm" title="Soir" />
    <Btn label="Ajouter un produit" kind="soft" icon="plus" small style={{ marginTop: 12 }} onPress={() => setProd({ id: uid(), name: '', slot: 'both', freq: 'Tous les jours', since: today })} />
    {Object.keys(data.skin.days).length > 0 && <><Head title="Historique" /><Glass style={{ paddingVertical: 4 }}>{Object.entries(data.skin.days).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10).map(([k, v], i) => <Row key={k} style={[s.row, i > 0 && s.sep]}><Text style={s.dd}>{fmtShort(k)}</Text><T v="small" style={{ flex: 1 }}>{[...(v.feel ?? []), ...Object.entries(v.zones ?? {}).map(([q, l]) => `${FACE_ZONES.find((a) => a.id === q)?.label ?? q} : ${l.join(', ').toLowerCase()}`), v.note ?? ''].filter(Boolean).join(' · ') || `${v.done?.length ?? 0} soin(s) fait(s)`}</T></Row>)}</Glass></>}
    {past.length > 0 && <><Head title="Produits arrêtés" /><Glass style={{ paddingVertical: 4 }}>{past.map((p, i) => <Row key={p.id} style={[s.row, i > 0 && s.sep]}><T v="label" style={{ flex: 1 }}>{p.name}</T><T v="small">{fmtShort(p.since)} → {fmtShort(p.until!)}</T></Row>)}</Glass></>}
    <FaceCare />
    <T v="small" style={{ marginTop: 12, color: C.text3 }}>Un journal, pas un diagnostic. Si une irritation dure ou fait mal, montre-la à un médecin ou un dermatologue.</T>
    <Sheet visible={!!z} onClose={() => setZ(null)} title={cur?.label}>{z && <><View style={s.wrap}>{ZONE_FEELS.map((f) => { const l = zones[z] ?? [], on = l.includes(f); return <Chip key={f} label={f} active={on} onPress={() => setDay(today, { zones: { ...zones, [z]: on ? l.filter((x) => x !== f) : [...l, f] } })} />; })}</View><Btn label="Terminé" style={{ marginTop: S.lg }} onPress={() => setZ(null)} /></>}</Sheet>
    <ProductSheet p={prod} onClose={() => setProd(null)} onSave={(p) => { saveP(p); haptic.confirm(); setProd(null); }} isNew={!!prod && !data.skin.products.some((x) => x.id === prod.id)} />
  </>;
}
function ProductSheet({ p, onClose, onSave, isNew }: { p: SkinProduct | null; onClose: () => void; onSave: (p: SkinProduct) => void; isNew: boolean }) {
  const [v, setV] = useState<SkinProduct | null>(p); useEffect(() => setV(p), [p]);
  const SL: [SkinSlot, string][] = [['am', 'Matin'], ['pm', 'Soir'], ['both', 'Matin et soir']];
  return <Sheet visible={!!p} onClose={onClose} title={isNew ? 'Nouveau produit' : 'Produit'}>{v && <><Label first>Nom</Label><Field value={v.name} onChangeText={(name) => setV({ ...v, name })} placeholder="Ex. Nettoyant doux" /><Label>Moment</Label><View style={s.wrap}>{SL.map(([k, l]) => <Chip key={k} label={l} active={v.slot === k} onPress={() => setV({ ...v, slot: k })} />)}</View><Label>Fréquence</Label><OneChip value={v.freq} options={['Tous les jours', '1 jour sur 2', '2 fois par semaine', '1 fois par semaine', 'Au besoin']} onChange={(freq) => setV({ ...v, freq })} /><Label>Depuis</Label><DatePick value={v.since} onChange={(since) => setV({ ...v, since })} /><Btn label="Enregistrer" style={{ marginTop: S.lg }} disabled={!v.name.trim()} onPress={() => onSave({ ...v, name: v.name.trim() })} />{!isNew && <Btn label="J’ai arrêté ce produit" kind="ghost" small style={{ marginTop: 10 }} onPress={() => onSave({ ...v, until: dateKey(new Date()) })} />}</>}</Sheet>;
}

/* ───────── Récupération ───────── */
function Recovery({ zone, y }: P) {
  const data = useData(), now = new Date(), today = dateKey(now), r = data.recovery[today] ?? {}, set = useStore((s) => s.setRecovery);
  const recent = workoutsIn(data, lastDays(now, 3)).flatMap((w) => w.muscles ?? []);
  const worked = BODY_ZONES.filter((z) => recent.some((m) => z.groups.test(m))).map((z) => z.id), zones = r.zones ?? {};
  const at = useRef<((x: number, y: number) => { x: number; y: number }) | null>(null), [pain, setPain] = useState(r.pain ?? '');
  const key = JSON.stringify([worked, zones]);
  const mark = useCallback(() => { if (at.current) engine.setMarks(BODY_ZONES.flatMap((z) => { const f = zones[z.id], w = worked.includes(z.id); return f || w ? z.at.map((p) => ({ ...at.current!(p[0], p[1]), r: z.r, color: f === 2 ? '#FF4F86' : f === 1 ? '#F7A9D6' : '#899BFF', a: f ? 1 : 0.6 })) : []; })); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { const t = setTimeout(mark, 60); return () => { clearTimeout(t); engine.setMarks([]); }; }, [mark]));
  const cycle = (id: string) => { const n = ((zones[id] ?? 0) + 1) % 3, next = { ...zones }; if (n) next[id] = n as 1 | 2; else delete next[id]; haptic.value(); set(today, { zones: next }); };
  const felt = BODY_ZONES.filter((z) => zones[z.id]);
  const Line = ({ f, label, ends }: { f: 'energy' | 'fatigue' | 'stress' | 'soreness' | 'motivation'; label: string; ends: [string, string] }) => <><Label>{label}</Label><Scale max={5} value={r[f]} onChange={(n) => set(today, { [f]: r[f] === n ? undefined : n })} labels={ends} /></>;
  return <>
    <SceneZone scene="body" height={zone} scrollY={y}>{(p, page) => { at.current = page; return BODY_ZONES.flatMap((z) => z.at.map((q, i) => <Pressable key={`${z.id}${i}`} accessibilityRole="button" accessibilityLabel={`${z.label}, ${zones[z.id] === 2 ? 'douleur' : zones[z.id] === 1 ? 'courbature' : 'rien signalé'}`} onPress={() => cycle(z.id)} style={[s.zone, { width: 44, height: 40, left: p(q[0], q[1]).left - 22, top: p(q[0], q[1]).top - 20 }]} />)); }}</SceneZone>
    <Row style={{ justifyContent: 'center', gap: 16 }}>{[['#899BFF', 'Travaillé (3 j)'], ['#F7A9D6', 'Courbature'], ['#FF4F86', 'Douleur']].map(([c, l]) => <Row key={l} style={{ gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} /><T v="small">{l}</T></Row>)}</Row>
    <T v="small" style={{ textAlign: 'center', marginTop: 8 }}>{felt.length ? felt.map((z) => `${z.label} : ${zones[z.id] === 2 ? 'douleur' : 'courbature'}`).join(' · ') : 'Touche un muscle : courbature, puis douleur, puis rien.'}</T>
    <Glass style={{ marginTop: 16 }}><View style={{ marginTop: -S.lg }}><Line f="energy" label="Énergie" ends={['Vide', 'À fond']} /></View><Line f="fatigue" label="Fatigue" ends={['Aucune', 'Épuisé']} /><Line f="soreness" label="Courbatures" ends={['Aucune', 'Fortes']} /><Line f="stress" label="Stress" ends={['Calme', 'Très tendu']} /><Line f="motivation" label="Motivation" ends={['Basse', 'Haute']} /><Label>Précision sur une douleur</Label><Field value={pain} onChangeText={(v) => { setPain(v); set(today, { pain: v.trim() || undefined }); }} placeholder="Ex. genou droit dans les escaliers" /></Glass>
    {(felt.some((z) => zones[z.id] === 2) || pain.trim()) ? <Glass style={{ marginTop: 12 }}><T v="body" style={{ color: C.text }}>Une douleur qui dure, qui augmente ou qui te gêne pour bouger : parles-en à un adulte de confiance et à un médecin ou un kiné. En attendant, laisse cette zone au repos.</T></Glass> : null}
    <T v="small" style={{ marginTop: 12, color: C.text3 }}>« Travaillé » vient de tes séances. Le reste vient de ce que tu ressens. NIVAL n’invente pas de pourcentage de récupération.</T>
  </>;
}

/* ───────── Repas ───────── */
function Meals() {
  const data = useData(), today = dateKey(new Date()), rm = useStore((s) => s.removeMeal); const [open, setOpen] = useState(false);
  const days = [...new Set(data.meals.map((m) => m.date))].sort().reverse().slice(0, 14);
  return <View style={{ paddingTop: 18 }}>
    <T v="body">Note un repas si tu en as envie : ce que c’était, si tu étais rassasié, ton énergie après. Ni calories, ni score.</T>
    <Btn label="Noter un repas" trailing="arrow" style={{ marginTop: 16 }} onPress={() => setOpen(true)} />
    {days.map((k) => <View key={k}><Head title={k === today ? 'Aujourd’hui' : `${DAY_NAME[weekdayOf(parseKey(k))]} ${fmtShort(k)}`} /><Glass style={{ paddingVertical: 4 }}>{data.meals.filter((m) => m.date === k).sort((a, b) => a.time.localeCompare(b.time)).map((m, i) => <Row key={m.id} style={[s.row, i > 0 && s.sep]}><Text style={s.mono}>{m.time}</Text><View style={{ flex: 1, paddingVertical: 8 }}><T v="label">{m.tag ?? 'Repas'}</T><T v="small">{m.text}</T>{(m.fullness || m.energy) ? <T v="small" style={{ color: C.text3 }}>{[m.fullness ? `satiété ${m.fullness}/5` : '', m.energy ? `énergie ${m.energy}/5` : ''].filter(Boolean).join(' · ')}</T> : null}</View><IconBtn name="trash" label="Supprimer" size={15} color={C.text3} onPress={() => { rm(m.id); toast('Repas supprimé', () => useStore.getState().addMeal(m)); }} /></Row>)}</Glass></View>)}
    <MealSheet visible={open} date={today} onClose={() => setOpen(false)} />
  </View>;
}

/* ───────── Journal de santé (chiffré) ───────── */
const KINDS = ['Observation', 'Symptôme', 'Maladie', 'Rendez-vous', 'Important'];
function Journal() {
  const { notes, state, load, save, remove } = useVault(); const [open, setOpen] = useState(false), [kind, setKind] = useState(KINDS[0]), [text, setText] = useState(''), [date, setDate] = useState(dateKey(new Date()));
  useEffect(() => { if (state === 'loading') load(); }, [state, load]);
  return <View style={{ paddingTop: 18 }}>
    <Row style={{ gap: 10 }}><Icon name="archive" size={18} color={C.text2} /><T v="small" style={{ flex: 1 }}>Chiffré sur ton téléphone. Jamais transmis à ECHO.</T></Row>
    {state === 'error' && <Glass style={{ marginTop: 14 }}><T v="body">Le coffre ne s’ouvre pas pour l’instant. Tes notes chiffrées sont intactes.</T><Btn small kind="soft" label="Réessayer" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => load()} /></Glass>}
    <Btn label="Écrire une note" trailing="arrow" style={{ marginTop: 16 }} disabled={state !== 'ready'} onPress={() => { setText(''); setKind(KINDS[0]); setDate(dateKey(new Date())); setOpen(true); }} />
    {notes.length > 0 && <Glass style={{ marginTop: 18, paddingVertical: 4 }}>{notes.map((n, i) => <Row key={n.id} style={[s.row, i > 0 && s.sep, { alignItems: 'flex-start', paddingVertical: 12 }]}><Text style={s.dd}>{fmtShort(n.date)}</Text><View style={{ flex: 1 }}><T v="small" style={{ color: C.accent }}>{n.kind}</T><T v="body" style={{ color: C.text }}>{n.text}</T></View><IconBtn name="trash" label="Supprimer" size={15} color={C.text3} onPress={() => { remove(n.id); toast('Note supprimée', () => save(n)); }} /></Row>)}</Glass>}
    <Sheet visible={open} onClose={() => setOpen(false)} title="Note de santé"><OneChip value={kind} options={KINDS} onChange={setKind} /><View style={{ height: 14 }} /><Field value={text} onChangeText={setText} multiline placeholder="Ce que tu veux garder" /><Label>Date</Label><DatePick value={date} onChange={setDate} /><T v="small" style={{ marginTop: 12 }}>Un symptôme inquiétant ? N’attends pas : parles-en à un adulte et à un médecin.</T><Btn label="Enregistrer" style={{ marginTop: S.lg }} disabled={!text.trim()} onPress={async () => { try { await save({ id: uid(), date, kind, text: text.trim() }); haptic.confirm(); setOpen(false); } catch { toast('Enregistrement impossible, ta note est toujours là', undefined, true); } }} /></Sheet>
  </View>;
}
const s = StyleSheet.create({
  lab: { fontFamily: F.medium, fontSize: 19, color: C.text, letterSpacing: -0.2 }, huge: { fontFamily: F.displayLight, fontSize: 50, color: C.text, letterSpacing: -1.4, lineHeight: 60 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }, sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep }, mono: { fontFamily: F.mono, fontSize: 13.5, color: C.text2, width: 48 }, dd: { fontFamily: F.semi, fontSize: 13, color: C.text2, width: 54 },
  zone: { position: 'absolute', width: 60, height: 48, borderRadius: 24 }, check: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.4, borderColor: C.text3, alignItems: 'center', justifyContent: 'center' },
});
