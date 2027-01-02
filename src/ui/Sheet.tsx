/* Fiche qui monte du bas : se ferme en tirant, en touchant le fond ou avec Retour. */
import React, { useCallback, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { C, S, SHADOW } from '../theme';
import { MS, SPRING, ease, spring } from '../motion';
import { Button, IconButton, Row, T } from './base';
import { GlassContext } from './Liquid';

export function Sheet({ visible, onClose, title, sub, children, footer }: { visible: boolean; onClose: () => void; title?: string; sub?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const [shown, setShown] = useState(visible), { height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const y = useSharedValue(height), h = useSharedValue(height);
  const hide = useCallback(() => setShown(false), []);
  useEffect(() => {
    if (visible) { setShown(true); y.value = ease(0, MS.sheet); }
    else if (shown) { Keyboard.dismiss(); y.value = ease(h.value, MS.tab, (ok) => { 'worklet'; if (ok) scheduleOnRN(hide); }); }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (e) => { 'worklet'; y.value = e.translationY > 0 ? e.translationY : e.translationY * 0.12; },
    onDeactivate: (e) => { 'worklet'; if (e.translationY > h.value * 0.32 || e.velocityY > 900) scheduleOnRN(onClose); else y.value = spring(0, SPRING.smooth, e.velocityY); },
  });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const back = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - y.value / Math.max(1, h.value)) }));
  if (!shown) return null;
  return (
    <GlassContext.Provider value={null}><Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(9, 28, 51, 0.26)' }, back]}><Pressable accessibilityLabel="Fermer" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
          <Animated.View onLayout={(e) => { h.value = e.nativeEvent.layout.height; }} style={[{ backgroundColor: C.bg, borderTopLeftRadius: 34, borderTopRightRadius: 34, maxHeight: height - insets.top - 20, paddingBottom: insets.bottom + 16, boxShadow: SHADOW.sheet }, panel]}>
            <GestureDetector gesture={pan}>
              <View style={{ paddingTop: 10, paddingHorizontal: S.edge, paddingBottom: 6 }}>
                <View style={{ alignSelf: 'center', width: 38, height: 4, borderRadius: 4, backgroundColor: C.mist, marginBottom: 12 }} />
                {title ? <Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T v="title" style={{ fontSize: 23, lineHeight: 30 }}>{title}</T>{sub ? <T v="small" style={{ marginTop: 2 }}>{sub}</T> : null}</View><IconButton name="close" label="Fermer la fiche" size={40} icon={18} onPress={onClose} /></Row> : null}
              </View>
            </GestureDetector>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: S.edge, paddingTop: 8, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>
            {footer ? <View style={{ paddingHorizontal: S.edge, paddingTop: 10 }}>{footer}</View> : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal></GlassContext.Provider>
  );
}
/** Demande de confirmation pour ce qui ne s’annule pas. */
export function Confirm({ visible, title, text, action, onConfirm, onClose }: { visible: boolean; title: string; text: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return <Sheet visible={visible} onClose={onClose} title={title} footer={<View style={{ gap: 8 }}><Button label={action} onPress={onConfirm} /><Button label="Annuler" kind="plain" height={48} onPress={onClose} /></View>}><T style={{ color: C.second }}>{text}</T></Sheet>;
}
