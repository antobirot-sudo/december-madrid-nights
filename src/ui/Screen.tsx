/* Cadre des écrans : marque, réglages, titre, zones système, et ouverture en continuité (useHero). */
import React, { useCallback, useEffect, useRef } from 'react';
import { BackHandler, ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { C, F, S } from '../theme';
import { MS, ease } from '../motion';
import { useStore, dataOf } from '../store';
import { AppData } from '../lib/logic';
import { useNav } from '../nav';
import { IconButton, Row, T } from './base';
import { useNavSpace } from './NavBar';

export const useData = (): AppData => useStore(useShallow(dataOf));
export const Wordmark = ({ size = 18 }: { size?: number }) => <T accessibilityLabel="NIVAL" style={{ fontFamily: F.title, fontSize: size, lineHeight: size * 1.4, letterSpacing: size * 0.3, color: C.ink }}>NIVAL</T>;

export function Screen({ title, sub, right, back, children, nav = true, gear = true, scroll = true, footer, style, titleNode, refScroll, onScroll }: { title?: string; sub?: string; right?: React.ReactNode; back?: boolean | (() => void); children: React.ReactNode; nav?: boolean; gear?: boolean; scroll?: boolean; footer?: React.ReactNode; style?: StyleProp<ViewStyle>; titleNode?: React.ReactNode; refScroll?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>; onScroll?: (y: number) => void }) {
  const insets = useSafeAreaInsets(), space = useNavSpace(), go = useNav();
  const head = (
    <View style={{ paddingHorizontal: S.edge }}>
      <Row style={{ height: 52, justifyContent: 'space-between' }}>
        <Row>{back ? <View style={{ marginLeft: -12, marginRight: 2 }}><IconButton name="back" label="Retour" bg="transparent" size={44} icon={23} onPress={typeof back === 'function' ? back : () => go.goBack()} /></View> : null}<Wordmark /></Row>
        {right ?? (gear ? <IconButton name="gear" label="Réglages" size={44} icon={23} bg={C.ice} onPress={() => go.navigate('Settings')} /> : <View style={{ width: 44 }} />)}
      </Row>
      {titleNode ?? (title ? <T v="title" accessibilityRole="header" style={{ marginTop: 6 }}>{title}</T> : null)}
      {sub ? <T v="sub">{sub}</T> : null}
    </View>
  );
  const pad = { paddingTop: insets.top + 4, paddingBottom: nav ? space : insets.bottom + 28 };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {scroll ? <ScrollView ref={refScroll} onScroll={onScroll ? (e) => onScroll(e.nativeEvent.contentOffset.y) : undefined} scrollEventThrottle={32} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[pad, { flexGrow: 1 }]}>{head}<View style={[{ paddingHorizontal: S.edge, flexGrow: 1 }, style]}>{children}</View></ScrollView>
        : <View style={[{ flex: 1 }, pad]}>{head}<View style={[{ flex: 1, paddingHorizontal: S.edge }, style]}>{children}</View></View>}
      {footer ? <View style={{ position: 'absolute', left: S.edge, right: S.edge, bottom: nav ? space : insets.bottom + 16 }}>{footer}</View> : null}
    </View>
  );
}

/* ───────── Ouverture en continuité : l’instrument touché grandit jusqu’à sa place, et fait le chemin inverse en fermant ───────── */
export interface Rect { x: number; y: number; w: number }
/** À poser sur l’élément de départ. */
export function useSource() {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const measure = useCallback((then: (r?: Rect) => void) => { const v = ref.current; if (!v) return then(); v.measureInWindow((x, y, w) => then(w > 0 ? { x, y, w } : undefined)); }, []);
  return { ref, measure };
}
export function useHero(from?: Rect) {
  const nav = useNavigation(), ref = useRef<React.ComponentRef<typeof View>>(null);
  const p = useSharedValue(from ? 0 : 1), box = useSharedValue<Rect | null>(null), busy = useRef(false);
  const src = from ?? null;
  const onLayout = useCallback(() => { if (!src) return; ref.current?.measureInWindow((x, y, w) => { if (box.value || !(w > 0)) return; box.value = { x, y, w }; p.value = ease(1, MS.sheet); }); }, [src, box, p]);
  const hero = useAnimatedStyle(() => {
    if (!src) return { opacity: 1 };
    if (!box.value) return { opacity: 0 };
    const s0 = src.w / box.value.w, k = p.value, s = s0 + (1 - s0) * k;
    return { opacity: 1, transform: [{ translateX: (src.x + src.w / 2 - box.value.x - box.value.w / 2) * (1 - k) }, { translateY: (src.y + src.w / 2 - box.value.y - box.value.w / 2) * (1 - k) }, { scale: s }] };
  });
  const rest = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.25, 1], [0, 1], 'clamp'), transform: [{ translateY: (1 - p.value) * 18 }] }));
  const leave = useCallback(() => { if (nav.canGoBack()) nav.goBack(); }, [nav]);
  const close = useCallback(() => { if (busy.current) return; if (!src || !box.value) return leave(); busy.current = true; p.value = ease(0, MS.tab, () => { 'worklet'; scheduleOnRN(leave); }); }, [src, box, p, leave]);
  useFocusEffect(useCallback(() => { const s = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; }); return () => s.remove(); }, [close]));
  return { ref, onLayout, hero, rest, close };
}
/** Apparition douce d’un bloc, sans rebond. */
export function Rise({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const t = useSharedValue(0);
  useEffect(() => { const id = setTimeout(() => { t.value = ease(1, 420); }, delay); return () => clearTimeout(id); }, [t, delay]);
  const a = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * 12 }] }));
  return <Animated.View style={[a, style]}>{children}</Animated.View>;
}
/* ───────── Changement d’onglet : le contenu arrive du côté où l’on va. Repart toujours de zéro, donc jamais bloqué à mi-chemin ───────── */
export const useTab = create<{ index: number }>(() => ({ index: 0 }));
let lastTab = 0;
export function tabScene(Comp: React.ComponentType, index: number) {
  return function Scene() {
    const t = useSharedValue(1), side = useSharedValue(0);
    useFocusEffect(useCallback(() => { const from = lastTab; lastTab = index; useTab.setState({ index }); if (from === index) return; side.value = index > from ? 1 : -1; t.value = 0; t.value = ease(1, MS.tab); }, [t, side]));
    const a = useAnimatedStyle(() => ({ opacity: 0.15 + 0.85 * t.value, transform: [{ translateX: side.value * 26 * (1 - t.value) }] }));
    return <Animated.View style={[{ flex: 1, backgroundColor: C.bg }, a]}><Comp /></Animated.View>;
  };
}
