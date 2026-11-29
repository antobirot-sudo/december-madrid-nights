import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { C, S, TAB_BAR_SPACE } from '../theme';
import { Scene } from './Scene';
import { IconBtn, T } from './ui';
import { SceneName } from '../types';
import { dataOf, useStore } from '../store';
import { AppData } from '../lib/logic';

export function useData(): AppData {
  const d = useStore(
    useShallow((s) => ({ settings: s.settings, modes: s.modes, sessions: s.sessions, habits: s.habits, logs: s.logs, workouts: s.workouts, shopping: s.shopping, journal: s.journal, advent: s.advent, rewards: s.rewards, redemptions: s.redemptions })),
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

const styles = StyleSheet.create({
  back: { backgroundColor: 'rgba(6,9,19,0.5)', borderRadius: 999, padding: 8 },
});
