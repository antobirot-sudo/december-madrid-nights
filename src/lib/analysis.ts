/* Moteur statistique de NIVAL. Tous les calculs montrés à l’écran ou transmis à ECHO sortent d’ici.
   Règle : une donnée absente reste absente (null), et chaque résultat dit sur combien d’observations il repose. */
import { AppData } from './logic';
import { RecordDef, RecordEntry, WorkoutEntry } from '../types';
import { activityShare, entriesOf, minutesOf, sleepOf, sportOf, waterGoal, waterOf, workoutsOn } from './nival';
import { DAY_NAME, addDays, dateKey, parseKey, toMin, weekdayOf } from './time';

export interface Period { from: string; to: string; days: number }
export const lastDays = (now: Date, days: number, offset = 0): Period => ({ from: dateKey(addDays(now, -(days - 1) - offset)), to: dateKey(addDays(now, -offset)), days });
export const span = (from: string, to: string): Period => ({ from, to, days: Math.max(1, Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86400000) + 1) });
export const previous = (p: Period): Period => ({ from: dateKey(addDays(parseKey(p.from), -p.days)), to: dateKey(addDays(parseKey(p.from), -1)), days: p.days });
export const keysOf = (p: Period) => Array.from({ length: p.days }, (_, i) => dateKey(addDays(parseKey(p.from), i)));

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const round = (v: number | null, d = 0) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);
export const sd = (a: number[]) => { const m = mean(a); return m === null || a.length < 2 ? null : Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };

export interface Summary {
  period: Period;
  sport: { sessions: number; minutes: number; activeDays: number; regularity: number; avgRpe: number | null; load: number | null; loadN: number; distanceKm: number; share: { label: string; count: number; minutes: number }[] };
  sleep: { avg: number | null; nights: number; best: number | null; worst: number | null; quality: number | null; bedSpread: number | null; weekGap: number | null };
  water: { avg: number | null; days: number; goalDays: number; total: number };
  recovery: { energy: number | null; fatigue: number | null; soreness: number | null; stress: number | null; motivation: number | null; n: number };
}

const inP = (k: string, p: Period) => k >= p.from && k <= p.to;
export const workoutsIn = (d: Pick<AppData, 'workouts'>, p: Period) => d.workouts.filter((w) => w.status !== 'rest' && inP(w.date, p));
export const kmOf = (w: WorkoutEntry) => (w.details?.distanceKm ?? 0) + (w.details?.distanceM ?? 0) / 1000;

export function summary(d: AppData, p: Period): Summary {
  const ws = workoutsIn(d, p), rated = ws.filter((w) => w.rpe && w.durationSec);
  const nights = keysOf(p).map((k) => ({ k, s: sleepOf(d, k) })).filter((x) => x.s) as { k: string; s: NonNullable<ReturnType<typeof sleepOf>> }[];
  const mins = nights.map((n) => n.s.minutes), qual = nights.map((n) => n.s.quality).filter((x): x is number => !!x);
  // heure de coucher : recentrée autour de minuit pour que 23:50 et 00:10 soient proches
  const beds = nights.map((n) => n.s.bed).filter((x): x is string => !!x).map((b) => { const m = toMin(b); return m < 720 ? m + 1440 : m; });
  const we = nights.filter((n) => weekdayOf(parseKey(n.k)) >= 5).map((n) => n.s.minutes), wk = nights.filter((n) => weekdayOf(parseKey(n.k)) < 5).map((n) => n.s.minutes);
  const water = keysOf(p).map((k) => waterOf(d, k)).filter((v) => v > 0), goal = waterGoal(d);
  const rec = Object.entries(d.recovery).filter(([k]) => inP(k, p)).map(([, v]) => v);
  const col = (f: 'energy' | 'fatigue' | 'soreness' | 'stress' | 'motivation') => round(mean(rec.map((r) => r[f]).filter((x): x is number => typeof x === 'number')), 1);
  const active = new Set(ws.map((w) => w.date)).size;
  return {
    period: p,
    sport: { sessions: ws.length, minutes: minutesOf(ws), activeDays: active, regularity: Math.round((active / p.days) * 100), avgRpe: round(mean(ws.map((w) => w.rpe).filter((x): x is number => !!x)), 1), load: rated.length ? Math.round(rated.reduce((a, w) => a + (w.durationSec / 60) * w.rpe!, 0)) : null, loadN: rated.length, distanceKm: Math.round(ws.reduce((a, w) => a + kmOf(w), 0) * 10) / 10, share: activityShare(d, p.from, p.to) },
    sleep: { avg: round(mean(mins)), nights: mins.length, best: mins.length ? Math.max(...mins) : null, worst: mins.length ? Math.min(...mins) : null, quality: round(mean(qual), 1), bedSpread: beds.length >= 3 ? round(sd(beds)) : null, weekGap: we.length >= 2 && wk.length >= 3 ? Math.round(mean(we)! - mean(wk)!) : null },
    water: { avg: round(mean(water)), days: water.length, goalDays: water.filter((v) => v >= goal).length, total: water.reduce((a, b) => a + b, 0) },
    recovery: { energy: col('energy'), fatigue: col('fatigue'), soreness: col('soreness'), stress: col('stress'), motivation: col('motivation'), n: rec.length },
  };
}

