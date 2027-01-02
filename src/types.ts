export type Mode = 'normal' | 'intense' | 'weekend';
/** 0 = lundi … 6 = dimanche */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Block = 'morning' | 'day' | 'night';
export type StepKind = 'wake' | 'water' | 'warmup' | 'sport' | 'care' | 'meal' | 'commute' | 'school' | 'work' | 'prep' | 'winddown' | 'sleep' | 'other';

export interface Step {
  id: string;
  time: string; // HH:MM
  title: string;
  desc: string;
  block: Block;
  kind: StepKind;
  days: Weekday[];
  /** Affichée uniquement les jours où une séance est prévue le matin */
  sportOnly?: boolean;
  notify: boolean;
  message?: string;
}

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  restSec: number;
  cue: string;
}

export type SessionType = 'strength' | 'swim' | 'climb' | 'mobility' | 'rest';

export interface Session {
  id: string;
  title: string;
  type: SessionType;
  durationMin: number;
  /** morning = créneau du matin (déclenche échauffement + séance dans la routine) */
  slot: 'morning' | 'flex';
  optional?: boolean;
  focus: string;
  note?: string;
  exercises: Exercise[];
}

export interface ModeConfig {
  steps: Step[];
  habitIds: string[];
  /** index = jour de la semaine, valeur = id de séance ou 'rest' */
  sport: string[];
}

export interface Habit {
  id: string;
  title: string;
  icon: string;
  group?: 'vie' | 'visage' | 'travail';
  days: Weekday[];
  reminder: boolean;
  reminderTime: string;
}

export interface SleepLog {
  bed: string;
  wake: string;
}

export interface DayLog {
  done: Record<string, boolean>;
  postponed: Record<string, string>;
  habits: Record<string, boolean>;
  sleep?: SleepLog;
  busyMorning?: boolean;
  /** séance du jour remplacée par du repos */
  restInstead?: boolean;
  energy?: number;
}

export interface LoggedExercise { name: string; sets: number; reps: number; kg?: number }
export interface PersonalRecord { id: string; name: string; kg?: number; reps: number; date: string }

export interface WorkoutEntry {
  /** NIVAL : sport pratiqué, muscles travaillés, sensations */
  sport?: string;
  muscles?: string[];
  feeling?: string;
  /** Séances combinées dans cette entrée (ex. « Pecs » + « Abdos ») */
  parts?: string[];
  exercises?: LoggedExercise[];
  id: string;
  date: string;
  sessionId: string;
  title: string;
  status: 'done' | 'rest' | 'short';
  durationSec: number;
  rpe?: number;
  notes?: string;
  setsDone: number;
  setsPlanned: number;
  /** SIGNAL : informations propres au sport, toutes facultatives */
  details?: WorkoutDetails;
  /** heure de début, facultative (HH:MM) */
  time?: string;
}

export interface WorkoutDetails { distanceKm?: number; distanceM?: number; stroke?: string; elevationM?: number; grade?: string; blocks?: number; rounds?: number }

export interface ShopItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface Settings {
  name: string;
  onboarded: boolean;
  activeMode: Mode;
  intenseUntil?: string; // YYYY-MM-DD inclus
  autoWeekend: boolean;
  schoolStart: string;
  schoolEnd: string;
  quietDuringSchool: boolean;
  /** Les jours sans séance du matin, réveil décalé de N minutes */
  lateWakeOnRestDays: boolean;
  lateWakeMinutes: number;
  sleepTargetH: number;
  lastMorning?: string;
  skinType?: SkinType;
  photos: Partial<Record<SceneName, string>>;
  /** Google Sheet « Tracking habitudes » : source des notes et des créneaux */
  sheetId: string;
  sheetTab: string;
  sheetAuto: boolean;
  /** NIVAL */
  age?: number;
  /** Objectif d’eau par jour, en ml (2500 par défaut) */
  waterGoalMl?: number;
  sessionReminder?: boolean;
  sessionReminderTime?: string;
  adventReminder?: boolean;
  /** SIGNAL */
  haptics?: boolean;
  timerSound?: boolean;
  timerVibrate?: boolean;
  quality?: 'auto' | 'high' | 'low';
  ecoMode?: boolean;
  reduceMotion?: boolean;
  avatarUri?: string;
  sports?: string[];
  signalIntro?: boolean;
  bedGoal?: string;
  wakeGoal?: string;
  /** ORBIT & LINEAR */
  picker?: 'orbit' | 'linear';
  /** raccourcis de durée, en minutes */
  durations?: number[];
  /** objectif personnel de sport par semaine, en minutes ; absent = aucun objectif */
  weekGoalMin?: number;
  /** objectif personnel de sommeil, en minutes ; absent = aucun objectif */
  sleepGoalMin?: number;
  /** 0 = lundi, 6 = dimanche */
  weekStart?: 0 | 6;
  favSports?: string[];
  waterUnit?: 'L' | 'ml';
  loadUnit?: 'kg' | 'lb';
  /** contenant du bouton principal */
  favContainer?: string;
  /** ALPES : atmosphère des écrans */
  mood?: 'auto' | 'glacier' | 'aube';
  /** transparence du verre ; absent : équilibré */
  glass?: 'clear' | 'balanced' | 'tinted';
  /** rythme des relevés de performance, en jours */
  checkEvery?: 7 | 14;
}

