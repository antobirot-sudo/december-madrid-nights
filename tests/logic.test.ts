/* Tests de NIVAL : cadrans, calculs, migrations, import/export, rappels, archives. Lancer : npm test */
import assert from 'node:assert/strict';
import { angleAt, angleDelta, clockDigit, dayAngle, fling, nightLength, rollTo, snapDay, TAU, weekScale } from '../src/lib/dial';
import { bedStats, change, covers, isBest, kindOf, lastDays, markOf, previous, series, showValue, span, summary } from '../src/lib/analysis';
import { bestOf } from '../src/lib/analysis';
import { dayEvents, dayRecap, nightMinutes } from '../src/lib/day';
import { heightFor, volumeFor } from '../src/lib/glass';
import { toNival } from '../src/lib/migrate';
import { toOrbit } from '../src/lib/orbit';
import { readImport, toCsv, toJson } from '../src/lib/io';
import { buildPlan } from '../src/lib/notifPlan';
import { DEFAULT_ROUTINE, regularity, slotState, withSteps } from '../src/lib/routine';
import { archives } from '../src/lib/archives';
import { canon, iconOf } from '../src/data/sports';
import { dayLabel, dur, favContainer, water } from '../src/lib/format';
import { sleepOf, waterGoal, weekDates, workoutsOn } from '../src/lib/nival';
import { AppData } from '../src/lib/logic';
import { addDays, dateKey } from '../src/lib/time';
import { widgetData } from '../src/widgets/data';
import { sleepSvg, waterSvg, weekSvg } from '../src/widgets/draw';
import { RecordDef } from '../src/types';

let n = 0;
const t = (name: string, f: () => void) => { try { f(); n++; } catch (e) { console.error('✗', name); throw e; } };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const now = new Date(2027, 0, 2, 18, 0), day = (k: number) => dateKey(addDays(now, -k));
const base = (): AppData => ({ settings: { name: 'A', photos: {} } as any, routine: clone(DEFAULT_ROUTINE), routineLog: {}, program: [], groupEx: {}, overrides: {}, recordDefs: [], recordEntries: [], sleep: {}, goals: [], measures: [], hydration: {}, meals: [], recovery: {}, reports: {}, waterLog: {}, containers: [], skin: { products: [], days: {} }, reminders: [], experiments: [], timerPresets: [], echo: { settings: { enabled: false, memory: true, shareSensitive: false, url: 'https://x.supabase.co', key: 'k' }, memories: [], conversations: [], ledger: {} }, workouts: [], advent: {}, adventOpened: {}, rewards: [], redemptions: [], face: { goals: [], photos: [], weeklyReminder: false }, disciplines: [], modes: {} as any, sessions: [], habits: [], logs: {}, shopping: [], journal: {}, sheetRows: [], sheetSync: {}, boxing: { date: '', checkins: {}, sessions: [], tests: [] }, prs: [] });
const w = (id: string, k: number, min: number, rpe?: number, sport = 'Musculation') => ({ id, date: day(k), sessionId: 'nival', title: sport, sport, status: 'done' as const, durationSec: min * 60, rpe, setsDone: 0, setsPlanned: 0 });

