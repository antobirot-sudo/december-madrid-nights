import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import { C, F, S, TONES } from '../theme';
import { Btn, Chip, Glass, IconBtn, Row, Segmented, Sheet, Stepper, T } from '../components/ui';
import { NumField } from '../components/forms';
import { Press } from '../components/anim';
import { Icon } from '../components/Icon';
import { useData } from '../components/layout';
import { ToneProvider } from '../signal/tone';
import { ANCHOR, engine } from '../signal/engine';
import { haptic } from '../lib/haptics';
import { useNav } from '../nav';
import { useStore } from '../store';
import { useTimer } from '../timers';
import { TimerKind, boxingPhases, clock, elapsed, finished, intervalPhases, phaseAt, remaining } from '../lib/timerLogic';

const KINDS: { key: TimerKind; label: string }[] = [{ key: 'rest', label: 'Repos' }, { key: 'stopwatch', label: 'Chrono' }, { key: 'interval', label: 'Fractionné' }, { key: 'boxing', label: 'Boxe' }];
const TITLE: Record<TimerKind, string> = { rest: 'Repos', stopwatch: 'Chronomètre', interval: 'Fractionné', boxing: 'Boxe' };
const Awake = () => { useKeepAwake(); return null; };

export default function TimerScreen() {
  const insets = useSafeAreaInsets(), nav = useNav(), { width: W, height: H } = useWindowDimensions(), data = useData(), params = useRoute().params as { kind?: TimerKind; preset?: number } | undefined;
  const t = useTimer(), set = useStore((s) => s.setSettings), setPresets = useStore((s) => s.setPresets);
  const [kind, setKind] = useState<TimerKind>(t.timer?.kind ?? params?.kind ?? 'rest'), [sec, setSec] = useState(params?.preset ?? 90), [, force] = useState(0), [add, setAdd] = useState(false), [cm, setCm] = useState(0), [cs, setCs] = useState(0);
  const [iv, setIv] = useState({ warm: 60, work: 30, rest: 30, reps: 8, cycles: 1, cycleRest: 60, cool: 60 }), [bx, setBx] = useState({ rounds: 3, work: 120, rest: 60 });
  const focus = useRef(false), T0 = t.timer, now = Date.now();
  const cx = W / 2, cy = ANCHOR.timer * H, r = Math.min(W * 0.41, H * 0.215);
  const over = !!T0 && (t.done || finished(T0, now)), ph = T0 && T0.phases.length > 1 && !over ? phaseAt(T0, now) : null;

  const paint = useCallback(() => {
    if (!focus.current) return;
    const x = useTimer.getState(), a = x.timer, n = Date.now();
    let txt: string, prog = 1, urgent = 0;
    if (!a) txt = kind === 'stopwatch' ? '00:00' : clock(kind === 'rest' ? sec : kind === 'interval' ? intervalPhases(iv).reduce((s, p) => s + p.sec, 0) : boxingPhases(bx.rounds, bx.work, bx.rest).reduce((s, p) => s + p.sec, 0));
    else if (a.kind === 'stopwatch') { const e = elapsed(a, n) / 1000; txt = clock(Math.floor(e)); prog = 1 - (e % 60) / 60; }
    else if (a.phases.length > 1) { const p = phaseAt(a, n); txt = clock(p.left); prog = p.progress; urgent = p.left <= 5 && p.left > 0 ? 1 - p.left / 6 : 0; }
    else { const left = remaining(a, n); txt = clock(left / 1000); prog = left / a.total; urgent = left <= 6000 && left > 0 ? 1 - left / 7000 : 0; }
    engine.setDial({ x: cx, y: cy, r, progress: prog, alpha: 1, urgent });
    engine.setText('time', { str: txt, x: cx, y: cy - 10, size: txt.length > 5 ? 44 : 60, dot: 1.9 });
  }, [kind, sec, iv, bx, cx, cy, r]);
  useFocusEffect(useCallback(() => { focus.current = true; engine.setScene('timer'); engine.setScroll(0); engine.setFade(1); paint(); const i = setInterval(() => { paint(); if (useTimer.getState().timer) force((x) => (x + 1) % 1e6); }, 100); return () => { focus.current = false; clearInterval(i); engine.setDial(null); engine.setText('time', null); }; }, [paint]));
  useEffect(() => { if (T0) setKind(T0.kind); }, [T0?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // la bille se fait glisser autour du cadran : minuteur de repos uniquement
  const drag = useRef({ on: false, x: 0, y: 0, last: 0 }), live = useRef({ sec, kind }); live.current = { sec, kind };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: (e) => { const x = e.nativeEvent.locationX - W * 0.5, y = e.nativeEvent.locationY - (r + 34); return live.current.kind === 'rest' && Math.abs(Math.hypot(x, y) - r) < 36; },
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { drag.current = { on: true, x: e.nativeEvent.locationX - W * 0.5, y: e.nativeEvent.locationY - (r + 34), last: -1 }; haptic.value(); },
    onPanResponderMove: (_, g) => {
      const a = (Math.atan2(drag.current.y + g.dy, drag.current.x + g.dx) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2), f = 1 - a / (Math.PI * 2), x = useTimer.getState();
      const full = x.timer ? x.timer.total / 1000 : 300, v = Math.max(5, Math.round((f * full) / 5) * 5);
      if (v === drag.current.last) return; drag.current.last = v; haptic.tick();
      if (x.timer) x.setLeft(v * 1000); else setSec(v);
    },
    onPanResponderRelease: () => { drag.current.on = false; },
  })).current;

  const go = () => { haptic.confirm(); if (kind === 'rest') t.start('rest', [{ label: 'Repos', sec, tone: 'rest' }], 'Repos'); else if (kind === 'stopwatch') t.start('stopwatch', [], 'Chronomètre'); else if (kind === 'interval') t.start('interval', intervalPhases(iv), 'Fractionné'); else t.start('boxing', boxingPhases(bx.rounds, bx.work, bx.rest), 'Boxe'); };
  const playing = !!T0 && T0.pausedAt === null && !over, sound = data.settings.timerSound !== false, vib = data.settings.timerVibrate !== false;
  const sub = !T0 ? (kind === 'stopwatch' ? 'prêt' : kind === 'rest' ? 'durée du repos' : 'durée totale') : over ? 'Terminé' : T0.kind === 'stopwatch' ? (playing ? `,${String(Math.floor((elapsed(T0, now) % 1000) / 10)).padStart(2, '0')}` : 'en pause') : ph ? ph.phase.label : `sur ${clock(T0.total / 1000)}`;
  const count = (n: number) => String(n);

  return (
    <ToneProvider name="timer">
      {playing && <Awake />}
      <View style={{ flex: 1, paddingTop: insets.top + 8 }}>
        <Row style={{ paddingHorizontal: S.lg, justifyContent: 'space-between' }}>
          <IconBtn name="back" label="Retour" size={21} onPress={() => nav.goBack()} style={s.round} />
          <T v="title" accessibilityRole="header">{TITLE[kind]}</T>
          <IconBtn name={sound ? 'bell' : 'belloff'} label={sound ? 'Couper le son' : 'Activer le son'} size={21} onPress={() => set({ timerSound: !sound })} style={s.round} />
        </Row>
        <View {...pan.panHandlers} style={{ position: 'absolute', left: 0, width: W, top: cy - r - 34, height: r * 2 + 68 }} accessible accessibilityLabel={T0 && T0.kind !== 'stopwatch' ? `Temps restant ${clock(remaining(T0, now) / 1000)}` : 'Cadran'} />
        <Text pointerEvents="none" style={[s.sub, { top: cy + 40 }]}>{sub}</Text>
        {ph && <Text pointerEvents="none" style={[s.next, { top: cy + 68 }]}>{T0!.phases[ph.index + 1] ? `puis ${T0!.phases[ph.index + 1].label.toLowerCase()}` : 'dernière partie'}</Text>}
        {engine.failed && <Text pointerEvents="none" style={[s.sub, { top: cy - 50, fontSize: 56 }]}>{T0 ? clock((T0.kind === 'stopwatch' ? elapsed(T0, now) : remaining(T0, now)) / 1000) : clock(sec)}</Text>}

        <ScrollView showsVerticalScrollIndicator={false} style={{ position: 'absolute', left: 0, right: 0, top: cy + r + 34, bottom: 0 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: S.lg, paddingBottom: insets.bottom + 22 }}>
          {T0 ? <>
            {T0.laps.length > 0 && <Glass strong style={{ marginBottom: 12, paddingVertical: 6 }}>{[...T0.laps].map((l, i) => ({ l, i, d: l - (T0.laps[i - 1] ?? 0) })).reverse().slice(0, 20).map((x) => <Row key={x.i} style={{ justifyContent: 'space-between', minHeight: 36 }}><T v="small">Tour {x.i + 1}</T><Text style={s.mono}>{fmtMs(x.d)}</Text><Text style={[s.mono, { color: C.text3 }]}>{fmtMs(x.l)}</Text></Row>)}</Glass>}
            <View style={s.panel}>
              <LinearGradient colors={['rgba(150,110,255,0.20)', 'rgba(20,12,36,0.55)', 'rgba(176,123,245,0.34)']} style={StyleSheet.absoluteFill} />
              <Row style={{ justifyContent: 'space-between' }}>
                {T0.kind === 'stopwatch' ? <Pill label="Tour" onPress={() => { haptic.value(); t.lap(); }} off={!playing} /> : <Pill label="− 15 s" onPress={() => { haptic.value(); t.add(-15); }} off={over || T0.phases.length > 1} />}
                <Press scaleTo={0.92} accessibilityLabel={over ? 'Recommencer' : playing ? 'Pause' : 'Reprendre'} onPress={() => { haptic.confirm(); t.toggle(); }} style={s.play}><LinearGradient colors={['#FFFFFF', '#E9D9FF', '#B892F4']} style={StyleSheet.absoluteFill} /><View><Icon name={over ? 'play' : playing ? 'pause' : 'play'} size={34} color="#1A0F2B" stroke={2.6} /></View></Press>
                {T0.kind === 'stopwatch' ? <Pill label="À zéro" onPress={() => { haptic.value(); t.start('stopwatch', [], 'Chronomètre'); }} /> : <Pill label="+ 15 s" onPress={() => { haptic.value(); t.add(15); }} off={over || T0.phases.length > 1} />}
              </Row>
              <Press onPress={() => { haptic.double(); const min = Math.round(elapsed(T0, Date.now()) / 60000), k = T0.kind; t.stop(); if (k !== 'rest' && min >= 5) nav.navigate('Tabs', { screen: 'Sport', params: { sport: k === 'boxing' ? 'Boxe' : undefined } }); }} accessibilityLabel="Terminer" style={{ alignSelf: 'center', paddingHorizontal: 34, paddingVertical: 14, marginTop: 8, borderRadius: 30 }}><Text style={s.end}>Terminer</Text></Press>
            </View>
          </> : <>
            <Segmented value={kind} onChange={setKind} options={KINDS} />
            {kind === 'rest' && <View style={s.wrap}>{data.timerPresets.map((p) => <Chip key={p} label={clock(p)} active={p === sec} onPress={() => setSec(p)} onLongPress={() => setPresets(data.timerPresets.filter((x) => x !== p))} />)}<Chip label="Autre" icon="plus" onPress={() => setAdd(true)} /></View>}
            {kind === 'interval' && <Glass strong style={{ marginTop: 14, paddingVertical: 4 }}><Num label="Échauffement" v={iv.warm} step={30} on={(warm) => setIv({ ...iv, warm })} /><Num label="Effort" v={iv.work} min={5} on={(work) => setIv({ ...iv, work })} /><Num label="Récupération" v={iv.rest} on={(rest) => setIv({ ...iv, rest })} /><Num label="Répétitions" v={iv.reps} step={1} min={1} max={50} f={count} on={(reps) => setIv({ ...iv, reps })} /><Num label="Cycles" v={iv.cycles} step={1} min={1} max={10} f={count} on={(cycles) => setIv({ ...iv, cycles })} />{iv.cycles > 1 && <Num label="Repos entre cycles" v={iv.cycleRest} step={15} on={(cycleRest) => setIv({ ...iv, cycleRest })} />}<Num label="Retour au calme" v={iv.cool} step={30} on={(cool) => setIv({ ...iv, cool })} /></Glass>}
            {kind === 'boxing' && <Glass strong style={{ marginTop: 14, paddingVertical: 4 }}><Num label="Rounds" v={bx.rounds} step={1} min={1} max={15} f={count} on={(rounds) => setBx({ ...bx, rounds })} /><Num label="Durée d’un round" v={bx.work} step={15} min={15} on={(work) => setBx({ ...bx, work })} /><Num label="Récupération" v={bx.rest} step={15} on={(rest) => setBx({ ...bx, rest })} /></Glass>}
            {kind === 'stopwatch' && <T v="small" style={{ textAlign: 'center', marginTop: 16 }}>Il continue même si tu quittes l’écran.</T>}
            <Row style={{ justifyContent: 'center', gap: 8, marginTop: 14 }}><Chip label="Son" icon={sound ? 'bell' : 'belloff'} active={sound} onPress={() => set({ timerSound: !sound })} /><Chip label="Vibrations" icon="pulse" active={vib} onPress={() => set({ timerVibrate: !vib })} /></Row>
            <Btn label="Démarrer" icon="play" style={{ marginTop: 14 }} onPress={go} />
          </>}
        </ScrollView>
      </View>
      <Sheet visible={add} onClose={() => setAdd(false)} title="Autre durée">
        <Row style={{ gap: 12 }}><View style={{ flex: 1 }}><NumField value={undefined} onChange={(n) => setCm(n ?? 0)} placeholder="0" suffix="min" /></View><View style={{ flex: 1 }}><NumField value={undefined} onChange={(n) => setCs(n ?? 0)} placeholder="0" suffix="s" /></View></Row>
        <Btn label="Utiliser et garder" style={{ marginTop: S.lg }} disabled={cm * 60 + cs < 5 || cm * 60 + cs > 7200} onPress={() => { const v = Math.round(cm * 60 + cs); setSec(v); if (!data.timerPresets.includes(v)) setPresets([...data.timerPresets, v].sort((a, b) => a - b)); setAdd(false); }} />
        <T v="small" style={{ marginTop: 10 }}>Appui long sur un préréglage pour le retirer.</T>
      </Sheet>
    </ToneProvider>
  );
}
const Num = ({ label, v, on, step = 5, min = 0, max = 1800, f = (n: number) => (n ? clock(n) : 'Non') }: { label: string; v: number; on: (n: number) => void; step?: number; min?: number; max?: number; f?: (n: number) => string }) => <Row style={{ justifyContent: 'space-between', minHeight: 52 }}><T v="label">{label}</T><Stepper value={v} onChange={on} step={step} min={min} max={max} format={f} /></Row>;
const fmtMs = (ms: number) => { const c = Math.floor(ms / 10); return `${clock(Math.floor(c / 100))},${String(c % 100).padStart(2, '0')}`; };
function Pill({ label, onPress, off }: { label: string; onPress: () => void; off?: boolean }) { return <Press scaleTo={0.93} disabled={off} accessibilityLabel={label} onPress={onPress} style={[s.pill, off && { opacity: 0.35 }]}><Text style={s.pillT}>{label}</Text></Press>; }

