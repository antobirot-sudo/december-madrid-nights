/* Une journée : ses événements réels dans l’ordre, et son bilan. Rien n’est inventé : sans heure connue, l’événement va dans « Sans horaire ». */
import { AppData } from './logic';
import { WaterEntry, WorkoutEntry } from '../types';
import { canon, iconOf } from '../data/sports';
import { clockOf, dur, hm, water } from './format';
import { minutesOf, sleepOf, sportOf, waterGoal, waterOf, workoutsOn } from './nival';
import { slotState } from './routine';
import { shareOf } from './analysis';
import { addDays, atTime, dateKey, parseKey, toMin } from './time';

export type DayEvent = { id: string; time: string | null; icon: string; title: string; value: string } & ({ kind: 'wake' | 'bed'; date: string } | { kind: 'face'; slot: 'am' | 'pm' } | { kind: 'sport'; workout: WorkoutEntry } | { kind: 'water'; entry: WaterEntry });

export function dayEvents(d: AppData, key: string): DayEvent[] {
  const unit = d.settings.waterUnit ?? 'L', out: DayEvent[] = [], night = sleepOf(d, key), next = sleepOf(d, dateKey(addDays(parseKey(key), 1)));
  if (night) out.push({ id: 'wake', kind: 'wake', date: key, time: night.wake ?? null, icon: 'rise', title: night.wake ? 'Réveil' : 'Nuit', value: hm(night.minutes) });
  for (const slot of ['am', 'pm'] as const) { const s = slotState(d, key, slot), l = d.routineLog[key]; if (s.done) out.push({ id: `face-${slot}`, kind: 'face', slot, time: (slot === 'am' ? l?.amAt : l?.pmAt) ?? null, icon: 'face', title: `Routine visage, ${slot === 'am' ? 'matin' : 'soir'}`, value: s.complete ? 'Terminée' : `${s.done} sur ${s.total}` }); }
  for (const w of workoutsOn(d, key)) out.push({ id: w.id, kind: 'sport', workout: w, time: w.time ?? null, icon: iconOf(sportOf(w)), title: canon(sportOf(w)), value: dur(w.durationSec / 60) });
  for (const e of d.waterLog[key] ?? []) out.push({ id: e.id, kind: 'water', entry: e, time: clockOf(e.at), icon: 'drop', title: 'Eau', value: water(e.ml, unit === 'ml' || e.ml < 1000 ? 'ml' : 'L') });
  // un coucher avant minuit appartient encore à cette journée
  if (next?.bed && toMin(next.bed) >= 720) out.push({ id: 'bed', kind: 'bed', date: dateKey(addDays(parseKey(key), 1)), time: next.bed, icon: 'moon', title: 'Coucher', value: '' });
  return out.sort((a, b) => (a.time === null ? 1 : 0) - (b.time === null ? 1 : 0) || (a.time ?? '').localeCompare(b.time ?? ''));
}
export function dayRecap(d: AppData, key: string) {
  const ws = workoutsOn(d, key), rpe = ws.map((w) => w.rpe).filter((x): x is number => !!x), s = sleepOf(d, key);
  return { minutes: minutesOf(ws), count: ws.length, share: shareOf(d, { from: key, to: key, days: 1 }), rpe: rpe.length ? Math.round((rpe.reduce((a, b) => a + b, 0) / rpe.length) * 10) / 10 : null, sleep: s, water: waterOf(d, key), goal: waterGoal(d), am: slotState(d, key, 'am'), pm: slotState(d, key, 'pm') };
}
/** Durée réelle d’une nuit finie le matin de `key`, changements d’heure compris. Un coucher à partir de midi date de la veille. */
export function nightMinutes(key: string, bed: string, wake: string): number {
  const day = parseKey(key), from = atTime(toMin(bed) >= 720 || toMin(bed) >= toMin(wake) ? addDays(day, -1) : day, bed), to = atTime(day, wake), m = Math.round((to.getTime() - from.getTime()) / 60000);
  return m > 0 ? m : m + 1440;
}
