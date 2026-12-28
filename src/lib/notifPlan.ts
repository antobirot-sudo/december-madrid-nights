/* Notifications NIVAL : rappel de séance (facultatif) et défis de l’Avent la veille. */
import { ADVENT } from '../data/advent';
import { AppData, adventDay } from './logic';
import { planFor, planTitle, workoutsOn } from './nival';
import { addDays, atTime, dateKey, weekdayOf } from './time';

export interface PlannedNotif {
  key: string;
  date: Date;
  title: string;
  body: string;
  data: { day: string };
}

export const HORIZON_DAYS = 14;

export function buildPlan(data: AppData, now: Date, horizon = HORIZON_DAYS, cap = 400): PlannedNotif[] {
  const out: PlannedNotif[] = [];
  const st = data.settings;
  const future = (d: Date) => d.getTime() > now.getTime() + 5000;
  for (let i = 0; i < horizon; i++) {
    const day = addDays(now, i);
    const key = dateKey(day);
    if (st.sessionReminder) {
      const p = planFor(data, day);
      const when = atTime(day, st.sessionReminderTime ?? '17:30');
      if ((p.status === 'planned' || p.status === 'light' || p.status === 'replace') && !workoutsOn(data, key).length && future(when)) {
        out.push({ key: `${key}_session`, date: when, title: `Séance du jour · ${planTitle(p)}`, body: p.status === 'light' ? 'Version allégée aujourd’hui. Ouvre ta séance quand tu es prêt.' : 'Ouvre « Voir ma séance » pour tes exercices et tes charges.', data: { day: key } });
      }
    }
    for (const r of data.reminders ?? []) {
      if (!r.enabled || !r.days.includes(weekdayOf(day))) continue;
      const when = atTime(day, r.time);
      if (future(when)) out.push({ key: `${key}_rem-${r.id}`, date: when, title: 'NIVAL', body: r.title, data: { day: key } });
    }
    if (st.adventReminder !== false) {
      const nd = adventDay(addDays(day, 1));
      const next = nd !== null ? ADVENT.find((c) => c.day === nd) : undefined;
      if (next && !data.advent[next.day]) {
        const when = atTime(day, '20:00');
        const body = next.eve ? `Couche-toi à ${next.eve.bed}, réveil à ${next.eve.wake}. Mets ton alarme maintenant. ${next.desc}` : next.desc;
        if (future(when)) out.push({ key: `${key}_advent-next`, date: when, title: `Défi de demain · ${next.title}`, body, data: { day: key } });
        if (next.eve) {
          const [h, m] = next.eve.bed.split(':').map(Number);
          const t = h * 60 + m - 30;
          const warn = atTime(day, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
          if (future(warn)) out.push({ key: `${key}_advent-bed`, date: warn, title: 'Au lit dans 30 min', body: `Demain : ${next.title}, réveil à ${next.eve.wake}. Alarme réglée ?`, data: { day: key } });
        }
      }
    }
  }
  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out.slice(0, cap);
}
