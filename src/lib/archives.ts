/* Données des versions précédentes dont l’écran n’existe plus. Elles restent lisibles ici, et dans chaque export. */
import { AppData } from './logic';
import { HealthNote } from '../types';
import { ADVENT } from '../data/advent';
import { FULL_DAYS, parseKey } from './time';
import { fullDay } from './format';

export interface ArchiveRow { title: string; sub?: string; text?: string }
export interface Archive { id: string; title: string; icon: string; rows: ArchiveRow[] }
const day = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(parseKey(k).getTime()) ? fullDay(k) : k);
const desc = <T,>(o: Record<string, T> | undefined) => Object.entries(o ?? {}).sort((a, b) => b[0].localeCompare(a[0]));
const join = (...x: (string | undefined | null | false)[]) => x.filter(Boolean).join(' · ');

export function archives(d: AppData, notes: HealthNote[]): Archive[] {
  const on5 = (l: string, v?: number) => (v ? `${l} ${v}/5` : null);
  const all: Archive[] = [
    { id: 'advent', title: 'Calendrier de l’Avent 2026', icon: 'star', rows: Object.entries(d.advent ?? {}).sort((a, b) => Number(a[0]) - Number(b[0])).map(([n, e]) => ({ title: `${n} · ${ADVENT.find((c) => c.day === Number(n))?.title ?? 'Défi'}`, sub: join(`Fait le ${day(e.date)}`, `${e.points} points`) })) },
    { id: 'rewards', title: 'Récompenses obtenues', icon: 'star', rows: (d.redemptions ?? []).map((r) => ({ title: r.title, sub: join(day(r.date), `${r.cost} points`) })) },
    { id: 'notes', title: 'Journal de santé', icon: 'lock', rows: notes.map((n) => ({ title: n.kind, sub: day(n.date), text: n.text })) },
    { id: 'recovery', title: 'Forme et récupération', icon: 'heart', rows: desc(d.recovery).map(([k, r]) => ({ title: day(k), sub: join(on5('énergie', r.energy), on5('fatigue', r.fatigue), on5('courbatures', r.soreness), on5('stress', r.stress), on5('motivation', r.motivation)), text: join(r.pain, r.note) || undefined })) },
    { id: 'meals', title: 'Repas', icon: 'note', rows: [...(d.meals ?? [])].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)).map((m) => ({ title: m.text, sub: join(day(m.date), m.time, m.tag) })) },
    { id: 'skin', title: 'Observations du visage', icon: 'face', rows: desc(d.skin?.days).filter(([, x]) => x.note || x.feel?.length || Object.keys(x.zones ?? {}).length).map(([k, x]) => ({ title: day(k), sub: join(...(x.feel ?? []), ...Object.values(x.zones ?? {}).flat()), text: x.note })) },
    { id: 'goals', title: 'Objectifs', icon: 'target', rows: (d.goals ?? []).map((g) => ({ title: g.title, sub: join(day(g.date), g.done ? 'atteint' : null), text: g.description })) },
    { id: 'measures', title: 'Mesures', icon: 'target', rows: [...(d.measures ?? [])].reverse().map((m) => ({ title: day(m.date), sub: join(m.heightCm ? `${m.heightCm} cm` : null, m.weightKg ? `${m.weightKg} kg` : null) })) },
    { id: 'program', title: 'Ancien programme', icon: 'sport', rows: [...(d.program ?? []).map((p, i) => ({ title: FULL_DAYS[i], sub: p.groups.join(', ') || 'Repos', text: p.extra })), ...Object.entries(d.groupEx ?? {}).flatMap(([g, l]) => l.map((e) => ({ title: e.name, sub: join(g, `${e.sets} × ${e.reps}`, e.kg ? `${e.kg} kg` : null), text: e.note })))] },
    { id: 'reports', title: 'Bilans mensuels', icon: 'note', rows: desc(d.reports).map(([k, r]) => ({ title: k, text: r.text })) },
    { id: 'experiments', title: 'Expériences personnelles', icon: 'note', rows: (d.experiments ?? []).map((e) => ({ title: e.title, sub: `${day(e.start)} → ${day(e.end)}`, text: join(e.hypothesis, e.note) })) },
    { id: 'journal', title: 'Journal de décembre', icon: 'note', rows: desc(d.journal).map(([k, j]) => ({ title: day(k), sub: join(j.homework ? `devoirs ${j.homework} h` : null, j.business ? `projet ${j.business} h` : null), text: join(j.win, j.improve) || undefined })) },
    { id: 'echo', title: 'Conversations ECHO', icon: 'note', rows: [...(d.echo?.memories ?? []).map((m) => ({ title: 'Mémoire', text: m.text })), ...(d.echo?.conversations ?? []).map((c) => ({ title: c.title, sub: day(c.createdAt.slice(0, 10)), text: c.messages.map((m) => `${m.role === 'user' ? 'Moi' : 'ECHO'} : ${m.text}`).join('\n\n') }))] },
  ];
  return all.filter((a) => a.rows.length > 0);
}