/* Minuteur compact, visible sur les autres écrans tant que le temps tourne. */
export function MiniTimer({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets(), { timer: t, done } = useTimer(); const [, f] = useState(0);
  useEffect(() => { if (!t) return; const i = setInterval(() => f((x) => x + 1), 250); return () => clearInterval(i); }, [t]);
  if (!t) return null;
  const now = Date.now(), multi = t.phases.length > 1, over = done || finished(t, now), txt = over ? 'Terminé' : t.kind === 'stopwatch' ? clock(Math.floor(elapsed(t, now) / 1000)) : clock(multi ? phaseAt(t, now).left : remaining(t, now) / 1000);
  return <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 10, left: 0, right: 0, alignItems: 'center' }}><Press scaleTo={0.94} hitSlop={8} accessibilityLabel={`Minuteur en cours, ${txt}. Ouvrir`} onPress={() => { haptic.value(); onPress(); }} style={s.mini}><Icon name={t.pausedAt !== null ? 'pause' : 'timer'} size={15} color={TONES.timer.a} stroke={2} /><Text style={[s.mono, { color: C.text }]}>{txt}</Text></Press></View>;
}
const s = StyleSheet.create({
  round: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border, backgroundColor: 'rgba(16,13,24,0.8)' },
  sub: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: F.medium, fontSize: 20, color: C.text }, next: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: F.medium, fontSize: 14, color: C.text2 },
  panel: { borderRadius: 52, borderWidth: 1.4, borderColor: 'rgba(190,150,255,0.62)', paddingHorizontal: 18, paddingTop: 22, paddingBottom: 12, overflow: 'hidden', backgroundColor: 'rgba(10,6,18,0.7)' },
  play: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, end: { fontFamily: F.display, fontSize: 21, color: C.text },
  pill: { minWidth: 96, height: 56, borderRadius: 28, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(205,180,255,0.28)', backgroundColor: 'rgba(28,18,46,0.75)', marginTop: 11 }, pillT: { fontFamily: F.semi, fontSize: 18, color: C.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 14 }, mono: { fontFamily: F.mono, fontSize: 15, color: C.text },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 16, borderRadius: 19, borderWidth: 1, borderColor: 'rgba(190,150,255,0.6)', backgroundColor: 'rgba(24,14,40,0.96)' },
});
