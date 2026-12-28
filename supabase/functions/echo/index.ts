/* Point d’entrée Supabase Edge Functions (Deno). Les secrets viennent de l’environnement du serveur, jamais de l’application. */
import { Deps, handle } from '../_shared/handler.ts';
import { Provider, anthropic, openaiCompatible } from '../_shared/providers.ts';
declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void };

const env = (k: string, d = '') => Deno.env.get(k) ?? d, num = (k: string, d: number) => { const v = Number(env(k)); return env(k) !== '' && Number.isFinite(v) ? v : d; };
// Supabase fournit l’ancienne clé « service_role » ou les nouvelles clés secrètes (JSON) : les deux sont acceptées.
const first = (k: string) => { try { return String(Object.values(JSON.parse(env(k, '{}')))[0] ?? ''); } catch { return ''; } };
const URL_ = env('SUPABASE_URL'), SECRET = env('SUPABASE_SERVICE_ROLE_KEY') || first('SUPABASE_SECRET_KEYS'), PUB = env('SUPABASE_ANON_KEY') || first('SUPABASE_PUBLISHABLE_KEYS') || SECRET;
const auth = (k: string): Record<string, string> => (k.startsWith('sb_') ? { apikey: k } : { apikey: k, authorization: `Bearer ${k}` });
const db = async (fn: string, args: unknown) => { const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...auth(SECRET), 'content-type': 'application/json' }, body: JSON.stringify(args) }); if (!r.ok) throw new Error(`${fn} ${r.status}`); return r.status === 204 ? null : r.json().catch(() => null); };

function provider(): Provider | null {
  const key = env('ECHO_API_KEY'); if (!key) return null;
  // Tarifs publics de Claude Haiku 5.5 relevés le 28/12/2026 (dollars par million de jetons, demandes jusqu’à 100 000 jetons)
  const price = { in: num('ECHO_PRICE_IN', 0.1), out: num('ECHO_PRICE_OUT', 0.5), cacheRead: num('ECHO_PRICE_CACHE_READ', 0.01), cacheWrite: num('ECHO_PRICE_CACHE_WRITE', 0.125) };
  const model = env('ECHO_MODEL', 'claude-haiku-5-5');
  return env('ECHO_PROVIDER', 'anthropic') === 'openai-compatible' ? openaiCompatible(env('ECHO_BASE_URL', 'https://api.openai.com/v1'), key, model, price) : anthropic(key, model, price, fetch, env('ECHO_EFFORT', 'low'));
}
const deps: Deps = {
  user: async (token) => { const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: PUB, authorization: `Bearer ${token}` } }); if (!r.ok) return null; const u = await r.json(); return typeof u?.id === 'string' ? u.id : null; },
  reserve: (a) => db('echo_reserve', { p_user: a.user, p_request: a.request, p_estimate: a.estimate, p_budget: a.budget, p_daily: a.daily, p_minute: a.minute }),
  settle: async (a) => { await db('echo_settle', { p_user: a.user, p_request: a.request, p_model: a.model, p_input: a.input, p_output: a.output, p_cost: a.cost, p_status: a.status }); },
  usage: (user) => db('echo_usage_now', { p_user: user }),
  provider: provider(),
  limits: { budget: num('ECHO_MONTHLY_BUDGET_USD', 0), daily: num('ECHO_DAILY_LIMIT', 80), minute: num('ECHO_MINUTE_LIMIT', 14), maxTokens: num('ECHO_MAX_TOKENS', 1800), maxChars: 90000 },
  allowed: env('ECHO_ALLOWED_USERS').split(',').map((x) => x.trim()).filter(Boolean),
};
Deno.serve((req) => handle(req, deps).catch((e) => { console.error('echo', String(e).slice(0, 200)); return new Response(JSON.stringify({ error: { code: 'server', message: 'Le serveur a rencontré un problème.' } }), { status: 500, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } }); }));
