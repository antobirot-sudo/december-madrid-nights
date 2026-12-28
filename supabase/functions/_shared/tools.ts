/* Outils d’ECHO : une seule définition, partagée par le serveur (qui les propose au modèle)
   et par l’application (qui valide les paramètres puis exécute l’outil sur les données locales).
   Le modèle ne voit jamais de SQL et n’écrit jamais directement dans une base. */
export type Mode = 'read' | 'write' | 'confirm';
type Prop = { type: 'string' | 'number' | 'integer' | 'array' | 'boolean'; description?: string; enum?: readonly string[]; minimum?: number; maximum?: number; pattern?: string; maxLength?: number; items?: Prop; maxItems?: number };
export interface ToolDef { name: string; mode: Mode; sensitive?: boolean; description: string; input_schema: { type: 'object'; properties: Record<string, Prop>; required: string[]; additionalProperties: false } }

const D = '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$', H = '^([01]\\d|2[0-3]):[0-5]\\d$';
const date = (description: string): Prop => ({ type: 'string', pattern: D, description: `${description} (AAAA-MM-JJ, heure de Madrid)` });
const days: Prop = { type: 'integer', minimum: 1, maximum: 366, description: 'Nombre de jours analysés, en remontant depuis aujourd’hui' };
const t = (name: string, mode: Mode, description: string, properties: Record<string, Prop> = {}, required: string[] = [], sensitive = false): ToolDef => ({ name, mode, sensitive, description, input_schema: { type: 'object', properties, required, additionalProperties: false } });

export const TOOLS: ToolDef[] = [
  t('getDailySummary', 'read', 'Résumé d’une journée : séances, sommeil, eau, énergie, programme prévu.', { date: date('Jour voulu') }, ['date']),
  t('getWorkoutHistory', 'read', 'Séances et totaux calculés (durée, régularité, intensité, répartition) sur une période.', { days, activity: { type: 'string', maxLength: 40, description: 'Filtrer sur un sport' } }, ['days']),
  t('getSleepHistory', 'read', 'Moyenne, régularité, écart semaine/week-end et nuits notées.', { days }, ['days']),
  t('getWaterHistory', 'read', 'Eau enregistrée par jour. Ce n’est pas une mesure de l’hydratation réelle.', { days }, ['days']),
  t('getExerciseProgress', 'read', 'Progression d’un exercice repère, comparée à conditions semblables.', { exercise: { type: 'string', maxLength: 60, description: 'Nom de l’exercice ; laisser vide pour tous' }, days }, ['days']),
  t('getRecoveryHistory', 'read', 'Énergie, fatigue, courbatures, stress, motivation : moyennes, fatigue par jour de la semaine, lien avec la charge.', { days }, ['days']),
  t('getSkinCareHistory', 'read', 'Journal de peau et routine. Disponible seulement si l’utilisateur partage ses données sensibles.', { days }, ['days'], true),
  t('comparePeriods', 'read', 'Compare deux périodes. Tous les écarts sont calculés par l’application.', { fromA: date('Début période A'), toA: date('Fin période A'), fromB: date('Début période B'), toB: date('Fin période B') }, ['fromA', 'toA', 'fromB', 'toB']),
  t('getWeeklyReport', 'read', 'Bilan calculé de la semaine contenant la date, comparé à la précédente.', { date: date('Un jour de la semaine') }, ['date']),
  t('getPersonalRecords', 'read', 'Meilleure valeur de chaque exercice repère.'),
  t('getUserPreferences', 'read', 'Prénom, sports, objectifs, programme de la semaine, repères personnels.'),
  t('getMissingData', 'read', 'Jours sans donnée par catégorie. À consulter avant de conclure.', { days }, ['days']),
  t('showChart', 'read', 'Affiche un graphique dans la conversation à partir des vraies données.', { metric: { type: 'string', enum: ['sport', 'sleep', 'water', 'energy'] }, days }, ['metric', 'days']),

  t('addWater', 'write', 'Ajoute de l’eau. Annulable.', { amount: { type: 'integer', minimum: 10, maximum: 3000, description: 'Millilitres' }, date: date('Jour') }, ['amount', 'date']),
  t('logWorkout', 'write', 'Enregistre une séance. Annulable.', { activity: { type: 'string', maxLength: 40 }, duration: { type: 'integer', minimum: 1, maximum: 600, description: 'Minutes' }, intensity: { type: 'integer', minimum: 1, maximum: 10 }, date: date('Jour'), muscles: { type: 'array', maxItems: 10, items: { type: 'string', maxLength: 40 } }, note: { type: 'string', maxLength: 300 } }, ['activity', 'duration', 'date']),
  t('logSleep', 'write', 'Enregistre une nuit ; la date est celle du réveil. Annulable.', { date: date('Matin du réveil'), start: { type: 'string', pattern: H, description: 'Coucher HH:MM' }, end: { type: 'string', pattern: H, description: 'Réveil HH:MM' }, quality: { type: 'integer', minimum: 1, maximum: 5 } }, ['date', 'start', 'end']),
  t('logExercisePerformance', 'write', 'Ajoute une valeur à un exercice repère existant. Annulable.', { exercise: { type: 'string', maxLength: 60 }, value: { type: 'number', minimum: 0, maximum: 100000, description: 'Dans l’unité de l’exercice (les temps sont en secondes)' }, reps: { type: 'integer', minimum: 1, maximum: 500 }, date: date('Jour') }, ['exercise', 'value', 'date']),
  t('saveMemory', 'confirm', 'Propose de retenir une information utile. Jamais de donnée médicale.', { text: { type: 'string', maxLength: 240 }, kind: { type: 'string', enum: ['sport', 'objectif', 'habitude', 'préférence', 'contrainte', 'expérience', 'autre'] } }, ['text', 'kind']),
  t('addHealthNote', 'confirm', 'Propose d’ajouter une note au journal de santé chiffré.', { date: date('Jour'), kind: { type: 'string', enum: ['Observation', 'Symptôme', 'Maladie', 'Rendez-vous', 'Important'] }, text: { type: 'string', maxLength: 600 } }, ['date', 'kind', 'text']),
  t('updateRoutine', 'confirm', 'Propose de modifier le programme d’un jour de la semaine (0 = lundi).', { weekday: { type: 'integer', minimum: 0, maximum: 6 }, activities: { type: 'array', maxItems: 8, items: { type: 'string', maxLength: 40 }, description: 'Vide = repos' } }, ['weekday', 'activities']),
  t('createReminder', 'confirm', 'Propose un rappel sur le téléphone.', { title: { type: 'string', maxLength: 80 }, time: { type: 'string', pattern: H }, weekdays: { type: 'array', maxItems: 7, items: { type: 'integer', minimum: 0, maximum: 6 } } }, ['title', 'time', 'weekdays']),
  t('createPersonalExperiment', 'confirm', 'Propose une expérience personnelle simple et sans risque, avec une mesure déjà suivie.', { title: { type: 'string', maxLength: 80 }, hypothesis: { type: 'string', maxLength: 240 }, metric: { type: 'string', enum: ['sport', 'sleep', 'water', 'energy'] }, days: { type: 'integer', minimum: 7, maximum: 60 } }, ['title', 'hypothesis', 'metric', 'days']),
];
export const toolByName = (n: string) => TOOLS.find((x) => x.name === n);

