/* Écriture des valeurs, identique partout. */
import { AppData } from './logic';
import { DAY_NAME, MONTHS, MONTHS_SHORT, addDays, dateKey, pad, parseKey, weekdayOf } from './time';
import { WaterContainer } from '../types';

/** 45 → « 45 min », 65 → « 1 h 05 », 60 → « 1 h » */
export function dur(min: number) { const m = Math.round(min); return m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)}` : `${m / 60} h`; }
/** Toujours en heures : 8 h 30, 0 h 45 */
export const hm = (min: number) => `${Math.floor(Math.round(min) / 60)} h ${pad(Math.round(min) % 60)}`;
export const water = (ml: number, unit: 'L' | 'ml' = 'L') => (unit === 'ml' ? `${Math.round(ml)} ml` : `${(ml / 1000).toFixed(2).replace('.', ',')} L`);
export const signedDur = (min: number) => `${min > 0 ? '+' : '−'}${dur(Math.abs(min))}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
export function dayLabel(key: string, now = new Date()) {
  const d = parseKey(key), t = dateKey(now);
  if (key === t) return 'Aujourd’hui';
  if (key === dateKey(addDays(now, -1))) return 'Hier';
  if (key > dateKey(addDays(now, -7)) && key < t) return DAY_NAME[weekdayOf(d)];
  return `${DAY_NAME[weekdayOf(d)]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}${d.getFullYear() !== now.getFullYear() && key < dateKey(addDays(now, -300)) ? ` ${d.getFullYear()}` : ''}`;
}
export const shortDay = (key: string) => { const d = parseKey(key); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; };
export const fullDay = (key: string) => { const d = parseKey(key); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
export const clockOf = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** Contenant du bouton principal. */
export function favContainer(d: Pick<AppData, 'containers' | 'settings'>): WaterContainer { return d.containers.find((c) => c.id === d.settings.favContainer) ?? d.containers.find((c) => c.ml === 250) ?? d.containers[0] ?? { id: 'c250', label: 'Verre', ml: 250 }; }
