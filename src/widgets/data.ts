/* Données des widgets : mêmes règles que l’appli, uniquement des valeurs réellement enregistrées. */
import { AppData } from '../lib/logic';
import { TimerState, clock, elapsed, finished, phaseAt, remaining } from '../lib/timerLogic';
import { benchmark, lastDays, showValue } from '../lib/analysis';
import { minutesOf, planFor, planTitle, sleepOf, waterGoal, waterOf, weekDates, workoutsOn } from '../lib/nival';
import { dateKey, fmtDuration, longDate, pad } from '../lib/time';

export interface WidgetData {
  day: string; dateText: string; weekText: string; energy: number | null;
  sleep: { text: string; ratio: number; quality: string } | null;
  water: { ml: number; goal: number; liters: string; pct: number };
  session: { title: string; extra?: string; rest: boolean; done: boolean; chip: string; doneText: string };
  marks: { name: string; value: string; text: string }[];
  timer: { big: string; sub: string; ratio: number } | null;
}
export function widgetData(data: AppData, now = new Date(), timer: TimerState | null = null): WidgetData {
  const day = dateKey(now), sl = sleepOf(data, day), ml = waterOf(data, day), goal = waterGoal(data), plan = planFor(data, now), rest = plan.status === 'rest' || plan.status === 'cancel', done = workoutsOn(data, day);
  const week = weekDates(now).flatMap((d) => workoutsOn(data, dateKey(d))), t = now.getTime();
  let tm: WidgetData['timer'] = null;
  if (timer && !finished(timer, t)) {
    const end = new Date(timer.startedAt + timer.total), paused = timer.pausedAt !== null;
    // un widget ne peut pas décompter : il affiche l’heure de fin, exacte
    if (timer.kind === 'stopwatch') tm = { big: clock(Math.floor(elapsed(timer, t) / 1000)), sub: paused ? 'en pause' : 'chrono en cours', ratio: 1 };
    else tm = paused ? { big: clock(remaining(timer, t) / 1000), sub: 'en pause', ratio: remaining(timer, t) / timer.total } : { big: `${pad(end.getHours())}:${pad(end.getMinutes())}`, sub: timer.phases.length > 1 ? `fin · ${phaseAt(timer, t).phase.label}` : 'heure de fin', ratio: remaining(timer, t) / timer.total };
  }
  return {
    day, dateText: longDate(now), weekText: week.length ? `${week.length} · ${fmtDuration(minutesOf(week))}` : '0', energy: data.recovery[day]?.energy ?? null,
    sleep: sl ? { text: fmtDuration(sl.minutes), ratio: Math.min(1, sl.minutes / ((data.settings.sleepTargetH || 8) * 60)), quality: sl.quality ? `Qualité ${sl.quality}/5` : 'Cette nuit' } : null,
    water: { ml, goal, liters: `${(ml / 1000).toFixed(2).replace('.', ',').replace(/0$/, '')} L`, pct: Math.round((ml / goal) * 100) },
    session: { title: done.length ? done.map((w) => w.title).join(' + ') : planTitle(plan), extra: done.length ? undefined : plan.extra, rest, done: done.length > 0, chip: rest ? 'Jour de repos' : 'Prévu au programme', doneText: fmtDuration(minutesOf(done)) },
    marks: data.recordDefs.map((d) => benchmark(data, d, lastDays(now, 30))).filter((b) => b.last).sort((a, b) => Number(b.trend === 'up') - Number(a.trend === 'up') || b.last!.date.localeCompare(a.last!.date)).slice(0, 4).map((b) => ({ name: b.def.name, value: showValue(b.def, b.last!), text: b.n > 1 ? b.text : 'Dernière mesure' })),
    timer: tm,
  };
}
