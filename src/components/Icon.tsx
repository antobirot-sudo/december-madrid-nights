import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';
import { C } from '../theme';

export const P: Record<string, string> = {
  home: 'M4 10.5 12 4l8 6.5V20h-5v-5.5h-6V20H4v-9.5Z',
  dumbbell: 'M3 9.5v5M6 7.5v9M18 7.5v9M21 9.5v5M6 12h12',
  progress: 'M5 20V14M10 20V9M15 20v-7M20 20V5',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5v1.5A3 3 0 0 0 8 10.5M16 6h3v1.5a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4',
  ruler: 'M4 16 16 4l4 4L8 20l-4-4ZM8 12l1.5 1.5M10.5 9.5 12 11M13 7l1.5 1.5',
  scale: 'M4 6h16v14H4zM9 10a3 3 0 0 1 6 0M12 10l1-1.5',
  fork: 'M7 3v7a2 2 0 0 0 4 0V3M9 10v11M16 21V3c-2 1.5-3 4-3 7h3',
  face: 'M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM9.5 11.5h.01M14.5 11.5h.01M9.5 15c1.4 1.2 3.6 1.2 5 0M8 6.5C9 4.5 15 4.5 16 6.5',
  pulse: 'M3 12h4l2-5 4 10 2-5h6',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2.5 1.5M10 2.5h4',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  video: 'M3.5 6.5h12v11h-12zM15.5 10.5l5-3v9l-5-3',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7 7 0 0 1-2 1.2L15 20.3h-3.6l-.3-2a7 7 0 0 1-2-1.2l-1.9.7-1.8-3.1 1.6-1.2a7 7 0 0 1 0-2.3L5.4 10l1.8-3.1 1.9.7a7 7 0 0 1 2-1.2l.3-2h3.6l.3 2a7 7 0 0 1 2 1.2l1.9-.7L21 10l-1.6 1.2a7 7 0 0 1 0 2.3Z',
  share: 'M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v7h14v-7',
  archive: 'M3.5 4.5h17v4h-17zM5 8.5V20h14V8.5M10 12.5h4',
  today: 'M3 18h18M5.5 18a6.5 6.5 0 0 1 13 0M12 4v3M4.9 8.9l2 2M19.1 8.9l-2 2',
  routines: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2M17 3.5l1 2.2 2.3.4-1.7 1.6.4 2.3-2-1.1',
  sport: 'M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11',
  habits: 'M4 6.5h3M4 12h3M4 17.5h3M10 6.5h10M10 12h10M10 17.5h6',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 20.5a2 2 0 0 0 4 0',
  belloff: 'M6 16V11c0-1.2.3-2.3 1-3.2M9.5 5.6A6 6 0 0 1 18 11v4M4.5 18h12M10 20.5a2 2 0 0 0 4 0M4 4l16 16',
  bowl: 'M3.5 11h17a8.5 8.5 0 0 1-17 0ZM8 7.5c0-1.5 1-2 1-3.5M12 7.5c0-1.5 1-2 1-3.5M16 7.5c0-1.5 1-2 1-3.5',
  arrow: 'M4.5 12h15M13.5 6l6 6-6 6',
  trend: 'M4 17l5-5 3.5 3.5L20 8M15 8h5v5',
  drop: 'M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5Z',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15ZM4 20.5A2.5 2.5 0 0 0 6.5 23H20',
  bag: 'M5 8h14l-1 13H6L5 8ZM9 8V6a3 3 0 0 1 6 0v2',
  bag2: 'M4 9h16v11H4zM9 9V5h6v4M4 13h16',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  bolt: 'M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z',
  play: 'M7 4.5v15l12-7.5-12-7.5Z',
  pause: 'M8 5v14M16 5v14',
  edit: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  snooze: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM9.5 10.5h5l-5 5h5M4 4l3 2.5M20 4l-3 2.5',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 1 0 0-.01',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7L19 16Z',
  bed: 'M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 12a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  cart: 'M3 4h2.5l2.2 11h10.6L20.5 7H7M9.5 20a1 1 0 1 0 0-.01M17 20a1 1 0 1 0 0-.01',
  leaf: 'M5 19C5 10 11 5 20 4c0 9-5 15-14 15M5 19l7-7',
  wave: 'M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M14 10l-3-5h-3',
  mountain: 'M2 20 9 7l4 7 2-3 7 9H2Z',
  skip: 'M6 5v14l9-7-9-7ZM18 5v14',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z',
  gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3.5 6.5 7 12 7ZM12 7s1.5-4 4-3.5S17.5 7 12 7Z',
  ornament: 'M12 7a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM10 4h4v3h-4zM12 2v2M6 13.5h12',
};

export type IconName = keyof typeof P | string;

export function Icon({ name, size = 22, color = C.ivory, stroke = 1.6 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  const d = P[name] ?? P.sparkle;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={d} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Dot({ size = 8, color = C.champagne }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={color} />
    </Svg>
  );
}
