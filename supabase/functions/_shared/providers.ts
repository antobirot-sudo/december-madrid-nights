/* Fournisseurs de modèles, derrière une seule interface. Changer de fournisseur = changer deux variables d’environnement. */
import type { ToolDef } from './tools.ts';
export type Block = { type: 'text'; text: string } | { type: 'tool_use'; id: string; name: string; input: unknown } | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean } | { type: 'thinking'; thinking: string; signature: string } | { type: 'redacted_thinking'; data: string };
export interface Msg { role: 'user' | 'assistant'; content: Block[] }
export type Ev = { t: 'text'; d: string } | { t: 'block'; block: Block } | { t: 'usage'; input: number; output: number; cacheRead: number; cacheWrite: number } | { t: 'stop'; reason: 'end' | 'tools' | 'length' | 'refusal' };
export interface Ask { system: string; context: string; messages: Msg[]; tools: ToolDef[]; maxTokens: number; signal?: AbortSignal }
export interface Provider { name: string; model: string; price: { in: number; out: number; cacheRead: number; cacheWrite: number }; stream(a: Ask): AsyncGenerator<Ev> }
export class ProviderError extends Error { constructor(public status: number, message: string) { super(message); } }
type Fetch = typeof fetch;

async function* sse(res: Response): AsyncGenerator<string> {
  const rd = res.body!.getReader(), dec = new TextDecoder(); let buf = '';
  for (;;) { const { done, value } = await rd.read(); buf += done ? dec.decode() : dec.decode(value, { stream: true }); let i: number; while ((i = buf.search(/\r?\n\r?\n/)) >= 0) { const raw = buf.slice(0, i); buf = buf.slice(i).replace(/^\r?\n\r?\n/, ''); const data = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n'); if (data) yield data; } if (done) return; }
}
const parse = (s: string) => { try { return s.trim() ? JSON.parse(s) : {}; } catch { return { __invalid: true }; } };

export function anthropic(key: string, model: string, price: Provider['price'], f: Fetch = fetch, effort = 'low'): Provider {
  return { name: 'anthropic', model, price, async *stream(a) {
    const res = await f('https://api.anthropic.com/v1/messages', { method: 'POST', signal: a.signal, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: a.maxTokens, stream: true, thinking: { type: 'adaptive' }, output_config: { effort }, system: [{ type: 'text', text: a.system, cache_control: { type: 'ephemeral' } }, { type: 'text', text: a.context }], tools: a.tools.map(({ name, description, input_schema }) => ({ name, description, input_schema })), messages: a.messages }) });
    if (!res.ok || !res.body) throw new ProviderError(res.status, (await res.text().catch(() => '')).slice(0, 300));
    const blocks: any[] = [], json: string[] = []; const u = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }; let reason: 'end' | 'tools' | 'length' | 'refusal' = 'end', closed = false;
    const use = (x: any) => { if (!x) return; if (x.input_tokens !== undefined) u.input = x.input_tokens; if (x.output_tokens !== undefined) u.output = x.output_tokens; if (x.cache_read_input_tokens !== undefined) u.cacheRead = x.cache_read_input_tokens; if (x.cache_creation_input_tokens !== undefined) u.cacheWrite = x.cache_creation_input_tokens; };
    try {
      for await (const d of sse(res)) {
        const e = parse(d);
        if (e.type === 'message_start') use(e.message?.usage);
        else if (e.type === 'content_block_start') { blocks[e.index] = { ...e.content_block }; json[e.index] = ''; }
        else if (e.type === 'content_block_delta') { const b = blocks[e.index], x = e.delta; if (!b) continue; if (x.type === 'text_delta') { b.text = (b.text ?? '') + x.text; yield { t: 'text', d: x.text }; } else if (x.type === 'input_json_delta') json[e.index] += x.partial_json; else if (x.type === 'thinking_delta') b.thinking = (b.thinking ?? '') + x.thinking; else if (x.type === 'signature_delta') b.signature = x.signature; }
        else if (e.type === 'content_block_stop') { const b = blocks[e.index]; if (b?.type === 'tool_use') b.input = json[e.index].trim() ? parse(json[e.index]) : b.input ?? {}; if (b) yield { t: 'block', block: b }; }
        else if (e.type === 'message_delta') { use(e.usage); const s = e.delta?.stop_reason; reason = s === 'tool_use' ? 'tools' : s === 'max_tokens' ? 'length' : s === 'refusal' ? 'refusal' : 'end'; }
        else if (e.type === 'message_stop') closed = true;
        else if (e.type === 'error') throw new ProviderError(e.error?.type === 'overloaded_error' ? 529 : 500, e.error?.message ?? 'erreur');
      }
    } finally { yield { t: 'usage', ...u }; }
    if (!closed) throw new ProviderError(502, 'Réponse interrompue');
    yield { t: 'stop', reason };
  } };
}

