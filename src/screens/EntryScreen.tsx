/* Saisie d’une activité déjà faite. Tout est prérempli : régler la durée et enregistrer suffit. */
import React, { useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { RootParams } from '../nav';
import { SPRING, isReduced, spring } from '../motion';
import { useStore } from '../store';
import { flush } from '../lib/persist';
import { canon, iconOf } from '../data/sports';
import { sportOf } from '../lib/nival';
import { dayLabel, dur } from '../lib/format';
import { dateKey, fromMin, nowMin } from '../lib/time';
import { haptic } from '../lib/haptics';
import { WorkoutDetails } from '../types';
import { Effort } from '../instruments/Effort';
import { BtnState, Button, Chip, Field, Item, Press, Row, T } from '../ui/base';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { DateSheet, Duration, DurationSheet, TimeSheet } from '../ui/pickers';
import { Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';
import { useSports } from './PickScreen';

export const DURATIONS = [30, 45, 60];
/** Sports pour lesquels une distance a un sens, et l’unité habituelle. */
const DIST: Record<string, 'km' | 'm'> = { 'Course à pied': 'km', Vélo: 'km', Marche: 'km', Randonnée: 'km', Ski: 'km', Natation: 'm' };
const nb = (t: string) => Number(t.replace(',', '.')) || 0;
export default function EntryScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>(), { params } = useRoute<RouteProp<RootParams, 'Entry'>>(), d = useData(), { all, favs } = useSports(), { height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const editing = params.id ? d.workouts.find((w) => w.id === params.id) : undefined, today = dateKey(new Date());
  const [sport, setSport] = useState(params.sport), [date, setDate] = useState(editing?.date ?? params.date ?? today);
  // la dernière durée de ce sport est le meilleur point de départ
  const start = editing ? Math.round(editing.durationSec / 60) : Math.round((d.workouts.find((w) => w.status !== 'rest' && w.durationSec > 0 && canon(sportOf(w)) === sport)?.durationSec ?? 2700) / 60);
  const minutes = useSharedValue(start), [value, setValue] = useState(start), drift = useSharedValue(0);
  const [rpe, setRpe] = useState<number | null>(editing?.rpe ?? null), [note, setNote] = useState(editing?.notes ?? ''), [time, setTime] = useState(editing?.time ?? '');
  const unit = DIST[sport], d0 = editing?.details, [dist, setDist] = useState(d0?.distanceKm ? String(d0.distanceKm).replace('.', ',') : d0?.distanceM ? String(d0.distanceM) : '');
  const [open, setOpen] = useState<'sport' | 'date' | 'note' | 'short' | 'time' | 'dist' | null>(null), [short, setShort] = useState(0), [state, setState] = useState<BtnState>('idle');
  const busy = useRef(false), add = useStore((s) => s.addWorkout), update = useStore((s) => s.updateWorkout), remove = useStore((s) => s.removeWorkout), set = useStore((s) => s.setSettings);
  const shorts = d.settings.durations?.length === 3 ? d.settings.durations : DURATIONS;
  const [lit, setLit] = useState(shorts.indexOf(start));
  useAnimatedReaction(() => shorts.indexOf(Math.round(minutes.value)), (v, p) => { if (v !== p) scheduleOnRN(setLit, v); }, [shorts]);
  // le raccourci fait réellement défiler la règle jusqu’à la valeur
  const pick = (m: number) => { drift.value = spring(Math.max(-8, Math.min(8, (minutes.value - m) * 0.2)), SPRING.smooth); minutes.value = spring(m, { damping: 28, stiffness: 120, mass: 1 }); setValue(m); };

  const save = async () => {
    const m = Math.round(minutes.value);
    if (busy.current || m < 1) return;
    busy.current = true; setState('loading');
    const { distanceKm: _a, distanceM: _b, ...rest } = d0 ?? {}, x = nb(dist), details: WorkoutDetails = { ...rest, ...(unit && x > 0 ? (unit === 'km' ? { distanceKm: x } : { distanceM: Math.round(x) }) : {}) };
    const base = { sport, title: sport, durationSec: m * 60, rpe: rpe ?? undefined, notes: note.trim() || undefined, date, time: time || undefined, details: Object.keys(details).length ? details : undefined }, old = editing ? { ...editing } : null;
    let id = params.id;
    if (editing && id) update(id, base); else id = add({ ...base, sessionId: 'nival', status: 'done', setsDone: 0, setsPlanned: 0 });
    try { await flush(); } catch {
      // rien n’est écrit : on revient en arrière et la saisie reste à l’écran
      if (old && id) update(id, old); else if (id) remove(id);
      busy.current = false; setState('error'); island('Enregistrement impossible', { icon: 'alert', feel: 'error' }); return;
    }
    setState('success'); haptic.success();
    setTimeout(() => { if (editing) nav.goBack(); else { nav.popToTop(); nav.navigate('Activity', { id: id!, fresh: true }); } }, isReduced() ? 0 : 620);
  };
  const Opt = ({ icon, label, on, go }: { icon: string; label: string; on: boolean; go: () => void }) => <Press onPress={go} label={on ? `${label}. Modifier` : `Ajouter : ${label}`} style={{ flex: 1, height: 46, borderRadius: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8, backgroundColor: on ? 'rgba(255,255,255,0.8)' : 'transparent', borderWidth: 1, borderColor: on ? '#FFFFFF' : 'rgba(86,100,115,0.22)' }}><Icon name={icon} size={17} color={on ? C.ink : C.second} /><T numberOfLines={1} style={{ fontSize: 14.5, color: on ? C.ink : C.second, flexShrink: 1 }}>{label}</T></Press>;
  const room = height - insets.top - insets.bottom - 690;
  return (
    <Screen back nav={false} gear={false} scene="sky" line={(insets.top + 268 + Math.max(0, room) * 0.3) / height} tall={0.9} fadeFrom={0.62} drift={drift} titleNode={
      <View style={{ marginTop: 6 }}>
        <Press onPress={() => setOpen('sport')} label={`${sport}. Changer de sport`} hitSlop={6} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingRight: 8 }}><T v="title">{sport}</T><Icon name="down" size={20} /></Press>
        <Press onPress={() => setOpen('date')} label={`${dayLabel(date)}. Changer la date`} hitSlop={8} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingRight: 8 }}><T v="sub">{dayLabel(date)}</T><Icon name="down" size={14} color={C.second} /></Press>
      </View>}>
      <View style={{ marginHorizontal: -22, marginTop: 10 + Math.max(0, room) * 0.18 }}><Duration minutes={minutes} onEnd={setValue} drift={drift} gap={Math.round(Math.max(44, Math.min(150, 74 + room * 0.4)))} /></View>
      <Row style={{ gap: 10, marginTop: 4 }}>{shorts.map((m, i) => <Chip key={`${m}-${i}`} label={dur(m)} on={lit === i} onPress={() => pick(m)} onLongPress={() => { haptic.light(); setShort(i); setOpen('short'); }} style={{ flex: 1, paddingHorizontal: 6 }} />)}</Row>
      <View style={{ marginTop: 20 }}><Effort value={rpe} onChange={setRpe} /></View>
      <Row style={{ gap: 8 }}><Opt icon="clock" label={time || 'Heure'} on={!!time} go={() => setOpen('time')} />{unit ? <Opt icon="route" label={nb(dist) ? `${dist} ${unit}` : 'Distance'} on={nb(dist) > 0} go={() => setOpen('dist')} /> : null}<Opt icon="note" label={note.trim() || 'Note'} on={!!note.trim()} go={() => setOpen('note')} /></Row>
      <View style={{ flex: 1, minHeight: 16 }} />
      <Button label="Enregistrer" state={state} disabled={value < 1} onPress={save} />

      <Sheet visible={open === 'sport'} onClose={() => setOpen(null)} title="Sport">{[...favs, ...all.filter((x) => !favs.includes(x))].map((x, i, a) => <Item key={x} icon={iconOf(x)} title={x} last={i === a.length - 1} onPress={() => { haptic.light(); setSport(x); setOpen(null); }} right={x === sport ? <Icon name="check" color={C.ink} stroke={2} /> : <View />} />)}</Sheet>
      <DateSheet visible={open === 'date'} onClose={() => setOpen(null)} value={date} onPick={setDate} />
      <TimeSheet visible={open === 'time'} onClose={() => setOpen(null)} title="Heure de début" value={time || fromMin(Math.round(Math.max(0, nowMin() - value) / 5) * 5)} onPick={setTime} onClear={time ? () => setTime('') : undefined} />
      <Sheet visible={open === 'dist'} onClose={() => setOpen(null)} title="Distance" footer={<Button label="Terminé" onPress={() => setOpen(null)} />}><Field value={dist} onChangeText={(t) => setDist(t.replace(/[^\d.,]/g, '').slice(0, 7))} placeholder={unit === 'm' ? 'En mètres' : 'En kilomètres'} keyboardType="decimal-pad" autoFocus accessibilityLabel={`Distance en ${unit === 'm' ? 'mètres' : 'kilomètres'}`} style={{ fontSize: 26, height: 66, textAlign: 'center' }} /></Sheet>
      <Sheet visible={open === 'note'} onClose={() => setOpen(null)} title="Note" footer={<Button label="Terminé" onPress={() => setOpen(null)} />}><Field value={note} onChangeText={setNote} placeholder="Ressenti, parcours, détail utile…" multiline autoFocus maxLength={600} accessibilityLabel="Note" style={{ minHeight: 120, paddingTop: 14, textAlignVertical: 'top' }} /></Sheet>
      <DurationSheet visible={open === 'short'} onClose={() => setOpen(null)} title="Personnaliser ce raccourci" value={shorts[short]} onPick={(m) => set({ durations: shorts.map((x, i) => (i === short ? m : x)) })} />
    </Screen>
  );
}