/* ───────── Cadrans ───────── */
t('Couronne : midi se franchit sans saut, dans les deux sens', () => {
  assert.ok(Math.abs(angleAt(100, 0, 100, 100)) < 1e-9); assert.ok(Math.abs(angleAt(200, 100, 100, 100) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(angleDelta(TAU - 0.1, 0.1) - 0.2) < 1e-9); assert.ok(Math.abs(angleDelta(0.1, TAU - 0.1) + 0.2) < 1e-9);
  // trois tours complets en avant puis en arrière : on revient exactement au départ
  let m = 0, a = 0; for (let i = 0; i < 360 * 3; i++) { const b = (a + TAU / 360) % TAU; m += (angleDelta(a, b) / TAU) * 60; a = b; } assert.ok(Math.abs(m - 180) < 1e-6);
  for (let i = 0; i < 360 * 3; i++) { const b = (a - TAU / 360 + TAU) % TAU; m += (angleDelta(a, b) / TAU) * 60; a = b; } assert.ok(Math.abs(m) < 1e-6);
});
t('Chiffres : 00:59 → 01:00, et seules les colonnes concernées bougent', () => {
  const at = (x: number) => [0, 1, 2, 3].map((c) => clockDigit(x, c as 0)).join('');
  assert.equal(at(59), '0059'); assert.equal(at(60), '0100'); assert.equal(at(59.6), '0100'); assert.equal(at(65), '0105'); assert.equal(at(720), '1200'); assert.equal(at(-3), '0000');
  assert.equal(at(64).slice(0, 3), at(65).slice(0, 3));
});
t('Défilement d’un chiffre : toujours par le chemin le plus court', () => { assert.equal(rollTo(9, 0, 10), 10); assert.equal(rollTo(0, 9, 10), -1); assert.equal(rollTo(5, 0, 6), 6); assert.equal(rollTo(12, 3, 10), 13); });
t('Règle : arrivée exacte sur un cran et bornée', () => { assert.equal(fling(45.3, 0, 0, 720).to, 45); assert.ok(Number.isInteger(fling(45.3, 37, 0, 720).to)); assert.equal(fling(2, -400, 0, 720).to, 0); assert.equal(fling(700, 900, 0, 720).to, 720); assert.ok(fling(0, 9999, 0, 720).ms <= 1300); });
t('Cadran de 24 h : sommeil à cheval sur minuit', () => { assert.equal(nightLength(22 * 60 + 30, 7 * 60), 510); assert.equal(nightLength(30, 8 * 60), 450); assert.equal(nightLength(0, 0), 1440); assert.equal(snapDay(dayAngle(1350), 5), 1350); assert.equal(snapDay(TAU - 0.0001, 5), 0); });
t('Semaine : échelle fixe sans objectif, objectif sinon', () => { assert.equal(weekScale(0, null), 600); assert.equal(weekScale(225, null), 600); assert.equal(weekScale(601, null), 1200); assert.equal(weekScale(225, 300), 300); });

/* ───────── Calculs ───────── */
t('Rien d’enregistré : aucun chiffre inventé', () => { const d = base(), s = summary(d, lastDays(now, 30)); assert.equal(s.sleep.avg, null); assert.equal(s.water.avg, null); assert.equal(s.sport.avg, null); assert.equal(s.sport.rpe, null); assert.equal(s.water.goalDays, null); assert.equal(waterGoal(d), null); });
t('Un jour absent reste absent, jamais zéro', () => { const d = base(); d.hydration = { [day(0)]: 1000 }; d.workouts = [w('a', 1, 60)]; for (const [m, k] of [['water', 1], ['sport', 1], ['sleep', 0], ['routine', 0]] as const) { const p = series(d, m, lastDays(now, 7)).points; assert.equal(p.length, 7); assert.equal(p.filter((x) => x.value !== null).length, k, m); assert.ok(p.every((x) => x.value !== 0)); } });
t('Périodes contiguës, jours → semaines → mois', () => { const a = lastDays(now, 30), b = previous(a); assert.equal(b.to, dateKey(addDays(new Date(2026, 11, 4), -1))); assert.equal(a.from, '2026-12-04'); assert.equal(span('2026-12-01', '2026-12-31').days, 31); assert.equal(series(base(), 'sport', lastDays(now, 90)).unit, 'semaine'); assert.equal(series(base(), 'sport', lastDays(now, 365)).unit, 'mois'); assert.equal(lastDays(new Date(2026, 9, 26), 7).from, '2026-10-20', 'changement d’heure'); });
t('Résumé : totaux, moyenne, effort sur les seules activités renseignées, anciens noms regroupés', () => { const d = base(); d.workouts = [w('a', 1, 60, 5), w('b', 2, 30), w('c', 3, 90, 8, 'Sport à l’école'), w('d', 4, 30, undefined, 'EPS'), { ...w('r', 1, 0), status: 'rest' as const }]; const s = summary(d, lastDays(now, 7)).sport; assert.equal(s.count, 4); assert.equal(s.minutes, 210); assert.equal(s.avg, 53); assert.equal(s.rpe, 6.5); assert.equal(s.rpeN, 2); assert.deepEqual(s.share[0], { label: 'EPS', count: 2, minutes: 120 }); });
t('Coucher moyen autour de minuit', () => { const s = bedStats(['23:50', '00:10', '00:00']); assert.equal(s.avg, '00:00'); assert.equal(s.spread, 10); assert.equal(bedStats([]).avg, null); });
t('Semaine commençant le dimanche ou le lundi', () => { assert.equal(dateKey(weekDates(now)[0]), '2026-12-28'); assert.equal(dateKey(weekDates(now, 6)[0]), '2026-12-27'); assert.equal(dateKey(weekDates(new Date(2027, 0, 3), 6)[0]), '2027-01-03'); });

t('Comparaison seulement si l’historique couvre la période précédente', () => { const q = previous(lastDays(now, 30)); assert.equal(covers([day(0), day(40)], q), false); assert.equal(covers([day(0), day(59)], q), true); assert.equal(covers([], q), false); });

/* ───────── Repères ───────── */
const def = (unit: string, better: 'up' | 'down' = 'up'): RecordDef => ({ id: 'r', name: 'X', unit, better, createdAt: day(40) }), e = (value: number, k: number, reps?: number) => ({ id: `${value}-${k}`, recId: 'r', value, reps, date: day(k) });
t('Repères : 6 → 8 tractions donne +2 répétitions', () => { const c = change(def('rép.'), e(6, 9), e(8, 0)); assert.deepEqual(c, { lines: ['+2 répétitions'], trend: 'up' }); assert.deepEqual(change(def('rép.'), e(8, 9), e(7, 0)).lines, ['−1 répétition']); });
t('Repères : charge et répétitions séparées, sens contraires = pas de conclusion', () => { const k = def('kg'); assert.deepEqual(change(k, e(30, 9, 8), e(32.5, 0, 6)), { lines: ['Charge +2,5 kg', '−2 répétitions'], trend: null }); assert.deepEqual(change(k, e(30, 9, 8), e(30, 0, 10)), { lines: ['Même charge', '+2 répétitions'], trend: 'up' }); assert.equal(change(k, e(30, 9, 8), e(32.5, 0, 8)).trend, 'up'); assert.equal(change(k, e(30, 9), e(40, 0, 5)).trend, null); });
t('Repères : un temps plus court est un progrès', () => { const d5 = def('s', 'down'); assert.equal(kindOf(d5), 'time'); assert.deepEqual(change(d5, e(1620, 9), e(1560, 0)), { lines: ['−1 min'], trend: 'up' }); assert.equal(showValue(d5, e(1575, 0)), '26 min 15'); assert.equal(kindOf(def('s')), 'duration'); });
t('Nouveau repère personnel : jamais pour la première mesure, ni à égalité', () => { const k = def('kg'); assert.equal(isBest(k, [], e(30, 0, 8)), false); assert.equal(isBest(k, [e(30, 3, 8)], e(30, 0, 8)), false); assert.equal(isBest(k, [e(30, 3, 8)], e(30, 0, 9)), true); assert.equal(isBest(k, [e(40, 3, 8)], e(30, 0, 8)), false); assert.equal(isBest(k, [e(40, 3, 5)], e(30, 0, 8)), true); assert.equal(isBest(def('s', 'down'), [e(1620, 3)], e(1600, 0)), true); const d = base(); d.recordDefs = [k]; d.recordEntries = [e(30, 0, 9), e(30, 5, 8)]; assert.equal(markOf(d, k).last!.reps, 9); });

/* ───────── Routine visage ───────── */
t('Routine : total du jour figé, jours choisis respectés', () => {
  const d = base(), k = day(0); let x = { ...d, routineLog: { [k]: withSteps(d, k, ['r-clean-am', 'r-moist-am'], true) } }; assert.deepEqual(x.routineLog[k].am, [2, 3]); assert.equal(slotState(x, k, 'am').complete, false);
  x = { ...x, routineLog: { [k]: withSteps(x, k, ['r-spf-am'], true) } }; assert.equal(slotState(x, k, 'am').complete, true); const r = regularity(x, now, 30); assert.equal(r.am, 1); assert.equal(r.logged, 1); assert.equal(r.days.filter((q) => q.am === null).length, 29);
  x.routine = [...x.routine, { id: 'z', name: 'Sérum', slot: 'am', days: [0], active: true }]; assert.equal(slotState(x, k, 'am').total, 3, 'samedi : le geste du lundi n’apparaît pas'); assert.equal(regularity(x, now, 30).am, 1);
  assert.deepEqual(withSteps(x, k, ['r-spf-am'], false).am, [2, 3]);
});

/* ───────── Migrations ───────── */
const OLD = { settings: { name: 'Antony', onboarded: true, sleepTargetH: 8.5, sheetAuto: true, photos: {} }, logs: { '2026-12-08': { done: {}, postponed: {}, habits: { 'h-cleanse': true, 'h-spf': true }, sleep: { bed: '23:00', wake: '07:00' } }, '2026-12-09': { done: {}, postponed: {}, habits: { 'h-spf': true } } }, workouts: [{ id: 'w1', date: '2026-12-07', sessionId: 'l-chest', title: 'Pecs', status: 'done', durationSec: 2700, rpe: 7, setsDone: 12, setsPlanned: 12, exercises: [{ name: 'Développé couché', sets: 4, reps: 8, kg: 60 }] }, { id: 'w2', date: '2026-12-09', sessionId: 'disc-Foot', title: 'Foot', status: 'done', durationSec: 2400, setsDone: 0, setsPlanned: 0 }, { id: 'w3', date: '2026-12-10', sessionId: 'rest', title: 'Récupération', status: 'rest', durationSec: 0, setsDone: 0, setsPlanned: 0 }], prs: [{ id: 'p1', name: 'développé couché', kg: 70, reps: 3, date: '2026-11-20' }], boxing: { date: '2026-12-22', checkins: { '2026-12-08': { energy: 4, soreness: 2 } }, sessions: [], tests: [{ date: '2026-12-10', id: 'pushups', value: 32 }] }, advent: { 1: { date: '2026-12-01', late: false, points: 10 } }, adventOpened: { 1: true }, redemptions: [], rewards: [], face: { goals: [], photos: [{ date: '2026-12-01', uri: 'file:///visage-1.jpg' }], weeklyReminder: true }, disciplines: ['Foot'] };
t('v9 → v12 : tout est conservé, rien n’est perdu en route', () => {
  const p = toOrbit(toNival(clone(OLD) as any, '2026-12-11')) as AppData;
  assert.deepEqual(p.workouts, OLD.workouts); assert.deepEqual(p.advent, OLD.advent); assert.deepEqual(p.face.photos, OLD.face.photos); assert.deepEqual(p.logs, OLD.logs); assert.deepEqual(p.disciplines, ['Foot']);
  assert.equal(sleepOf(p, '2026-12-08')!.minutes, 480); assert.equal(p.recordDefs.find((x) => x.name === 'Pompes max')!.unit, 'rép.'); assert.equal(p.recovery['2026-12-08'].energy, 4);
  assert.deepEqual(p.routineLog['2026-12-08'].am, [3, 3]); assert.deepEqual(p.routineLog['2026-12-08'].pm, [1, 1]); assert.deepEqual(p.routineLog['2026-12-09'].am, [2, 3]);
  assert.equal(p.settings.sleepGoalMin, undefined, 'la valeur par défaut ne devient pas un objectif'); assert.deepEqual(p.settings.favSports, ['Musculation', 'Foot', 'Natation']);
});
t('Migration relancée : aucun doublon', () => { const a = toOrbit(toNival(clone(OLD) as any, '2026-12-11')), b = toOrbit(toNival(clone(a), '2026-12-12')); assert.deepEqual(b, a); });
t('Anciens soins du visage → gestes, avec leur historique', () => { const p = toOrbit({ settings: { sleepTargetH: 9 }, skin: { products: [{ id: 'a', name: 'Gel', slot: 'both', freq: '', since: '' }, { id: 'b', name: 'Crème', slot: 'pm', freq: '', since: '', until: 'x' }], days: { '2026-12-30': { done: ['am:a', 'pm:a'] } } }, workouts: [], logs: {} }) as AppData; assert.deepEqual(p.routine.map((r) => [r.id, r.active]), [['am:a', true], ['pm:a', true], ['pm:b', false]]); assert.deepEqual(p.routineLog['2026-12-30'].pm, [1, 2]); assert.equal(p.settings.sleepGoalMin, 540); });

/* ───────── Import, export, archives ───────── */
t('Export puis import : rien en double, rien d’écrasé, clé du serveur absente', () => {
  const d = base(); d.workouts = [w('a', 1, 60, 5)]; d.sleep = { [day(0)]: { minutes: 480 } }; d.routineLog = { [day(0)]: { done: ['r-clean-am'], am: [1, 3], pm: [0, 2] } }; const txt = toJson(d, []); assert.ok(!txt.includes('supabase.co'));
  assert.equal(readImport(txt, d, (s) => s).added, 0); const cur = base(); cur.sleep = { [day(0)]: { minutes: 300 } }; const r = readImport(txt, cur, (s) => s); assert.equal(r.added, 2); assert.equal(r.patch!.sleep, undefined); assert.equal(r.patch!.workouts!.length, 1); assert.deepEqual(r.patch!.routineLog, d.routineLog);
  assert.equal(readImport('{"a":1}', cur, (s) => s).ok, false); assert.equal(readImport('pas du json', cur, (s) => s).ok, false);
});
t('Import : un repère du même nom est rattaché, pas dupliqué', () => { const a = base(), b = base(); a.recordDefs = [{ ...def('rép.'), id: 'A', name: 'Tractions' }]; b.recordDefs = [{ ...def('rép.'), id: 'B', name: 'tractions' }]; b.recordEntries = [{ id: 'e', recId: 'B', value: 8, date: day(1) }]; const r = readImport(toJson(b, []), a, (s) => s); assert.equal(r.patch!.recordDefs, undefined); assert.equal(r.patch!.recordEntries![0].recId, 'A'); });
t('CSV : guillemets et formules neutralisés', () => { const d = base(); d.workouts = [{ ...w('a', 1, 60, 5), notes: '=SOMME(A1), "ok"' }]; assert.ok(toCsv(d).seances.includes('"\'=SOMME(A1), ""ok"""')); });
t('Archives : tout ce qui n’a plus d’écran reste lisible', () => { const d = toOrbit(toNival(clone(OLD) as any, '2026-12-11')) as AppData; d.meals = [{ id: 'm', date: '2026-12-09', time: '13:00', text: 'Pâtes' }]; const a = archives(d, [{ id: 'n', date: '2026-12-10', kind: 'Observation', text: 'ok' }]), ids = a.map((x) => x.id); for (const x of ['advent', 'notes', 'recovery', 'meals', 'goals', 'program']) assert.ok(ids.includes(x), x); assert.ok(a.every((x) => x.rows.every((r) => r.title && !/undefined|NaN/.test(JSON.stringify(r))))); assert.deepEqual(archives(base(), []), []); });

/* ───────── Divers ───────── */
t('Écriture des valeurs', () => { assert.equal(dur(45), '45 min'); assert.equal(dur(60), '1 h'); assert.equal(dur(65), '1 h 05'); assert.equal(water(1500), '1,50 L'); assert.equal(water(1500, 'ml'), '1500 ml'); assert.equal(dayLabel(day(0), now), 'Aujourd’hui'); assert.equal(dayLabel(day(1), now), 'Hier'); assert.equal(dayLabel(day(2), now), 'Jeudi'); assert.equal(favContainer(base()).ml, 250); });
t('Sports : anciens intitulés rattachés, sport inconnu accepté', () => { assert.equal(canon('Sport à l’école'), 'EPS'); assert.equal(iconOf('Course'), 'run'); assert.equal(iconOf('Curling'), 'other'); });
t('Rappels : bons jours, et aucun rappel de sport si l’activité est déjà notée', () => { const d = base(); d.settings.sessionReminder = true; d.settings.sessionReminderTime = '20:30'; d.reminders = [{ id: 'r', title: 'Étirements', time: '20:00', days: [5], enabled: true }, { id: 's', title: 'Non', time: '20:00', days: [0, 1, 2, 3, 4, 5, 6], enabled: false }]; assert.equal(buildPlan(d, now, 14).length, 16); d.workouts = [w('a', 0, 60)]; assert.equal(buildPlan(d, now, 14).length, 15); });
t('Widgets : valides avec et sans données', () => { const d = base(); for (const x of [base(), Object.assign(d, { workouts: [w('a', 0, 65), w('b', 1, 800)], sleep: { [day(0)]: { minutes: 510, bed: '22:30', wake: '07:00' } }, hydration: { [day(0)]: 1500 } })]) { const v = widgetData(x, now); for (const s of [weekSvg(140, v.week.parts, v.week.goal), sleepSvg(140, v.sleep?.bed ?? -1, v.sleep?.wake ?? -1), waterSvg(140, v.water.ratio)]) { assert.ok(!/NaN|undefined|Infinity/.test(s)); assert.ok(s.length < 90000); } } assert.equal(workoutsOn(d, day(0)).length, 1); });
/* ───────── Alpes ───────── */
t('Journée : événements réels dans l’ordre, sans horaire inventé', () => {
  const d = base(), k = day(0), a = { ...w('a', 0, 45), time: '17:00' }, b = w('b', 0, 30);
  d.workouts = [a, b]; d.sleep[k] = { minutes: 510, bed: '22:30', wake: '07:00' }; d.sleep[dateKey(addDays(now, 1))] = { minutes: 480, bed: '23:00', wake: '07:00' };
  d.waterLog[k] = [{ id: 'e', ml: 250, at: new Date(2027, 0, 2, 12, 30).toISOString() }];
  const ev = dayEvents(d, k); assert.deepEqual(ev.map((e) => [e.time, e.title]), [['07:00', 'Réveil'], ['12:30', 'Eau'], ['17:00', 'Musculation'], ['23:00', 'Coucher'], [null, 'Musculation']]);
  assert.equal(dayEvents(base(), k).length, 0);
  const r = dayRecap(d, k); assert.equal(r.minutes, 75); assert.equal(r.count, 2); assert.equal(r.water, 0); assert.equal(r.rpe, null);
});
t('Nuit : durée réelle, minuit et changement d’heure compris', () => {
  assert.equal(nightMinutes('2027-01-02', '22:30', '07:00'), 510); assert.equal(nightMinutes('2027-01-02', '00:30', '07:00'), 390); assert.equal(nightMinutes('2027-01-02', '04:00', '12:30'), 510);
  if (new Date(2027, 2, 28, 12).getTimezoneOffset() !== new Date(2027, 2, 27, 12).getTimezoneOffset()) { assert.equal(nightMinutes('2027-03-28', '23:00', '07:00'), 420); assert.equal(nightMinutes('2027-10-31', '23:00', '07:00'), 540); }
});
t('Verre : le niveau correspond exactement au volume', () => {
  for (const k of [0.72, 0.9]) { assert.ok(Math.abs(heightFor(0, k)) < 1e-9); assert.ok(Math.abs(heightFor(1, k) - 1) < 1e-9); for (let f = 0; f <= 1; f += 0.05) assert.ok(Math.abs(volumeFor(heightFor(f, k), k) - f) < 1e-9); }
  assert.ok(heightFor(0.5, 0.72) > 0.5); // plus étroit en bas : la moitié du volume monte au-delà de la moitié
});
t('Record : meilleure valeur comparable, temps plus court ou planche plus longue', () => {
  const e = (id: string, value: number, k: number, reps?: number) => ({ id, recId: 'r', value, date: day(k), reps });
  const up: RecordDef = { id: 'r', name: 'Planche', unit: 's', better: 'up', createdAt: '' }, down: RecordDef = { ...up, better: 'down' }, kg: RecordDef = { ...up, unit: 'kg' };
  assert.equal(bestOf(up, [e('a', 60, 3), e('b', 90, 2), e('c', 80, 1)])?.id, 'b'); assert.equal(bestOf(down, [e('a', 1620, 3), e('b', 1560, 2), e('c', 1600, 1)])?.id, 'b');
  assert.equal(bestOf(kg, [e('a', 40, 3, 5), e('b', 40, 2, 8), e('c', 37.5, 1, 12)])?.id, 'b'); assert.equal(bestOf(up, []), null);
});
t('Graphique : un repos noté vaut zéro, un jour sans rien reste vide', () => {
  const d = base(); d.workouts = [w('a', 2, 30), { ...w('b', 1, 0), status: 'rest' as const }];
  assert.deepEqual(series(d, 'sport', lastDays(now, 3)).points.map((p) => p.value), [30, 0, null]); assert.equal(summary(d, lastDays(now, 3)).sport.count, 1);
});

console.log(`NIVAL : ${n} tests OK`);
