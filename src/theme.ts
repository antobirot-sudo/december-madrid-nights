import { Platform } from 'react-native';

/* NIVAL · SIGNAL — noir OLED, lumière en particules, verre liquide.
   La couleur change avec l’onglet : chaque écran fournit sa teinte (voir TONES et useTone). */
export const THEME = 'SIGNAL' as const;
export const IS_DARK = true;

export interface Tone { a: string; b: string; d: string; soft: string; line: string; glow: string; on: string; grad: [string, string, string]; rim: string }
const tone = (a: string, b: string, d: string, rgb: string): Tone => ({ a, b, d, soft: `rgba(${rgb},0.14)`, line: `rgba(${rgb},0.30)`, glow: `rgba(${rgb},0.45)`, on: '#0B0710', grad: [`rgba(${rgb},0.30)`, `rgba(${rgb},0.20)`, `rgba(${rgb},0.52)`], rim: `rgba(${rgb},0.78)` });
export const TONES = {
  home: tone('#F6B3D8', '#D861A2', '#7A2A58', '232,120,180'),
  sport: tone('#B9C4FF', '#899BFF', '#3A48B0', '137,155,255'),
  health: tone('#D9C2FF', '#C9AEFF', '#6348B8', '178,140,250'),
  evo: tone('#FFC6E1', '#E0609F', '#83305E', '236,110,172'),
  echo: tone('#D6CBFF', '#A99BFF', '#5A4BC0', '160,142,255'),
  timer: tone('#DCC0FF', '#B07BF5', '#5E35A8', '176,123,245'),
};
export type ToneName = keyof typeof TONES;

const base = {
  bg: '#000000',
  bgDeep: '#08080C',
  card: 'rgba(150,140,185,0.075)',
  cardStrong: 'rgba(150,140,185,0.11)',
  cardHero: 'rgba(150,140,185,0.13)',
  border: 'rgba(225,215,255,0.13)',
  text: '#F5F5F7',
  text2: '#C4C3CF',
  text3: '#918F9D',
  accent: '#C9AEFF',
  accent2: '#899BFF',
  accentSoft: 'rgba(201,174,255,0.15)',
  onAccent: '#0F0A18',
  fill: 'rgba(214,205,245,0.075)',
  fillStrong: 'rgba(214,205,245,0.15)',
  sep: 'rgba(225,215,255,0.13)',
  track: 'rgba(214,205,245,0.12)',
  ring: ['#EFE6FF', '#8E6BE6'] as [string, string],
  good: '#C6E68B',
  warn: '#F1A2D3',
  bad: '#FF8FAE',
  overlay: 'rgba(0,0,0,0.62)',
  sheet: '#0D0C13',
  tabBar: 'rgba(12,11,18,0.9)',
  orb: 'rgba(30,27,42,0.9)',
  heroText: '#F5F5F7',
};
/* Les anciens noms restent valables pour les écrans conservés. */
export const C = { ...base, night: base.bg, ink: base.onAccent, champagne: base.accent, champagneSoft: base.accentSoft, champagneLine: base.sep, ivory: base.text, ivory70: base.text2, ivory50: base.text3, ivory30: 'rgba(196,195,207,0.55)', ivory12: base.fillStrong, ivory06: base.fill, glass: base.card, glassStrong: base.cardStrong, glassBorder: base.border, separator: base.sep, label2: base.text2, label3: base.text3, amber: base.warn, sage: base.good, rose: base.bad, berry: base.accent, garnet: base.accent, garnetSoft: base.accentSoft };

export const F = { display: 'Figtree_600SemiBold', displayLight: 'Figtree_500Medium', displayItalic: 'Manrope_500Medium', body: 'Manrope_400Regular', medium: 'Manrope_500Medium', semi: 'Manrope_600SemiBold', bold: 'Manrope_700Bold', mono: 'GeistMono_500Medium' };
export const DISPLAY_SCALE = 1;
export const R = { sm: 14, md: 20, lg: 26, xl: 34 };
export const S = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 };
export const shadow = Platform.select({ ios: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }, default: {} });

/* Capsule de navigation */
export const NAV = { h: 66, side: 18, bottom: 10 };
export const TAB_BAR_SPACE = NAV.h + NAV.bottom + 18;

/* Durées et courbes : un seul endroit pour tout le mouvement. */
export const MOTION = { touch: 80, micro: 170, nav: 360, morph: 620, press: { damping: 18, stiffness: 420, mass: 0.5 }, settle: { damping: 17, stiffness: 210, mass: 0.75 } };
