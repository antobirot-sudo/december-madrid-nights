/* Passage SIGNAL → ORBIT & LINEAR (version 12). On ajoute et on convertit ; les anciennes données restent en place. */
import { canon } from '../data/sports';
import { fromSkin } from './routine';
import { sportOf } from './nival';

type Any = Record<string, any>;
export function toOrbit(p: Any): Any {
  const st: Any = (p.settings = { ...(p.settings ?? {}) });
  if (!p.routine) {
    const r = fromSkin(p.skin?.products ?? [], p.skin?.days ?? {}, p.logs ?? {});
    p.routine = r.routine; p.routineLog = { ...r.routineLog, ...(p.routineLog ?? {}) };
  }
  p.routineLog = p.routineLog ?? {};
  // 8,5 h était une valeur par défaut : seul un choix différent devient un objectif
  if (st.sleepGoalMin === undefined && st.sleepTargetH && st.sleepTargetH !== 8.5) st.sleepGoalMin = Math.round(st.sleepTargetH * 60);
  if (!st.favSports) {
    const n = new Map<string, number>();
    for (const w of p.workouts ?? []) if (w.status !== 'rest') { const k = canon(sportOf(w)); n.set(k, (n.get(k) ?? 0) + 1); }
    const used = [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    st.favSports = [...new Set([...(st.sports ?? []).map(canon), ...used, 'Musculation', 'Natation', 'Course à pied'])].slice(0, 3);
  }
  st.adventReminder = false;
  // le rappel de séance parlait du programme : il devient « noter mon activité », à la même heure
  return p;
}
