/* Exécution des outils d’ECHO sur les données du téléphone. Fonctions pures côté lecture ; écritures via le store.
   Chaque appel est validé, exécuté une seule fois (registre), et renvoie un résultat structuré. */
import { AppData } from '../lib/logic';
import { EchoChart, EchoToolTrace, WorkoutEntry } from '../types';
import { toolByName, validate } from '../../supabase/functions/_shared/tools';
import { Metric, benchmark, compare, fatigueByWeekday, isTime, keysOf, lastDays, loadVsFatigue, missing, previous, series, showValue, sleepVsEnergy, span, summary, workoutsIn } from '../lib/analysis';
import { bestOf, entriesOf, planFor, planTitle, sleepOf, sportOf, waterGoal, waterOf, workoutsOn } from '../lib/nival';
import { DAY_NAME, addDays, dateKey, fmtDuration, parseKey, toMin, weekdayOf } from '../lib/time';

/** Ce que l’exécuteur a le droit de faire : rien d’autre n’est accessible au modèle. */
export interface Api {
  data(): AppData;
  addWater(date: string, ml: number, label?: string): string;
  addWorkout(w: Omit<WorkoutEntry, 'id'>): string;
  setSleep(date: string, e: AppData['sleep'][string] | null): void;
  addRecordEntry(e: Omit<AppData['recordEntries'][number], 'id'>): string;
  ledger(id: string, result: string): void;
}
export interface ToolRun { content: string; error?: boolean; trace: EchoToolTrace; chart?: EchoChart }
const LABEL: Record<string, string> = { getDailySummary: 'Journée lue', getWorkoutHistory: 'Séances analysées', getSleepHistory: 'Sommeil analysé', getWaterHistory: 'Eau analysée', getExerciseProgress: 'Repères comparés', getRecoveryHistory: 'Récupération analysée', getSkinCareHistory: 'Journal de peau lu', comparePeriods: 'Périodes comparées', getWeeklyReport: 'Semaine calculée', getPersonalRecords: 'Records lus', getUserPreferences: 'Préférences lues', getMissingData: 'Données manquantes vérifiées', showChart: 'Graphique' };
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const findRecord = (d: AppData, name: string) => { const q = norm(name); return d.recordDefs.find((r) => norm(r.name) === q) ?? d.recordDefs.find((r) => norm(r.name).includes(q) || q.includes(norm(r.name))) ?? null; };
const sum = (d: AppData, p: ReturnType<typeof lastDays>, sensitive: boolean) => { const s = summary(d, p); return { ...s, recovery: s.recovery, ...(sensitive ? {} : {}) }; };

