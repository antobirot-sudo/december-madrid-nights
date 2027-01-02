import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_FACE, DEFAULT_HABITS, DEFAULT_MODES, DEFAULT_SESSIONS, DEFAULT_SETTINGS, DEFAULT_SHOPPING, SPORT_WEEK } from './data/defaults';
import { DEFAULT_REWARDS } from './data/advent';
import { DEFAULT_PROGRAM } from './data/nival';
import { AppData, adventPoints, emptyLog } from './lib/logic';
import { toNival } from './lib/migrate';
import { toOrbit } from './lib/orbit';
import { storage } from './lib/persist';
import { DEFAULT_ROUTINE, withSteps } from './lib/routine';
import { Mode, RecordDef, RecordEntry, Reminder, RoutineStep, Settings, SleepEntry, WaterContainer, WaterEntry, WorkoutEntry } from './types';
import { dateKey, uid } from './lib/time';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
export const BACKUP_KEY = 'nival-backup-before-v10';
export const SIGNAL_BACKUP_KEY = 'nival-backup-before-signal';
export const ORBIT_BACKUP_KEY = 'nival-backup-before-orbit';
export const ALPS_BACKUP_KEY = 'nival-backup-before-alps';
export const STORE_KEY = 'december-madrid-nights';
export const VERSION = 13;

export const DEFAULT_CONTAINERS: WaterContainer[] = [{ id: 'c150', label: 'Petit verre', ml: 150 }, { id: 'c250', label: 'Verre', ml: 250 }, { id: 'c330', label: 'Canette', ml: 330 }, { id: 'c500', label: 'Gourde', ml: 500 }];

/** Copie de sécurité écrite une seule fois : un import ne peut pas la remplacer. */
function backupOnce(key: string, state: unknown) {
  const text = JSON.stringify(state);
  AsyncStorage.getItem(key).then((v) => (v ? undefined : AsyncStorage.setItem(key, text))).catch(() => {});
}

export const initialData = (): AppData => ({
  settings: { ...clone(DEFAULT_SETTINGS), sheetAuto: false, sessionReminder: false, sessionReminderTime: '20:30', adventReminder: false },
  routine: clone(DEFAULT_ROUTINE),
  routineLog: {},
  program: clone(DEFAULT_PROGRAM),
  groupEx: {},
  overrides: {},
  recordDefs: [],
  recordEntries: [],
  sleep: {},
  goals: [],
  measures: [],
  hydration: {},
  meals: [],
  recovery: {},
  reports: {},
  waterLog: {},
  containers: clone(DEFAULT_CONTAINERS),
  skin: { products: [], days: {} },
  reminders: [],
  experiments: [],
  timerPresets: [],
  echo: { settings: { enabled: false, memory: true, shareSensitive: false }, memories: [], conversations: [], ledger: {} },
  workouts: [],
  advent: {},
  adventOpened: {},
  rewards: clone(DEFAULT_REWARDS),
  redemptions: [],
  face: clone(DEFAULT_FACE),
  disciplines: [],
  modes: clone(DEFAULT_MODES),
  sessions: clone(DEFAULT_SESSIONS),
  habits: clone(DEFAULT_HABITS),
  logs: {},
  shopping: clone(DEFAULT_SHOPPING),
  journal: {},
  sheetRows: [],
  sheetSync: {},
  boxing: { date: '2026-12-22', checkins: {}, sessions: [], tests: [] },
  prs: [],
});

const KEYS: (keyof AppData)[] = ['settings', 'routine', 'routineLog', 'program', 'groupEx', 'overrides', 'recordDefs', 'recordEntries', 'sleep', 'goals', 'measures', 'hydration', 'meals', 'recovery', 'reports', 'waterLog', 'containers', 'skin', 'reminders', 'experiments', 'timerPresets', 'echo', 'workouts', 'advent', 'adventOpened', 'rewards', 'redemptions', 'face', 'disciplines', 'modes', 'sessions', 'habits', 'logs', 'shopping', 'journal', 'sheetRows', 'sheetSync', 'boxing', 'prs'];

