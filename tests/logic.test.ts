/* Tests de la logique pure : modes, routines, sommeil, notifications. Lancer : npm test */
import assert from 'node:assert/strict';
import { DEFAULT_HABITS, DEFAULT_MODES, DEFAULT_SESSIONS, DEFAULT_SETTINGS, DEFAULT_SHOPPING } from '../src/data/defaults';
import { AppData, adventState, adventPoints, allRecords, computeScore, pointsBalance, nextAction, resolveMode, sleepStatus, sportFor, stepsFor, habitsFor, plannedSleep } from '../src/lib/logic';
import { buildPlan, inSchoolQuiet } from '../src/lib/notifPlan';
import { daysUntilChristmas, sleepDuration, toMin } from '../src/lib/time';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const fresh = (): AppData => ({
  settings: { ...clone(DEFAULT_SETTINGS), name: 'Antony', onboarded: true },
  modes: clone(DEFAULT_MODES), sessions: clone(DEFAULT_SESSIONS), habits: clone(DEFAULT_HABITS),
  logs: {}, workouts: [], shopping: clone(DEFAULT_SHOPPING), journal: {}, advent: {}, rewards: [], redemptions: [],
});

let passed = 0;
const test = (name: string, fn: () => void) => { fn(); passed++; console.log('✓', name); };

const MON = new Date(2026, 11, 7); // lundi 7 décembre 2026
const WED = new Date(2026, 11, 9);
const SAT = new Date(2026, 11, 12);
const MON2 = new Date(2026, 11, 21); // après la période intense

test('mode : intense jusqu’au 14/12, puis normal, week-end auto', () => {
  const d = fresh();
  assert.equal(resolveMode(d.settings, MON), 'intense');
  assert.equal(resolveMode(d.settings, SAT), 'weekend');
  assert.equal(resolveMode(d.settings, MON2), 'normal');
  d.settings.autoWeekend = false;
  assert.equal(resolveMode(d.settings, SAT), 'intense');
});

test('lundi : séance du matin → échauffement + séance, réveil 07:00', () => {
  const steps = stepsFor(fresh(), MON);
  assert.ok(steps.some((s) => s.kind === 'warmup'));
  assert.ok(steps.some((s) => s.kind === 'sport'));
  assert.equal(steps.find((s) => s.kind === 'wake')!.time, '07:00');
  assert.equal(steps.find((s) => s.kind === 'sleep')!.time, '23:00');
});

test('mercredi (repos) : pas de séance, réveil décalé à 07:30, petit-déj conservé', () => {
  const steps = stepsFor(fresh(), WED);
  assert.ok(!steps.some((s) => s.kind === 'sport' || s.kind === 'warmup'));
  assert.equal(steps.find((s) => s.kind === 'wake')!.time, '07:30');
  assert.equal(steps.find((s) => s.kind === 'meal' && s.block === 'morning')!.time, '08:00');
});

test('matin chargé : séance express, pas d’échauffement, réveil et petit-déj inchangés', () => {
  const d = fresh();
  d.logs['2026-12-07'] = { done: {}, postponed: {}, habits: {}, busyMorning: true };
  const sp = sportFor(d, MON);
  assert.equal(sp.express, true);
  const steps = stepsFor(d, MON);
  assert.ok(!steps.some((s) => s.kind === 'warmup'));
  assert.match(steps.find((s) => s.kind === 'sport')!.title, /Express/);
  assert.equal(steps.find((s) => s.kind === 'wake')!.time, '07:00');
  assert.ok(steps.some((s) => s.kind === 'meal' && s.block === 'morning'));
});

test('séance remplacée par du repos : la séance disparaît de la routine', () => {
  const d = fresh();
  d.logs['2026-12-07'] = { done: {}, postponed: {}, habits: {}, restInstead: true };
  assert.equal(sportFor(d, MON).session, null);
  assert.ok(!stepsFor(d, MON).some((s) => s.kind === 'sport'));
});

