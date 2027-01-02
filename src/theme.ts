/* NIVAL · Alpes. Toutes les valeurs visuelles de l’application sont ici.
   Deux atmosphères : GLACIER (accueil, sport, records, évolution) et AUBE (santé, sommeil, eau, visage). */
import { createContext, useContext } from 'react';

export const C = {
  bg: '#F8FBFE',
  bg2: '#F2F7FC',
  ice: '#EDF5FC',
  mist: '#D4E8FA',
  steel: '#9DCBF3',
  alpine: '#70A8DF',
  second: '#4E5B69',
  blue: '#3A76AE',
  deep: '#315F89',
  night: '#0D0F12',
  ink: '#17191D',
  line: 'rgba(49, 95, 137, 0.13)',
  white: '#FFFFFF',
} as const;

export interface Tone { key: 'glacier' | 'aube'; bg: string; soft: string; mist: string; steel: string; accent: string; deep: string; line: string; second: string }
export const GLACIER: Tone = { key: 'glacier', bg: C.bg, soft: 'rgba(226, 238, 249, 0.62)', mist: C.mist, steel: C.steel, accent: C.blue, deep: C.deep, line: C.line, second: C.second };
export const AUBE: Tone = { key: 'aube', bg: '#FFF9F5', soft: 'rgba(228, 231, 248, 0.58)', mist: '#DCE6FA', steel: '#AFC1ED', accent: '#5F74BE', deep: '#46589B', line: 'rgba(95, 116, 190, 0.17)', second: '#4E5269' };
export const ToneContext = createContext<Tone>(GLACIER);
export const useTone = () => useContext(ToneContext);

export const F = {
  /** grands chiffres */
  num: 'Inter_300Light',
  numReg: 'Inter_400Regular',
  title: 'Inter_600SemiBold',
  medium: 'Inter_500Medium',
  text: 'Inter_400Regular',
} as const;

/** Grille de 4. */
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, edge: 22 } as const;
export const R = { sm: 12, md: 18, lg: 26, pill: 999 } as const;
export const SIZE = { button: 58, touch: 48, nav: 72 } as const;

/** Ombres légères et diffuses (boxShadow natif). */
export const SHADOW = {
  contact: '0px 1px 2px rgba(23, 42, 64, 0.06), 0px 12px 30px rgba(49, 95, 137, 0.14)',
  button: '0px 1px 2px rgba(13, 15, 18, 0.20), 0px 12px 26px rgba(13, 15, 18, 0.20)',
  glass: '0px 1px 2px rgba(23, 42, 64, 0.06), 0px 8px 22px rgba(49, 95, 137, 0.12), inset 0px 1px 1px rgba(255, 255, 255, 0.95), inset 0px -6px 14px rgba(255, 255, 255, 0.30)',
  lens: '0px 2px 6px rgba(23, 42, 64, 0.12), inset 0px 1px 1px rgba(255, 255, 255, 1), inset 0px -4px 9px rgba(112, 168, 223, 0.18)',
  sheet: '0px -8px 40px rgba(23, 42, 64, 0.14)',
} as const;
/** Fond des surfaces en verre posées sur un paysage. */
export const GLASS = { fill: 'rgba(255, 255, 255, 0.52)', rim: 'rgba(255, 255, 255, 0.85)', strong: 'rgba(255, 255, 255, 0.74)' } as const;
