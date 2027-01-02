/* Capsule dynamique : naît derrière la caméra frontale, annonce un événement important, puis s’y replie.
   Elle vit dans l’application : aucune permission, aucune superposition sur les autres applis. */
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { C, F } from '../theme';
import { MS, ease } from '../motion';
import { haptic } from '../lib/haptics';
import { Icon } from './Icon';

interface Note { id: number; icon: string; text: string; undo?: () => void; ms: number }
const useNote = create<{ note: Note | null }>(() => ({ note: null }));
let n = 0;
type Kind = 'success' | 'double' | 'error' | 'light' | 'remove';
/** `undo` : la capsule reste plus longtemps et propose d’annuler. */
export function island(text: string, o: { icon?: string; undo?: () => void; feel?: Kind } = {}) {
  haptic[o.feel ?? 'success']();
  AccessibilityInfo.announceForAccessibility?.(text);
  useNote.setState({ note: { id: ++n, icon: o.icon ?? 'check', text, undo: o.undo, ms: o.undo ? 4200 : o.feel === 'error' ? 3200 : 1600 } });
}
const REST = 12, H = 38;
export function Island() {
  const note = useNote((s) => s.note), insets = useSafeAreaInsets(), { width } = useWindowDimensions();
  const [shown, setShown] = useState<Note | null>(null), [wide, setWide] = useState(200);
  const t = useSharedValue(0), inner = useSharedValue(0);
  useEffect(() => {
    if (!note) return;
    setShown(note); t.value = ease(1, MS.island); inner.value = ease(1, MS.island + 120);
    const close = setTimeout(() => { inner.value = ease(0, 140); t.value = ease(0, MS.island); }, note.ms + MS.island);
    const end = setTimeout(() => { useNote.setState((s) => (s.note?.id === note.id ? { note: null } : s)); setShown(null); }, note.ms + MS.island * 2 + 60);
    return () => { clearTimeout(close); clearTimeout(end); };
  }, [note, t, inner]);
  const camera = Math.max(insets.top / 2, 14), top = Math.max(6, camera - H / 2);
  const box = useAnimatedStyle(() => ({ width: interpolate(t.value, [0, 1], [REST, wide]), height: interpolate(t.value, [0, 1], [REST, H]), top: interpolate(t.value, [0, 1], [camera - REST / 2, top]), opacity: t.value > 0.001 ? 1 : 0 }), [wide, camera, top]);
  const body = useAnimatedStyle(() => ({ opacity: interpolate(inner.value, [0, 0.45, 1], [0, 0, 1]), transform: [{ scale: interpolate(inner.value, [0, 1], [0.86, 1]) }] }));
  if (!shown) return null;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { alignItems: 'center', zIndex: 50 }]}>
      {/* mesure invisible : la capsule s’ouvre exactement à la largeur du texte */}
      <View pointerEvents="none" style={{ position: 'absolute', top: -100, left: 0, width: 1000, flexDirection: 'row', opacity: 0 }}><View onLayout={(e) => setWide(Math.min(width - 32, Math.ceil(e.nativeEvent.layout.width) + 2))}><Content n={shown} free /></View></View>
      <Animated.View style={[{ position: 'absolute', borderRadius: H, backgroundColor: '#02070F', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, box]}>
        <Animated.View style={[{ width: wide }, body]}><Content n={shown} onUndo={() => { shown.undo?.(); haptic.light(); inner.value = ease(0, 140); t.value = ease(0, MS.island); }} /></Animated.View>
      </Animated.View>
    </View>
  );
}
function Content({ n: x, onUndo, free }: { n: Note; onUndo?: () => void; free?: boolean }) {
  return (
    <View style={{ height: H, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 15, paddingRight: x.undo ? 6 : 18 }}>
      <Icon name={x.icon} size={18} color={C.white} stroke={2} />
      <Text numberOfLines={free ? undefined : 1} style={{ fontFamily: F.medium, fontSize: 14.5, color: C.white, flexShrink: free ? 0 : 1 }}>{x.text}</Text>
      {x.undo && <Pressable onPress={onUndo} accessibilityRole="button" accessibilityLabel="Annuler la dernière action" hitSlop={12} style={{ height: 28, paddingHorizontal: 12, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', justifyContent: 'center' }}><Text style={{ fontFamily: F.title, fontSize: 13, color: '#BFE0F8' }}>Annuler</Text></Pressable>}
    </View>
  );
}