/* Tout service qui parle le format « chat completions » (OpenAI, Mistral, serveur personnel…). */
export function openaiCompatible(base: string, key: string, model: string, price: Provider['price'], f: Fetch = fetch): Provider {
  return { name: 'openai-compatible', model, price, async *stream(a) {
    const messages: any[] = [{ role: 'system', content: `${a.system}\n\n${a.context}` }];
    for (const m of a.messages) {
      const text = m.content.filter((b) => b.type === 'text').map((b: any) => b.text).join('\n'), calls = m.content.filter((b) => b.type === 'tool_use') as any[];
      for (const r of m.content.filter((b) => b.type === 'tool_result') as any[]) messages.push({ role: 'tool', tool_call_id: r.tool_use_id, content: r.content });
      if (m.role === 'assistant') messages.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.input) } })) } : {}) });
      else if (text) messages.push({ role: 'user', content: text });
    }
    const res = await f(`${base.replace(/\/$/, '')}/chat/completions`, { method: 'POST', signal: a.signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ model, stream: true, stream_options: { include_usage: true }, max_tokens: a.maxTokens, messages, tools: a.tools.map((x) => ({ type: 'function', function: { name: x.name, description: x.description, parameters: x.input_schema } })) }) });
    if (!res.ok || !res.body) throw new ProviderError(res.status, (await res.text().catch(() => '')).slice(0, 300));
    let text = '', fin = ''; const calls: { id: string; name: string; args: string }[] = []; const u = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
    try { for await (const d of sse(res)) { if (d === '[DONE]') break; const e = parse(d), c = e.choices?.[0]; if (e.usage) { u.input = e.usage.prompt_tokens ?? 0; u.output = e.usage.completion_tokens ?? 0; } if (!c) continue; if (c.delta?.content) { text += c.delta.content; yield { t: 'text', d: c.delta.content }; } for (const k of c.delta?.tool_calls ?? []) { const q = (calls[k.index ?? 0] ??= { id: '', name: '', args: '' }); if (k.id) q.id = k.id; if (k.function?.name) q.name += k.function.name; if (k.function?.arguments) q.args += k.function.arguments; } if (c.finish_reason) fin = c.finish_reason; } } finally { yield { t: 'usage', ...u }; }
    if (!fin) throw new ProviderError(502, 'Réponse interrompue');
    if (text) yield { t: 'block', block: { type: 'text', text } };
    for (const c of calls) if (c) yield { t: 'block', block: { type: 'tool_use', id: c.id, name: c.name, input: parse(c.args) } };
    yield { t: 'stop', reason: calls.length ? 'tools' : fin === 'length' ? 'length' : fin === 'content_filter' ? 'refusal' : 'end' };
  } };
}
export const costOf = (p: Provider['price'], u: { input: number; output: number; cacheRead: number; cacheWrite: number }) => (u.input * p.in + u.output * p.out + u.cacheRead * p.cacheRead + u.cacheWrite * p.cacheWrite) / 1e6;
