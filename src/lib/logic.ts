import { AdventDone, DayLog, FaceState, BoxingState, PersonalRecord, Habit, JournalEntry, Mode, ModeConfig, Redemption, SceneName, Session, Settings, Step, WorkoutEntry, ShopItem } from '../types';
import { ADVENT, POINTS, Reward } from '../data/advent';
import { SHEET_HISTORY } from '../data/history';
import type { SheetRow } from './sheetSync';
import { addDays, addMin, dateKey, nowMin, sleepDuration, toMin, weekdayOf } from './time';

export interface AppData {
  settings: Settings;
  modes: Record<Mode, ModeConfig>;
  sessions: Session[];
  habits: Habit[];
  logs: Record<string, DayLog>;
  workouts: WorkoutEntry[];
  shopping: ShopItem[];
  journal: Record<string, JournalEntry>;
  advent: Record<number, AdventDone>;
  rewards: Reward[];
  redemptions: Redemption[];
  sheetRows: SheetRow[];
  sheetSync: { lastAt?: string; error?: string; count?: number };
  face: FaceState;
  boxing: BoxingState;
  adventOpened: Record<number, boolean>;
  prs: PersonalRecord[];
  disciplines: string[];
}

export const emptyLog = (): DayLog => ({ done: {}, postponed: {}, habits: {} });
export const logFor = (data: AppData, key: string): DayLog => data.logs[key] ?? emptyLog();

export function isWeekendDay(d: Date) {
  const w = weekdayOf(d);
  return w === 5 || w === 6;
}

/** Mode effectif pour une date donnée. */
export function resolveMode(settings: Settings, d: Date): Mode {
  if (settings.autoWeekend && isWeekendDay(d)) return 'weekend';
  if (settings.activeMode === 'weekend') return 'weekend';
  if (settings.activeMode === 'intense') {
    if (!settings.intenseUntil || dateKey(d) <= settings.intenseUntil) return 'intense';
    return 'normal';
  }
  return 'normal';
}

export interface DaySport {
  mode: Mode;
  planned: Session | null; // séance prévue par le programme
  session: Session | null; // séance effective (null = repos)
  restInstead: boolean;
  express: boolean;
  morning: boolean; // la séance effective a lieu le matin
}

export function sportFor(data: AppData, d: Date): DaySport {
  const mode = resolveMode(data.settings, d);
  const id = data.modes[mode].sport[weekdayOf(d)];
  const planned = id && id !== 'rest' ? data.sessions.find((s) => s.id === id) ?? null : null;
  const log = logFor(data, dateKey(d));
  const restInstead = !!log.restInstead;
  let session = restInstead ? null : planned;
  let express = false;
  if (session && session.slot === 'morning' && log.busyMorning && mode !== 'weekend') {
    session = data.sessions.find((s) => s.id === 'express') ?? session;
    express = true;
  }
  return { mode, planned, session, restInstead, express, morning: !!session && session.slot === 'morning' && mode !== 'weekend' };
}

export interface DayStep extends Step {
  originalTime: string;
  postponed: boolean;
  done: boolean;
}

/** Étapes effectives d’une journée (mode, sport, matin chargé, réveil décalé, reports). */
export function stepsFor(data: AppData, d: Date): DayStep[] {
  const sport = sportFor(data, d);
  const cfg = data.modes[sport.mode];
  const wd = weekdayOf(d);
  const log = logFor(data, dateKey(d));
  const st = data.settings;

  let steps = cfg.steps.filter((s) => s.days.includes(wd)).map((s) => ({ ...s }));

  steps = steps.filter((s) => !s.sportOnly || sport.morning);

  if (sport.express) {
    steps = steps.filter((s) => s.kind !== 'warmup');
    steps = steps.map((s) =>
      s.kind === 'sport' ? { ...s, title: 'Express 12 min — facultatif', desc: 'Matin chargé : version courte. Le petit-déjeuner et le sommeil passent avant.' } : s,
    );
  }

  if (sport.mode === 'weekend') {
    steps = steps.map((s) => {
      if (s.kind !== 'sport') return s;
      if (!sport.session) return { ...s, title: 'Repos ou balade', desc: 'Récupération : ça fait partie du programme.', notify: false };
      return { ...s, title: sport.session.title, desc: `${sport.session.durationMin} min · ${sport.session.focus}` };
    });
  }

  // Jours sans séance du matin : on rend du sommeil.
  if (st.lateWakeOnRestDays && !sport.morning && sport.mode !== 'weekend') {
    const breakfast = steps.find((s) => s.kind === 'meal' && s.block === 'morning');
    const limit = breakfast ? toMin(breakfast.time) - 10 : Infinity;
    steps = steps.map((s) => {
      if (s.kind !== 'wake' && s.kind !== 'water') return s;
      const shifted = Math.min(toMin(s.time) + st.lateWakeMinutes, limit - (s.kind === 'wake' ? 5 : 0));
      const t = Math.max(toMin(s.time), shifted);
      return { ...s, time: addMin('00:00', t), desc: s.kind === 'wake' ? 'Pas de séance ce matin : réveil plus tard, sommeil gagné.' : s.desc };
    });
  }

  return steps
    .map((s) => {
      const p = log.postponed[s.id];
      return { ...s, originalTime: s.time, time: p ?? s.time, postponed: !!p, done: !!log.done[s.id] };
    })
    .sort((a, b) => toMin(a.time) - toMin(b.time));
}

