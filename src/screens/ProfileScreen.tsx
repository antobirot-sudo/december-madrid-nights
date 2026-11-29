import React, { useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { editUrl } from '../lib/sheetSync';
import * as ImagePicker from 'expo-image-picker';
import * as FS from 'expo-file-system/legacy';
import { C, S } from '../theme';
import { HeroTitle, Screen, useData } from '../components/layout';
import { Btn, Divider, Field, Glass, Row, SectionTitle, SettingRow, Stepper, T, TimePill, TimeSheet, Toggle } from '../components/ui';
import { Icon } from '../components/Icon';
import { ModePicker } from '../components/sheets';
import { Scene } from '../components/Scene';
import { useStore } from '../store';
import { SceneName } from '../types';
import { useNav } from '../nav';

const SCENES: { key: SceneName; label: string }[] = [
  { key: 'dawn', label: 'Matin' },
  { key: 'day', label: 'Journée' },
  { key: 'evening', label: 'Soirée' },
  { key: 'night', label: 'Nuit' },
  { key: 'cafe', label: 'Café' },
];

export default function ProfileScreen() {
  const data = useData();
  const nav = useNav();
  const st = data.settings;
  const setSettings = useStore((s) => s.setSettings);
  const resetAll = useStore((s) => s.resetAll);
  const [pick, setPick] = useState<null | 'schoolStart' | 'schoolEnd'>(null);

  const choosePhoto = async (scene: SceneName) => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [3, 4] });
    if (res.canceled || !res.assets?.[0]) return;
    let uri = res.assets[0].uri;
    // copie dans le stockage de l’appli pour que la photo survive au nettoyage du cache
    if (Platform.OS !== 'web' && FS.documentDirectory) {
      const dest = `${FS.documentDirectory}scene-${scene}-${Date.now()}.jpg`;
      try {
        await FS.copyAsync({ from: uri, to: dest });
        const old = st.photos[scene];
        if (old?.startsWith(FS.documentDirectory)) FS.deleteAsync(old, { idempotent: true }).catch(() => {});
        uri = dest;
      } catch {}
    }
    setSettings({ photos: { ...st.photos, [scene]: uri } });
  };

  const confirmReset = () => {
    const go = () => resetAll();
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (typeof window !== 'undefined' && window.confirm('Tout réinitialiser ?')) go();
      return;
    }
    Alert.alert('Tout réinitialiser ?', 'Routines, habitudes, historique et réglages reviennent à zéro.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Réinitialiser', style: 'destructive', onPress: go },
    ]);
  };

  return (
    <Screen title="Profil" scene="night" heroHeight={300} back tabs={false} hero={<HeroTitle eyebrow="Profil" title={st.name || 'Toi'} subtitle="Madrid · décembre" />}>
      <Row style={{ gap: 10 }}>
        <Tile icon="bowl" label="Alimentation" onPress={() => nav.navigate('Food')} />
        <Tile icon="bell" label="Notifications" onPress={() => nav.navigate('Notifications')} />
        <Tile icon="gift" label="Avent" onPress={() => nav.navigate('Advent')} />
      </Row>

      <Glass style={{ marginTop: S.md, paddingVertical: 4 }} onPress={() => nav.navigate('Widgets')}>
        <SettingRow icon="sparkle" label="Widgets de l’écran d’accueil" hint="7 widgets, toutes les tailles" onPress={() => nav.navigate('Widgets')} />
      </Glass>

      <SectionTitle eyebrow="Un clic" title="Mode actif" />
      <ModePicker />
      <Glass style={{ marginTop: S.md, paddingVertical: 6 }}>
        <SettingRow label="Week-end automatique" hint="Samedi et dimanche en mode Week-end" right={<Toggle value={st.autoWeekend} onChange={(v) => setSettings({ autoWeekend: v })} />} />
      </Glass>

      <SectionTitle eyebrow="Réglages" title="Ton rythme" />
      <Glass style={{ paddingVertical: 6 }}>
        <View style={{ paddingVertical: 10 }}>
          <T v="label" style={{ marginBottom: 8 }}>Prénom</T>
          <Field value={st.name} onChangeText={(t) => setSettings({ name: t })} placeholder="Ton prénom" />
        </View>
        <Divider />
        <SettingRow label="Début des cours" right={<TimePill value={st.schoolStart} onPress={() => setPick('schoolStart')} />} />
        <SettingRow label="Fin des cours" right={<TimePill value={st.schoolEnd} onPress={() => setPick('schoolEnd')} />} />
        <SettingRow label="Silence pendant les cours" hint="Aucune notification sur ce créneau en semaine" right={<Toggle value={st.quietDuringSchool} onChange={(v) => setSettings({ quietDuringSchool: v })} />} />
        <Divider />
        <SettingRow label="Réveil décalé sans séance" hint="Les matins sans sport" right={<Toggle value={st.lateWakeOnRestDays} onChange={(v) => setSettings({ lateWakeOnRestDays: v })} />} />
        {st.lateWakeOnRestDays && (
          <SettingRow label="Décalage" right={<Stepper value={st.lateWakeMinutes} step={5} min={5} max={60} format={(n) => `+${n} min`} onChange={(n) => setSettings({ lateWakeMinutes: n })} />} />
        )}
        <SettingRow label="Objectif de sommeil" hint="Utilisé pour évaluer tes nuits" right={<Stepper value={st.sleepTargetH} step={0.5} min={7} max={10} format={(n) => `${String(n).replace('.', ',')} h`} onChange={(n) => setSettings({ sleepTargetH: n })} />} />
      </Glass>

      <SectionTitle eyebrow="Stats" title="Google Sheets" />
      <Glass style={{ paddingVertical: 6 }}>
        <SettingRow label="Synchronisation automatique" hint="À l’ouverture, au retour dans l’appli et en arrière-plan quand Android le permet" right={<Toggle value={st.sheetAuto} onChange={(v) => setSettings({ sheetAuto: v })} />} />
        <Divider />
        <View style={{ paddingVertical: 8 }}>
          <T v="small" style={{ marginBottom: 6 }}>Identifiant du Sheet</T>
          <Field value={st.sheetId} onChangeText={(t) => setSettings({ sheetId: t.trim().replace(/^.*\/d\/([^/]+).*$/, '$1') })} placeholder="Colle le lien ou l’identifiant" />
          <T v="small" style={{ marginTop: 10, marginBottom: 6 }}>Onglet</T>
          <Field value={st.sheetTab} onChangeText={(t) => setSettings({ sheetTab: t })} />
        </View>
        <Row style={{ gap: 8, paddingVertical: 10 }}>
          <Btn small label="Ouvrir le Sheet" icon="edit" onPress={() => Linking.openURL(editUrl(st.sheetId))} />
          <Btn small kind="ghost" label="Synchroniser" onPress={() => useStore.getState().syncSheet()} />
        </Row>
        <T v="small" style={{ paddingBottom: 10 }}>
          {data.sheetSync.error ? `⚠︎ ${data.sheetSync.error}` : data.sheetSync.lastAt ? `Dernière synchro : ${new Date(data.sheetSync.lastAt).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${data.sheetSync.count ?? 0} journées` : 'Pas encore synchronisé.'}
        </T>
      </Glass>
      <T v="small" style={{ marginTop: 6 }}>Le Sheet doit être partagé « Tous les utilisateurs disposant du lien : lecteur ». L’appli le lit seulement, elle n’écrit jamais dedans. Les habitudes restent dans l’appli.</T>

      <SectionTitle eyebrow="Direction artistique" title="Tes photos de Madrid" />
      <T v="body" style={{ marginBottom: S.md }}>Tes images de Madrid sont intégrées à l’appli. Tu peux remplacer chaque scène par une autre photo ; elle reste sur ton téléphone.</T>
      <View style={styles.photos}>
        {SCENES.map((s) => (
          <Pressable key={s.key} onPress={() => choosePhoto(s.key)} onLongPress={() => setSettings({ photos: { ...st.photos, [s.key]: undefined } })} style={styles.photo}>
            <Scene name={s.key === 'day' ? 'plaza' : s.key} height={130} fade={false} />
            <View style={styles.photoLabel}>
              <T v="label" style={{ fontSize: 12 }}>{s.label}</T>
              <Icon name={st.photos[s.key] ? 'check' : 'image'} size={14} color={C.champagne} />
            </View>
          </Pressable>
        ))}
      </View>
      <T v="small" style={{ marginTop: 6 }}>Touche pour changer · appui long pour revenir à l’image d’origine.</T>

      <SectionTitle eyebrow="Confidentialité" title="Tes données" />
      <Glass>
        <T v="body">Aucun compte, aucun serveur. Tout est enregistré automatiquement sur ton téléphone et fonctionne hors ligne.</T>
        <Btn kind="danger" small icon="trash" label="Tout réinitialiser" style={{ marginTop: S.md, alignSelf: 'flex-start' }} onPress={confirmReset} />
      </Glass>
      <T v="small" style={{ textAlign: 'center', marginTop: S.xl }}>DECEMBER — Madrid Nights · v1.0</T>

      <TimeSheet visible={!!pick} value={pick ? st[pick] : '08:00'} onClose={() => setPick(null)} onPick={(t) => pick && setSettings({ [pick]: t })} />
    </Screen>
  );
}

function Tile({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Glass style={{ flex: 1, padding: 16 }} onPress={onPress}>
      <Icon name={icon} size={22} color={C.champagne} />
      <T v="label" style={{ marginTop: 10, fontSize: 12.5 }}>{label}</T>
    </Glass>
  );
}

const styles = StyleSheet.create({
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: '31.5%', borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.glassBorder },
  photoLabel: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 8, backgroundColor: 'rgba(6,9,19,0.6)' },
});
