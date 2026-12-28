import { EchoMessage } from '../types';
import type { Msg } from '../../supabase/functions/_shared/providers';
const KEEP = 12;
/** Les anciens échanges sont résumés sur le téléphone : moins de texte envoyé, moins de coût. */
export function compact(messages: EchoMessage[]): { recent: Msg[]; summary?: string } {
  const ok = messages.filter((m) => m.text.trim() && !m.error); let start = Math.max(0, ok.length - KEEP); while (start < ok.length && ok[start].role !== 'user') start++;
  const recent: Msg[] = []; for (const m of ok.slice(start)) { const l = recent[recent.length - 1]; if (l && l.role === m.role) (l.content[0] as { text: string }).text += `\n${m.text}`; else recent.push({ role: m.role, content: [{ type: 'text', text: m.text.slice(0, 6000) }] }); }
  const old = ok.slice(0, start); return { recent, summary: old.length ? old.slice(-24).map((m) => `${m.role === 'user' ? 'Lui' : 'ECHO'} : ${m.text.replace(/\s+/g, ' ').slice(0, 140)}`).join('\n').slice(-2300) : undefined };
}
