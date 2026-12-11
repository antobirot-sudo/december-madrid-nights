import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { C, F } from '../theme';
import { Icon } from './Icon';

/* Petite célébration premium : un médaillon qui éclot, un halo, un titre. Disparaît seule. */
export function Celebrate({ show, icon = 'check', title, sub, onDone }: { show: boolean; icon?: string; title: string; sub?: string; onDone: () => void }) {
  const a = useRef(new Animated.Value(0)).current;
  const halo = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!show) return;
    a.setValue(0);
    halo.setValue(0);
    Animated.parallel([
      Animated.spring(a, { toValue: 1, damping: 11, stiffness: 170, mass: 0.8, useNativeDriver: true }),
      Animated.timing(halo, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => Animated.timing(a, { toValue: 0, duration: 260, useNativeDriver: true }).start(onDone), 1500);
    return () => clearTimeout(t);
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wrap]}>
      <Animated.View style={[styles.halo, { opacity: halo.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.5, 0] }), transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.4] }) }] }]} />
      <Animated.View style={{ alignItems: 'center', backgroundColor: C.sheet, borderRadius: 30, paddingVertical: 26, paddingHorizontal: 30, borderWidth: 1, borderColor: C.border, opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        <View style={styles.medal}><Icon name={icon} size={38} color={C.onAccent} stroke={2.2} /></View>
        <Text style={styles.title}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  halo: { position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 2, borderColor: C.accent },
  medal: { width: 92, height: 92, borderRadius: 46, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  title: { fontFamily: F.display, fontSize: 30, color: C.text, marginTop: 16, textAlign: 'center' },
  sub: { fontFamily: F.semi, fontSize: 14, color: C.text2, marginTop: 4, textAlign: 'center', maxWidth: 240 },
});
