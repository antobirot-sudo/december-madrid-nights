import React from 'react';
import { ScrollView, Share, Text, Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* Si un écran plante, on affiche l’erreur au lieu de fermer l’appli. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('NIVAL crash', error?.message, error?.stack);
  }
  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: '#000000', padding: 24, paddingTop: 70 }}>
        <Text style={{ color: '#F4EEE1', fontSize: 24, fontWeight: '700' }}>Un souci au démarrage</Text>
        <Text style={{ color: 'rgba(235,235,245,0.6)', fontSize: 15, marginTop: 8 }}>Tes données sont intactes. Envoie une capture de cet écran à Claude.</Text>
        <ScrollView style={{ marginTop: 16, maxHeight: 320, backgroundColor: '#1C1C1E', borderRadius: 16, padding: 14 }}>
          <Text style={{ color: '#FF6961', fontSize: 13 }}>{e.message}</Text>
          <Text style={{ color: 'rgba(235,235,245,0.5)', fontSize: 11, marginTop: 8 }}>{(e.stack ?? '').slice(0, 1500)}</Text>
        </ScrollView>
        <Pressable onPress={() => this.setState({ error: null })} style={{ marginTop: 20, backgroundColor: '#C9AEFF', borderRadius: 999, padding: 15, alignItems: 'center' }}>
          <Text style={{ color: '#0A0E1C', fontWeight: '700', fontSize: 16 }}>Réessayer</Text>
        </Pressable>
        <Pressable
          onPress={async () => {
            const raw = await AsyncStorage.getItem('december-madrid-nights');
            await Share.share({ message: raw ?? '{}' }).catch(() => {});
          }}
          style={{ marginTop: 10, backgroundColor: 'rgba(118,118,128,0.24)', borderRadius: 999, padding: 15, alignItems: 'center' }}
        >
          <Text style={{ color: '#F4EEE1', fontWeight: '600', fontSize: 15 }}>Exporter mes données</Text>
        </Pressable>
      </View>
    );
  }
}
