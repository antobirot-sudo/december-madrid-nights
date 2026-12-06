import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { C, F, S } from '../theme';
import { Btn, Row, Sheet, Stepper, T, success, tap } from './ui';
import { Icon } from './Icon';
import { useStore } from '../store';
import { BoxSession, TESTS, TestId } from '../data/boxing';
import { useData } from './layout';
import { bestOf, testHistory } from '../lib/boxing';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`;

/* Chrono de rounds façon salle de boxe : 5 s de préparation, puis travail / repos. */
export function RoundTimer({ visible, onClose, title, rounds, themes }: { visible: boolean; onClose: () => void; title: string; rounds: { n: number; work: number; rest: number } | null; themes?: string[] }) {
  const [phase, setPhase] = useState<'prep' | 'work' | 'rest' | 'done'>('prep');
  const [round, setRound] = useState(1);
  const [left, setLeft] = useState(5);
  const [paused, setPaused] = useState(false);
  const end = useRef(0);
  const pauseLeft = useRef(0);

  useEffect(() => {
    if (!visible || !rounds) return;
    setPhase('prep'); setRound(1); setPaused(false);
    end.current = Date.now() + 5000; setLeft(5);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!visible || !rounds || paused || phase === 'done') return;
    const id = setInterval(() => {
      const l = Math.ceil((end.current - Date.now()) / 1000);
      if (l > 0) { setLeft(l); if (l <= 3 && phase !== 'prep') tap(); return; }
      // changement de phase
      if (phase === 'prep' || phase === 'rest') {
        Vibration.vibrate(400);
        setPhase('work'); end.current = Date.now() + rounds.work * 1000; setLeft(rounds.work);
        if (phase === 'rest') setRound((r) => r + 1);
      } else if (phase === 'work') {
        if (round >= rounds.n) { Vibration.vibrate([0, 300, 150, 300, 150, 300]); setPhase('done'); success(); return; }
        Vibration.vibrate([0, 200, 120, 200]);
        setPhase('rest'); end.current = Date.now() + rounds.rest * 1000; setLeft(rounds.rest);
      }
    }, 200);
    return () => clearInterval(id);
  }, [visible, rounds, paused, phase, round]);

  const togglePause = () => {
    if (paused) { end.current = Date.now() + pauseLeft.current; setPaused(false); }
    else { pauseLeft.current = end.current - Date.now(); setPaused(true); }
  };
  const color = phase === 'work' ? C.berry : phase === 'rest' ? C.sage : C.champagne;
  const label = phase === 'prep' ? 'Prépare-toi' : phase === 'work' ? 'Travail' : phase === 'rest' ? 'Repos' : 'Terminé';
  const theme = themes && phase !== 'done' ? themes[(round - 1) % themes.length] : null;

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {rounds && (
        <View style={{ alignItems: 'center' }}>
          <T v="eyebrow" style={{ color }}>{label}{phase !== 'done' && phase !== 'prep' ? ` · round ${round}/${rounds.n}` : ''}</T>
          <Text style={[styles.clock, { color }]}>{phase === 'done' ? '✓' : mmss(left)}</Text>
          {theme && phase !== 'prep' && <T v="body" style={{ textAlign: 'center', color: C.ivory, minHeight: 48 }}>{phase === 'rest' && round < rounds.n ? `Prochain : ${themes![round % themes!.length]}` : theme}</T>}
          <Row style={{ gap: 10, marginTop: S.lg, alignSelf: 'stretch' }}>
            {phase !== 'done' ? (
              <>
                <Btn label={paused ? 'Reprendre' : 'Pause'} icon={paused ? 'play' : 'pause'} style={{ flex: 1 }} onPress={togglePause} />
                <Btn label="Arrêter" kind="ghost" style={{ flex: 1 }} onPress={onClose} />
              </>
            ) : (
              <Btn label="Bien joué" icon="check" style={{ flex: 1 }} onPress={onClose} />
            )}
          </Row>
        </View>
      )}
    </Sheet>
  );
}

/* Test de réflexes : touche dès que le cercle devient rouge. Moyenne de 5 essais. */
export function ReflexTest({ visible, onClose, day }: { visible: boolean; onClose: () => void; day: string }) {
  const addTest = useStore((s) => s.addTest);
  const data = useData();
  const best = bestOf(data, 'reflex');
  const [state, setState] = useState<'idle' | 'wait' | 'go' | 'early' | 'done'>('idle');
  const [times, setTimes] = useState<number[]>([]);
  const start = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { if (visible) { setState('idle'); setTimes([]); } return () => { if (timer.current) clearTimeout(timer.current); }; }, [visible]);

  const arm = () => {
    setState('wait');
    timer.current = setTimeout(() => { start.current = Date.now(); setState('go'); }, 1200 + Math.random() * 2300);
  };
  const press = () => {
    if (state === 'idle' || state === 'early') return arm();
    if (state === 'wait') { if (timer.current) clearTimeout(timer.current); Vibration.vibrate(80); setState('early'); return; }
    if (state === 'go') {
      const ms = Date.now() - start.current;
      tap();
      const next = [...times, ms];
      setTimes(next);
      if (next.length >= 5) { setState('done'); return; }
      arm();
    }
  };
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
  const bg = state === 'go' ? C.berry : state === 'early' ? '#5A1726' : state === 'done' ? C.sage : C.fill;
  const msg = state === 'idle' ? 'Touche pour commencer' : state === 'wait' ? 'Attends le rouge…' : state === 'go' ? 'MAINTENANT' : state === 'early' ? 'Trop tôt ! Touche pour reprendre' : `${avg} ms`;

  return (
    <Sheet visible={visible} onClose={onClose} title="Test de réflexes">
      <T v="small">5 essais. Touche le cercle dès qu’il devient rouge.{best ? ` Ton record : ${best} ms.` : ''}</T>
      <Pressable onPressIn={state === 'done' ? undefined : press} style={[styles.reflex, { backgroundColor: bg }]}>
        <Text style={styles.reflexTxt}>{msg}</Text>
        {times.length > 0 && state !== 'done' && <T v="small" style={{ color: C.ivory70, marginTop: 6 }}>Essai {times.length}/5 · {times[times.length - 1]} ms</T>}
        {state === 'done' && <T v="label" style={{ color: C.ink, marginTop: 6 }}>{best === null || avg < best ? 'Nouveau record !' : `Record : ${best} ms`}</T>}
      </Pressable>
      {state === 'done' && (
        <Row style={{ gap: 10 }}>
          <Btn label="Enregistrer" icon="check" style={{ flex: 1 }} onPress={() => { addTest({ date: day, id: 'reflex', value: avg }); success(); onClose(); }} />
          <Btn label="Refaire" kind="ghost" style={{ flex: 1 }} onPress={() => { setTimes([]); setState('idle'); }} />
        </Row>
      )}
    </Sheet>
  );
}

/* Saisie d'un test chiffré (pompes, burpees, gainage). */
export function TestSheet({ id, day, onClose }: { id: TestId | null; day: string; onClose: () => void }) {
  const data = useData();
  const addTest = useStore((s) => s.addTest);
  const t = TESTS.find((x) => x.id === id);
  const last = id ? testHistory(data, id).slice(-1)[0]?.value : undefined;
  const [v, setV] = useState(0);
  useEffect(() => { if (t) setV(last ?? t.def); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={!!t} onClose={onClose} title={t?.label}>
      {t && (
        <>
          <T v="body">{t.how}</T>
          <View style={{ alignItems: 'center', marginVertical: S.lg }}>
            <Stepper value={v} onChange={setV} step={t.step} min={0} max={999} format={(n) => `${n} ${t.unit}`} />
          </View>
          <Btn label="Enregistrer" icon="check" onPress={() => { addTest({ date: day, id: t.id, value: v }); success(); onClose(); }} />
        </>
      )}
    </Sheet>
  );
}

/* Fin de séance : durée réelle et effort ressenti (1 à 10). */
export function EffortSheet({ session, day, onClose }: { session: BoxSession | null; day: string; onClose: () => void }) {
  const logBoxing = useStore((s) => s.logBoxing);
  const [effort, setEffort] = useState(6);
  const [min, setMin] = useState(30);
  useEffect(() => { if (session) setMin(session.blocks.reduce((a, b) => a + b.min, 0)); }, [session]);
  const hint = effort <= 3 ? 'Facile, tu pouvais parler sans problème.' : effort <= 6 ? 'Soutenu, mais tu gardais de la marge.' : effort <= 8 ? 'Dur, quelques mots seulement entre les rounds.' : 'Maximal, tu ne pouvais rien faire de plus.';
  return (
    <Sheet visible={!!session} onClose={onClose} title="Séance terminée">
      <T v="eyebrow">Effort ressenti</T>
      <Row style={{ gap: 5, marginTop: 10 }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <Pressable key={n} onPress={() => { tap(); setEffort(n); }} style={[styles.chip, n <= effort && { backgroundColor: n >= 8 ? C.berry : n >= 5 ? C.champagne : C.sage }]}>
            <Text style={[styles.chipTxt, n <= effort && { color: C.ink }]}>{n}</Text>
          </Pressable>
        ))}
      </Row>
      <T v="small" style={{ marginTop: 8 }}>{hint}</T>
      <T v="eyebrow" style={{ marginTop: S.lg }}>Durée</T>
      <View style={{ alignItems: 'flex-start', marginTop: 8 }}>
        <Stepper value={min} onChange={setMin} step={5} min={5} max={180} format={(n) => `${n} min`} />
      </View>
      <Btn label="Enregistrer la séance" icon="check" style={{ marginTop: S.lg }} onPress={() => { if (session) logBoxing({ date: day, focus: session.focus, minutes: min, effort }); success(); onClose(); }} />
    </Sheet>
  );
}

/* Sélecteur 1–5 en points (énergie, courbatures). */
export function Dots({ value, onChange, tone, labels }: { value: number | undefined; onChange: (n: number) => void; tone: string; labels: [string, string] }) {
  return (
    <View>
      <Row style={{ gap: 8 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} hitSlop={4} onPress={() => { tap(); onChange(n); }} style={[styles.dot, value !== undefined && n <= value && { backgroundColor: tone, borderColor: tone }]} />
        ))}
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <T v="small" style={{ fontSize: 11 }}>{labels[0]}</T>
        <T v="small" style={{ fontSize: 11 }}>{labels[1]}</T>
      </Row>
    </View>
  );
}

export { Icon };

const styles = StyleSheet.create({
  clock: { fontFamily: F.bold, fontSize: 84, lineHeight: 96, letterSpacing: -3, fontVariant: ['tabular-nums'], marginVertical: 6 },
  reflex: { height: 240, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginVertical: S.md },
  reflexTxt: { fontFamily: F.bold, fontSize: 26, color: C.ivory, textAlign: 'center', paddingHorizontal: 20 },
  chip: { flex: 1, height: 38, borderRadius: 12, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  chipTxt: { fontFamily: F.semi, fontSize: 14, color: C.ivory70 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: C.separator, backgroundColor: 'transparent' },
});
