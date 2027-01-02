/* Première ouverture : trois écrans. Aucun compte, rien n’est envoyé. */
import React, { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Canvas, Image, useImage } from '@shopify/react-native-skia';
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, S, ToneContext } from '../theme';
import { ease, isReduced, setReduced } from '../motion';
import { Landscape } from '../art/Landscape';
import { CYCLIST, SCENES } from '../art/scenes';
import { useStore } from '../store';
import { haptic, setHaptics } from '../lib/haptics';
import { requestPermission } from '../lib/notifications';
import { Button, Field, IconButton, Item, Row, Segmented, T, Toggle } from '../ui/base';
import { GlassContext, GlassTarget } from '../ui/Liquid';
import { Rise, useData, usePalette } from '../ui/Screen';
import { RoutineEditor } from './FaceScreen';
import { FavSports } from './SettingsScreen';

/** Le cycliste suit la courbe de la route, lentement, puis s’arrête. */
function Cyclist({ width, lineY }: { width: number; lineY: number }) {
  const img = useImage(CYCLIST), k = (width / 941) * 1.05, t = useSharedValue(isReduced() ? 1 : 0), on = useSharedValue(0);
  useEffect(() => { if (!img) return; on.value = withDelay(500, withTiming(1, { duration: 700 })); if (!isReduced()) t.value = withDelay(500, withTiming(1, { duration: 15000, easing: Easing.out(Easing.sin) })); }, [img, t, on]);
  const pos = useDerivedValue(() => { const u = t.value, x = 560 + 175 * u, y = 1097 + 6 * u + 26 * u * u, w = 46 + 22 * u; return { x: width / 2 + (x - 470) * k - (w * k) / 2, y: lineY + (y - SCENES.welcome.line * 1672) * k - w * k * 0.67, w: w * k }; });
  const x = useDerivedValue(() => pos.value.x), y = useDerivedValue(() => pos.value.y), w = useDerivedValue(() => pos.value.w), h = useDerivedValue(() => pos.value.w * 0.67);
  return <Canvas pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height: lineY + 300 }}>{img && <Image image={img} x={x} y={y} width={w} height={h} fit="contain" opacity={on} />}</Canvas>;
}

