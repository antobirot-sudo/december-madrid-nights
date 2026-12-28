import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { C, F } from '../theme';
import { Icon } from './Icon';
import { haptic } from '../lib/haptics';

interface Msg { id: number; text: string; undo?: () => void; bad?: boolean }
const useToast = create<{ m: Msg | null }>()(() => ({ m: null }));
let n = 0;
/** Confirmation brève en haut d’écran, avec annulation possible. */
export const toast = (text: string, undo?: () => void, bad?: boolean) => { if (bad) haptic.error(); useToast.setState({ m: { id: ++n, text, undo, bad } }); };

export function ToastHost() {
  const m = useToast((s) => s.m);
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current;
  const hide = () => Animated.timing(a, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => finished && useToast.setState({ m: null }));
  useEffect(() => { if (!m) return; a.setValue(0); Animated.spring(a, { toValue: 1, damping: 17, stiffness: 240, mass: 0.7, useNativeDriver: true }).start(); const t = setTimeout(hide, m.undo ? 5200 : 2600); return () => clearTimeout(t); }, [m?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return null;
  return (
    <Animated.View accessibilityLiveRegion="polite" style={[styles.box, { top: insets.top + 6, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-26, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}>
      <Icon name={m.bad ? 'close' : 'check'} size={17} color={m.bad ? C.bad : C.good} stroke={2.2} />
      <Text style={styles.txt} numberOfLines={2}>{m.text}</Text>
      {m.undo && <Pressable accessibilityRole="button" accessibilityLabel="Annuler" hitSlop={12} onPress={() => { haptic.confirm(); m.undo?.(); hide(); }}><Text style={styles.undo}>Annuler</Text></Pressable>}
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  box: { position: 'absolute', alignSelf: 'center', maxWidth: '90%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, minHeight: 48, paddingVertical: 8, borderRadius: 26, backgroundColor: 'rgba(26,23,36,0.97)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  txt: { fontFamily: F.semi, fontSize: 14.5, color: C.text, flexShrink: 1 },
  undo: { fontFamily: F.bold, fontSize: 14.5, color: '#DCC0FF', paddingLeft: 6 },
});
