/* Fiche d’une activité. « Modifier » ouvre la même fiche en verre que l’ajout. */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { add } from '../add/Add';
import { C, SHADOW } from '../theme';
import { RootParams, useNav } from '../nav';
import { useStore } from '../store';
import { canon, iconOf } from '../data/sports';
import { sportOf } from '../lib/nival';
import { dayLabel, dur } from '../lib/format';
import { Button, Line, Row, T } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { Liquid } from '../ui/Liquid';
import { Rise, Screen, useData } from '../ui/Screen';

export default function ActivityScreen() {
  const nav = useNav(), { params } = useRoute<RouteProp<RootParams, 'Activity'>>(), d = useData();
  const live = d.workouts.find((w) => w.id === params.id), [keep, setKeep] = useState(live), w = live ?? keep;
  useEffect(() => { if (live) setKeep(live); }, [live]);
  const remove = useStore((s) => s.removeWorkout), restore = useStore((s) => s.restoreWorkout);
  if (!w) return <Screen back scene="journal" title="Activité introuvable"><T v="small" style={{ marginTop: 8 }}>Elle a peut-être été supprimée.</T></Screen>;
  const sport = canon(sportOf(w)), linked = d.recordEntries.filter((e) => e.workoutId === w.id), old = !!(w.muscles?.length || w.exercises?.length || w.feeling);
  const leave = () => nav.goBack();
  const del = () => { leave(); remove(w.id); island('Activité supprimée', { icon: 'trash', feel: 'remove', undo: () => restore(w, linked) }); };
  const dist = w.details?.distanceKm ? `${String(w.details.distanceKm).replace('.', ',')} km` : w.details?.distanceM ? `${w.details.distanceM} m` : null;
  const facts = ([['Heure', w.time], ['Distance', dist], ['Effort', w.rpe ? `${w.rpe}/10` : 'Non renseigné']] as const).filter((x) => x[1]);
  return (
    <Screen back={leave} scene="journal" line={0.40} tall={0.8} fadeFrom={0.6} title={sport} sub={dayLabel(w.date)}>
      <Rise >
        <Row style={{ marginTop: 20, gap: 16 }}>
          <View style={{ width: 64, height: 64, borderRadius: 64, boxShadow: SHADOW.glass, alignItems: 'center', justifyContent: 'center' }}><Liquid radius={32} bend={28} zoom={1.1} milk={0.16} /><Icon name={iconOf(sport)} size={35} stroke={1.5} /></View>
          <View style={{ flex: 1 }}><T v="caps">Durée</T><Roll text={dur(w.durationSec / 60)} size={56} /></View>
        </Row>
      </Rise>
      <View style={{ flex: 1, minHeight: 230 }} />
      <Rise delay={60}>
        <Row style={{ gap: 12, alignItems: 'flex-start' }}>{facts.map(([l, v]) => <View key={l} style={{ flex: 1 }}><T v="small">{l}</T><T v="num" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: v === 'Non renseigné' ? 16 : 24, lineHeight: 34, fontFamily: 'Inter_400Regular', color: v === 'Non renseigné' ? C.second : C.ink }}>{v}</T></View>)}</Row>
        {w.notes ? <><Line style={{ marginVertical: 12 }} /><T v="small">Note</T><T style={{ marginTop: 2 }}>{w.notes}</T></> : null}
        {old ? <View style={{ marginTop: 14 }}><T v="small">Détails conservés</T>{w.muscles?.length ? <T v="small" style={{ marginTop: 3, color: C.ink }}>{w.muscles.join(', ')}</T> : null}{w.exercises?.map((e, i) => <T key={i} v="small" style={{ color: C.ink }}>{e.name} · {e.sets} × {e.reps}{e.kg ? ` à ${String(e.kg).replace('.', ',')} kg` : ''}</T>)}{w.feeling ? <T v="small" style={{ color: C.ink }}>Sensations : {w.feeling.toLowerCase()}</T> : null}</View> : null}
        <Row style={{ gap: 10, marginTop: 20 }}><Button label="Supprimer" kind="soft" onPress={del} style={{ flex: 1 }} /><Button label="Modifier" icon="pencil" onPress={() => add('activity', { id: w.id })} style={{ flex: 1.4 }} /></Row>
      </Rise>
    </Screen>
  );
}