export function readTool(name: string, i: any, d: AppData, now: Date, sensitive: boolean): unknown {
  const today = dateKey(now), p = i.days ? lastDays(now, i.days) : lastDays(now, 30);
  switch (name) {
    case 'getDailySummary': { const r = d.recovery[i.date], sl = sleepOf(d, i.date), plan = planFor(d, parseKey(i.date)); return { date: i.date, jour: DAY_NAME[weekdayOf(parseKey(i.date))], futur: i.date > today, prevu: planTitle(plan), seances: workoutsOn(d, i.date).map(brief), sommeil: sl ? { minutes: sl.minutes, lisible: fmtDuration(sl.minutes), qualite: sl.quality ?? null, coucher: sl.bed ?? null, reveil: sl.wake ?? null } : null, eau_ml: waterOf(d, i.date) || null, repere_eau_ml: waterGoal(d), recuperation: r ? { energie: r.energy ?? null, fatigue: r.fatigue ?? null, courbatures: r.soreness ?? null, stress: r.stress ?? null, motivation: r.motivation ?? null, ...(sensitive && r.pain ? { douleur: r.pain } : {}) } : null }; }
    case 'getWorkoutHistory': { let ws = workoutsIn(d, p); if (i.activity) ws = ws.filter((w) => norm(sportOf(w)).includes(norm(i.activity)) || norm(w.title).includes(norm(i.activity))); const s = summary(i.activity ? { ...d, workouts: ws } : d, p); return { periode: p, observations: ws.length, totaux: s.sport, note_charge: 'charge = minutes × intensité, sur les séances où l’intensité est notée', dernieres: [...ws].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14).map(brief) }; }
    case 'getSleepHistory': { const s = summary(d, p).sleep; return { periode: p, observations: s.nights, moyenne: s.avg ? fmtDuration(s.avg) : null, ...s, ecart_type_coucher_min: s.bedSpread, week_end_moins_semaine_min: s.weekGap, objectif_h: d.settings.sleepTargetH || 8, nuits: keysOf(p).map((k) => ({ k, s: sleepOf(d, k) })).filter((x) => x.s).slice(-21).map((x) => ({ date: x.k, minutes: x.s!.minutes, qualite: x.s!.quality ?? null })) }; }
    case 'getWaterHistory': { const s = summary(d, p).water; return { periode: p, observations: s.days, ...s, repere_ml: waterGoal(d), avertissement: 'Eau enregistrée, pas hydratation réelle' }; }
    case 'getExerciseProgress': { const defs = i.exercise ? [findRecord(d, i.exercise)].filter((x): x is NonNullable<typeof x> => !!x) : d.recordDefs; if (i.exercise && !defs.length) return { erreur: 'Exercice repère introuvable', disponibles: d.recordDefs.map((r) => r.name) }; return { periode: p, exercices: defs.slice(0, 20).map((def) => { const b = benchmark(d, def, p); return { nom: def.name, unite: def.unit, sens: def.better === 'up' ? 'plus haut = mieux' : 'plus bas = mieux', observations: b.n, evolution: b.text, tendance: b.trend, conditions_semblables: b.comparable, derniere: b.last ? { valeur: showValue(def, b.last), date: b.last.date } : null }; }) }; }
    case 'getRecoveryHistory': { const s = summary(d, p).recovery; return { periode: p, observations: s.n, moyennes_sur_5: s, fatigue_par_jour: fatigueByWeekday(d, p), charge_et_fatigue: loadVsFatigue(d, p), sommeil_et_energie: sleepVsEnergy(d, p), rappel: 'corrélation, pas causalité' }; }
    case 'getSkinCareHistory': { if (!sensitive) return { erreur: 'Partage non autorisé par l’utilisateur' }; const days = Object.entries(d.skin.days).filter(([k]) => k >= p.from && k <= p.to).sort((a, b) => b[0].localeCompare(a[0])); return { periode: p, observations: days.length, produits: d.skin.products.map((x) => ({ nom: x.name, moment: x.slot, frequence: x.freq, depuis: x.since, arrete: x.until ?? null })), jours: days.slice(0, 20).map(([date, v]) => ({ date, peau: v.feel ?? [], zones: v.zones ?? {} })) }; }
    case 'comparePeriods': { if (i.fromA > i.toA || i.fromB > i.toB) return { erreur: 'Une période finit avant de commencer' }; const c = compare(d, span(i.fromA, i.toA), span(i.fromB, i.toB)); return { A: c.a, B: c.b, ecarts_A_moins_B: { minutes: c.minutes, seances: c.sessions, sommeil: c.sleep, eau: c.water, energie: c.energy, fatigue: c.fatigue }, longueurs_egales: c.a.period.days === c.b.period.days }; }
    case 'getWeeklyReport': { const dt = parseKey(i.date), mon = addDays(dt, -weekdayOf(dt)), end = dateKey(addDays(mon, 6)), a = span(dateKey(mon), end > today && dateKey(mon) <= today ? today : end), c = compare(d, a, previous(a)); return { semaine: a, bilan: sum(d, a, sensitive), comparaison_meme_duree_avant: { minutes: c.minutes, seances: c.sessions, sommeil: c.sleep, eau: c.water, energie: c.energy }, manquant: missing(d, a) }; }
    case 'getPersonalRecords': return d.recordDefs.map((def) => { const es = entriesOf(d, def.id), b = bestOf(def, es); return { nom: def.name, record: b ? showValue(def, b) : null, date: b?.date ?? null, observations: es.length }; });
    case 'getUserPreferences': return { prenom: d.settings.name, sports: d.settings.sports ?? [], repere_eau_ml: waterGoal(d), objectif_sommeil_h: d.settings.sleepTargetH || 8, programme: d.program.map((x, k) => ({ jour: DAY_NAME[k], activites: x.groups, precision: x.extra ?? null })), objectifs: d.goals.filter((g) => !g.done).map((g) => ({ titre: g.title, date: g.date })), reperes: d.recordDefs.map((r) => `${r.name} (${r.unit})`), contenants_ml: d.containers.map((c) => c.ml), experiences: d.experiments.filter((e) => !e.closed).map((e) => ({ titre: e.title, hypothese: e.hypothesis, du: e.start, au: e.end })) };
    case 'getMissingData': return { periode: p, jours_sans_donnee: missing(d, p) };
  }
  return { erreur: 'Outil inconnu' };
}
const brief = (w: WorkoutEntry) => ({ date: w.date, sport: sportOf(w), titre: w.title, minutes: Math.round(w.durationSec / 60), intensite: w.rpe ?? null, muscles: w.muscles ?? [], ...(w.details ? { details: w.details } : {}) });
export function chartFor(d: AppData, metric: Metric, days: number, now: Date): EchoChart { const p = lastDays(now, days), s = series(d, metric, p); return { title: { sport: 'Sport', sleep: 'Sommeil', water: 'Eau enregistrée', energy: 'Énergie' }[metric], unit: metric, points: s.points.map((q) => ({ label: q.label, value: q.value })), period: `${p.days} jours, par ${s.unit}`, n: s.points.reduce((a, q) => a + q.n, 0) }; }

