import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, Platform, Vibration } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { C, F, S } from '../theme';
import { Scene } from '../components/Scene';
import { Btn, Field, Glass, IconBtn, Row, Sheet, T, tap, success } from '../components/ui';
import { Icon } from '../components/Icon';
import { useStore } from '../store';
import { RootParams, useNav } from '../nav';
import { pad } from '../lib/time';

const fmt = (sec: number) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;

const RPE_LABEL: Record<number, string> = { 1: 'Très facile', 3: 'Facile', 5: 'Modéré', 7: 'Difficile', 9: 'Très difficile', 10: 'Maximal' };

export default function WorkoutScreen() {
  const { params } = useRoute<RouteProp<RootParams, 'Workout'>>();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const session = useStore((s) => s.sessions.find((x) => x.id === params.sessionId));
  const addWorkout = useStore((s) => s.addWorkout);
  const updateLog = useStore((s) => s.updateLog);
  const steps = useStore((s) => s.modes);

  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const [done, setDone] = useState<Record<string, number>>({});
  const [rest, setRest] = useState<{ left: number; total: number; name: string } | null>(null);
  const [finish, setFinish] = useState<null | 'done' | 'short'>(null);
  const [rpe, setRpe] = useState(5);
  const [notes, setNotes] = useState('');
  const startedAt = useRef(Date.now());
  const pausedTotal = useRef(0);
  const pausedAt = useRef<number | null>(null);

  // Chronomètre basé sur l’horloge réelle (reste juste si l’écran se met en veille)
  useEffect(() => {
    const t = setInterval(() => {
      if (pausedAt.current === null) setElapsed(Math.floor((Date.now() - startedAt.current - pausedTotal.current) / 1000));
      setRest((r) => {
        if (!r) return r;
        const left = r.left - 1;
        if (left <= 0) {
          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => Vibration.vibrate(300));
          return null;
        }
        return { ...r, left };
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  if (!session) return null;
  const planned = session.exercises.reduce((a, e) => a + e.sets, 0);
  const setsDone = Object.values(done).reduce((a, n) => a + n, 0);

  const togglePause = () => {
    tap();
    if (running) pausedAt.current = Date.now();
    else if (pausedAt.current) {
      pausedTotal.current += Date.now() - pausedAt.current;
      pausedAt.current = null;
    }
    setRunning(!running);
  };

  const markSet = (exId: string, idx: number, restSec: number, name: string) => {
    const cur = done[exId] ?? 0;
    if (idx < cur) {
      setDone({ ...done, [exId]: idx });
      return;
    }
    success();
    setDone({ ...done, [exId]: idx + 1 });
    if (restSec > 0) setRest({ left: restSec, total: restSec, name });
  };

  const save = () => {
    const status = finish === 'short' || setsDone < planned * 0.6 ? 'short' : 'done';
    addWorkout({ date: params.day, sessionId: session.id, title: session.title, status, durationSec: elapsed, rpe, notes: notes.trim() || undefined, setsDone, setsPlanned: planned });
    // valide l’étape « séance » et l’habitude d’entraînement du jour
    const sportStepIds = Object.values(steps).flatMap((m) => m.steps.filter((s) => s.kind === 'sport').map((s) => s.id));
    updateLog(params.day, (l) => {
      const d = { ...l.done };
      sportStepIds.forEach((id) => (d[id] = true));
      return { ...l, done: d, habits: { ...l.habits, 'h-train': true } };
    });
    success();
    nav.goBack();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <Scene name="dawn" height={300} twinkle={false} />
      </View>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: S.md, paddingBottom: insets.bottom + 140 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconBtn name="close" size={24} onPress={() => nav.goBack()} style={styles.round} />
          <T v="eyebrow">Séance en cours</T>
          <IconBtn name={running ? 'pause' : 'play'} size={20} onPress={togglePause} style={styles.round} />
        </Row>
        <View style={{ alignItems: 'center', marginTop: S.lg }}>
          <T style={{ fontFamily: F.display, fontSize: 72, color: C.ivory, fontVariant: ['tabular-nums'], lineHeight: 78 }}>{fmt(elapsed)}</T>
          <T v="italic">{session.title}</T>
          <T v="small" style={{ marginTop: 6 }}>{setsDone}/{planned} séries · objectif {session.durationMin} min</T>
        </View>

        {session.note && (
          <Glass style={{ marginTop: S.lg, padding: S.md }}>
            <Row style={{ gap: 8 }}>
              <Icon name="leaf" size={16} color={C.sage} />
              <T v="small" style={{ flex: 1, color: C.ivory70 }}>{session.note}</T>
            </Row>
          </Glass>
        )}

        <View style={{ gap: 12, marginTop: S.lg }}>
          {session.exercises.map((e) => {
            const n = done[e.id] ?? 0;
            const complete = n >= e.sets;
            return (
              <Glass key={e.id} style={{ padding: S.md, opacity: complete ? 0.6 : 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="h3" style={{ flex: 1 }}>{e.name}</T>
                  <T v="time">{e.reps}</T>
                </Row>
                {e.cue ? <T v="small" style={{ marginTop: 4 }}>{e.cue}</T> : null}
                <Row style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  {Array.from({ length: e.sets }, (_, i) => (
                    <Pressable key={i} onPress={() => markSet(e.id, i, e.restSec, e.name)} style={[styles.set, i < n && styles.setOn]}>
                      {i < n ? <Icon name="check" size={16} color={C.ink} stroke={2.4} /> : <T style={{ fontFamily: F.semi, color: C.ivory70 }}>{i + 1}</T>}
                    </Pressable>
                  ))}
                  {e.restSec ? <T v="small" style={{ alignSelf: 'center', marginLeft: 4 }}>repos {e.restSec}s</T> : null}
                </Row>
              </Glass>
            );
          })}
        </View>
        <T v="small" style={{ textAlign: 'center', marginTop: S.lg }}>Douleur = stop. Remplace ou retire l’exercice, sans culpabilité.</T>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        {rest ? (
          <View style={styles.restBox}>
            <View style={[styles.restFill, { width: `${(1 - rest.left / rest.total) * 100}%` }]} />
            <Row style={{ justifyContent: 'space-between', paddingHorizontal: 16 }}>
              <View>
                <T v="eyebrow">Repos</T>
                <T v="small">{rest.name}</T>
              </View>
              <T style={{ fontFamily: F.display, fontSize: 34, color: C.ivory, fontVariant: ['tabular-nums'] }}>{rest.left}s</T>
              <Btn small kind="ghost" label="Passer" onPress={() => setRest(null)} />
            </Row>
          </View>
        ) : (
          <Row style={{ gap: 10 }}>
            <Btn label="Arrêter ici" kind="ghost" onPress={() => setFinish('short')} />
            <Btn label="Terminer la séance" icon="check" style={{ flex: 1 }} onPress={() => setFinish('done')} />
          </Row>
        )}
      </View>

      <Sheet visible={finish !== null} onClose={() => setFinish(null)} title={finish === 'short' ? 'Séance adaptée' : 'Bien joué'}>
        <T v="body">
          {finish === 'short'
            ? 'S’arrêter quand l’énergie ou le corps disent non, c’est une bonne décision. Elle sera notée comme une version adaptée.'
            : `${fmt(elapsed)} · ${setsDone}/${planned} séries.`}
        </T>
        <T v="eyebrow" style={{ marginTop: S.lg, marginBottom: 8 }}>Difficulté ressentie · {rpe}/10 {RPE_LABEL[rpe] ? `· ${RPE_LABEL[rpe]}` : ''}</T>
        <Row style={{ gap: 6, flexWrap: 'wrap' }}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <Pressable key={n} onPress={() => { tap(); setRpe(n); }} style={[styles.rpe, n === rpe && styles.setOn]}>
              <T style={{ fontFamily: F.semi, color: n === rpe ? C.ink : C.ivory70 }}>{n}</T>
            </Pressable>
          ))}
        </Row>
        <T v="eyebrow" style={{ marginTop: S.lg, marginBottom: 8 }}>Notes</T>
        <Field value={notes} onChangeText={setNotes} placeholder="Sensations, charges, gêne éventuelle…" multiline />
        <Btn label="Enregistrer" icon="check" style={{ marginTop: S.lg }} onPress={save} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  round: { backgroundColor: 'rgba(6,9,19,0.55)', borderRadius: 999, padding: 9 },
  set: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.ivory30, alignItems: 'center', justifyContent: 'center' },
  setOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  rpe: { width: 46, height: 42, borderRadius: 14, borderWidth: 1, borderColor: C.ivory12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ivory06 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: S.md, paddingTop: 12, backgroundColor: 'rgba(6,9,19,0.94)', borderTopWidth: 1, borderColor: C.glassBorder },
  restBox: { height: 64, borderRadius: 20, overflow: 'hidden', backgroundColor: C.ivory06, justifyContent: 'center' },
  restFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: C.champagneSoft },
});
