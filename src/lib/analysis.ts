/* Calculs montrés à l’écran. Règle : une donnée absente reste absente (null), et chaque moyenne dit sur combien de valeurs elle repose. */
import { AppData } from './logic';
import { RecordDef, RecordEntry } from '../types';
import { canon } from '../data/sports';
import { entriesOf, minutesOf, sleepOf, sportOf, waterGoal, waterOf, workoutsOn } from './nival';
import { MONTHS, MONTHS_SHORT, addDays, dateKey, fromMin, parseKey, toMin, weekdayOf } from './time';

/* ───────── Périodes ───────── */
export interface Period { from: string; to: string; days: number }
export const lastDays = (now: Date, days: number, offset = 0): Period => ({ from: dateKey(addDays(now, -(days - 1) - offset)), to: dateKey(addDays(now, -offset)), days });
export const span = (from: string, to: string): Period => ({ from, to, days: Math.max(1, Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86400000) + 1) });
export const previous = (p: Period): Period => ({ from: dateKey(addDays(parseKey(p.from), -p.days)), to: dateKey(addDays(parseKey(p.from), -1)), days: p.days });
export const keysOf = (p: Period) => Array.from({ length: p.days }, (_, i) => dateKey(addDays(parseKey(p.from), i)));
const inP = (k: string, p: Period) => k >= p.from && k <= p.to;

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const round = (v: number | null, d = 0) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);
export const sd = (a: number[]) => { const m = mean(a); return m === null || a.length < 2 ? null : Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };

/** Heure moyenne, calculée autour de minuit : 23:50 et 00:10 donnent 00:00. */
const night = (t: string) => { const m = toMin(t); return m < 720 ? m + 1440 : m; };
export function bedStats(times: string[]) { const v = times.map(night); return { avg: v.length ? fromMin(Math.round(mean(v)!)) : null, spread: v.length >= 3 ? round(sd(v)) : null, n: v.length }; }
export function wakeStats(times: string[]) { const v = times.map(toMin); return { avg: v.length ? fromMin(Math.round(mean(v)!)) : null, spread: v.length >= 3 ? round(sd(v)) : null, n: v.length }; }

/* ───────── Résumé d’une période ───────── */
export interface Summary {
  period: Period;
  sport: { count: number; minutes: number; avg: number | null; rpe: number | null; rpeN: number; share: { label: string; count: number; minutes: number }[] };
  sleep: { avg: number | null; n: number; bed: ReturnType<typeof bedStats>; wake: ReturnType<typeof wakeStats> };
  water: { avg: number | null; n: number; goalDays: number | null };
  routine: { days: number; am: number; pm: number };
}
export const workoutsIn = (d: Pick<AppData, 'workouts'>, p: Period) => d.workouts.filter((w) => w.status !== 'rest' && inP(w.date, p));

export function shareOf(d: Pick<AppData, 'workouts'>, p: Period) {
  const m = new Map<string, { count: number; minutes: number }>();
  for (const w of workoutsIn(d, p)) { const k = canon(sportOf(w)), c = m.get(k) ?? { count: 0, minutes: 0 }; m.set(k, { count: c.count + 1, minutes: c.minutes + (w.durationSec || 0) / 60 }); }
  return [...m.entries()].map(([label, v]) => ({ label, count: v.count, minutes: Math.round(v.minutes) })).sort((a, b) => b.minutes - a.minutes);
}
export function summary(d: AppData, p: Period): Summary {
  const ws = workoutsIn(d, p), rpe = ws.map((w) => w.rpe).filter((x): x is number => !!x), minutes = minutesOf(ws);
  const nights = keysOf(p).map((k) => sleepOf(d, k)).filter((s): s is NonNullable<typeof s> => !!s);
  const water = keysOf(p).map((k) => waterOf(d, k)).filter((v) => v > 0), goal = waterGoal(d);
  const logs = keysOf(p).map((k) => d.routineLog[k]).filter((l) => l && l.done.length), full = (x?: [number, number]) => !!x && x[1] > 0 && x[0] >= x[1];
  return {
    period: p,
    sport: { count: ws.length, minutes, avg: ws.length ? Math.round(minutes / ws.length) : null, rpe: round(mean(rpe), 1), rpeN: rpe.length, share: shareOf(d, p) },
    sleep: { avg: round(mean(nights.map((n) => n.minutes))), n: nights.length, bed: bedStats(nights.map((n) => n.bed).filter((x): x is string => !!x)), wake: wakeStats(nights.map((n) => n.wake).filter((x): x is string => !!x)) },
    water: { avg: round(mean(water)), n: water.length, goalDays: goal ? water.filter((v) => v >= goal).length : null },
    routine: { days: logs.length, am: logs.filter((l) => full(l.am)).length, pm: logs.filter((l) => full(l.pm)).length },
  };
}
/** Écart avec la période précédente. `null` si l’une des deux n’a rien à comparer. */
export const gapOf = (now: number | null, before: number | null, nNow: number, nBefore: number, min = 1) => (now === null || before === null || nNow < min || nBefore < min ? null : now - before);

