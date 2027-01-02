/* Cadre des écrans : paysage, marque, titre, zones système, ouverture depuis l’élément touché. */
import React, { useCallback, useEffect, useId, useRef } from 'react';
import { ScrollView, StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import Animated, { SharedValue, interpolate, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { LinearGradient } from 'expo-linear-gradient';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { AUBE, C, F, GLACIER, S, SIZE, Tone, ToneContext } from '../theme';
import { MS, ease, isReduced, reduced } from '../motion';
import { Landscape } from '../art/Landscape';
import { SceneKey } from '../art/scenes';
import { useStore, dataOf } from '../store';
import { AppData } from '../lib/logic';
import { useNav } from '../nav';
import { IconButton, Row, T, lastTouch } from './base';
import { GlassContext, GlassTarget } from './Liquid';
import { useNavSpace } from './NavBar';

export const useData = (): AppData => useStore(useShallow(dataOf));
export const Wordmark = ({ size = 17 }: { size?: number }) => <T accessibilityLabel="NIVAL" style={{ fontFamily: F.medium, fontSize: size, lineHeight: size * 1.4, letterSpacing: size * 0.42, color: C.ink }}>NIVAL</T>;

/** Ambiance : suit la rubrique, sauf si une seule atmosphère est choisie dans les réglages. */
export function usePalette(key: Tone['key']) { const mood = useStore((s) => s.settings.mood); return (mood && mood !== 'auto' ? mood : key) === 'aube' ? AUBE : GLACIER; }

export interface ScreenProps {
  title?: string; sub?: string; right?: React.ReactNode; back?: boolean | (() => void); children: React.ReactNode; nav?: boolean; gear?: boolean; scroll?: boolean; footer?: React.ReactNode; style?: StyleProp<ViewStyle>; titleNode?: React.ReactNode; refScroll?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>; onScroll?: (y: number) => void;
  tone?: Tone['key'];
  /** paysage : image, hauteur occupée et position de la ligne de crête, en fraction de l’écran */
  scene?: SceneKey; soft?: number; tall?: number; line?: number; fadeFrom?: number;
  drift?: SharedValue<number>; night?: SharedValue<number>; sun?: SharedValue<number>; flash?: SharedValue<number>; over?: React.ReactNode;
}
export function Screen(p: ScreenProps) { const tone = usePalette(p.tone ?? 'glacier'); return <ToneContext.Provider value={tone}><Frame {...p} palette={tone} /></ToneContext.Provider>; }
function Frame({ title, sub, right, back, children, nav = true, gear = true, scroll = true, footer, style, titleNode, refScroll, onScroll, palette, scene, soft, tall = 0.7, line = 0.34, fadeFrom = 0.6, drift, night, sun, flash, over }: ScreenProps & { palette: Tone }) {
  const insets = useSafeAreaInsets(), space = useNavSpace(), go = useNav(), { width, height } = useWindowDimensions();
  const glass = `p${useId()}`, y = useSharedValue(0), own = useAnimatedRef<ScrollView>(), H = Math.round(height * tall), opening = useOpening(!!back);
  const ping = useTab((s) => s.ping), focused = useIsFocused();
  // second appui sur l’onglet actif : retour en haut
  useEffect(() => { if (ping && focused && !back) (refScroll?.current ?? own.current)?.scrollTo({ y: 0, animated: !isReduced() }); }, [ping]); // eslint-disable-line react-hooks/exhaustive-deps
  const report = onScroll ?? (() => {});
  const handler = useAnimatedScrollHandler({ onScroll: (e) => { y.value = e.contentOffset.y; if (onScroll) scheduleOnRN(report, e.contentOffset.y); } }, [onScroll]);
  // le paysage accompagne le défilement plus lentement que le contenu
  const land = useAnimatedStyle(() => ({ transform: [{ translateY: reduced.value ? -y.value : -y.value * 0.72 }], opacity: interpolate(y.value, [H * 0.45, H * 0.95], [1, 0], 'clamp') }), [H]);
  const head = (
    <View style={{ paddingHorizontal: S.edge }}>
      <Row style={{ height: 52, justifyContent: 'space-between' }}>
        <Row>{back ? <View style={{ marginLeft: -6, marginRight: 12 }}><IconButton name="back" label="Retour" size={44} icon={21} onPress={typeof back === 'function' ? back : () => go.goBack()} /></View> : null}<Wordmark /></Row>
        {right ?? (gear ? <IconButton name="gear" label="Réglages" size={44} icon={21} onPress={() => go.navigate('Settings')} /> : <View style={{ width: 44 }} />)}
      </Row>
      {titleNode ?? (title ? <T v="title" accessibilityRole="header" style={{ marginTop: 8 }}>{title}</T> : null)}
      {sub ? <T v="sub" style={{ color: '#3C4656' }}>{sub}</T> : null}
    </View>
  );
  const pad = { paddingTop: insets.top + 4, paddingBottom: (nav ? space : insets.bottom + 24) + (footer ? SIZE.button + 16 : 0) };
  return (
    <GlassContext.Provider value={glass}><View style={{ flex: 1, backgroundColor: palette.bg }}>
      <GlassTarget name={glass} pointerEvents="none" style={StyleSheet.absoluteFill}><View style={[StyleSheet.absoluteFill, { backgroundColor: palette.bg }]} /><LinearGradient colors={[`${palette.bg}00`, palette.mist]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.42 }} />{scene ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height }, land]}><Landscape scene={scene} soft={soft} width={width} height={height} tall={H} keep={0.34} lineY={height * line} bg={palette.bg} fadeFrom={fadeFrom} drift={drift} scroll={y} night={night} sun={sun} flash={flash} />{over}</Animated.View> : null}</GlassTarget>
      <Animated.View style={[{ flex: 1 }, opening]}>
        {scroll ? <Animated.ScrollView ref={(refScroll ?? own) as never} onScroll={handler} scrollEventThrottle={16} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[pad, { flexGrow: 1 }]}>{head}<View style={[{ paddingHorizontal: S.edge, flexGrow: 1 }, style]}>{children}</View></Animated.ScrollView>
          : <View style={[{ flex: 1 }, pad]}>{head}<View style={[{ flex: 1, paddingHorizontal: S.edge }, style]}>{children}</View></View>}
      </Animated.View>
      {footer ? <View style={{ position: 'absolute', left: S.edge, right: S.edge, bottom: nav ? space : insets.bottom + 16 }}>{footer}</View> : null}
    </View></GlassContext.Provider>
  );
}
/** La page grandit depuis l’élément touché, et se replie vers lui en fermant. */
function useOpening(on: boolean) {
  const nav = useNavigation(), t = useSharedValue(on && !isReduced() ? 0 : 1), { width, height } = useWindowDimensions();
  const from = useRef(Date.now() - lastTouch.at < 900 ? { x: lastTouch.x, y: lastTouch.y } : { x: width / 2, y: height * 0.7 }).current;
  useEffect(() => { if (!on) return; t.value = ease(1, MS.sheet); return nav.addListener('beforeRemove' as never, () => { t.value = ease(0, MS.tab); }); }, [on, t, nav]);
  return useAnimatedStyle(() => { const k = 1 - t.value; return { opacity: 1 - 0.7 * k, transform: [{ translateX: (from.x - width / 2) * 0.12 * k }, { translateY: (from.y - height / 2) * 0.12 * k }, { scale: 1 - 0.10 * k }] }; }, [width, height]);
}

