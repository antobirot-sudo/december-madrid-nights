/* Zones du visage et du corps, dans le repère des scènes (x ∈ [-1, 1] = largeur d’écran, y vers le haut). */
export const FACE_ZONES = [
  { id: 'front', label: 'Front', x: 0, y: 0.38 }, { id: 'yeux', label: 'Contour des yeux', x: 0.19, y: 0.07 }, { id: 'nez', label: 'Nez', x: 0, y: -0.05 }, { id: 'joues', label: 'Joues', x: -0.28, y: -0.12 }, { id: 'menton', label: 'Menton', x: 0, y: -0.48 },
] as const;
export const SKIN_FEELS = ['Confortable', 'Sèche', 'Grasse', 'Irritations', 'Rougeurs', 'Boutons', 'Sensible'];
export const ZONE_FEELS = ['Sec', 'Gras', 'Irritation', 'Rougeur', 'Bouton', 'Sensible'];

export interface BodyZone { id: string; label: string; at: [number, number][]; r: number; groups: RegExp }
export const BODY_ZONES: BodyZone[] = [
  { id: 'nuque', label: 'Nuque', at: [[0, 0.57]], r: 10, groups: /nuque|cou$/i },
  { id: 'epaules', label: 'Épaules', at: [[-0.21, 0.45], [0.21, 0.45]], r: 12, groups: /épaule|bras|haut du corps/i },
  { id: 'pecs', label: 'Pectoraux', at: [[-0.08, 0.42], [0.08, 0.42]], r: 13, groups: /pec|haut du corps/i },
  { id: 'dos', label: 'Dos', at: [[0, 0.3]], r: 12, groups: /dos|tirage|haut du corps/i },
  { id: 'bras', label: 'Bras', at: [[-0.24, 0.32], [0.24, 0.32]], r: 10, groups: /biceps|triceps|bras/i },
  { id: 'avantbras', label: 'Avant-bras', at: [[-0.28, 0.09], [0.28, 0.09]], r: 9, groups: /avant-bras/i },
  { id: 'abdos', label: 'Abdominaux', at: [[0, 0.15]], r: 14, groups: /abdo|gainage/i },
  { id: 'hanches', label: 'Hanches et fessiers', at: [[-0.09, -0.02], [0.09, -0.02]], r: 11, groups: /fessier|hanche/i },
  { id: 'cuisses', label: 'Cuisses', at: [[-0.09, -0.19], [0.09, -0.19]], r: 14, groups: /jambe|cuisse|quadri|ischio|explosiv|pliom/i },
  { id: 'genoux', label: 'Genoux', at: [[-0.1, -0.35], [0.1, -0.35]], r: 9, groups: /genou/i },
  { id: 'mollets', label: 'Mollets', at: [[-0.1, -0.48], [0.1, -0.48]], r: 10, groups: /mollet|jambe/i },
  { id: 'chevilles', label: 'Chevilles et pieds', at: [[-0.12, -0.7], [0.12, -0.7]], r: 9, groups: /cheville|pied/i },
];
