/* Fiche d’une activité. Juste après l’enregistrement, l’anneau de points se réorganise en coche. */
import React, { useEffect, useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Canvas } from '@shopify/react-native-skia';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { C } from '../theme';
import { RootParams, useNav } from '../nav';
import { MS, isReduced } from '../motion';
import { useStore } from '../store';
import { canon, iconOf } from '../data/sports';
import { sportOf } from '../lib/nival';
import { dayLabel, dur } from '../lib/format';
import { haptic } from '../lib/haptics';
import { dateKey, longDate, parseKey } from '../lib/time';
import { Morph, along, onCircle } from '../instruments/Dots';
import { Ring, Ticks, geometry } from '../instruments/parts';
import { Button, Line, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { Rise, Screen, useData } from '../ui/Screen';

function Done({ size, icon, fresh }: { size: number; icon: string; fresh: boolean }) {
  const g = useMemo(() => geometry(size), [size]), t = useSharedValue(0), wave = useSharedValue(0), at = useSharedValue(Math.PI);
  useEffect(() => { if (!fresh) return; t.value = isReduced() ? 1 : withDelay(90, withTiming(1, { duration: 720 })); if (!isReduced()) { wave.value = 0.001; wave.value = withTiming(1, { duration: MS.wave + 380 }); } haptic.light(); }, [fresh, t, wave]);
  const n = 15, r = g.R;
  const from = useMemo(() => onCircle(n, r, g.c, Math.PI * 1.25), [r, g.c]), to = useMemo(() => along([[g.c - r * 0.3, g.c + r * 0.04], [g.c - r * 0.1, g.c + r * 0.24], [g.c + r * 0.36, g.c - r * 0.25]], n), [r, g.c]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas style={{ position: 'absolute', width: size, height: size }} pointerEvents="none"><Ring g={g} dim={0.85} wave={wave} waveAt={at} /><Ticks g={g} opacity={0.9} />{fresh && <Morph from={from} to={to} t={t} size={Math.max(4.5, r * 0.05)} color={C.blue} />}</Canvas>
      {!fresh && <Icon name={icon} size={size * 0.34} stroke={1.15} />}
    </View>
  );
}

export default function ActivityScreen() {
  const nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Activity'>>(), d = useData(), { width, height } = useWindowDimensions();
  const live = d.workouts.find((w) => w.id === params.id), [keep, setKeep] = useState(live), w = live ?? keep;
  useEffect(() => { if (live) setKeep(live); }, [live]);
  const remove = useStore((s) => s.removeWorkout), restore = useStore((s) => s.restoreWorkout);
  if (!w) return <Screen back title="Activité introuvable"><T v="small" style={{ marginTop: 8 }}>Elle a peut-être été supprimée.</T></Screen>;
  const sport = canon(sportOf(w)), linked = d.recordEntries.filter((e) => e.workoutId === w.id), old = (w.muscles?.length || w.exercises?.length || w.feeling) as unknown;
  const leave = () => (params.fresh ? nav.navigate('Tabs', { screen: 'Sport', params: { date: w.date } }) : nav.goBack());
  const del = () => { leave(); remove(w.id); island(params.fresh ? 'Ajout annulé' : 'Activité supprimée', { icon: 'trash', feel: 'light', undo: () => restore(w, linked) }); };
  return (
    <Screen back={leave} title={sport} sub={w.date === dateKey(new Date()) ? longDate(parseKey(w.date)) : dayLabel(w.date)}>
      <View style={{ alignItems: 'center', marginTop: 8 }}><Done size={Math.min(width - 90, height * 0.36, 300)} icon={iconOf(sport)} fresh={!!params.fresh} /></View>
      <Rise delay={params.fresh ? 260 : 0}>
        <Row style={{ marginTop: 12 }}>
          <View style={{ flex: 1 }}><T v="day">Durée</T><Roll text={dur(w.durationSec / 60)} size={42} /></View>
          <View style={{ width: 1, height: 64, backgroundColor: C.line, marginRight: 24 }} />
          <View style={{ flex: 0.9 }}><T v="day">Effort</T>{w.rpe ? <Roll text={`${w.rpe}/10`} size={42} /> : <T v="sub" style={{ lineHeight: 48 }}>Non renseigné</T>}</View>
        </Row>
        <Line style={{ marginVertical: 14 }} />
        {w.notes ? <><T v="day">Note</T><T style={{ fontSize: 18, lineHeight: 26, marginTop: 2 }}>{w.notes}</T></> : null}
        {old ? <View style={{ marginTop: w.notes ? 16 : 0 }}><T v="day">Détails conservés</T>{w.muscles?.length ? <T v="small" style={{ marginTop: 3 }}>{w.muscles.join(', ')}</T> : null}{w.exercises?.map((e, i) => <T key={i} v="small">{e.name} · {e.sets} × {e.reps}{e.kg ? ` à ${String(e.kg).replace('.', ',')} kg` : ''}</T>)}{w.feeling ? <T v="small">Sensations : {w.feeling.toLowerCase()}</T> : null}</View> : null}
      </Rise>
      <View style={{ flex: 1, minHeight: 24 }} />
      <Button label="Modifier" onPress={() => nav.navigate('Entry', { sport, id: w.id })} />
      <Button label={params.fresh ? 'Annuler l’ajout' : 'Supprimer'} kind="plain" height={52} onPress={del} style={{ marginTop: 4 }} />
    </Screen>
  );
}
