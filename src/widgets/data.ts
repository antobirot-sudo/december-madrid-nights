/* Données des widgets : uniquement des valeurs réellement enregistrées. */
import { AppData } from '../lib/logic';
import { marks, showValue } from '../lib/analysis';
import { favContainer, hm, plural, shortDay, water } from '../lib/format';
import { minutesOf, sleepOf, waterGoal, waterOf, weekDates, workoutsOn } from '../lib/nival';
import { slotState } from '../lib/routine';
import { dateKey, longDate, toMin } from '../lib/time';

export interface WidgetData {
  date: string;
  week: { text: string; caption: string; parts: number[]; goal: number | null };
  sleep: { text: string; sub: string; bed: number; wake: number } | null;
  water: { text: string; ratio: number; sub: string; add: number };
  face: { am: [number, number]; pm: [number, number] };
  marks: { name: string; value: string; text: string; up: boolean }[];
}
export function widgetData(d: AppData, now = new Date()): WidgetData {
  const day = dateKey(now), s = sleepOf(d, day), ml = waterOf(d, day), goal = waterGoal(d), unit = d.settings.waterUnit ?? 'L', full = goal ?? Math.max(2000, Math.ceil(ml / 2000) * 2000);
  const list = weekDates(now, d.settings.weekStart ?? 0).flatMap((x) => workoutsOn(d, dateKey(x)).slice().reverse()), am = slotState(d, day, 'am'), pm = slotState(d, day, 'pm');
  return {
    date: longDate(now),
    week: { text: hm(minutesOf(list)), caption: list.length ? plural(list.length, 'activité') : 'Aucune activité', parts: list.map((w) => w.durationSec / 60), goal: d.settings.weekGoalMin ?? null },
    sleep: s ? { text: hm(s.minutes), sub: s.bed && s.wake ? `${s.bed} – ${s.wake}` : 'Cette nuit', bed: s.bed ? toMin(s.bed) : -1, wake: s.wake ? toMin(s.wake) : -1 } : null,
    water: { text: water(ml, unit), ratio: Math.min(1, ml / full), sub: goal ? `sur ${water(goal, unit)}` : 'Aujourd’hui', add: favContainer(d).ml },
    face: { am: [am.done, am.total], pm: [pm.done, pm.total] },
    marks: marks(d).filter((m) => m.last).slice(0, 4).map((m) => ({ name: m.def.name, value: showValue(m.def, m.last!), text: m.change ? m.change.lines.join(' · ') : `Le ${shortDay(m.last!.date)}`, up: m.change?.trend === 'up' })),
  };
}
