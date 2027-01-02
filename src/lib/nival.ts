/* Logique pure de NIVAL : sport, sommeil, repères, eau. Aucune donnée inventée. */
import { AppData } from './logic';
import { SleepEntry, WorkoutEntry } from '../types';
import { addDays, dateKey, sleepDuration, weekdayOf } from './time';

/** Séances réellement faites un jour (le repos noté n’est pas une séance). */
export const workoutsOn = (data: Pick<AppData, 'workouts'>, key: string) => data.workouts.filter((w) => w.date === key && w.status !== 'rest');

/** Les sept jours de la semaine de `d`. `start` : 0 = lundi, 6 = dimanche. */
export function weekDates(d: Date, start = 0): Date[] {
  const monday = addDays(d, -((weekdayOf(d) - start + 7) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export const minutesOf = (ws: WorkoutEntry[]) => Math.round(ws.reduce((a, w) => a + (w.durationSec || 0), 0) / 60);

/* ───────── Sommeil ───────── */
/** Sommeil de la nuit qui se termine le matin de `key`. */
export function sleepOf(data: Pick<AppData, 'sleep' | 'logs'>, key: string): SleepEntry | null {
  const s = data.sleep[key];
  if (s) return s;
  const l = data.logs[key]?.sleep;
  if (l?.bed && l?.wake) return { minutes: sleepDuration(l.bed, l.wake) };
  return null;
}

export function sleepAverage(data: Pick<AppData, 'sleep' | 'logs'>, end: Date, days: number): { minutes: number; quality: number | null; count: number } | null {
  let total = 0, q = 0, qn = 0, n = 0;
  for (let i = 0; i < days; i++) {
    const s = sleepOf(data, dateKey(addDays(end, -i)));
    if (!s) continue;
    total += s.minutes; n++;
    if (s.quality) { q += s.quality; qn++; }
  }
  return n ? { minutes: Math.round(total / n), quality: qn ? Math.round((q / qn) * 10) / 10 : null, count: n } : null;
}

/* ───────── Sport d’une activité ───────── */
const LIB_SPORT: Record<string, string> = { 'l-swim': 'Natation', swim: 'Natation', 'l-run': 'Course à pied', 'l-bike': 'Vélo', 'l-climb': 'Escalade', climb: 'Escalade', 'l-box': 'Boxe' };
export const sportOf = (w: WorkoutEntry) => w.sport ?? (w.sessionId?.startsWith('disc-') ? w.sessionId.slice(5) : LIB_SPORT[w.sessionId] ?? guessSport(w.title));

function guessSport(title: string) {
  const t = title.toLowerCase();
  if (/natation|piscine/.test(t)) return 'Natation';
  if (/course|run/.test(t)) return 'Course à pied';
  if (/vélo|velo/.test(t)) return 'Vélo';
  if (/escalade|bloc/.test(t)) return 'Escalade';
  if (/boxe|sac/.test(t)) return 'Boxe';
  return 'Musculation';
}

/* ───────── Repères ───────── */
export const entriesOf = (data: Pick<AppData, 'recordEntries'>, recId: string) => data.recordEntries.filter((e) => e.recId === recId).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

/* ───────── Hydratation ───────── */
/** Objectif personnel, ou null : NIVAL n’en invente aucun. */
export const waterGoal = (data: Pick<AppData, 'settings'>): number | null => data.settings.waterGoalMl || null;
export const waterOf = (data: AppData, key: string) => data.hydration?.[key] ?? 0;
export const fmtLiters = (ml: number) => `${(ml / 1000).toFixed(1).replace('.', ',')} L`;