/** Phrase lisible pour une action proposée. */
export function describe(name: string, i: any): string {
  switch (name) {
    case 'addWater': return `+ ${i.amount} ml d’eau`;
    case 'logWorkout': return `${i.activity}, ${fmtDuration(i.duration)}${i.intensity ? `, ${i.intensity}/10` : ''}`;
    case 'logSleep': return `Nuit ${i.start} → ${i.end}`;
    case 'logExercisePerformance': return `${i.exercise} : ${i.value}${i.reps ? ` × ${i.reps}` : ''}`;
    case 'saveMemory': return `Retenir : ${i.text}`;
    case 'addHealthNote': return `Note de santé (${i.kind}) : ${i.text}`;
    case 'updateRoutine': return `${DAY_NAME[i.weekday]} : ${i.activities.length ? i.activities.join(', ') : 'repos'}`;
    case 'createReminder': return `Rappel à ${i.time} : ${i.title}`;
    case 'createPersonalExperiment': return `Expérience de ${i.days} jours : ${i.title}`;
  }
  return LABEL[name] ?? name;
}

export function runTool(call: { id: string; name: string; input: unknown }, api: Api, opt: { now: Date; sensitive: boolean }): ToolRun {
  const def = toolByName(call.name), trace: EchoToolTrace = { id: call.id, name: call.name, label: LABEL[call.name] ?? call.name, status: 'done', input: call.input };
  const bad = (m: string): ToolRun => ({ content: JSON.stringify({ erreur: m }), error: true, trace: { ...trace, status: 'error' } });
  if (!def) return bad(`Outil inconnu : ${call.name}`);
  if (def.sensitive && !opt.sensitive) return bad('Partage non autorisé par l’utilisateur');
  const errs = validate(call.name, call.input); if (errs.length) return bad(errs.join(' ; '));
  const i = call.input as any, d = api.data(), today = dateKey(opt.now);
  if (call.name === 'showChart') { const chart = chartFor(d, i.metric, i.days, opt.now); return { content: JSON.stringify({ affiche: true, periode: chart.period, observations: chart.n }), trace, chart }; }
  if (def.mode === 'read') return { content: JSON.stringify(readTool(call.name, i, d, opt.now, opt.sensitive)).slice(0, 13500), trace };
  trace.label = describe(call.name, i);
  if (def.mode === 'confirm') return { content: JSON.stringify({ statut: 'en attente', message: 'Proposition affichée. Rien n’est encore fait : l’utilisateur doit confirmer.' }), trace: { ...trace, status: 'pending' } };
  // écriture simple : une seule fois par identifiant d’appel, même si la demande est rejouée
  const seen = d.echo.ledger[call.id]; if (seen) return { content: seen.result, trace };
  if (i.date > today) return bad('La date est dans le futur');
  let undo: EchoToolTrace['undo'];
  if (call.name === 'addWater') undo = { kind: 'water', ref: api.addWater(i.date, i.amount, 'ECHO'), date: i.date };
  else if (call.name === 'logWorkout') { const m: string[] = i.muscles ?? []; undo = { kind: 'workout', ref: api.addWorkout({ date: i.date, sport: i.activity, muscles: m, title: m.length ? m.slice(0, 3).join(' · ') : i.activity, durationSec: i.duration * 60, rpe: i.intensity, notes: i.note, sessionId: 'nival', status: 'done', setsDone: 0, setsPlanned: 0 }) }; }
  else if (call.name === 'logSleep') { const m = (toMin(i.end) - toMin(i.start) + 1440) % 1440; if (m < 30 || m > 960) return bad('La durée obtenue n’est pas plausible, vérifie les heures'); undo = { kind: 'sleep', ref: JSON.stringify(d.sleep[i.date] ?? null), date: i.date }; api.setSleep(i.date, { minutes: m, bed: i.start, wake: i.end, quality: i.quality, source: 'feel' }); }
  else if (call.name === 'logExercisePerformance') { const r = findRecord(d, i.exercise); if (!r) return bad(`Exercice repère introuvable. Disponibles : ${d.recordDefs.map((x) => x.name).join(', ') || 'aucun'}`); if (i.reps && r.unit !== 'kg') return bad('Les répétitions ne vont qu’avec une charge'); undo = { kind: 'record', ref: api.addRecordEntry({ recId: r.id, value: i.value, date: i.date, ...(i.reps ? { reps: i.reps } : {}) }) }; trace.label = `${r.name} : ${showValue(r, { value: i.value, reps: i.reps })}${isTime(r.unit) ? '' : ''}`; }
  const content = JSON.stringify({ fait: true, resume: trace.label, annulable: true }); api.ledger(call.id, content);
  return { content, trace: { ...trace, undo } };
}

