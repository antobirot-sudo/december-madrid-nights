/* AJOUTER, sans jamais quitter l’écran. Une seule fiche en verre sort du bouton touché, change de taille à chaque étape, puis retourne dans le bouton.
   `add('activity')`, `add('water')` ou `add('sleep')` depuis n’importe où. */
import React, { useMemo, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';
import { C, SHADOW, ToneContext } from '../theme';
import { SPRING, isReduced, spring } from '../motion';
import { useStore } from '../store';
import { flush } from '../lib/persist';
import { SPORTS, canon, iconOf, shortOf } from '../data/sports';
import { nightMinutes } from '../lib/day';
import { dayLabel, dur, favContainer, hm } from '../lib/format';
import { sleepOf, sportOf } from '../lib/nival';
import { addDays, atTime, dateKey, fromMin, nowMin, parseKey, toMin } from '../lib/time';
import { haptic } from '../lib/haptics';
import { WorkoutDetails } from '../types';
import { Effort } from '../instruments/Effort';
import { SleepArc } from '../instruments/SleepArc';
import { Tumbler } from '../instruments/Water';
import { BtnState, Button, Chip, Field, IconButton, Press, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { Liquid } from '../ui/Liquid';
import { DateSheet, Duration, DurationSheet, TimeSheet } from '../ui/pickers';
import { Rise, useData, usePalette } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';

type Kind = 'activity' | 'water' | 'sleep';
interface Ask { n: number; kind: Kind; date?: string; /** activité à modifier */ id?: string; sport?: string }
const useAsk = create<{ ask: Ask | null; open: boolean }>(() => ({ ask: null, open: false }));
let n = 0;
export const add = (kind: Kind, o: { date?: string; id?: string; sport?: string } = {}) => { haptic.light(); useAsk.setState({ ask: { n: ++n, kind, ...o }, open: true }); };
const close = () => useAsk.setState({ open: false });
/** À poser une seule fois, à côté de la navigation. */
export function AddHost() {
  const ask = useAsk((s) => s.ask), open = useAsk((s) => s.open), tone = usePalette(ask && ask.kind !== 'activity' ? 'aube' : 'glacier');
  if (!ask) return null;
  return <ToneContext.Provider value={tone}>{ask.kind === 'activity' ? <Activity key={ask.n} ask={ask} open={open} /> : ask.kind === 'water' ? <Water key={ask.n} ask={ask} open={open} /> : <Night key={ask.n} ask={ask} open={open} />}</ToneContext.Provider>;
}

/* ───────── Activité ───────── */
export const DURATIONS = [30, 45, 60];
export function useSports() {
  const d = useData(), used = [...new Set(d.workouts.filter((w) => w.status !== 'rest').map((w) => canon(sportOf(w))))];
  const all = [...new Set([...SPORTS.map((s) => s.name), ...d.disciplines.map(canon), ...used])], favs = (d.settings.favSports ?? []).map(canon).filter((x) => all.includes(x));
  // favoris, puis sports notés récemment, puis les autres
  const recent = used.filter((x) => !favs.includes(x)).slice(0, 4);
  return { all: [...favs, ...recent, ...all.filter((x) => !favs.includes(x) && !recent.includes(x))], favs };
}
/** Sports pour lesquels une distance a un sens, et l’unité habituelle. */
const DIST: Record<string, 'km' | 'm'> = { 'Course à pied': 'km', Vélo: 'km', Marche: 'km', Randonnée: 'km', Ski: 'km', Natation: 'm' };
const nb = (t: string) => Number(t.replace(',', '.')) || 0;

function Activity({ ask, open }: { ask: Ask; open: boolean }) {
  const d = useData(), { all, favs } = useSports(), editing = ask.id ? d.workouts.find((w) => w.id === ask.id) : undefined, today = dateKey(new Date());
  const first = editing ? canon(sportOf(editing)) : ask.sport, [step, setStep] = useState<'sport' | 'form'>(first ? 'form' : 'sport'), [sport, setSport] = useState(first ?? ''), [date, setDate] = useState(editing?.date ?? ask.date ?? today);
  // la dernière durée de ce sport est le meilleur point de départ
  const usual = (x: string) => Math.round((d.workouts.find((w) => w.status !== 'rest' && w.durationSec > 0 && canon(sportOf(w)) === x)?.durationSec ?? 2700) / 60);
  const start = editing ? Math.round(editing.durationSec / 60) : usual(sport), minutes = useSharedValue(start);
  const [rpe, setRpe] = useState<number | null>(editing?.rpe ?? null), [note, setNote] = useState(editing?.notes ?? ''), [time, setTime] = useState(editing?.time ?? '');
  const unit = DIST[sport], d0 = editing?.details, [dist, setDist] = useState(d0?.distanceKm ? String(d0.distanceKm).replace('.', ',') : d0?.distanceM ? String(d0.distanceM) : '');
  const [more, setMore] = useState<'note' | 'dist' | null>(null), [pop, setPop] = useState<'date' | 'short' | 'time' | null>(null), [short, setShort] = useState(0), [state, setState] = useState<BtnState>('idle'), [naming, setNaming] = useState(false), [name, setName] = useState('');
  const busy = useRef(false), put = useStore((s) => s.addWorkout), update = useStore((s) => s.updateWorkout), remove = useStore((s) => s.removeWorkout), set = useStore((s) => s.setSettings), addD = useStore((s) => s.addDiscipline);
  const shorts = d.settings.durations?.length === 3 ? d.settings.durations : DURATIONS, [lit, setLit] = useState(shorts.indexOf(start));
  useAnimatedReaction(() => shorts.indexOf(Math.round(minutes.value)), (v, p) => { if (v !== p) scheduleOnRN(setLit, v); }, [shorts]);

  const choose = (x: string) => { haptic.light(); if (x !== sport && !editing) minutes.value = usual(x); setSport(x); setStep('form'); };
  const pin = (x: string) => { haptic.step(); set({ favSports: favs.includes(x) ? favs.filter((y) => y !== x) : [...favs, x].slice(-6) }); };
  const save = async () => {
    const m = Math.round(minutes.value);
    if (busy.current || m < 1) return;
    busy.current = true; setState('loading');
    const { distanceKm: _a, distanceM: _b, ...rest } = d0 ?? {}, x = nb(dist), details: WorkoutDetails = { ...rest, ...(unit && x > 0 ? (unit === 'km' ? { distanceKm: x } : { distanceM: Math.round(x) }) : {}) };
    const base = { sport, title: sport, durationSec: m * 60, rpe: rpe ?? undefined, notes: note.trim() || undefined, date, time: time || undefined, details: Object.keys(details).length ? details : undefined }, old = editing ? { ...editing } : null;
    let id = ask.id;
    if (editing && id) update(id, base); else id = put({ ...base, sessionId: 'nival', status: 'done', setsDone: 0, setsPlanned: 0 });
    try { await flush(); } catch {
      // rien n’est écrit : on revient en arrière et la saisie reste à l’écran
      if (old && id) update(id, old); else if (id) remove(id);
      busy.current = false; setState('error'); island('Enregistrement impossible', { icon: 'alert', feel: 'error' }); return;
    }
    setState('success'); haptic.success();
    // la coche se trace, la goutte rentre dans le bouton, puis la capsule confirme
    setTimeout(() => { close(); setTimeout(() => island(editing ? 'Modification enregistrée' : `${shortOf(sport)}  ·  ${dur(m)}`, { icon: iconOf(sport), feel: 'light', undo: editing ? () => update(id!, old!) : () => remove(id!) }), 220); }, isReduced() ? 0 : 480);
  };
  const Opt = ({ icon, label, on, go }: { icon: string; label: string; on: boolean; go: () => void }) => <Press onPress={go} label={on ? `${label}. Modifier` : `Ajouter : ${label}`} glow={null} style={{ flex: 1, height: 44, borderRadius: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 }}>{on && <Liquid radius={22} bend={18} milk={0.3} swell={5} />}<Icon name={icon} size={17} color={C.ink} /><T numberOfLines={1} style={{ fontSize: 14.5, flexShrink: 1 }}>{label}</T></Press>;

  return (
    <>
      <Sheet visible={open} onClose={close} step={step} title={step === 'sport' ? 'Quel sport ?' : sport} sub={step === 'sport' ? (date === today ? undefined : dayLabel(date)) : undefined} onBack={step === 'form' ? () => { haptic.light(); setStep('sport'); } : undefined}
        footer={step === 'form' ? <Button label="Enregistrer" state={state} onPress={save} /> : undefined}>
        {step === 'sport' ? (
          naming ? <View style={{ gap: 12 }}><Field value={name} onChangeText={setName} placeholder="Nom du sport" autoFocus maxLength={32} accessibilityLabel="Nom du sport" /><Row style={{ gap: 10 }}><Button kind="plain" label="Annuler" height={50} onPress={() => setNaming(false)} style={{ flex: 1 }} /><Button label="Continuer" height={50} disabled={!name.trim()} onPress={() => { const x = canon(name); if (!all.includes(x)) addD(x); setNaming(false); choose(x); }} style={{ flex: 1.4 }} /></Row></View>
            : <Row style={{ flexWrap: 'wrap', gap: 9 }}>{all.map((x, i) => (
              <Rise key={x} delay={60 + Math.min(i, 11) * 26} style={{ width: '30.5%', flexGrow: 1 }}><Press onPress={() => choose(x)} onLongPress={() => pin(x)} label={x} hint={favs.includes(x) ? 'Appui long pour retirer des favoris' : 'Appui long pour mettre en favori'} state={{ selected: x === sport }} glow={null} scale={0.95} style={{ height: 88, borderRadius: 24, boxShadow: SHADOW.contact, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 }}>
                <Liquid radius={24} bend={22} dark={x === sport} milk={x === sport ? undefined : 0.3} swell={6} /><Icon name={iconOf(x)} size={37} stroke={1.5} color={x === sport ? C.white : C.ink} /><T numberOfLines={1} style={{ fontSize: 13.5, color: x === sport ? C.white : C.ink }}>{shortOf(x)}</T>{favs.includes(x) && <View style={{ position: 'absolute', right: 10, top: 9 }}><Icon name="star" size={13} fill={x === sport ? C.white : C.ink} color={x === sport ? C.white : C.ink} /></View>}
              </Press></Rise>))}
              <Rise delay={380} style={{ width: '30.5%', flexGrow: 1 }}><Press onPress={() => { setName(''); setNaming(true); }} label="Ajouter un autre sport" glow={null} scale={0.95} style={{ height: 88, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1.2, borderStyle: 'dashed', borderColor: 'rgba(23,42,64,0.28)' }}><Icon name="plus" size={28} /><T style={{ fontSize: 13.5 }}>Autre</T></Press></Rise>
            </Row>
        ) : (
          <View>
            <Press onPress={() => setPop('date')} label={`${dayLabel(date)}. Changer la date`} glow={null} hitSlop={8} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6, marginBottom: 12, marginLeft: 52 }}><T v="small" style={{ fontSize: 15, color: C.ink }}>{dayLabel(date)}</T><Icon name="down" size={14} /></Press>
            <Duration minutes={minutes} />
            <Row style={{ gap: 9, marginTop: 12 }}>{shorts.map((m, i) => <Chip key={`${m}-${i}`} small label={dur(m)} on={lit === i} onPress={() => { minutes.value = spring(m, SPRING.smooth); }} onLongPress={() => { haptic.light(); setShort(i); setPop('short'); }} style={{ flex: 1, paddingHorizontal: 6 }} />)}</Row>
            <View style={{ marginTop: 16 }}><Effort value={rpe} onChange={setRpe} /></View>
            <Row style={{ gap: 6, marginTop: -8 }}><Opt icon="clock" label={time || 'Heure'} on={!!time} go={() => setPop('time')} />{unit ? <Opt icon="route" label={nb(dist) ? `${dist} ${unit}` : 'Distance'} on={nb(dist) > 0 || more === 'dist'} go={() => setMore(more === 'dist' ? null : 'dist')} /> : null}<Opt icon="note" label="Note" on={!!note.trim() || more === 'note'} go={() => setMore(more === 'note' ? null : 'note')} /></Row>
            {more === 'dist' && unit && <Rise><Field value={dist} onChangeText={(t) => setDist(t.replace(/[^\d.,]/g, '').slice(0, 7))} placeholder={unit === 'm' ? 'Distance en mètres' : 'Distance en kilomètres'} keyboardType="decimal-pad" autoFocus accessibilityLabel={`Distance en ${unit === 'm' ? 'mètres' : 'kilomètres'}`} style={{ marginTop: 10, textAlign: 'center' }} /></Rise>}
            {more === 'note' && <Rise><Field value={note} onChangeText={setNote} placeholder="Ressenti, parcours, détail utile…" autoFocus maxLength={600} accessibilityLabel="Note" style={{ marginTop: 10 }} /></Rise>}
          </View>
        )}
      </Sheet>
      <DateSheet visible={open && pop === 'date'} onClose={() => setPop(null)} value={date} onPick={setDate} />
      <TimeSheet visible={open && pop === 'time'} onClose={() => setPop(null)} title="Heure de début" value={time || fromMin(Math.round(Math.max(0, nowMin() - Math.round(start)) / 5) * 5)} onPick={setTime} onClear={time ? () => setTime('') : undefined} />
      <DurationSheet visible={open && pop === 'short'} onClose={() => setPop(null)} title="Personnaliser ce raccourci" value={shorts[short]} onPick={(m) => set({ durations: shorts.map((x, i) => (i === short ? m : x)) })} />
    </>
  );
}

