const DEFAULT_SHEET_ID = '1EEBbNvox9_lnUJ0rvIwWfR5Nb_DZhsm_wlal8exJW3A';
const DEFAULT_SHEET_TAB = 'tableau prod. 1/2 heure';
import { FaceState, Habit, Mode, ModeConfig, Session, Settings, ShopItem, Step, Weekday } from '../types';

const WEEK: Weekday[] = [0, 1, 2, 3, 4];
const WEEKEND: Weekday[] = [5, 6];
const ALL: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

const s = (p: Omit<Step, 'days'> & { days?: Weekday[] }): Step => ({ days: WEEK, ...p });

/* ───────────── Matin (semaine, communs aux modes Normal et Intense) ───────────── */
const morning = (prefix: string): Step[] => [
  s({ id: `${prefix}-wake`, time: '07:00', title: 'Réveil', desc: 'Lumière, rideaux ouverts. Pas de téléphone pendant 10 minutes.', block: 'morning', kind: 'wake', notify: true, message: 'Bonjour {name}, place à une nouvelle journée.' }),
  s({ id: `${prefix}-water`, time: '07:05', title: 'Eau & balcon', desc: 'Un grand verre d’eau, deux minutes d’air frais sur le balcon.', block: 'morning', kind: 'water', notify: true, message: 'Un verre d’eau et un moment sur ton balcon.' }),
  s({ id: `${prefix}-warmup`, time: '07:08', title: 'Échauffement', desc: 'Mobilité épaules, hanches, chevilles. 7 minutes, sans forcer.', block: 'morning', kind: 'warmup', sportOnly: true, notify: false }),
  s({ id: `${prefix}-sport`, time: '07:15', title: 'Séance du matin', desc: 'Technique propre, aucune douleur. Ta séance du jour t’attend dans Sport.', block: 'morning', kind: 'sport', sportOnly: true, notify: true, message: 'Ta séance est prête. Écoute ton énergie du jour.' }),
  s({ id: `${prefix}-shower`, time: '07:45', title: 'Douche, dents & cheveux', desc: 'Dents 2 min, eau froide sur le visage, après-shampoing ou crème sans rinçage, pas de sèche-cheveux chaud.', block: 'morning', kind: 'care', notify: false }),
  s({ id: `${prefix}-breakfast`, time: '08:00', title: 'Petit-déjeuner', desc: 'Œufs, pain ou avoine, yaourt, fruit. Non négociable.', block: 'morning', kind: 'meal', notify: true, message: 'Petit-déjeuner complet avant de partir.' }),
];

/* ───────────── Modes ───────────── */
const normalSteps: Step[] = [
  ...morning('n'),
  s({ id: 'n-snack', time: '16:45', title: 'Goûter', desc: 'Tartines, banane, yaourt ou fruits à coque.', block: 'day', kind: 'meal', notify: true, message: 'Après les cours : goûter, puis devoirs.' }),
  s({ id: 'n-homework', time: '17:15', title: 'Devoirs', desc: 'Le plus dur d’abord. Téléphone dans une autre pièce.', block: 'day', kind: 'work', notify: true, message: 'Devoirs, puis ton projet.' }),
  s({ id: 'n-business', time: '19:00', title: 'Le Hallier', desc: 'Un seul objectif concret pour ce bloc.', block: 'day', kind: 'work', notify: false }),
  s({ id: 'n-dinner', time: '20:30', title: 'Dîner & pause', desc: 'Repas en famille, écran fermé.', block: 'night', kind: 'meal', notify: true, message: 'Prends le temps de dîner.' }),
  s({ id: 'n-walk', time: '21:00', title: 'Marche 10 min', desc: 'Après le dîner : digestion, énergie, sommeil plus facile.', block: 'night', kind: 'other', notify: false }),
  s({ id: 'n-prep', time: '22:00', title: 'Préparer demain', desc: 'Sac, tenue, affaires de sport, gourde.', block: 'night', kind: 'prep', notify: true, message: 'Prépare tes affaires pour demain.' }),
  s({ id: 'n-neck', time: '21:45', title: 'Cou & posture · 5 min', desc: 'Rentrés de menton, flexions et extensions de cou. Détails dans Habitudes → Visage.', block: 'night', kind: 'other', notify: false }),
  s({ id: 'n-winddown', time: '22:10', title: 'Dents & déconnexion', desc: 'Brossage 2 min + fil dentaire, écrans coupés, lumière basse.', block: 'night', kind: 'winddown', notify: true, message: 'Dents, fil dentaire, et on déconnecte.' }),
  s({ id: 'n-sleep', time: '22:30', title: 'Coucher', desc: 'Au lit entre 22:00 et 22:30, pour 8 h 30 avant un réveil à 07:00.', block: 'night', kind: 'sleep', notify: false }),
];

