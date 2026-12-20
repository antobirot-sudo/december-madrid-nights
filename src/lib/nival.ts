/* Logique pure de NIVAL : programme du jour, sommeil, statistiques réelles, records. Aucune donnée inventée. */
import { AppData } from './logic';
import { DayOverride, PlanExercise, RecordDef, RecordEntry, SleepEntry, WorkoutEntry } from '../types';
import { addDays, dateKey, parseKey, sleepDuration, weekdayOf } from './time';

export interface DayPlan {
  date: string;
  groups: string[];
  extra?: string;
  status: 'planned' | 'light' | 'replace' | 'cancel' | 'rest';
  override?: DayOverride;
}

export function planFor(data: Pick<AppData, 'program' | 'overrides'>, d: Date): DayPlan {
  const key = dateKey(d);
  const base = data.program[weekdayOf(d)] ?? { groups: [] };
  const o = data.overrides[key];
  if (o?.status === 'cancel') return { date: key, groups: [], extra: base.extra, status: 'cancel', override: o };
  if (o?.status === 'replace') return { date: key, groups: o.groups?.length ? o.groups : base.groups, extra: base.extra, status: 'replace', override: o };
  if (o?.status === 'light') return { date: key, groups: base.groups, extra: base.extra, status: 'light', override: o };
  return { date: key, groups: base.groups, extra: base.extra, status: base.groups.length ? 'planned' : 'rest' };
}

/** Exercices personnels d’une séance : ceux de chaque groupe, dans l’ordre des groupes. */
export function exercisesFor(data: Pick<AppData, 'groupEx'>, groups: string[]): { group: string; list: PlanExercise[] }[] {
  return groups.map((g) => ({ group: g, list: data.groupEx[g] ?? [] }));
}

export const planTitle = (p: DayPlan) => (p.status === 'cancel' ? 'Repos' : p.groups.length ? p.groups.slice(0, 3).join(' · ') + (p.groups.length > 3 ? ` +${p.groups.length - 3}` : '') : 'Repos');

/** Séances réellement faites un jour (le repos noté n’est pas une séance). */
export const workoutsOn = (data: Pick<AppData, 'workouts'>, key: string) => data.workouts.filter((w) => w.date === key && w.status !== 'rest');

export function weekDates(d: Date): Date[] {
  const monday = addDays(d, -weekdayOf(d));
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

/* ───────── Statistiques d’entraînement ───────── */
/** Minutes de sport des `weeks` dernières semaines (de la plus ancienne à l’actuelle). */
export function weeklyMinutes(data: Pick<AppData, 'workouts'>, now: Date, weeks: number): { label: string; minutes: number; count: number }[] {
  const monday = addDays(now, -weekdayOf(now));
  const out: { label: string; minutes: number; count: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(monday, -7 * i);
    const keys = new Set(Array.from({ length: 7 }, (_, j) => dateKey(addDays(start, j))));
    const ws = data.workouts.filter((w) => keys.has(w.date) && w.status !== 'rest');
    out.push({ label: `${start.getDate()}/${start.getMonth() + 1}`, minutes: minutesOf(ws), count: ws.length });
  }
  return out;
}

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

/** Répartition des activités (en nombre de séances) sur une période. */
export function activityShare(data: Pick<AppData, 'workouts'>, fromKey: string, toKey: string): { label: string; count: number; minutes: number }[] {
  const m = new Map<string, { count: number; minutes: number }>();
  for (const w of data.workouts) {
    if (w.status === 'rest' || w.date < fromKey || w.date > toKey) continue;
    const k = sportOf(w);
    const cur = m.get(k) ?? { count: 0, minutes: 0 };
    m.set(k, { count: cur.count + 1, minutes: cur.minutes + Math.round((w.durationSec || 0) / 60) });
  }
  return [...m.entries()].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.count - a.count);
}

/* ───────── Records ───────── */
export const entriesOf = (data: Pick<AppData, 'recordEntries'>, recId: string) => data.recordEntries.filter((e) => e.recId === recId).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

export function bestOf(def: RecordDef, entries: RecordEntry[]): RecordEntry | null {
  if (!entries.length) return null;
  return entries.reduce((b, e) => (def.better === 'up' ? (e.value > b.value ? e : b) : e.value < b.value ? e : b));
}

