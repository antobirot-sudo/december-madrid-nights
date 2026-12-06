/* « Comment faire » : pour chaque habitude, pourquoi, les gestes, et quand la cocher. */
export interface Guide {
  why: string;
  how: string[];
  done: string;
}

export const HABIT_GUIDE: Record<string, Guide> = {
  'h-air': {
    why: 'La lumière du matin règle ton horloge interne : tu te réveilles plus vite et tu t’endors plus facilement le soir.',
    how: [
      'Dans les 30 minutes après le réveil, sors ou ouvre grand la fenêtre.',
      '5 à 10 minutes dehors, sans lunettes de soleil (15 à 20 minutes si le ciel est couvert).',
      'Le trajet à pied vers le lycée compte.',
    ],
    done: 'Au moins 5 minutes de lumière du jour avant 10 h.',
  },
  'h-water': {
    why: 'Même une petite déshydratation fait baisser la concentration et l’énergie à l’entraînement.',
    how: [
      'Un grand verre d’eau dès le réveil.',
      'Une gourde dans le sac, remplie à midi.',
      'Un verre à chaque repas et pendant chaque séance.',
    ],
    done: 'Gourde vidée au moins une fois et un verre à chaque repas.',
  },
  'h-eat': {
    why: 'À ton âge et avec ton volume de sport, manger assez est la base de l’énergie, de la croissance et des progrès.',
    how: [
      'Trois repas et un goûter, même un petit-déjeuner rapide.',
      'Une source de protéines à chaque repas : œufs, yaourt, viande, poisson, légumineuses.',
      'Un goûter dans l’heure qui suit une séance.',
      'Ne saute jamais le déjeuner un jour d’entraînement.',
    ],
    done: 'Aucun repas sauté aujourd’hui.',
  },
  'h-train': {
    why: 'Le programme progresse seulement si tu le suis, et la récupération en fait partie.',
    how: [
      'Ouvre l’onglet Sport et lance la séance du jour.',
      '5 minutes d’échauffement avant chaque séance.',
      'Mercredi ou après une nuit courte : le repos compte comme réussi.',
      'Arrête l’exercice en cas de douleur vive.',
    ],
    done: 'Séance faite, ou repos prévu respecté.',
  },
  'h-sleep': {
    why: 'Le sommeil sert à récupérer du sport, à apprendre, et il compte beaucoup pour la peau et les cernes.',
    how: [
      'Note ta nuit chaque matin : l’appli coche cette habitude toute seule si tu as atteint ton objectif.',
      'Garde la même heure de réveil, même le week-end (une heure d’écart au plus).',
      'Chambre fraîche et sombre, téléphone hors du lit.',
    ],
    done: 'Durée de nuit au moins égale à ton objectif (réglable dans Profil).',
  },
  'h-noscroll': {
    why: 'Le scroll prend du temps sans rien rendre et casse ta concentration pour le reste de la journée.',
    how: [
      'Téléphone dans une autre pièce pendant les devoirs et le travail.',
      'Samsung : Paramètres › Bien-être numérique › Minuteurs d’application, 15 min par réseau social.',
      'Ouvre une appli seulement avec une raison précise, puis ferme-la.',
    ],
    done: 'Aucune session de scroll sans but aujourd’hui.',
  },
  'h-read': {
    why: 'Lire le soir remplace l’écran avant de dormir et nourrit ton vocabulaire et tes idées.',
    how: [
      'Pose le livre sur ton oreiller le matin pour le retrouver le soir.',
      'Lis au lit, lumière douce, téléphone hors de portée.',
      '10 pages, environ 15 minutes.',
    ],
    done: '10 pages lues.',
  },
  'h-cleanse': {
    why: 'Enlever le sébum, la sueur et la pollution du jour évite que les pores se bouchent.',
    how: [
      'Eau tiède, jamais chaude.',
      'Un nettoyant doux (gel ou crème « non comédogène »), 30 secondes en massant.',
      'Rince bien, sèche en tapotant avec une serviette propre.',
      'Le matin, de l’eau seule suffit si ta peau est sèche.',
    ],
    done: 'Visage nettoyé le matin et le soir.',
  },
  'h-spf': {
    why: 'L’hydratant protège la barrière de la peau, le SPF évite les taches et les marques de boutons qui foncent, même en hiver.',
    how: [
      'Après le nettoyage du matin : une noisette d’hydratant.',
      'Puis le SPF 30 (ou un hydratant avec SPF 30) sur tout le visage, le cou et les oreilles.',
      'Les jours de sport dehors, remets-en à midi.',
    ],
    done: 'Hydratant et SPF mis avant de sortir.',
  },
  'h-teeth': {
    why: 'Un brossage complet enlève la plaque et les taches du jour : c’est la base de dents plus blanches.',
    how: [
      'Brosse souple, dentifrice fluoré, brosse inclinée à 45° vers la gencive.',
      'Petits cercles, 2 minutes chrono, matin et soir.',
      'Le soir : fil dentaire entre chaque dent avant le brossage.',
      'Recrache sans rincer à l’eau pour garder le fluor.',
      'Après un soda, du thé ou du chocolat chaud, rince-toi la bouche à l’eau.',
      'Blanchiment : en Europe, les produits au peroxyde sont réservés au dentiste et interdits avant 18 ans. Parles-en à ton dentiste.',
    ],
    done: '2 brossages de 2 minutes, plus le fil le soir.',
  },
  'h-hair': {
    why: 'Des cheveux qui paraissent « brûlés » sont des cheveux secs : il faut réduire la chaleur et les frottements, et les nourrir.',
    how: [
      'Shampoing 2 à 3 fois par semaine, pas tous les jours.',
      'Après-shampoing sur les longueurs à chaque lavage, laisse poser 2 à 3 minutes.',
      'Sèche en tapotant avec une serviette ou un t-shirt, sans frotter.',
      'Pas de sèche-cheveux chaud : air froid ou séchage à l’air.',
      'Un peu de crème sans rinçage sur les pointes.',
      'Coupe les pointes toutes les 8 à 10 semaines.',
    ],
    done: 'Aucune chaleur aujourd’hui, et le soin fait si c’était un jour de lavage.',
  },
  'h-neck': {
    why: 'Des muscles du cou plus forts et une bonne posture redressent la silhouette et dégagent la ligne de la mâchoire.',
    how: [
      'Ouvre l’onglet Habitudes › Visage › Routine cou : 4 exercices, 5 minutes.',
      'Dans la journée, écran à hauteur des yeux et menton légèrement rentré.',
      'Fais-la lentement, sans jamais forcer en cas de douleur.',
    ],
    done: 'Les 4 exercices de la routine faits.',
  },
  'h-walk': {
    why: 'Une courte marche après un repas aide la digestion et évite le coup de fatigue.',
    how: [
      'Après le dîner ou le déjeuner, 10 minutes autour du pâté de maisons.',
      'Le retour à pied du lycée compte s’il suit le repas.',
    ],
    done: '10 minutes de marche dans l’heure qui suit un repas.',
  },
  'h-screens': {
    why: 'La lumière et les contenus des écrans retardent l’endormissement : c’est l’une des causes les plus fréquentes des cernes.',
    how: [
      'Une heure avant ton coucher, mets le téléphone en charge hors de ta chambre.',
      'Utilise un vrai réveil, ou pose le téléphone à l’autre bout de la pièce.',
      'Remplace l’écran par la douche, la lecture et la préparation du sac.',
    ],
    done: 'Aucun écran pendant l’heure avant ton coucher.',
  },
  'h-homework': {
    why: 'Commencer tôt évite que les devoirs mordent sur le sport et sur le sommeil.',
    how: [
      'Commence dans les 30 minutes après ton retour.',
      'Blocs de 25 minutes et 5 minutes de pause, téléphone dans une autre pièce.',
      'Le devoir le plus difficile en premier.',
    ],
    done: 'Tout le travail prévu pour demain est fait.',
  },
  'h-business': {
    why: 'Un petit pas concret chaque jour fait plus avancer qu’une grosse session de temps en temps.',
    how: [
      'La veille, écris la seule tâche business du lendemain.',
      'Un bloc de 45 minutes, sans réseaux sociaux.',
      'Note en une ligne ce que tu as fait.',
    ],
    done: 'La tâche du jour est terminée.',
  },
  'h-stop': {
    why: 'Un arrêt net protège ton heure de coucher, et donc ta journée de demain.',
    how: [
      'À l’heure prévue, écris la prochaine tâche sur un papier.',
      'Ferme l’ordinateur et range le bureau.',
    ],
    done: 'Travail arrêté à l’heure prévue.',
  },
};

/* Conseils par type d’étape de la journée. */
export const KIND_GUIDE: Partial<Record<string, string[]>> = {
  wake: ['Lève-toi dès la première sonnerie, sans répéter l’alarme.', 'Ouvre les rideaux et bois un verre d’eau.', 'Pas de téléphone pendant 10 minutes.'],
  water: ['Un grand verre d’eau, tout de suite.'],
  warmup: ['5 minutes : rotations des articulations, montées de genoux, pompes légères.'],
  sport: ['Lance la séance depuis l’onglet Sport : séries, repos et minuterie sont prêts.', 'Garde la technique propre plutôt que la charge.'],
  care: ['Dents 2 minutes, eau fraîche sur le visage, soin des cheveux sans chaleur.'],
  meal: ['Assieds-toi, mange sans écran, avec une source de protéines.'],
  work: ['Téléphone dans une autre pièce, blocs de 25 minutes.'],
  prep: ['Sac prêt, vêtements posés, premier devoir de demain noté.'],
  winddown: ['Écrans coupés, lumière douce, lecture ou douche tiède.'],
  sleep: ['Chambre fraîche et sombre, téléphone hors de la chambre.', 'Si tu ne dors pas au bout de 20 minutes, lis un peu à la lumière douce.'],
};
