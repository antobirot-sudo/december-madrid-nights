import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_FACE, DEFAULT_HABITS, DEFAULT_MODES, DEFAULT_SESSIONS, DEFAULT_SETTINGS, DEFAULT_SHOPPING, SPORT_WEEK } from './data/defaults';
import { DEFAULT_REWARDS } from './data/advent';
import { BOXING_DEFAULT_DATE } from './data/boxing';
import { AppData, adventPoints, emptyLog } from './lib/logic';
import { PersonalRecord, BoxingCheckin, BoxingLog, BoxingTest, DayLog, Exercise, GoalStatus, Habit, JournalEntry, Mode, Session, Settings, Step, WorkoutEntry } from './types';
import { uid } from './lib/time';
import { fetchSheet } from './lib/sheetSync';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export const initialData = (): AppData => ({
  settings: clone(DEFAULT_SETTINGS),
  modes: clone(DEFAULT_MODES),
  sessions: clone(DEFAULT_SESSIONS),
  habits: clone(DEFAULT_HABITS),
  logs: {},
  workouts: [],
  shopping: clone(DEFAULT_SHOPPING),
  journal: {},
  advent: {},
  rewards: clone(DEFAULT_REWARDS),
  redemptions: [],
  sheetRows: [],
  sheetSync: {},
  face: clone(DEFAULT_FACE),
  boxing: { date: BOXING_DEFAULT_DATE, checkins: {}, sessions: [], tests: [] },
  adventOpened: {},
  prs: [],
  disciplines: [],
});

interface Actions {
  addDiscipline: (name: string) => void;
  removeDiscipline: (name: string) => void;
  addPr: (p: Omit<PersonalRecord, 'id'>) => void;
  removePr: (id: string) => void;
  setCheckin: (day: string, p: Partial<BoxingCheckin>) => void;
  logBoxing: (e: BoxingLog) => void;
  removeBoxing: (day: string) => void;
  addTest: (t: BoxingTest) => void;
  setBoxingDate: (d: string) => void;
  openAdvent: (day: number) => void;
  setSettings: (p: Partial<Settings>) => void;
  updateLog: (day: string, fn: (l: DayLog) => DayLog) => void;
  toggleStep: (day: string, stepId: string) => void;
  postpone: (day: string, stepId: string, time: string | null) => void;
  toggleHabit: (day: string, habitId: string) => void;
  updateStep: (mode: Mode, stepId: string, p: Partial<Step>) => void;
  addStep: (mode: Mode, step: Step) => void;
  removeStep: (mode: Mode, stepId: string) => void;
  setModeSport: (mode: Mode, weekday: number, sessionId: string) => void;
  setModeHabits: (mode: Mode, ids: string[]) => void;
  updateSession: (id: string, p: Partial<Session>) => void;
  updateExercise: (sessionId: string, exId: string, p: Partial<Exercise>) => void;
  addExercise: (sessionId: string) => void;
  removeExercise: (sessionId: string, exId: string) => void;
  addWorkout: (w: Omit<WorkoutEntry, 'id'>) => void;
  removeWorkout: (id: string) => void;
  upsertHabit: (h: Habit) => void;
  removeHabit: (id: string) => void;
  addShop: (label: string) => void;
  toggleShop: (id: string) => void;
  removeShop: (id: string) => void;
  clearCheckedShop: () => void;
  setRestInstead: (day: string, v: boolean, plannedTitle?: string) => void;
  saveJournal: (day: string, j: JournalEntry) => void;
  completeAdvent: (day: number, today: string, late: boolean) => void;
  undoAdvent: (day: number) => void;
  redeem: (rewardId: string, today: string) => void;
  cancelRedemption: (id: string) => void;
  addReward: (title: string, cost: number) => void;
  removeReward: (id: string) => void;
  syncSheet: () => Promise<boolean>;
  setGoalStatus: (id: string, status: GoalStatus) => void;
  addFacePhoto: (date: string, uri: string) => void;
  removeFacePhoto: (uri: string) => void;
  setFaceReminder: (v: boolean) => void;
  resetAll: () => void;
}

export type Store = AppData & Actions & { hydrated: boolean };

