/* Sports proposés. Les noms servent d’identifiant dans l’historique : on n’en renomme jamais un déjà enregistré. */
export interface Sport { name: string; icon: string; /** anciens noms, encore présents dans l’historique */ also?: string[]; short?: string }
export const SPORTS: Sport[] = [
  { name: 'Musculation', icon: 'lift' },
  { name: 'Natation', icon: 'swim' },
  { name: 'Course à pied', icon: 'run', also: ['Course', 'Running'], short: 'Course' },
  { name: 'Escalade', icon: 'climb' },
  { name: 'Vélo', icon: 'bike' },
  { name: 'Boxe', icon: 'box' },
  { name: 'Ski', icon: 'ski', also: ['Ski alpin'] },
  { name: 'Marche', icon: 'walk' },
  { name: 'Randonnée', icon: 'hike' },
  { name: 'Cardio', icon: 'pulse' },
  { name: 'Pliométrie', icon: 'jump' },
  { name: 'EPS', icon: 'ball', also: ['Sport à l’école', "Sport à l'école"] },
  { name: 'Mobilité', icon: 'mobility', also: ['Étirements'] },
];
const ALSO = new Map(SPORTS.flatMap((s) => (s.also ?? []).map((a) => [a.toLowerCase(), s.name] as const)));
/** Nom affiché : rattache les anciens intitulés au sport correspondant. */
export const canon = (name: string) => ALSO.get(name.trim().toLowerCase()) ?? name.trim();
export const iconOf = (name: string) => SPORTS.find((s) => s.name === canon(name))?.icon ?? (/cardio/i.test(name) ? 'pulse' : 'other');
export const shortOf = (name: string) => SPORTS.find((s) => s.name === canon(name))?.short ?? canon(name);
