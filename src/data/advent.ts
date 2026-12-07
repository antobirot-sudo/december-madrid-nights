export type Difficulty = 'facile' | 'moyen' | 'difficile' | 'epique';

export const POINTS: Record<Difficulty, number> = { facile: 10, moyen: 20, difficile: 35, epique: 50 };
export const DIFF_LABEL: Record<Difficulty, string> = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile', epique: 'Épique' };

export interface Challenge {
  day: number;
  title: string;
  desc: string;
  goal: string;
  /** Défi qui se prépare la veille : heure de coucher et de réveil, rappelées la veille au soir. */
  eve?: { bed: string; wake: string };
  diff: Difficulty;
  icon: string;
}

/* Un défi par jour, du 1er au 24 décembre 2026, avec une condition de réussite précise.
   À partir du 7 : Road to Boxing (force, explosivité, cardio, vitesse, réflexes), aventure, foi, Le Hallier. */
export const ADVENT: Challenge[] = [
  { day: 1, title: 'Cap sur décembre', desc: 'Écris tes 3 objectifs du mois et colle-les là où tu les vois chaque matin.', goal: '3 objectifs écrits et affichés.', diff: 'moyen', icon: 'flag' },
  { day: 2, title: 'Lumière du matin', desc: '15 minutes dehors dans l’heure qui suit ton réveil, sans téléphone.', goal: '15 min dehors avant la fin de la première heure.', diff: 'facile', icon: 'sun' },
  { day: 3, title: 'Zéro scroll avant 18 h', desc: 'Aucun réseau social avant 18 h. Notifications coupées.', goal: '0 minute de réseaux avant 18 h.', diff: 'moyen', icon: 'belloff' },
  { day: 4, title: 'Deep work', desc: '2 heures de travail concentré, téléphone dans une autre pièce.', goal: '2 h cumulées sans téléphone.', diff: 'moyen', icon: 'clock' },
  { day: 5, title: '100 pompes', desc: '100 pompes dans la journée, en séries libres, technique propre.', goal: '100 pompes, poitrine à un poing du sol.', diff: 'difficile', icon: 'sport' },
  { day: 6, title: 'Semaine posée', desc: '15 minutes pour placer devoirs, séances et blocs business de la semaine.', goal: 'Semaine écrite, jour par jour.', diff: 'facile', icon: 'calendar' },
  { day: 7, title: 'Cinq rounds', desc: '5 rounds de 2 minutes de shadow boxing, 1 minute de repos. Tu bouges les pieds sans t’arrêter, garde haute du premier au dernier coup.', goal: '5 rounds complets, aucun arrêt pendant un round.', diff: 'moyen', icon: 'bolt' },
  { day: 8, title: 'Avant le soleil', desc: 'Jour férié : debout à 7 h 30, dehors avant 7 h 45, 20 minutes de course ou de vélo, et tu regardes le soleil se lever (vers 8 h 25).', goal: 'Dehors avant 7 h 45, 20 minutes sans t’arrêter, lever du soleil vu.', eve: { bed: '22:00', wake: '07:30' }, diff: 'difficile', icon: 'sun' },
  { day: 9, title: '20 minutes avec Dieu', desc: 'Jour de repos : lis l’Évangile du jour et prends 20 minutes de prière ou de silence, téléphone éteint, dans une église ou dehors.', goal: '20 minutes sans téléphone, Évangile lu.', diff: 'facile', icon: 'star' },
  { day: 10, title: 'Le test de départ', desc: 'Fais les 4 tests Road to Boxing (pompes max, burpees en 1 min, gainage max, réflexes). Ce sont tes chiffres à battre avant Noël.', goal: 'Les 4 résultats enregistrés dans l’onglet Boxe.', diff: 'moyen', icon: 'chart' },
  { day: 11, title: 'Mission Le Hallier', desc: 'Une heure pour Le Hallier : termine la tâche que tu repousses depuis le plus longtemps.', goal: 'La tâche est terminée, pas seulement commencée.', diff: 'moyen', icon: 'bag' },
  { day: 12, title: 'Lever de soleil au sommet', desc: 'Pars dans le noir et monte voir le lever du soleil depuis un point haut de Madrid (Templo de Debod, Cerro del Tío Pío…). En courant ou à vélo si tu peux.', goal: 'Photo du lever de soleil prise sur place.', eve: { bed: '22:00', wake: '07:15' }, diff: 'difficile', icon: 'mountain' },
  { day: 13, title: 'Réflexes d’acier', desc: 'Test de réflexes dans l’onglet Boxe. Échauffe-toi les yeux et les mains, puis bats ton record.', goal: 'Nouveau record de moyenne au test de réflexes.', diff: 'moyen', icon: 'bolt' },
  { day: 14, title: 'L’échelle de burpees', desc: 'Minute 1 : 1 burpee. Minute 2 : 2 burpees. Et ainsi de suite, en finissant chaque palier dans sa minute.', goal: 'Atteindre la minute 10 (55 burpees au total).', diff: 'difficile', icon: 'sport' },
  { day: 15, title: 'Journée blanche', desc: 'Aucun réseau social de toute la journée. Tu prends ton temps d’écran à la fin pour le prouver.', goal: '0 minute dans Bien-être numérique ce soir.', diff: 'difficile', icon: 'belloff' },
  { day: 16, title: 'Devant le miroir', desc: 'Jour de repos actif : garde, jab, direct. Lent, puis propre, puis vite. Regarde ton menton et ta main arrière.', goal: '100 jabs et 100 directs propres, garde jamais baissée.', diff: 'facile', icon: 'sparkle' },
  { day: 17, title: 'Pieds de boxeur', desc: '500 sauts à la corde (ou 500 appuis « pieds rapides » si tu n’as pas de corde), le plus vite possible.', goal: '500 en moins de 10 minutes.', diff: 'moyen', icon: 'wave' },
  { day: 18, title: 'Couvre-feu numérique', desc: 'Téléphone éteint et hors de ta chambre dès 21 h, jusqu’au matin.', goal: 'Téléphone éteint de 21 h au réveil.', diff: 'difficile', icon: 'belloff' },
  { day: 19, title: 'Le Hallier en vrai', desc: 'Présente Le Hallier à 3 personnes réelles (pas ta famille proche) et demande-leur ce qu’elles changeraient.', goal: '3 retours notés par écrit.', diff: 'difficile', icon: 'bag' },
  { day: 20, title: 'Quatrième dimanche', desc: 'Messe du 4e dimanche de l’Avent, puis rends un vrai service à quelqu’un sans qu’on te le demande.', goal: 'Messe faite et un service rendu.', diff: 'moyen', icon: 'star' },
  { day: 21, title: 'Le test final', desc: 'Refais les 4 tests de départ, dans le même ordre, après le même échauffement.', goal: 'Au moins 2 records battus sur 4.', diff: 'difficile', icon: 'chart' },
  { day: 22, title: 'Le combat de l’ombre', desc: '6 rounds de 2 minutes à fond, 1 minute de repos. Chaque round a un thème : jab, direct, crochets, esquives, pieds, tout donner.', goal: '6 rounds, le dernier aussi rapide que le premier.', diff: 'epique', icon: 'bolt' },
  { day: 23, title: '24 mercis', desc: 'Écris 24 choses dont tu remercies Dieu pour ce mois, une par jour de l’Avent.', goal: '24 lignes écrites.', diff: 'facile', icon: 'edit' },
  { day: 24, title: 'Veillée de Noël', desc: 'Le matin, ton cadeau au corps : 3 tours de 24 pompes, 24 squats sautés, 24 secondes de shadow à fond. Le soir, la veillée ou la messe de minuit.', goal: '3 tours complets et la veillée vécue.', diff: 'epique', icon: 'gift' },
];

export const ADVENT_MAX = ADVENT.reduce((a, c) => a + POINTS[c.diff], 0);

export interface Reward {
  id: string;
  title: string;
  cost: number;
}

export const DEFAULT_REWARDS: Reward[] = [
  { id: 'rw-churros', title: 'Chocolate con churros à San Ginés', cost: 60 },
  { id: 'rw-film', title: 'Soirée film de ton choix', cost: 80 },
  { id: 'rw-sleep', title: 'Grasse matinée sans réveil', cost: 100 },
  { id: 'rw-meal', title: 'Repas de ton choix', cost: 120 },
  { id: 'rw-clothes', title: 'Vêtement de sport', cost: 250 },
  { id: 'rw-xmas', title: 'Grande récompense de Noël', cost: 450 },
];
