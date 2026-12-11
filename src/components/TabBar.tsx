import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { C, F, IS_DARK } from '../theme';
import { Icon } from './Icon';
import { tap } from './ui';

const META: Record<string, { icon: string; label: string }> = {
  Home: { icon: 'home', label: 'Home' },
  Sport: { icon: 'dumbbell', label: 'Sport' },
  Progress: { icon: 'progress', label: 'Progress' },
  Health: { icon: 'heart', label: 'Health' },
  Advent: { icon: 'gift', label: 'Advent' },
};

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(state.index)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: state.index, damping: 18, stiffness: 200, mass: 0.8, useNativeDriver: true }).start();
  }, [state.index, x]);
  const n = state.routes.length;
  const item = w ? (w - 12) / n : 0;
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {Platform.OS === 'ios' && <BlurView intensity={50} tint={IS_DARK ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />}
        {item > 0 && <Animated.View style={[styles.bubble, { width: item, transform: [{ translateX: x.interpolate({ inputRange: [0, Math.max(1, n - 1)], outputRange: [0, item * Math.max(1, n - 1)] }) }] }]} />}
        {state.routes.map((r, i) => {
          const on = state.index === i;
          const m = META[r.name] ?? { icon: 'sparkle', label: r.name };
          const col = on ? (IS_DARK ? C.text : C.onAccent) : C.text2;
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
              <Icon name={m.icon} size={21} color={col} stroke={on ? 1.9 : 1.5} />
              <Text style={[styles.label, { color: col }]} numberOfLines={1}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  bar: { flexDirection: 'row', borderRadius: 30, overflow: 'hidden', backgroundColor: C.tabBar, borderWidth: IS_DARK ? StyleSheet.hairlineWidth : 1, borderColor: C.border, padding: 6 },
  bubble: { position: 'absolute', top: 6, bottom: 6, left: 6, borderRadius: 24, backgroundColor: IS_DARK ? 'rgba(189,210,230,0.18)' : C.accent },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 8 },
  label: { fontFamily: F.semi, fontSize: 10.5, letterSpacing: -0.1 },
});
