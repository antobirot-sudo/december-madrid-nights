import { EchoState, Experiment, Reminder, SkinState, WaterContainer, WaterEntry, AdventDone, DayLog, DayOverride, FaceState, BoxingState, Goal, Habit, JournalEntry, Meal, Measure, Mode, ModeConfig, MonthReport, PersonalRecord, PlanExercise, ProgramDay, RecordDef, RecordEntry, Recovery, Redemption, Session, Settings, ShopItem, SleepEntry, WorkoutEntry } from '../types';
import { ADVENT, POINTS, Reward } from '../data/advent';

/* Toutes les données de l’appli. Les anciennes données (routines, habitudes, journal…) restent stockées
   même si leur écran a disparu : rien n’est jamais effacé par la mise à jour. */
export interface AppData {
  settings: Settings;
  // ── NIVAL
  program: ProgramDay[];
  groupEx: Record<string, PlanExercise[]>;
  overrides: Record<string, DayOverride>;
  recordDefs: RecordDef[];
  recordEntries: RecordEntry[];
  sleep: Record<string, SleepEntry>;
  goals: Goal[];
  measures: Measure[];
  /** Eau bue par jour (ml) */
  hydration: Record<string, number>;
  meals: Meal[];
  recovery: Record<string, Recovery>;
  reports: Record<string, MonthReport>;
  // ── SIGNAL
  /** Détail des ajouts d’eau ; `hydration` reste le total qui fait foi */
  waterLog: Record<string, WaterEntry[]>;
  containers: WaterContainer[];
  skin: SkinState;
  reminders: Reminder[];
  experiments: Experiment[];
  timerPresets: number[];
  echo: EchoState;
  // ── conservées
  workouts: WorkoutEntry[];
  advent: Record<number, AdventDone>;
  adventOpened: Record<number, boolean>;
  rewards: Reward[];
  redemptions: Redemption[];
  face: FaceState;
  disciplines: string[];
  // ── archivées (ancienne appli December)
  modes: Record<Mode, ModeConfig>;
  sessions: Session[];
  habits: Habit[];
  logs: Record<string, DayLog>;
  shopping: ShopItem[];
  journal: Record<string, JournalEntry>;
  sheetRows: unknown[];
  sheetSync: { lastAt?: string; error?: string; count?: number };
  boxing: BoxingState;
  prs: PersonalRecord[];
}

export const emptyLog = (): DayLog => ({ done: {}, postponed: {}, habits: {} });

export type AdventState = 'locked' | 'today' | 'open' | 'done';

/** Jour de l’Avent (1–24) pour une date, ou null. */
export function adventDay(d: Date): number | null {
  if (d.getMonth() !== 11 || d.getDate() > 24) return null;
  return d.getDate();
}

export function adventState(data: Pick<AppData, 'advent'>, day: number, now: Date): AdventState {
  if (data.advent[day]) return 'done';
  const t = adventDay(now);
  const afterAdvent = now.getMonth() === 11 && now.getDate() > 24;
  if (t === null && !afterAdvent) return 'locked';
  if (t !== null && day > t) return 'locked';
  if (t === day) return 'today';
  return 'open';
}

/** Points : plein tarif le jour J, moitié en rattrapage (sauf jours 1 à 7). */
export function adventPoints(day: number, late: boolean) {
  const c = ADVENT.find((x) => x.day === day)!;
  const p = POINTS[c.diff];
  return late && day > 7 ? Math.round(p / 2) : p;
}

export function pointsBalance(data: Pick<AppData, 'advent' | 'redemptions'>) {
  const earned = Object.values(data.advent).reduce((a, d) => a + d.points, 0);
  const spent = data.redemptions.reduce((a, r) => a + r.cost, 0);
  return { earned, spent, balance: earned - spent };
}
