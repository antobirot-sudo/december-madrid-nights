import React, { useMemo, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { C, F, S, TAB_BAR_SPACE } from '../theme';
import { Scene } from './Scene';
import { IconBtn, T } from './ui';
import { SceneName } from '../types';
import { dataOf, useStore } from '../store';
import { AppData } from '../lib/logic';

export function useData(): AppData {
  const d = useStore(
    useShallow((s) => ({ settings: s.settings, modes: s.modes, sessions: s.sessions, habits: s.habits, logs: s.logs, workouts: s.workouts, shopping: s.shopping, journal: s.journal, advent: s.advent, rewards: s.rewards, redemptions: s.redemptions, sheetRows: s.sheetRows, sheetSync: s.sheetSync, face: s.face, boxing: s.boxing, adventOpened: s.adventOpened, prs: s.prs, disciplines: s.disciplines })),
  );
  return useMemo(() => dataOf(d as never), [d]);
}

/* Écran type : photo en profondeur (parallaxe + étirement en tirant vers le bas),
   puis barre de titre floue qui apparaît au défilement, comme les grands titres iOS. */
export function Screen({ children, scene, heroHeight = 330, hero, back, tabs = true, title }: { children: React.ReactNode; scene: SceneName | 'plaza'; heroHeight?: number; hero?: React.ReactNode; back?: boolean; tabs?: boolean; title?: string }) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  const y = useRef(new Animated.Value(0)).current;
  const barH = insets.top + 46;
  const parallax = {
    transform: [
      { translateY: y.interpolate({ inputRange: [-300, 0, heroHeight], outputRange: [-150, 0, heroHeight * 0.45], extrapolateRight: 'clamp' }) },
      { scale: y.interpolate({ inputRange: [-300, 0], outputRange: [1.6, 1], extrapolateRight: 'clamp' }) },
    ],
  };
  const heroFade = { opacity: y.interpolate({ inputRange: [0, heroHeight * 0.55], outputRange: [1, 0], extrapolate: 'clamp' }), transform: [{ translateY: y.interpolate({ inputRange: [0, heroHeight], outputRange: [0, -30], extrapolate: 'clamp' }) }] };
  const barOpacity = y.interpolate({ inputRange: [heroHeight - barH - 60, heroHeight - barH], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: (tabs ? TAB_BAR_SPACE : 40) + insets.bottom }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        decelerationRate={Platform.OS === 'ios' ? 'normal' : 0.985}
        overScrollMode="always"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true })}
      >
        <View style={{ height: heroHeight, overflow: 'visible' }}>
          <Animated.View style={[StyleSheet.absoluteFill, parallax]}>
            <Scene name={scene} height={heroHeight} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { paddingTop: insets.top + S.sm, paddingHorizontal: S.lg, justifyContent: 'flex-end', paddingBottom: S.lg, paddingLeft: back ? S.lg : S.lg }, heroFade]}>
            {back && <View style={{ height: 40 }} />}
            {hero}
          </Animated.View>
        </View>
        <View style={{ paddingHorizontal: S.md, marginTop: -S.sm, backgroundColor: 'transparent' }}>{children}</View>
      </Animated.ScrollView>

      {/* Barre compacte qui apparaît en défilant */}
      <Animated.View pointerEvents="none" style={[styles.bar, { height: barH, paddingTop: insets.top, opacity: barOpacity }]}>
        {Platform.OS === 'ios' ? <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} /> : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'ios' ? 'rgba(10,10,14,0.55)' : 'rgba(12,12,16,0.97)' }]} />
        <View style={styles.barLine} />
        {title ? <T style={styles.barTitle} numberOfLines={1}>{title}</T> : null}
      </Animated.View>

      {back && (
        <View style={{ position: 'absolute', top: insets.top + 4, left: S.sm }}>
          <IconBtn name="back" label="Retour" size={22} onPress={() => nav.goBack()} style={styles.back} />
        </View>
      )}
    </View>
  );
}

export function HeroTitle({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <View>
      <T v="eyebrow">{eyebrow}</T>
      <T v="display" style={{ marginTop: 6 }}>{title}</T>
      {subtitle ? <T v="italic" style={{ marginTop: 4 }}>{subtitle}</T> : null}
    </View>
  );
}

/* Titre façon affiche : capitales serif, deuxième ligne dorée, sous-titre entre deux filets. */
export function PosterTitle({ top, gold, sub }: { top: string; gold?: string; sub?: string }) {
  return (
    <View>
      <T style={styles.poster}>{top}</T>
      {gold ? <T style={[styles.poster, { color: C.champagne, marginTop: -6 }]}>{gold}</T> : null}
      {sub ? (
        <View style={styles.subRow}>
          <View style={styles.rule} />
          <T v="eyebrow" style={{ color: C.ivory, letterSpacing: 2.6 }}>{sub}</T>
          <View style={styles.rule} />
        </View>
      ) : null}
    </View>
  );
}

/* Phrase de fin, comme au bas des affiches. */
export function Tagline({ text, sub }: { text: string; sub?: string }) {
  return (
    <View style={{ alignItems: 'center', marginTop: S.xl, paddingHorizontal: S.md }}>
      <T style={{ fontFamily: F.displayItalic, fontSize: 25, color: C.champagne, textAlign: 'center', lineHeight: 30 }}>{text}</T>
      {sub ? <T v="small" style={{ marginTop: 4, textAlign: 'center', color: C.ivory70 }}>{sub}</T> : null}
      <View style={[styles.rule, { width: 90, flex: 0, marginTop: 12 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { fontFamily: F.display, fontSize: 46, lineHeight: 50, letterSpacing: 1.5, color: C.ivory, textTransform: 'uppercase' },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  rule: { flex: 1, height: 1, backgroundColor: C.champagneLine, maxWidth: 40 },
  back: { backgroundColor: 'rgba(30,30,36,0.7)', borderRadius: 999, padding: 9 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, justifyContent: 'center', alignItems: 'center' },
  barLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.12)' },
  barTitle: { fontFamily: F.semi, fontSize: 17, color: C.ivory, letterSpacing: -0.3, paddingHorizontal: 70 },
});
