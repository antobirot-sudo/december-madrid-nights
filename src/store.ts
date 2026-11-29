import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_HABITS, DEFAULT_MODES, DEFAULT_SESSIONS, DEFAULT_SETTINGS, DEFAULT_SHOPPING } from './data/defaults';
import { AppData, emptyLog } from './lib/logic';
import { DayLog, Exercise, Habit, Mode, Session, Settings, Step, WorkoutEntry } from './types';
import { uid } from './lib/time';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export const initialData = (): AppData => ({
  settings: clone(DEFAULT_SETTINGS),
  modes: clone(DEFAULT_MODES),
  sessions: clone(DEFAULT_SESSIONS),
  habits: clone(DEFAULT_HABITS),
  logs: {},
  workouts: [],
  shopping: clone(DEFAULT_SHOPPING),
});

interface Actions {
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
  resetAll: () => void;
}

export type Store = AppData & Actions & { hydrated: boolean };

const mapMode = (s: AppData, mode: Mode, fn: (steps: Step[]) => Step[]) => ({
  modes: { ...s.modes, [mode]: { ...s.modes[mode], steps: fn(s.modes[mode].steps) } },
});

export const useStore = create<Store>()(
  persist(
    (set) => ({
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

      resetAll: () => set(() => ({ ...initialData() })),
    }),
    {
      name: 'december-madrid-nights',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        settings: s.settings,
        modes: s.modes,
        sessions: s.sessions,
        habits: s.habits,
        logs: s.logs,
        workouts: s.workouts,
        shopping: s.shopping,
      }),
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
});
