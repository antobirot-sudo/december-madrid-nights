/* Synchronisation des stats depuis le Google Sheet « Tracking habitudes ».
   Lecture seule, via l’export CSV de Google (le Sheet doit être partagé « Tous les utilisateurs disposant du lien : lecteur »).
   Les habitudes restent dans l’appli ; le Sheet est la source des notes et des créneaux. */
import { addDays, dateKey, parseKey } from './time';

export interface SheetRow {
  date: string;
  homework: number;
  business: number;
  scroll: number;
  videos: number;
  score: number;
}

export const DEFAULT_SHEET_ID = '1EEBbNvox9_lnUJ0rvIwWfR5Nb_DZhsm_wlal8exJW3A';
export const DEFAULT_SHEET_TAB = 'tableau prod. 1/2 heure';
/** Première journée du tableau (lundi 27 avril 2026) : point de départ pour retrouver les dates. */
export const SHEET_START = '2026-04-27';

export const csvUrl = (id: string, tab: string) =>
  `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(tab)}`;
export const editUrl = (id: string) => `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit`;

/** Lecteur CSV (guillemets, virgules et retours à la ligne dans les cellules). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** « 1h 55min », « 2h30 », « 45 min », « 0 mmin », « 2h 06 » → minutes. null si ce n’est pas une durée. */
export function parseDuration(raw: string): number | null {
  const s = raw.toLowerCase().replace(/m+in+/g, 'min').trim();
  if (!s) return null;
  const h = s.match(/(\d+)\s*h\s*(\d+)?/);
  if (h) return Number(h[1]) * 60 + (h[2] ? Number(h[2]) : 0);
  const m = s.match(/^(\d+)\s*(min)?$/);
  return m ? Number(m[1]) : null;
}

const WD: Record<string, number> = { lundi: 0, mardi: 1, mercredi: 2, jeudi: 3, jueid: 3, vendredi: 4, samedi: 5, dimanche: 6 };

/** « lundi 27 », « Lundi 1er », « jeudi 30 » → { jour de la semaine, quantième } */
export function parseDayLabel(raw: string): { wd: number; n: number } | null {
  const m = raw.toLowerCase().trim().match(/^([a-zéû]+)\s+(\d{1,2})/);
  if (!m || WD[m[1]] === undefined) return null;
  return { wd: WD[m[1]], n: Number(m[2]) };
}

/**
 * Transforme le tableau en journées datées. Les lignes n’ont pas de mois :
 * on avance dans le calendrier jusqu’au premier jour qui a le bon quantième et le bon jour de la semaine.
 */
export function rowsFromTable(table: string[][], start = SHEET_START, today = new Date()): SheetRow[] {
  const out: SheetRow[] = [];
  let cursor = addDays(parseKey(start), -1);
  const limit = dateKey(today);
  for (const r of table) {
    // repère la cellule « jour » puis les 5 cellules suivantes (devoirs, business, scroll, vidéos, %)
    const idx = r.findIndex((c) => parseDayLabel(c) !== null);
    if (idx < 0) continue;
    const label = parseDayLabel(r[idx])!;
    const [hw, bz, sc, vd, pct] = r.slice(idx + 1, idx + 6);
    const score = Number(String(pct ?? '').replace('%', '').replace(',', '.').trim());
    const vals = [hw, bz, sc, vd].map((v) => parseDuration(v ?? ''));
    if (!pct || !isFinite(score) || score <= 0 || vals.some((v) => v === null)) continue;
    let d = addDays(cursor, 1);
    let found = false;
    for (let k = 0; k < 200; k++) {
      if (d.getDate() === label.n && (d.getDay() + 6) % 7 === label.wd) { found = true; break; }
      d = addDays(d, 1);
    }
    if (!found) continue;
    const key = dateKey(d);
    if (key > limit) break;
    cursor = d;
    // une note saisie en fraction (0,82) devient 82
    const s = score <= 1 ? Math.round(score * 100) : Math.round(score);
    out.push({ date: key, homework: vals[0]!, business: vals[1]!, scroll: vals[2]!, videos: vals[3]!, score: s });
  }
  return out;
}

export async function fetchSheet(id: string, tab: string): Promise<SheetRow[]> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(`${csvUrl(id, tab)}&_=${Date.now()}`, { signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok || text.trimStart().startsWith('<')) {
      throw new Error('Sheet inaccessible : partage-le avec « Tous les utilisateurs disposant du lien » (lecteur).');
    }
    const rows = rowsFromTable(parseCsv(text));
    if (!rows.length) throw new Error(`Aucune journée trouvée dans l’onglet « ${tab} ».`);
    return rows;
  } finally {
    clearTimeout(t);
  }
}