export default function OnboardingScreen() {
  const d = useData(), st = d.settings, set = useStore((s) => s.setSettings), { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), [step, setStep] = useState(0), [name, setName] = useState(st.name ?? ''), [leaving, setLeaving] = useState(false), again = d.workouts.length > 0;
  const tone = usePalette(step === 2 ? 'aube' : 'glacier'), zoom = useSharedValue(0), out = useSharedValue(0), fade = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ scale: 1 + out.value * 0.05 }] }));
  useEffect(() => { const s = BackHandler.addEventListener('hardwareBackPress', () => { if (step > 0) { setStep(step - 1); return true; } return false; }); return () => s.remove(); }, [step]);
  const finish = () => { if (leaving) return; setLeaving(true); haptic.success(); out.value = ease(1, 320); setTimeout(() => set({ onboarded: true, signalIntro: true, name: name.trim() || st.name }), isReduced() ? 0 : 330); };
  const next = () => { haptic.light(); if (step === 1) set({ name: name.trim() }); if (step === 2) finish(); else setStep(step + 1); }, line = height * (step === 0 ? 0.44 : 0.3);
  return (
    <ToneContext.Provider value={tone}><GlassContext.Provider value="welcome">
      <Animated.View style={[{ flex: 1, backgroundColor: tone.bg }, fade]}>
        <GlassTarget name="welcome" pointerEvents="none" style={StyleSheet.absoluteFill}><View style={[StyleSheet.absoluteFill, { backgroundColor: tone.bg }]} /><Landscape key={step} scene={step === 0 ? 'welcome' : step === 1 ? 'journal' : 'face'} width={width} height={step === 0 ? height : height * 0.7} lineY={line} bg={tone.bg} soft={step === 0 ? 0 : 0.42} fadeFrom={step === 0 ? 0.72 : 0.35} zoom={zoom} /></GlassTarget>
        {step === 0 && <Cyclist width={width} lineY={line} />}
        {step === 0 ? (
          <View style={{ flex: 1, paddingTop: insets.top + 26, paddingBottom: insets.bottom + 14, paddingHorizontal: S.edge }}>
            <Rise delay={250}><T accessibilityLabel="NIVAL" style={{ fontFamily: F.medium, fontSize: 19, lineHeight: 28, letterSpacing: 8 }}>NIVAL</T><T v="title" accessibilityRole="header" style={{ fontSize: 38, lineHeight: 45, letterSpacing: -1.2, marginTop: 26 }}>Bienvenue{'\n'}sur NIVAL</T><T v="sub" style={{ marginTop: 8 }}>Ton sport, ta santé, tes performances.</T></Rise>
            <View style={{ flex: 1 }} />
            <Rise delay={650}><Button label={again ? 'Continuer' : 'Commencer'} onPress={next} /><View style={{ height: 50, justifyContent: 'center' }}>{again ? <Button kind="plain" height={48} label="Passer" onPress={finish} /> : <T v="small" style={{ textAlign: 'center' }}>Sans compte, tout reste sur ton téléphone.</T>}</View></Rise>
          </View>
        ) : (
          <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, paddingTop: insets.top + 6, paddingBottom: insets.bottom + 16 }}>
            <Row style={{ height: 52, paddingHorizontal: S.edge, justifyContent: 'space-between' }}><IconButton name="back" label="Étape précédente" icon={21} onPress={() => setStep(step - 1)} /><Row style={{ gap: 6 }}>{[1, 2].map((i) => <View key={i} style={{ width: i === step ? 22 : 6, height: 6, borderRadius: 6, backgroundColor: i <= step ? C.night : 'rgba(23,25,29,0.2)' }} />)}</Row><View style={{ width: 44 }} /></Row>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: S.edge, paddingBottom: 24 }}><Rise key={step}>
              <T v="title" accessibilityRole="header" style={{ marginTop: 10 }}>{step === 1 ? 'Faisons connaissance' : 'À ton rythme'}</T><T v="sub" style={{ marginTop: 2, marginBottom: 20 }}>{step === 1 ? 'Tout se modifie plus tard.' : 'Routines, rappels et sensations.'}</T>
              {step === 1 ? <>
                <Field value={name} onChangeText={setName} placeholder="Ton prénom" maxLength={24} accessibilityLabel="Ton prénom" returnKeyType="done" />
                <T v="day" style={{ marginTop: 24, marginBottom: 10 }}>Sports favoris</T><FavSports />
                <T v="day" style={{ marginTop: 24, marginBottom: 10 }}>La semaine commence le</T><Segmented value={st.weekStart ?? 0} onChange={(weekStart) => set({ weekStart: weekStart as 0 | 6 })} options={[{ key: 0, label: 'Lundi' }, { key: 6, label: 'Dimanche' }]} />
              </> : <>
                <T v="day">Routine visage</T><View style={{ marginTop: -18 }}><RoutineEditor /></View>
                <T v="day" style={{ marginTop: 24 }}>Préférences</T>
                <Item title="Me rappeler de noter mon sport" sub="À 20:30, seulement si rien n’est noté" right={<Toggle value={!!st.sessionReminder} label="Rappel du sport" onChange={async (v) => { set({ sessionReminder: v }); if (v) await requestPermission().catch(() => {}); }} />} />
                <Item title="Vibrations" right={<Toggle value={st.haptics !== false} label="Vibrations" onChange={(v) => { setHaptics(v); set({ haptics: v }); if (v) haptic.success(); }} />} />
                <Item title="Réduire les animations" right={<Toggle value={!!st.reduceMotion} label="Réduire les animations" onChange={(v) => { setReduced(v); set({ reduceMotion: v }); }} />} last />
                <T v="day" style={{ marginTop: 20, marginBottom: 10 }}>Ambiance visuelle</T><Segmented value={st.mood ?? 'auto'} onChange={(mood) => set({ mood })} options={[{ key: 'auto', label: 'Selon l’écran' }, { key: 'glacier', label: 'Glacier' }, { key: 'aube', label: 'Aube' }]} />
              </>}
            </Rise></ScrollView>
            <View style={{ paddingHorizontal: S.edge, paddingTop: 8 }}><Button label={step === 2 ? 'Entrer dans NIVAL' : 'Continuer'} disabled={step === 1 && !name.trim()} onPress={next} /></View>
          </KeyboardAvoidingView>
        )}
      </Animated.View>
    </GlassContext.Provider></ToneContext.Provider>
  );
}
