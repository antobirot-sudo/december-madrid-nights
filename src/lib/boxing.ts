/* Moteur Road to Boxing : la séance du jour dépend du sommeil, de la forme ressentie,
   de la charge des jours précédents et de la séance muscu déjà prévue. */
import { AppData, logFor } from './logic';
import { addDays, dateKey, parseKey, sleepDuration, weekdayOf } from './time';
import { BoxSession, Focus, GOALS, QUALITIES, Quality, SESSIONS, SHADOW_THEMES, TestId, TESTS } from '../data/boxing';
import { BoxingTest } from '../types';

export interface Readiness {
  score: number; // 0–100
  label: string;
  reasons: string[];
  sleepMin: number | null;
  checked: boolean;
}

const effortOf = (data: AppData, key: string) => data.boxing.sessions.find((s) => s.date === key)?.effort ?? 0;
const focusOf = (data: AppData, key: string) => data.boxing.sessions.find((s) => s.date === key)?.focus as Focus | undefined;

export function readiness(data: AppData, d: Date): Readiness {
  const key = dateKey(d);
  const log = logFor(data, key);
  const reasons: string[] = [];
  let score = 60;
  const sleepMin = log.sleep ? sleepDuration(log.sleep.bed, log.sleep.wake) : null;
  const target = data.settings.sleepTargetH * 60;
  if (sleepMin !== null) {
    const delta = Math.max(-150, Math.min(60, sleepMin - target));
    score += Math.round(delta / 6); // −25 à +10
    if (sleepMin < target - 60) reasons.push('Nuit courte');
    else if (sleepMin >= target) reasons.push('Bonne nuit');
  } else reasons.push('Nuit pas encore notée');
  const c = data.boxing.checkins[key];
  if (c) {
    score += (c.energy - 3) * 9 - (c.soreness - 2) * 7;
    if (c.energy >= 4) reasons.push('Pleine énergie');
    if (c.energy <= 2) reasons.push('Énergie basse');
    if (c.soreness >= 4) reasons.push('Courbatures');
  }
  const y = addDays(d, -1);
  const yEffort = effortOf(data, dateKey(y));
  if (yEffort >= 8) { score -= 12; reasons.push('Grosse séance hier'); }
  const hard3 = [1, 2, 3].filter((i) => effortOf(data, dateKey(addDays(d, -i))) >= 7).length;
  if (hard3 >= 2) { score -= 8; reasons.push('2 séances dures ces 3 jours'); }
  score = Math.max(0, Math.min(100, score));
  const label = score >= 70 ? 'Prêt à pousser' : score >= 50 ? 'Correct' : score >= 35 ? 'À ménager' : 'Récupère';
  return { score, label, reasons, sleepMin, checked: !!c };
}

/** Points par qualité sur les N derniers jours (séances × effort). */
export function qualityPoints(data: AppData, d: Date, days = 14): Record<Quality, number> {
  const out = Object.fromEntries(QUALITIES.map((q) => [q.id, 0])) as Record<Quality, number>;
  const from = dateKey(addDays(d, -days + 1));
  for (const s of data.boxing.sessions) {
    if (s.date < from || s.date > dateKey(d)) continue;
    const ses = SESSIONS[s.focus as Focus];
    if (!ses) continue;
    for (const [q, w] of Object.entries(ses.q)) out[q as Quality] += (w ?? 0) * s.effort;
  }
  return out;
}

export interface DayPlan {
  session: BoxSession;
  why: string;
  themes: string[];
  ready: Readiness;
}

export function boxingPlan(data: AppData, d: Date): DayPlan {
  const ready = readiness(data, d);
  const todayKey = dateKey(d);
  const doneToday = data.workouts.find((w) => w.date === todayKey && w.status !== 'rest');
  const yMuscuHard = data.workouts.some((w) => w.date === dateKey(addDays(d, -1)) && w.status !== 'rest' && (w.rpe ?? 0) >= 7);
  const yFocus = focusOf(data, dateKey(addDays(d, -1)));
  const yHard = effortOf(data, dateKey(addDays(d, -1))) >= 7 || yMuscuHard;
  let focus: Focus;
  let why: string;
  if (weekdayOf(d) === 2) { focus = 'recup'; why = 'Mercredi, c’est ton jour de repos.'; }
  else if (ready.score < 35) { focus = 'recup'; why = 'Ton corps a besoin de récupérer aujourd’hui.'; }
  else if (doneToday) {
    focus = ready.score < 50 ? 'recup' : 'complement';
    why = ready.score < 50 ? `Forme moyenne : tu as déjà fait « ${doneToday.title} », la boxe reste légère.` : `Tu as déjà fait « ${doneToday.title} » aujourd’hui : la boxe vient en complément.`;
  } else if (ready.score < 60 || yHard) {
    focus = 'technique';
    why = yHard ? 'Séance dure hier : on travaille la technique sans se cramer.' : 'Forme correcte : technique et agilité, intensité modérée.';
  } else {
    // la qualité la moins travaillée ces 14 jours, sans refaire le thème d'hier
    const pts = qualityPoints(data, d);
    const options: Focus[] = ['explosif', 'cardio', 'vitesse', 'force'];
    const scoreOf = (f: Focus) => Object.entries(SESSIONS[f].q).reduce((a, [q, w]) => a + pts[q as Quality] / (w ?? 1), 0) / Object.keys(SESSIONS[f].q).length;
    focus = options.filter((f) => f !== yFocus).sort((a, b) => scoreOf(a) - scoreOf(b))[0];
    why = 'Tu es en forme : on attaque ta qualité la moins travaillée ces deux dernières semaines.';
  }
  const doy = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000);
  const themes = Array.from({ length: 6 }, (_, i) => SHADOW_THEMES[(doy + i) % SHADOW_THEMES.length]);
  return { session: SESSIONS[focus], why, themes, ready };
}

export function daysToFight(data: AppData, d: Date) {
  const t = parseKey(data.boxing.date).getTime();
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(0, Math.round((t - today) / 86400000));
}

export function testHistory(data: AppData, id: TestId): BoxingTest[] {
  return data.boxing.tests.filter((t) => t.id === id).sort((a, b) => a.date.localeCompare(b.date));
}

export function bestOf(data: AppData, id: TestId): number | null {
  const h = testHistory(data, id);
  if (!h.length) return null;
  const better = TESTS.find((t) => t.id === id)!.better;
  return h.reduce((m, t) => (better === 'up' ? Math.max(m, t.value) : Math.min(m, t.value)), h[0].value);
}

export function goalsProgress(data: AppData) {
  return GOALS.map((g) => {
    const h = testHistory(data, g.test);
    const base = h[0]?.value ?? null;
    const best = bestOf(data, g.test);
    const target = base !== null ? g.target(base) : null;
    const t = TESTS.find((x) => x.id === g.test)!;
    let ratio = 0;
    if (base !== null && best !== null && target !== null && target !== base) ratio = Math.max(0, Math.min(1, (best - base) / (target - base)));
    if (base !== null && best !== null && target !== null && ((t.better === 'up' && best >= target) || (t.better === 'down' && best <= target))) ratio = 1;
    return { ...g, unit: t.unit, base, best, target, ratio };
  });
}

export function sessionsCount(data: AppData) {
  return data.boxing.sessions.filter((s) => s.focus !== 'recup').length;
}
