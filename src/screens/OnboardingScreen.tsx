/* Première ouverture : huit étapes courtes, presque toutes facultatives. Rien n’est envoyé, aucun compte. */
import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { Canvas } from '@shopify/react-native-skia';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, S } from '../theme';
import { ease, isReduced, setReduced } from '../motion';
import { useStore } from '../store';
import { dur, favContainer } from '../lib/format';
import { nightLength } from '../lib/dial';
import { fromMin, toMin } from '../lib/time';
import { haptic, setHaptics } from '../lib/haptics';
import { Morph, N_LINES, along } from '../instruments/Dots';
import { SleepDial } from '../instruments/SleepDial';
import { Ring, geometry } from '../instruments/parts';
import { Button, Field, IconButton, Item, Press, Row, T, Toggle } from '../ui/base';
import { Roll } from '../ui/Digits';
import { Rise, useData } from '../ui/Screen';
import { RoutineEditor } from './FaceScreen';
import { FavSports, PickerChoice } from './SettingsScreen';

/** Points dispersés sur un anneau, puis rassemblés en monogramme. */
export function LogoDots({ size, run = true }: { size: number; run?: boolean }) {
  const t = useSharedValue(isReduced() ? 1 : 0), reveal = useSharedValue(0), g = useMemo(() => geometry(size), [size]);
  useEffect(() => { if (!run) return; reveal.value = ease(1, 900); t.value = withDelay(260, withTiming(1, { duration: isReduced() ? 1 : 1500, easing: Easing.inOut(Easing.quad) })); }, [run, t, reveal]);
  const [from, to, bead0, bead1] = useMemo(() => {
    const h = size * 0.3, w = h * 1.02, x0 = size / 2 - (w * 0.78) / 2, y0 = size / 2 - h / 2, n = [26, 32, 19];
    const b = N_LINES.flatMap((l, i) => along(l.map(([x, y]) => [x0 + x * w, y0 + y * h] as [number, number]), n[i])), c = size / 2;
    const a = b.map((_, i) => { const k = (i * 2.399963) % (Math.PI * 2); return [c + Math.sin(k) * g.R, c - Math.cos(k) * g.R] as [number, number]; });
    return [a, b, [[c, c - g.R]] as [number, number][], [[x0 + 0.78 * w, y0 + 0.01 * h]] as [number, number][]];
  }, [size, g]);
  return <Canvas style={{ width: size, height: size }}><Ring g={g} reveal={reveal} dim={0.75} /><Morph from={from} to={to} t={t} size={size * 0.0165} color={C.ink} stagger={0.45} /><Morph from={bead0} to={bead1} t={t} size={size * 0.042} color={C.blue} stagger={0} /></Canvas>;
}

