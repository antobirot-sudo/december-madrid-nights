import React, { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Field, Glass, Row, SettingRow, Stepper, T, TimePill, TimeSheet, Toggle } from '../components/ui';
import { useStore, BACKUP_KEY } from '../store';
import { APP_VERSION } from '../version';
import { NOTIF_SUPPORTED, getPermission, requestPermission, sendTest, openSystemSettings, PermState } from '../lib/notifications';

export default function SettingsScreen() {
  const data = useData();
  const st = data.settings;
  const set = useStore((s) => s.setSettings);
  const [name, setName] = useState(st.name);
  const [time, setTime] = useState(false);
  const [perm, setPerm] = useState<PermState>('undetermined');
  const [hasBackup, setHasBackup] = useState(false);
  useEffect(() => { getPermission().then(setPerm).catch(() => {}); AsyncStorage.getItem(BACKUP_KEY).then((v) => setHasBackup(!!v)).catch(() => {}); }, []);

  const exportAll = async () => {
    const raw = await AsyncStorage.getItem('december-madrid-nights');
    try { await Share.share({ message: raw ?? '{}' }); } catch {}
  };
  const exportBackup = async () => {
    const raw = await AsyncStorage.getItem(BACKUP_KEY);
    try { await Share.share({ message: raw ?? '{}' }); } catch {}
  };

  return (
    <Screen title="Réglages" subtitle="NIVAL · Train. Recover. Evolve." k={1} heroHeight={220} back tabs={false}>
      <Glass>
        <T v="eyebrow">Prénom</T>
        <Field value={name} onChangeText={setName} placeholder="Prénom" style={{ marginTop: 8 }} />
        {name !== st.name && <Btn small label="Enregistrer" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => set({ name: name.trim() })} />}
        <SettingRow label="Âge" hint="Pour que le bilan IA tienne compte de ta croissance" right={<Stepper value={st.age ?? 16} onChange={(n) => set({ age: n })} min={10} max={80} format={(n) => (st.age ? `${n} ans` : 'À renseigner')} />} />
        <SettingRow label="Objectif de sommeil" right={<Stepper value={st.sleepTargetH || 8} onChange={(n) => set({ sleepTargetH: n })} step={0.5} min={6} max={11} format={(n) => `${String(n).replace('.', ',')} h`} />} />
      </Glass>

      <Head title="Rappels" />
      <Glass>
        {NOTIF_SUPPORTED && perm !== 'granted' && (
          <Btn label="Autoriser les notifications" icon="bell" style={{ marginBottom: 8 }} onPress={async () => { const p = await requestPermission(); setPerm(p); if (p === 'denied') openSystemSettings(); }} />
        )}
        <SettingRow label="Séance du jour" hint="Un rappel avec les groupes du jour, s’il n’y a pas encore de séance notée" right={<Toggle value={!!st.sessionReminder} onChange={(v) => set({ sessionReminder: v })} />} />
        {st.sessionReminder && <SettingRow label="Heure du rappel" right={<TimePill value={st.sessionReminderTime ?? '17:30'} onPress={() => setTime(true)} />} />}
        <SettingRow label="Défis de l’Avent" hint="La veille à 20:00, et 30 min avant le coucher pour les défis du matin" right={<Toggle value={st.adventReminder !== false} onChange={(v) => set({ adventReminder: v })} />} />
        {NOTIF_SUPPORTED && <Btn small kind="ghost" label="Envoyer un test" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => sendTest(st.name)} />}
      </Glass>

      <Head title="Mes données" />
      <Glass>
        <T v="small">Tout reste sur ton téléphone. Rien n’est envoyé sans ton geste.</T>
        <Row style={{ gap: 10, marginTop: 12 }}>
          <Btn small label="Exporter tout" icon="share" kind="soft" style={{ flex: 1 }} onPress={exportAll} />
          {hasBackup && <Btn small label="Sauvegarde December" kind="ghost" style={{ flex: 1 }} onPress={exportBackup} />}
        </Row>
        {hasBackup && <T v="small" style={{ marginTop: 8, color: C.text3 }}>Copie intégrale de tes données faite juste avant le passage à NIVAL.</T>}
      </Glass>

      <View style={{ alignItems: 'center', marginTop: S.xl }}>
        <T v="small" style={{ color: C.text3 }}>NIVAL {APP_VERSION} · thème du jour : {THEME === 'A' ? 'Sable' : 'Glacier'}</T>
        <T v="small" style={{ color: C.text3 }}>Les deux thèmes alternent chaque jour.</T>
      </View>
      <TimeSheet visible={time} value={st.sessionReminderTime ?? '17:30'} onClose={() => setTime(false)} onPick={(t) => set({ sessionReminderTime: t })} title="Rappel de séance" />
    </Screen>
  );
}
