import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as FS from 'expo-file-system/legacy';
import { C, S } from '../theme';
import { Avatar, Head, LineRow, Screen, useData } from '../components/layout';
import { Btn, Chip, Field, Glass, Row, Segmented, SettingRow, Sheet, Stepper, T, TimePill, TimeSheet, Toggle } from '../components/ui';
import { Label, MultiChips } from '../components/forms';
import { toast } from '../components/toast';
import { BACKUP_KEY, SIGNAL_BACKUP_KEY, dataOf, useStore } from '../store';
import { useVault } from '../vault';
import { useNav } from '../nav';
import { APP_VERSION } from '../version';
import { haptic, setHaptics } from '../lib/haptics';
import { pickText, shareFile } from '../lib/files';
import { ImportResult, readImport, toCsv, toJson } from '../lib/io';
import { NOTIF_SUPPORTED, PermState, getPermission, openSystemSettings, requestPermission, sendTest } from '../lib/notifications';
import { dateKey } from '../lib/time';
import { ACTIVITIES } from './SportScreen';

export default function SettingsScreen() {
  const data = useData(), nav = useNav(), st = data.settings, set = useStore((s) => s.setSettings);
  const [name, setName] = useState(st.name), [time, setTime] = useState(false), [perm, setPerm] = useState<PermState>('undetermined'), [old, setOld] = useState<string[]>([]), [imp, setImp] = useState<ImportResult | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { getPermission().then(setPerm).catch(() => {}); Promise.all([BACKUP_KEY, SIGNAL_BACKUP_KEY].map(async (k) => ((await AsyncStorage.getItem(k)) ? k : ''))).then((l) => setOld(l.filter(Boolean))).catch(() => {}); }, []);
  const run = async (f: () => Promise<void>) => { if (busy) return; setBusy(true); try { await f(); } catch { toast('Ça n’a pas marché, rien n’a été modifié', undefined, true); } finally { setBusy(false); } };
  const today = dateKey(new Date());
  const exportJson = () => run(async () => { const v = useVault.getState(); if (v.state !== 'ready') await v.load(); await shareFile(`nival-${today}.json`, toJson(dataOf(useStore.getState()), useVault.getState().notes), 'application/json'); });
  const choose = () => run(async () => { const t = await pickText(); if (t === null) return; const r = readImport(t, dataOf(useStore.getState()), (s, v) => { const m = useStore.persist.getOptions().migrate; return m ? m(s, v) : s; }); if (!r.ok) toast(r.error!, undefined, true); else setImp(r); });
  const apply = () => run(async () => { if (imp?.patch) useStore.getState().importData(imp.patch); if (imp?.notes?.length) { const v = useVault.getState(); if (v.state !== 'ready') await v.load(); await useVault.getState().merge(imp.notes); } setImp(null); haptic.double(); toast('Import terminé'); });
  const photo = async () => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 }); if (r.canceled || !r.assets?.[0]) return; let uri = r.assets[0].uri; if (Platform.OS !== 'web' && FS.documentDirectory) { const to = `${FS.documentDirectory}avatar-${Date.now()}.jpg`; try { await FS.copyAsync({ from: uri, to }); uri = to; } catch {} } set({ avatarUri: uri }); };
  return (
    <Screen title="Profil" subtitle={`NIVAL ${APP_VERSION} · Signal`}>
      <Glass strong><Row style={{ gap: 18 }}><Avatar size={92} onPress={photo} /><View style={{ flex: 1, gap: 8 }}><Field value={name} onChangeText={setName} placeholder="Prénom" />{name.trim() && name !== st.name ? <Btn small label="Enregistrer" onPress={() => { set({ name: name.trim() }); haptic.confirm(); }} /> : <Row style={{ gap: 8 }}><Chip label="Changer la photo" onPress={photo} />{st.avatarUri && <Chip label="Skieur" onPress={() => set({ avatarUri: undefined })} />}</Row>}</View></Row>
        <SettingRow label="Âge" hint="Pour des conseils adaptés" right={<Stepper value={st.age ?? 15} onChange={(age) => set({ age })} min={10} max={99} format={(n) => (st.age ? `${n} ans` : '—')} />} /></Glass>
      <Head title="Mes sports" /><Glass><MultiChips value={st.sports?.length ? st.sports : ACTIVITIES} options={ACTIVITIES} onChange={(sports) => set({ sports })} addLabel="Autre" /></Glass>

      <Head title="Sensations" />
      <Glass style={{ paddingVertical: 4 }}>
        <SettingRow label="Vibrations" right={<Toggle value={st.haptics !== false} onChange={(v) => { setHaptics(v); set({ haptics: v }); if (v) haptic.confirm(); }} />} />
        <SettingRow label="Mouvements réduits" hint="Fige le décor et raccourcit les transitions" right={<Toggle value={!!st.reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />} />
        <SettingRow label="Économie d’énergie" hint="Moins de particules, 30 images par seconde" right={<Toggle value={!!st.ecoMode} onChange={(ecoMode) => set({ ecoMode })} />} />
        <Label>Particules</Label><Segmented value={st.quality ?? 'auto'} onChange={(quality) => set({ quality })} options={[{ key: 'auto', label: 'Auto' }, { key: 'high', label: 'Riche' }, { key: 'low', label: 'Léger' }]} /><View style={{ height: 14 }} />
      </Glass>

      <Head title="Repères de sommeil" /><Glass style={{ paddingVertical: 4 }}><SettingRow label="Durée souhaitée" right={<Stepper value={st.sleepTargetH || 8} onChange={(n) => set({ sleepTargetH: n })} step={0.5} min={7} max={11} format={(n) => `${String(n).replace('.', ',')} h`} />} /></Glass>

      <Head title="Rappels" />
      <Glass style={{ paddingVertical: 4 }}>
        {NOTIF_SUPPORTED && perm !== 'granted' && <Btn label="Autoriser les notifications" icon="bell" small style={{ marginVertical: 10 }} onPress={async () => { const p = await requestPermission(); setPerm(p); if (p === 'denied') openSystemSettings(); }} />}
        <SettingRow label="Séance du jour" hint="Seulement si rien n’est encore noté" right={<Toggle value={!!st.sessionReminder} onChange={(sessionReminder) => set({ sessionReminder })} />} />
        {st.sessionReminder && <SettingRow label="Heure" right={<TimePill value={st.sessionReminderTime ?? '17:30'} onPress={() => setTime(true)} />} />}
        {NOTIF_SUPPORTED && perm === 'granted' && <SettingRow label="Envoyer un test" onPress={() => { sendTest(st.name); toast('Notification dans 5 secondes'); }} />}
      </Glass>

      <Head title="ECHO" /><Glass style={{ paddingVertical: 4 }}><LineRow label="Connexion et budget" value={data.echo.settings.enabled ? 'Actif' : 'Inactif'} onPress={() => nav.navigate('EchoSetup')} /><LineRow label="Mémoire et confidentialité" onPress={() => nav.navigate('EchoMemory')} last /></Glass>

      <Head title="Mes données" />
      <Glass><T v="body">Tout vit sur ton téléphone. Fais un export de temps en temps : c’est ta copie de secours.</T>
        <Btn label="Exporter tout (JSON)" kind="soft" icon="share" busy={busy} style={{ marginTop: 14 }} onPress={exportJson} />
        <T v="small" style={{ marginTop: 8, color: C.text3 }}>L’export contient ton journal de santé en clair. Garde-le pour toi.</T>
        <Label>Tableur (CSV)</Label><Row style={{ gap: 8, flexWrap: 'wrap' }}>{([['seances', 'Séances'], ['jours', 'Sommeil, eau, forme'], ['reperes', 'Repères']] as const).map(([k, l]) => <Chip key={k} label={l} onPress={() => run(() => shareFile(`nival-${k}-${today}.csv`, toCsv(dataOf(useStore.getState()))[k], 'text/csv'))} />)}</Row>
        <Label>Importer</Label><Btn small kind="ghost" label="Choisir un fichier NIVAL" icon="archive" style={{ alignSelf: 'flex-start' }} onPress={choose} />
        {old.length > 0 && <><Label>Copies automatiques</Label><Row style={{ gap: 8, flexWrap: 'wrap' }}>{old.map((k) => <Chip key={k} label={k === BACKUP_KEY ? 'Avant NIVAL' : 'Avant Signal'} icon="archive" onPress={() => run(async () => { const raw = await AsyncStorage.getItem(k); if (raw) await shareFile(`${k}.json`, JSON.stringify({ state: JSON.parse(raw), version: k === BACKUP_KEY ? 9 : 10 }), 'application/json'); })} />)}</Row></>}
      </Glass>

      <Head title="Archives" /><Glass style={{ paddingVertical: 4 }}><LineRow label="Calendrier de l’Avent 2026" sub="Tes défis, points et récompenses, intacts" onPress={() => nav.navigate('Advent')} /><LineRow label="Refaire la personnalisation" onPress={() => { nav.goBack(); set({ onboarded: false }); }} last /></Glass>
      <TimeSheet visible={time} value={st.sessionReminderTime ?? '17:30'} onClose={() => setTime(false)} onPick={(t) => set({ sessionReminderTime: t })} title="Rappel de séance" />
      <Sheet visible={!!imp} onClose={() => setImp(null)} title="Importer">{imp && <><T v="body" style={{ color: C.text }}>{imp.added || imp.notes?.length ? `${imp.added + (imp.notes?.length ?? 0)} élément(s) nouveau(x) à ajouter. Ce que tu as déjà reste inchangé, et les doublons sont ignorés.` : 'Tout ce que contient ce fichier est déjà dans l’application.'}</T><Btn label={imp.added || imp.notes?.length ? 'Ajouter' : 'Fermer'} style={{ marginTop: S.lg }} onPress={() => (imp.added || imp.notes?.length ? apply() : setImp(null))} /></>}</Sheet>
    </Screen>
  );
}
