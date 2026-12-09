/* Tests de la logique pure : modes, routines, sommeil, notifications. Lancer : npm test */
import assert from 'node:assert/strict';
import { DEFAULT_HABITS, DEFAULT_MODES, DEFAULT_SESSIONS, DEFAULT_SETTINGS, DEFAULT_SHOPPING } from '../src/data/defaults';
import { AppData, adventState, adventPoints, allRecords, computeScore, pointsBalance, nextAction, resolveMode, sleepStatus, sportFor, stepsFor, habitsFor, plannedSleep } from '../src/lib/logic';
import { buildPlan, inSchoolQuiet } from '../src/lib/notifPlan';
import { daysUntilChristmas, sleepDuration, toMin } from '../src/lib/time';
import { parseCsv, parseDuration, rowsFromTable } from '../src/lib/sheetSync';
import { SHEET_HISTORY } from '../src/data/history';
import { boxingPlan, daysToFight, goalsProgress } from '../src/lib/boxing';
import { ADVENT } from '../src/data/advent';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const fresh = (): AppData => ({
  settings: { ...clone(DEFAULT_SETTINGS), name: 'Antony', onboarded: true },
  modes: clone(DEFAULT_MODES), sessions: clone(DEFAULT_SESSIONS), habits: clone(DEFAULT_HABITS),
  logs: {}, workouts: [], shopping: clone(DEFAULT_SHOPPING), journal: {}, advent: {}, rewards: [], redemptions: [], sheetRows: [], sheetSync: {}, face: { goals: [], photos: [], weeklyReminder: true },
  boxing: { date: '2026-12-22', checkins: {}, sessions: [], tests: [] }, adventOpened: {}, prs: [], disciplines: [],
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
  assert.equal(steps.find((s) => s.kind === 'sleep')!.time, '22:30');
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
  d.modes.intense.steps = d.modes.intense.steps.map((s) => (s.id === 'i-sleep' ? { ...s, time: '22:15' } : s));
  assert.equal(stepsFor(d, MON).find((s) => s.kind === 'sleep')!.time, '22:15');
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
  assert.equal(p.bed, '22:30');
  assert.equal(p.inBedMin, 510);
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
  assert.ok(plan.some((n) => n.body === 'Dents, fil dentaire, et on déconnecte.' && n.date.getHours() === 22 && n.date.getMinutes() === 5));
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
  assert.ok(plan.some((n) => n.data.day === '2026-12-15' && n.body === 'Dents, fil dentaire, et on déconnecte.' && n.date.getHours() === 22 && n.date.getMinutes() === 10));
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

test('historique : Sheet importé, il garde la priorité sur un bilan de l’appli', () => {
  const d = fresh();
  const n = allRecords(d).length;
  assert.equal(n, 123);
  d.journal['2026-11-23'] = { homework: 60, business: 60, scroll: 20, videos: 0, manualScore: 90 };
  d.journal['2026-12-01'] = { homework: 60, business: 60, scroll: 20, videos: 0 };
  const all = allRecords(d);
  assert.equal(all.length, 124);
  assert.equal(all.find((r) => r.date === '2026-11-23')!.score, 82);
});

test('Avent : verrouillage, jour J, rattrapage à moitié prix, solde', () => {
  const d = fresh();
  const dec5 = new Date(2026, 11, 5, 10);
  assert.equal(adventState(d, 6, dec5), 'locked');
  assert.equal(adventState(d, 5, dec5), 'today');
  assert.equal(adventState(d, 3, dec5), 'open');
  assert.equal(adventState(d, 1, new Date(2026, 10, 29)), 'locked');
  assert.equal(adventPoints(5, false), 35);
  assert.equal(adventPoints(5, true), 35); // jours 1 à 7 : rattrapage plein tarif
  assert.equal(adventPoints(12, true), 18); // ensuite : moitié
  d.advent[5] = { date: '2026-12-05', late: false, points: 35 };
  d.redemptions = [{ id: 'x', rewardId: 'r', title: 'r', cost: 20, date: '2026-12-05' }];
  assert.deepEqual(pointsBalance(d), { earned: 35, spent: 20, balance: 15 });
  assert.equal(adventState(d, 5, dec5), 'done');
});

test('Sheet : durées écrites à la main', () => {
  assert.equal(parseDuration('1h 55min'), 115);
  assert.equal(parseDuration('2h30'), 150);
  assert.equal(parseDuration('1h'), 60);
  assert.equal(parseDuration('45 min'), 45);
  assert.equal(parseDuration('0 mmin'), 0);
  assert.equal(parseDuration('50 minn'), 50);
  assert.equal(parseDuration('2h 06'), 126);
  assert.equal(parseDuration('devoirs'), null);
});

test('Sheet : CSV complet → 123 journées aux bonnes dates', () => {
  const NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m} min`);
  const lines = ['"","activité","","","","devoirs","buisness","scroll","vidéo aprendre","journée productive?"'];
  SHEET_HISTORY.forEach(([date, h, b, sc, v, score], i) => {
    const d = new Date(date + 'T12:00:00');
    if (i === 60) lines.push('"","","","","vendredi 26","devoirs","buisness","scroll","vidéo aprendre",""'); // en-tête répété
    lines.push(`"${i < 30 ? i + 'h00' : ''}","activité, avec virgule","","${i === 64 ? 'aout' : ''}","${NAMES[(d.getDay() + 6) % 7]} ${d.getDate()}","${fmt(h)}","${fmt(b)}","${fmt(sc)}","${fmt(v)}","${score}%"`);
  });
  const rows = rowsFromTable(parseCsv(lines.join('\n')), '2026-04-27', new Date(2026, 10, 29));
  assert.equal(rows.length, SHEET_HISTORY.length);
  rows.forEach((r, i) => {
    assert.equal(r.date, SHEET_HISTORY[i][0]);
    assert.equal(r.score, SHEET_HISTORY[i][5]);
    assert.equal(r.homework, SHEET_HISTORY[i][1]);
  });
});

test('Sheet : une nouvelle ligne de décembre est datée, le futur est ignoré', () => {
  const csv = '"","","","","lundi 23","0 min","3h 40min","22 min","30 min","82%"\n"","","","","mardi 1","1h 10min","40 min","15 min","20 min","88%"\n"","","","","mercredi 2","1h","1h","10 min","0 min","90%"';
  const rows = rowsFromTable(parseCsv(csv), '2026-11-23', new Date(2026, 11, 1, 23, 59));
  assert.deepEqual(rows.map((r) => r.date), ['2026-11-23', '2026-12-01']);
  assert.equal(rows[1].homework, 70);
});

test('Stats : le Sheet synchronisé fait foi, le bilan de l’appli comble les trous', () => {
  const d = fresh();
  d.sheetRows = [{ date: '2026-12-01', homework: 70, business: 40, scroll: 15, videos: 20, score: 88 }];
  d.journal['2026-12-01'] = { homework: 0, business: 0, scroll: 200, videos: 0 };
  d.journal['2026-12-02'] = { homework: 60, business: 0, scroll: 0, videos: 0, manualScore: 75 };
  const all = allRecords(d);
  assert.equal(all.find((r) => r.date === '2026-12-01')!.score, 88);
  assert.equal(all.find((r) => r.date === '2026-12-02')!.score, 75);
});

test('Boxe : mercredi = récupération', () => {
  assert.equal(boxingPlan(fresh(), WED).session.focus, 'recup');
});

test('Boxe : muscu notée aujourd’hui → complément boxe, nuit très courte → récup', () => {
  const d = fresh();
  d.workouts.push({ id: 'w1', date: '2026-12-07', sessionId: 'x', title: 'Pecs', status: 'done', durationSec: 2400, setsDone: 10, setsPlanned: 10 });
  d.logs['2026-12-07'] = { done: {}, postponed: {}, habits: {}, sleep: { bed: '23:00', wake: '07:00' } };
  assert.equal(boxingPlan(d, MON).session.focus, 'complement'); // séance notée ce jour
  d.logs['2026-12-07'].sleep = { bed: '02:30', wake: '07:00' };
  d.boxing.checkins['2026-12-07'] = { energy: 1, soreness: 4 };
  assert.equal(boxingPlan(d, MON).session.focus, 'recup');
});

test('Boxe : en forme sans muscu → séance intense, jamais le même thème que la veille', () => {
  const d = fresh();
  const THU = new Date(2026, 11, 10);
  d.logs['2026-12-10'] = { done: {}, postponed: {}, habits: {}, sleep: { bed: '22:30', wake: '07:15' } };
  d.boxing.checkins['2026-12-10'] = { energy: 5, soreness: 1 };
  d.boxing.sessions.push({ date: '2026-12-09', focus: 'cardio', minutes: 30, effort: 5 });
  const f = boxingPlan(d, THU).session.focus;
  assert.ok(['explosif', 'vitesse', 'force'].includes(f), f);
});

test('Boxe : compte à rebours et objectifs depuis le test de départ', () => {
  const d = fresh();
  assert.equal(daysToFight(d, MON), 15);
  d.boxing.tests.push({ date: '2026-12-08', id: 'pushups', value: 30 }, { date: '2026-12-15', id: 'pushups', value: 33 });
  const g = goalsProgress(d).find((x) => x.test === 'pushups')!;
  assert.equal(g.target, 36);
  assert.equal(g.ratio, 0.5);
});

test('Avent : 24 défis, chacun avec une condition de réussite', () => {
  assert.equal(ADVENT.length, 24);
  assert.ok(ADVENT.every((c) => c.goal.length > 5));
});

test('Défi « lever tôt » : rappel la veille à 20:00 avec heures de coucher et de réveil, puis 30 min avant le coucher', () => {
  const d = fresh();
  const plan = buildPlan(d, new Date(2026, 11, 7, 10, 0));
  const eve = plan.find((n) => n.key === '2026-12-07_advent-next')!;
  assert.ok(eve.title.includes('Avant le soleil'));
  assert.ok(eve.body.includes('22:00') && eve.body.includes('07:30'));
  const bed = plan.find((n) => n.key === '2026-12-07_advent-bed')!;
  assert.equal(bed.date.getHours() * 60 + bed.date.getMinutes(), 21 * 60 + 30);
});

console.log(`\n${passed} tests OK`);

test('Records : meilleure charge par exercice, nouveau record détecté', async () => {
  const { recordsOf, newRecords } = await import('../src/lib/records');
  const d = fresh();
  d.workouts.push({ id: 'w2', date: '2026-12-01', sessionId: 'x', title: 'Pecs', status: 'done', durationSec: 0, setsDone: 3, setsPlanned: 3, exercises: [{ name: 'Développé couché', sets: 3, reps: 8, kg: 60 }, { name: 'Pompes', sets: 3, reps: 20 }] });
  d.prs.push({ id: 'p1', name: 'développé couché', kg: 70, reps: 3, date: '2026-11-20' });
  const r = recordsOf(d).find((x) => x.name.toLowerCase() === 'développé couché')!;
  assert.equal(r.kg, 70);
  assert.equal(newRecords(d, [{ name: 'Développé couché', kg: 72.5, reps: 1 }, { name: 'Pompes', reps: 18 }]).length, 1);
});