interface Actions {
  setSettings: (p: Partial<Settings>) => void;
  // sport
  addWorkout: (w: Omit<WorkoutEntry, 'id'>) => string;
  updateWorkout: (id: string, p: Partial<WorkoutEntry>) => void;
  removeWorkout: (id: string) => void;
  /** remet une activité supprimée à l’identique */
  restoreWorkout: (w: WorkoutEntry, entries?: RecordEntry[]) => void;
  addDiscipline: (name: string) => void;
  removeDiscipline: (name: string) => void;
  // repères
  addRecordDef: (d: Omit<RecordDef, 'id' | 'createdAt'>) => string;
  updateRecordDef: (id: string, p: Partial<RecordDef>) => void;
  removeRecordDef: (id: string) => void;
  addRecordEntry: (e: Omit<RecordEntry, 'id'>) => string;
  updateRecordEntry: (id: string, p: Partial<RecordEntry>) => void;
  removeRecordEntry: (id: string) => void;
  // santé
  setSleep: (date: string, e: SleepEntry | null) => void;
  addWater: (date: string, ml: number, label?: string, at?: string) => string;
  editWaterEntry: (date: string, id: string, p: { ml?: number; at?: string }) => void;
  removeWaterEntry: (date: string, id: string) => void;
  restoreWaterEntry: (date: string, e: WaterEntry) => void;
  setContainers: (c: WaterContainer[]) => void;
  setRoutine: (r: RoutineStep[]) => void;
  tickSteps: (date: string, ids: string[], on: boolean) => void;
  // rappels
  saveReminder: (r: Reminder) => void;
  removeReminder: (id: string) => void;
  importData: (d: Partial<AppData>) => void;
}

export type Store = AppData & Actions & { hydrated: boolean; loadError: string | null };

const upsert = <T extends { id: string }>(list: T[], x: T) => (list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x]);
/** Le total du jour fait foi ; le détail horaire l’accompagne. */
const water = (s: AppData, date: string, diff: number, list: WaterEntry[]) => {
  const hydration = { ...s.hydration }, next = Math.max(0, Math.round((hydration[date] ?? 0) + diff));
  if (next > 0) hydration[date] = next; else delete hydration[date];
  return { hydration, waterLog: { ...s.waterLog, [date]: [...list].sort((a, b) => a.at.localeCompare(b.at)) } };
};

