import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
  Stats: { icon: 'chart', label: 'Stats' },
};

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(state.index)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: state.index, damping: 17, stiffness: 190, mass: 0.8, useNativeDriver: true }).start();
  }, [state.index, x]);
  const n = state.routes.length;
  const item = w ? (w - 12) / n : 0;

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <View style={styles.bar} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {Platform.OS !== 'android' && <BlurView intensity={45} tint="dark" style={StyleSheet.absoluteFill} />}
        {item > 0 && (
          <Animated.View style={[styles.bubble, { width: item, transform: [{ translateX: x.interpolate({ inputRange: [0, n - 1], outputRange: [0, item * (n - 1)] }) }] }]} />
        )}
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
              <Icon name={m.icon} size={22} color={on ? C.champagne : C.ivory70} stroke={on ? 2 : 1.6} />
              <Text style={[styles.label, { color: on ? C.champagne : C.ivory70 }]} numberOfLines={1}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14 },
  bar: { flexDirection: 'row', borderRadius: 999, overflow: 'hidden', backgroundColor: Platform.OS === 'android' ? 'rgba(28,28,32,0.96)' : 'rgba(28,28,32,0.6)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.12)', padding: 6 },
  bubble: { position: 'absolute', top: 6, bottom: 6, left: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.13)' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 8 },
  label: { fontFamily: F.semi, fontSize: 10.5, letterSpacing: -0.1 },
});
