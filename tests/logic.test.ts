/* Tests de la logique pure de NIVAL et de la migration des données. Lancer : npm test */
import assert from 'node:assert/strict';
import { toNival } from '../src/lib/migrate';
import { DEFAULT_PROGRAM } from '../src/data/nival';
import { periodSeries, periodStats, waterGoal, waterMonth, waterOf, fmtLiters, sportTrend, activityShare, beats, bestOf, entriesOf, monthSummary, planFor, recordsSince, sleepAverage, sleepOf, weeklyMinutes, workoutsOn } from '../src/lib/nival';
import { buildPlan } from '../src/lib/notifPlan';
import { monthlyReportText } from '../src/ai/prompts';
import { adventPoints, adventState, AppData } from '../src/lib/logic';
import { ADVENT } from '../src/data/advent';

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed++; console.log('✓', name); };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/* Données réalistes au format de l’ancienne appli (version 9). */
const OLD = {
  settings: { name: 'Antony', onboarded: true, sleepTargetH: 8.5, sheetAuto: true, photos: {} },
  logs: {
    '2026-12-08': { done: {}, postponed: {}, habits: { 'h-cleanse': true }, sleep: { bed: '23:00', wake: '07:00' } },
    '2026-12-09': { done: {}, postponed: {}, habits: {}, sleep: { bed: '22:30', wake: '06:45' } },
  },
  workouts: [
    { id: 'w1', date: '2026-12-07', sessionId: 'l-chest', title: 'Pecs', status: 'done', durationSec: 2700, rpe: 7, setsDone: 12, setsPlanned: 12, exercises: [{ name: 'Développé couché', sets: 4, reps: 8, kg: 60 }, { name: 'Pompes', sets: 3, reps: 20 }] },
    { id: 'w2', date: '2026-12-09', sessionId: 'custom', title: 'Natation', status: 'done', durationSec: 2400, rpe: 5, setsDone: 0, setsPlanned: 0 },
    { id: 'w3', date: '2026-12-10', sessionId: 'rest', title: 'Récupération', status: 'rest', durationSec: 0, setsDone: 0, setsPlanned: 0 },
  ],
  prs: [{ id: 'p1', name: 'développé couché', kg: 70, reps: 3, date: '2026-11-20' }],
  boxing: { date: '2026-12-22', checkins: { '2026-12-08': { energy: 4, soreness: 2 } }, sessions: [], tests: [{ date: '2026-12-10', id: 'pushups', value: 32 }, { date: '2026-12-10', id: 'reflex', value: 310 }] },
  advent: { 1: { date: '2026-12-01', late: false, points: 10 }, 5: { date: '2026-12-06', late: true, points: 35 } },
  adventOpened: { 1: true, 5: true },
  redemptions: [], rewards: [], face: { goals: [], photos: [{ date: '2026-12-01', uri: 'file:///visage-1.jpg' }], weeklyReminder: true },
  disciplines: ['Foot'],
};

const migrated = () => toNival(clone(OLD) as Record<string, any>, '2026-12-11') as unknown as AppData;

test('Migration : Avent, séances, photos et anciennes données conservées à l’identique', () => {
  const p = migrated();
  assert.deepEqual(p.advent, OLD.advent);
  assert.deepEqual(p.adventOpened, OLD.adventOpened);
  assert.equal(p.workouts.length, 3);
  assert.deepEqual(p.workouts[0], OLD.workouts[0]);
  assert.deepEqual(p.face.photos, OLD.face.photos);
  assert.deepEqual(p.logs, OLD.logs);
  assert.deepEqual(p.prs, OLD.prs);
  assert.deepEqual(p.boxing.tests, OLD.boxing.tests);
  assert.deepEqual(p.disciplines, ['Foot']);
});