/* ───────── Analyses locales : mêmes calculs, sans intelligence artificielle ───────── */
export interface LocalAnswer { title: string; facts: string[]; note?: string; chart?: EchoChart; period: string; n: number }
export const LOCAL_QUESTIONS = [
  { id: 'week', q: 'Fais le bilan de ma semaine' }, { id: 'compare', q: 'Compare mes 30 derniers jours avec les 30 d’avant' }, { id: 'sleep', q: 'Est-ce que je dors régulièrement ?' },
  { id: 'progress', q: 'Sur quels exercices ai-je le plus progressé ?' }, { id: 'tired', q: 'Quels jours suis-je le plus fatigué ?' }, { id: 'load', q: 'Ma fatigue suit-elle mes semaines chargées ?' },
] as const;
export function localAnswer(id: string, d: AppData, now: Date): LocalAnswer {
  const pl = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`, sg = (v: number, f: (x: number) => string) => `${v > 0 ? '+' : '−'} ${f(Math.abs(v))}`;
  if (id === 'week' || id === 'compare') {
    const days = id === 'week' ? 7 : 30, c = compare(d, lastDays(now, days), lastDays(now, days, days)), A = c.a, f: string[] = [];
    f.push(A.sport.sessions ? `${pl(A.sport.sessions, 'séance')}, ${fmtDuration(A.sport.minutes)}, ${A.sport.activeDays} jours actifs sur ${days}.` : 'Aucune séance enregistrée.');
    if (c.minutes.enough) f.push(c.minutes.diff ? `Temps de sport : ${sg(c.minutes.diff, fmtDuration)} par rapport aux ${days} jours d’avant.` : 'Temps de sport identique à la période d’avant.');
    if (A.sleep.avg) f.push(`Sommeil moyen : ${fmtDuration(A.sleep.avg)} sur ${pl(A.sleep.nights, 'nuit')}${c.sleep.enough && c.sleep.diff ? ` (${sg(c.sleep.diff, fmtDuration)})` : ''}.`);
    if (A.water.avg) f.push(`Eau enregistrée : ${(A.water.avg / 1000).toFixed(1).replace('.', ',')} L par jour noté (${pl(A.water.days, 'jour')}).`);
    if (A.recovery.energy) f.push(`Énergie moyenne : ${String(A.recovery.energy).replace('.', ',')}/5 sur ${pl(A.recovery.n, 'jour')}.`);
    const m = missing(d, A.period); return { title: id === 'week' ? 'Ta semaine' : 'Ces 30 jours et les 30 d’avant', facts: f, note: m.sleep > days / 2 ? `Il manque ${pl(m.sleep, 'nuit')} : la partie sommeil reste fragile.` : undefined, chart: chartFor(d, 'sport', days, now), period: `${days} jours`, n: A.sport.sessions + A.sleep.nights + A.water.days + A.recovery.n };
  }
  if (id === 'sleep') { const s = summary(d, lastDays(now, 30)).sleep, f: string[] = []; if (!s.nights) return { title: 'Ton sommeil', facts: ['Aucune nuit notée ces 30 derniers jours.'], period: '30 jours', n: 0 }; f.push(`Moyenne : ${fmtDuration(s.avg!)}. De ${fmtDuration(s.worst!)} à ${fmtDuration(s.best!)}.`); f.push(s.bedSpread === null ? 'Note l’heure de coucher de 3 nuits pour mesurer la régularité.' : `Ton coucher varie d’environ ${s.bedSpread} min : ${s.bedSpread <= 30 ? 'régulier' : s.bedSpread <= 60 ? 'assez variable' : 'très variable'}.`); if (s.weekGap !== null) f.push(`Week-end : ${s.weekGap === 0 ? 'comme en semaine' : `${sg(s.weekGap, fmtDuration)} par rapport à la semaine`}.`); return { title: 'Ton sommeil', facts: f, note: 'À l’adolescence, 8 à 10 heures par nuit sont recommandées (American Academy of Sleep Medicine).', chart: chartFor(d, 'sleep', 30, now), period: '30 jours', n: s.nights }; }
  if (id === 'progress') { const b = d.recordDefs.map((r) => benchmark(d, r, lastDays(now, 90))), up = b.filter((x) => x.trend === 'up').sort((x, y) => gain(y) - gain(x)), n = b.reduce((a, x) => a + x.n, 0); return { title: 'Tes progrès', facts: up.length ? up.slice(0, 5).map((x) => `${x.def.name} : ${x.text}.`) : ['Pas encore de progression mesurable : il faut deux valeurs comparables sur 90 jours.'], note: b.some((x) => x.trend === 'down') ? `En baisse : ${b.filter((x) => x.trend === 'down').map((x) => x.def.name).join(', ')}. Une mesure isolée ne suffit pas pour conclure.` : undefined, period: '90 jours', n }; }
  if (id === 'tired') { const f = fatigueByWeekday(d, lastDays(now, 90)), ok = f.filter((x) => x.n >= 2).sort((a, b) => b.avg! - a.avg!), n = f.reduce((a, x) => a + x.n, 0); return { title: 'Fatigue par jour', facts: ok.length >= 3 ? ok.slice(0, 3).map((x) => `${x.day} : ${String(x.avg).replace('.', ',')}/5 (${x.n} mesures).`) : [`Pas assez de mesures : ${n} sur 90 jours. Note ta fatigue deux fois pour chaque jour de la semaine.`], period: '90 jours', n }; }
  const r = loadVsFatigue(d, lastDays(now, 90)); return { title: 'Charge et fatigue', facts: [r.ok ? `${r.label}${r.r !== null ? ` (r = ${String(r.r).replace('.', ',')})` : ''}.` : `${r.label}.`], note: r.ok ? 'Ce lien ne prouve pas que l’un cause l’autre : école, stress et sommeil comptent aussi.' : 'Note ta fatigue et l’intensité de tes séances pour débloquer cette analyse.', period: '90 jours', n: r.n };
}
const gain = (b: ReturnType<typeof benchmark>) => (b.ref && b.last && b.ref.value ? Math.abs(b.last.value - b.ref.value) / b.ref.value + ((b.last.reps ?? 0) - (b.ref.reps ?? 0)) / Math.max(1, b.ref.reps ?? 1) : 0);