/** Vrai si l’historique commence avant la période : sinon, comparer reviendrait à prendre l’absence de l’application pour du repos. */
export const covers = (dates: string[], p: Period) => dates.some((k) => k <= p.from);

/* ───────── Séries pour les graphiques ───────── */
export type Metric = 'sport' | 'sleep' | 'water' | 'bed' | 'wake' | 'routine';
export interface Point { key: string; label: string; title: string; value: number | null; n: number }
export type Unit = 'jour' | 'semaine' | 'mois';
/** Jusqu’à 31 jours : un point par jour. Jusqu’à 200 : par semaine. Au-delà : par mois. Somme pour le sport, moyenne pour le reste. */
export function series(d: AppData, metric: Metric, p: Period, weekStart = 0): { points: Point[]; unit: Unit } {
  // un jour noté « repos » vaut vraiment zéro ; un jour sans rien reste vide
  const rest = new Set(metric === 'sport' ? d.workouts.filter((w) => w.status === 'rest').map((w) => w.date) : []);
  const one = (k: string): number | null => {
    if (metric === 'sport') { const w = workoutsOn(d, k); return w.length ? minutesOf(w) : rest.has(k) ? 0 : null; }
    if (metric === 'water') return waterOf(d, k) || null;
    if (metric === 'routine') { const l = d.routineLog[k]; if (!l?.done.length) return null; const f = (l.am?.[0] ?? 0) + (l.pm?.[0] ?? 0), t = (l.am?.[1] ?? 0) + (l.pm?.[1] ?? 0); return t ? Math.round((f / t) * 100) : null; }
    const s = sleepOf(d, k); if (!s) return null;
    return metric === 'sleep' ? s.minutes : metric === 'bed' ? (s.bed ? night(s.bed) : null) : s.wake ? toMin(s.wake) : null;
  };
  const unit: Unit = p.days <= 31 ? 'jour' : p.days <= 200 ? 'semaine' : 'mois';
  const groups = new Map<string, string[]>();
  for (const k of keysOf(p)) { const dt = parseKey(k), g = unit === 'jour' ? k : unit === 'mois' ? k.slice(0, 7) : dateKey(addDays(dt, -((weekdayOf(dt) - weekStart + 7) % 7))); const l = groups.get(g); if (l) l.push(k); else groups.set(g, [k]); }
  const points = [...groups.entries()].map(([g, ks]) => {
    const vals = ks.map(one).filter((v): v is number => v !== null), dt = unit === 'mois' ? parseKey(`${g}-01`) : parseKey(ks[0]), end = parseKey(ks[ks.length - 1]);
    const value = !vals.length ? null : metric === 'sport' ? vals.reduce((a, b) => a + b, 0) : round(mean(vals));
    const dm = (x: Date) => `${x.getDate()} ${MONTHS_SHORT[x.getMonth()]}`;
    return { key: g, value, n: vals.length, label: unit === 'mois' ? MONTHS[dt.getMonth()][0].toUpperCase() : p.days <= 7 ? ['L', 'M', 'M', 'J', 'V', 'S', 'D'][weekdayOf(dt)] : `${dt.getDate()}/${dt.getMonth() + 1}`, title: unit === 'jour' ? dm(dt) : unit === 'mois' ? `${MONTHS[dt.getMonth()]} ${dt.getFullYear()}` : ks.length > 1 ? `${dm(dt)} – ${dm(end)}` : dm(dt) };
  });
  return { points, unit };
}