test('Migration : anciens records, charges des séances et tests de boxe → records NIVAL', () => {
  const p = migrated();
  const dc = p.recordDefs.find((d) => d.name.toLowerCase() === 'développé couché' && d.unit === 'kg')!;
  assert.ok(dc);
  assert.deepEqual(entriesOf(p, dc.id).map((e) => e.value), [70, 60]);
  assert.equal(bestOf(dc, entriesOf(p, dc.id))!.value, 70);
  const pompes = p.recordDefs.find((d) => d.name === 'Pompes' && d.unit === 'rép.')!;
  assert.equal(entriesOf(p, pompes.id)[0].value, 20);
  const reflex = p.recordDefs.find((d) => d.name === 'Réflexes')!;
  assert.equal(reflex.better, 'down');
  assert.equal(p.recordDefs.find((d) => d.name === 'Pompes max')!.unit, 'rép.');
});

test('Migration : sommeil, récupération, objectif Road to Boxing, synchro du Sheet coupée', () => {
  const p = migrated();
  assert.equal(p.sleep['2026-12-08'].minutes, 480);
  assert.equal(p.sleep['2026-12-09'].minutes, 495);
  assert.deepEqual(p.recovery['2026-12-08'], { energy: 4, soreness: 2 });
  assert.equal(p.goals[0].title, 'Road to Boxing');
  assert.equal(p.goals[0].date, '2026-12-22');
  assert.equal(p.settings.sheetAuto, false);
  assert.equal(p.program.length, 7);
});

test('Migration : relancée deux fois, rien n’est dupliqué', () => {
  const once = migrated();
  const twice = toNival(clone(once) as Record<string, any>, '2026-12-12') as unknown as AppData;
  assert.equal(twice.recordDefs.length, once.recordDefs.length);
  assert.equal(twice.recordEntries.length, once.recordEntries.length);
  assert.equal(twice.goals.length, 1);
});

test('Programme : répartition officielle et ajustements d’un jour', () => {
  const p = migrated();
  assert.deepEqual(DEFAULT_PROGRAM[0].groups, ['Biceps', 'Abdominaux', 'Pectoraux']);
  const fri = new Date(2026, 11, 11);
  assert.deepEqual(planFor(p, fri).groups, ['Pectoraux', 'Biceps et triceps', 'Abdominaux']);
  p.overrides['2026-12-11'] = { status: 'cancel' };
  assert.equal(planFor(p, fri).status, 'cancel');
  p.overrides['2026-12-11'] = { status: 'replace', groups: ['Cardio'] };
  assert.deepEqual(planFor(p, fri).groups, ['Cardio']);
  p.overrides['2026-12-11'] = { status: 'light' };
  assert.equal(planFor(p, fri).status, 'light');
});

test('Séances : le repos noté n’est pas une séance, minutes par semaine exactes', () => {
  const p = migrated();
  assert.equal(workoutsOn(p, '2026-12-10').length, 0);
  const w = weeklyMinutes(p, new Date(2026, 11, 11), 2);
  assert.equal(w[1].minutes, 85); // lun. 7 (45 min) + mer. 9 (40 min)
  assert.equal(w[0].minutes, 0);
  const share = activityShare(p, '2026-12-01', '2026-12-31');
  assert.deepEqual(share.map((s) => s.label).sort(), ['Musculation', 'Natation']);
});

test('Sommeil : nuit du jour et moyennes', () => {
  const p = migrated();
  p.sleep['2026-12-10'] = { minutes: 450, quality: 4 };
  assert.equal(sleepOf(p, '2026-12-10')!.quality, 4);
  const avg = sleepAverage(p, new Date(2026, 11, 10), 7)!;
  assert.equal(avg.count, 3);
  assert.equal(avg.minutes, Math.round((480 + 495 + 450) / 3));
  assert.equal(avg.quality, 4);
});

test('Records : sens du record et records battus dans une période', () => {
  const p = migrated();
  const reflex = p.recordDefs.find((d) => d.name === 'Réflexes')!;
  assert.equal(beats(reflex, entriesOf(p, reflex.id), 300), true);
  assert.equal(beats(reflex, entriesOf(p, reflex.id), 320), false);
  const dec = recordsSince(p, '2026-12-01', '2026-12-31').map((r) => r.def.name);
  assert.ok(dec.includes('Pompes max'));
  assert.ok(!dec.includes('développé couché') && !dec.includes('Développé couché'), 'le 60 kg de décembre ne bat pas le 70 kg de novembre');
});

