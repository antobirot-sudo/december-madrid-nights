/* Minuteur actif : partagé entre tous les écrans, restauré après fermeture, annoncé par une notification à l’heure exacte. */
import { create } from 'zustand';
import { AppState, Platform, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { createAudioPlayer, setAudioModeAsync, AudioPlayer } from 'expo-audio';
import { Phase, TimerKind, TimerState, adjust, boundaries, elapsed, finished, pause, phaseAt, resume, setRemaining } from './lib/timerLogic';
import { uid } from './lib/time';
import { haptic } from './lib/haptics';
import { useStore } from './store';

const KEY = 'nival-timer';
interface T {
  timer: TimerState | null; done: boolean;
  start: (kind: TimerKind, phases: Phase[], title: string) => void;
  toggle: () => void; add: (sec: number) => void; setLeft: (ms: number) => void; lap: () => void; stop: () => void; restore: () => Promise<void>; check: () => void;
}
const NATIVE = Platform.OS === 'android' || Platform.OS === 'ios';
let seq = 0;
async function announce(t: TimerState | null) {
  if (!NATIVE) return;
  const mine = ++seq;
  try {
    for (const n of await Notifications.getAllScheduledNotificationsAsync()) if (n.identifier.startsWith('timer_')) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    if (!t || t.pausedAt !== null || t.kind === 'stopwatch' || mine !== seq) return;
    const st = useStore.getState().settings, silent = st.timerSound === false;
    await Notifications.setNotificationChannelAsync(silent ? 'timer-silent' : 'timer', { name: silent ? 'Minuteurs (sans son)' : 'Minuteurs', importance: Notifications.AndroidImportance.HIGH, sound: silent ? null : 'default', vibrationPattern: st.timerVibrate === false ? null : [0, 260, 140, 260, 140, 420], enableVibrate: st.timerVibrate !== false } as any);
    const now = Date.now(), list = boundaries(t).filter((b) => b.at > now + 300).slice(0, 60);
    for (let i = 0; i < list.length; i++) {
      if (mine !== seq) return;
      const b = list[i];
      await Notifications.scheduleNotificationAsync({ identifier: `timer_${t.id}_${i}`, content: { title: b.next ? b.next.label : `${t.title} terminé`, body: b.next ? `${t.title} · ${Math.round(b.next.sec)} s` : 'C’est reparti quand tu veux.', sound: !silent, data: { timer: true } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(b.at), channelId: silent ? 'timer-silent' : 'timer' } });
    }
  } catch (e) { console.warn('NIVAL · minuteur', String(e)); }
}

let bell: AudioPlayer | null = null, tick: AudioPlayer | null = null;
function ring(which: 'end' | 'phase') {
  const st = useStore.getState().settings;
  if (st.timerSound !== false) {
    try {
      if (!bell) { setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' } as any).catch(() => {}); bell = createAudioPlayer(require('../assets/sounds/end.wav')); tick = createAudioPlayer(require('../assets/sounds/phase.wav')); }
      const p = which === 'end' ? bell : tick!; p.seekTo(0).catch(() => {}); p.play();
    } catch {}
  }
  if (st.timerVibrate !== false) { if (which === 'end') { if (Platform.OS === 'android') Vibration.vibrate([0, 260, 140, 260, 140, 420]); else haptic.timerEnd(); } else haptic.confirm(); }
}

let phase = -1, loop: ReturnType<typeof setInterval> | null = null;
export const useTimer = create<T>()((set, get) => {
  const put = (timer: TimerState | null, silent = false) => {
    set({ timer, done: false });
    if (timer) AsyncStorage.setItem(KEY, JSON.stringify(timer)).catch(() => {}); else AsyncStorage.removeItem(KEY).catch(() => {});
    if (!silent) announce(timer);
    phase = timer && timer.kind !== 'stopwatch' ? phaseAt(timer, Date.now()).index : -1;
    if (timer && !loop) loop = setInterval(() => get().check(), 200);
    if (!timer && loop) { clearInterval(loop); loop = null; }
  };
  return {
    timer: null, done: false,
    start: (kind, phases, title) => put({ kind, phases, title, id: uid(), startedAt: Date.now(), pausedAt: null, total: kind === 'stopwatch' ? 0 : phases.reduce((a, p) => a + p.sec * 1000, 0), laps: [] }),
    toggle: () => { const t = get().timer; if (!t) return; if (finished(t, Date.now())) return put({ ...t, startedAt: Date.now(), pausedAt: null }); put(t.pausedAt === null ? pause(t, Date.now()) : resume(t, Date.now())); },
    add: (sec) => { const t = get().timer; if (t && t.phases.length === 1) put(adjust(t, sec, Date.now())); },
    setLeft: (ms) => { const t = get().timer; if (t && t.phases.length === 1) put(setRemaining(t, ms, Date.now())); },
    lap: () => { const t = get().timer; if (t) put({ ...t, laps: [...t.laps, elapsed(t, Date.now())] }, true); },
    stop: () => put(null),
    restore: async () => { try { const raw = await AsyncStorage.getItem(KEY); if (!raw) return; const t = JSON.parse(raw) as TimerState; if (t.kind !== 'stopwatch' && t.pausedAt === null && Date.now() - (t.startedAt + t.total) > 60000) return put(null); put(t); if (finished(t, Date.now())) set({ done: true }); } catch {} },
    check: () => {
      const { timer: t, done } = get(); if (!t || done || t.kind === 'stopwatch' || t.pausedAt !== null) return;
      const now = Date.now(), fg = AppState.currentState === 'active' || !NATIVE;
      if (finished(t, now)) { set({ done: true }); if (fg) ring('end'); return; }
      const i = phaseAt(t, now).index; if (i !== phase) { phase = i; if (fg) ring('phase'); }
    },
  };
});
