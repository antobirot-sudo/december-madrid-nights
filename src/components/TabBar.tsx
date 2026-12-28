import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, PanResponder, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { C, F, NAV } from '../theme';
import { Engine, engine } from '../signal/engine';
import type { SceneName } from '../signal/shapes';
import { DotIcon } from '../signal/DotText';
import { haptic } from '../lib/haptics';

const META: Record<string, { icon: string; label: string }> = { Home: { icon: 'home', label: 'Accueil' }, Sport: { icon: 'sport', label: 'Sport' }, Health: { icon: 'health', label: 'Santé' }, Progress: { icon: 'evo', label: 'Évolution' }, Echo: { icon: 'echo', label: 'Conseiller' } };
/** Scène de chaque onglet ; Santé change la sienne selon la sous-section ouverte. */
export const TAB_SCENE: Record<string, SceneName> = { Home: 'home', Sport: 'sport', Health: 'drop', Progress: 'evo', Echo: 'echo' };
/** Opacité du contenu pendant qu’on glisse d’un onglet à l’autre. */
export const contentFade = new Animated.Value(1);
/** Un onglet peut réagir quand on le touche alors qu’il est déjà ouvert. */
export const onRetap: Record<string, (() => void) | undefined> = {};
const PAD = 6;

/* Capsule de verre liquide. Le verre, la lentille et les icônes sont dessinés par le moteur graphique ;
   ce composant gère les gestes, les noms, l’accessibilité, et un dessin simple si le moteur est indisponible. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const n = state.routes.length, w = W - NAV.side * 2;
  const [kb, setKb] = useState(false);
  const live = useRef({ state, navigation, w, W }); live.current = { state, navigation, w, W };
  const target = useRef(state.index), drag = useRef(false), moved = useRef(false), x0 = useRef(0), prev = useRef({ x: 0, i: 0 });
  const labels = useRef(state.routes.map((_, i) => new Animated.Value(i === state.index ? 1 : 0))).current;

  const showLabel = (i: number) => labels.forEach((v, k) => { v.stopAnimation(); if (k === i) Animated.timing(v, { toValue: 1, duration: 190, delay: 130, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(); else Animated.timing(v, { toValue: 0, duration: 70, useNativeDriver: true }).start(); });
  const hideLabels = () => labels.forEach((v) => { v.stopAnimation(); Animated.timing(v, { toValue: 0, duration: 80, useNativeDriver: true }).start(); });

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => { setKb(true); engine.navShow(false); });
    const b = Keyboard.addListener('keyboardDidHide', () => { setKb(false); engine.navShow(true); });
    return () => { a.remove(); b.remove(); };
  }, []);
  useEffect(() => { // navigation déclenchée ailleurs (bouton, widget, retour)
    if (drag.current) return;
    target.current = state.index; engine.navTo(state.index); showLabel(state.index);
  }, [state.index]); // eslint-disable-line react-hooks/exhaustive-deps

  const posAt = (x: number) => Math.max(0, Math.min(n - 1, ((x - PAD) / (live.current.w - PAD * 2)) * n - 0.5));
  const slotAt = (x: number) => { const { ws } = Engine.slots(target.current, n, live.current.w, PAD); let s = PAD; for (let i = 0; i < n; i++) { s += ws[i]; if (x < s) return i; } return n - 1; };
  const sceneOf = (i: number) => TAB_SCENE[live.current.state.routes[i].name];

  const go = (i: number) => {
    const { state: st, navigation: nav } = live.current, r = st.routes[i], same = st.index === i;
    target.current = i; engine.navTo(i); engine.setScene(sceneOf(i)); showLabel(i);
    const e = nav.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
    if (same) { if (!moved.current) { engine.navRipple(i); onRetap[r.name]?.(); } } else if (!e.defaultPrevented) nav.navigate(r.name);
    Animated.timing(contentFade, { toValue: 1, duration: 240, useNativeDriver: true }).start();
  };

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { x0.current = e.nativeEvent.pageX - NAV.side; moved.current = false; engine.navPress(true); prev.current = { x: x0.current, i: live.current.state.index }; },
    onPanResponderMove: (e, g) => {
      if (!moved.current && Math.abs(g.dx) < 9) return;
      if (!moved.current) { moved.current = true; drag.current = true; hideLabels(); Animated.timing(contentFade, { toValue: 0.12, duration: 160, useNativeDriver: true }).start(); }
      const p = posAt(e.nativeEvent.pageX - NAV.side), i = Math.round(p);
      engine.navFinger(p);
      const a = Math.min(n - 2, Math.floor(p)); engine.scrub(sceneOf(a), sceneOf(a + 1), p - a);
      if (i !== prev.current.i) { prev.current.i = i; haptic.tick(); }
    },
    onPanResponderRelease: (e) => { engine.navPress(false); drag.current = false; const x = e.nativeEvent.pageX - NAV.side; const i = moved.current ? Math.round(posAt(x)) : slotAt(x0.current); haptic.tab(); go(i); },
    onPanResponderTerminate: () => { engine.navPress(false); drag.current = false; go(live.current.state.index); },
  })).current;

  if (kb) return null;
  engine.navRect(NAV.side, insets.bottom + NAV.bottom, w, NAV.h);
  const { ws, wide } = Engine.slots(state.index, n, w, PAD);
  const bottom = insets.bottom + NAV.bottom;
  return (
    <View style={[styles.wrap, { bottom, width: w }]} {...pan.panHandlers}>
      {engine.failed && <View style={styles.fallback} pointerEvents="none"><View style={{ flexDirection: 'row', flex: 1, alignItems: 'center', paddingHorizontal: PAD }}>{state.routes.map((r, i) => <View key={r.key} style={{ width: ws[i], alignItems: i === state.index ? 'flex-start' : 'center', paddingLeft: i === state.index ? 15 : 0 }}><DotIcon name={META[r.name].icon} /></View>)}</View></View>}
      {state.routes.map((r, i) => { const c = Engine.centerAt(i, n, w, PAD); return <Animated.View key={r.key} pointerEvents="none" style={[styles.label, { left: c - wide / 2 + 43, width: wide - 50, opacity: labels[i], transform: [{ translateX: labels[i].interpolate({ inputRange: [0, 1], outputRange: [-5, 0] }) }] }]}><Text style={styles.txt} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{META[r.name].label}</Text></Animated.View>; })}
      <View style={styles.a11y} pointerEvents="none">
        {state.routes.map((r, i) => <View key={r.key} style={{ width: ws[i] }} accessible accessibilityRole="tab" accessibilityLabel={META[r.name].label} accessibilityState={{ selected: state.index === i }} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => { moved.current = false; go(i); }} onAccessibilityTap={() => { moved.current = false; go(i); }} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: NAV.side, height: NAV.h },
  fallback: { ...(StyleSheet.absoluteFill as object), borderRadius: NAV.h / 2, backgroundColor: 'rgba(24,20,34,0.95)', borderWidth: 1, borderColor: C.border },
  label: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  txt: { fontFamily: F.semi, fontSize: 13.5, color: C.text, letterSpacing: -0.25 },
  a11y: { ...(StyleSheet.absoluteFill as object), flexDirection: 'row', paddingHorizontal: PAD },
});
