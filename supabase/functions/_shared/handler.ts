/* API d’ECHO. Écrit avec les standards du web (Request / Response) : testable hors ligne et déployable ailleurs que chez Supabase.
   Ordre des contrôles : utilisateur → forme de la demande → budget réservé → appel au modèle → coût réel enregistré. */
import { TOOLS } from './tools.ts';
import { SYSTEM, contextBlock } from './prompt.ts';
import { Msg, Provider, ProviderError, costOf } from './providers.ts';

export interface Reserve { ok: boolean; reason?: 'budget' | 'daily' | 'minute' | 'duplicate'; spent: number; today: number }
export interface Deps {
  /** Vérifie le jeton et renvoie l’identifiant de l’utilisateur, sinon null */
  user(token: string): Promise<string | null>;
  reserve(a: { user: string; request: string; estimate: number; budget: number; daily: number; minute: number }): Promise<Reserve>;
  settle(a: { user: string; request: string; model: string; input: number; output: number; cost: number; status: 'done' | 'error' }): Promise<void>;
  usage(user: string): Promise<{ spent: number; today: number }>;
  provider: Provider | null;
  limits: { budget: number; daily: number; minute: number; maxTokens: number; maxChars: number };
  allowed?: string[];
}
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const fail = (status: number, code: string, message: string, extra = {}) => json(status, { error: { code, message }, ...extra });

const str = (v: unknown, n: number) => typeof v === 'string' && v.length <= n;
/** N’accepte que les blocs prévus, et reconstruit chaque message champ par champ. */
export function readMessages(v: unknown, maxChars: number): Msg[] | string {
  if (!Array.isArray(v) || !v.length || v.length > 60) return 'Conversation vide ou trop longue';
  let chars = 0; const out: Msg[] = [], names = new Set(TOOLS.map((t) => t.name));
  for (const m of v) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || !Array.isArray(m.content) || !m.content.length || m.content.length > 24) return 'Message invalide';
    const content: Msg['content'] = [];
    for (const b of m.content) {
      if (b?.type === 'text' && str(b.text, 12000)) content.push({ type: 'text', text: b.text });
      else if (b?.type === 'tool_use' && m.role === 'assistant' && str(b.id, 120) && names.has(b.name)) content.push({ type: 'tool_use', id: b.id, name: b.name, input: b.input ?? {} });
      else if (b?.type === 'tool_result' && m.role === 'user' && str(b.tool_use_id, 120) && str(b.content, 14000)) content.push({ type: 'tool_result', tool_use_id: b.tool_use_id, content: b.content, ...(b.is_error ? { is_error: true } : {}) });
      else if (b?.type === 'thinking' && m.role === 'assistant' && str(b.thinking, 60000) && str(b.signature, 60000)) content.push({ type: 'thinking', thinking: b.thinking, signature: b.signature });
      else if (b?.type === 'redacted_thinking' && m.role === 'assistant' && str(b.data, 60000)) content.push({ type: 'redacted_thinking', data: b.data });
      else return 'Contenu invalide';
    }
    chars += JSON.stringify(content).length; out.push({ role: m.role, content });
  }
  if (out[0].role !== 'user' || out[out.length - 1].role !== 'user') return 'La conversation doit commencer et finir par l’utilisateur';
  return chars > maxChars ? 'Conversation trop longue' : out;
}

