import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { shareFile } from '../lib/files';
import { readState } from '../lib/db';
import { STORE_KEY } from '../store';
import { C } from '../theme';

/** Écran de secours : explique, laisse réessayer, et permet toujours de sortir ses données. */
export function Trouble({ title, detail, onRetry }: { title: string; detail: string; onRetry: () => void }) {
  const B = ({ label, dark, onPress }: { label: string; dark?: boolean; onPress: () => void }) => <Pressable accessibilityRole="button" onPress={onPress} style={{ height: 56, borderRadius: 56, backgroundColor: dark ? C.night : C.ice, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}><Text style={{ color: dark ? C.white : C.deep, fontSize: 16, fontWeight: '600' }}>{label}</Text></Pressable>;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 24, paddingTop: 84 }}>
      <Text style={{ color: C.ink, fontSize: 26, fontWeight: '600' }}>{title}</Text>
      <Text style={{ color: C.second, fontSize: 16, marginTop: 8, lineHeight: 23 }}>Tes données n’ont pas été modifiées. Si cela se répète, envoie une capture de cet écran.</Text>
      <ScrollView style={{ marginVertical: 18, maxHeight: 260, backgroundColor: C.bg2, borderRadius: 18, padding: 14 }}><Text selectable style={{ color: C.second, fontSize: 12.5 }}>{detail.slice(0, 1800)}</Text></ScrollView>
      <B dark label="Réessayer" onPress={onRetry} />
      <B label="Exporter mes données" onPress={() => { readState(STORE_KEY).then((t) => shareFile('nival-secours.json', t ?? '{}', 'application/json')).catch(() => {}); }} />
    </View>
  );
}
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('NIVAL', error?.message, error?.stack); }
  render() { const e = this.state.error; return e ? <Trouble title="Un souci d’affichage" detail={`${e.message}\n\n${e.stack ?? ''}`} onRetry={() => this.setState({ error: null })} /> : this.props.children; }
}
