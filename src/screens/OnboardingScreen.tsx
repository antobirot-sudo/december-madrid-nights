import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, DISPLAY_SCALE, F, IS_DARK, S, photo } from '../theme';
import { Btn, Field, Glass, T } from '../components/ui';
import { useStore } from '../store';
import { NOTIF_SUPPORTED, requestPermission } from '../lib/notifications';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const setSettings = useStore((s) => s.setSettings);
  const [name, setName] = useState(useStore.getState().settings.name ?? '');
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Image source={photo(0).sharp} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient colors={IS_DARK ? ['rgba(14,23,33,0.2)', 'rgba(14,23,33,0.95)'] : ['rgba(242,236,228,0.1)', 'rgba(242,236,228,0.97)']} locations={[0.2, 0.75]} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingHorizontal: S.lg, paddingBottom: insets.bottom + S.lg }}>
        <Text style={styles.brand}>NIVAL</Text>
        <T v="italic" style={{ marginBottom: S.lg }}>Train. Recover. Evolve.</T>
        <Glass strong>
          <T v="h3">Comment t’appelles-tu ?</T>
          <Field value={name} onChangeText={setName} placeholder="Prénom" style={{ marginTop: 10 }} />
          <Btn label="Entrer" style={{ marginTop: S.md }} disabled={!name.trim()} onPress={async () => { if (NOTIF_SUPPORTED) await requestPermission().catch(() => {}); setSettings({ onboarded: true, name: name.trim() }); }} />
        </Glass>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { fontFamily: F.display, fontSize: 64 * DISPLAY_SCALE, letterSpacing: 6, color: C.text },
});
