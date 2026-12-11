import { Weekday } from '../types';

export const pad = (n: number) => String(n).padStart(2, '0');

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fromMin(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

export const addMin = (hhmm: string, delta: number) => fromMin(toMin(hhmm) + delta);

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

export const weekdayOf = (d: Date) => (((d.getDay() + 6) % 7) as Weekday);

export function atTime(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
}

export const nowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

/** Durée entre coucher et réveil, en minutes (gère minuit). */
export function sleepDuration(bed: string, wake: string): number {
  let d = toMin(wake) - toMin(bed);
  if (d <= 0) d += 1440;
  return d;
}

export function fmtDuration(min: number): string {
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h} h ${pad(m)}` : `${h} h`;
}

export const DAY_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const DAY_NAME = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function longDate(d: Date): string {
  return `${DAY_NAME[weekdayOf(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function daysUntilChristmas(now: Date): number {
  let xmas = new Date(now.getFullYear(), 11, 25);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (today > xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
  return Math.round((xmas.getTime() - today.getTime()) / 86400000);
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'inconnu';
  } catch {
    return 'inconnu';
  }
}

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