export async function handle(req: Request, d: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const user = token ? await d.user(token).catch(() => null) : null;
  if (!user) return fail(401, 'auth', 'Connexion requise.');
  if (d.allowed?.length && !d.allowed.includes(user)) return fail(403, 'forbidden', 'Ce compte n’a pas accès à ECHO.');
  const L = d.limits;
  if (req.method === 'GET') { const u = await d.usage(user); return json(200, { ok: true, ready: !!d.provider && L.budget > 0, provider: d.provider?.name ?? null, model: d.provider?.model ?? null, budget: L.budget, spent: u.spent, today: u.today, daily: L.daily }); }
  if (req.method !== 'POST') return fail(405, 'method', 'Méthode non autorisée.');
  if (Number(req.headers.get('content-length') ?? 0) > 400000) return fail(413, 'size', 'Demande trop lourde.');
  let body: any; try { body = JSON.parse(await req.text()); } catch { return fail(400, 'json', 'Demande illisible.'); }
  if (typeof body?.request_id !== 'string' || !/^[\w-]{8,80}$/.test(body.request_id)) return fail(400, 'request_id', 'Identifiant de demande manquant.');
  const messages = readMessages(body.messages, L.maxChars); if (typeof messages === 'string') return fail(400, 'messages', messages);
  if (!d.provider) return fail(503, 'not_configured', 'Aucun modèle n’est configuré sur le serveur.');
  const c = body.context ?? {}, sensitive = c.sensitive === true;
  const context = contextBlock({ now: str(c.now, 60) ? c.now : '', name: str(c.name, 60) ? c.name : undefined, memories: Array.isArray(c.memories) ? c.memories.filter((m: unknown) => str(m, 400)) : [], summary: str(c.summary, 6000) ? c.summary : undefined, sensitive });
  const tools = TOOLS.filter((t) => sensitive || !t.sensitive), p = d.provider;
  // estimation haute : 1 jeton pour 2,5 caractères, sans compter sur le cache, sortie au maximum
  const chars = SYSTEM.length + context.length + JSON.stringify(tools).length + JSON.stringify(messages).length;
  const estimate = ((chars / 2.5) * Math.max(p.price.in, p.price.cacheWrite) + L.maxTokens * p.price.out) / 1e6;
  const r = await d.reserve({ user, request: body.request_id, estimate, budget: L.budget, daily: L.daily, minute: L.minute });
  if (!r.ok) {
    const M = { budget: [402, L.budget > 0 ? 'Le budget du mois est atteint. ECHO reprendra le mois prochain, ou si tu changes le plafond.' : 'Les appels payants sont désactivés (budget à 0).'], daily: [429, 'Limite de demandes atteinte pour aujourd’hui.'], minute: [429, 'Une petite pause : trop de demandes en une minute.'], duplicate: [409, 'Cette demande a déjà été traitée.'] } as const;
    const [st, m] = M[r.reason ?? 'budget']; return fail(st, r.reason ?? 'budget', m, { spent: r.spent, budget: L.budget });
  }
  const enc = new TextEncoder(), stop = new AbortController(); let done = false;
  const settle = async (u: { input: number; output: number; cacheRead: number; cacheWrite: number }, ok: boolean, started: boolean) => { if (done) return 0; done = true; const cost = u.input || u.output || u.cacheRead || u.cacheWrite ? costOf(p.price, u) : started ? estimate : 0; await d.settle({ user, request: body.request_id, model: p.model, input: u.input + u.cacheRead + u.cacheWrite, output: u.output, cost, status: ok ? 'done' : 'error' }).catch((e) => console.error('settle', String(e))); return cost; };
  const stream = new ReadableStream<Uint8Array>({
    async start(ctl) {
      const send = (o: unknown) => { try { ctl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`)); } catch { /* le téléphone a coupé */ } };
      const u = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }; let reason = 'end', started = false; const timer = setTimeout(() => stop.abort(), 110000);
      try {
        for await (const e of p.stream({ system: SYSTEM, context, messages, tools, maxTokens: L.maxTokens, signal: stop.signal })) { started = true; if (e.t === 'usage') Object.assign(u, { input: e.input, output: e.output, cacheRead: e.cacheRead, cacheWrite: e.cacheWrite }); else if (e.t === 'stop') reason = e.reason; else send(e); }
        const cost = await settle(u, true, true); send({ t: 'done', reason, cost, spent: r.spent + cost, budget: L.budget });
      } catch (e) {
        const st = e instanceof ProviderError ? e.status : 0; console.error('echo', st, e instanceof Error ? e.message.slice(0, 200) : '');
        await settle(u, false, started);
        send({ t: 'error', code: st === 429 || st === 529 ? 'busy' : st === 401 || st === 403 ? 'key' : 'provider', message: st === 429 || st === 529 ? 'Le modèle est très demandé. Réessaie dans un instant.' : st === 401 || st === 403 ? 'La clé du serveur est refusée par le fournisseur.' : 'La réponse a été interrompue. Réessaie.' });
      } finally { clearTimeout(timer); try { ctl.close(); } catch { /* déjà fermé */ } }
    },
    cancel() { stop.abort(); },
  });
  return new Response(stream, { headers: { ...CORS, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' } });
}