/** Apparition douce d’un bloc, sans rebond. */
export function Rise({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const t = useSharedValue(0);
  useEffect(() => { const id = setTimeout(() => { t.value = ease(1, 420); }, delay); return () => clearTimeout(id); }, [t, delay]);
  const a = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * 12 }] }));
  return <Animated.View style={[a, style]}>{children}</Animated.View>;
}
/* ───────── Changement d’onglet : le contenu arrive du côté où l’on va. Repart toujours de zéro, donc jamais bloqué à mi-chemin ───────── */
/** `ping` augmente à chaque second appui sur l’onglet déjà ouvert. */
export const useTab = create<{ index: number; ping: number }>(() => ({ index: 0, ping: 0 }));
let lastTab = 0;
export function tabScene(Comp: React.ComponentType, index: number) {
  return function Scene() {
    const t = useSharedValue(1), side = useSharedValue(0);
    useFocusEffect(useCallback(() => { const from = lastTab; lastTab = index; useTab.setState({ index }); if (from === index) return; side.value = index > from ? 1 : -1; t.value = 0; t.value = ease(1, MS.tab); }, [t, side]));
    const a = useAnimatedStyle(() => ({ opacity: 0.15 + 0.85 * t.value, transform: [{ translateX: side.value * 26 * (1 - t.value) }] }));
    return <Animated.View style={[{ flex: 1 }, a]}><Comp /></Animated.View>;
  };
}