export const useStore = create<Store>()(
  persist(
    (set) => ({
      ...initialData(),
      hydrated: false,
      loadError: null,

      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      addWorkout: (w) => {
        const id = uid();
        set((s) => {
          const l = clone(s.logs[w.date] ?? emptyLog());
          l.habits['h-train'] = true;
          return { workouts: [{ ...w, id }, ...s.workouts], logs: { ...s.logs, [w.date]: l } };
        });
        return id;
      },
      updateWorkout: (id, p) => set((s) => ({ workouts: s.workouts.map((w) => (w.id === id ? { ...w, ...p } : w)) })),
      removeWorkout: (id) => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id), recordEntries: s.recordEntries.filter((e) => e.workoutId !== id) })),
      restoreWorkout: (w, entries = []) => set((s) => (s.workouts.some((x) => x.id === w.id) ? s : { workouts: [w, ...s.workouts], recordEntries: [...s.recordEntries, ...entries.filter((e) => !s.recordEntries.some((x) => x.id === e.id))] })),
      addDiscipline: (name) => set((s) => (s.disciplines.some((d) => d.toLowerCase() === name.toLowerCase()) ? s : { disciplines: [...s.disciplines, name] })),
      removeDiscipline: (name) => set((s) => ({ disciplines: s.disciplines.filter((d) => d !== name) })),

      addRecordDef: (d) => {
        const id = uid();
        set((s) => ({ recordDefs: [...s.recordDefs, { ...d, id, createdAt: dateKey(new Date()) }] }));
        return id;
      },
      updateRecordDef: (id, p) => set((s) => ({ recordDefs: s.recordDefs.map((d) => (d.id === id ? { ...d, ...p } : d)) })),
      removeRecordDef: (id) => set((s) => ({ recordDefs: s.recordDefs.filter((d) => d.id !== id), recordEntries: s.recordEntries.filter((e) => e.recId !== id) })),
      addRecordEntry: (e) => { const id = uid(); set((s) => ({ recordEntries: [...s.recordEntries, { ...e, id }] })); return id; },
      updateRecordEntry: (id, p) => set((s) => ({ recordEntries: s.recordEntries.map((e) => (e.id === id ? { ...e, ...p } : e)) })),
      removeRecordEntry: (id) => set((s) => ({ recordEntries: s.recordEntries.filter((e) => e.id !== id) })),

      setSleep: (date, e) => set((s) => {
        const sleep = { ...s.sleep };
        if (e) sleep[date] = e; else delete sleep[date];
        return { sleep };
      }),
      addWater: (date, ml, label, at) => {
        const id = uid();
        set((s) => water(s, date, ml, [...(s.waterLog[date] ?? []), { id, ml, at: at ?? new Date().toISOString(), ...(label ? { label } : {}) }]));
        return id;
      },
      editWaterEntry: (date, id, p) => set((s) => {
        const list = s.waterLog[date] ?? [], e = list.find((x) => x.id === id);
        if (!e || (p.ml !== undefined && !(p.ml > 0))) return {};
        return water(s, date, (p.ml ?? e.ml) - e.ml, list.map((x) => (x.id === id ? { ...x, ...p } : x)));
      }),
      removeWaterEntry: (date, id) => set((s) => {
        const list = s.waterLog[date] ?? [], e = list.find((x) => x.id === id);
        return e ? water(s, date, -e.ml, list.filter((x) => x.id !== id)) : {};
      }),
      restoreWaterEntry: (date, e) => set((s) => ((s.waterLog[date] ?? []).some((x) => x.id === e.id) ? {} : water(s, date, e.ml, [...(s.waterLog[date] ?? []), e]))),
      setContainers: (containers) => set({ containers }),
      setRoutine: (routine) => set({ routine }),
      tickSteps: (date, ids, on) => set((s) => ({ routineLog: { ...s.routineLog, [date]: withSteps(s, date, ids, on) } })),

      saveReminder: (r) => set((s) => ({ reminders: upsert(s.reminders, r) })),
      removeReminder: (id) => set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) })),
      importData: (d) => set(() => ({ ...d })),
    }),
    {
      name: STORE_KEY,
      version: VERSION,
      storage: createJSONStorage(() => storage),
      migrate: (persisted: unknown, version: number) => {
        const p = (persisted ?? {}) as Partial<AppData> & Record<string, any>;
        if (version < 2) {
          const init = initialData();
          const sessions = p.sessions ?? init.sessions;
          if (!sessions.some((x) => x.id === 'arms')) sessions.splice(sessions.findIndex((x) => x.id === 'swim'), 0, init.sessions.find((x) => x.id === 'arms')!);
          const full = sessions.find((x) => x.id === 'full');
          if (full) full.optional = false;
          const habits = p.habits ?? init.habits;
          const newHabits = init.habits.filter((h) => !habits.some((x) => x.id === h.id));
          habits.push(...newHabits);
          const modes = p.modes ?? init.modes;
          (Object.keys(modes) as Mode[]).forEach((m) => {
            modes[m].sport = [...SPORT_WEEK];
            modes[m].habitIds = [...modes[m].habitIds, ...newHabits.map((h) => h.id)];
          });
          Object.assign(p, { ...init, ...p, sessions, habits, modes, journal: p.journal ?? {}, advent: p.advent ?? {}, rewards: p.rewards ?? init.rewards, redemptions: p.redemptions ?? [] });
        }
        if (version < 3) {
          // v3 : partie Visage, habitudes groupées, journée épurée
          const init = initialData();
          const byId = new Map(init.habits.map((h) => [h.id, h]));
          let habits = (p.habits ?? init.habits).filter((h) => h.id !== 'h-prep');
          habits = habits.map((h) => (byId.has(h.id) ? { ...h, group: byId.get(h.id)!.group, title: h.id === 'h-air' ? byId.get('h-air')!.title : h.title } : { ...h, group: h.group ?? 'vie' }));
          const added = init.habits.filter((h) => !habits.some((x) => x.id === h.id));
          habits.push(...added);
          const REMOVED = ['n-leave', 'n-school', 'i-leave', 'i-school', 'n-free', 'w-free', 'w-water'];
          const REPLACED = ['n-shower', 'i-shower', 'n-winddown', 'i-winddown', 'w-prep'];
          const modes = p.modes ?? init.modes;
          (Object.keys(modes) as Mode[]).forEach((m) => {
            const fresh = init.modes[m].steps;
            let steps = modes[m].steps.filter((x) => !REMOVED.includes(x.id)).map((x) => (REPLACED.includes(x.id) ? { ...(fresh.find((f) => f.id === x.id) ?? x), time: x.time } : x));
            steps = [...steps, ...fresh.filter((f) => !steps.some((x) => x.id === f.id) && ['n-walk', 'n-neck', 'w-neck'].includes(f.id))];
            modes[m] = { ...modes[m], steps, habitIds: [...modes[m].habitIds.filter((id) => id !== 'h-prep'), ...added.map((h) => h.id)] };
          });
          Object.assign(p, { habits, modes, face: p.face ?? init.face });
        }
        if (version < 4) {
          // v4 : douche froide retirée
          if (p.habits) p.habits = p.habits.filter((h) => h.id !== 'h-cold');
          if (p.modes) (Object.keys(p.modes) as Mode[]).forEach((m) => { p.modes![m] = { ...p.modes![m], habitIds: p.modes![m].habitIds.filter((id) => id !== 'h-cold') }; });
        }
        if (version < 5) {
          // v5 : Road to Boxing + Face Care (2 gestes fixes)
          const init = initialData();
          p.boxing = p.boxing ?? init.boxing;
          p.adventOpened = p.adventOpened ?? {};
          const REN: Record<string, string> = { 'Projet e-commerce': 'Le Hallier', 'Bloc 2 — E-commerce': 'Bloc 2 — Le Hallier', 'Avancer sur l’e-commerce': 'Avancer sur Le Hallier' };
          if (p.modes) (Object.keys(p.modes) as Mode[]).forEach((m) => { p.modes![m] = { ...p.modes![m], steps: p.modes![m].steps.map((st) => (REN[st.title] ? { ...st, title: REN[st.title] } : st)) }; });
          if (p.habits) p.habits = p.habits.map((h) => (REN[h.title] ? { ...h, title: REN[h.title] } : h));
          if (p.habits) {
            const add = init.habits.filter((h) => (h.id === 'h-cleanse' || h.id === 'h-spf') && !p.habits!.some((x) => x.id === h.id));
            p.habits = [...p.habits, ...add].map((h) => (h.id === 'h-train' && h.title === 'Entraînement ou récupération respectés' ? { ...h, title: 'Prépa boxe ou récupération faite' } : h));
            if (p.modes) (Object.keys(p.modes) as Mode[]).forEach((m) => { p.modes![m] = { ...p.modes![m], habitIds: [...p.modes![m].habitIds.filter((id) => id !== 'h-cleanse' && id !== 'h-spf'), 'h-cleanse', 'h-spf'] }; });
          }
        }
        if (version < 6) {
          // v6 : coucher entre 22:00 et 22:30 + habitude « Dormir tôt »
          const init = initialData();
          if (p.modes) (Object.keys(p.modes) as Mode[]).forEach((m) => {
            const def = init.modes[m];
            const ids = ['i-stop', 'i-prep', 'i-winddown', 'i-sleep', 'w-sleep', 'n-sleep'];
            p.modes![m] = { ...p.modes![m], steps: p.modes![m].steps.map((st) => { const d = def.steps.find((x) => x.id === st.id); return d && ids.includes(st.id) ? { ...st, time: d.time, title: d.title, desc: d.desc } : st; }), habitIds: p.modes![m].habitIds.includes('h-early') ? p.modes![m].habitIds : [...p.modes![m].habitIds, 'h-early'] };
          });
          if (p.habits && !p.habits.some((h) => h.id === 'h-early')) {
            const h = init.habits.find((x) => x.id === 'h-early')!;
            const at = p.habits.findIndex((x) => x.id === 'h-sleep');
            p.habits = at >= 0 ? [...p.habits.slice(0, at), h, ...p.habits.slice(at)] : [...p.habits, h];
          }
        }
        if (version < 7) {
          // v7 : les défis 1 à 7 rattrapés comptent plein tarif
          if (p.advent) p.advent = Object.fromEntries(Object.entries(p.advent).map(([d, e]) => [d, Number(d) <= 7 && e.late ? { ...e, points: adventPoints(Number(d), true) } : e]));
        }
        if (version < 8) p.prs = p.prs ?? [];
        if (version < 9) p.disciplines = p.disciplines ?? [];
        if (version < 10) {
          // NIVAL : copie intégrale des données avant conversion, puis conversion sans rien effacer
          backupOnce(BACKUP_KEY, persisted);
          toNival(p as Record<string, unknown>, dateKey(new Date()));
        }
        if (version < 11) {
          // SIGNAL : copie intégrale avant le passage, puis ajout des nouveaux champs. Rien n’est converti ni supprimé.
          backupOnce(SIGNAL_BACKUP_KEY, persisted);
          const init = initialData();
          for (const k of ['waterLog', 'containers', 'skin', 'reminders', 'experiments', 'timerPresets', 'echo'] as const) if ((p as any)[k] === undefined) (p as any)[k] = init[k];
        }
        if (version < 12) {
          // ORBIT & LINEAR : copie intégrale, puis ajout des routines, favoris et objectifs explicites. Rien n’est supprimé.
          if (version >= 1 && p.settings) backupOnce(ORBIT_BACKUP_KEY, persisted);
          toOrbit(p as Record<string, any>);
        }
        if (version < 13) {
          // ALPES : copie intégrale. Les nouveaux champs (heure, conditions, ambiance) sont facultatifs : rien n’est converti.
          if (version >= 12 && p.settings) backupOnce(ALPS_BACKUP_KEY, persisted);
          p.settings = { ...(p.settings as Settings), mood: p.settings?.mood ?? 'auto' };
        }
        return p;
      },
      partialize: (s) => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as Store,
      // les nouveaux réglages reçoivent leur valeur par défaut sans écraser les anciens
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Store>;
        return { ...current, ...p, settings: { ...current.settings, ...(p.settings ?? {}) } };
      },
      onRehydrateStorage: () => (_s, error) => {
        // une lecture ratée n’est jamais confondue avec une application vide
        useStore.setState(error ? { hydrated: false, loadError: String((error as Error)?.message ?? error) } : { hydrated: true, loadError: null });
      },
    },
  ),
);

/** Instantané des données (sans les actions) pour la logique pure. */
export const dataOf = (s: Store): AppData => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as AppData;
export const DATA_KEYS = KEYS;
/** Convertit un état ancien (import, copie) avec les mêmes migrations que l’application. */
export const migrateState = (state: unknown, version: number) => useStore.persist.getOptions().migrate!(state, version) as Partial<AppData>;
