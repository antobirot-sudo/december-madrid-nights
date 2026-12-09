/* Bibliothèque de séances proposées pour noter ce que tu as fait.
   Les séances de ton programme (data.sessions) s'y ajoutent. */
import { Exercise, Session } from '../types';

const ex = (id: string, name: string, sets: number, reps: string, restSec = 60, cue = ''): Exercise => ({ id, name, sets, reps, restSec, cue });
const lib = (id: string, title: string, durationMin: number, focus: string, exercises: Exercise[], type: Session['type'] = 'strength'): Session => ({ id, title, type, durationMin, slot: 'flex', focus, exercises });

export const LIBRARY: Session[] = [
  lib('l-chest', 'Pecs', 40, 'Poussée', [ex('c1', 'Développé couché', 4, '8'), ex('c2', 'Développé incliné haltères', 3, '10'), ex('c3', 'Écarté', 3, '12'), ex('c4', 'Pompes', 3, '15')]),
  lib('l-back', 'Dos', 40, 'Tirage', [ex('b1', 'Tractions', 4, '6'), ex('b2', 'Rowing barre', 4, '8'), ex('b3', 'Tirage vertical', 3, '10'), ex('b4', 'Face pull', 3, '15')]),
  lib('l-legs', 'Jambes', 45, 'Bas du corps', [ex('g1', 'Squat', 4, '8'), ex('g2', 'Presse à cuisses', 3, '12'), ex('g3', 'Fentes', 3, '10'), ex('g4', 'Leg curl', 3, '12'), ex('g5', 'Mollets', 4, '15')]),
  lib('l-shoulders', 'Épaules', 35, 'Épaules', [ex('s1', 'Développé militaire', 4, '8'), ex('s2', 'Élévations latérales', 4, '12'), ex('s3', 'Oiseau', 3, '15'), ex('s4', 'Shrugs', 3, '12')]),
  lib('l-biceps', 'Biceps', 30, 'Bras', [ex('bi1', 'Curl barre', 4, '10'), ex('bi2', 'Curl marteau', 3, '12'), ex('bi3', 'Curl incliné', 3, '12')]),
  lib('l-triceps', 'Triceps', 30, 'Bras', [ex('t1', 'Dips', 4, '8'), ex('t2', 'Barre au front', 3, '10'), ex('t3', 'Extension poulie', 3, '12')]),
  lib('l-abs', 'Abdos', 20, 'Sangle abdominale', [ex('ab1', 'Gainage', 3, '45 s'), ex('ab2', 'Relevé de jambes', 3, '12'), ex('ab3', 'Crunch', 3, '20'), ex('ab4', 'Gainage latéral', 2, '30 s')]),
  lib('l-full', 'Full body', 50, 'Tout le corps', [ex('fb1', 'Squat', 3, '10'), ex('fb2', 'Développé couché', 3, '10'), ex('fb3', 'Rowing', 3, '10'), ex('fb4', 'Développé militaire', 3, '10'), ex('fb5', 'Gainage', 3, '45 s')]),
  lib('l-core', 'Explosif / pliométrie', 25, 'Explosivité', [ex('e1', 'Squats sautés', 4, '8'), ex('e2', 'Pompes claquées', 4, '6'), ex('e3', 'Burpees', 3, '10'), ex('e4', 'Sauts en longueur', 3, '5')]),
  lib('l-run', 'Course', 35, 'Cardio', [ex('r1', 'Course (minutes)', 1, '30')], 'mobility'),
  lib('l-bike', 'Vélo', 45, 'Cardio', [ex('v1', 'Vélo (minutes)', 1, '40')], 'mobility'),
  lib('l-swim', 'Natation', 40, 'Cardio', [ex('sw1', 'Natation (longueurs)', 1, '20')], 'swim'),
  lib('l-climb', 'Escalade', 90, 'Grimpe', [ex('cl1', 'Blocs réussis', 1, '10')], 'climb'),
  lib('l-box', 'Boxe / sac', 40, 'Boxe', [ex('bx1', 'Rounds de sac', 1, '6')], 'mobility'),
];

/** Séances du programme + bibliothèque, sans doublon de titre. */
export function allTemplates(own: Session[]): Session[] {
  const seen = new Set<string>();
  return [...LIBRARY, ...own].filter((s) => { const k = s.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

export const firstNumber = (reps: string, fallback = 10) => { const m = reps.match(/\d+/); return m ? Number(m[0]) : fallback; };
