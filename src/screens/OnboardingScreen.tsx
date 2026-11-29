import React, { useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, S } from '../theme';
import { Scene } from '../components/Scene';
import { Btn, Field, Glass, Row, SettingRow, T, TimePill, TimeSheet } from '../components/ui';
import { ModePicker } from '../components/sheets';
import { useStore } from '../store';
import { NOTIF_SUPPORTED, requestPermission } from '../lib/notifications';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const st = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const [step, setStep] = useState(0);
  const [pick, setPick] = useState<null | 'schoolStart' | 'schoolEnd'>(null);
  const fade = useRef(new Animated.Value(1)).current;

  const go = (n: number) => {
    Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true, easing: Easing.out(Easing.quad) }).start(() => {
      setStep(n);
      Animated.timing(fade, { toValue: 1, duration: 360, useNativeDriver: true, easing: Easing.out(Easing.cubic) }).start();
    });
  };

  const scenes = ['evening', 'dawn', 'night'] as const;

  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <View style={StyleSheet.absoluteFill}>
        <Scene name={scenes[step]} height={1000} />
      </View>
      <Animated.View style={{ flex: 1, opacity: fade, paddingTop: insets.top + S.xl, paddingBottom: insets.bottom + S.lg, paddingHorizontal: S.lg, justifyContent: 'flex-end' }}>
        {step === 0 && (
          <>
            <T v="eyebrow">Madrid · Avent</T>
            <T v="display" style={{ fontSize: 56, lineHeight: 58, marginTop: 10 }}>December</T>
            <T v="italic" style={{ fontSize: 26, marginTop: 2 }}>Madrid Nights</T>
            <T v="body" style={{ marginTop: S.md, maxWidth: 320 }}>Tes routines, ton sport, ton sommeil et tes journées, réunis pour un mois de décembre solide et lumineux.</T>
            <Btn label="Commencer" style={{ marginTop: S.xl }} onPress={() => go(1)} />
          </>
        )}
        {step === 1 && (
          <Glass blur strong>
            <T v="eyebrow">1 / 2 · Toi</T>
            <T v="title" style={{ marginTop: 8 }}>Comment t’appelles-tu ?</T>
            <Field value={st.name} onChangeText={(t) => setSettings({ name: t })} placeholder="Prénom" style={{ marginTop: S.md }} autoFocus />
            <T v="eyebrow" style={{ marginTop: S.lg }}>Horaires du lycée</T>
            <SettingRow label="Début des cours" right={<TimePill value={st.schoolStart} onPress={() => setPick('schoolStart')} />} />
            <SettingRow label="Fin des cours" right={<TimePill value={st.schoolEnd} onPress={() => setPick('schoolEnd')} />} />
            <T v="small">Aucune notification sur ce créneau.</T>
            <Btn label="Continuer" disabled={!st.name.trim()} style={{ marginTop: S.lg }} onPress={() => go(2)} />
          </Glass>
        )}
        {step === 2 && (
          <Glass blur strong>
            <T v="eyebrow">2 / 2 · Ton mois</T>
            <T v="title" style={{ marginTop: 8, marginBottom: S.md }}>Quel rythme pour commencer ?</T>
            <ModePicker />
            <Row style={{ gap: 10, marginTop: S.lg }}>
              <Btn
                label={NOTIF_SUPPORTED ? 'Activer les rappels' : 'Entrer'}
                icon={NOTIF_SUPPORTED ? 'bell' : undefined}
                style={{ flex: 1 }}
                onPress={async () => {
                  if (NOTIF_SUPPORTED) await requestPermission();
                  setSettings({ onboarded: true, name: st.name.trim() });
                }}
              />
            </Row>
            {NOTIF_SUPPORTED && <Btn small kind="ghost" label="Plus tard" style={{ marginTop: S.sm }} onPress={() => setSettings({ onboarded: true, name: st.name.trim() })} />}
          </Glass>
        )}
      </Animated.View>
      <TimeSheet visible={!!pick} value={pick ? st[pick] : '08:00'} onClose={() => setPick(null)} onPick={(t) => pick && setSettings({ [pick]: t })} />
    </View>
  );
}
