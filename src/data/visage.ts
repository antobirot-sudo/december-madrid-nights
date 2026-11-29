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
