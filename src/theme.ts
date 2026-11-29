import { Platform } from 'react-native';

/** Madrid Nights — palette : bleu nuit, noir fumé, champagne, ivoire, ambre. */
export const C = {
  night: '#060913',
  navy: '#0B1530',
  navy2: '#13244A',
  ink: '#0A0E1C',
  champagne: '#D2BC90',
  champagneSoft: 'rgba(210,188,144,0.18)',
  champagneLine: 'rgba(210,188,144,0.35)',
  ivory: '#F4EEE1',
  ivory70: 'rgba(244,238,225,0.72)',
  ivory50: 'rgba(244,238,225,0.52)',
  ivory30: 'rgba(244,238,225,0.30)',
  ivory12: 'rgba(244,238,225,0.12)',
  ivory06: 'rgba(244,238,225,0.06)',
  amber: '#E59A55',
  amberSoft: 'rgba(229,154,85,0.18)',
  glass: 'rgba(9,13,28,0.58)',
  glassStrong: 'rgba(7,10,22,0.78)',
  glassBorder: 'rgba(244,238,225,0.10)',
  sage: '#9DB8A0',
  rose: '#D99A8E',
  // Noël de nuit : bordeaux et rouge des guirlandes
  garnet: '#8E2433',
  garnetDeep: '#4A1220',
  garnetSoft: 'rgba(196,58,72,0.20)',
  berry: '#D9545F',
};

export const F = {
  display: 'CormorantGaramond_600SemiBold',
  displayItalic: 'CormorantGaramond_500Medium_Italic',
  displayLight: 'CormorantGaramond_400Regular',
  body: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semi: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
};

export const R = { sm: 16, md: 22, lg: 30, xl: 38 };
export const S = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 };

export const shadow = Platform.select({
  ios: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
  android: { elevation: 0 },
  default: {},
});

export const TAB_BAR_SPACE = 104;