const intenseSteps: Step[] = [
  ...morning('i'),
  s({ id: 'i-snack', time: '16:45', title: 'Goûter', desc: 'Recharge avant le premier bloc.', block: 'day', kind: 'meal', notify: true, message: 'Après les cours : goûter, puis devoirs.' }),
  s({ id: 'i-homework', time: '17:00', title: 'Bloc 1 — Devoirs', desc: 'Pomodoro 45/10. Le plus urgent en premier.', block: 'day', kind: 'work', notify: true, message: 'Devoirs, puis ton projet.' }),
  s({ id: 'i-business', time: '18:45', title: 'Bloc 2 — Le Hallier', desc: 'Les tâches qui font avancer, pas la veille.', block: 'day', kind: 'work', notify: false }),
  s({ id: 'i-dinner', time: '20:30', title: 'Dîner & pause', desc: 'Vraie coupure. Pas de travail à table.', block: 'night', kind: 'meal', notify: true, message: 'Prends le temps de dîner.' }),
  s({ id: 'i-lastblock', time: '21:00', title: 'Dernier bloc de travail', desc: 'Finir, réviser, ou boucler une tâche business.', block: 'night', kind: 'work', notify: false }),
  s({ id: 'i-stop', time: '21:45', title: 'Fin du travail', desc: 'Ce qui n’est pas fini attendra demain.', block: 'night', kind: 'work', notify: true, message: 'Termine ton travail et prépare demain.' }),
  s({ id: 'i-prep', time: '21:55', title: 'Préparer demain', desc: 'Sac, tenue, affaires de sport.', block: 'night', kind: 'prep', notify: false }),
  s({ id: 'i-winddown', time: '22:05', title: 'Dents & déconnexion', desc: 'Brossage 2 min + fil dentaire, écrans coupés.', block: 'night', kind: 'winddown', notify: true, message: 'Dents, fil dentaire, et on déconnecte.' }),
  s({ id: 'i-sleep', time: '22:30', title: 'Coucher', desc: 'Au lit entre 22:00 et 22:30.', block: 'night', kind: 'sleep', notify: false }),
];

const weekendSteps: Step[] = [
  s({ id: 'w-wake', time: '08:45', title: 'Réveil sans alarme stressante', desc: 'Rattrape le sommeil de la semaine.', block: 'morning', kind: 'wake', days: ALL, notify: true, message: 'Bonjour {name}. Journée plus libre aujourd’hui.' }),
  s({ id: 'w-breakfast', time: '09:15', title: 'Grand petit-déjeuner', desc: 'Prends le temps. Œufs, pain, fruits.', block: 'morning', kind: 'meal', days: ALL, notify: false }),
  s({ id: 'w-sport', time: '10:30', title: 'Activité sportive', desc: 'Escalade, vélo ou récupération selon ta forme.', block: 'morning', kind: 'sport', days: ALL, notify: true, message: 'Ta séance est prête. Écoute ton énergie du jour.' }),
  s({ id: 'w-lunch', time: '14:00', title: 'Déjeuner', desc: 'Surtout après le sport : féculents + protéines.', block: 'day', kind: 'meal', days: ALL, notify: false }),
  s({ id: 'w-business', time: '16:30', title: 'Le Hallier', desc: 'Un bloc de 90 minutes, puis on ferme.', block: 'day', kind: 'work', days: ALL, notify: false }),
  s({ id: 'w-neck', time: '18:00', title: 'Cou & posture · 5 min', desc: 'La routine du Visage.', block: 'day', kind: 'other', days: ALL, notify: false }),
  s({ id: 'w-dinner', time: '20:30', title: 'Dîner', desc: 'En famille.', block: 'night', kind: 'meal', days: ALL, notify: false }),
  s({ id: 'w-prep', time: '22:15', title: 'Dents & préparer demain', desc: 'Brossage + fil dentaire, sac prêt le dimanche soir.', block: 'night', kind: 'prep', days: ALL, notify: true, message: 'Dents, fil dentaire, sac prêt.' }),
  s({ id: 'w-sleep', time: '22:30', title: 'Coucher', desc: 'Au lit entre 22:00 et 22:30, même le week-end : ton rythme reste stable.', block: 'night', kind: 'sleep', days: ALL, notify: false }),
];

