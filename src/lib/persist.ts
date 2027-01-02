/* Pont entre l’état de l’application et la base. Les écritures sont regroupées, dans l’ordre, et leur échec est visible. */
import { readState, writeState } from './db';

let ready = false;
let next: { key: string; value: string } | null = null;
let job: Promise<void> | null = null;
let failed: Error | null = null;
const listeners = new Set<(e: Error) => void>();
export const onSaveError = (f: (e: Error) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

async function drain() {
  while (next) {
    const { key, value } = next; next = null;
    try { await writeState(key, value); failed = null; }
    catch (e) { failed = e as Error; listeners.forEach((f) => f(failed!)); }
  }
}
/** Attend que tout soit réellement écrit ; rejette si la dernière écriture a échoué. */
export async function flush() { while (job) await job; if (failed) throw failed; }

export const storage = {
  getItem: async (key: string) => { const v = await readState(key); ready = true; return v; },
  setItem: (key: string, value: string) => {
    // tant que la lecture n’a pas réussi, rien ne peut écraser les données existantes
    if (!ready) return Promise.resolve();
    next = { key, value };
    return (job ??= drain().finally(() => { job = null; }));
  },
  removeItem: async () => {},
};
/** Remplace l’état stocké (restauration) : bloque les écritures en cours, puis écrit une seule fois. */
export async function replaceState(key: string, value: string) { await flush().catch(() => {}); await writeState(key, value); }
export const lock = () => { ready = false; };
