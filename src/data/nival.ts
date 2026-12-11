import { ProgramDay } from '../types';

/* Répartition officielle d’Antony, dans l’ordre de priorité (lundi → dimanche). Entièrement modifiable. */
export const DEFAULT_PROGRAM: ProgramDay[] = [
  { groups: ['Biceps', 'Abdominaux', 'Pectoraux'], extra: 'Piscine l’après-midi' },
  { groups: ['Abdominaux', 'Biceps et triceps', 'Pectoraux'], extra: 'Deux heures de sport à l’école' },
  { groups: ['Renforcement athlétique', 'Jambes', 'Explosivité', 'Pectoraux au poids du corps', 'Cardio'] },
  { groups: ['Dos', 'Épaules', 'Pectoraux', 'Triceps'], extra: 'Ou repos selon la récupération' },
  { groups: ['Pectoraux', 'Biceps et triceps', 'Abdominaux'] },
  { groups: ['Cardio', 'Abdominaux', 'Jambes'] },
  { groups: ['Biceps', 'Abdominaux', 'Explosivité'] },
];

/* Suggestions de saisie (jamais imposées : tout se tape librement). */
export const GROUP_SUGGESTIONS = ['Pectoraux', 'Dos', 'Épaules', 'Biceps', 'Triceps', 'Biceps et triceps', 'Abdominaux', 'Jambes', 'Fessiers', 'Mollets', 'Cardio', 'Explosivité', 'Renforcement athlétique', 'Mobilité', 'Gainage'];
export const SPORTS = ['Musculation', 'Natation', 'Course à pied', 'Vélo', 'Escalade', 'Boxe', 'Sport à l’école', 'Cardio', 'Mobilité'];
export const FEELINGS = ['Excellentes', 'Bonnes', 'Moyennes', 'Difficiles'];
export const MEAL_TAGS = ['Petit-déjeuner', 'Déjeuner', 'Goûter', 'Dîner', 'Collation'];
export const UNIT_SUGGESTIONS = ['rép.', 'kg', 's', 'min', 'km', 'km/h', 'm', 'ms'];
