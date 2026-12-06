/* Road to Boxing : bibliothèque de séances, tests et objectifs jusqu'à Noël.
   Sans matériel (une corde à sauter est un bonus). Adapté à un ado qui fait déjà du sport. */

export type Quality = 'force' | 'explo' | 'cardio' | 'vitesse' | 'reflexes' | 'agilite' | 'coord';
export const QUALITIES: { id: Quality; label: string }[] = [
  { id: 'force', label: 'Force' },
  { id: 'explo', label: 'Explosivité' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'vitesse', label: 'Vitesse' },
  { id: 'reflexes', label: 'Réflexes' },
  { id: 'agilite', label: 'Agilité' },
  { id: 'coord', label: 'Coordination' },
];

export type Focus = 'explosif' | 'cardio' | 'vitesse' | 'force' | 'technique' | 'complement' | 'recup';

export interface Block {
  title: string;
  detail: string;
  /** Chrono de rounds : nombre de rounds, travail et repos en secondes. */
  rounds?: { n: number; work: number; rest: number };
  min: number;
}

export interface BoxSession {
  focus: Focus;
  title: string;
  tagline: string;
  q: Partial<Record<Quality, number>>;
  blocks: Block[];
  hard: boolean;
}

const WARMUP: Block = { title: 'Échauffement', detail: 'Corde ou sautillements 2 min, rotations épaules et hanches, 10 squats, 10 pompes lentes, 1 min de shadow léger.', min: 6 };
const COOL: Block = { title: 'Retour au calme', detail: 'Marche 2 min, étirements épaules, hanches, mollets. Respiration lente : 4 s inspirer, 6 s souffler.', min: 4 };

/* Thèmes de shadow : un par round, ils tournent d'un jour à l'autre. */
export const SHADOW_THEMES = [
  'Jab, jab, direct. Garde haute, menton rentré.',
  'Jab au corps, jab au visage. Plie les genoux pour descendre.',
  'Direct, crochet avant, direct. Pivote le pied arrière.',
  'Après chaque combinaison : une esquive (rotation du buste).',
  'Pieds : avance-recule-pivot, frappe seulement en sortant.',
  'Uppercuts courts, puis jab pour reprendre la distance.',
  'Défense : parade, esquive, contre en direct.',
  'Round libre à 100 % : tout ce que tu sais, sans baisser la garde.',
];

