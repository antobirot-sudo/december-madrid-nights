/* Aperçu web : même contrat que db.ts, sur le stockage du navigateur. */
import { dateKey } from './time';

export interface Snapshot { day: string; at: string }
const SNAP = 'nival-snap:';
export async function readState(key: string) { return localStorage.getItem(key); }
export async function writeState(key: string, value: string) {
  const day = dateKey(new Date()), cur = localStorage.getItem(key);
  if (cur && !localStorage.getItem(SNAP + day)) localStorage.setItem(SNAP + day, cur);
  localStorage.setItem(key, value);
}
export async function listSnapshots(): Promise<Snapshot[]> { return Object.keys(localStorage).filter((k) => k.startsWith(SNAP)).map((k) => ({ day: k.slice(SNAP.length), at: k.slice(SNAP.length) })).sort((a, b) => b.day.localeCompare(a.day)); }
export async function readSnapshot(day: string) { return localStorage.getItem(SNAP + day); }
export async function wipe() { localStorage.clear(); }