/* ───────── Eau : le niveau du verre suit exactement la quantité ───────── */
function Water({ ask, open }: { ask: Ask; open: boolean }) {
  const d = useData(), { width, height } = useWindowDimensions(), today = dateKey(new Date()), day = ask.date ?? today, W = Math.min(width - 20, 520) - 40;
  const [v, setV] = useState(favContainer(d).ml), [at, setAt] = useState(day === today ? fromMin(nowMin()) : '12:00'), [time, setTime] = useState(false), [state, setState] = useState<BtnState>('idle');
  const put = useStore((s) => s.addWater), drop = useStore((s) => s.removeWaterEntry), max = v > 500 ? (v > 1000 ? Math.ceil(v / 500) * 500 : 1000) : 500;
  const step = (k: number) => { haptic.step(); setV(Math.max(10, Math.min(3000, Math.round((v + k) / 10) * 10))); };
  const save = () => { if (state !== 'idle') return; setState('success'); const id = put(day, v, d.containers.find((c) => c.ml === v)?.label, atTime(parseKey(day), at).toISOString()); setTimeout(() => { close(); setTimeout(() => island(`+ ${v} ml`, { icon: 'drop', undo: () => drop(day, id) }), 220); }, isReduced() ? 0 : 460); };
  return (
    <>
      <Sheet visible={open} onClose={close} title="Ajouter de l’eau" sub={day === today ? undefined : dayLabel(day)} footer={<Button label="Ajouter" state={state} onPress={save} />}>
        <Row style={{ justifyContent: 'space-between' }}><IconButton name="minus" label="Moins 10 millilitres" size={54} icon={23} onPress={() => step(-10)} /><Roll text={`${v} ml`} size={52} /><IconButton name="plus" label="Plus 10 millilitres" size={54} icon={23} onPress={() => step(10)} /></Row>
        <View style={{ marginHorizontal: 0 }}><Tumbler ml={v} max={max} width={W} height={Math.round(Math.max(200, Math.min(300, height * 0.32)))} onDrag={setV} /></View>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>{d.containers.slice(0, 6).map((c) => <Chip key={c.id} small label={String(c.ml)} on={c.ml === v} onPress={() => setV(c.ml)} style={{ flexGrow: 1, minWidth: 54, paddingHorizontal: 6 }} />)}<Chip small icon="clock" label={at} onPress={() => setTime(true)} style={{ flexGrow: 1, minWidth: 88, paddingHorizontal: 8 }} /></Row>
      </Sheet>
      <TimeSheet visible={open && time} onClose={() => setTime(false)} title="Heure" value={at} onPick={setAt} />
    </>
  );
}