test('report d’une étape : nouvelle heure + tri', () => {
  const d = fresh();
  d.logs['2026-12-07'] = { done: {}, postponed: { 'i-homework': '17:45' }, habits: {} };
  const s = stepsFor(d, MON).find((x) => x.id === 'i-homework')!;
  assert.equal(s.time, '17:45');
  assert.equal(s.originalTime, '17:00');
  const times = stepsFor(d, MON).map((x) => toMin(x.time));
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('modification d’horaire d’une étape → reflétée dans le planning', () => {
  const d = fresh();
  d.modes.intense.steps = d.modes.intense.steps.map((s) => (s.id === 'i-sleep' ? { ...s, time: '22:30' } : s));
  assert.equal(stepsFor(d, MON).find((s) => s.kind === 'sleep')!.time, '22:30');
});

test('prochaine action : ignore ce qui est validé', () => {
  const d = fresh();
  const now = new Date(2026, 11, 7, 7, 1);
  assert.equal(nextAction(stepsFor(d, MON), now)!.kind, 'wake');
  d.logs['2026-12-07'] = { done: { 'i-wake': true }, postponed: {}, habits: {} };
  assert.equal(nextAction(stepsFor(d, MON), now)!.kind, 'water');
});

test('sommeil : 23:00 → 07:00 = 8 h ; nuit courte détectée', () => {
  assert.equal(sleepDuration('23:00', '07:00'), 480);
  const d = fresh();
  d.logs['2026-12-07'] = { done: {}, postponed: {}, habits: {}, sleep: { bed: '01:10', wake: '07:00' } };
  assert.equal(sleepStatus(d, MON).status, 'veryShort');
  d.logs['2026-12-07'].sleep = { bed: '23:30', wake: '07:00' };
  assert.equal(sleepStatus(d, MON).status, 'ok');
});

test('sommeil prévu : coucher de la veille', () => {
  const p = plannedSleep(fresh(), new Date(2026, 11, 8)); // mardi, veille lundi intense
  assert.equal(p.bed, '23:00');
  assert.equal(p.inBedMin, 480);
});

test('habitudes : pas de devoirs le week-end', () => {
  const d = fresh();
  assert.ok(habitsFor(d, MON).some((h) => h.id === 'h-homework'));
  assert.ok(!habitsFor(d, SAT).some((h) => h.id === 'h-homework'));
});

test('notifications : silence pendant les cours', () => {
  const d = fresh();
  assert.equal(inSchoolQuiet(d, MON, '10:00'), true);
  assert.equal(inSchoolQuiet(d, MON, '16:45'), false);
  assert.equal(inSchoolQuiet(d, SAT, '10:00'), false);
  d.modes.intense.steps.push({ id: 'x', time: '11:00', title: 'Test', desc: '', block: 'day', kind: 'other', days: [0, 1, 2, 3, 4], notify: true });
  const plan = buildPlan(d, new Date(2026, 11, 7, 6, 0), 1);
  assert.ok(!plan.some((n) => n.data.stepId === 'x'));
});

test('notifications : contenu, prénom, ordre et horizon', () => {
  const d = fresh();
  const plan = buildPlan(d, new Date(2026, 11, 7, 6, 0));
  assert.equal(plan[0].title, 'Réveil · 07:00');
  assert.equal(plan[0].body, 'Bonjour Antony, place à une nouvelle journée.');
  assert.ok(plan.some((n) => n.body === 'Il est temps de déconnecter.' && n.date.getHours() === 22 && n.date.getMinutes() === 45));
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i].date >= plan[i - 1].date);
  const keys = new Set(plan.map((n) => n.key));
  assert.equal(keys.size, plan.length, 'identifiants uniques');
  const lastDay = plan[plan.length - 1].date;
  assert.ok(lastDay < new Date(2026, 11, 21));
});

test('notifications : passent en horaires normaux après la période intense', () => {
  const d = fresh();
  const plan = buildPlan(d, new Date(2026, 11, 14, 23, 30), 2);
  // mardi 15 : mode normal → déconnexion 22:10
  assert.ok(plan.some((n) => n.data.day === '2026-12-15' && n.body === 'Il est temps de déconnecter.' && n.date.getHours() === 22 && n.date.getMinutes() === 10));
});

