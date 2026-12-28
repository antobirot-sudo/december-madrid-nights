import React, { useMemo } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { iconDots, textDots, textWidth } from './dots';

/* Chiffres matriciels pour les zones qui défilent (dessin vectoriel ; les zones fixes passent par le moteur). */
export function DotText({ text, size, color = '#F5F5F7', dot, style }: { text: string; size: number; color?: string; dot?: number; style?: StyleProp<ViewStyle> }) {
  const r = dot ?? Math.max(0.9, size * 0.034), w = textWidth(text) * size + r * 4, h = size * 1.28;
  const d = useMemo(() => { const p = textDots(text); let s = ''; for (let i = 0; i < p.length; i += 3) s += `M${(w / 2 + p[i] * size).toFixed(1)} ${(size * 0.56 + p[i + 1] * size).toFixed(1)}h.01`; return s; }, [text, size, w]);
  return <View style={style} accessible accessibilityLabel={text}><Svg width={w} height={h}><Path d={d} stroke={color} strokeOpacity={0.16} strokeWidth={r * 4.6} strokeLinecap="round" /><Path d={d} stroke={color} strokeWidth={r * 2} strokeLinecap="round" /></Svg></View>;
}
export function DotIcon({ name, size = 24, color = '#fff' }: { name: string; size?: number; color?: string }) {
  const d = iconDots(name); const c: React.ReactNode[] = []; for (let i = 0; i < d.length; i += 2) c.push(<Circle key={i} cx={d[i] * size} cy={d[i + 1] * size} r={size * 0.042} fill={color} />);
  return <Svg width={size} height={size}><G>{c}</G></Svg>;
}
/* Monogramme : le N en points. */
export function Mark({ size = 26, color = '#F5F5F7' }: { size?: number; color?: string }) {
  const P = [[0.06, 0.92], [0.3, 0.08], [0.66, 0.92], [0.92, 0.08]], out: React.ReactNode[] = [];
  for (let s = 0; s < 3; s++) for (let i = s ? 1 : 0; i < 7; i++) { const t = i / 6; out.push(<Circle key={`${s}-${i}`} cx={(P[s][0] + (P[s + 1][0] - P[s][0]) * t) * size * 1.12 + 2} cy={(P[s][1] + (P[s + 1][1] - P[s][1]) * t) * size + 1} r={size * 0.052} fill={color} />); }
  return <Svg width={size * 1.16 + 4} height={size + 3}>{out}</Svg>;
}
