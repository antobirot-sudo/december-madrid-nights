import { ADVENT } from '../data/advent';
import { AppData, adventDay, fillName, habitsFor, resolveMode, stepsFor } from './logic';
import { addDays, atTime, dateKey, toMin, weekdayOf } from './time';

export interface PlannedNotif {
  key: string; // identifiant stable : date-étape
  date: Date;
  title: string;
  body: string;
  data: { stepId?: string; habitId?: string; day: string };
}

export const HORIZON_DAYS = 14;

/** Pendant les cours (jours de semaine hors mode week-end) : silence. */
export function inSchoolQuiet(data: AppData, d: Date, hhmm: string): boolean {
  const st = data.settings;
  if (!st.quietDuringSchool) return false;
  if (weekdayOf(d) > 4) return false;
  if (resolveMode(st, d) === 'weekend') return false;
  const t = toMin(hhmm);
  return t >= toMin(st.schoolStart) && t < toMin(st.schoolEnd);
}

/**
 * Construit la liste exacte des notifications des prochains jours.
 * Recalculée à chaque modification : mode, horaires, reports, matin chargé, séance remplacée…
 */
export function buildPlan(data: AppData, now: Date, horizon = HORIZON_DAYS, cap = 400): PlannedNotif[] {
  const out: PlannedNotif[] = [];
  const name = data.settings.name;
  for (let i = 0; i < horizon; i++) {
    const day = addDays(now, i);
    const key = dateKey(day);
    for (const s of stepsFor(data, day)) {
      if (!s.notify || s.done) continue;
      if (inSchoolQuiet(data, day, s.time)) continue;
      const when = atTime(day, s.time);
      if (when.getTime() <= now.getTime() + 5000) continue;
      out.push({
        key: `${key}_${s.id}`,
        date: when,
        title: `${s.title} · ${s.time}`,
        body: fillName(s.message || s.desc, name),
        data: { stepId: s.id, day: key },
      });
    }
    // photo visage du dimanche (même lumière, même angle)
    if (data.face?.weeklyReminder && weekdayOf(day) === 6) {
      const when = atTime(day, '10:30');
      if (when.getTime() > now.getTime() + 5000) out.push({ key: `${key}_face-photo`, date: when, title: 'Photo visage de la semaine', body: 'Même endroit, même lumière, de face. 10 secondes.', data: { day: key } });
    }
    // la veille à 20:00 : le défi de l'Avent du lendemain, pour s'organiser
    const nextChallenge = adventDay(addDays(day, 1)) !== null ? ADVENT.find((c) => c.day === adventDay(addDays(day, 1))) : undefined;
    if (nextChallenge && !data.advent[nextChallenge.day]) {
      const when = atTime(day, '20:00');
      const body = nextChallenge.eve
        ? `Couche-toi à ${nextChallenge.eve.bed}, réveil à ${nextChallenge.eve.wake}. Mets ton alarme et prépare tes affaires maintenant. ${nextChallenge.desc}`
        : nextChallenge.desc;
      if (when.getTime() > now.getTime() + 5000) out.push({ key: `${key}_advent-next`, date: when, title: `Défi de demain · ${nextChallenge.title}`, body, data: { day: key } });
      if (nextChallenge.eve) {
        const [h, m] = nextChallenge.eve.bed.split(':').map(Number);
        const t = h * 60 + m - 30;
        const bedWarn = atTime(day, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
        if (bedWarn.getTime() > now.getTime() + 5000) out.push({ key: `${key}_advent-bed`, date: bedWarn, title: `Au lit dans 30 min`, body: `Demain : ${nextChallenge.title}, réveil à ${nextChallenge.eve.wake}. Alarme réglée ?`, data: { day: key } });
      }
    }
    for (const h of habitsFor(data, day)) {
      if (!h.reminder) continue;
      if (inSchoolQuiet(data, day, h.reminderTime)) continue;
      const when = atTime(day, h.reminderTime);
      if (when.getTime() <= now.getTime() + 5000) continue;
      out.push({ key: `${key}_${h.id}`, date: when, title: 'Habitude', body: h.title, data: { habitId: h.id, day: key } });
    }
  }
  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out.slice(0, cap);
}
