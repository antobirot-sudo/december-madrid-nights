import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_FACE, DEFAULT_HABITS, DEFAULT_MODES, DEFAULT_SESSIONS, DEFAULT_SETTINGS, DEFAULT_SHOPPING, SPORT_WEEK } from './data/defaults';
import { DEFAULT_REWARDS } from './data/advent';
import { DEFAULT_PROGRAM } from './data/nival';
import { AppData, adventPoints, emptyLog } from './lib/logic';
import { toNival } from './lib/migrate';
import { EchoConversation, EchoMemory, EchoSettings, Experiment, Reminder, SkinDay, SkinProduct, WaterContainer, DayLog, DayOverride, Goal, Meal, Measure, Mode, PlanExercise, ProgramDay, RecordDef, RecordEntry, Recovery, Settings, SleepEntry, WorkoutEntry } from './types';
import { dateKey, uid } from './lib/time';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
export const BACKUP_KEY = 'nival-backup-before-v10';
export const SIGNAL_BACKUP_KEY = 'nival-backup-before-signal';
export const STORE_KEY = 'december-madrid-nights';

export const DEFAULT_CONTAINERS: WaterContainer[] = [{ id: 'c150', label: 'Petit verre', ml: 150 }, { id: 'c250', label: 'Verre', ml: 250 }, { id: 'c330', label: 'Canette', ml: 330 }, { id: 'c500', label: 'Gourde', ml: 500 }];
export const DEFAULT_PRESETS = [30, 45, 60, 90, 120, 180, 300];

/** Copie de sécurité écrite une seule fois : un import ne peut pas la remplacer. */
function backupOnce(key: string, state: unknown) {
  const text = JSON.stringify(state);
  AsyncStorage.getItem(key).then((v) => (v ? undefined : AsyncStorage.setItem(key, text))).catch(() => {});
}

