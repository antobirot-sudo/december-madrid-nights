import React from 'react';
import { View } from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { C, S } from '../theme';
import { HeroTitle, Screen } from '../components/layout';
import { Btn, Field, Glass, IconBtn, Row, SectionTitle, Stepper, T } from '../components/ui';
import { useStore } from '../store';
import { RootParams } from '../nav';

export default function SessionEditScreen() {
  const { params } = useRoute<RouteProp<RootParams, 'SessionEdit'>>();
  const session = useStore((s) => s.sessions.find((x) => x.id === params.sessionId));
  const updateSession = useStore((s) => s.updateSession);
  const updateExercise = useStore((s) => s.updateExercise);
  const addExercise = useStore((s) => s.addExercise);
  const removeExercise = useStore((s) => s.removeExercise);
  if (!session) return null;
  const id = session.id;

  return (
    <Screen title={session.title} scene="evening" heroHeight={240} back tabs={false} hero={<HeroTitle eyebrow="Modifier la séance" title={session.title} />}>
      <Glass>
        <T v="eyebrow" style={{ marginBottom: 6 }}>Nom</T>
        <Field value={session.title} onChangeText={(t) => updateSession(id, { title: t })} />
        <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Objectif</T>
        <Field value={session.focus} onChangeText={(t) => updateSession(id, { focus: t })} />
        <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Note</T>
        <Field value={session.note ?? ''} onChangeText={(t) => updateSession(id, { note: t })} placeholder="Ex. uniquement des mouvements indolores" multiline />
        <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
          <T v="label">Durée</T>
          <Stepper value={session.durationMin} step={5} min={5} max={180} format={(n) => `${n} min`} onChange={(n) => updateSession(id, { durationMin: n })} />
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
          <View style={{ flex: 1 }}>
            <T v="label">Créneau du matin</T>
            <T v="small">Ajoute échauffement + séance à la routine du matin</T>
          </View>
          <Btn small kind={session.slot === 'morning' ? 'primary' : 'ghost'} label={session.slot === 'morning' ? 'Matin' : 'Libre'} onPress={() => updateSession(id, { slot: session.slot === 'morning' ? 'flex' : 'morning' })} />
        </Row>
      </Glass>

      <SectionTitle eyebrow={`${session.exercises.length} exercices`} title="Exercices" action={<IconBtn name="plus" color={C.champagne} onPress={() => addExercise(id)} />} />
      <View style={{ gap: 12 }}>
        {session.exercises.map((e) => (
          <Glass key={e.id} style={{ padding: S.md }}>
            <Row style={{ gap: 8 }}>
              <Field value={e.name} onChangeText={(t) => updateExercise(id, e.id, { name: t })} style={{ flex: 1 }} />
              <IconBtn name="trash" color={C.rose} size={18} onPress={() => removeExercise(id, e.id)} />
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
              <T v="small">Séries</T>
              <Stepper value={e.sets} min={1} max={10} onChange={(n) => updateExercise(id, e.id, { sets: n })} />
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
              <T v="small">Repos</T>
              <Stepper value={e.restSec} step={15} min={0} max={300} format={(n) => `${n} s`} onChange={(n) => updateExercise(id, e.id, { restSec: n })} />
            </Row>
            <Row style={{ gap: 8, marginTop: 8 }}>
              <T v="small" style={{ width: 70 }}>Répétitions</T>
              <Field value={e.reps} onChangeText={(t) => updateExercise(id, e.id, { reps: t })} style={{ flex: 1, paddingVertical: 8 }} />
            </Row>
            <Field value={e.cue} onChangeText={(t) => updateExercise(id, e.id, { cue: t })} placeholder="Consigne technique" style={{ marginTop: 8, paddingVertical: 8 }} />
          </Glass>
        ))}
      </View>
      <T v="small" style={{ textAlign: 'center', marginTop: S.md }}>Les modifications sont enregistrées automatiquement.</T>
    </Screen>
  );
}