/* ───────── Repères ───────── */
export type MarkKind = 'reps' | 'load' | 'duration' | 'distance' | 'time' | 'custom';
export const KINDS: { key: MarkKind; label: string; hint: string }[] = [
  { key: 'reps', label: 'Répétitions', hint: 'Tractions, pompes' },
  { key: 'load', label: 'Charge, avec ou sans répétitions', hint: 'Développé couché, squat' },
  { key: 'duration', label: 'Durée tenue', hint: 'Gainage : plus long, mieux c’est' },
  { key: 'time', label: 'Temps sur une distance', hint: '5 km, 10 km : plus court, mieux c’est' },
  { key: 'distance', label: 'Distance', hint: 'Natation, saut' },
  { key: 'custom', label: 'Autre mesure', hint: 'Unité de ton choix' },
];
export const isTime = (u: string) => u === 's' || u === 'min:s';
export function kindOf(def: Pick<RecordDef, 'unit' | 'better'>): MarkKind {
  const u = def.unit.trim().toLowerCase();
  if (isTime(u)) return def.better === 'down' ? 'time' : 'duration';
  return /^r[ée]p/.test(u) || u === 'reps' ? 'reps' : u === 'kg' || u === 'lb' ? 'load' : u === 'km' || u === 'm' ? 'distance' : 'custom';
}
export const num = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
export function showTime(sec: number) {
  const t = Math.round(Math.abs(sec)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60, p = (x: number) => String(x).padStart(2, '0');
  return h ? `${h} h ${p(m)}${s ? ` min ${p(s)}` : ''}` : m ? `${m} min${s ? ` ${p(s)}` : ''}` : `${s} s`;
}
export function showValue(def: Pick<RecordDef, 'unit'>, e: Pick<RecordEntry, 'value' | 'reps'>): string {
  if (isTime(def.unit)) return showTime(e.value);
  return `${num(e.value)} ${def.unit}${e.reps ? ` × ${e.reps}` : ''}`;
}
const signed = (v: number, t: string) => `${v > 0 ? '+' : '−'}${t}`;
const repWord = (n: number) => `répétition${Math.abs(n) > 1 ? 's' : ''}`;
export interface Change { lines: string[]; trend: 'up' | 'down' | 'same' | null }
/** Compare deux mesures. Charge et répétitions sont données séparément ; si elles évoluent en sens contraire, aucune conclusion. */
export function change(def: RecordDef, a: RecordEntry, b: RecordEntry): Change {
  const kind = kindOf(def), dv = Math.round((b.value - a.value) * 100) / 100, dir = (v: number): Change['trend'] => (v === 0 ? 'same' : v > 0 === (def.better === 'up') ? 'up' : 'down');
  if (kind === 'load') {
    const both = !!a.reps && !!b.reps, dr = both ? b.reps! - a.reps! : 0;
    const lines = [dv ? `Charge ${signed(dv, `${num(Math.abs(dv))} ${def.unit}`)}` : 'Même charge'];
    if (both) lines.push(dr ? `${signed(dr, String(Math.abs(dr)))} ${repWord(dr)}` : 'Mêmes répétitions');
    if (!both) return { lines, trend: dv ? null : 'same' };
    return { lines, trend: !dv && !dr ? 'same' : dv >= 0 && dr >= 0 ? 'up' : dv <= 0 && dr <= 0 ? 'down' : null };
  }
  if (!dv) return { lines: ['Identique'], trend: 'same' };
  const t = kind === 'reps' ? `${Math.abs(dv)} ${repWord(dv)}` : isTime(def.unit) ? showTime(dv) : `${num(Math.abs(dv))} ${def.unit}`;
  return { lines: [signed(dv, t)], trend: dir(dv) };
}
/** Vrai si aucune mesure précédente ne fait au moins aussi bien. Faux pour une toute première mesure : il n’y a rien à battre. */
export function isBest(def: RecordDef, before: RecordEntry[], e: Pick<RecordEntry, 'value' | 'reps'>) {
  if (!before.length) return false;
  const s = def.better === 'up' ? 1 : -1;
  return !before.some((x) => (x.value - e.value) * s >= 0 && (x.reps ?? 0) >= (e.reps ?? 0));
}
/** Meilleure performance réellement comparable : valeur d’abord, répétitions à charge égale ; la plus ancienne en cas d’égalité. */
export function bestOf(def: RecordDef, entries: RecordEntry[]): RecordEntry | null {
  const s = def.better === 'up' ? 1 : -1;
  return entries.reduce<RecordEntry | null>((b, e) => (!b || (e.value - b.value) * s > 0 || (e.value === b.value && (e.reps ?? 0) > (b.reps ?? 0)) ? e : b), null);
}
export interface Mark { def: RecordDef; entries: RecordEntry[]; last: RecordEntry | null; prev: RecordEntry | null; change: Change | null; best: boolean; top: RecordEntry | null }
export function markOf(d: Pick<AppData, 'recordEntries'>, def: RecordDef): Mark {
  const entries = entriesOf(d, def.id), last = entries[entries.length - 1] ?? null, prev = entries[entries.length - 2] ?? null;
  return { def, entries, last, prev, change: last && prev ? change(def, prev, last) : null, best: !!last && isBest(def, entries.slice(0, -1), last), top: bestOf(def, entries) };
}
/** Repères, du plus récemment mesuré au plus ancien ; ceux sans mesure ensuite. */
export const marks = (d: Pick<AppData, 'recordDefs' | 'recordEntries'>) => d.recordDefs.map((x) => markOf(d, x)).sort((a, b) => (b.last?.date ?? '').localeCompare(a.last?.date ?? '') || a.def.name.localeCompare(b.def.name));
