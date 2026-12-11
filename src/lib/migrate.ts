/* Passage December → NIVAL (version 10 des données).
   Règle d’or : on ajoute, on convertit, on n’efface jamais. Les anciennes données restent dans le stockage. */
import { DEFAULT_PROGRAM } from '../data/nival';
import { Goal, RecordDef, RecordEntry, Recovery, SleepEntry } from '../types';
import { sleepDuration } from './time';

type Any = Record<string, any>;
const norm = (s: string) => s.trim().toLowerCase();
const rid = (p: string, i: number) => `${p}-${i.toString(36)}`;

const BOXING_TESTS: Record<string, { name: string; unit: string; better: 'up' | 'down' }> = {
  pushups: { name: 'Pompes max', unit: 'rép.', better: 'up' },
  burpees: { name: 'Burpees en 1 min', unit: 'rép.', better: 'up' },
  plank: { name: 'Gainage max', unit: 's', better: 'up' },
  reflex: { name: 'Réflexes', unit: 'ms', better: 'down' },
};

export function toNival(p: Any, today: string): Any {
  p.settings = { ...(p.settings ?? {}), sheetAuto: false, sessionReminder: p.settings?.sessionReminder ?? false, sessionReminderTime: p.settings?.sessionReminderTime ?? '17:30', adventReminder: p.settings?.adventReminder ?? true };

  p.program = Array.isArray(p.program) && p.program.length === 7 ? p.program : DEFAULT_PROGRAM.map((d) => ({ ...d, groups: [...d.groups] }));
  p.groupEx = p.groupEx ?? {};
  p.overrides = p.overrides ?? {};
  p.goals = p.goals ?? [];
  p.measures = p.measures ?? [];
  p.meals = p.meals ?? [];
  p.reports = p.reports ?? {};

  // ── Records : anciens records saisis, charges des séances, tests de boxe
  const defs: RecordDef[] = p.recordDefs ?? [];
  const entries: RecordEntry[] = p.recordEntries ?? [];
  let n = 0;
  const defFor = (name: string, unit: string, better: 'up' | 'down', date: string) => {
    let d = defs.find((x) => norm(x.name) === norm(name) && x.unit === unit);
    if (!d) { d = { id: rid('r', defs.length + 1), name: name.trim(), unit, better, createdAt: date }; defs.push(d); }
    return d;
  };
  const push = (recId: string, value: number, date: string, workoutId?: string) => {
    if (!(value > 0)) return;
    if (entries.some((e) => e.recId === recId && e.date === date && e.value === value)) return;
    entries.push({ id: rid('e', ++n + entries.length), recId, value, date, ...(workoutId ? { workoutId } : {}) });
  };
  if (!p.recordDefs) {
    for (const pr of p.prs ?? []) {
      const d = defFor(pr.name, pr.kg ? 'kg' : 'rép.', 'up', pr.date);
      push(d.id, pr.kg ? pr.kg : pr.reps, pr.date);
    }
    for (const w of p.workouts ?? []) for (const e of w.exercises ?? []) {
      if (!e.name?.trim() || !(e.reps > 0)) continue;
      const d = defFor(e.name, e.kg ? 'kg' : 'rép.', 'up', w.date);
      push(d.id, e.kg ? e.kg : e.reps, w.date, w.id);
    }
    for (const t of p.boxing?.tests ?? []) {
      const m = BOXING_TESTS[t.id];
      if (!m) continue;
      const d = defFor(m.name, m.unit, m.better, t.date);
      push(d.id, t.value, t.date);
    }
  }
  p.recordDefs = defs;
  p.recordEntries = entries;

  // ── Sommeil : heures de coucher et de réveil → durée
  const sleep: Record<string, SleepEntry> = p.sleep ?? {};
  for (const [day, log] of Object.entries<Any>(p.logs ?? {})) {
    if (sleep[day] || !log?.sleep?.bed || !log?.sleep?.wake) continue;
    const minutes = sleepDuration(log.sleep.bed, log.sleep.wake);
    if (minutes > 0) sleep[day] = { minutes, source: 'feel' };
  }
  p.sleep = sleep;

  // ── Récupération : énergie et courbatures de la prépa boxe
  const rec: Record<string, Recovery> = p.recovery ?? {};
  for (const [day, c] of Object.entries<Any>(p.boxing?.checkins ?? {})) {
    if (!rec[day]) rec[day] = { energy: c.energy, soreness: c.soreness };
  }
  p.recovery = rec;

  // ── Objectif : Road to Boxing (date du combat avec l’oncle)
  if (!p.goals.some((g: Goal) => norm(g.title) === 'road to boxing')) {
    p.goals.push({ id: 'g-boxing', title: 'Road to Boxing', description: 'Première vraie expérience de boxe avec mon oncle.', date: p.boxing?.date ?? '2026-12-22', createdAt: today });
  }

  // ── Disciplines ajoutées à la main : deviennent des sports proposés
  p.disciplines = p.disciplines ?? [];
  return p;
}