/* ───────────── Séances ───────────── */
const ex = (id: string, name: string, sets: number, reps: string, restSec: number, cue: string) => ({ id, name, sets, reps, restSec, cue });

export const DEFAULT_SESSIONS: Session[] = [
  {
    id: 'push', title: 'Pectoraux · Triceps · Gainage', type: 'strength', durationMin: 35, slot: 'morning', focus: 'Poussée et sangle abdominale',
    exercises: [
      ex('p1', 'Pompes', 4, '8–12', 75, 'Corps gainé en planche, coudes à 45°, descente contrôlée.'),
      ex('p2', 'Pompes serrées', 3, '6–10', 75, 'Mains sous les épaules, coudes le long du corps.'),
      ex('p3', 'Pike push-ups', 2, '6–8', 75, 'Hanches hautes, tête qui passe devant les mains.'),
      ex('p4', 'Planche', 3, '30–45 s', 45, 'Fessiers serrés, bas du dos neutre.'),
      ex('p5', 'Gainage latéral', 2, '25 s / côté', 30, 'Hanches alignées, épaule au-dessus du coude.'),
    ],
  },
  {
    id: 'pull', title: 'Dos · Biceps · Jambes', type: 'strength', durationMin: 35, slot: 'morning', focus: 'Tirage et bas du corps',
    note: 'Uniquement des mouvements indolores. La moindre gêne : on remplace ou on retire.',
    exercises: [
      ex('d1', 'Tractions australiennes', 3, '8–10', 75, 'Corps droit, poitrine vers la barre, omoplates serrées.'),
      ex('d2', 'Rowing un bras', 3, '10 / bras', 60, 'Dos plat, tirer le coude vers la hanche.'),
      ex('d3', 'Curl biceps', 2, '10–12', 60, 'Coudes fixes, pas d’élan.'),
      ex('d4', 'Squat', 3, '10–12', 75, 'Genoux dans l’axe des pieds, talons au sol.'),
      ex('d5', 'Fentes arrière', 2, '8 / jambe', 60, 'Buste droit, genou arrière qui frôle le sol.'),
      ex('d6', 'Pont fessier', 2, '12', 45, 'Pousser dans les talons, pause d’une seconde en haut.'),
    ],
  },
  {
    id: 'full', title: 'Renforcement complet', type: 'strength', durationMin: 35, slot: 'morning', focus: 'Tout le corps, intensité modérée',
    exercises: [
      ex('f1', 'Squat', 3, '12', 60, 'Amplitude confortable.'),
      ex('f2', 'Pompes', 3, '8–10', 60, 'Qualité avant quantité.'),
      ex('f3', 'Rowing élastique ou haltère', 3, '12', 60, 'Épaules basses.'),
      ex('f4', 'Fentes marchées', 2, '10 / jambe', 60, 'Pas long, contrôle.'),
      ex('f5', 'Dead bug', 2, '10', 45, 'Bas du dos plaqué au sol.'),
    ],
  },
  {
    id: 'arms', title: 'Bras · Pecs · Abdos', type: 'strength', durationMin: 40, slot: 'flex', focus: 'Séance du dimanche',
    exercises: [
      ex('a1', 'Pompes', 4, '10–12', 75, 'Gainé, descente en 2 secondes.'),
      ex('a2', 'Dips entre deux chaises', 3, '6–10', 75, 'Amplitude confortable, épaules basses. Douleur = on remplace par des pompes serrées.'),
      ex('a3', 'Curl biceps', 3, '10–12', 60, 'Coudes fixes, pas d’élan.'),
      ex('a4', 'Extensions triceps', 3, '12', 60, 'Coudes serrés, mouvement lent.'),
      ex('a5', 'Crunch', 3, '15', 45, 'Souffle en montant, nuque relâchée.'),
      ex('a6', 'Relevés de jambes', 3, '10', 45, 'Bas du dos plaqué.'),
      ex('a7', 'Planche', 2, '45 s', 45, 'Fessiers serrés.'),
    ],
  },
  {
    id: 'swim', title: 'Natation', type: 'swim', durationMin: 45, slot: 'flex', focus: 'Endurance, technique, récupération active',
    exercises: [
      ex('s1', 'Échauffement crawl / dos', 1, '200 m', 60, 'Tranquille, respiration régulière.'),
      ex('s2', 'Éducatifs crawl', 4, '50 m', 30, 'Allonger, rattraper, respiration bilatérale.'),
      ex('s3', 'Nage continue', 1, '15–20 min', 0, 'Allure où tu peux parler.'),
      ex('s4', 'Retour au calme', 1, '100 m', 0, 'Dos ou brasse souple.'),
    ],
  },
  {
    id: 'climb', title: 'Escalade ou vélo', type: 'climb', durationMin: 60, slot: 'flex', focus: 'Selon tes activités du jour',
    exercises: [
      ex('c1', 'Échauffement articulaire', 1, '10 min', 0, 'Doigts, poignets, épaules.'),
      ex('c2', 'Voies faciles / sortie vélo', 1, '40 min', 0, 'Technique de pieds, ou allure endurance.'),
      ex('c3', 'Étirements doux', 1, '10 min', 0, 'Avant-bras, hanches.'),
    ],
  },
  {
    id: 'recovery', title: 'Récupération légère', type: 'mobility', durationMin: 25, slot: 'flex', focus: 'Marche, mobilité, selon ta forme',
    exercises: [
      ex('r1', 'Marche dans Madrid', 1, '20–40 min', 0, 'Retiro, Madrid Río, ou balade de Noël.'),
      ex('r2', 'Mobilité', 1, '10 min', 0, 'Hanches, dos, épaules.'),
    ],
  },
  {
    id: 'express', title: 'Express 12 min', type: 'strength', durationMin: 12, slot: 'morning', optional: true, focus: 'Version courte des matins chargés',
    exercises: [
      ex('e1', 'Pompes', 2, '10', 45, 'Propre.'),
      ex('e2', 'Squat', 2, '12', 45, 'Contrôle.'),
      ex('e3', 'Planche', 2, '30 s', 30, 'Gainé.'),
    ],
  },
];