const mapMode = (s: AppData, mode: Mode, fn: (steps: Step[]) => Step[]) => ({
  modes: { ...s.modes, [mode]: { ...s.modes[mode], steps: fn(s.modes[mode].steps) } },
});

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...initialData(),
      hydrated: false,

      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      updateLog: (day, fn) => set((s) => ({ logs: { ...s.logs, [day]: fn(clone(s.logs[day] ?? emptyLog())) } })),

      toggleStep: (day, stepId) =>
        set((s) => {
          const l = clone(s.logs[day] ?? emptyLog());
          if (l.done[stepId]) delete l.done[stepId];
          else l.done[stepId] = true;
          return { logs: { ...s.logs, [day]: l } };
        }),

      postpone: (day, stepId, time) =>
        set((s) => {
          const l = clone(s.logs[day] ?? emptyLog());
          if (time) l.postponed[stepId] = time;
          else delete l.postponed[stepId];
          return { logs: { ...s.logs, [day]: l } };
        }),

      toggleHabit: (day, habitId) =>
        set((s) => {
          const l = clone(s.logs[day] ?? emptyLog());
          if (l.habits[habitId]) delete l.habits[habitId];
          else l.habits[habitId] = true;
          return { logs: { ...s.logs, [day]: l } };
        }),

      updateStep: (mode, stepId, p) => set((s) => mapMode(s, mode, (steps) => steps.map((x) => (x.id === stepId ? { ...x, ...p } : x)))),
      addStep: (mode, step) => set((s) => mapMode(s, mode, (steps) => [...steps, step])),
      removeStep: (mode, stepId) => set((s) => mapMode(s, mode, (steps) => steps.filter((x) => x.id !== stepId))),

      setModeSport: (mode, weekday, sessionId) =>
        set((s) => {
          const sport = [...s.modes[mode].sport];
          sport[weekday] = sessionId;
          return { modes: { ...s.modes, [mode]: { ...s.modes[mode], sport } } };
        }),
      setModeHabits: (mode, ids) => set((s) => ({ modes: { ...s.modes, [mode]: { ...s.modes[mode], habitIds: ids } } })),

      updateSession: (id, p) => set((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      updateExercise: (sessionId, exId, p) =>
        set((s) => ({
          sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, exercises: x.exercises.map((e) => (e.id === exId ? { ...e, ...p } : e)) } : x)),
        })),
      addExercise: (sessionId) =>
        set((s) => ({
          sessions: s.sessions.map((x) =>
            x.id === sessionId ? { ...x, exercises: [...x.exercises, { id: uid(), name: 'Nouvel exercice', sets: 3, reps: '10', restSec: 60, cue: '' }] } : x,
          ),
        })),
      removeExercise: (sessionId, exId) =>
        set((s) => ({ sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, exercises: x.exercises.filter((e) => e.id !== exId) } : x)) })),

      addWorkout: (w) => set((s) => ({ workouts: [{ ...w, id: uid() }, ...s.workouts] })),
      removeWorkout: (id) => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) })),

      upsertHabit: (h) =>
        set((s) => {
          const exists = s.habits.some((x) => x.id === h.id);
          const habits = exists ? s.habits.map((x) => (x.id === h.id ? h : x)) : [...s.habits, h];
          // une nouvelle habitude rejoint tous les modes
          const modes = exists
            ? s.modes
            : (Object.fromEntries(Object.entries(s.modes).map(([k, m]) => [k, { ...m, habitIds: [...m.habitIds, h.id] }])) as AppData['modes']);
          return { habits, modes };
        }),
      removeHabit: (id) =>
        set((s) => ({
          habits: s.habits.filter((h) => h.id !== id),
          modes: Object.fromEntries(Object.entries(s.modes).map(([k, m]) => [k, { ...m, habitIds: m.habitIds.filter((x) => x !== id) }])) as AppData['modes'],
        })),

      addShop: (label) => set((s) => ({ shopping: [...s.shopping, { id: uid(), label, checked: false }] })),
      toggleShop: (id) => set((s) => ({ shopping: s.shopping.map((x) => (x.id === id ? { ...x, checked: !x.checked } : x)) })),
      removeShop: (id) => set((s) => ({ shopping: s.shopping.filter((x) => x.id !== id) })),
      clearCheckedShop: () => set((s) => ({ shopping: s.shopping.filter((x) => !x.checked) })),

      setRestInstead: (day, v, plannedTitle) =>
        set((s) => {
          const l = clone(s.logs[day] ?? emptyLog());
          l.restInstead = v;
          let workouts = s.workouts.filter((w) => !(w.date === day && w.status === 'rest'));
          if (v) {
            l.habits['h-train'] = true;
            workouts = [{ id: uid(), date: day, sessionId: 'rest', title: plannedTitle ? `Repos à la place de : ${plannedTitle}` : 'Récupération', status: 'rest', durationSec: 0, setsDone: 0, setsPlanned: 0 }, ...workouts];
          }
          return { logs: { ...s.logs, [day]: l }, workouts };
        }),

      saveJournal: (day, j) =>
        set((s) => ({ journal: { ...s.journal, [day]: j } })),

      completeAdvent: (day, today, late) => set((s) => ({ advent: { ...s.advent, [day]: { date: today, late, points: adventPoints(day, late) } } })),
      undoAdvent: (day) =>
        set((s) => {
          const a = { ...s.advent };
          delete a[day];
          return { advent: a };
        }),
      redeem: (rewardId, today) =>
        set((s) => {
          const r = s.rewards.find((x) => x.id === rewardId);
          if (!r) return {};
          return { redemptions: [{ id: uid(), rewardId, title: r.title, cost: r.cost, date: today }, ...s.redemptions] };
        }),
      cancelRedemption: (id) => set((s) => ({ redemptions: s.redemptions.filter((r) => r.id !== id) })),
      addReward: (title, cost) => set((s) => ({ rewards: [...s.rewards, { id: uid(), title, cost }] })),
      removeReward: (id) => set((s) => ({ rewards: s.rewards.filter((r) => r.id !== id) })),

      syncSheet: async () => {
        const { sheetId, sheetTab } = get().settings;
        try {
          const rows = await fetchSheet(sheetId, sheetTab);
          set({ sheetRows: rows, sheetSync: { lastAt: new Date().toISOString(), count: rows.length } });
          return true;
        } catch (e) {
          set((s) => ({ sheetSync: { ...s.sheetSync, error: e instanceof Error ? e.message : 'Synchronisation impossible', lastAt: s.sheetSync.lastAt } }));
          return false;
        }
      },

      setGoalStatus: (id, status) => set((s) => ({ face: { ...s.face, goals: s.face.goals.map((g) => (g.id === id ? { ...g, status } : g)) } })),
      addFacePhoto: (date, uri) => set((s) => ({ face: { ...s.face, photos: [...s.face.photos, { date, uri }].sort((a, b) => a.date.localeCompare(b.date)) } })),
      removeFacePhoto: (uri) => set((s) => ({ face: { ...s.face, photos: s.face.photos.filter((p) => p.uri !== uri) } })),
      setFaceReminder: (v) => set((s) => ({ face: { ...s.face, weeklyReminder: v } })),

      addDiscipline: (name) => set((s) => (s.disciplines.some((d) => d.toLowerCase() === name.toLowerCase()) ? s : { disciplines: [...s.disciplines, name] })),
      removeDiscipline: (name) => set((s) => ({ disciplines: s.disciplines.filter((d) => d !== name) })),
      addPr: (p) => set((s) => ({ prs: [{ ...p, id: uid() }, ...s.prs] })),
      removePr: (id) => set((s) => ({ prs: s.prs.filter((x) => x.id !== id) })),
      setCheckin: (day, p) => set((s) => ({ boxing: { ...s.boxing, checkins: { ...s.boxing.checkins, [day]: { ...{ energy: 3, soreness: 2 }, ...(s.boxing.checkins[day] ?? {}), ...p } as BoxingCheckin } } })),
      logBoxing: (e) => set((s) => {
        const l = s.logs[e.date] ?? emptyLog();
        return {
          boxing: { ...s.boxing, sessions: [...s.boxing.sessions.filter((x) => x.date !== e.date), e] },
          logs: { ...s.logs, [e.date]: { ...l, habits: { ...l.habits, 'h-train': true } } },
        };
      }),
      removeBoxing: (day) => set((s) => ({ boxing: { ...s.boxing, sessions: s.boxing.sessions.filter((x) => x.date !== day) } })),
      addTest: (t) => set((s) => ({ boxing: { ...s.boxing, tests: [...s.boxing.tests.filter((x) => !(x.date === t.date && x.id === t.id)), t] } })),
      setBoxingDate: (d) => set((s) => ({ boxing: { ...s.boxing, date: d } })),
      openAdvent: (day) => set((s) => ({ adventOpened: { ...s.adventOpened, [day]: true } })),

      resetAll: () => set(() => ({ ...initialData() })),
    }),
    {
      name: 'december-madrid-nights',
      version: 9,
      storage: createJSONStorage(() => AsyncStorage),
      // v1 → v2 : séance du dimanche, mercredi seul repos, habitudes du Sheet, Avent, bilans du soir
      migrate: (persisted: unknown, version: number) => {
        const p = (persisted ?? {}) as Partial<AppData>;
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
        return p;
      },
      partialize: (s) => ({
        settings: s.settings,
        modes: s.modes,
        sessions: s.sessions,
        habits: s.habits,
        logs: s.logs,
        workouts: s.workouts,
        shopping: s.shopping,
        journal: s.journal,
        advent: s.advent,
        rewards: s.rewards,
        redemptions: s.redemptions,
        sheetRows: s.sheetRows,
        sheetSync: s.sheetSync,
        face: s.face,
        boxing: s.boxing,
        adventOpened: s.adventOpened,
        prs: s.prs,
        disciplines: s.disciplines,
      }),
      // les nouveaux réglages reçoivent leur valeur par défaut sans écraser les anciens
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Store>;
        return { ...current, ...p, settings: { ...current.settings, ...(p.settings ?? {}) } };
      },
      onRehydrateStorage: () => () => {
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Instantané des données (sans les actions) pour la logique pure. */
export const dataOf = (s: Store): AppData => ({
  settings: s.settings,
  modes: s.modes,
  sessions: s.sessions,
  habits: s.habits,
  logs: s.logs,
  workouts: s.workouts,
  shopping: s.shopping,
  journal: s.journal,
  advent: s.advent,
  rewards: s.rewards,
  redemptions: s.redemptions,
  sheetRows: s.sheetRows,
  sheetSync: s.sheetSync,
  face: s.face,
  boxing: s.boxing,
  adventOpened: s.adventOpened,
  prs: s.prs,
  disciplines: s.disciplines,
});