test('Bilan mensuel : uniquement des chiffres réels, consigne de ne rien inventer', () => {
  const p = migrated();
  const s = monthSummary(p, '2026-12', new Date(2026, 11, 11));
  assert.equal(s.sessions, 2);
  assert.equal(s.minutes, 85);
  assert.equal(s.avgRpe, 6);
  assert.equal(s.sleep!.count, 2);
  const txt = monthlyReportText(s, { age: 16, goals: [{ title: 'Road to Boxing', date: '2026-12-22' }] });
  assert.ok(txt.includes('N’invente aucun chiffre'));
  assert.ok(txt.includes('Séances réalisées : 2 (85 min'));
  assert.ok(txt.includes('Âge : 16 ans'));
  assert.ok(!txt.includes('visage-1.jpg'));
});

test('Avent : points et états inchangés', () => {
  assert.equal(adventPoints(5, true), 35);
  assert.equal(adventState(migrated(), 1, new Date(2026, 11, 11)), 'done');
  assert.equal(ADVENT.length, 24);
});

test('Rappels : séance du jour (si rien noté) et défi de la veille', () => {
  const p = migrated();
  p.settings.sessionReminder = true;
  p.settings.sessionReminderTime = '17:30';
  p.settings.adventReminder = true;
  const plan = buildPlan(p, new Date(2026, 11, 11, 9, 0), 2);
  assert.ok(plan.some((n) => n.key === '2026-12-11_session'));
  assert.ok(plan.some((n) => n.key === '2026-12-11_advent-next'));
  p.workouts.push({ id: 'w9', date: '2026-12-11', sessionId: 'nival', title: 'Pecs', status: 'done', durationSec: 1800, setsDone: 0, setsPlanned: 0 });
  assert.ok(!buildPlan(p, new Date(2026, 11, 11, 9, 0), 1).some((n) => n.key === '2026-12-11_session'));
});

test('Hydratation : objectif, moyenne mensuelle, migration sans clé', () => {
  const p = migrated();
  assert.equal(waterGoal(p), 2500);
  assert.equal(waterOf(p, '2026-12-11'), 0); // données migrées sans hydratation
  p.hydration = { '2026-12-10': 2500, '2026-12-11': 1250 };
  assert.equal(waterMonth(p, '2026-12'), 75);
  assert.equal(waterMonth(p, '2026-11'), null);
  assert.equal(fmtLiters(1900), '1,9 L');
  assert.equal(sportTrend(p, new Date(2026, 11, 11)), null); // pas de mois précédent : aucun pourcentage inventé
});

test('Statistiques 7 j / 30 j : séries et agrégats sans valeur inventée', () => {
  const p = migrated();
  p.hydration = { '2026-12-10': 2500, '2026-12-11': 1250 };
  const now = new Date(2026, 11, 11);
  const s7 = periodSeries(p, now, 7);
  const s30 = periodSeries(p, now, 30);
  assert.equal(s7.length, 7);
  assert.equal(s30.length, 30);
  assert.equal(s7[6].key, '2026-12-11');
  assert.equal(s7[0].key, '2026-12-05');
  const st = periodStats(s7, 2500);
  assert.equal(st.waterDays, 1);
  assert.equal(st.waterAvg, 1875);
  assert.equal(st.waterBest, 2500);
  assert.equal(st.sessions, s7.reduce((a, d) => a + d.sessions.length, 0));
  const empty = periodStats(periodSeries(p, new Date(2025, 0, 10), 7), 2500);
  assert.equal(empty.sessions, 0);
  assert.equal(empty.sleepAvg, null);
  assert.equal(empty.waterAvg, null);
  assert.equal(empty.avgPerSession, null);
});

console.log(`\n${passed} tests OK`);
