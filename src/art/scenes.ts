/* PAYSAGES. Pour remplacer un fond : déposer le fichier dans assets/scenes, puis ajuster `line` si la ligne de crête n’est pas à la même hauteur.
   Rien d’autre ne dépend de l’image. */
import type { DataSourceParam } from '@shopify/react-native-skia';

export interface Scene {
  src: DataSourceParam;
  /** hauteur de la ligne principale (crêtes, rive) dans l’image, de 0 à 1 : c’est elle que chaque écran place où il veut */
  line: number;
  /** éclaircit le ciel et les ombres quand la photo est trop dense pour du texte, de 0 à 1 */
  haze?: number;
  zoom?: number;
  /** sommet principal, pour la lumière et le drapeau des records */
  peak?: [number, number];
}
export const SCENES = {
  home: { src: require('../../assets/scenes/home.jpg'), line: 0.43 },
  journal: { src: require('../../assets/scenes/journal.jpg'), line: 0.43 },
  day: { src: require('../../assets/scenes/day.jpg'), line: 0.42 },
  recap: { src: require('../../assets/scenes/recap.jpg'), line: 0.44 },
  summit: { src: require('../../assets/scenes/summit.jpg'), line: 0.45, peak: [0.580, 0.3815] },
  lake: { src: require('../../assets/scenes/lake.jpg'), line: 0.45 },
  sky: { src: require('../../assets/scenes/sky.jpg'), line: 0.55 },
  welcome: { src: require('../../assets/scenes/welcome.jpg'), line: 0.42 },
  dawn: { src: require('../../assets/scenes/dawn.jpg'), line: 0.44 },
  face: { src: require('../../assets/scenes/face.jpg'), line: 0.45 },
  water: { src: require('../../assets/scenes/water.jpg'), line: 0.45 },
  mist: { src: require('../../assets/scenes/mist.jpg'), line: 0.45 },
} satisfies Record<string, Scene>;
export type SceneKey = keyof typeof SCENES;
/** Cycliste détouré, pour l’écran de bienvenue. */
export const CYCLIST: DataSourceParam = require('../../assets/scenes/cyclist.png');
/** Toutes les photos font 941 × 1672. Renvoie le sommet des records en coordonnées d’écran. */
export const PEAK = (width: number, lineY: number) => { const k = (width / 941) * 1.05, p = SCENES.summit.peak; return { x: width / 2 + (p[0] - 0.5) * 941 * k, y: lineY + (p[1] - SCENES.summit.line) * 1672 * k }; };
