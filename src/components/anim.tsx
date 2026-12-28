import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Pressable, PressableProps, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { LinearGradient as LG } from 'expo-linear-gradient';
import { C, F } from '../theme';
import { useTone } from '../signal/tone';
import { Icon } from './Icon';

const SPRING = { damping: 18, stiffness: 260, mass: 0.6, useNativeDriver: true } as const;

/* Bouton avec ressort : s’enfonce doucement et rebondit au relâchement. */
export function Press({ children, style, scaleTo = 0.96, onPress, onLongPress, disabled, hitSlop, accessibilityLabel, selected }: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  hitSlop?: PressableProps['hitSlop'];
  accessibilityLabel?: string;
  selected?: boolean;
}) {
  const s = useRef(new Animated.Value(1)).current;
  // Les propriétés de placement vont au conteneur pressable, sinon flex:1 ne s'applique pas.
  const flat = (StyleSheet.flatten(style) || {}) as ViewStyle;
  const outer: ViewStyle = {};
  const inner: ViewStyle = { ...flat };
  for (const k of ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'left', 'right', 'bottom'] as const) {
    if (flat[k] !== undefined) { (outer as any)[k] = flat[k]; delete (inner as any)[k]; }
  }
  if (outer.flex !== undefined || outer.width !== undefined || outer.alignSelf === 'stretch') (inner as any).flexGrow = 1;
  return (
    <Pressable
      style={outer}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPressIn={() => Animated.spring(s, { ...SPRING, toValue: scaleTo }).start()}
      onPressOut={() => Animated.spring(s, { ...SPRING, toValue: 1 }).start()}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
    >
      <Animated.View style={[inner, { transform: [{ scale: s }] }]}>{children}<Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: (inner.borderRadius as number) ?? 26, backgroundColor: '#fff', opacity: s.interpolate({ inputRange: [scaleTo, 1], outputRange: [0.07, 0], extrapolate: 'clamp' }) }]} /></Animated.View>
    </Pressable>
  );
}

const ACircle = Animated.createAnimatedComponent(Circle);
/* piste teintée, comme les anneaux d’Apple Forme */
const TRACK = { gold: C.track, garnet: C.track, amber: C.track, sage: C.track };

/* Anneau de progression animé, avec dégradé doré (ou bordeaux). */
export function AnimRing({ ratio, size = 64, stroke = 6, tone = 'gold', children, delay = 0 }: { ratio: number; size?: number; stroke?: number; tone?: 'gold' | 'garnet' | 'amber' | 'sage'; children?: React.ReactNode; delay?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: Math.max(0, Math.min(1, ratio)), duration: 900, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [ratio, a, delay]);
  const grad = { gold: C.ring, garnet: C.ring, amber: C.ring, sage: C.ring }[tone];
  const id = `rg-${tone}`;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={grad[0]} />
            <Stop offset="1" stopColor={grad[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={TRACK[tone]} strokeWidth={stroke} fill="none" />
        <ACircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={a.interpolate({ inputRange: [0, 1], outputRange: [c, 0] })}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children}
    </View>
  );
}

/* Bulle à cocher : se remplit et rebondit. */
export function CheckBubble({ on, icon, size = 44, onPress, tone = 'gold' }: { on: boolean; icon: string; size?: number; onPress: () => void; tone?: 'gold' | 'garnet' }) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, damping: 14, stiffness: 180, useNativeDriver: true }).start();
    if (!first.current && on) {
      pop.setValue(0.8);
      Animated.spring(pop, { toValue: 1, damping: 7, stiffness: 260, useNativeDriver: true }).start();
    }
    first.current = false;
  }, [on, v, pop]);
  const fill = tone === 'gold' ? C.champagne : C.berry;
  return (
    <Press onPress={onPress} scaleTo={0.88}>
      <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.fill, borderWidth: 0, borderColor: fill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: [{ scale: pop }] }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: fill, borderRadius: size / 2, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }]} />
        {on ? <Icon name="check" size={size * 0.4} color={C.ink} stroke={2.4} /> : <Icon name={icon} size={size * 0.4} color={tone === 'gold' ? C.champagne : C.berry} />}
      </Animated.View>
    </Press>
  );
}

/* Sélecteur segmenté : une pastille glisse sous l’option choisie. */
export function GlideSegmented<K extends string>({ value, options, onChange }: { value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  const t = useTone();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useRef(new Animated.Value(idx)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: idx, damping: 18, stiffness: 200, mass: 0.8, useNativeDriver: true }).start();
  }, [idx, x]);
  const seg = w ? (w - 6) / options.length : 0;
  return (
    <View style={styles.seg} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {seg > 0 && <Animated.View style={[styles.pill, { width: seg, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, seg] }) }] }, { borderColor: t.rim }]}><LG colors={t.grad} style={StyleSheet.absoluteFill} /></Animated.View>}
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} accessibilityRole="button" accessibilityLabel={o.label} accessibilityState={{ selected: on }} onPress={() => onChange(o.key)} style={styles.item}>
            <Text style={{ fontFamily: on ? F.semi : F.medium, fontSize: 14, color: on ? C.text : C.text2, letterSpacing: -0.15 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* Apparition en ressort (opacité + glissement). */
export function Rise({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => Animated.spring(a, { toValue: 1, damping: 18, stiffness: 140, mass: 0.9, useNativeDriver: true }).start(), delay);
    return () => clearTimeout(t);
  }, [a, delay]);
  return <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }] }]}>{children}</Animated.View>;
}

/* Halo qui respire (pour le défi du jour). */
export function Pulse({ size, color = C.berry }: { size: number; color?: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(a, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [a]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color, opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }}
    />
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: C.fill, borderRadius: 999, padding: 3 },
  pill: { position: 'absolute', left: 3, top: 3, bottom: 3, borderRadius: 999, borderWidth: 1, overflow: 'hidden', backgroundColor: 'rgba(12,9,16,0.6)' },
  item: { flex: 1, paddingVertical: 8, alignItems: 'center' },
});

/* Anneaux concentriques façon Apple Forme. */
export function ActivityRings({ rings, size = 132, stroke = 13, gap = 3 }: { rings: { ratio: number; tone: 'gold' | 'garnet' | 'amber' | 'sage' }[]; size?: number; stroke?: number; gap?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {rings.map((r, i) => {
        const s = size - i * 2 * (stroke + gap);
        return (
          <View key={i} style={{ position: 'absolute' }}>
            <AnimRing ratio={r.ratio} size={s} stroke={stroke} tone={r.tone} delay={i * 140} />
          </View>
        );
      })}
    </View>
  );
}
