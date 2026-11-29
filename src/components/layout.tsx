import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
    useShallow((s) => ({ settings: s.settings, modes: s.modes, sessions: s.sessions, habits: s.habits, logs: s.logs, workouts: s.workouts, shopping: s.shopping, journal: s.journal, advent: s.advent, rewards: s.rewards, redemptions: s.redemptions, sheetRows: s.sheetRows, sheetSync: s.sheetSync, face: s.face })),
  );
  return useMemo(() => dataOf(d as never), [d]);
}

export function Screen({ children, scene, heroHeight = 330, hero, back, tabs = true }: { children: React.ReactNode; scene: SceneName | 'plaza'; heroHeight?: number; hero?: React.ReactNode; back?: boolean; tabs?: boolean }) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <ScrollView contentContainerStyle={{ paddingBottom: (tabs ? TAB_BAR_SPACE : 40) + insets.bottom }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View>
          <Scene name={scene} height={heroHeight} />
          <View style={[StyleSheet.absoluteFill, { paddingTop: insets.top + S.sm, paddingHorizontal: S.lg, justifyContent: 'flex-end', paddingBottom: S.lg }]}>
            {back && (
              <View style={{ position: 'absolute', top: insets.top + 6, left: S.sm }}>
                <IconBtn name="back" label="Retour" size={24} onPress={() => nav.goBack()} style={styles.back} />
              </View>
            )}
            {hero}
          </View>
        </View>
        <View style={{ paddingHorizontal: S.md, marginTop: -S.sm }}>{children}</View>
      </ScrollView>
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
  back: { backgroundColor: 'rgba(6,9,19,0.5)', borderRadius: 999, padding: 8 },
});