export interface Delta { now: number | null; before: number | null; diff: number | null; pct: number | null; enough: boolean }
/** Écart entre deux périodes. `enough` : assez d’observations des deux côtés pour en parler. */
export function delta(now: number | null, before: number | null, nNow: number, nBefore: number, min = 3): Delta {
  if (now === null || before === null) return { now, before, diff: null, pct: null, enough: false };
  return { now, before, diff: now - before, pct: before ? Math.round(((now - before) / before) * 100) : null, enough: nNow >= min && nBefore >= min };
}
export function compare(d: AppData, a: Period, b: Period) {
  const A = summary(d, a), B = summary(d, b);
  return {
    a: A, b: B,
    // une période sans séance est une vraie valeur (0) dès que l’appli contenait déjà des données
    minutes: delta(A.sport.minutes, B.sport.minutes, A.sport.sessions, B.sport.sessions, 2),
    sessions: delta(A.sport.sessions, B.sport.sessions, A.sport.sessions, B.sport.sessions, 2),
    sleep: delta(A.sleep.avg, B.sleep.avg, A.sleep.nights, B.sleep.nights),
    water: delta(A.water.avg, B.water.avg, A.water.days, B.water.days),
    energy: delta(A.recovery.energy, B.recovery.energy, A.recovery.n, B.recovery.n),
    fatigue: delta(A.recovery.fatigue, B.recovery.fatigue, A.recovery.n, B.recovery.n),
  };
}

/* ───────── Séries pour les graphiques ───────── */
export type Metric = 'sport' | 'sleep' | 'water' | 'energy';
export interface Point { key: string; label: string; from: string; to: string; value: number | null; n: number }
/** Au-delà de 31 jours, les points deviennent des semaines ; au-delà de 200, des mois. Moyenne pour sommeil/eau/énergie, somme pour le sport. */
export function series(d: AppData, metric: Metric, p: Period): { points: Point[]; unit: 'jour' | 'semaine' | 'mois' } {
  const one = (k: string): number | null => {
    if (metric === 'sport') { const w = workoutsOn(d, k); return w.length ? minutesOf(w) : null; }
    if (metric === 'sleep') return sleepOf(d, k)?.minutes ?? null;
    if (metric === 'water') return waterOf(d, k) || null;
    return d.recovery[k]?.energy ?? null;
  };
  const unit = p.days <= 31 ? 'jour' : p.days <= 200 ? 'semaine' : 'mois';
  const groups = new Map<string, string[]>();
  for (const k of keysOf(p)) { const g = unit === 'jour' ? k : unit === 'mois' ? k.slice(0, 7) : dateKey(addDays(parseKey(k), -weekdayOf(parseKey(k)))); groups.set(g, [...(groups.get(g) ?? []), k]); }
  const points = [...groups.entries()].map(([g, ks]) => {
    const vals = ks.map(one).filter((v): v is number => v !== null);
    const dt = unit === 'mois' ? parseKey(`${g}-01`) : parseKey(g);
    const value = metric === 'sport' ? (vals.length ? vals.reduce((a, b) => a + b, 0) : 0) : round(mean(vals), metric === 'energy' ? 1 : 0);
    return { key: g, label: unit === 'mois' ? ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][dt.getMonth()] : `${dt.getDate()}/${dt.getMonth() + 1}`, from: ks[0], to: ks[ks.length - 1], value, n: vals.length };
  });
  return { points, unit };
}