/** Vrai si `value` bat le record actuel (ou s’il n’y en a pas encore). */
export function beats(def: RecordDef, entries: RecordEntry[], value: number) {
  const b = bestOf(def, entries);
  if (!b) return true;
  return def.better === 'up' ? value > b.value : value < b.value;
}

export const fmtVal = (v: number, unit: string) => `${String(Math.round(v * 100) / 100).replace('.', ',')} ${unit}`.trim();

/** Records battus depuis une date (pour l’accueil et les bilans). */
export function recordsSince(data: Pick<AppData, 'recordDefs' | 'recordEntries'>, fromKey: string, toKey = '9999') {
  const out: { def: RecordDef; entry: RecordEntry }[] = [];
  for (const def of data.recordDefs) {
    const es = entriesOf(data, def.id);
    let best: RecordEntry | null = null;
    for (const e of es) {
      const isBest = !best || (def.better === 'up' ? e.value > best.value : e.value < best.value);
      if (isBest) {
        if (e.date >= fromKey && e.date <= toKey) out.push({ def, entry: e });
        best = e;
      }
    }
  }
  return out.sort((a, b) => b.entry.date.localeCompare(a.entry.date));
}

/* ───────── Bilan mensuel (chiffres réels uniquement) ───────── */
export interface MonthSummary {
  month: string;
  label: string;
  sessions: number;
  minutes: number;
  activeDays: number;
  daysInMonth: number;
  avgRpe: number | null;
  share: { label: string; count: number; minutes: number }[];
  muscles: { label: string; count: number }[];
  sleep: { minutes: number; quality: number | null; count: number } | null;
  records: { name: string; value: string; date: string }[];
  feelings: { label: string; count: number }[];
  recovery: { energy: number | null; fatigue: number | null; soreness: number | null; pains: string[] };
  planned: number;
  done: number;
  /** Part moyenne de l’objectif d’eau sur les jours renseignés (%), null si aucun */
  water: number | null;
}

const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function monthSummary(data: AppData, month: string, now = new Date()): MonthSummary {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const lastDay = now.getFullYear() === y && now.getMonth() === m - 1 ? now.getDate() : daysInMonth;
  const from = `${month}-01`;
  const to = `${month}-${String(daysInMonth).padStart(2, '0')}`;
  const ws = data.workouts.filter((w) => w.date >= from && w.date <= to && w.status !== 'rest');
  const rpes = ws.map((w) => w.rpe).filter((x): x is number => typeof x === 'number');
  const musc = new Map<string, number>();
  for (const w of ws) for (const g of w.muscles ?? []) musc.set(g, (musc.get(g) ?? 0) + 1);
  const feel = new Map<string, number>();
  for (const w of ws) if (w.feeling) feel.set(w.feeling, (feel.get(w.feeling) ?? 0) + 1);
  let planned = 0, done = 0;
  for (let i = 0; i < lastDay; i++) {
    const d = addDays(first, i);
    const p = planFor(data, d);
    if (p.status === 'planned' || p.status === 'light' || p.status === 'replace') {
      planned++;
      if (workoutsOn(data, dateKey(d)).length) done++;
    }
  }
  const recs = Object.entries(data.recovery).filter(([k]) => k >= from && k <= to).map(([, v]) => v);
  const avg = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === 'number'); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };
  return {
    month,
    label: `${MONTHS_FR[m - 1]} ${y}`,
    sessions: ws.length,
    minutes: minutesOf(ws),
    activeDays: new Set(ws.map((w) => w.date)).size,
    daysInMonth,
    avgRpe: rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null,
    share: activityShare(data, from, to),
    muscles: [...musc.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    sleep: sleepAverage(data, new Date(y, m - 1, lastDay), lastDay),
    records: recordsSince(data, from, to).map((r) => ({ name: r.def.name, value: fmtVal(r.entry.value, r.def.unit), date: r.entry.date })),
    feelings: [...feel.entries()].map(([label, count]) => ({ label, count })),
    recovery: { energy: avg(recs.map((r) => r.energy)), fatigue: avg(recs.map((r) => r.fatigue)), soreness: avg(recs.map((r) => r.soreness)), pains: recs.map((r) => r.pain).filter((x): x is string => !!x && !!x.trim()) },
    planned,
    done,
    water: waterMonth(data, month),
  };
}