export function habitsFor(data: AppData, d: Date): Habit[] {
  const mode = resolveMode(data.settings, d);
  const ids = data.modes[mode].habitIds;
  const wd = weekdayOf(d);
  return data.habits.filter((h) => ids.includes(h.id) && h.days.includes(wd));
}

/** Prochaine action : première étape non validée dont l’heure n’est pas dépassée de plus de 20 min. */
export function nextAction(steps: DayStep[], now: Date): DayStep | null {
  const n = nowMin(now);
  return steps.find((s) => !s.done && toMin(s.time) >= n - 20) ?? null;
}

export function plannedSleep(data: AppData, d: Date) {
  // coucher prévu la veille de d, réveil prévu le jour d
  const prev = addDays(d, -1);
  const bed = stepsFor(data, prev).find((s) => s.kind === 'sleep')?.time ?? '23:00';
  const wake = stepsFor(data, d).find((s) => s.kind === 'wake')?.time ?? '07:00';
  return { bed, wake, inBedMin: sleepDuration(bed, wake) };
}

export type SleepStatus = 'none' | 'good' | 'ok' | 'short' | 'veryShort';

export function sleepStatus(data: AppData, d: Date): { status: SleepStatus; minutes: number } {
  const log = logFor(data, dateKey(d));
  if (!log.sleep) return { status: 'none', minutes: 0 };
  const m = sleepDuration(log.sleep.bed, log.sleep.wake);
  const target = data.settings.sleepTargetH * 60;
  if (m < 360) return { status: 'veryShort', minutes: m };
  if (m < 420) return { status: 'short', minutes: m };
  if (m < target - 30) return { status: 'ok', minutes: m };
  return { status: 'good', minutes: m };
}

export type Moment = 'dawn' | 'day' | 'evening' | 'night';

/** Scène d’ambiance : Madrid de nuit à l’approche de Noël. */
export function sceneOfMoment(m: Moment): 'dawn' | 'plaza' | 'evening' | 'night' {
  return m === 'day' ? 'plaza' : m;
}

export function momentOf(d: Date): Moment {
  const h = d.getHours();
  if (h >= 5 && h < 10) return 'dawn';
  if (h >= 10 && h < 17) return 'day';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

const GREET: Record<Moment, string[]> = {
  dawn: ['Prêt pour une nouvelle journée ?', 'Madrid se réveille avec toi.', 'Une matinée claire, un pas après l’autre.'],
  day: ['Garde le rythme, sans te presser.', 'L’après-midi t’appartient.', 'Concentré, puis libre.'],
  evening: ['Il est temps de ralentir.', 'Gran Vía s’allume. Termine en douceur.', 'Dernière ligne droite, puis repos.'],
  night: ['Demain se prépare maintenant.', 'Lumières basses, esprit calme.', 'Le sommeil, c’est aussi l’entraînement.'],
};
const HELLO: Record<Moment, string> = { dawn: 'Bonjour', day: 'Bon après-midi', evening: 'Bonne soirée', night: 'Bonne nuit' };

export function greeting(name: string, d: Date) {
  const m = momentOf(d);
  const list = GREET[m];
  return { hello: `${HELLO[m]}${name ? ' ' + name : ''}.`, line: list[d.getDate() % list.length] };
}

export const sceneForMoment = (m: Moment): SceneName => m;

export function fillName(msg: string, name: string) {
  return msg.replace(/\{name\}/g, name || '').replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim();
}

/** Ratio d’habitudes faites un jour donné (0–1), null si aucune prévue. */
export function habitRatio(data: AppData, d: Date): number | null {
  const hs = habitsFor(data, d);
  if (!hs.length) return null;
  const log = logFor(data, dateKey(d));
  return hs.filter((h) => log.habits[h.id]).length / hs.length;
}

export function weekSummary(data: AppData, end: Date) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));
  return days.map((d) => {
    const key = dateKey(d);
    const steps = stepsFor(data, d);
    const log = logFor(data, key);
    const hs = habitsFor(data, d);
    const sl = log.sleep ? sleepDuration(log.sleep.bed, log.sleep.wake) : null;
    return {
      date: d,
      key,
      steps: steps.length,
      stepsDone: steps.filter((s) => s.done).length,
      habits: hs.length,
      habitsDone: hs.filter((h) => log.habits[h.id]).length,
      sleepMin: sl,
      workouts: data.workouts.filter((w) => w.date === key),
    };
  });
}