export const SESSIONS: Record<Focus, BoxSession> = {
  explosif: {
    focus: 'explosif', title: 'Explosivité', tagline: 'Peu de répétitions, toutes à fond.', hard: true,
    q: { explo: 3, force: 1, vitesse: 1 },
    blocks: [
      WARMUP,
      { title: 'Circuit explosif × 5', detail: '5 squats sautés · 5 pompes explosives (mains qui décollent si tu peux) · 20 s de shadow le plus vite possible. 90 s de repos entre les tours.', rounds: { n: 5, work: 45, rest: 90 }, min: 12 },
      { title: 'Sauts en longueur', detail: '3 × 4 sauts pieds joints, réception silencieuse, marche retour.', min: 4 },
      COOL,
    ],
  },
  cardio: {
    focus: 'cardio', title: 'Cardio de boxeur', tagline: 'Tenir les rounds, c’est la base.', hard: true,
    q: { cardio: 3, coord: 1, agilite: 1 },
    blocks: [
      WARMUP,
      { title: 'Shadow 6 × 2 min', detail: 'Un thème par round (voir ci-dessous). 1 min de repos : tu marches, tu respires par le nez.', rounds: { n: 6, work: 120, rest: 60 }, min: 18 },
      { title: 'Finisher burpees', detail: '3 min : 10 burpees en début de chaque minute, repos le reste de la minute.', rounds: { n: 3, work: 30, rest: 30 }, min: 3 },
      COOL,
    ],
  },
  vitesse: {
    focus: 'vitesse', title: 'Vitesse & réflexes', tagline: 'Des mains plus rapides que ses yeux.', hard: false,
    q: { vitesse: 3, reflexes: 2, coord: 1 },
    blocks: [
      WARMUP,
      { title: 'Jab-direct max × 8', detail: '15 s de jab-direct le plus vite possible, bras relâchés, garde qui revient. 45 s de repos.', rounds: { n: 8, work: 15, rest: 45 }, min: 8 },
      { title: 'Esquives 3 × 1 min', detail: 'Imagine un adversaire : esquive à gauche, à droite, sous le crochet, puis contre.', rounds: { n: 3, work: 60, rest: 30 }, min: 5 },
      { title: 'Test de réflexes', detail: '5 essais dans l’appli. Note ta moyenne.', min: 2 },
      COOL,
    ],
  },
  force: {
    focus: 'force', title: 'Force de frappe', tagline: 'Des appuis solides, des coups lourds.', hard: true,
    q: { force: 3, explo: 1 },
    blocks: [
      WARMUP,
      { title: 'Pyramide de pompes', detail: '1-2-3-4-5-6-5-4-3-2-1 pompes, 15 s de repos entre chaque palier. Corps gainé.', min: 8 },
      { title: 'Jambes', detail: '4 × 12 fentes sautées (6 par jambe) + 15 squats lents, 60 s de repos.', rounds: { n: 4, work: 50, rest: 60 }, min: 8 },
      { title: 'Garde tenue + gainage', detail: '3 × 45 s garde haute en shadow lent, puis 3 × 40 s de planche.', min: 6 },
      COOL,
    ],
  },
  technique: {
    focus: 'technique', title: 'Technique & agilité', tagline: 'Propre d’abord, vite ensuite.', hard: false,
    q: { coord: 2, agilite: 2, reflexes: 1 },
    blocks: [
      WARMUP,
      { title: 'Pieds rapides 6 × 20 s', detail: 'Appuis rapides sur place, puis pas chassés gauche-droite. 40 s de repos.', rounds: { n: 6, work: 20, rest: 40 }, min: 6 },
      { title: 'Shadow technique 3 × 2 min', detail: 'Lent et parfait : regarde ton menton, ta main arrière, tes pieds. Un thème par round.', rounds: { n: 3, work: 120, rest: 45 }, min: 8 },
      { title: 'Test de réflexes', detail: '5 essais dans l’appli.', min: 2 },
      COOL,
    ],
  },
  complement: {
    focus: 'complement', title: 'Complément boxe', tagline: 'Ta séance muscu fait le gros du travail.', hard: false,
    q: { coord: 1, reflexes: 1, vitesse: 1 },
    blocks: [
      { title: 'Shadow 3 × 2 min', detail: 'En fin de séance ou le soir. Rythme moyen, technique propre.', rounds: { n: 3, work: 120, rest: 45 }, min: 8 },
      { title: 'Test de réflexes', detail: '5 essais dans l’appli.', min: 2 },
    ],
  },
  recup: {
    focus: 'recup', title: 'Récupération active', tagline: 'C’est pendant le repos que tu progresses.', hard: false,
    q: { agilite: 1 },
    blocks: [
      { title: 'Marche 20 min', detail: 'Dehors, à la lumière du jour si possible.', min: 20 },
      { title: 'Mobilité 10 min', detail: 'Hanches, épaules, chevilles, nuque. Lent, sans forcer.', min: 10 },
      { title: 'Coucher tôt', detail: 'Ce soir, au lit à l’heure prévue, écrans coupés une heure avant.', min: 0 },
    ],
  },
};

export type TestId = 'pushups' | 'burpees' | 'plank' | 'reflex';
export const TESTS: { id: TestId; label: string; unit: string; how: string; better: 'up' | 'down'; step: number; def: number }[] = [
  { id: 'pushups', label: 'Pompes max', unit: 'pompes', how: 'D’affilée, sans pause en haut, poitrine à un poing du sol.', better: 'up', step: 1, def: 30 },
  { id: 'burpees', label: 'Burpees en 1 min', unit: 'burpees', how: 'Saut complet, mains au-dessus de la tête.', better: 'up', step: 1, def: 20 },
  { id: 'plank', label: 'Gainage max', unit: 's', how: 'Planche sur les avant-bras, corps droit. Arrêt dès que les hanches tombent.', better: 'up', step: 5, def: 90 },
  { id: 'reflex', label: 'Réflexes', unit: 'ms', how: 'Test dans l’appli : touche l’écran dès qu’il devient rouge. Moyenne de 5 essais.', better: 'down', step: 5, def: 320 },
];

/* Objectifs de Noël, mesurés par rapport au test de départ. */
export const GOALS: { test: TestId; label: string; target: (base: number) => number }[] = [
  { test: 'pushups', label: '+20 % de pompes', target: (b) => Math.ceil(b * 1.2) },
  { test: 'burpees', label: '+15 % de burpees', target: (b) => Math.ceil(b * 1.15) },
  { test: 'plank', label: '+30 s de gainage', target: (b) => b + 30 },
  { test: 'reflex', label: 'Réflexes 10 % plus rapides', target: (b) => Math.round(b * 0.9) },
];

export const BOXING_DEFAULT_DATE = '2026-12-22';
