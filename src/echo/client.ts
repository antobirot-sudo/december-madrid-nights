/* Connexion au serveur ECHO. La clé du fournisseur d’IA n’existe que sur le serveur ; le téléphone garde seulement sa session. */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { fetch as xfetch } from 'expo/fetch';
import type { Block, Msg } from '../../supabase/functions/_shared/providers';

const KEY = 'nival-echo-session';
interface Session { access: string; refresh: string; exp: number }
const get = async () => (Platform.OS === 'web' ? AsyncStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));
const put = async (s: Session | null) => { if (Platform.OS === 'web') { if (s) await AsyncStorage.setItem(KEY, JSON.stringify(s)); else await AsyncStorage.removeItem(KEY); } else if (s) await SecureStore.setItemAsync(KEY, JSON.stringify(s)); else await SecureStore.deleteItemAsync(KEY); };
export class EchoError extends Error { constructor(public code: string, message: string) { super(message); } }
export interface Server { url: string; key: string }
export const cleanUrl = (u: string) => u.trim().replace(/\/+$/, '');
export const validUrl = (u: string) => /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/i.test(cleanUrl(u)) || (Platform.OS === 'web' && /^http:\/\/localhost(:\d+)?$/.test(cleanUrl(u)));

async function token(sv: Server, grant: 'password' | 'refresh_token', body: unknown): Promise<Session> {
  let r; try { r = await xfetch(`${cleanUrl(sv.url)}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: sv.key, 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new EchoError('network', 'Pas de connexion au serveur.'); }
  const j = await r.json().catch(() => null) as any;
  if (!r.ok || !j?.access_token) throw new EchoError(r.status >= 500 ? 'server' : 'auth', r.status >= 500 ? 'Le serveur ne répond pas.' : grant === 'password' ? 'E-mail ou mot de passe refusé.' : 'Session expirée, reconnecte-toi.');
  const s = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 }; await put(s); return s;
}
export const login = (sv: Server, email: string, password: string) => token(sv, 'password', { email: email.trim(), password });
export const logout = () => put(null);
export const hasSession = async () => !!(await get());
let refreshing: Promise<Session> | null = null;
async function access(sv: Server): Promise<string> {
  const raw = await get(); if (!raw) throw new EchoError('auth', 'Connecte-toi au serveur ECHO.');
  const s = JSON.parse(raw) as Session; if (s.exp - Date.now() > 60000) return s.access;
  refreshing ??= token(sv, 'refresh_token', { refresh_token: s.refresh }).finally(() => { refreshing = null; });
  return (await refreshing).access;
}
export interface Status { ready: boolean; provider: string | null; model: string | null; budget: number; spent: number; today: number; daily: number }
export async function status(sv: Server): Promise<Status> {
  const t = await access(sv); let r; try { r = await xfetch(`${cleanUrl(sv.url)}/functions/v1/echo`, { headers: { apikey: sv.key, authorization: `Bearer ${t}` } }); } catch { throw new EchoError('network', 'Pas de connexion au serveur.'); }
  const j = await r.json().catch(() => null) as any; if (!r.ok || !j) throw new EchoError(j?.error?.code ?? 'server', j?.error?.message ?? `Le serveur a répondu ${r.status}.`); return j;
}
export interface Turn { blocks: Block[]; reason: string; spent?: number; budget?: number }
/** Un tour de réponse, texte au fil de l’eau. */
export async function turn(sv: Server, body: { request_id: string; messages: Msg[]; context: unknown }, on: (d: string) => void, signal?: AbortSignal): Promise<Turn> {
  const t = await access(sv); let r;
  try { r = await xfetch(`${cleanUrl(sv.url)}/functions/v1/echo`, { method: 'POST', signal, headers: { apikey: sv.key, authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { if (signal?.aborted) throw new EchoError('stopped', 'Arrêté.'); throw new EchoError('network', 'Pas de connexion. Tes données restent utilisables sans ECHO.'); }
  if (!r.ok || !r.body) { const j = await r.json().catch(() => null) as any; throw new EchoError(j?.error?.code ?? 'server', j?.error?.message ?? `Le serveur a répondu ${r.status}.`); }
  const rd = r.body.getReader(), dec = new TextDecoder(), blocks: Block[] = []; let buf = '', out: Turn | null = null;
  try {
    for (;;) { const { done, value } = await rd.read(); if (value) buf += dec.decode(value, { stream: true }); let i: number; while ((i = buf.indexOf('\n\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); if (!line.startsWith('data:')) continue; const e = JSON.parse(line.slice(5)); if (e.t === 'text') on(e.d); else if (e.t === 'block') blocks.push(e.block); else if (e.t === 'done') out = { blocks, reason: e.reason, spent: e.spent, budget: e.budget }; else if (e.t === 'error') throw new EchoError(e.code, e.message); } if (done) break; }
  } catch (e) { if (e instanceof EchoError) throw e; throw new EchoError(signal?.aborted ? 'stopped' : 'network', signal?.aborted ? 'Arrêté.' : 'La réponse a été coupée.'); }
  if (!out) throw new EchoError('network', 'La réponse a été coupée.'); return out;
}
