import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { C } from '../theme';
import { RootParams } from '../nav';
import { useStore } from '../store';
import { flush } from '../lib/persist';
import { dayLabel, dur, hm, signedDur } from '../lib/format';
import { lastDays, series, summary } from '../lib/analysis';
import { sleepOf } from '../lib/nival';
import { nightLength } from '../lib/dial';
import { addDays, dateKey, fromMin, toMin } from '../lib/time';
import { haptic } from '../lib/haptics';
import { Chart } from '../instruments/Chart';
import { SleepDial } from '../instruments/SleepDial';
import { BtnState, Button, Empty, Item, Line, Press, Row, Section, Segmented, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { useNavSpace } from '../ui/NavBar';
import { TimeSheet } from '../ui/pickers';
import { Screen, useData, useHero } from '../ui/Screen';
import { DayArrows } from './WaterScreen';

export const FEEL: { key: number; label: string }[] = [{ key: 2, label: 'Fatigué' }, { key: 4, label: 'Bien' }, { key: 5, label: 'Reposé' }];
/** Les notes sur 5 des anciennes versions se rangent dans ces trois ressentis. */
export const feelOf = (q?: number) => (!q ? null : q <= 2 ? 2 : q <= 4 ? 4 : 5);

export default function SleepScreen() {
  const d = useData(), { params } = useRoute<RouteProp<RootParams, 'Sleep'>>(), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), space = useNavSpace(), hero = useHero(params?.from), now = new Date(), today = dateKey(now);
  const [day, setDay] = useState(params?.date ?? today), saved = sleepOf(d, day), known = !!saved?.bed && !!saved.wake, put = useStore((s) => s.setSleep);
  // proposition : les horaires de la dernière nuit complète, sinon ceux choisis à l’accueil
  const guess = useMemo(() => { for (let i = 1; i < 30; i++) { const s = sleepOf(d, dateKey(addDays(now, -i))); if (s?.bed && s.wake) return { bed: s.bed, wake: s.wake }; } return { bed: d.settings.bedGoal ?? '22:30', wake: d.settings.wakeGoal ?? '07:00' }; }, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const bed = useSharedValue(toMin(saved?.bed ?? guess.bed)), wake = useSharedValue(toMin(saved?.wake ?? guess.wake));
  const [show, setShow] = useState({ bed: bed.value, wake: wake.value }), [touched, setTouched] = useState(false), [feel, setFeel] = useState<number | null>(feelOf(saved?.quality)), [time, setTime] = useState<'bed' | 'wake' | null>(null), [state, setState] = useState<BtnState>('idle'), [range, setRange] = useState(14);
  useEffect(() => { const s = sleepOf(d, day); bed.value = toMin(s?.bed ?? guess.bed); wake.value = toMin(s?.wake ?? guess.wake); setFeel(feelOf(s?.quality)); setTouched(false); setState('idle'); }, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = (b: number, w: number) => setShow({ bed: b, wake: w });
  useAnimatedReaction(() => [bed.value, wake.value] as const, (v, p) => { if (!p || v[0] !== p[0] || v[1] !== p[1]) scheduleOnRN(live, v[0], v[1]); });
  const total = saved && !known && !touched ? saved.minutes : nightLength(show.bed, show.wake), dirty = touched || feel !== feelOf(saved?.quality) || !saved;
  const save = async () => {
    if (state === 'loading') return; setState('loading'); const before = d.sleep[day] ?? null;
    const times = saved && !known && !touched ? { minutes: saved.minutes } : { minutes: nightLength(show.bed, show.wake), bed: fromMin(show.bed), wake: fromMin(show.wake) };
    // un ressenti inchangé garde la note exacte d’origine
    put(day, { ...(before ?? {}), ...times, quality: feel === feelOf(saved?.quality) ? saved?.quality : feel ?? undefined });
    try { await flush(); } catch { put(day, before); setState('error'); island('Enregistrement impossible', { icon: 'alert', feel: 'error' }); return; }
    setState('success'); setTouched(false); island('Sommeil enregistré', { icon: 'moon', undo: () => { put(day, before); setState('idle'); } }); setTimeout(() => setState('idle'), 1500);
  };
  const s7 = summary(d, lastDays(now, 7)).sleep, s30 = summary(d, lastDays(now, 30)).sleep, goal = d.settings.sleepGoalMin ?? null;
  const pts = useMemo(() => series(d, 'sleep', lastDays(now, range)).points, [d.sleep, d.logs, range, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const nights = Array.from({ length: 30 }, (_, i) => dateKey(addDays(now, -i))).filter((k) => k !== day && sleepOf(d, k)).slice(0, 8);
  const size = Math.round(Math.max(250, Math.min(width - 20, height - insets.top - space - 386, 376)));
  const Card = ({ k, label }: { k: 'bed' | 'wake'; label: string }) => <Press onPress={() => setTime(k)} label={`${label} ${fromMin(show[k])}. Modifier`} style={{ flex: 1, borderRadius: 20, backgroundColor: C.ice, paddingHorizontal: 18, paddingVertical: 11 }}><T v="small">{label}</T><Row style={{ justifyContent: 'space-between' }}><T v="num" style={{ fontSize: 29, lineHeight: 37 }}>{fromMin(show[k])}</T><Icon name="pencil" size={20} /></Row></Press>;
  return (
    <Screen back={hero.close} title="Sommeil" sub={day === today ? 'Dernière nuit' : `Nuit finie ${dayLabel(day).toLowerCase()}`} right={<DayArrows day={day} onDay={setDay} />}>
      <View style={{ alignItems: 'center', marginHorizontal: -16 }} ref={hero.ref} onLayout={hero.onLayout} collapsable={false}><Animated.View style={hero.hero}><SleepDial size={size} bed={bed} wake={wake} onEnd={() => setTouched(true)}><View pointerEvents="none" style={{ alignItems: 'center', marginTop: -size * 0.06 }}><T v="caps">Durée</T><Roll text={hm(total)} size={size * 0.155} /></View></SleepDial></Animated.View></View>
      <Animated.View style={hero.rest}>
        <Row style={{ gap: 14, marginTop: 4 }}><Card k="bed" label="Coucher" /><Card k="wake" label="Réveil" /></Row>
        {saved && !known && !touched && <T v="small" style={{ marginTop: 10 }}>Seule la durée est connue pour cette nuit. Règle les horaires si tu t’en souviens.</T>}
        <Line style={{ marginTop: 16 }} />
        <T v="day" style={{ marginTop: 12, marginBottom: 8 }}>Ressenti</T>
        <Row style={{ gap: 10 }}>{FEEL.map((f) => <Press key={f.key} onPress={() => { haptic.light(); setFeel(feel === f.key ? null : f.key); }} role="radio" state={{ checked: feel === f.key }} label={f.label} style={{ flex: 1, height: 46, borderRadius: 46, backgroundColor: feel === f.key ? '#D3E6FB' : C.bg2, alignItems: 'center', justifyContent: 'center' }}><T style={{ color: feel === f.key ? C.blue : C.second, fontFamily: feel === f.key ? 'Inter_600SemiBold' : 'Inter_400Regular' }}>{f.label}</T></Press>)}</Row>
        <Button label={saved ? 'Mettre à jour' : 'Enregistrer'} state={state} disabled={!dirty && state === 'idle'} onPress={save} style={{ marginTop: 18 }} />

        <Section title="Tendance">
          <Row style={{ marginTop: 4 }}>{([['Moyenne 7 nuits', s7], ['Moyenne 30 nuits', s30]] as const).map(([l, s]) => <View key={l} style={{ flex: 1 }}><T v="small">{l}</T><T v="num">{s.avg ? hm(s.avg) : '–'}</T><T v="small" style={{ fontSize: 13 }}>{s.n ? `${s.n} nuit${s.n > 1 ? 's' : ''} notée${s.n > 1 ? 's' : ''}` : 'Aucune nuit notée'}</T></View>)}</Row>
          {goal && s7.avg ? <T v="small" style={{ marginTop: 10 }}>{Math.abs(s7.avg - goal) < 5 ? 'Pile ton objectif' : `${signedDur(s7.avg - goal)} par rapport à ton objectif de ${dur(goal)}`} cette semaine.</T> : null}
          <Segmented value={range} onChange={setRange} options={[{ key: 7, label: '7 nuits' }, { key: 14, label: '14 nuits' }, { key: 30, label: '30 nuits' }]} style={{ marginTop: 16, marginBottom: 12 }} />
          <Chart points={pts} kind="line" goal={goal} format={hm} height={130} caption="par nuit" label="Durée de sommeil" missing="Nuit non notée" />
        </Section>
        <Section title="Régularité sur 30 nuits">
          <Item title="Coucher" value={s30.bed.avg ? `vers ${s30.bed.avg}${s30.bed.spread !== null ? ` ± ${s30.bed.spread} min` : ''}` : 'Pas assez de nuits'} />
          <Item title="Réveil" value={s30.wake.avg ? `vers ${s30.wake.avg}${s30.wake.spread !== null ? ` ± ${s30.wake.spread} min` : ''}` : 'Pas assez de nuits'} last />
        </Section>
        <Section title="Historique">{nights.length ? nights.map((k, i) => { const s = sleepOf(d, k)!; return <Item key={k} title={dayLabel(k)} sub={s.bed && s.wake ? `${s.bed} – ${s.wake}` : undefined} value={hm(s.minutes)} last={i === nights.length - 1} onPress={() => setDay(k)} />; }) : <Empty title="Aucune autre nuit notée" />}</Section>
        {d.sleep[day] && <Button kind="plain" height={48} label="Supprimer cette nuit" onPress={() => { const b = d.sleep[day]; put(day, null); setFeel(null); island('Nuit supprimée', { icon: 'trash', feel: 'light', undo: () => put(day, b) }); }} style={{ marginTop: 14 }} />}
      </Animated.View>
      <TimeSheet visible={time !== null} onClose={() => setTime(null)} title={time === 'wake' ? 'Réveil' : 'Coucher'} value={fromMin(time === 'wake' ? show.wake : show.bed)} onPick={(t) => { (time === 'wake' ? wake : bed).value = toMin(t); setTouched(true); }} />
    </Screen>
  );
}