export const initialData = (): AppData => ({
  settings: { ...clone(DEFAULT_SETTINGS), sheetAuto: false, sessionReminder: false, sessionReminderTime: '17:30', adventReminder: true },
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
  timerPresets: [...DEFAULT_PRESETS],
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

const KEYS: (keyof AppData)[] = ['settings', 'program', 'groupEx', 'overrides', 'recordDefs', 'recordEntries', 'sleep', 'goals', 'measures', 'hydration', 'meals', 'recovery', 'reports', 'waterLog', 'containers', 'skin', 'reminders', 'experiments', 'timerPresets', 'echo', 'workouts', 'advent', 'adventOpened', 'rewards', 'redemptions', 'face', 'disciplines', 'modes', 'sessions', 'habits', 'logs', 'shopping', 'journal', 'sheetRows', 'sheetSync', 'boxing', 'prs'];

interface Actions {
  setSettings: (p: Partial<Settings>) => void;
  // programme
  setProgramDay: (i: number, d: ProgramDay) => void;
  setOverride: (date: string, o: DayOverride | null) => void;
  saveGroupExercise: (group: string, e: PlanExercise) => void;
  removeGroupExercise: (group: string, id: string) => void;
  // séances
  addWorkout: (w: Omit<WorkoutEntry, 'id'>) => string;
  updateWorkout: (id: string, p: Partial<WorkoutEntry>) => void;
  removeWorkout: (id: string) => void;
  addDiscipline: (name: string) => void;
  removeDiscipline: (name: string) => void;
  // records
  addRecordDef: (d: Omit<RecordDef, 'id' | 'createdAt'>) => string;
  updateRecordDef: (id: string, p: Partial<RecordDef>) => void;
  removeRecordDef: (id: string) => void;
  addRecordEntry: (e: Omit<RecordEntry, 'id'>) => void;
  removeRecordEntry: (id: string) => void;
  // santé
  setSleep: (date: string, e: SleepEntry | null) => void;
  setRecovery: (date: string, p: Partial<Recovery>) => void;
  addMeal: (m: Omit<Meal, 'id'>) => void;
  removeMeal: (id: string) => void;
  toggleHabit: (day: string, habitId: string) => void;
  addFacePhoto: (date: string, uri: string) => void;
  removeFacePhoto: (uri: string) => void;
  // progression
  saveGoal: (g: Goal) => void;
  removeGoal: (id: string) => void;
  addMeasure: (m: Omit<Measure, 'id'>) => void;
  removeMeasure: (id: string) => void;
  addWater: (date: string, ml: number, label?: string) => string;
  removeWaterEntry: (date: string, id: string) => void;
  editWaterEntry: (date: string, id: string, ml: number) => void;
  // SIGNAL
  setContainers: (c: WaterContainer[]) => void;
  setPresets: (p: number[]) => void;
  saveSkinProduct: (p: SkinProduct) => void;
  setSkinDay: (date: string, p: Partial<SkinDay>) => void;
  saveReminder: (r: Reminder) => void;
  removeReminder: (id: string) => void;
  saveExperiment: (e: Experiment) => void;
  removeExperiment: (id: string) => void;
  setEcho: (p: Partial<EchoSettings>) => void;
  saveMemory: (m: EchoMemory) => void;
  removeMemory: (id: string) => void;
  saveConversation: (c: EchoConversation) => void;
  removeConversation: (id: string) => void;
  ledger: (id: string, result: string) => void;
  importData: (d: Partial<AppData>) => void;
  saveReport: (month: string, text: string) => void;
  removeReport: (month: string) => void;
  // avent
  openAdvent: (day: number) => void;
  completeAdvent: (day: number, today: string, late: boolean) => void;
  undoAdvent: (day: number) => void;
  redeem: (rewardId: string, today: string) => void;
  cancelRedemption: (id: string) => void;
  addReward: (title: string, cost: number) => void;
  removeReward: (id: string) => void;
}

export type Store = AppData & Actions & { hydrated: boolean };

export const useStore = create<Store>()(
  persist(
    (set) => ({
      ...initialData(),
      hydrated: false,

      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      setProgramDay: (i, d) => set((s) => ({ program: s.program.map((x, j) => (j === i ? d : x)) })),
      setOverride: (date, o) => set((s) => {
        const overrides = { ...s.overrides };
        if (o) overrides[date] = o; else delete overrides[date];
        return { overrides };
      }),
      saveGroupExercise: (group, e) => set((s) => {
        const list = s.groupEx[group] ?? [];
        const next = list.some((x) => x.id === e.id) ? list.map((x) => (x.id === e.id ? e : x)) : [...list, e];
        return { groupEx: { ...s.groupEx, [group]: next } };
      }),
      removeGroupExercise: (group, id) => set((s) => ({ groupEx: { ...s.groupEx, [group]: (s.groupEx[group] ?? []).filter((x) => x.id !== id) } })),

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
      addDiscipline: (name) => set((s) => (s.disciplines.some((d) => d.toLowerCase() === name.toLowerCase()) ? s : { disciplines: [...s.disciplines, name] })),
      removeDiscipline: (name) => set((s) => ({ disciplines: s.disciplines.filter((d) => d !== name) })),

      addRecordDef: (d) => {
        const id = uid();
        set((s) => ({ recordDefs: [...s.recordDefs, { ...d, id, createdAt: dateKey(new Date()) }] }));
        return id;
      },
      updateRecordDef: (id, p) => set((s) => ({ recordDefs: s.recordDefs.map((d) => (d.id === id ? { ...d, ...p } : d)) })),
      removeRecordDef: (id) => set((s) => ({ recordDefs: s.recordDefs.filter((d) => d.id !== id), recordEntries: s.recordEntries.filter((e) => e.recId !== id) })),
      addRecordEntry: (e) => set((s) => ({ recordEntries: [...s.recordEntries, { ...e, id: uid() }] })),
      removeRecordEntry: (id) => set((s) => ({ recordEntries: s.recordEntries.filter((e) => e.id !== id) })),

      setSleep: (date, e) => set((s) => {
        const sleep = { ...s.sleep };
        if (e) sleep[date] = e; else delete sleep[date];
        return { sleep };
      }),
      setRecovery: (date, p) => set((s) => ({ recovery: { ...s.recovery, [date]: { ...(s.recovery[date] ?? {}), ...p } } })),
      addMeal: (m) => set((s) => ({ meals: [{ ...m, id: uid() }, ...s.meals] })),
      removeMeal: (id) => set((s) => ({ meals: s.meals.filter((m) => m.id !== id) })),
      toggleHabit: (day, habitId) => set((s) => {
        const l: DayLog = clone(s.logs[day] ?? emptyLog());
        if (l.habits[habitId]) delete l.habits[habitId]; else l.habits[habitId] = true;
        return { logs: { ...s.logs, [day]: l } };
      }),
      addFacePhoto: (date, uri) => set((s) => ({ face: { ...s.face, photos: [...s.face.photos, { date, uri }].sort((a, b) => a.date.localeCompare(b.date)) } })),
      removeFacePhoto: (uri) => set((s) => ({ face: { ...s.face, photos: s.face.photos.filter((p) => p.uri !== uri) } })),

      saveGoal: (g) => set((s) => ({ goals: s.goals.some((x) => x.id === g.id) ? s.goals.map((x) => (x.id === g.id ? g : x)) : [...s.goals, g] })),
      removeGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
      addMeasure: (m) => set((s) => ({ measures: [...s.measures, { ...m, id: uid() }].sort((a, b) => a.date.localeCompare(b.date)) })),
      removeMeasure: (id) => set((s) => ({ measures: s.measures.filter((m) => m.id !== id) })),
      addWater: (date, ml, label) => {
        const id = uid();
        set((s) => {
          const before = s.hydration[date] ?? 0;
          const next = Math.max(0, Math.round(before + ml));
          const hydration = { ...s.hydration };
          if (next > 0) hydration[date] = next; else delete hydration[date];
          const list = s.waterLog?.[date] ?? [];
          const entry = { id, ml: next - before, at: new Date().toISOString(), ...(label ? { label } : {}) };
          return { hydration, waterLog: entry.ml ? { ...s.waterLog, [date]: [...list, entry] } : s.waterLog };
        });
        return id;
      },
      removeWaterEntry: (date, id) => set((s) => {
        const list = s.waterLog?.[date] ?? [], e = list.find((x) => x.id === id);
        if (!e) return {};
        const next = Math.max(0, (s.hydration[date] ?? 0) - e.ml), hydration = { ...s.hydration };
        if (next > 0) hydration[date] = next; else delete hydration[date];
        return { hydration, waterLog: { ...s.waterLog, [date]: list.filter((x) => x.id !== id) } };
      }),
      editWaterEntry: (date, id, ml) => set((s) => {
        const list = s.waterLog?.[date] ?? [], e = list.find((x) => x.id === id);
        if (!e || !(ml > 0)) return {};
        return { hydration: { ...s.hydration, [date]: Math.max(0, (s.hydration[date] ?? 0) - e.ml + ml) }, waterLog: { ...s.waterLog, [date]: list.map((x) => (x.id === id ? { ...x, ml } : x)) } };
      }),
      setContainers: (containers) => set({ containers }),
      setPresets: (timerPresets) => set({ timerPresets }),
      saveSkinProduct: (p) => set((s) => ({ skin: { ...s.skin, products: s.skin.products.some((x) => x.id === p.id) ? s.skin.products.map((x) => (x.id === p.id ? p : x)) : [...s.skin.products, p] } })),
      setSkinDay: (date, p) => set((s) => ({ skin: { ...s.skin, days: { ...s.skin.days, [date]: { ...(s.skin.days[date] ?? {}), ...p } } } })),
      saveReminder: (r) => set((s) => ({ reminders: s.reminders.some((x) => x.id === r.id) ? s.reminders.map((x) => (x.id === r.id ? r : x)) : [...s.reminders, r] })),
      removeReminder: (id) => set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) })),
      saveExperiment: (e) => set((s) => ({ experiments: s.experiments.some((x) => x.id === e.id) ? s.experiments.map((x) => (x.id === e.id ? e : x)) : [...s.experiments, e] })),
      removeExperiment: (id) => set((s) => ({ experiments: s.experiments.filter((e) => e.id !== id) })),
      setEcho: (p) => set((s) => ({ echo: { ...s.echo, settings: { ...s.echo.settings, ...p } } })),
      saveMemory: (m) => set((s) => ({ echo: { ...s.echo, memories: s.echo.memories.some((x) => x.id === m.id) ? s.echo.memories.map((x) => (x.id === m.id ? m : x)) : [m, ...s.echo.memories] } })),
      removeMemory: (id) => set((s) => ({ echo: { ...s.echo, memories: s.echo.memories.filter((m) => m.id !== id) } })),
      saveConversation: (c) => set((s) => ({ echo: { ...s.echo, conversations: [c, ...s.echo.conversations.filter((x) => x.id !== c.id)].slice(0, 60) } })),
      removeConversation: (id) => set((s) => ({ echo: { ...s.echo, conversations: s.echo.conversations.filter((c) => c.id !== id) } })),
      ledger: (id, result) => set((s) => {
        const keep = Object.entries(s.echo.ledger).slice(-150);
        return { echo: { ...s.echo, ledger: { ...Object.fromEntries(keep), [id]: { at: new Date().toISOString(), result } } } };
      }),
      importData: (d) => set(() => ({ ...d })),
      saveReport: (month, text) => set((s) => ({ reports: { ...s.reports, [month]: { text, savedAt: new Date().toISOString() } } })),
      removeReport: (month) => set((s) => {
        const reports = { ...s.reports };
        delete reports[month];
        return { reports };
      }),

      openAdvent: (day) => set((s) => ({ adventOpened: { ...s.adventOpened, [day]: true } })),
      completeAdvent: (day, today, late) => set((s) => ({ advent: { ...s.advent, [day]: { date: today, late, points: adventPoints(day, late) } } })),
      undoAdvent: (day) => set((s) => {
        const a = { ...s.advent };
        delete a[day];
        return { advent: a };
      }),
      redeem: (rewardId, today) => set((s) => {
        const r = s.rewards.find((x) => x.id === rewardId);
        if (!r) return {};
        return { redemptions: [{ id: uid(), rewardId, title: r.title, cost: r.cost, date: today }, ...s.redemptions] };
      }),
      cancelRedemption: (id) => set((s) => ({ redemptions: s.redemptions.filter((r) => r.id !== id) })),
      addReward: (title, cost) => set((s) => ({ rewards: [...s.rewards, { id: uid(), title, cost }] })),
      removeReward: (id) => set((s) => ({ rewards: s.rewards.filter((r) => r.id !== id) })),
    }),
    {
      name: STORE_KEY,
      version: 11,
      storage: createJSONStorage(() => AsyncStorage),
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
        return p;
      },
      partialize: (s) => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as Store,
      // les nouveaux réglages reçoivent leur valeur par défaut sans écraser les anciens
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Store>;
        return { ...current, ...p, echo: { ...current.echo, ...(p.echo ?? {}), settings: { ...current.echo.settings, ...(p.echo?.settings ?? {}) } }, settings: { ...current.settings, ...(p.settings ?? {}) } };
      },
      onRehydrateStorage: () => () => {
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Instantané des données (sans les actions) pour la logique pure. */
export const dataOf = (s: Store): AppData => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as AppData;
export const DATA_KEYS = KEYS;
