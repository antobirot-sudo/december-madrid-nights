import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { C, F } from '../theme';
import { Icon } from './Icon';
import { tap } from './ui';

const META: Record<string, { icon: string; label: string }> = {
  Today: { icon: 'today', label: 'Aujourd’hui' },
  Routines: { icon: 'routines', label: 'Routines' },
  Sport: { icon: 'sport', label: 'Sport' },
  Habits: { icon: 'habits', label: 'Habitudes' },
  Profile: { icon: 'profile', label: 'Profil' },
};

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {Platform.OS !== 'android' && <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />}
        {state.routes.map((r, i) => {
          const on = state.index === i;
          const m = META[r.name];
          return (
            <Pressable
              key={r.key}
              onPress={() => {
                tap();
                const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
                if (!on && !e.defaultPrevented) navigation.navigate(r.name);
              }}
              style={styles.item}
              accessibilityRole="button"
              accessibilityLabel={m.label}
            >
              <View style={[styles.iconWrap, on && styles.iconOn]}>
                <Icon name={m.icon} size={21} color={on ? C.ink : C.ivory50} stroke={on ? 1.9 : 1.6} />
              </View>
              <Text style={[styles.label, { color: on ? C.champagne : C.ivory50 }]} numberOfLines={1}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12 },
  bar: { flexDirection: 'row', borderRadius: 28, overflow: 'hidden', backgroundColor: Platform.OS === 'android' ? 'rgba(8,11,24,0.96)' : 'rgba(8,11,24,0.55)', borderWidth: 1, borderColor: C.glassBorder, paddingVertical: 8 },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  iconWrap: { width: 42, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: C.champagne },
  label: { fontFamily: F.semi, fontSize: 10 },
});
