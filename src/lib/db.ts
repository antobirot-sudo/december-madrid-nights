/* Base SQLite de NIVAL. Une table pour l’état courant, une pour les copies quotidiennes automatiques.
   Règles : on n’écrit jamais avant d’avoir réussi à lire, et l’ancien stockage (AsyncStorage) n’est jamais effacé par la mise à jour. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import { dateKey } from './time';

/** Une entrée par version du schéma. On ajoute à la fin, on ne modifie jamais une ligne publiée. */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS snapshots (day TEXT PRIMARY KEY NOT NULL, at TEXT NOT NULL, value TEXT NOT NULL);`,
];
const KEEP = 14;
let opening: Promise<SQLite.SQLiteDatabase> | null = null;

async function open() {
  const db = await SQLite.openDatabaseAsync('nival.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  const v = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  for (let i = v; i < SCHEMA.length; i++) await db.withTransactionAsync(async () => { await db.execAsync(SCHEMA[i]); await db.execAsync(`PRAGMA user_version = ${i + 1}`); });
  return db;
}
const get = () => (opening ??= open().catch((e) => { opening = null; throw e; }));

export async function readState(key: string): Promise<string | null> {
  const db = await get();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', key);
  return row ? row.value : AsyncStorage.getItem(key);
}
export async function writeState(key: string, value: string) {
  const db = await get(), now = new Date(), day = dateKey(now);
  // première écriture de la journée : on garde d’abord l’état tel qu’il était
  await db.runAsync('INSERT OR IGNORE INTO snapshots (day, at, value) SELECT ?, at, value FROM kv WHERE key = ?', day, key);
  await db.runAsync('INSERT INTO kv (key, value, at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, at = excluded.at', key, value, now.toISOString());
  await db.runAsync('DELETE FROM snapshots WHERE day NOT IN (SELECT day FROM snapshots ORDER BY day DESC LIMIT ?)', KEEP);
}
export interface Snapshot { day: string; at: string }
export async function listSnapshots(): Promise<Snapshot[]> { return (await get()).getAllAsync<Snapshot>('SELECT day, at FROM snapshots ORDER BY day DESC'); }
export async function readSnapshot(day: string) { return (await (await get()).getFirstAsync<{ value: string }>('SELECT value FROM snapshots WHERE day = ?', day))?.value ?? null; }

/** Suppression demandée et confirmée par l’utilisateur : état, copies et ancien stockage. */
export async function wipe() {
  const db = await get();
  await db.execAsync('DELETE FROM kv; DELETE FROM snapshots; VACUUM;');
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys as string[]);
}
