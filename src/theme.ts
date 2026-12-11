import { Platform } from 'react-native';

/* NIVAL — deux directions artistiques qui alternent chaque jour.
   A : sable, neige chaude, brun cuivré, titres serif (version « Kaizen »).
   B : bleu nuit, gris acier, glacier, verre dépoli (version « SKAINE »).
   Le thème est fixé au lancement : il ne change jamais en cours de journée. */

export type ThemeId = 'A' | 'B';

function dayIndex(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

function pickTheme(): ThemeId {
  // aperçu web : ?theme=A ou ?theme=B
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search).get('theme');
    if (q === 'A' || q === 'B') return q;
  }
  return dayIndex() % 2 === 0 ? 'A' : 'B';
}

export const THEME: ThemeId = pickTheme();
export const IS_DARK = THEME === 'B';
export const DAY_INDEX = dayIndex();

const A = {
  bg: '#F2ECE4',
  bgDeep: '#E9E0D5',
  card: 'rgba(255,253,250,0.88)',
  cardStrong: '#FFFDFA',
  cardHero: 'rgba(122,90,67,0.92)',
  border: 'rgba(110,80,55,0.10)',
  text: '#2A1F17',
  text2: 'rgba(42,31,23,0.62)',
  text3: 'rgba(42,31,23,0.36)',
  accent: '#7B5A43',
  accent2: '#A98467',
  accentSoft: 'rgba(123,90,67,0.12)',
  onAccent: '#FBF7F2',
  fill: 'rgba(110,80,55,0.075)',
  fillStrong: 'rgba(110,80,55,0.14)',
  sep: 'rgba(110,80,55,0.12)',
  track: 'rgba(123,90,67,0.13)',
  ring: ['#D9BFA6', '#7B5A43'] as [string, string],
  good: '#6E8C60',
  warn: '#B9803F',
  bad: '#B0564A',
  overlay: 'rgba(42,31,23,0.35)',
  sheet: '#FAF6F0',
  tabBar: 'rgba(250,246,240,0.96)',
  heroText: '#2A1F17',
};

const B = {
  bg: '#0E1721',
  bgDeep: '#0A1119',
  card: Platform.OS === 'android' ? 'rgba(46,62,82,0.62)' : 'rgba(46,62,82,0.46)',
  cardStrong: 'rgba(38,52,70,0.92)',
  cardHero: 'rgba(58,78,102,0.7)',
  border: 'rgba(215,232,250,0.13)',
  text: '#EEF3F8',
  text2: 'rgba(226,236,246,0.68)',
  text3: 'rgba(226,236,246,0.38)',
  accent: '#BDD2E6',
  accent2: '#8FB0CF',
  accentSoft: 'rgba(189,210,230,0.16)',
  onAccent: '#132030',
  fill: 'rgba(200,220,240,0.09)',
  fillStrong: 'rgba(200,220,240,0.17)',
  sep: 'rgba(200,220,240,0.12)',
  track: 'rgba(189,210,230,0.15)',
  ring: ['#F4F8FC', '#8FB0CF'] as [string, string],
  good: '#93C6A4',
  warn: '#E4B878',
  bad: '#E3918A',
  overlay: 'rgba(4,8,14,0.55)',
  sheet: '#16212D',
  tabBar: Platform.OS === 'android' ? 'rgba(22,33,45,0.97)' : 'rgba(22,33,45,0.78)',
  heroText: '#F4F8FC',
};

const P = THEME === 'A' ? A : B;

/* Les anciens noms restent valables (anneaux, graphiques, calendrier). */
export const C = {
  ...P,
  night: P.bg,
  ink: P.onAccent,
  champagne: P.accent,
  champagneSoft: P.accentSoft,
  champagneLine: P.sep,
  ivory: P.text,
  ivory70: P.text2,
  ivory50: P.text2,
  ivory30: P.text3,
  ivory12: P.fillStrong,
  ivory06: P.fill,
  glass: P.card,
  glassStrong: P.cardStrong,
  glassBorder: P.border,
  separator: P.sep,
  label2: P.text2,
  label3: P.text3,
  amber: P.warn,
  sage: P.good,
  rose: P.bad,
  berry: P.accent,
  garnet: P.accent,
  garnetSoft: P.accentSoft,
};

export const F = {
  display: THEME === 'A' ? 'CormorantGaramond_600SemiBold' : 'Inter_500Medium',
  displayLight: THEME === 'A' ? 'CormorantGaramond_400Regular' : 'Inter_400Regular',
  displayItalic: THEME === 'A' ? 'CormorantGaramond_500Medium_Italic' : 'Inter_400Regular',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

/* Taille des titres : le serif de A est plus petit à l’œil, on le grossit. */
export const DISPLAY_SCALE = THEME === 'A' ? 1.16 : 1;

export const R = { sm: 14, md: 20, lg: 24, xl: 32 };
export const S = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 };

export const shadow = Platform.select({
  ios: { shadowColor: THEME === 'A' ? '#6E5038' : '#000', shadowOpacity: THEME === 'A' ? 0.12 : 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  android: { elevation: 0 },
  default: {},
});

export const TAB_BAR_SPACE = 100;

/* Photographies de montagne du jour (3 par direction artistique). */
const PHOTOS_A = [require('../assets/nival/a1.jpg'), require('../assets/nival/a2.jpg'), require('../assets/nival/a3.jpg')];
const PHOTOS_B = [require('../assets/nival/b1.jpg'), require('../assets/nival/b2.jpg'), require('../assets/nival/b3.jpg')];
const BLUR_A = [require('../assets/nival/a1_blur.jpg'), require('../assets/nival/a2_blur.jpg'), require('../assets/nival/a3_blur.jpg')];
const BLUR_B = [require('../assets/nival/b1_blur.jpg'), require('../assets/nival/b2_blur.jpg'), require('../assets/nival/b3_blur.jpg')];

/** Photo n° k du jour (k décale pour varier d’un onglet à l’autre). */
export function photo(k = 0) {
  const i = (DAY_INDEX + k) % 3;
  return { sharp: (THEME === 'A' ? PHOTOS_A : PHOTOS_B)[i], blur: (THEME === 'A' ? BLUR_A : BLUR_B)[i] };
}
