/* Routine visage : gestes personnels, matin et soir. */
import { AppData } from './logic';
import { RoutineDay, RoutineStep, SkinProduct, Weekday } from '../types';
import { addDays, dateKey, pad, parseKey, weekdayOf } from './time';

export const EVERY: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
export type Slot = 'am' | 'pm';
export const SLOT: Record<Slot, string> = { am: 'Matin', pm: 'Soir' };
const step = (id: string, name: string, slot: Slot): RoutineStep => ({ id, name, slot, days: EVERY, active: true });
/** Exemples de départ, tous modifiables. */
export const DEFAULT_ROUTINE: RoutineStep[] = [
  step('r-clean-am', 'Nettoyant', 'am'), step('r-moist-am', 'Crème hydratante', 'am'), step('r-spf-am', 'Protection solaire', 'am'),
  step('r-clean-pm', 'Nettoyant', 'pm'), step('r-moist-pm', 'Crème hydratante', 'pm'),
];

export interface SlotState { steps: { step: RoutineStep; done: boolean }[]; done: number; total: number; complete: boolean }
export function slotState(data: Pick<AppData, 'routine' | 'routineLog'>, key: string, slot: Slot): SlotState {
  const wd = weekdayOf(parseKey(key)), log = data.routineLog[key]?.done ?? [];
  const steps = data.routine.filter((s) => s.active && s.slot === slot && s.days.includes(wd)).map((s) => ({ step: s, done: log.includes(s.id) }));
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: steps.length, complete: steps.length > 0 && done === steps.length };
}
/** Journée après modification : le total du jour est mémorisé, donc changer la routine ne réécrit pas le passé. */
export function withSteps(data: Pick<AppData, 'routine' | 'routineLog'>, key: string, ids: string[], on: boolean): RoutineDay {
  const cur = data.routineLog[key]?.done ?? [], done = on ? [...new Set([...cur, ...ids])] : cur.filter((x) => !ids.includes(x));
  const tmp = { ...data, routineLog: { ...data.routineLog, [key]: { done } } };
  const a = slotState(tmp, key, 'am'), p = slotState(tmp, key, 'pm'), old = data.routineLog[key], now = new Date();
  // l’heure n’est connue que si la routine se termine le jour même
  const full = (x?: [number, number]) => !!x && x[1] > 0 && x[0] >= x[1], at = (x: SlotState, prev?: string, was?: [number, number]) => (!x.complete ? undefined : prev || full(was) ? prev : (key === dateKey(now) ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : undefined)), amAt = at(a, old?.amAt, old?.am), pmAt = at(p, old?.pmAt, old?.pm);
  return { done, am: [a.done, a.total], pm: [p.done, p.total], ...(amAt ? { amAt } : {}), ...(pmAt ? { pmAt } : {}) };
}
export interface Regularity { days: { key: string; am: number | null; pm: number | null }[]; am: number; pm: number; logged: number }
/** `null` : rien noté ce jour-là. Ce n’est pas compté comme un oubli certain. */
export function regularity(data: Pick<AppData, 'routineLog'>, now: Date, n: number): Regularity {
  const ratio = (x?: [number, number]) => (x && x[1] > 0 ? x[0] / x[1] : null);
  const days = Array.from({ length: n }, (_, i) => { const key = dateKey(addDays(now, i - n + 1)), l = data.routineLog[key]; return { key, am: l && l.done.length ? ratio(l.am) : null, pm: l && l.done.length ? ratio(l.pm) : null }; });
  return { days, am: days.filter((d) => d.am === 1).length, pm: days.filter((d) => d.pm === 1).length, logged: days.filter((d) => d.am !== null || d.pm !== null).length };
}

/** Reprise des anciens soins : produits et journées notés dans « Visage », puis les deux habitudes d’avant. */
export function fromSkin(products: SkinProduct[], days: Record<string, { done?: string[] }>, logs: Record<string, { habits?: Record<string, boolean> }>): { routine: RoutineStep[]; routineLog: Record<string, RoutineDay> } {
  const steps: RoutineStep[] = products.flatMap((p) => (p.slot === 'both' ? (['am', 'pm'] as const) : [p.slot]).map((slot) => ({ id: `${slot}:${p.id}`, name: p.name || 'Soin', slot, days: EVERY, active: !p.until })));
  const routine = steps.length ? steps : DEFAULT_ROUTINE.map((s) => ({ ...s, days: [...s.days] }));
  const routineLog: Record<string, RoutineDay> = {};
  for (const [k, l] of Object.entries(logs ?? {})) {
    const c = !!l?.habits?.['h-cleanse'], s = !!l?.habits?.['h-spf'];
    if (c || s) routineLog[k] = { done: [...(c ? ['r-clean-am', 'r-clean-pm'] : []), ...(s ? ['r-moist-am', 'r-spf-am'] : [])], am: [(c ? 1 : 0) + (s ? 2 : 0), 3], pm: [c ? 1 : 0, 1] };
  }
  for (const [k, d] of Object.entries(days ?? {})) {
    if (!d?.done?.length) continue;
    const of = (slot: Slot): [number, number] => { const list = steps.filter((x) => x.slot === slot); return [list.filter((x) => d.done!.includes(x.id)).length, list.length]; };
    routineLog[k] = { done: [...d.done], am: of('am'), pm: of('pm') };
  }
  return { routine, routineLog };
}
