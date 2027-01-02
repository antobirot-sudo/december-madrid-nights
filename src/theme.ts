/* NIVAL · Orbit & Linear. Toutes les valeurs visuelles de l’application sont ici. */
export const C = {
  bg: '#FFFFFF',
  bg2: '#F7FAFE',
  ice: '#EDF5FD',
  mist: '#CBDFF4',
  steel: '#83B2D7',
  second: '#436287',
  blue: '#166ADC',
  deep: '#1162BF',
  night: '#091C33',
  ink: '#061C3A',
  line: '#E3ECF6',
  white: '#FFFFFF',
} as const;

export const F = {
  /** grands chiffres */
  num: 'Manrope_300Light',
  numReg: 'Manrope_400Regular',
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
  contact: '0px 1px 2px rgba(9, 28, 51, 0.05), 0px 10px 28px rgba(17, 98, 191, 0.10)',
  button: '0px 1px 2px rgba(9, 28, 51, 0.18), 0px 10px 22px rgba(9, 28, 51, 0.16)',
  lens: '0px 1px 3px rgba(17, 98, 191, 0.16), inset 0px 1px 1px rgba(255, 255, 255, 0.95), inset 0px -3px 8px rgba(22, 106, 220, 0.10)',
  sheet: '0px -8px 40px rgba(9, 28, 51, 0.12)',
} as const;