/* ───────── Nuit ───────── */
export const FEEL: { key: number; label: string }[] = [{ key: 2, label: 'Fatigué' }, { key: 4, label: 'Bien' }, { key: 5, label: 'Reposé' }];
function Night({ ask, open }: { ask: Ask; open: boolean }) {
  const d = useData(), { width } = useWindowDimensions(), now = new Date(), today = dateKey(now), day = ask.date ?? today, put = useStore((s) => s.setSleep);
  // proposition : les horaires de la dernière nuit complète, sinon ceux choisis à l’accueil
  const guess = useMemo(() => { for (let i = 1; i < 30; i++) { const s = sleepOf(d, dateKey(addDays(now, -i))); if (s?.bed && s.wake) return { bed: s.bed, wake: s.wake }; } return { bed: d.settings.bedGoal ?? '22:30', wake: d.settings.wakeGoal ?? '07:00' }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const bed = useSharedValue(toMin(guess.bed)), wake = useSharedValue(toMin(guess.wake)), held = useSharedValue(0), [show, setShow] = useState({ bed: toMin(guess.bed), wake: toMin(guess.wake) }), [feel, setFeel] = useState<number | null>(null), [time, setTime] = useState<'bed' | 'wake' | null>(null), [state, setState] = useState<BtnState>('idle');
  const live = (b: number, w: number) => setShow({ bed: b, wake: w });
  useAnimatedReaction(() => [bed.value, wake.value] as const, (v, p) => { if (p && (v[0] !== p[0] || v[1] !== p[1])) scheduleOnRN(live, v[0], v[1]); });
  const total = nightMinutes(day, fromMin(show.bed), fromMin(show.wake));
  const save = async () => {
    if (state === 'loading' || state === 'success') return; setState('loading'); const before = d.sleep[day] ?? null;
    put(day, { ...(before ?? {}), minutes: total, bed: fromMin(show.bed), wake: fromMin(show.wake), quality: feel ?? undefined });
    try { await flush(); } catch { put(day, before); setState('error'); island('Enregistrement impossible', { icon: 'alert', feel: 'error' }); return; }
    setState('success'); setTimeout(() => { close(); setTimeout(() => island(`Nuit de ${hm(total)}`, { icon: 'moon', undo: () => put(day, before) }), 220); }, isReduced() ? 0 : 460);
  };
  const Side = ({ k, label, icon }: { k: 'bed' | 'wake'; label: string; icon: string }) => <Press onPress={() => setTime(k)} glow={null} label={`${label} ${fromMin(show[k])}. Modifier`} style={{ flex: 1, height: 58, borderRadius: 29, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }}><Liquid radius={29} bend={22} milk={0.3} swell={6} /><Icon name={icon} size={18} /><T v="num" style={{ fontSize: 22, lineHeight: 30, fontFamily: 'Inter_400Regular' }}>{fromMin(show[k])}</T></Press>;
  return (
    <>
      <Sheet visible={open} onClose={close} title={day === today ? 'Ta nuit' : 'Nuit'} sub={day === today ? undefined : `Finie ${dayLabel(day).toLowerCase()}`} footer={<Button label="Enregistrer" state={state} onPress={save} />}>
        <View style={{ alignItems: 'center', marginHorizontal: -20 }}><SleepArc width={Math.min(width - 20, 420)} bed={bed} wake={wake} held={held} onEnd={() => {}}><View pointerEvents="none" style={{ alignItems: 'center' }}><Roll text={hm(total)} size={46} /></View></SleepArc></View>
        <Row style={{ gap: 10 }}><Side k="bed" label="Coucher" icon="moon" /><Side k="wake" label="Réveil" icon="sun" /></Row>
        <Row style={{ gap: 8, marginTop: 14 }}>{FEEL.map((f) => <Chip key={f.key} small label={f.label} on={feel === f.key} onPress={() => setFeel(feel === f.key ? null : f.key)} style={{ flex: 1, paddingHorizontal: 4 }} />)}</Row>
      </Sheet>
      <TimeSheet visible={open && time !== null} onClose={() => setTime(null)} title={time === 'wake' ? 'Réveil' : 'Coucher'} value={fromMin(time === 'wake' ? show.wake : show.bed)} onPick={(t) => { (time === 'wake' ? wake : bed).value = toMin(t); }} />
    </>
  );
}