export const DEFAULT_HABITS: Habit[] = [
  { id: 'h-air', title: 'Lumière du jour au réveil', icon: 'sun', group: 'vie', days: ALL, reminder: false, reminderTime: '07:05' },
  { id: 'h-water', title: 'Boire de l’eau', icon: 'drop', group: 'vie', days: ALL, reminder: false, reminderTime: '11:00' },
  { id: 'h-eat', title: 'Manger régulièrement et suffisamment', icon: 'bowl', group: 'vie', days: ALL, reminder: false, reminderTime: '13:30' },
  { id: 'h-train', title: 'Prépa boxe ou récupération faite', icon: 'bolt', group: 'vie', days: ALL, reminder: false, reminderTime: '18:00' },
  { id: 'h-early', title: 'Au lit entre 22:00 et 22:30', icon: 'moon', group: 'vie', days: ALL, reminder: true, reminderTime: '21:50' },
  { id: 'h-sleep', title: 'Dormir suffisamment', icon: 'moon', group: 'vie', days: ALL, reminder: false, reminderTime: '22:15' },
  { id: 'h-noscroll', title: 'Zéro scroll inutile', icon: 'belloff', group: 'vie', days: ALL, reminder: false, reminderTime: '18:00' },
  { id: 'h-read', title: 'Lecture (10 pages)', icon: 'book', group: 'vie', days: ALL, reminder: false, reminderTime: '21:30' },
  { id: 'h-cleanse', title: 'Nettoyer le visage matin et soir', icon: 'drop', group: 'visage', days: ALL, reminder: false, reminderTime: '22:30' },
  { id: 'h-spf', title: 'Hydratant + SPF 30 le matin', icon: 'sun', group: 'visage', days: ALL, reminder: false, reminderTime: '07:30' },
  { id: 'h-teeth', title: 'Dents : 2 × 2 min + fil le soir', icon: 'sparkle', group: 'visage', days: ALL, reminder: false, reminderTime: '22:40' },
  { id: 'h-hair', title: 'Soin des cheveux (sans chaleur)', icon: 'drop', group: 'visage', days: ALL, reminder: false, reminderTime: '07:45' },
  { id: 'h-neck', title: 'Cou & posture · 5 min', icon: 'profile', group: 'visage', days: ALL, reminder: false, reminderTime: '17:00' },
  { id: 'h-walk', title: 'Marche 10 min après un repas', icon: 'leaf', group: 'visage', days: ALL, reminder: false, reminderTime: '21:00' },
  { id: 'h-screens', title: 'Écrans coupés 1 h avant de dormir', icon: 'moon', group: 'visage', days: ALL, reminder: false, reminderTime: '21:45' },
  { id: 'h-homework', title: 'Devoirs après le lycée', icon: 'book', group: 'travail', days: WEEK, reminder: false, reminderTime: '17:15' },
  { id: 'h-business', title: 'Avancer sur Le Hallier', icon: 'bag', group: 'travail', days: ALL, reminder: false, reminderTime: '19:00' },
  { id: 'h-stop', title: 'Finir le travail à l’heure', icon: 'clock', group: 'travail', days: WEEK, reminder: false, reminderTime: '22:30' },
];

