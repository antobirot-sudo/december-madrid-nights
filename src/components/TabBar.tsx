import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { C, F, IS_DARK } from '../theme';
import { Icon } from './Icon';
import { tap } from './ui';

const META: Record<string, { icon: string; label: string }> = {
  Home: { icon: 'home', label: 'Home' },
  Sport: { icon: 'dumbbell', label: 'Sport' },
  Progress: { icon: 'progress', label: 'Progress' },
  Health: { icon: 'heart', label: 'Health' },
  Advent: { icon: 'gift', label: 'Advent' },
};

const D = 54; // diamètre des boutons
const LIFT = 9; // élévation du bouton actif
const GLOW = 92;

const SPRING = { damping: 13, stiffness: 190, mass: 0.7 } as const;

/* Un bouton circulaire : verre translucide, reflet, profondeur ; l’actif s’élève et s’illumine. */
function Orb({ icon, label, on, onPress }: { icon: string; label: string; on: boolean; onPress: () => void }) {
  const act = useRef(new Animated.Value(on ? 1 : 0)).current; // 0 → 1 : bouton actif
  const press = useRef(new Animated.Value(0)).current; // 0 → 1 : doigt posé
  useEffect(() => {
    Animated.spring(act, { toValue: on ? 1 : 0, ...SPRING, useNativeDriver: true }).start();
  }, [on, act]);
  const down = () => Animated.spring(press, { toValue: 1, damping: 14, stiffness: 320, mass: 0.5, useNativeDriver: true }).start();
  const up = () => Animated.spring(press, { toValue: 0, damping: 9, stiffness: 240, mass: 0.6, useNativeDriver: true }).start();
  const lift = Animated.multiply(act, -LIFT);
  const scale = Animated.add(1, Animated.add(Animated.multiply(act, 0.08), Animated.multiply(press, -0.13)));
  const glow = act.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const labelOpacity = act.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const labelShift = act.interpolate({ inputRange: [0, 1], outputRange: [6, 0] });
  const activeFill = act; // opacité du remplissage lumineux
  return (
    <Pressable onPress={onPress} onPressIn={down} onPressOut={up} style={styles.slot} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} hitSlop={6}>
      {/* halo diffus derrière le bouton actif */}
      <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glow, transform: [{ translateY: lift }, { scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
        <Svg width={GLOW} height={GLOW}>
          <Defs>
            <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={C.accent} stopOpacity={IS_DARK ? 0.55 : 0.4} />
              <Stop offset="0.55" stopColor={C.accent} stopOpacity={IS_DARK ? 0.16 : 0.12} />
              <Stop offset="1" stopColor={C.accent} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width={GLOW} height={GLOW} fill="url(#halo)" />
        </Svg>
      </Animated.View>
      {/* ombre portée douce : elle se resserre et s’estompe quand le bouton s’élève */}
      <Animated.View pointerEvents="none" style={[styles.shadow, { opacity: act.interpolate({ inputRange: [0, 1], outputRange: [0.16, 0.09] }), transform: [{ translateY: Animated.multiply(act, 3) }, { scaleX: act.interpolate({ inputRange: [0, 1], outputRange: [1, 0.84] }) }] }]} />
      <Animated.View style={[styles.orb, { transform: [{ translateY: lift }, { scale }] }]}>
        {Platform.OS === 'ios' && <BlurView intensity={40} tint={IS_DARK ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: C.orb }]} />
        {/* remplissage lumineux du bouton actif */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: activeFill }]}>
          <LinearGradient colors={IS_DARK ? ['#C9DDEE', '#8FB0CF'] : ['#A47B5E', '#74523D']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
        {/* reflet de verre en haut */}
        <LinearGradient colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} style={styles.sheen} pointerEvents="none" />
        <View style={styles.rim} pointerEvents="none" />
        <Icon name={icon} size={23} color={on ? C.onAccent : C.text} stroke={on ? 1.9 : 1.7} />
      </Animated.View>
      <Animated.Text pointerEvents="none" numberOfLines={1} style={[styles.label, { opacity: labelOpacity, transform: [{ translateY: labelShift }] }]}>{label}</Animated.Text>
    </Pressable>
  );
}

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) + 4 }]} pointerEvents="box-none">
      <View style={styles.row} pointerEvents="box-none">
        {state.routes.map((r, i) => {
          const on = state.index === i;
          const m = META[r.name] ?? { icon: 'sparkle', label: r.name };
          return (
            <Orb
              key={r.key}
              icon={m.icon}
              label={m.label}
              on={on}
              onPress={() => {
                tap();
                const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
                if (!on && !e.defaultPrevented) navigation.navigate(r.name);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingTop: 22 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  slot: { width: D + 12, height: D + 28, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 12 },
  glow: { position: 'absolute', top: 12 + D / 2 - GLOW / 2, width: GLOW, height: GLOW },
  shadow: { position: 'absolute', top: 12 + D - 6, width: D - 14, height: 8, borderRadius: 8, backgroundColor: IS_DARK ? '#000' : '#5A3E2A', opacity: 0.15 },
  orb: {
    width: D, height: D, borderRadius: D / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth * 1.5, borderColor: IS_DARK ? 'rgba(215,232,250,0.34)' : 'rgba(255,255,255,0.95)',
  },
  sheen: { position: 'absolute', top: 0, left: 6, right: 6, height: D * 0.5, borderTopLeftRadius: D, borderTopRightRadius: D, opacity: IS_DARK ? 0.45 : 0.9 },
  rim: { ...StyleSheet.absoluteFill as object, borderRadius: D / 2, borderWidth: 1, borderColor: IS_DARK ? 'rgba(0,0,0,0.25)' : 'rgba(110,80,55,0.10)', borderBottomColor: IS_DARK ? 'rgba(0,0,0,0.4)' : 'rgba(110,80,55,0.22)' },
  label: { position: 'absolute', bottom: 0, fontFamily: F.semi, fontSize: 10.5, letterSpacing: 0.2, color: C.text },
});