export const monthKey = (d: Date) => dateKey(d).slice(0, 7);

/** Jours restants avant une date (0 le jour J, négatif après). */
export function daysUntil(key: string, now = new Date()) {
  const t = parseKey(key).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((t - today) / 86400000);
}

/* ───────── Hydratation ───────── */
export const WATER_DEFAULT_ML = 2500;
export const waterGoal = (data: AppData) => data.settings.waterGoalMl || WATER_DEFAULT_ML;
export const waterOf = (data: AppData, key: string) => data.hydration?.[key] ?? 0;
export const fmtLiters = (ml: number) => `${(ml / 1000).toFixed(1).replace('.', ',')} L`;

/** Part de l’objectif atteinte en moyenne sur les jours renseignés d’un mois (null si aucun jour). */
export function waterMonth(data: AppData, month: string): number | null {
  const goal = waterGoal(data);
  const days = Object.entries(data.hydration ?? {}).filter(([k]) => k.startsWith(month));
  if (!days.length) return null;
  return Math.round((days.reduce((a, [, v]) => a + Math.min(1, v / goal), 0) / days.length) * 100);
}

/** Évolution du temps de sport du mois vs le mois précédent, en % (null s’il n’y a pas de base de comparaison). */
export function sportTrend(data: AppData, now = new Date()): number | null {
  const key = monthKey(now);
  const prev = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const cur = monthSummary(data, key, now).minutes;
  const before = monthSummary(data, prev, now).minutes;
  if (!before) return null;
  return Math.round(((cur - before) / before) * 100);
}

/* ───────── Statistiques par période (widget interactif) ───────── */
export interface DayStat {
  key: string;
  date: Date;
  minutes: number;
  sessions: WorkoutEntry[];
  sleepMin: number | null;
  sleepQuality: number | null;
  waterMl: number;
}

/** Les `days` derniers jours, du plus ancien au plus récent (aujourd’hui en dernier). */
export function periodSeries(data: AppData, now: Date, days: number): DayStat[] {
  const out: DayStat[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = dateKey(date);
    const sessions = workoutsOn(data, key);
    const sl = sleepOf(data, key);
    out.push({ key, date, minutes: minutesOf(sessions), sessions, sleepMin: sl ? sl.minutes : null, sleepQuality: sl?.quality ?? null, waterMl: waterOf(data, key) });
  }
  return out;
}

export interface PeriodStats {
  sessions: number;
  minutes: number;
  activeDays: number;
  avgPerSession: number | null;
  sleepAvg: number | null;
  sleepBest: number | null;
  sleepNights: number;
  sleepQuality: number | null;
  waterAvg: number | null;
  waterDays: number;
  waterBest: number | null;
  waterTotal: number;
  loggedWaterDays: number;
}

export function periodStats(series: DayStat[], waterGoalMl: number): PeriodStats {
  const sessions = series.reduce((a, d) => a + d.sessions.length, 0);
  const minutes = series.reduce((a, d) => a + d.minutes, 0);
  const sleeps = series.filter((d) => d.sleepMin !== null).map((d) => d.sleepMin as number);
  const quals = series.filter((d) => d.sleepQuality).map((d) => d.sleepQuality as number);
  const waters = series.filter((d) => d.waterMl > 0).map((d) => d.waterMl);
  const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
  return {
    sessions,
    minutes,
    activeDays: series.filter((d) => d.sessions.length > 0).length,
    avgPerSession: sessions ? Math.round(minutes / sessions) : null,
    sleepAvg: avg(sleeps),
    sleepBest: sleeps.length ? Math.max(...sleeps) : null,
    sleepNights: sleeps.length,
    sleepQuality: quals.length ? Math.round((quals.reduce((x, y) => x + y, 0) / quals.length) * 10) / 10 : null,
    waterAvg: avg(waters),
    waterDays: waters.filter((v) => v >= waterGoalMl).length,
    waterBest: waters.length ? Math.max(...waters) : null,
    waterTotal: waters.reduce((x, y) => x + y, 0),
    loggedWaterDays: waters.length,
  };
}
