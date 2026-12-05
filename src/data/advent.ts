export type Difficulty = 'facile' | 'moyen' | 'difficile' | 'epique';

export const POINTS: Record<Difficulty, number> = { facile: 10, moyen: 20, difficile: 35, epique: 50 };
export const DIFF_LABEL: Record<Difficulty, string> = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile', epique: 'Épique' };

export interface Challenge {
  day: number;
  title: string;
  desc: string;
  diff: Difficulty;
  icon: string;
}

/* Un défi par jour, du 1er au 24 décembre 2026. Les week-ends portent les défis les plus longs. */
export const ADVENT: Challenge[] = [
  { day: 1, title: 'Cap sur décembre', desc: 'Écris tes 3 objectifs du mois et colle-les là où tu les vois chaque matin.', diff: 'moyen', icon: 'flag' },
  { day: 2, title: 'Lumière du matin', desc: '15 minutes dehors dans l’heure qui suit ton réveil, sans téléphone.', diff: 'facile', icon: 'sun' },
  { day: 3, title: 'Zéro scroll avant 18 h', desc: 'Aucun réseau social avant 18 h. Notifications coupées.', diff: 'moyen', icon: 'belloff' },
  { day: 4, title: 'Deep work', desc: '2 heures de travail concentré, téléphone dans une autre pièce.', diff: 'moyen', icon: 'clock' },
  { day: 5, title: '100 pompes', desc: '100 pompes dans la journée, en séries libres, technique propre.', diff: 'difficile', icon: 'sport' },
  { day: 6, title: 'Semaine posée', desc: '15 minutes pour placer devoirs, séances et blocs business de la semaine.', diff: 'facile', icon: 'calendar' },
  { day: 7, title: 'Avant le soleil', desc: 'Debout 6 h 45, 20 minutes de course ou de vélo avant les cours, retour au lever du jour.', diff: 'difficile', icon: 'sun' },
  { day: 8, title: '15 pages', desc: 'Lis 15 pages d’un livre. Pas d’écran.', diff: 'facile', icon: 'book' },
  { day: 9, title: 'Récup de champion', desc: 'Jour de repos : 20 minutes de mobilité, puis coucher 22 h 30.', diff: 'moyen', icon: 'leaf' },
  { day: 10, title: '100 actions business', desc: '100 messages, relances ou actions concrètes pour ton projet dans la journée.', diff: 'difficile', icon: 'bag' },
  { day: 11, title: 'Chambre d’hôtel', desc: 'Range ta chambre comme une chambre d’hôtel : bureau vide, lit fait, sac prêt.', diff: 'moyen', icon: 'bag2' },
  { day: 12, title: 'Journée moine', desc: 'Zéro réseau social de toute la journée. Du réveil au coucher.', diff: 'epique', icon: 'moon' },
  { day: 13, title: 'Chef du dimanche', desc: 'Cuisine le dîner pour toute la famille.', diff: 'moyen', icon: 'bowl' },
  { day: 14, title: 'Merci', desc: 'Envoie un message sincère de remerciement à quelqu’un qui compte.', diff: 'facile', icon: 'sparkle' },
  { day: 15, title: 'Coup d’avance', desc: 'Termine un devoir ou une révision prévue pour après-demain.', diff: 'difficile', icon: 'edit' },
  { day: 16, title: 'Marche silencieuse', desc: '30 minutes de marche sans écouteurs ni téléphone en main.', diff: 'facile', icon: 'leaf' },
  { day: 17, title: 'Nouvelle compétence', desc: 'Regarde un module e-commerce et applique-le tout de suite sur ton projet.', diff: 'moyen', icon: 'bolt' },
  { day: 18, title: 'Couvre-feu numérique', desc: 'Téléphone éteint et hors de ta chambre dès 21 h, jusqu’au matin.', diff: 'difficile', icon: 'belloff' },
  { day: 19, title: 'Plaza Mayor', desc: 'Va au marché de Noël de Plaza Mayor à pied, puis remonte Gran Vía illuminée.', diff: 'moyen', icon: 'star' },
  { day: 20, title: 'Bilan Winter Arc', desc: 'Écris ton bilan : ce qui a marché, ce qui change en janvier, ta fierté du trimestre.', diff: 'epique', icon: 'chart' },
  { day: 21, title: 'Au-dessus de ton niveau', desc: 'Tente une voie d’escalade plus dure que d’habitude, ou une séance à la technique parfaite.', diff: 'difficile', icon: 'mountain' },
  { day: 22, title: 'Petit cadeau', desc: 'Offre ou fabrique un petit cadeau à quelqu’un, sans occasion particulière.', diff: 'moyen', icon: 'gift' },
  { day: 23, title: 'Nuit parfaite', desc: 'Couché à 22 h, téléphone hors de la chambre.', diff: 'moyen', icon: 'bed' },
  { day: 24, title: 'Lettre à toi', desc: 'Écris une lettre à ouvrir le 24 décembre 2027 : qui tu veux être, ce que tu as construit.', diff: 'epique', icon: 'star' },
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
