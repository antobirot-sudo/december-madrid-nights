import React, { useMemo, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { C, DISPLAY_SCALE, F, IS_DARK, S, TAB_BAR_SPACE, THEME, photo } from '../theme';
import { IconBtn, T } from './ui';
import { DATA_KEYS, useStore } from '../store';
import { AppData } from '../lib/logic';

export function useData(): AppData {
  const d = useStore(useShallow((s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as unknown as AppData));
  return useMemo(() => d, [d]);
}

const hex = (h: string, a: number) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/* Fond fixe : en version B, la montagne floutée sous des cartes translucides donne l’effet verre dépoli
   (sans flou en direct : fluide sur Android). En version A, un sable uni très doux. */
export function Backdrop({ k = 0 }: { k?: number }) {
  if (!IS_DARK) {
    return <LinearGradient colors={[C.bg, C.bg, C.bgDeep]} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />;
  }
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image source={photo(k).blur} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient colors={[hex(C.bg, 0.35), hex(C.bg, 0.72), hex(C.bg, 0.9)]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

/* Écran type : grande photo de montagne en parallaxe, grand titre, puis barre compacte au défilement. */
export function Screen({ children, title, subtitle, k = 0, heroHeight = 300, back, tabs = true, right, heroExtra }: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  k?: number;
  heroHeight?: number;
  back?: boolean;
  tabs?: boolean;
  right?: React.ReactNode;
  heroExtra?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  const y = useRef(new Animated.Value(0)).current;
  const barH = insets.top + 48;
  const parallax = {
    transform: [
      { translateY: y.interpolate({ inputRange: [-300, 0, heroHeight], outputRange: [-150, 0, heroHeight * 0.45], extrapolateRight: 'clamp' }) },
      { scale: y.interpolate({ inputRange: [-300, 0], outputRange: [1.5, 1], extrapolateRight: 'clamp' }) },
    ],
  };
  const fade = { opacity: y.interpolate({ inputRange: [0, heroHeight * 0.5], outputRange: [1, 0], extrapolate: 'clamp' }), transform: [{ translateY: y.interpolate({ inputRange: [0, heroHeight], outputRange: [0, -24], extrapolate: 'clamp' }) }] };
  const barOpacity = y.interpolate({ inputRange: [heroHeight * 0.45, heroHeight * 0.62], outputRange: [0, 1], extrapolate: 'clamp' });
  const topFade = IS_DARK ? [hex(C.bg, 0.55), hex(C.bg, 0.0), hex(C.bg, 0.0), hex(C.bg, 0.0)] : [hex(C.bg, 1), hex(C.bg, 0.82), hex(C.bg, 0.0), hex(C.bg, 1)];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop k={k} />
      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: (tabs ? TAB_BAR_SPACE : 40) + insets.bottom }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        decelerationRate={Platform.OS === 'ios' ? 'normal' : 0.985}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true })}
      >
        <View style={{ height: heroHeight }}>
          <Animated.View style={[StyleSheet.absoluteFill, parallax]}>
            <Image source={photo(k).sharp} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ top: '62%', left: '50%' }} transition={350} />
            <LinearGradient colors={topFade as [string, string, string, string]} locations={IS_DARK ? [0, 0.35, 0.7, 1] : [0, 0.28, 0.62, 1]} style={StyleSheet.absoluteFill} />
            {IS_DARK && <LinearGradient colors={['transparent', hex(C.bg, 0.0), hex(C.bg, 0.55)]} locations={[0, 0.7, 1]} style={StyleSheet.absoluteFill} />}
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { paddingTop: insets.top + (back ? 52 : 18), paddingHorizontal: S.lg }, fade]}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <T style={styles.big} numberOfLines={2}>{title}</T>
                {subtitle ? <T style={styles.sub}>{subtitle}</T> : null}
              </View>
              {right}
            </View>
            {heroExtra}
          </Animated.View>
        </View>
        <View style={{ paddingHorizontal: S.md, marginTop: -S.lg }}>{children}</View>
      </Animated.ScrollView>

      <Animated.View pointerEvents="none" style={[styles.bar, { height: barH, paddingTop: insets.top, opacity: barOpacity }]}>
        {Platform.OS === 'ios' && <BlurView intensity={50} tint={IS_DARK ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'ios' ? hex(C.bg, 0.6) : hex(C.bg, 0.97) }]} />
        <View style={styles.barLine} />
        <T style={styles.barTitle} numberOfLines={1}>{title}</T>
      </Animated.View>

      {back && (
        <View style={{ position: 'absolute', top: insets.top + 4, left: S.sm }}>
          <IconBtn name="back" label="Retour" size={22} color={C.text} onPress={() => nav.goBack()} style={styles.back} />
        </View>
      )}
    </View>
  );
}

/* Titre de section : petite capitale + titre. */
export function Head({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: S.xl - 4, marginBottom: S.sm + 2, paddingHorizontal: 4 }}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <T v="eyebrow" style={{ marginBottom: 3 }}>{eyebrow}</T> : null}
        <T v="h2">{title}</T>
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  big: { fontFamily: F.display, fontSize: 40 * DISPLAY_SCALE, lineHeight: 44 * DISPLAY_SCALE, color: C.heroText, letterSpacing: THEME === 'A' ? -0.4 : -1.2 },
  sub: { fontFamily: THEME === 'A' ? F.displayItalic : F.body, fontSize: THEME === 'A' ? 19 : 15, color: C.text2, marginTop: 4 },
  back: { backgroundColor: C.card, borderRadius: 999, padding: 9, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, justifyContent: 'center', alignItems: 'center' },
  barLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: C.sep },
  barTitle: { fontFamily: F.semi, fontSize: 17, color: C.text, letterSpacing: -0.3, paddingHorizontal: 70 },
});
