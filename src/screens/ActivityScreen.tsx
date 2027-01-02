/* Fiche d’une activité. Juste après l’enregistrement : une coche se trace, puis les valeurs se posent. */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSharedValue } from 'react-native-reanimated';
import { C, SHADOW } from '../theme';
import { RootParams, useNav } from '../nav';
import { ease } from '../motion';
import { useStore } from '../store';
import { canon, iconOf } from '../data/sports';
import { sportOf } from '../lib/nival';
import { dayLabel, dur } from '../lib/format';
import { DrawnCheck, Button, Line, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { Rise, Screen, useData } from '../ui/Screen';

export default function ActivityScreen() {
  const nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Activity'>>(), d = useData(), draw = useSharedValue(0);
  const live = d.workouts.find((w) => w.id === params.id), [keep, setKeep] = useState(live), w = live ?? keep;
  useEffect(() => { if (live) setKeep(live); }, [live]);
  useEffect(() => { const t = setTimeout(() => { draw.value = ease(1, 420); }, 260); return () => clearTimeout(t); }, [draw]);
  const remove = useStore((s) => s.removeWorkout), restore = useStore((s) => s.restoreWorkout);
  if (!w) return <Screen back scene="journal" title="Activité introuvable"><T v="small" style={{ marginTop: 8 }}>Elle a peut-être été supprimée.</T></Screen>;
  const sport = canon(sportOf(w)), linked = d.recordEntries.filter((e) => e.workoutId === w.id), old = !!(w.muscles?.length || w.exercises?.length || w.feeling);
  const leave = () => (params.fresh ? nav.navigate('Tabs', { screen: 'Sport', params: { date: w.date } }) : nav.goBack());
  const del = () => { leave(); remove(w.id); island(params.fresh ? 'Ajout annulé' : 'Activité supprimée', { icon: 'trash', feel: 'remove', undo: () => restore(w, linked) }); };
  const dist = w.details?.distanceKm ? `${String(w.details.distanceKm).replace('.', ',')} km` : w.details?.distanceM ? `${w.details.distanceM} m` : null;
  const facts = ([['Heure', w.time], ['Distance', dist], ['Effort', w.rpe ? `${w.rpe}/10` : 'Non renseigné']] as const).filter((x) => x[1]);
  return (
    <Screen back={leave} scene="journal" line={0.40} tall={0.8} fadeFrom={0.6} title={params.fresh ? 'C’est noté' : sport} sub={params.fresh ? `${sport}, ${dayLabel(w.date).toLowerCase()}` : dayLabel(w.date)}>
      <Rise delay={params.fresh ? 120 : 0}>
        <Row style={{ marginTop: 20, gap: 16 }}>
          <View style={{ width: 62, height: 62, borderRadius: 62, backgroundColor: params.fresh ? C.night : 'rgba(255,255,255,0.72)', borderWidth: 1, borderColor: params.fresh ? C.night : '#FFFFFF', boxShadow: params.fresh ? SHADOW.button : SHADOW.glass, alignItems: 'center', justifyContent: 'center' }}>{params.fresh ? <DrawnCheck t={draw} size={32} color="#FFFFFF" /> : <Icon name={iconOf(sport)} size={34} stroke={1.5} />}</View>
          <View style={{ flex: 1 }}><T v="caps">Durée</T><Roll text={dur(w.durationSec / 60)} size={56} /></View>
        </Row>
      </Rise>
      <View style={{ flex: 1, minHeight: 230 }} />
      <Rise delay={params.fresh ? 260 : 60}>
        <Row style={{ gap: 12, alignItems: 'flex-start' }}>{facts.map(([l, v]) => <View key={l} style={{ flex: 1 }}><T v="small">{l}</T><T v="num" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: v === 'Non renseigné' ? 16 : 24, lineHeight: 34, fontFamily: 'Inter_400Regular', color: v === 'Non renseigné' ? C.second : C.ink }}>{v}</T></View>)}</Row>
        {w.notes ? <><Line style={{ marginVertical: 12 }} /><T v="small">Note</T><T style={{ marginTop: 2 }}>{w.notes}</T></> : null}
        {old ? <View style={{ marginTop: 14 }}><T v="small">Détails conservés</T>{w.muscles?.length ? <T v="small" style={{ marginTop: 3, color: C.ink }}>{w.muscles.join(', ')}</T> : null}{w.exercises?.map((e, i) => <T key={i} v="small" style={{ color: C.ink }}>{e.name} · {e.sets} × {e.reps}{e.kg ? ` à ${String(e.kg).replace('.', ',')} kg` : ''}</T>)}{w.feeling ? <T v="small" style={{ color: C.ink }}>Sensations : {w.feeling.toLowerCase()}</T> : null}</View> : null}
        <Button label={params.fresh ? 'Terminé' : 'Modifier'} onPress={() => (params.fresh ? leave() : nav.navigate('Entry', { sport, id: w.id }))} style={{ marginTop: 20 }} />
        <Row style={{ marginTop: 4 }}>{params.fresh && <Button label="Modifier" kind="plain" height={50} onPress={() => nav.navigate('Entry', { sport, id: w.id })} style={{ flex: 1 }} />}<Button label={params.fresh ? 'Annuler l’ajout' : 'Supprimer'} kind="plain" height={50} onPress={del} style={{ flex: 1 }} /></Row>
      </Rise>
    </Screen>
  );
}