test('notifications : désactivation, étape validée, report, plafond iOS', () => {
  const d = fresh();
  const now = new Date(2026, 11, 7, 6, 0);
  d.modes.intense.steps = d.modes.intense.steps.map((s) => (s.id === 'i-dinner' ? { ...s, notify: false } : s));
  assert.ok(!buildPlan(d, now, 1).some((n) => n.data.stepId === 'i-dinner'));
  d.logs['2026-12-07'] = { done: { 'i-wake': true }, postponed: { 'i-water': '07:20' }, habits: {} };
  const p = buildPlan(d, now, 1);
  assert.ok(!p.some((n) => n.data.stepId === 'i-wake'));
  const w = p.find((n) => n.data.stepId === 'i-water')!;
  assert.equal(`${w.date.getHours()}:${w.date.getMinutes()}`, '7:20');
  assert.ok(buildPlan(d, now, 14, 60).length <= 60);
});

test('notifications : rappels d’habitudes activables', () => {
  const d = fresh();
  d.habits = d.habits.map((h) => (h.id === 'h-water' ? { ...h, reminder: true, reminderTime: '18:00' } : h));
  assert.ok(buildPlan(d, new Date(2026, 11, 7, 6, 0), 1).some((n) => n.data.habitId === 'h-water'));
});

test('Noël : compte à rebours', () => {
  assert.equal(daysUntilChristmas(new Date(2026, 11, 1, 9)), 24);
  assert.equal(daysUntilChristmas(new Date(2026, 11, 25, 9)), 0);
});

test('sport : seul repos le mercredi, dimanche bras/pecs/abdos', () => {
  const d = fresh();
  assert.equal(sportFor(d, WED).planned, null);
  assert.equal(sportFor(d, new Date(2026, 11, 13)).planned!.id, 'arms');
  assert.equal(sportFor(d, new Date(2026, 11, 11)).planned!.id, 'full');
  assert.ok(stepsFor(d, new Date(2026, 11, 11)).some((s) => s.kind === 'sport'), 'vendredi : séance du matin');
});

test('note du jour : cohérente avec le Sheet', () => {
  // journée du 17 juin (5 h 52 de devoirs) notée 98 % dans le Sheet
  assert.ok(computeScore({ homework: 352, business: 0, scroll: 35, videos: 37 }) >= 92);
  // gros scroll : note basse
  assert.ok(computeScore({ homework: 0, business: 10, scroll: 130, videos: 20 }) < 65);
  assert.ok(computeScore({ homework: 0, business: 0, scroll: 0, videos: 0 }) >= 70);
});

test('historique : Sheet importé + bilans de l’appli prioritaires', () => {
  const d = fresh();
  const n = allRecords(d).length;
  assert.equal(n, 123);
  d.journal['2026-11-23'] = { homework: 60, business: 60, scroll: 20, videos: 0, manualScore: 90 };
  d.journal['2026-12-01'] = { homework: 60, business: 60, scroll: 20, videos: 0 };
  const all = allRecords(d);
  assert.equal(all.length, 124);
  assert.equal(all.find((r) => r.date === '2026-11-23')!.score, 90);
});

test('Avent : verrouillage, jour J, rattrapage à moitié prix, solde', () => {
  const d = fresh();
  const dec5 = new Date(2026, 11, 5, 10);
  assert.equal(adventState(d, 6, dec5), 'locked');
  assert.equal(adventState(d, 5, dec5), 'today');
  assert.equal(adventState(d, 3, dec5), 'open');
  assert.equal(adventState(d, 1, new Date(2026, 10, 29)), 'locked');
  assert.equal(adventPoints(5, false), 35);
  assert.equal(adventPoints(5, true), 18);
  d.advent[5] = { date: '2026-12-05', late: false, points: 35 };
  d.redemptions = [{ id: 'x', rewardId: 'r', title: 'r', cost: 20, date: '2026-12-05' }];
  assert.deepEqual(pointsBalance(d), { earned: 35, spent: 20, balance: 15 });
  assert.equal(adventState(d, 5, dec5), 'done');
});

console.log(`\n${passed} tests OK`);
