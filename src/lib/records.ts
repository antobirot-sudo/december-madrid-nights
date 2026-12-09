/* Records par exercice : meilleure charge (avec ses répétitions), sinon meilleur nombre de répétitions.
   Calculés à partir de toutes les séances notées et des records ajoutés à la main. */
import { AppData } from './logic';

export interface Rec { name: string; kg?: number; reps: number; date: string; first?: { kg?: number; reps: number; date: string }; count: number }
export interface Hit { name: string; kg?: number; reps: number; date: string; source: 'seance' | 'record' }

const norm = (n: string) => n.trim().toLowerCase();
export const better = (a: { kg?: number; reps: number }, b: { kg?: number; reps: number }) => {
  const ka = a.kg ?? 0, kb = b.kg ?? 0;
  if (ka !== kb) return ka > kb;
  return a.reps > b.reps;
};

export function allHits(data: AppData): Hit[] {
  const hits: Hit[] = [];
  for (const w of data.workouts) for (const e of w.exercises ?? []) if (e.name.trim() && e.reps > 0) hits.push({ name: e.name.trim(), kg: e.kg && e.kg > 0 ? e.kg : undefined, reps: e.reps, date: w.date, source: 'seance' });
  for (const p of data.prs) hits.push({ name: p.name.trim(), kg: p.kg && p.kg > 0 ? p.kg : undefined, reps: p.reps, date: p.date, source: 'record' });
  return hits;
}

export function recordsOf(data: AppData): Rec[] {
  const by = new Map<string, Hit[]>();
  for (const h of allHits(data)) { const k = norm(h.name); by.set(k, [...(by.get(k) ?? []), h]); }
  const out: Rec[] = [];
  for (const hs of by.values()) {
    const sorted = [...hs].sort((a, b) => a.date.localeCompare(b.date));
    const best = hs.reduce((m, h) => (better(h, m) ? h : m), hs[0]);
    out.push({ name: best.name, kg: best.kg, reps: best.reps, date: best.date, first: { kg: sorted[0].kg, reps: sorted[0].reps, date: sorted[0].date }, count: hs.length });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** Dernière charge utilisée pour un exercice (pour pré-remplir). */
export function lastLoad(data: AppData, name: string): { kg?: number; reps: number } | null {
  const k = norm(name);
  const hs = allHits(data).filter((h) => norm(h.name) === k).sort((a, b) => b.date.localeCompare(a.date));
  return hs[0] ? { kg: hs[0].kg, reps: hs[0].reps } : null;
}

/** Nouveaux records battus par une liste d'exercices, comparés à l'historique existant. */
export function newRecords(data: AppData, list: { name: string; kg?: number; reps: number }[]): { name: string; kg?: number; reps: number }[] {
  const cur = new Map(recordsOf(data).map((r) => [norm(r.name), r]));
  const out: { name: string; kg?: number; reps: number }[] = [];
  for (const e of list) {
    if (!e.name.trim() || e.reps <= 0) continue;
    const c = cur.get(norm(e.name));
    if (c && !better({ kg: e.kg, reps: e.reps }, c)) continue;
    if (!out.some((o) => norm(o.name) === norm(e.name))) out.push({ name: e.name.trim(), kg: e.kg, reps: e.reps });
  }
  return out;
}

export const fmtRec = (r: { kg?: number; reps: number }) => (r.kg ? `${String(r.kg).replace('.', ',')} kg × ${r.reps}` : `${r.reps} rép.`);
