import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, NativeScrollEvent, NativeSyntheticEvent, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { C, F, S, TAB_BAR_SPACE, ToneName } from '../theme';
import { IconBtn, T } from './ui';
import { Press } from './anim';
import { DATA_KEYS, useStore } from '../store';
import { AppData } from '../lib/logic';
import { engine } from '../signal/engine';
import type { SceneName } from '../signal/shapes';
import { ToneProvider } from '../signal/tone';
import { Mark } from '../signal/DotText';
import { useNav } from '../nav';
import { TAB_SCENE, contentFade, onRetap } from './TabBar';

export function useData(): AppData {
  const d = useStore(useShallow((s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as AppData));
  return useMemo(() => d, [d]);
}

/* Le contenu se fond dans le noir au bord de l’écran au lieu d’être coupé net. */
const EDGE = Platform.OS === 'android' ? ({ fadingEdgeLength: 46 } as object) : {};
const maskWeb = Platform.OS === 'web' ? ({ maskImage: 'linear-gradient(to bottom, transparent 0, #000 22px, #000 calc(100% - 46px), transparent 100%)' } as object) : null;

export function Avatar({ size = 44, onPress }: { size?: number; onPress?: () => void }) {
  const uri = useStore((s) => s.settings.avatarUri);
  const body = (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image source={uri ? { uri } : require('../../assets/signal/avatar.png')} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      <LinearGradient colors={['rgba(255,255,255,0.30)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0.10)']} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
    </View>
  );
  return onPress ? <Press onPress={onPress} accessibilityLabel="Profil et réglages" scaleTo={0.9} hitSlop={6}>{body}</Press> : body;
}

/* Page d’onglet : logo, titre, contenu ; la scène de particules suit la page. */
export function TabPage({ route, tone, scene, title, right, children, scrollRef, fixed, fadeAt = 260, titleNode, onScrollY, gap = 0 }: {
  route: string; tone: ToneName; scene: SceneName; title?: string; right?: React.ReactNode; children: React.ReactNode; scrollRef?: React.RefObject<any>; fixed?: boolean; fadeAt?: number; titleNode?: React.ReactNode; onScrollY?: (y: number) => void; gap?: number;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const own = useRef<any>(null), ref = scrollRef ?? own, y = useRef(0);
  const apply = useCallback(() => { engine.setScroll(y.current); engine.setFade(Math.max(0.1, 1 - Math.max(0, y.current - 20) / fadeAt)); }, [fadeAt]);
  TAB_SCENE[route] = scene;
  useFocusEffect(useCallback(() => { engine.setScene(scene); apply(); }, [scene, apply]));
  useEffect(() => { onRetap[route] = () => ref.current?.scrollTo({ y: 0, animated: true }); return () => { onRetap[route] = undefined; }; }, [route, ref]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { y.current = e.nativeEvent.contentOffset.y; apply(); onScrollY?.(y.current); };
  const head = (
    <View style={{ paddingHorizontal: S.lg, paddingTop: insets.top + 8 }}>
      <View style={styles.brand}>
        <Mark size={23} /><Text style={styles.word} maxFontSizeMultiplier={1.1}>NIVAL</Text><View style={{ flex: 1 }} />
        <Avatar onPress={() => nav.navigate('Settings')} />
      </View>
      {(title || titleNode) && <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}><View style={{ flex: 1 }}>{titleNode ?? <T v="display" accessibilityRole="header">{title}</T>}</View>{right}</View>}
    </View>
  );
  const bottom = insets.bottom + TAB_BAR_SPACE - 8;
  return (
    <ToneProvider name={tone}>
      <Animated.View style={{ flex: 1, opacity: contentFade }}>
        {head}
        {fixed ? <View style={{ flex: 1, marginBottom: bottom }}>{children}</View> : (
          <ScrollView ref={ref} {...EDGE} style={[{ flex: 1, marginBottom: bottom }, maskWeb]} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: S.lg, paddingTop: gap, paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={16} onScroll={onScroll}>{children}</ScrollView>
        )}
      </Animated.View>
    </ToneProvider>
  );
}

/* Page secondaire (réglages, détail…) : titre, retour, scène calme en fond. */
export function Screen({ children, title, subtitle, back = true, right, scene = 'calm', tone = 'health', heroExtra, footer }: { children: React.ReactNode; title: string; subtitle?: string; k?: number; heroHeight?: number; back?: boolean; tabs?: boolean; right?: React.ReactNode; heroExtra?: React.ReactNode; scene?: SceneName; tone?: ToneName; footer?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  useFocusEffect(useCallback(() => { engine.setScene(scene); engine.setScroll(0); engine.setFade(0.6); }, [scene]));
  return (
    <ToneProvider name={tone}>
      <View style={{ flex: 1, paddingTop: insets.top + 8 }}>
        <View style={styles.bar}>
          {back && <IconBtn name="back" label="Retour" size={19} color={C.text} onPress={() => nav.goBack()} style={styles.back} />}
          <View style={{ flex: 1 }}><T v="title" numberOfLines={2} accessibilityRole="header">{title}</T>{subtitle ? <T v="small" numberOfLines={2}>{subtitle}</T> : null}</View>
          {right}
        </View>
        <ScrollView {...EDGE} style={[{ flex: 1 }, maskWeb]} contentContainerStyle={{ paddingHorizontal: S.md + 2, paddingTop: S.sm, paddingBottom: insets.bottom + 48 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets onScroll={(e) => engine.setScroll(e.nativeEvent.contentOffset.y * 0.35)} scrollEventThrottle={32}>
          {heroExtra}{children}
        </ScrollView>
        {footer}
      </View>
    </ToneProvider>
  );
}

export function Head({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: S.xl - 2, marginBottom: S.sm + 2, paddingHorizontal: 2 }}>
      <View style={{ flex: 1 }}>{eyebrow ? <T v="eyebrow" style={{ marginBottom: 3 }}>{eyebrow}</T> : null}<T v="h2" accessibilityRole="header">{title}</T></View>
      {action}
    </View>
  );
}

/* Ligne de liste : libellé, valeur, flèche (comme sur les maquettes). */
export function LineRow({ icon, label, value, onPress, sub, last }: { icon?: React.ReactNode; label: string; value?: string; onPress?: () => void; sub?: string; last?: boolean }) {
  return (
    <Press onPress={onPress} disabled={!onPress} scaleTo={0.985} accessibilityLabel={`${label}${value ? `, ${value}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, flexGrow: 1, flexShrink: 1, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderColor: C.sep, borderRadius: 4 }}>
      {icon}
      <View style={{ flex: 1 }}><Text style={styles.line} numberOfLines={1}>{label}</Text>{sub ? <T v="small" numberOfLines={1} style={{ color: C.text3 }}>{sub}</T> : null}</View>
      {value ? <Text style={styles.val} numberOfLines={1}>{value}</Text> : null}
      {onPress && <Text style={styles.arrow}>→</Text>}
    </Press>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  word: { fontFamily: F.displayLight, fontSize: 21, letterSpacing: 0.6, color: C.text },
  avatar: { overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.42)', backgroundColor: '#15131C' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: S.md + 2, paddingBottom: S.sm },
  back: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(24,21,34,0.75)', borderWidth: 1, borderColor: C.border },
  line: { fontFamily: F.medium, fontSize: 16.5, color: C.text, letterSpacing: -0.2 },
  val: { fontFamily: F.medium, fontSize: 17, color: C.text, letterSpacing: -0.2, maxWidth: '55%' },
  arrow: { fontFamily: F.medium, fontSize: 20, color: C.text2, marginTop: -3 },
});
