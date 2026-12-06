/* Conseils Visage : uniquement ce qui tient la route, adapté à 15 ans. */
export const FACE_TIPS: Record<string, { why: string; tips: string[] }> = {
  'g-hair': {
    why: 'Cheveux bouclés, naturellement plus secs, plus chlore et soleil : les longueurs deviennent poreuses, d’où l’effet « paille ».',
    tips: [
      'Piscine : mouille tes cheveux à l’eau du robinet avant, bonnet si possible, puis rinçage et après-shampoing juste après.',
      'Shampoing doux 2 à 3 fois par semaine, après-shampoing à chaque lavage sur les longueurs.',
      'Crème sans rinçage sur cheveux humides. Sèche avec un t-shirt ou une microfibre, sans frotter.',
      'Pas de sèche-cheveux chaud ni de lisseur. En été, casquette au soleil.',
      'Coupe des pointes toutes les 8 à 10 semaines.',
    ],
  },
  'g-teeth': {
    why: 'Les dents paraissent ternes surtout à cause des taches de surface et de la plaque.',
    tips: [
      'Brossage 2 minutes, matin et soir, dentifrice fluoré. Fil dentaire le soir.',
      'Après un soda, du thé ou du café : rince-toi la bouche à l’eau.',
      'Détartrage et polissage chez le dentiste : c’est le gain le plus rapide sur la blancheur.',
      'Pas de kit au peroxyde avant 18 ans : interdit dans l’UE au-dessus de 0,1 %.',
    ],
  },
  'g-eyes': {
    why: 'Une partie vient de la peau fine sous les yeux (génétique) : on l’atténue, on ne l’efface pas.',
    tips: [
      '8 à 10 h de sommeil, écrans coupés 1 h avant le coucher.',
      'Ne te frotte pas les yeux.',
      'Nez souvent bouché ou allergies : parles-en à un médecin, ça accentue les cernes.',
      'Eau froide sur le visage le matin : effet dégonflant de quelques heures.',
    ],
  },
  'g-neck': {
    why: 'Le cou se renforce comme n’importe quel muscle ; la posture devant les écrans fait le reste.',
    tips: [
      'La routine de 5 minutes ci-dessous, 4 à 5 fois par semaine.',
      'Écran à hauteur des yeux, téléphone levé plutôt que tête baissée.',
      'Progressif et lent. Jamais de douleur.',
    ],
  },
  'g-face': {
    why: 'À ton âge, les joues s’affinent surtout avec la croissance, jusqu’à 20-25 ans. Ce n’est pas un réglage alimentaire.',
    tips: [
      'Sommeil et moins de sodas et plats industriels : moins de visage gonflé le matin.',
      'Ne réduis pas ta nourriture : tu grandis et tu fais beaucoup de sport.',
      'Évite de mâcher du chewing-gum dur pendant des heures : ça élargit la mâchoire plus que ça ne creuse les joues.',
    ],
  },
  'g-line': {
    why: 'À l’adolescence, un léger recul aux tempes est souvent le passage normal vers une ligne de cheveux adulte. Seul un dermatologue peut faire la différence.',
    tips: [
      'Une photo du front chaque mois : cheveux en arrière, même lumière.',
      'Si ça recule nettement en 3 à 6 mois, ou s’il y a de la calvitie dans ta famille : dermatologue.',
      'Aucun traitement anti-chute sans avis médical à ton âge.',
      'Sommeil, repas complets, pas de coiffures qui tirent.',
    ],
  },
};

export const NECK_ROUTINE = [
  { id: 'n1', name: 'Rentrés de menton', dose: '3 × 10, tenir 3 s', cue: 'Debout dos au mur, recule le menton comme pour faire un double menton, nuque longue.' },
  { id: 'n2', name: 'Flexions de cou, allongé sur le dos', dose: '2 × 12', cue: 'Tête dans le vide au bord du lit, ramène le menton vers la poitrine, lentement.' },
  { id: 'n3', name: 'Extensions de cou, à plat ventre', dose: '2 × 12', cue: 'Tête dans le vide, relève le regard vers l’avant sans cambrer.' },
  { id: 'n4', name: 'Posture de langue', dose: '1 min', cue: 'Langue entière collée au palais, lèvres fermées, respiration par le nez.' },
];