/* ───────────── Note de la journée ─────────────
   Modèle ajusté sur les 123 journées notées du Google Sheet (avril → novembre 2026) :
   note ≈ 76,2 + 0,073·devoirs + 0,050·business − 0,130·scroll + 0,074·vidéos (minutes).
   Écart moyen avec tes notes réelles : ±6 points. Chaque temps productif est plafonné à 5 h. */
export const SCORE_MODEL = { base: 76.2, homework: 0.0726, business: 0.0495, scroll: -0.1295, videos: 0.0745, mae: 6 };

export function computeScore(j: Pick<JournalEntry, 'homework' | 'business' | 'scroll' | 'videos'>): number {
  const cap = (n: number) => Math.min(Math.max(n, 0), 300);
  const v = SCORE_MODEL.base + SCORE_MODEL.homework * cap(j.homework) + SCORE_MODEL.business * cap(j.business) + SCORE_MODEL.scroll * Math.min(Math.max(j.scroll, 0), 360) + SCORE_MODEL.videos * cap(j.videos);
  return Math.round(Math.min(100, Math.max(20, v)));
}

export const scoreOf = (j: JournalEntry) => j.manualScore ?? computeScore(j);

export interface DayRecord {
  date: string;
  homework: number;
  business: number;
  scroll: number;
  videos: number;
  score: number;
  source: 'sheet' | 'app';
}

/** Historique complet. Le Google Sheet fait foi (dernière synchro, sinon l’import embarqué) ;
    un bilan fait dans l’appli ne compte que pour un jour absent du Sheet. */
export function allRecords(data: AppData): DayRecord[] {
  const map = new Map<string, DayRecord>();
  for (const [date, homework, business, scroll, videos, score] of SHEET_HISTORY) map.set(date, { date, homework, business, scroll, videos, score, source: 'sheet' });
  for (const r of data.sheetRows ?? []) map.set(r.date, { ...r, source: 'sheet' });
  for (const [date, j] of Object.entries(data.journal)) if (!map.has(date)) map.set(date, { date, homework: j.homework, business: j.business, scroll: j.scroll, videos: j.videos, score: scoreOf(j), source: 'app' });
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const recordOf = (data: AppData, date: string) => allRecords(data).find((r) => r.date === date) ?? null;

/* ───────────── Calendrier de l’Avent ───────────── */
export type AdventState = 'locked' | 'today' | 'open' | 'done';

/** Jour de l’Avent (1–24) pour une date, ou null. */
export function adventDay(d: Date): number | null {
  if (d.getMonth() !== 11 || d.getDate() > 24) return null;
  return d.getDate();
}

export function adventState(data: AppData, day: number, now: Date): AdventState {
  if (data.advent[day]) return 'done';
  const t = adventDay(now);
  const afterAdvent = now.getMonth() === 11 && now.getDate() > 24;
  if (t === null && !afterAdvent) return 'locked';
  if (t !== null && day > t) return 'locked';
  if (t === day) return 'today';
  return 'open';
}

/** Points gagnés : plein tarif le jour J, moitié en rattrapage.
 *  Les 7 premiers jours comptent plein tarif même rattrapés : le calendrier n'était pas encore visible à l'avance. */
export function adventPoints(day: number, late: boolean) {
  const c = ADVENT.find((x) => x.day === day)!;
  const p = POINTS[c.diff];
  return late && day > 7 ? Math.round(p / 2) : p;
}

export function pointsBalance(data: AppData) {
  const earned = Object.values(data.advent).reduce((a, d) => a + d.points, 0);
  const spent = data.redemptions.reduce((a, r) => a + r.cost, 0);
  return { earned, spent, balance: earned - spent };
}
