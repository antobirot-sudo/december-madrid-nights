/* Export et import. L’import fusionne : il complète, il n’écrase jamais une donnée déjà présente. */
import { AppData } from './logic';
import { HealthNote } from '../types';
import { showValue } from './analysis';
import { sleepOf, sportOf } from './nival';
import { canon } from '../data/sports';

export interface ExportFile { app: 'NIVAL'; format: 1; exportedAt: string; data: AppData; healthNotes?: HealthNote[] }
export const toJson = (data: AppData, healthNotes: HealthNote[], at = new Date()): string => {
  // l’adresse et la clé de l’ancien serveur ECHO ne sortent pas du téléphone
  const { url: _u, key: _k, ...settings } = data.echo?.settings ?? {};
  return JSON.stringify({ app: 'NIVAL', format: 1, exportedAt: at.toISOString(), data: { ...data, echo: { ...data.echo, settings: settings as AppData['echo']['settings'] } }, healthNotes } satisfies ExportFile);
};

/** Une valeur qui commence par = + - @ pourrait être lue comme une formule par un tableur : on la neutralise. */
const cell = (v: unknown) => { if (v === undefined || v === null) return ''; let s = String(v); if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = `'${s}`; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (head: string[], rows: unknown[][]) => '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\n');

export function toCsv(d: AppData): Record<string, string> {
  const days = [...new Set([...Object.keys(d.sleep), ...Object.keys(d.hydration), ...Object.keys(d.recovery)])].sort();
  return {
    seances: csv(['date', 'sport', 'minutes', 'effort', 'muscles', 'sensations', 'distance_km', 'note'], [...d.workouts].filter((w) => w.status !== 'rest').sort((a, b) => a.date.localeCompare(b.date)).map((w) => [w.date, canon(sportOf(w)), Math.round(w.durationSec / 60), w.rpe, (w.muscles ?? []).join(' / '), w.feeling, w.details?.distanceKm ?? (w.details?.distanceM ? w.details.distanceM / 1000 : ''), w.notes])),
    jours: csv(['date', 'sommeil_min', 'qualite', 'coucher', 'reveil', 'eau_ml', 'energie', 'fatigue', 'courbatures', 'stress', 'motivation'], days.map((k) => { const s = sleepOf(d, k), r = d.recovery[k]; return [k, s?.minutes, s?.quality, s?.bed, s?.wake, d.hydration[k], r?.energy, r?.fatigue, r?.soreness, r?.stress, r?.motivation]; })),
    reperes: csv(['date', 'exercice', 'valeur', 'repetitions', 'unite', 'lisible', 'note'], [...d.recordEntries].sort((a, b) => a.date.localeCompare(b.date)).map((e) => { const def = d.recordDefs.find((x) => x.id === e.recId); return [e.date, def?.name, e.value, e.reps, def?.unit, def ? showValue(def, e) : '', e.note]; })),
  };
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
export interface ImportResult { ok: boolean; error?: string; added: number; patch?: Partial<AppData>; notes?: HealthNote[] }

/** Accepte un export NIVAL, ou le stockage brut des versions précédentes ({ state, version }). */
export function readImport(text: string, cur: AppData, migrate: (state: any, version: number) => any): ImportResult {
  let raw: any;
  try { raw = JSON.parse(text); } catch { return { ok: false, added: 0, error: 'Ce fichier n’est pas un export NIVAL lisible.' }; }
  let inc: any, notes: HealthNote[] = [];
  if (isObj(raw) && raw.app === 'NIVAL' && isObj(raw.data)) { inc = raw.data; notes = Array.isArray(raw.healthNotes) ? raw.healthNotes.filter((n: any) => isObj(n) && typeof n.id === 'string' && typeof n.text === 'string' && typeof n.date === 'string') : []; }
  else if (isObj(raw) && isObj(raw.state)) inc = migrate(raw.state, Number(raw.version) || 1);
  else return { ok: false, added: 0, error: 'Ce fichier ne vient pas de NIVAL.' };
  if (!Array.isArray(inc.workouts) || !isObj(inc.settings)) return { ok: false, added: 0, error: 'Le fichier est incomplet : séances ou réglages absents.' };
  const patch: any = {}; let added = 0;
  const LISTS = ['workouts', 'recordDefs', 'recordEntries', 'goals', 'measures', 'meals', 'reminders', 'experiments', 'redemptions', 'rewards', 'containers'];
  const MAPS = ['sleep', 'hydration', 'waterLog', 'recovery', 'reports', 'overrides', 'groupEx', 'advent', 'adventOpened', 'logs', 'journal', 'routineLog'];
  const sig = (k: string, x: any) => (k === 'workouts' ? `${x.date}|${x.title}|${x.durationSec}` : k === 'recordEntries' ? `${x.recId}|${x.date}|${x.value}|${x.reps ?? ''}` : null);
  // mêmes repères sous deux identifiants : on rattache les valeurs importées au repère existant
  const remap: Record<string, string> = {};
  for (const r of Array.isArray(inc.recordDefs) ? inc.recordDefs : []) { const same = cur.recordDefs.find((x) => x.id !== r?.id && x.name.trim().toLowerCase() === String(r?.name).trim().toLowerCase() && x.unit === r?.unit); if (same) remap[r.id] = same.id; }
  for (const k of LISTS) {
    const have: any[] = (cur as any)[k] ?? [], src: any[] = Array.isArray(inc[k]) ? inc[k] : [];
    const ids = new Set(have.map((x) => x.id)), sigs = new Set(have.map((x) => sig(k, x)).filter(Boolean)), next = [...have];
    for (let x of src) {
      if (!isObj(x) || typeof x.id !== 'string') continue;
      if (k === 'recordDefs' && remap[x.id]) continue;
      if (k === 'recordEntries' && remap[x.recId]) x = { ...x, recId: remap[x.recId] };
      const s = sig(k, x); if (ids.has(x.id) || (s && sigs.has(s))) continue;
      ids.add(x.id); if (s) sigs.add(s); next.push(x); added++;
    }
    if (next.length !== have.length) patch[k] = next;
  }
  for (const k of MAPS) { const have = (cur as any)[k] ?? {}, src = isObj(inc[k]) ? inc[k] : {}; const fresh = Object.keys(src).filter((x) => have[x] === undefined && x !== '__proto__'); if (fresh.length) { patch[k] = { ...have, ...Object.fromEntries(fresh.map((x) => [x, src[x]])) }; if (k !== 'waterLog' && k !== 'adventOpened') added += fresh.length; } }
  if (isObj(inc.skin)) { const p = cur.skin.products, ids = new Set(p.map((x) => x.id)); const np = (inc.skin.products ?? []).filter((x: any) => isObj(x) && !ids.has(x.id)); const days = { ...(inc.skin.days ?? {}), ...cur.skin.days }; patch.skin = { products: [...p, ...np], days }; added += np.length; }
  if (Array.isArray(inc.routine)) { const key = (x: any) => `${x.slot}|${String(x.name).trim().toLowerCase()}`, have = new Set(cur.routine.flatMap((x) => [x.id, key(x)])); const nr = inc.routine.filter((x: any) => isObj(x) && typeof x.id === 'string' && !have.has(x.id) && !have.has(key(x))); if (nr.length) { patch.routine = [...cur.routine, ...nr]; added += nr.length; } }
  if (isObj(inc.echo) && Array.isArray(inc.echo.memories)) { const ids = new Set(cur.echo.memories.map((m) => m.id)); const nm = inc.echo.memories.filter((m: any) => isObj(m) && !ids.has(m.id)); if (nm.length) { patch.echo = { ...cur.echo, memories: [...cur.echo.memories, ...nm] }; added += nm.length; } }
  if (Array.isArray(inc.disciplines)) patch.disciplines = [...new Set([...cur.disciplines, ...inc.disciplines])];
  return { ok: true, added, patch, notes };
}