const LAST = 7;
export default function OnboardingScreen() {
  const d = useData(), st = d.settings, set = useStore((s) => s.setSettings), { width } = useWindowDimensions(), insets = useSafeAreaInsets(), [step, setStep] = useState(0), [name, setName] = useState(st.name ?? ''), [leaving, setLeaving] = useState(false);
  const bed = useSharedValue(toMin(st.bedGoal ?? '22:30')), wake = useSharedValue(toMin(st.wakeGoal ?? '07:00')), [sleep, setSleep] = useState({ b: bed.value, w: wake.value }), again = d.workouts.length > 0, fav = favContainer(d);
  useEffect(() => { const s = BackHandler.addEventListener('hardwareBackPress', () => { if (step > 0) { setStep(step - 1); return true; } return false; }); return () => s.remove(); }, [step]);
  const out = useSharedValue(0), fade = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ scale: 1 + out.value * 0.04 }] }));
  const finish = () => { if (leaving) return; setLeaving(true); haptic.success(); out.value = ease(1, 320); setTimeout(() => set({ onboarded: true, signalIntro: true, name: name.trim() || st.name }), isReduced() ? 0 : 330); };
  const next = () => { haptic.light(); if (step === 1) set({ name: name.trim() }); if (step === 3) set({ bedGoal: fromMin(sleep.b), wakeGoal: fromMin(sleep.w) }); if (step === LAST) finish(); else setStep(step + 1); };
  const W = [
    null,
    { t: 'Ton prénom', s: 'Pour te dire bonjour. Il reste sur ce téléphone.', c: <Field value={name} onChangeText={setName} placeholder="Ton prénom" maxLength={24} autoFocus={Platform.OS !== 'web'} accessibilityLabel="Ton prénom" returnKeyType="next" onSubmitEditing={() => name.trim() && next()} /> },
    { t: 'Tes sports', s: 'Choisis ceux que tu pratiques le plus. Ils passeront en tête de liste.', c: <FavSports /> },
    { t: 'Ton sommeil', s: 'Tes horaires habituels serviront de point de départ à chaque saisie.', c: <View style={{ alignItems: 'center' }}><SleepDial size={Math.min(width - 28, 344)} bed={bed} wake={wake} onEnd={(b, w) => setSleep({ b, w })}><View pointerEvents="none" style={{ alignItems: 'center', marginTop: -14 }}><T v="caps">Durée</T><Roll text={dur(nightLength(sleep.b, sleep.w))} size={46} /></View></SleepDial><T v="sub">{fromMin(sleep.b)} – {fromMin(sleep.w)}</T></View> },
    { t: 'Ton eau', s: 'Quel contenant utilises-tu le plus ? Un seul geste l’ajoutera.', c: <Row style={{ flexWrap: 'wrap', gap: 12 }}>{d.containers.map((c) => { const on = c.id === fav.id; return <Press key={c.id} onPress={() => { haptic.light(); set({ favContainer: c.id }); }} role="radio" state={{ checked: on }} label={`${c.label}, ${c.ml} millilitres`} style={{ width: '46%', flexGrow: 1, borderRadius: 24, backgroundColor: on ? C.night : C.ice, padding: 20 }}><T v="small" style={{ color: on ? C.mist : C.second }}>{c.label}</T><T v="num" style={{ color: on ? C.white : C.ink }}>{c.ml} ml</T></Press>; })}</Row> },
    { t: 'Ta routine visage', s: 'Garde les gestes que tu fais vraiment. Tout se modifie plus tard.', c: <RoutineEditor /> },
    { t: 'Ta façon de saisir', s: 'Essaie les deux, puis garde celle que tu préfères.', c: <PickerChoice value={st.picker ?? 'orbit'} onChange={(picker) => set({ picker })} /> },
    { t: 'Tes sensations', s: 'Tu pourras changer d’avis dans les réglages.', c: <View><Item title="Vibrations" sub="Un cran léger quand une valeur change" right={<Toggle value={st.haptics !== false} label="Vibrations" onChange={(v) => { setHaptics(v); set({ haptics: v }); if (v) haptic.success(); }} />} /><Item title="Réduire les animations" sub="Les valeurs changent sans mouvement" right={<Toggle value={!!st.reduceMotion} label="Réduire les animations" onChange={(v) => { setReduced(v); set({ reduceMotion: v }); }} />} last /></View> },
  ][step];
  const pad = { flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 18 };
  if (!W) return (
    <Animated.View style={[pad, { paddingHorizontal: S.edge }, fade]}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><LogoDots size={Math.min(width - 50, 330)} /><Rise delay={1350}><T accessibilityLabel="NIVAL" style={{ fontFamily: F.title, fontSize: 25, lineHeight: 34, letterSpacing: 9, textAlign: 'center', marginTop: 22, marginLeft: 9 }}>NIVAL</T><T v="sub" style={{ textAlign: 'center', marginTop: 6 }}>Ton sport. Ta santé. Ton évolution.</T></Rise></View>
      <Rise delay={1550}><Button label={again ? 'Continuer' : 'Commencer'} onPress={next} /><View style={{ height: 50, justifyContent: 'center' }}>{again ? <Button kind="plain" height={48} label="Passer" onPress={finish} /> : <T v="small" style={{ textAlign: 'center' }}>Sans compte. Tes données restent ici.</T>}</View></Rise>
    </Animated.View>
  );
  return (
    <Animated.View style={[pad, fade]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
        <Row style={{ height: 52, paddingHorizontal: S.edge - 8, justifyContent: 'space-between' }}><IconButton name="back" label="Étape précédente" bg="transparent" icon={24} onPress={() => setStep(step - 1)} /><Row style={{ gap: 6 }}>{Array.from({ length: LAST }, (_, i) => <View key={i} style={{ width: i + 1 === step ? 20 : 6, height: 6, borderRadius: 6, backgroundColor: i + 1 === step ? C.blue : i + 1 < step ? C.steel : C.mist }} />)}</Row>{step > 1 && step < LAST ? <Press onPress={next} label="Passer cette étape" hitSlop={10} style={{ paddingHorizontal: 8, height: 40, justifyContent: 'center', borderRadius: 12 }}><T v="small">Passer</T></Press> : <View style={{ width: 44 }} />}</Row>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: S.edge, paddingBottom: 24 }}><Rise key={step}><T v="title" accessibilityRole="header" style={{ marginTop: 10 }}>{W.t}</T><T v="sub" style={{ marginTop: 4, marginBottom: 22, fontSize: 16 }}>{W.s}</T>{W.c}</Rise></ScrollView>
        <View style={{ paddingHorizontal: S.edge, paddingTop: 8 }}><Button label={step === LAST ? 'Entrer dans NIVAL' : 'Continuer'} disabled={step === 1 && !name.trim()} onPress={next} /></View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}
