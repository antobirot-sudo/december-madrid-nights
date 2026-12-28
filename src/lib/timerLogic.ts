/* Minuteurs : tout se calcule à partir d’horodatages réels. Un intervalle ne sert qu’à rafraîchir l’affichage. */
export type TimerKind = 'rest' | 'stopwatch' | 'interval' | 'boxing';
export interface Phase { label: string; sec: number; tone: 'warm' | 'work' | 'rest' | 'cool' }
export interface TimerState {
  kind: TimerKind;
  /** Horodatage (ms) du départ, décalé du temps déjà passé en pause */
  startedAt: number;
  /** Horodatage de la mise en pause, null si le temps tourne */
  pausedAt: number | null;
  /** Durée totale en ms (0 pour le chronomètre) */
  total: number;
  phases: Phase[];
  laps: number[];
  title: string;
  id: string;
}
export const elapsed = (t: TimerState, now: number) => Math.max(0, (t.pausedAt ?? now) - t.startedAt);
export const remaining = (t: TimerState, now: number) => Math.max(0, t.total - elapsed(t, now));
export const finished = (t: TimerState, now: number) => t.kind !== 'stopwatch' && elapsed(t, now) >= t.total;
export const endsAt = (t: TimerState) => t.startedAt + t.total;
export const pause = (t: TimerState, now: number): TimerState => (t.pausedAt === null ? { ...t, pausedAt: now } : t);
export const resume = (t: TimerState, now: number): TimerState => (t.pausedAt === null ? t : { ...t, startedAt: t.startedAt + (now - t.pausedAt), pausedAt: null });
/** ± secondes : agit sur la durée totale ; jamais en dessous de ce qui est déjà écoulé. */
export function adjust(t: TimerState, sec: number, now: number): TimerState {
  const total = Math.max(elapsed(t, now) + (sec < 0 ? 0 : 1000), Math.min(3 * 3600e3, t.total + sec * 1000));
  return { ...t, total, phases: t.phases.length === 1 ? [{ ...t.phases[0], sec: total / 1000 }] : t.phases };
}
export const setRemaining = (t: TimerState, ms: number, now: number): TimerState => adjust(t, (elapsed(t, now) + ms - t.total) / 1000, now);
/** Phase en cours d’une séance à plusieurs temps. */
export function phaseAt(t: TimerState, now: number) {
  let e = elapsed(t, now) / 1000;
  for (let i = 0; i < t.phases.length; i++) { const p = t.phases[i]; if (e < p.sec) return { index: i, phase: p, left: p.sec - e, progress: 1 - e / p.sec }; e -= p.sec; }
  const last = t.phases.length - 1; return { index: last, phase: t.phases[last], left: 0, progress: 0 };
}
/** Instants (ms) où chaque phase se termine. */
export function boundaries(t: TimerState): { at: number; next: Phase | null }[] { let at = t.startedAt; return t.phases.map((p, i) => { at += p.sec * 1000; return { at, next: t.phases[i + 1] ?? null }; }); }

export interface IntervalConfig { warm: number; work: number; rest: number; reps: number; cycles: number; cycleRest: number; cool: number }
export function intervalPhases(c: IntervalConfig): Phase[] {
  const out: Phase[] = []; if (c.warm) out.push({ label: 'Échauffement', sec: c.warm, tone: 'warm' });
  for (let k = 0; k < c.cycles; k++) { for (let i = 0; i < c.reps; i++) { out.push({ label: `Effort ${i + 1}/${c.reps}`, sec: c.work, tone: 'work' }); if (c.rest && i < c.reps - 1) out.push({ label: 'Récupération', sec: c.rest, tone: 'rest' }); } const r = c.cycleRest || c.rest; if (k < c.cycles - 1 && r) out.push({ label: `Fin du cycle ${k + 1}/${c.cycles}`, sec: r, tone: 'rest' }); }
  if (c.cool) out.push({ label: 'Retour au calme', sec: c.cool, tone: 'cool' }); return out;
}
export function boxingPhases(rounds: number, work: number, rest: number): Phase[] { const out: Phase[] = [{ label: 'En garde', sec: 10, tone: 'warm' }]; for (let i = 0; i < rounds; i++) { out.push({ label: `Round ${i + 1}/${rounds}`, sec: work, tone: 'work' }); if (i < rounds - 1 && rest) out.push({ label: 'Repos', sec: rest, tone: 'rest' }); } return out; }
export function clock(sec: number): string { const s = Math.max(0, Math.ceil(sec - 1e-6)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; const p = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`; }