export type SceneName = 'dawn' | 'day' | 'evening' | 'night' | 'cafe';

export interface JournalEntry {
  homework: number;
  business: number;
  scroll: number;
  videos: number;
  energy?: number;
  win?: string;
  improve?: string;
  /** note corrigée à la main (sinon note calculée) */
  manualScore?: number;
}

export interface AdventDone {
  date: string;
  late: boolean;
  points: number;
}

export interface Redemption {
  id: string;
  rewardId: string;
  title: string;
  cost: number;
  date: string;
}

export type GoalStatus = 'todo' | 'doing' | 'done';

export interface FaceGoal {
  id: string;
  title: string;
  icon: string;
  status: GoalStatus;
}

export interface FacePhoto {
  date: string;
  uri: string;
}

export interface FaceState {
  goals: FaceGoal[];
  photos: FacePhoto[];
  weeklyReminder: boolean;
}

export type SkinType = 'grasse' | 'mixte' | 'normale' | 'seche' | 'sensible';
export interface BoxingCheckin { energy: number; soreness: number }
export interface BoxingLog { date: string; focus: string; minutes: number; effort: number }
export interface BoxingTest { date: string; id: 'pushups' | 'burpees' | 'plank' | 'reflex'; value: number }
export interface BoxingState { date: string; checkins: Record<string, BoxingCheckin>; sessions: BoxingLog[]; tests: BoxingTest[] }

/* ───────── NIVAL ───────── */
export interface PlanExercise { id: string; name: string; sets: number; reps: string; kg?: number; restSec: number; video?: string; note?: string }
/** Programme d’un jour de la semaine : groupes musculaires dans l’ordre de priorité. */
export interface ProgramDay { groups: string[]; extra?: string }
/** Changement ponctuel pour une date : séance allégée, remplacée ou annulée. */
export interface DayOverride { status: 'light' | 'replace' | 'cancel'; groups?: string[]; note?: string }
export interface RecordDef { id: string; name: string; unit: string; better: 'up' | 'down'; createdAt: string }
export interface RecordEntry { id: string; recId: string; value: number; /** répétitions, quand la valeur est une charge */ reps?: number; date: string; note?: string; workoutId?: string; /** conditions du relevé : lieu, matériel, état de forme */ cond?: string }
export interface SleepEntry { minutes: number; quality?: number; source?: 'app' | 'feel'; bed?: string; asleep?: string; wake?: string; awakenings?: number; energy?: number; naps?: number }
export interface Goal { id: string; title: string; description: string; date: string; createdAt: string; done?: boolean }
export interface Measure { id: string; date: string; heightCm?: number; weightKg?: number; fatPct?: number }
export interface Meal { id: string; date: string; time: string; text: string; tag?: string; fullness?: number; energy?: number }
export interface Recovery { energy?: number; fatigue?: number; soreness?: number; stress?: number; motivation?: number; pain?: string; note?: string; /** zone → courbature (1) ou douleur (2) */ zones?: Record<string, 1 | 2> }
export interface MonthReport { text: string; savedAt: string }

/* ───────── NIVAL · SIGNAL ───────── */
export interface WaterEntry { id: string; ml: number; at: string; label?: string }
export interface WaterContainer { id: string; label: string; ml: number }
export type SkinSlot = 'am' | 'pm' | 'both';
export interface SkinProduct { id: string; name: string; slot: SkinSlot; freq: string; since: string; until?: string }
export interface SkinDay { done?: string[]; feel?: string[]; zones?: Record<string, string[]>; note?: string }
export interface SkinState { products: SkinProduct[]; days: Record<string, SkinDay> }
export interface Reminder { id: string; title: string; time: string; days: Weekday[]; enabled: boolean }
export interface Experiment { id: string; title: string; hypothesis: string; metric: string; start: string; end: string; note?: string; closed?: boolean }
export interface EchoMemory { id: string; text: string; kind: string; createdAt: string; source: 'moi' | 'echo' }
export interface EchoToolTrace { id: string; name: string; label: string; status: 'done' | 'pending' | 'refused' | 'undone' | 'error'; undo?: { kind: string; ref: string; date?: string }; input?: unknown }
export interface EchoChart { title: string; unit: string; points: { label: string; value: number | null }[]; period: string; n: number }
export interface EchoMessage { id: string; role: 'user' | 'assistant'; text: string; at: string; tools?: EchoToolTrace[]; charts?: EchoChart[]; error?: string }
export interface EchoConversation { id: string; title: string; createdAt: string; messages: EchoMessage[]; summary?: string }
export interface EchoSettings { enabled: boolean; memory: boolean; shareSensitive: boolean; url?: string; key?: string }
export interface EchoState { settings: EchoSettings; memories: EchoMemory[]; conversations: EchoConversation[]; ledger: Record<string, { at: string; result: string }> }
export interface HealthNote { id: string; date: string; kind: string; text: string }

/* ───────── NIVAL · ORBIT & LINEAR ───────── */
export interface RoutineStep { id: string; name: string; slot: 'am' | 'pm'; days: Weekday[]; active: boolean }
/** Gestes faits un jour ; `am` et `pm` : [faits, prévus] au moment de la saisie */
export interface RoutineDay { done: string[]; am?: [number, number]; pm?: [number, number]; /** heure à laquelle la routine a été terminée */ amAt?: string; pmAt?: string }
