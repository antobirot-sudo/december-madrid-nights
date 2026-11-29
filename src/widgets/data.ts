/* Données calculées pour les widgets de l’écran d’accueil (mêmes règles que l’appli). */
import { ADVENT, DIFF_LABEL, POINTS } from '../data/advent';
import { AppData, adventDay, greeting, habitsFor, logFor, momentOf, nextAction, pointsBalance, recordOf, sceneOfMoment, sportFor, stepsFor } from '../lib/logic';
import { addDays, dateKey, daysUntilChristmas, longDate } from '../lib/time';

export interface WidgetData {
  day: string;
  dateLabel: string;
  hello: string;
  line: string;
  xmas: number;
  scene: 'dawn' | 'plaza' | 'evening' | 'night';
  next: { time: string; title: string; desc: string } | null;
  upcoming: { id: string; time: string; title: string; done: boolean }[];
  steps: { done: number; total: number };
  habits: { id: string; title: string; icon: string; done: boolean }[];
  score: number | null;
  scoreLabel: string;
  sport: string;
  advent: { day: number; title: string; desc: string; diff: string; points: number; done: boolean } | null;
  balance: number;
  daysToAdvent: number;
}

export function widgetData(data: AppData, now = new Date()): WidgetData {
  const key = dateKey(now);
  const steps = stepsFor(data, now);
  const next = nextAction(steps, now);
  const log = logFor(data, key);
  const habits = habitsFor(data, now);
  const today = recordOf(data, key);
  const yesterday = recordOf(data, dateKey(addDays(now, -1)));
  const sport = sportFor(data, now);
  const aDay = adventDay(now);
  const c = aDay ? ADVENT.find((x) => x.day === aDay)! : null;
  const g = greeting(data.settings.name, now);
  const nextIdx = next ? steps.findIndex((s) => s.id === next.id) : steps.length;
  return {
    day: key,
    dateLabel: longDate(now),
    hello: g.hello,
    line: g.line,
    xmas: daysUntilChristmas(now),
    scene: sceneOfMoment(momentOf(now)),
    next: next ? { time: next.time, title: next.title, desc: next.desc } : null,
    upcoming: steps.slice(Math.max(0, nextIdx), Math.max(0, nextIdx) + 6).map((s) => ({ id: s.id, time: s.time, title: s.title, done: s.done })),
    steps: { done: steps.filter((s) => s.done).length, total: steps.length },
    habits: habits.map((h) => ({ id: h.id, title: h.title, icon: h.icon, done: !!log.habits[h.id] })),
    score: today?.score ?? yesterday?.score ?? null,
    scoreLabel: today ? 'Note du jour' : 'Note d’hier',
    sport: sport.session ? `${sport.session.title} · ${sport.session.durationMin} min` : 'Repos',
    advent: c ? { day: c.day, title: c.title, desc: c.desc, diff: DIFF_LABEL[c.diff], points: POINTS[c.diff], done: !!data.advent[c.day] } : null,
    balance: pointsBalance(data).balance,
    daysToAdvent: now.getMonth() < 11 ? Math.ceil((new Date(now.getFullYear(), 11, 1).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000) : 0,
  };
}
