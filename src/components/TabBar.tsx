import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, PanResponder, Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { C, IS_DARK } from '../theme';
import { Icon } from './Icon';
import { tap } from './ui';

const META: Record<string, { icon: string; label: string }> = {
  Home: { icon: 'home', label: 'Accueil' },
  Sport: { icon: 'dumbbell', label: 'Sport' },
  Progress: { icon: 'progress', label: 'Records' },
  Health: { icon: 'heart', label: 'Santé' },
  Advent: { icon: 'gift', label: 'Défis' },
};

// Paramètres de mouvement (centralisés)
const H = 66; // hauteur de la capsule
const PAD = 6; // marge interne
const PILL_H = H - PAD * 2;
const MOVE_SPRING = { damping: 20, stiffness: 230, mass: 0.85 } as const; // ≈ 260 ms, sans rebond marqué
const STRETCH_MAX = 1.06;
const PRESS_SCALE = 0.95;

/* Une destination : l'icône change de couleur au passage de la pastille (deux calques, opacité liée à pos). */
function Slot({ icon, i, pos, press, w }: { icon: string; i: number; pos: Animated.Value; press: Animated.Value; w: number }) {
  const act = pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' });
  const scale = press.interpolate({ inputRange: [i - 0.5, i, i + 0.5], outputRange: [1, PRESS_SCALE, 1], extrapolate: 'clamp' });
  return (
    <Animated.View pointerEvents="none" style={[styles.slot, { width: w, transform: [{ scale }] }]}>
      <Icon name={icon} size={23} color={C.text} stroke={1.7} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.slot, { opacity: act }]}>
        <Icon name={icon} size={23} color={C.onAccent} stroke={1.9} />
      </Animated.View>
    </Animated.View>
  );
}

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const n = state.routes.length;
  const [W, setW] = useState(0);
  const slotW = W ? (W - PAD * 2) / n : 0;

  const pos = useRef(new Animated.Value(state.index)).current; // position flottante de la pastille (natif)
  const press = useRef(new Animated.Value(-10)).current; // index du doigt posé (hors plage = aucun)
  const stretch = useRef(new Animated.Value(1)).current;
  const target = useRef(state.index);
  const dragging = useRef(false);
  const reduce = useRef(false);
  const live = useRef({ slotW: 0, index: state.index, routes: state.routes, navigation });
  live.current = { slotW, index: state.index, routes: state.routes, navigation };

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduce.current = !!v; }).catch(() => {});
  }, []);

  const moveTo = (idx: number, fromDrag = false) => {
    pos.stopAnimation();
    if (reduce.current) { pos.setValue(idx); return; }
    Animated.spring(pos, { toValue: idx, ...MOVE_SPRING, useNativeDriver: true }).start();
    if (!fromDrag) {
      stretch.stopAnimation();
      stretch.setValue(STRETCH_MAX);
      Animated.timing(stretch, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  };

  // Navigation déclenchée ailleurs (ex. bouton retour, lien) : la pastille suit.
  useEffect(() => {
    if (!dragging.current && target.current !== state.index) { target.current = state.index; moveTo(state.index); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.index]);

  const idxAt = (x: number) => {
    const sw = live.current.slotW || 1;
    return Math.max(0, Math.min(n - 1, Math.floor((x - PAD) / sw)));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        dragging.current = true;
        const i = idxAt(e.nativeEvent.locationX);
        press.setValue(i);
        if (i !== target.current) { target.current = i; tap(); moveTo(i); }
      },
      onPanResponderMove: (e) => {
        const sw = live.current.slotW;
        if (!sw) return;
        const x = e.nativeEvent.locationX;
        const f = Math.max(0, Math.min(n - 1, (x - PAD) / sw - 0.5));
        const i = Math.round(f);
        press.setValue(i);
        // la pastille suit directement le doigt
        pos.stopAnimation();
        pos.setValue(f);
        if (i !== target.current) { target.current = i; tap(); }
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    }),
  ).current;

  function finish() {
    dragging.current = false;
    press.setValue(-10);
    const i = target.current;
    moveTo(i, true);
    const { routes, index, navigation: nav } = live.current;
    if (i !== index) {
      const r = routes[i];
      const e = nav.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
      if (!e.defaultPrevented) nav.navigate(r.name);
    } else {
      const r = routes[i];
      nav.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
    }
  }

  const goTo = (i: number) => {
    const r = state.routes[i];
    tap();
    target.current = i;
    moveTo(i);
    const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
    if (state.index !== i && !e.defaultPrevented) navigation.navigate(r.name);
  };

  const translateX = pos.interpolate({ inputRange: [0, n - 1], outputRange: [0, slotW * (n - 1)] });

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) + 6 }]} pointerEvents="box-none">
      <View style={styles.shadow} pointerEvents="none" />
      <View style={styles.capsule} onLayout={(e) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers}>
        {Platform.OS === 'ios' && <BlurView intensity={IS_DARK ? 36 : 50} tint={IS_DARK ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: C.orb }]} pointerEvents="none" />
        <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']} style={styles.sheen} pointerEvents="none" />
        {W > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[styles.pill, { width: slotW, transform: [{ translateX }, { scaleX: stretch }] }]}
          >
            <LinearGradient colors={IS_DARK ? ['#C9DDEE', '#8FB0CF'] : ['#A47B5E', '#74523D']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']} style={styles.pillSheen} />
          </Animated.View>
        )}
        <View style={styles.slots} pointerEvents="none">
          {W > 0 && state.routes.map((r, i) => (
            <Slot key={r.key} icon={(META[r.name] ?? { icon: 'sparkle' }).icon} i={i} pos={pos} press={press} w={slotW} />
          ))}
        </View>
        <View style={styles.rim} pointerEvents="none" />
        {/* accès accessibilité : une cible par destination, hors du chemin des gestes */}
        <View style={styles.a11y} pointerEvents="none">
          {state.routes.map((r, i) => (
            <View
              key={r.key}
              accessible
              accessibilityRole="tab"
              accessibilityLabel={(META[r.name] ?? { label: r.name }).label}
              accessibilityState={{ selected: state.index === i }}
              onAccessibilityTap={() => goTo(i)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, alignItems: 'stretch' },
  shadow: {
    position: 'absolute', left: 30, right: 30, bottom: 14, height: H, borderRadius: H / 2,
    backgroundColor: IS_DARK ? '#000' : '#5A3E2A', opacity: IS_DARK ? 0.35 : 0.13,
    ...(Platform.OS === 'android' ? { elevation: 0 } : { shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } }),
  },
  capsule: {
    height: H, borderRadius: H / 2, overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth * 1.5, borderColor: IS_DARK ? 'rgba(215,232,250,0.30)' : 'rgba(255,255,255,0.95)',
  },
  sheen: { position: 'absolute', top: 0, left: 14, right: 14, height: H * 0.5, borderTopLeftRadius: H, borderTopRightRadius: H, opacity: IS_DARK ? 0.35 : 0.8 },
  rim: { ...(StyleSheet.absoluteFill as object), borderRadius: H / 2, borderWidth: 1, borderColor: IS_DARK ? 'rgba(0,0,0,0.22)' : 'rgba(110,80,55,0.08)', borderBottomColor: IS_DARK ? 'rgba(0,0,0,0.38)' : 'rgba(110,80,55,0.18)' },
  pill: { position: 'absolute', top: PAD, left: PAD, height: PILL_H, borderRadius: PILL_H / 2, overflow: 'hidden' },
  pillSheen: { position: 'absolute', top: 0, left: 8, right: 8, height: PILL_H * 0.5, borderTopLeftRadius: PILL_H, borderTopRightRadius: PILL_H },
  slots: { ...(StyleSheet.absoluteFill as object), flexDirection: 'row', paddingHorizontal: PAD, alignItems: 'center' },
  slot: { height: PILL_H, alignItems: 'center', justifyContent: 'center' },
  a11y: { ...(StyleSheet.absoluteFill as object), flexDirection: 'row', paddingHorizontal: PAD },
});