/* Validation stricte des paramètres. Renvoie la liste des erreurs (vide = valide). */
export function validate(name: string, input: unknown): string[] {
  const def = toolByName(name); if (!def) return [`Outil inconnu : ${name}`];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['Les paramètres doivent être un objet'];
  const o = input as Record<string, unknown>, err: string[] = [], P = def.input_schema.properties;
  for (const k of def.input_schema.required) if (o[k] === undefined || o[k] === null) err.push(`${k} est obligatoire`);
  for (const k of Object.keys(o)) { if (!Object.prototype.hasOwnProperty.call(P, k)) err.push(`${k} n’existe pas`); else if (o[k] !== undefined && o[k] !== null) check(k, P[k], o[k], err); }
  return err;
}
function check(k: string, p: Prop, v: unknown, err: string[]) {
  if (p.type === 'array') { if (!Array.isArray(v)) { err.push(`${k} doit être une liste`); return; } if (p.maxItems && v.length > p.maxItems) err.push(`${k} : ${p.maxItems} éléments au plus`); if (p.items) v.forEach((x, i) => check(`${k}[${i}]`, p.items!, x, err)); return; }
  if (p.type === 'string') { if (typeof v !== 'string') { err.push(`${k} doit être un texte`); return; } if (p.maxLength && v.length > p.maxLength) err.push(`${k} est trop long`); if (p.enum && !p.enum.includes(v)) err.push(`${k} : valeur non autorisée`); if (p.pattern && !new RegExp(p.pattern).test(v)) err.push(`${k} : format invalide`); else if (p.pattern === D) { const x = new Date(`${v}T12:00:00Z`); if (Number.isNaN(x.getTime()) || x.toISOString().slice(0, 10) !== v) err.push(`${k} : date impossible`); } return; }
  if (p.type === 'boolean') { if (typeof v !== 'boolean') err.push(`${k} doit être vrai ou faux`); return; }
  if (typeof v !== 'number' || !Number.isFinite(v)) { err.push(`${k} doit être un nombre`); return; }
  if (p.type === 'integer' && !Number.isInteger(v)) err.push(`${k} doit être un entier`);
  if (p.minimum !== undefined && v < p.minimum) err.push(`${k} : minimum ${p.minimum}`); if (p.maximum !== undefined && v > p.maximum) err.push(`${k} : maximum ${p.maximum}`);
}
