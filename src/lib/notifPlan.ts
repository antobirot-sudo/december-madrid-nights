/* Rappels facultatifs : tous créés et réglés par l’utilisateur. */
import { AppData } from './logic';
import { workoutsOn } from './nival';
import { addDays, atTime, dateKey, weekdayOf } from './time';

export interface PlannedNotif { key: string; date: Date; title: string; body: string; data: { day: string; uri?: string } }
export const HORIZON_DAYS = 14;

export function buildPlan(data: AppData, now: Date, horizon = HORIZON_DAYS, cap = 400): PlannedNotif[] {
  const out: PlannedNotif[] = [], st = data.settings, future = (d: Date) => d.getTime() > now.getTime() + 5000;
  for (let i = 0; i < horizon; i++) {
    const day = addDays(now, i), key = dateKey(day);
    if (st.sessionReminder) {
      const when = atTime(day, st.sessionReminderTime ?? '20:30');
      // aujourd’hui, inutile de rappeler ce qui est déjà noté
      if (future(when) && !workoutsOn(data, key).length) out.push({ key: `${key}_session`, date: when, title: 'Du sport aujourd’hui ?', body: 'Dix secondes pour le noter.', data: { day: key, uri: 'nival://ajouter' } });
    }
    for (const r of data.reminders ?? []) {
      if (!r.enabled || !r.days.includes(weekdayOf(day))) continue;
      const when = atTime(day, r.time);
      if (future(when)) out.push({ key: `${key}_rem-${r.id}`, date: when, title: 'NIVAL', body: r.title, data: { day: key } });
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, cap);
}