const GOAL_LABEL: Record<string, string> = { 'g-hair': 'Cheveux', 'g-teeth': 'Dents', 'g-eyes': 'Cernes', 'g-neck': 'Cou', 'g-face': 'Visage', 'g-line': 'Entrées' };

/** Un conseil différent chaque jour, en tournant sur tous les objectifs. */
export function tipOfDay(d: Date): { goal: string; goalId: string; text: string } {
  const all = Object.entries(FACE_TIPS).flatMap(([id, t]) => t.tips.map((text) => ({ goalId: id, goal: GOAL_LABEL[id] ?? '', text })));
  const start = new Date(d.getFullYear(), 0, 0).getTime();
  const dayOfYear = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start) / 86400000);
  // pas plus d’un conseil du même objectif deux jours de suite : on alterne les objectifs
  const ids = Object.keys(FACE_TIPS);
  const goalId = ids[dayOfYear % ids.length];
  const list = all.filter((x) => x.goalId === goalId);
  return list[Math.floor(dayOfYear / ids.length) % list.length];
}

/* Face Care : 2 gestes fixes (habitudes h-cleanse, h-spf) + 1 recommandation du jour selon le type de peau. */
import type { SkinType } from '../types';

export const SKIN_LABEL: Record<SkinType, string> = { grasse: 'Grasse', mixte: 'Mixte', normale: 'Normale', seche: 'Sèche', sensible: 'Sensible' };

const SKIN_COMMON = [
  'Change ta taie d’oreiller cette semaine : elle garde le sébum et les bactéries de plusieurs nuits.',
  'Ne touche pas tes boutons. Les percer laisse des marques qui durent des mois.',
  'Après le sport, rince ton visage à l’eau tiède dans l’heure, puis hydratant.',
  'Nettoie l’écran de ton téléphone : il touche ta joue plusieurs fois par jour.',
  'Bois un grand verre d’eau maintenant, et un autre à chaque repas.',
  'Couché à l’heure prévue ce soir : c’est le soin anti-cernes le plus efficace.',
  'Passe ta serviette de visage au propre et ne la partage pas.',
];

const SKIN_BY_TYPE: Record<SkinType, string[]> = {
  grasse: [
    'Un hydratant léger « non comédogène » même si ta peau brille : la dessécher la fait briller davantage.',
    'Pas de gommage à grains : 1 fois par semaine maximum, très doucement.',
    'Si la zone T brille en journée, tamponne avec un mouchoir, sans la relaver.',
    'Évite les crèmes riches et les huiles sur le visage.',
    'Si tu as des boutons qui durent, demande conseil à un pharmacien ou un dermatologue.',
  ],
  mixte: [
    'Hydratant léger partout, une couche de plus sur les joues si elles tirent.',
    'Zone T qui brille, joues normales : nettoyant doux, jamais décapant.',
    'Gommage doux 1 fois par semaine, seulement sur la zone T.',
    'Évite l’eau très chaude : elle relance le sébum et assèche les joues.',
    'Applique le SPF aussi sur le nez et le front, les zones les plus exposées.',
  ],
  normale: [
    'Garde ta routine simple : nettoyant doux, hydratant, SPF. La régularité fait tout.',
    'Gommage doux 1 fois par semaine, pas plus.',
    'L’hiver, si ta peau tire, passe à un hydratant un peu plus riche le soir.',
    'Pense au baume pour les lèvres : le froid de Madrid les gerce vite.',
    'Rince bien le nettoyant : les restes irritent.',
  ],
  seche: [
    'Hydratant plus riche le soir, sur peau encore légèrement humide.',
    'Eau tiède, jamais chaude, et une douche courte.',
    'Nettoyant crème ou lait le soir, eau seule le matin si ta peau tire.',
    'Baume pour les lèvres et crème pour les mains avant de sortir dans le froid.',
    'Évite les produits avec alcool ou parfum.',
  ],
  sensible: [
    'Produits sans parfum uniquement, et un seul nouveau produit à la fois.',
    'Teste un nouveau produit 3 jours sur une petite zone avant de l’utiliser partout.',
    'Pas de gommage mécanique : il irrite.',
    'SPF minéral (oxyde de zinc) si les filtres chimiques piquent.',
    'Si des rougeurs durent, demande conseil à un dermatologue.',
  ],
};

export function skinTipOfDay(d: Date, type: SkinType): string {
  const list = [...SKIN_BY_TYPE[type], ...SKIN_COMMON];
  const doy = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000);
  return list[doy % list.length];
}
