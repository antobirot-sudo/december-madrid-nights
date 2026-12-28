import React, { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, S, ToneName } from '../theme';
import { ToneProvider } from '../signal/tone';
import { engine } from '../signal/engine';
import type { SceneName } from '../signal/shapes';
import { Btn, Chip, Field, Glass, Row, SettingRow, Stepper, T, Toggle } from '../components/ui';
import { MultiChips } from '../components/forms';
import { SleepDial } from '../components/controls';
import { DEFAULT_CONTAINERS, useStore } from '../store';
import { NOTIF_SUPPORTED, requestPermission } from '../lib/notifications';
import { haptic, setHaptics } from '../lib/haptics';
import { uid } from '../lib/time';
import { ACTIVITIES } from './SportScreen';

const MARKS = [['Développé couché', 'kg', 'up'], ['Tractions', 'rép.', 'up'], ['Pompes', 'rép.', 'up'], ['Gainage', 's', 'up'], ['Course 5 km', 's', 'down'], ['Natation 100 m', 's', 'down']] as const;
/* Première ouverture : le noir, les points, le N, la montagne, puis quelques questions toutes facultatives. */
export default function OnboardingScreen() {
  const insets = useSafeAreaInsets(), s0 = useStore.getState(), set = useStore((s) => s.setSettings), st = useStore((s) => s.settings);
  const [step, setStep] = useState(-1), [name, setName] = useState(s0.settings.name ?? ''), [age, setAge] = useState(s0.settings.age ?? 15), [sports, setSports] = useState<string[]>(s0.settings.sports ?? []), [marks, setMarks] = useState<string[]>([]), [bed, setBed] = useState(s0.settings.bedGoal ?? '22:30'), [wake, setWake] = useState(s0.settings.wakeGoal ?? '07:15'), [cont, setCont] = useState<number[]>(s0.containers.map((c) => c.ml)), [prod, setProd] = useState<string[]>([]);
  const a = useRef(new Animated.Value(0)).current;
  const show = () => { a.setValue(0); Animated.spring(a, { toValue: 1, damping: 20, stiffness: 130, mass: 0.9, useNativeDriver: true }).start(); };
  const keep = s0.workouts.length > 0; // des données existent déjà : rien ne sera touché
  useEffect(() => { engine.navShow(false, true); engine.setFade(0, true); engine.setScene('calm', true); const t = [setTimeout(() => { engine.setFade(1); engine.setScene('logo'); }, 350), setTimeout(() => engine.setScene('home'), 2300), setTimeout(() => { setStep(0); show(); }, 2900)]; return () => t.forEach(clearTimeout); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = () => {
    const s = useStore.getState(), today = new Date().toISOString().slice(0, 10);
    for (const m of MARKS.filter((x) => marks.includes(x[0]))) if (!s.recordDefs.some((d) => d.name === m[0])) s.addRecordDef({ name: m[0], unit: m[1], better: m[2] });
    if (cont.length) s.setContainers([...s.containers.filter((c) => cont.includes(c.ml)), ...DEFAULT_CONTAINERS.filter((c) => cont.includes(c.ml) && !s.containers.some((x) => x.ml === c.ml))].sort((x, y) => x.ml - y.ml));
    for (const p of prod) if (!s.skin.products.some((x) => x.name === p)) s.saveSkinProduct({ id: uid(), name: p, slot: /SPF|solaire/i.test(p) ? 'am' : 'both', freq: 'Tous les jours', since: today });
    haptic.double(); set({ onboarded: true, name: name.trim() || 'Antony', age, ...(sports.length ? { sports } : {}), bedGoal: bed, wakeGoal: wake, signalIntro: true });
  };
  const pages: { scene: SceneName; tone: ToneName; title: string; sub: string; body: React.ReactNode; ok?: boolean }[] = [
    { scene: 'home', tone: 'home', title: keep ? `Content de te revoir${name ? `, ${name}` : ''}` : 'Bienvenue', sub: keep ? 'Toutes tes données sont là. Rien ne sera effacé.' : 'Deux minutes, et presque tout est facultatif.', ok: !!name.trim(), body: <><Field value={name} onChangeText={setName} placeholder="Ton prénom" /><SettingRow label="Âge" hint="Pour des conseils adaptés" right={<Stepper value={age} onChange={setAge} min={10} max={99} format={(n) => `${n} ans`} />} /></> },
    { scene: 'sport', tone: 'sport', title: 'Tes sports', sub: 'Ils passeront en premier quand tu notes une séance.', body: <MultiChips value={sports} options={ACTIVITIES} onChange={setSports} addLabel="Autre" /> },
    { scene: 'evo', tone: 'evo', title: 'Tes repères', sub: 'Quelques exercices à mesurer une fois par semaine.', body: <View style={st1.wrap}>{MARKS.map((m) => <Chip key={m[0]} label={m[0]} active={marks.includes(m[0]) || s0.recordDefs.some((d) => d.name === m[0])} onPress={() => setMarks((x) => (x.includes(m[0]) ? x.filter((y) => y !== m[0]) : [...x, m[0]]))} />)}</View> },
    { scene: 'moon', tone: 'health', title: 'Tes nuits', sub: 'Tes horaires habituels : ils préremplissent la saisie.', body: <SleepDial bed={bed} wake={wake} size={250} onChange={(b, w) => { setBed(b); setWake(w); }} /> },
    { scene: 'drop', tone: 'health', title: 'Eau et visage', sub: 'Tes contenants, et tes soins si tu en as.', body: <><View style={st1.wrap}>{DEFAULT_CONTAINERS.map((c) => <Chip key={c.ml} label={`${c.label} ${c.ml} ml`} active={cont.includes(c.ml)} onPress={() => setCont((x) => (x.includes(c.ml) ? x.filter((y) => y !== c.ml) : [...x, c.ml]))} />)}</View><View style={{ height: 16 }} /><MultiChips value={prod} options={['Nettoyant', 'Crème hydratante', 'Protection SPF']} onChange={setProd} addLabel="Autre produit" /></> },
    { scene: 'echo', tone: 'echo', title: 'À ta façon', sub: 'Tout se change ensuite dans ton profil.', body: <><SettingRow label="Vibrations" right={<Toggle value={st.haptics !== false} onChange={(v) => { setHaptics(v); set({ haptics: v }); }} />} /><SettingRow label="Mouvements réduits" right={<Toggle value={!!st.reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />} />{NOTIF_SUPPORTED && <SettingRow label="Notifications" hint="Minuteurs et rappels choisis" onPress={() => requestPermission().catch(() => {})} />}<T v="small" style={{ marginTop: 8 }}>Tes données restent sur ce téléphone. ECHO, l’assistant IA, est coupé : tu l’activeras plus tard, si tu veux.</T></> },
  ];
  const p = pages[Math.max(0, step)];
  const go = (n: number) => { haptic.tab(); setStep(n); engine.setScene(pages[n].scene); if (pages[n].scene === 'drop') engine.setLevel(0.55); show(); };
  if (step < 0) return <View style={{ flex: 1 }} />;
  return (
    <ToneProvider name={p.tone}><KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Animated.View style={{ paddingHorizontal: S.lg, paddingBottom: insets.bottom + 20, maxHeight: '80%', opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [34, 0] }) }] }}>
        <Text style={st1.t}>{p.title}</Text><T v="body" style={{ marginBottom: 16 }}>{p.sub}</T>
        <Glass strong style={{ flexShrink: 1, padding: 0 }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18 }} showsVerticalScrollIndicator={false}>{p.body}</ScrollView></Glass>
        <Row style={{ justifyContent: 'center', gap: 7, marginVertical: 16 }}>{pages.map((_, i) => <View key={i} style={[st1.dot, i === step && { width: 20, backgroundColor: C.text }]} />)}</Row>
        <Btn label={step === pages.length - 1 ? 'Commencer' : 'Continuer'} trailing="arrow" disabled={p.ok === false} onPress={() => (step === pages.length - 1 ? finish() : go(step + 1))} />
        <Row style={{ justifyContent: 'center', gap: 26, marginTop: 6 }}>{step > 0 && <Chip label="Retour" onPress={() => go(step - 1)} />}{p.ok !== false && step < pages.length - 1 && <Chip label="Passer le reste" onPress={finish} />}</Row>
      </Animated.View>
    </KeyboardAvoidingView></ToneProvider>
  );
}
const st1 = StyleSheet.create({ t: { fontFamily: F.display, fontSize: 34, color: C.text, letterSpacing: -0.7, marginBottom: 4 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.fillStrong } });