/* ───────── Exercices repères ───────── */
export interface Benchmark { def: RecordDef; last: RecordEntry | null; ref: RecordEntry | null; best: RecordEntry | null; n: number; trend: 'up' | 'down' | 'same' | null; text: string; comparable: boolean; entries: RecordEntry[] }
const num = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
export const isTime = (u: string) => u === 's' || u === 'min:s';
/** Affichage d’une valeur : les temps en min et s, les charges avec leurs répétitions. */
export function showValue(def: Pick<RecordDef, 'unit'>, e: Pick<RecordEntry, 'value' | 'reps'>): string {
  if (isTime(def.unit)) { const t = Math.round(e.value), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min${s ? ` ${String(s).padStart(2, '0')}` : ''}` : `${s} s`; }
  return `${num(e.value)} ${def.unit}${e.reps ? ` × ${e.reps}` : ''}`;
}
/** Compare la dernière valeur à la plus ancienne de la période, à charge égale si possible. */
export function benchmark(d: Pick<AppData, 'recordEntries'>, def: RecordDef, p: Period): Benchmark {
  const all = entriesOf(d as AppData, def.id), win = all.filter((e) => inP(e.date, p)), last = all[all.length - 1] ?? null, sign = def.better === 'up' ? 1 : -1;
  const better = (a: RecordEntry, b: RecordEntry) => (a.value - b.value) * sign || (a.reps ?? 0) - (b.reps ?? 0);
  const best = all.length ? all.reduce((b, e) => (better(e, b) > 0 ? e : b)) : null;
  const base: Benchmark = { def, last, ref: null, best, n: win.length, trend: null, text: win.length ? 'Une seule mesure sur la période' : 'Aucune mesure sur la période', comparable: false, entries: win };
  if (win.length < 2) return base;
  const L = win[win.length - 1];
  const sameLoad = L.reps ? win.slice(0, -1).find((e) => e.value === L.value && e.reps) : undefined;
  const ref = sameLoad ?? win[0], comparable = !L.reps || !ref.reps || !!sameLoad || L.reps === ref.reps;
  const cmp = better(L, ref), trend = !comparable ? null : cmp > 0 ? 'up' : cmp < 0 ? 'down' : 'same';
  const text = sameLoad ? `${ref.reps} → ${L.reps} reps à ${num(L.value)} ${def.unit}` : `${showValue(def, ref)} → ${showValue(def, L)}${comparable ? '' : ' (conditions différentes)'}`;
  return { ...base, last: L, ref, trend, text, comparable };
}

/* ───────── Relations entre deux mesures ───────── */
export interface Relation { r: number | null; n: number; label: string; ok: boolean }
export function relation(xs: (number | null)[], ys: (number | null)[], min = 8): Relation {
  const pairs = xs.map((x, i) => [x, ys[i]] as const).filter((p): p is readonly [number, number] => p[0] !== null && p[1] !== null), n = pairs.length;
  if (n < min) return { r: null, n, label: `Pas assez de jours communs (${n} sur ${min})`, ok: false };
  const mx = mean(pairs.map((p) => p[0]))!, my = mean(pairs.map((p) => p[1]))!;
  let a = 0, b = 0, c = 0; for (const [x, y] of pairs) { a += (x - mx) * (y - my); b += (x - mx) ** 2; c += (y - my) ** 2; }
  if (!b || !c) return { r: null, n, label: 'Les valeurs ne varient pas assez', ok: false };
  const r = Math.round((a / Math.sqrt(b * c)) * 100) / 100, s = Math.abs(r);
  return { r, n, ok: true, label: s < 0.2 ? 'Aucun lien visible' : `Lien ${s < 0.4 ? 'faible' : s < 0.6 ? 'modéré' : 'net'} ${r > 0 ? 'dans le même sens' : 'en sens inverse'}` };
}
/** Charge des 7 jours précédents (minutes × intensité) face à la fatigue notée le jour même. */
export function loadVsFatigue(d: AppData, p: Period): Relation {
  const ks = keysOf(p);
  const load = ks.map((k) => { const ws = workoutsIn(d, { from: dateKey(addDays(parseKey(k), -7)), to: dateKey(addDays(parseKey(k), -1)), days: 7 }).filter((w) => w.rpe); return ws.length ? ws.reduce((a, w) => a + (w.durationSec / 60) * w.rpe!, 0) : null; });
  return relation(load, ks.map((k) => d.recovery[k]?.fatigue ?? null));
}
export const sleepVsEnergy = (d: AppData, p: Period) => { const ks = keysOf(p); return relation(ks.map((k) => sleepOf(d, k)?.minutes ?? null), ks.map((k) => d.recovery[k]?.energy ?? sleepOf(d, k)?.energy ?? null)); };

export function fatigueByWeekday(d: AppData, p: Period) {
  return DAY_NAME.map((name, i) => { const v = keysOf(p).filter((k) => weekdayOf(parseKey(k)) === i).map((k) => d.recovery[k]?.fatigue).filter((x): x is number => !!x); return { day: name, avg: round(mean(v), 1), n: v.length }; });
}
export function missing(d: AppData, p: Period) {
  const ks = keysOf(p), out = (f: (k: string) => boolean) => ks.filter((k) => !f(k)).length;
  return { days: p.days, sleep: out((k) => !!sleepOf(d, k)), water: out((k) => waterOf(d, k) > 0), recovery: out((k) => !!d.recovery[k]), workoutsWithoutIntensity: workoutsIn(d, p).filter((w) => !w.rpe).length };
}

/* ───────── Rétrospective (mois ou année) ───────── */
export function retrospective(d: AppData, p: Period) {
  const s = summary(d, p), ws = workoutsIn(d, p).sort((a, b) => a.date.localeCompare(b.date));
  const seen = new Set(d.workouts.filter((w) => w.date < p.from && w.status !== 'rest').map(sportOf));
  const fresh = [...new Set(ws.map(sportOf))].filter((x) => !seen.has(x));
  const longest = ws.reduce<WorkoutEntry | null>((b, w) => (!b || w.durationSec > b.durationSec ? w : b), null);
  const records = d.recordDefs.map((def) => { const es = entriesOf(d, def.id), sign = def.better === 'up' ? 1 : -1; const prev = es.filter((e) => e.date < p.from), now = es.filter((e) => inP(e.date, p)); if (!now.length) return null; const top = (a: RecordEntry[]) => a.reduce((b, e) => ((e.value - b.value) * sign > 0 ? e : b)); const n = top(now); return !prev.length || (n.value - top(prev).value) * sign > 0 ? { def, entry: n, first: !prev.length } : null; }).filter((x): x is NonNullable<typeof x> => !!x);
  let streak = 0, cur = 0; const act = new Set(ws.map((w) => w.date)); for (const k of keysOf(p)) { cur = act.has(k) ? cur + 1 : 0; streak = Math.max(streak, cur); }
  const byWeek = new Map<string, number>(); for (const w of ws) { const m = dateKey(addDays(parseKey(w.date), -weekdayOf(parseKey(w.date)))); byWeek.set(m, (byWeek.get(m) ?? 0) + Math.round(w.durationSec / 60)); }
  const topWeek = [...byWeek.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
  return { ...s, fresh, longest, records, streak, topWeek, notes: ws.filter((w) => w.notes).slice(-6) };
}
