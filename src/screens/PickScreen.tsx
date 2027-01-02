import React, { useState } from 'react';
import { View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { C, R, SHADOW } from '../theme';
import { RootParams } from '../nav';
import { useStore } from '../store';
import { SPORTS, canon, iconOf, shortOf } from '../data/sports';
import { sportOf } from '../lib/nival';
import { dayLabel } from '../lib/format';
import { haptic } from '../lib/haptics';
import { Button, Field, Item, Press, Row, Section, T } from '../ui/base';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function useSports() {
  const d = useData(), used = [...new Set(d.workouts.filter((w) => w.status !== 'rest').map((w) => canon(sportOf(w))))];
  const all = [...new Set([...SPORTS.map((s) => s.name), ...d.disciplines.map(canon), ...used])], favs = (d.settings.favSports ?? []).map(canon).filter((x) => all.includes(x));
  // favoris, puis sports notés récemment, puis les autres
  const recent = used.filter((x) => !favs.includes(x)).slice(0, 4);
  return { all: [...favs, ...recent, ...all.filter((x) => !favs.includes(x) && !recent.includes(x))], favs };
}
export default function PickScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>(), { params } = useRoute<RouteProp<RootParams, 'Pick'>>(), { all, favs } = useSports();
  const [q, setQ] = useState(''), [adding, setAdding] = useState(false), [name, setName] = useState('');
  const set = useStore((s) => s.setSettings), addD = useStore((s) => s.addDiscipline);
  const go = (sport: string) => { haptic.light(); nav.navigate('Entry', { sport, date: params?.date }); };
  const pin = (x: string) => { haptic.light(); set({ favSports: favs.includes(x) ? favs.filter((y) => y !== x) : [...favs, x].slice(-6) }); };
  const hit = (x: string) => !q || plain(x).includes(plain(q)), rest = all.filter((x) => !favs.includes(x) && hit(x)), top = favs.filter(hit);
  return (
    <Screen scene="journal" soft={0.28} line={0.34} tall={0.6} fadeFrom={0.4} title="Choisir un sport" sub={params?.date ? dayLabel(params.date) : undefined} back gear={false} nav={false}>
      <View style={{ marginTop: 14 }}><Field value={q} onChangeText={setQ} placeholder="Rechercher" accessibilityLabel="Rechercher un sport" returnKeyType="search" style={{ paddingLeft: 48, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.7)', borderColor: '#FFFFFF' }} /><View pointerEvents="none" style={{ position: 'absolute', left: 16, top: 15 }}><Icon name="search" size={22} /></View></View>
      {top.length > 0 && <Section title="Favoris"><Row style={{ flexWrap: 'wrap', gap: 10 }}>{top.map((x) => (
        <Press key={x} onPress={() => go(x)} onLongPress={() => pin(x)} label={x} hint="Appui long pour retirer des favoris" style={{ width: '31%', flexGrow: 1, height: 108, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.58)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', boxShadow: SHADOW.glass, alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icon name={iconOf(x)} size={46} stroke={1.5} /><T numberOfLines={1} style={{ fontSize: 15 }}>{shortOf(x)}</T></Press>
      ))}</Row></Section>}
      <Section title={top.length ? 'Autres sports' : 'Sports'}>
        {rest.map((x, i) => <Item key={x} icon={iconOf(x)} title={x} last={i === rest.length - 1} onPress={() => go(x)} right={<Press onPress={() => pin(x)} label={`Épingler ${x}`} scale={0.9} hitSlop={2} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}><Icon name="star" size={20} color={C.steel} /></Press>} />)}
        {!rest.length && !top.length && <T v="small" style={{ paddingVertical: 16 }}>Aucun sport ne correspond. Ajoute-le ci-dessous.</T>}
      </Section>
      <Button kind="soft" icon="plus" label="Autre sport" onPress={() => { setName(q); setAdding(true); }} style={{ marginTop: 16 }} />
      <Sheet visible={adding} onClose={() => setAdding(false)} title="Autre sport" footer={<Button label="Continuer" disabled={!name.trim()} onPress={() => { const n = canon(name); if (!all.includes(n)) addD(n); setAdding(false); go(n); }} />}><Field value={name} onChangeText={setName} placeholder="Nom du sport" autoFocus maxLength={32} accessibilityLabel="Nom du sport" /></Sheet>
    </Screen>
  );
}
