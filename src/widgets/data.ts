/* Données des widgets : mêmes règles que l'appli, uniquement des valeurs réellement enregistrées. */
import { AppData } from '../lib/logic';
import { exercisesFor, fmtLiters, minutesOf, monthKey, monthSummary, planFor, sleepOf, sportTrend, waterGoal, waterOf, workoutsOn } from '../lib/nival';
import { dateKey, fmtDuration, parseKey } from '../lib/time';
import { MONTHS_SHORT } from '../lib/time';

export type WTheme = 'A' | 'B';

/** Même alternance que l'appli : sable les jours pairs, glacier les jours impairs. */
export function themeOf(d = new Date()): WTheme {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) % 2 === 0 ? 'A' : 'B';
}

export interface WidgetData {
  theme: WTheme;
  day: string;
  sleep: { text: string; ratio: number; quality: string } | null;
  water: { ml: number; goal: number; liters: string; goalLiters: string; pct: number };
  session: { title: string; extra?: string; rest: boolean; done: boolean; chip: string };
  month: { big: string; label: string; sessions: number; sleep: string | null; water: string | null };
  body: { weight: string; height: string; fat: string; points: number[]; first: string; last: string };
}

export function widgetData(data: AppData, now = new Date()): WidgetData {
  const day = dateKey(now);
  const sl = sleepOf(data, day);
  const target = (data.settings.sleepTargetH || 8) * 60;
  const ml = waterOf(data, day);
  const goal = waterGoal(data);
  const plan = planFor(data, now);
  const rest = plan.status === 'rest' || plan.status === 'cancel';
  const done = workoutsOn(data, day);
  const exN = exercisesFor(data, plan.groups).reduce((a, g) => a + g.list.length, 0);
  const sum = monthSummary(data, monthKey(now), now);
  const trend = sportTrend(data, now);
  const weights = data.measures.filter((m) => m.weightKg);
  const lastH = [...data.measures].reverse().find((m) => m.heightCm);
  const lastF = [...data.measures].reverse().find((m) => m.fatPct);
  const fmt = (n: number) => String(n).replace('.', ',');
  const short = (k: string) => { const d = parseKey(k); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; };
  const pts = weights.slice(-6);
  return {
    theme: themeOf(now),
    day,
    sleep: sl ? { text: fmtDuration(sl.minutes), ratio: Math.min(1, sl.minutes / target), quality: sl.quality ? `Qualité ${sl.quality}/5` : 'Cette nuit' } : null,
    water: { ml, goal, liters: fmtLiters(ml), goalLiters: fmtLiters(goal), pct: Math.round((ml / goal) * 100) },
    session: {
      title: rest ? 'Repos' : plan.groups.join(' · '),
      extra: plan.extra,
      rest,
      done: done.length > 0,
      chip: rest ? 'Récupération' : exN > 0 ? `${exN} exercice${exN > 1 ? 's' : ''}` : `${plan.groups.length} groupe${plan.groups.length > 1 ? 's' : ''}`,
    },
    month: trend !== null
      ? { big: `${trend > 0 ? '+' : ''}${trend} %`, label: 'Temps de sport vs mois dernier', sessions: sum.sessions, sleep: sum.sleep ? fmtDuration(sum.sleep.minutes) : null, water: sum.water !== null ? `${sum.water} %` : null }
      : { big: String(sum.sessions), label: sum.sessions > 1 ? 'Séances ce mois-ci' : 'Séance ce mois-ci', sessions: sum.sessions, sleep: sum.sleep ? fmtDuration(sum.sleep.minutes) : null, water: sum.water !== null ? `${sum.water} %` : null },
    body: {
      weight: weights.length ? `${fmt(weights[weights.length - 1].weightKg!)} kg` : '—',
      height: lastH ? `${fmt(lastH.heightCm!)} cm` : '—',
      fat: lastF ? `${fmt(lastF.fatPct!)} %` : '—',
      points: pts.map((m) => m.weightKg!),
      first: pts.length ? short(pts[0].date) : '',
      last: pts.length ? short(pts[pts.length - 1].date) : '',
    },
  };
}
