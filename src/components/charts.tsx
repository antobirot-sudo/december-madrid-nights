import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Line } from 'react-native-svg';
import { C, F } from '../theme';

/* Courbe lissée (Catmull-Rom → Bézier) : des lignes arrondies, jamais d’angles. */
function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    d += ` C${p1.x + (p2.x - p0.x) * t} ${p1.y + (p2.y - p0.y) * t} ${p2.x - (p3.x - p1.x) * t} ${p2.y - (p3.y - p1.y) * t} ${p2.x} ${p2.y}`;
  }
  return d;
}

export function LineChart({ values, labels, height = 170, min = 40, max = 100, target }: { values: (number | null)[]; labels?: string[]; height?: number; min?: number; max?: number; target?: number }) {
  const [w, setW] = useState(0);
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    reveal.setValue(0);
    Animated.timing(reveal, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [values.length, reveal]);
  const padX = 8;
  const pts = values
    .map((v, i) => (v === null ? null : { x: padX + (i * (w - padX * 2)) / Math.max(1, values.length - 1), y: 10 + (1 - (v - min) / (max - min)) * (height - 30) }))
    .filter(Boolean) as { x: number; y: number }[];
  const line = smoothPath(pts);
  const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x} ${height - 20} L${pts[0].x} ${height - 20} Z` : '';
  const last = pts[pts.length - 1];
  const ty = target !== undefined ? 10 + (1 - (target - min) / (max - min)) * (height - 30) : null;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {w > 0 && (
        <>
          <Animated.View style={{ opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.accent2} stopOpacity="0.32" />
                <Stop offset="1" stopColor={C.accent2} stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id="stroke" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={C.accent2} />
                <Stop offset="1" stopColor={C.accent} />
              </LinearGradient>
            </Defs>
            {ty !== null && <Line x1={0} x2={w} y1={ty} y2={ty} stroke={C.ivory30} strokeDasharray="3 6" strokeLinecap="round" />}
            {area ? <Path d={area} fill="url(#area)" /> : null}
            {line ? <Path d={line} stroke="url(#stroke)" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
            {pts.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 5 : 2.6} fill={i === pts.length - 1 ? C.accent : C.cardStrong} stroke={C.accent} strokeWidth={i === pts.length - 1 ? 0 : 1.6} />)}
          </Svg>
          </Animated.View>
          {labels && (
            <View style={styles.labels}>
              {labels.map((l, i) => (
                <Text key={i} style={styles.label}>{l}</Text>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

/* Barres arrondies verticales animées */
export function Bars({ values, labels, max, highlight, height = 120, tone = C.champagne }: { values: number[]; labels: string[]; max: number; highlight?: number; height?: number; tone?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: height + 24 }}>
      {values.map((v, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center' }}>
          <Bar h={v > 0 ? Math.max(6, (v / max) * height) : 2} w={values.length > 20 ? 5 : values.length > 10 ? 9 : 14} color={v > 0 ? (i === highlight ? C.accent : tone) : C.track} delay={i * (values.length > 20 ? 15 : 50)} />
          <Text style={[styles.label, { marginTop: 6, color: i === highlight ? C.text : C.text3, width: 34, textAlign: 'center' }]}>{labels[i]}</Text>
        </View>
      ))}
    </View>
  );
}

function Bar({ h, w = 14, color, delay }: { h: number; w?: number; color: string; delay: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, delay, damping: 14, stiffness: 120, useNativeDriver: false }).start();
  }, [a, delay, h]);
  return <Animated.View style={{ width: w, borderRadius: w / 2, backgroundColor: color, height: a.interpolate({ inputRange: [0, 1], outputRange: [4, h] }) }} />;
}

/* Barre horizontale arrondie */
export function HBar({ label, value, max, display, color = C.champagne }: { label: string; value: number; max: number; display: string; color?: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: Math.min(1, value / Math.max(1, max)), duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [a, value, max]);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.ivory }}>{label}</Text>
        <Text style={{ fontFamily: F.semi, fontSize: 13, color }}>{display}</Text>
      </View>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: C.ivory06, overflow: 'hidden' }}>
        <Animated.View style={{ height: 10, borderRadius: 5, backgroundColor: color, width: a.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  labels: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  label: { fontFamily: F.semi, fontSize: 10, color: C.ivory50 },
});
