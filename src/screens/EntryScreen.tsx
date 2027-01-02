/* Saisie d’une activité déjà faite. Tout est prérempli : choisir la durée et enregistrer suffit. */
import React, { useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { RootParams } from '../nav';
import { MS, SPRING, isReduced, spring } from '../motion';
import { useStore } from '../store';
import { flush } from '../lib/persist';
import { canon, iconOf } from '../data/sports';
import { sportOf } from '../lib/nival';
import { dayLabel, dur } from '../lib/format';
import { dateKey } from '../lib/time';
import { haptic } from '../lib/haptics';
import { Effort } from '../instruments/Effort';
import { BtnState, Button, Chip, Field, Item, Press, Row, T } from '../ui/base';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { useNavSpace } from '../ui/NavBar';
import { DateSheet, Duration, DurationSheet } from '../ui/pickers';
import { Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';
import { useSports } from './PickScreen';

export const DURATIONS = [30, 45, 60];
export default function EntryScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>(), { params } = useRoute<RouteProp<RootParams, 'Entry'>>(), d = useData(), { all, favs } = useSports();
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), space = useNavSpace();
  const editing = params.id ? d.workouts.find((w) => w.id === params.id) : undefined, today = dateKey(new Date());
  const [sport, setSport] = useState(params.sport), [date, setDate] = useState(editing?.date ?? params.date ?? today);
  // la dernière durée de ce sport est le meilleur point de départ
  const start = editing ? Math.round(editing.durationSec / 60) : Math.round((d.workouts.find((w) => w.status !== 'rest' && w.durationSec > 0 && canon(sportOf(w)) === sport)?.durationSec ?? 2700) / 60);
  const minutes = useSharedValue(start), [value, setValue] = useState(start), wave = useSharedValue(0);
  const [rpe, setRpe] = useState<number | null>(editing?.rpe ?? null), [note, setNote] = useState(editing?.notes ?? '');
  const [open, setOpen] = useState<'sport' | 'date' | 'note' | 'short' | null>(null), [short, setShort] = useState(0), [state, setState] = useState<BtnState>('idle');
  const busy = useRef(false), add = useStore((s) => s.addWorkout), update = useStore((s) => s.updateWorkout), remove = useStore((s) => s.removeWorkout), set = useStore((s) => s.setSettings);
  const shorts = d.settings.durations?.length === 3 ? d.settings.durations : DURATIONS;
  const size = Math.round(Math.max(236, Math.min(width - 28, height - insets.top - space - 420, 372)));
  // le raccourci allumé suit la valeur réelle, même pendant le geste
  const [lit, setLit] = useState(shorts.indexOf(start));
  useAnimatedReaction(() => shorts.indexOf(Math.round(minutes.value)), (v, p) => { if (v !== p) scheduleOnRN(setLit, v); }, [shorts]);
  const pick = (m: number) => { minutes.value = spring(m, SPRING.smooth); setValue(m); };

  const save = async () => {
    const m = Math.round(minutes.value);
    if (busy.current || m < 1) return;
    busy.current = true; setState('loading');
    if (!isReduced()) { wave.value = 0.001; wave.value = withTiming(1, { duration: MS.wave + 160 }); }
    const base = { sport, title: sport, durationSec: m * 60, rpe: rpe ?? undefined, notes: note.trim() || undefined, date }, old = editing ? { ...editing } : null;
    let id = params.id;
    if (editing && id) update(id, base); else id = add({ ...base, sessionId: 'nival', status: 'done', setsDone: 0, setsPlanned: 0 });
    try { await flush(); } catch {
      // rien n’est écrit : on revient en arrière et la saisie reste à l’écran
      if (old && id) update(id, old); else if (id) remove(id);
      busy.current = false; setState('error'); island('Enregistrement impossible', { icon: 'alert', feel: 'error' }); return;
    }
    setState('success');
    setTimeout(() => {
      island(editing ? 'Modification enregistrée' : 'Activité enregistrée');
      if (editing) nav.goBack(); else { nav.popToTop(); nav.navigate('Activity', { id: id!, fresh: true }); }
    }, isReduced() ? 0 : 340);
  };

  return (
    <Screen back sub={undefined} titleNode={
      <View style={{ marginTop: 2 }}>
        <Press onPress={() => setOpen('sport')} label={`${sport}. Changer de sport`} hitSlop={6} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingRight: 8 }}><T v="title">{sport}</T><Icon name="down" size={22} /></Press>
        <Press onPress={() => setOpen('date')} label={`${dayLabel(date)}. Changer la date`} hitSlop={8} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingRight: 8 }}><T v="sub">{dayLabel(date)}</T><Icon name="down" size={14} color={C.second} /></Press>
      </View>}>
      <View style={{ marginHorizontal: -22 }}><Duration minutes={minutes} kind={d.settings.picker ?? 'orbit'} size={size} onEnd={setValue} wave={wave} /></View>
      <Row style={{ gap: 10, marginTop: 6 }}>{shorts.map((m, i) => <Chip key={`${m}-${i}`} label={dur(m)} on={lit === i} onPress={() => pick(m)} onLongPress={() => { haptic.light(); setShort(i); setOpen('short'); }} style={{ flex: 1, paddingHorizontal: 6 }} />)}</Row>
      <View style={{ marginTop: 16 }}><Effort value={rpe} onChange={setRpe} /></View>
      <Press onPress={() => setOpen('note')} label={note ? `Note : ${note}` : 'Ajouter une note'} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 50, borderRadius: 14, marginTop: 2 }}><Icon name="pencil" size={21} color={C.second} /><T numberOfLines={1} style={{ color: C.second, flex: 1 }}>{note || 'Ajouter une note'}</T></Press>
      <View style={{ flex: 1, minHeight: 6 }} />
      <Button label="Enregistrer" state={state} disabled={value < 1} onPress={save} />

      <Sheet visible={open === 'sport'} onClose={() => setOpen(null)} title="Sport">{[...favs, ...all.filter((x) => !favs.includes(x))].map((x, i, a) => <Item key={x} icon={iconOf(x)} title={x} last={i === a.length - 1} onPress={() => { haptic.light(); setSport(x); setOpen(null); }} right={x === sport ? <Icon name="check" color={C.blue} stroke={2} /> : <View />} />)}</Sheet>
      <DateSheet visible={open === 'date'} onClose={() => setOpen(null)} value={date} onPick={setDate} />
      <Sheet visible={open === 'note'} onClose={() => setOpen(null)} title="Note" footer={<Button label="Terminé" onPress={() => setOpen(null)} />}><Field value={note} onChangeText={setNote} placeholder="Ressenti, parcours, détail utile…" multiline autoFocus maxLength={600} accessibilityLabel="Note" style={{ minHeight: 120, paddingTop: 14, textAlignVertical: 'top' }} /></Sheet>
      <DurationSheet visible={open === 'short'} onClose={() => setOpen(null)} title="Personnaliser ce raccourci" value={shorts[short]} onPick={(m) => set({ durations: shorts.map((x, i) => (i === short ? m : x)) })} />
    </Screen>
  );
}
