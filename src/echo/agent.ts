/* Boucle de conversation : question → outils exécutés sur le téléphone → réponse. */
import { useStore, dataOf } from '../store';
import { EchoConversation, EchoMessage } from '../types';
import type { Block, Msg } from '../../supabase/functions/_shared/providers';
import { EchoError, Server, turn } from './client';
import { compact } from './agent-core';
import { Api, runTool } from './run';
import { dateKey, uid } from '../lib/time';

const MAX_STEPS = 6;
export const storeApi: Api = {
  data: () => dataOf(useStore.getState()),
  addWater: (d, ml, l) => useStore.getState().addWater(d, ml, l), addWorkout: (w) => useStore.getState().addWorkout(w), setSleep: (d, e) => useStore.getState().setSleep(d, e),
  addRecordEntry: (e) => { useStore.getState().addRecordEntry(e); return useStore.getState().recordEntries.slice(-1)[0].id; }, ledger: (id, r) => useStore.getState().ledger(id, r),
};
export async function ask(sv: Server, conv: EchoConversation, opt: { private: boolean; signal?: AbortSignal; onUpdate: (m: EchoMessage) => void; onState: (s: 'think' | 'answer') => void }): Promise<{ message: EchoMessage; spent?: number; budget?: number }> {
  const st = useStore.getState(), cfg = st.echo.settings, now = new Date(), c = compact(conv.messages), msgs: Msg[] = [...c.recent];
  const context = { now: new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Europe/Madrid' }).format(now) + ` (${dateKey(now)})`, name: st.settings.name, memories: opt.private || !cfg.memory ? [] : st.echo.memories.slice(0, 30).map((m) => m.text), summary: c.summary, sensitive: cfg.shareSensitive };
  const out: EchoMessage = { id: uid(), role: 'assistant', text: '', at: now.toISOString(), tools: [], charts: [] }; let info: { spent?: number; budget?: number } = {};
  for (let step = 0; step < MAX_STEPS; step++) {
    opt.onState('think'); let first = true; const base = out.text ? `${out.text}\n\n` : '';  let cur = '';
    let r; try { r = await turn(sv, { request_id: `${out.id}-${step}-${uid()}`, messages: msgs, context }, (d) => { if (first) { first = false; opt.onState('answer'); } cur += d; out.text = base + cur; opt.onUpdate({ ...out }); }, opt.signal); }
    catch (e) { if (out.text || out.tools!.length) { out.error = (e as Error).message; return { message: out, ...info }; } throw e; }
    info = { spent: r.spent, budget: r.budget };
    if (r.reason === 'refusal') { out.text = out.text || 'Je ne peux pas répondre à cette demande.'; break; }
    const calls = r.blocks.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
    if (!calls.length || r.reason !== 'tools') { if (r.reason === 'length') out.text += '…'; break; }
    // les blocs du modèle sont renvoyés tels quels au tour suivant, avec les résultats
    const res: Block[] = calls.map((k) => { const x = runTool(k, storeApi, { now: new Date(), sensitive: cfg.shareSensitive }); out.tools!.push(x.trace); if (x.chart) out.charts!.push(x.chart); return { type: 'tool_result', tool_use_id: k.id, content: x.content, ...(x.error ? { is_error: true } : {}) }; });
    msgs.push({ role: 'assistant', content: r.blocks }, { role: 'user', content: res }); opt.onUpdate({ ...out });
    if (step === MAX_STEPS - 1 && !out.text) out.text = 'Cette question demande trop d’étapes. Essaie de la découper.';
  }
  if (!out.text && !out.tools!.length) throw new EchoError('empty', 'Je n’ai pas reçu de réponse. Réessaie.');
  return { message: out, ...info };
}