export const HABIT_GROUPS: { key: 'vie' | 'visage' | 'travail'; label: string }[] = [
  { key: 'visage', label: 'Visage' },
  { key: 'vie', label: 'Corps & énergie' },
  { key: 'travail', label: 'Travail' },
];

/* Objectifs visage pour Noël (points faibles listés par Antony) */
export const DEFAULT_FACE: FaceState = {
  goals: [
    { id: 'g-hair', title: 'Cheveux hydratés, fini l’effet « brûlé »', icon: 'drop', status: 'doing' },
    { id: 'g-teeth', title: 'Dents plus blanches', icon: 'sparkle', status: 'doing' },
    { id: 'g-eyes', title: 'Cernes plus légères', icon: 'moon', status: 'doing' },
    { id: 'g-neck', title: 'Cou plus tonique, meilleure posture', icon: 'profile', status: 'todo' },
    { id: 'g-face', title: 'Visage plus dessiné (joues)', icon: 'sun', status: 'todo' },
    { id: 'g-line', title: 'Surveiller les entrées', icon: 'calendar', status: 'todo' },
  ],
  photos: [],
  weeklyReminder: true,
};

const allHabits = DEFAULT_HABITS.map((h) => h.id);
/** Seul jour de repos : mercredi. Dimanche : bras, pecs, abdos. */
export const SPORT_WEEK = ['push', 'pull', 'rest', 'swim', 'full', 'climb', 'arms'];

export const DEFAULT_MODES: Record<Mode, ModeConfig> = {
  normal: { steps: normalSteps, habitIds: allHabits, sport: SPORT_WEEK },
  intense: { steps: intenseSteps, habitIds: allHabits, sport: SPORT_WEEK },
  weekend: { steps: weekendSteps, habitIds: allHabits.filter((h) => h !== 'h-homework' && h !== 'h-stop'), sport: SPORT_WEEK },
};

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  onboarded: false,
  activeMode: 'intense',
  intenseUntil: '2026-12-13',
  autoWeekend: true,
  schoolStart: '08:45',
  schoolEnd: '16:30',
  quietDuringSchool: true,
  lateWakeOnRestDays: true,
  lateWakeMinutes: 30,
  sleepTargetH: 8.5,
  photos: {},
  sheetId: DEFAULT_SHEET_ID,
  sheetTab: DEFAULT_SHEET_TAB,
  sheetAuto: true,
};

export const DEFAULT_SHOPPING: ShopItem[] = [
  'Œufs', 'Flocons d’avoine', 'Pain complet', 'Yaourts nature', 'Bananes', 'Mandarines', 'Riz', 'Pâtes', 'Pois chiches', 'Poulet', 'Huile d’olive', 'Amandes', 'Noix',
].map((label, i) => ({ id: `shop-${i}`, label, checked: false }));

export const MODE_LABEL: Record<Mode, string> = { normal: 'Normal', intense: 'Intense', weekend: 'Week-end' };
export const MODE_DESC: Record<Mode, string> = {
  normal: 'Programme habituel, coucher 22:30.',
  intense: 'Beaucoup de devoirs et de business. Dernier bloc le soir, coucher 23:00 au plus tard.',
  weekend: 'Horaires souples, sport plus long, loisirs et récupération.',
};
