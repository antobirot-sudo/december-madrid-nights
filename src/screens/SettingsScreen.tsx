import React, { useEffect, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FS from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { useSharedValue } from 'react-native-reanimated';
import { C } from '../theme';
import { useNav } from '../nav';
import { setReduced } from '../motion';
import { BACKUP_KEY, DATA_KEYS, ORBIT_BACKUP_KEY, SIGNAL_BACKUP_KEY, VERSION, dataOf, initialData, migrateState, useStore } from '../store';
import { useVault } from '../vault';
import { iconOf } from '../data/sports';
import { AppData } from '../lib/logic';
import { Snapshot, listSnapshots, readSnapshot, wipe } from '../lib/db';
import { flush, lock } from '../lib/persist';
import { pickText, shareFile } from '../lib/files';
import { dur, favContainer, fullDay, plural, water } from '../lib/format';
import { haptic, setHaptics } from '../lib/haptics';
import { ImportResult, readImport, toCsv, toJson } from '../lib/io';
import { NOTIF_SUPPORTED, PermState, getPermission, openSystemSettings, requestPermission, sendTest } from '../lib/notifications';
import { EVERY } from '../lib/routine';
import { DAY_SHORT, dateKey, uid } from '../lib/time';
import { Reminder, WaterContainer, Weekday } from '../types';
import { APP_VERSION } from '../version';
import { Button, Chip, Field, Item, Press, Row, Section, Segmented, T, Toggle } from '../ui/base';
import { Icon } from '../ui/Icon';
import { island } from '../ui/Island';
import { Duration, DurationSheet, TimeSheet } from '../ui/pickers';
import { Confirm, Sheet } from '../ui/Sheet';
import { Screen, useData } from '../ui/Screen';
import { DURATIONS } from './EntryScreen';
import { daysText } from './FaceScreen';
import { useSports } from './PickScreen';
import { BoxSheet } from './WaterScreen';

/** Choix du sélecteur, avec l’instrument réel à essayer. */
export function PickerChoice({ value, onChange }: { value: 'orbit' | 'linear'; onChange: (v: 'orbit' | 'linear') => void }) {
  const m = useSharedValue(45), { width } = useWindowDimensions(), size = Math.min(width - 90, 300);
  return <View><Segmented value={value} onChange={onChange} options={[{ key: 'orbit', label: 'Orbit' }, { key: 'linear', label: 'Linear' }]} /><View style={{ marginTop: 14, marginHorizontal: -22, height: size }}><Duration key={value} minutes={m} kind={value} size={size} /></View><T v="small" style={{ textAlign: 'center', marginTop: 8 }}>{value === 'orbit' ? 'Tourne la couronne : un tour fait une heure.' : 'Glisse la règle sous la lentille.'}</T></View>;
}
export function FavSports() {
  const { all, favs } = useSports(), set = useStore((s) => s.setSettings);
  return <Row style={{ flexWrap: 'wrap', gap: 10 }}>{all.map((x) => { const on = favs.includes(x); return <Press key={x} onPress={() => { haptic.light(); set({ favSports: on ? favs.filter((y) => y !== x) : [...favs, x].slice(-6) }); }} role="checkbox" state={{ checked: on }} label={x} style={{ width: '30%', flexGrow: 1, height: 96, borderRadius: 22, backgroundColor: on ? C.night : C.ice, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 }}><Icon name={iconOf(x)} size={38} color={on ? C.white : C.ink} stroke={1.5} /><T numberOfLines={1} style={{ fontSize: 13.5, color: on ? C.white : C.ink }}>{x}</T></Press>; })}</Row>;
}
type Open = 'name' | 'sports' | 'picker' | 'week' | 'water' | 'sleep' | 'boxes' | 'remTime' | 'import' | 'copies' | 'delete' | null;
const OLD: [string, string, number][] = [[ORBIT_BACKUP_KEY, 'Avant Orbit et Linear', 11], [SIGNAL_BACKUP_KEY, 'Avant Signal', 10], [BACKUP_KEY, 'Avant NIVAL', 9]];

export default function SettingsScreen() {
  const d = useData(), st = d.settings, nav = useNav(), set = useStore((s) => s.setSettings), setBoxes = useStore((s) => s.setContainers), saveR = useStore((s) => s.saveReminder), delR = useStore((s) => s.removeReminder), vault = useVault(), today = dateKey(new Date());
  const [open, setOpen] = useState<Open>(null), [text, setText] = useState(''), [short, setShort] = useState<number | null>(null), [box, setBox] = useState<WaterContainer | null>(null), [rem, setRem] = useState<Reminder | null>(null), [remClock, setRemClock] = useState(false), [perm, setPerm] = useState<PermState>('undetermined'), [busy, setBusy] = useState(false), [imp, setImp] = useState<ImportResult | null>(null), [snaps, setSnaps] = useState<Snapshot[]>([]), [old, setOld] = useState<typeof OLD>([]), [back, setBack] = useState<Snapshot | null>(null);
  useEffect(() => { getPermission().then(setPerm).catch(() => {}); if (vault.state === 'loading') vault.load(); listSnapshots().then(setSnaps).catch(() => {}); AsyncStorage.getAllKeys().then((k) => setOld(OLD.filter((o) => k.includes(o[0])))).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => setOpen(null), shorts = st.durations?.length === 3 ? st.durations : DURATIONS, unit = st.waterUnit ?? 'L', fav = favContainer(d);
  const run = async (f: () => Promise<unknown>) => { if (busy) return; setBusy(true); try { await f(); } catch (e) { island(e instanceof Error && e.message.length < 44 ? e.message : 'Action impossible', { icon: 'alert', feel: 'error' }); } setBusy(false); };
  const choose = () => run(async () => { const t = await pickText(); if (!t) return; const r = readImport(t, dataOf(useStore.getState()), migrateState); if (!r.ok) throw new Error('Ce fichier ne vient pas de NIVAL'); setImp(r); });
  const applyImport = () => run(async () => { useStore.getState().importData(imp!.patch ?? {}); if (imp!.notes?.length) await vault.merge(imp!.notes); await flush(); setImp(null); island('Données ajoutées', { icon: 'download' }); });
  const restoreCopy = () => run(async () => {
    const raw = await readSnapshot(back!.day); if (!raw) throw new Error('Copie introuvable');
    const p = JSON.parse(raw) as { state: Partial<AppData>; version: number }, s = p.version < VERSION ? migrateState(p.state, p.version) : p.state, before = dataOf(useStore.getState());
    if (!Array.isArray(s.workouts) || !s.settings) throw new Error('Copie illisible');
    useStore.getState().importData(Object.fromEntries(DATA_KEYS.filter((k) => s[k] !== undefined).map((k) => [k, s[k]]))); await flush(); setBack(null); island('Copie restaurée', { icon: 'undo', undo: () => useStore.getState().importData(before) });
  });
  const wipeAll = () => run(async () => {
    lock(); await wipe();
    if (Platform.OS !== 'web') { await SecureStore.deleteItemAsync('nival-vault-key').catch(() => {}); await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {}); for (const p of d.face?.photos ?? []) if (FS.documentDirectory && p.uri.startsWith(FS.documentDirectory)) await FS.deleteAsync(p.uri, { idempotent: true }).catch(() => {}); }
    setOpen(null); useVault.setState({ notes: [], state: 'loading' }); nav.goBack(); useStore.setState(initialData()); await useStore.persist.rehydrate();
  });
  const isNewR = !!rem && !d.reminders.some((r) => r.id === rem.id);
  const Sw = (label: string, value: boolean, on: (v: boolean) => void, sub?: string, last?: boolean) => <Item title={label} sub={sub} last={last} right={<Toggle value={value} onChange={on} label={label} />} />;
  return (
    <Screen back gear={false} nav={false} title="Réglages">
      <Section title="Profil" style={{ marginTop: 14 }}><Item title="Prénom" value={st.name || 'À renseigner'} onPress={() => { setText(st.name); setOpen('name'); }} last /></Section>
      <Section title="Sport">
        <Item title="Sports favoris" value={(st.favSports ?? []).length ? plural((st.favSports ?? []).length, 'favori') : 'Aucun'} onPress={() => setOpen('sports')} />
        <Item title="Objectif de la semaine" sub={st.weekGoalMin ? undefined : 'Sans objectif, aucun pourcentage n’est affiché'} value={st.weekGoalMin ? dur(st.weekGoalMin) : 'Aucun'} onPress={() => setOpen('week')} />
        <Item title="Exercices suivis" value={d.recordDefs.length ? plural(d.recordDefs.length, 'repère') : 'Aucun'} onPress={() => nav.navigate('Tabs', { screen: 'Evolution' })} last />
      </Section>
      <Section title="Saisie de la durée">
        <Item title="Sélecteur" value={(st.picker ?? 'orbit') === 'orbit' ? 'Orbit' : 'Linear'} onPress={() => setOpen('picker')} last />
        <T v="small" style={{ marginTop: 6, marginBottom: 8 }}>Raccourcis</T><Row style={{ gap: 10 }}>{shorts.map((m, i) => <Chip key={i} label={dur(m)} onPress={() => setShort(i)} style={{ flex: 1, paddingHorizontal: 6 }} />)}</Row>
      </Section>
      <Section title="Santé">
        <Item title="Objectif d’eau" value={st.waterGoalMl ? water(st.waterGoalMl, unit) : 'Aucun'} onPress={() => { setText(st.waterGoalMl ? String(st.waterGoalMl) : ''); setOpen('water'); }} />
        <Item title="Contenants" value={`${fav.label}, ${fav.ml} ml`} onPress={() => setOpen('boxes')} />
        <Item title="Objectif de sommeil" value={st.sleepGoalMin ? dur(st.sleepGoalMin) : 'Aucun'} onPress={() => setOpen('sleep')} />
        <Item title="Routine visage" value={plural(d.routine.filter((r) => r.active).length, 'geste')} onPress={() => nav.navigate('RoutineEdit')} last />
      </Section>
      <Section title="Affichage et sensations">
        {Sw('Vibrations', st.haptics !== false, (v) => { setHaptics(v); set({ haptics: v }); if (v) haptic.success(); })}
        {Sw('Réduire les animations', !!st.reduceMotion, (v) => { setReduced(v); set({ reduceMotion: v }); }, 'Les valeurs changent sans mouvement')}
        <T v="small" style={{ marginTop: 14, marginBottom: 8 }}>La semaine commence le</T><Segmented value={st.weekStart ?? 0} onChange={(weekStart) => set({ weekStart: weekStart as 0 | 6 })} options={[{ key: 0, label: 'Lundi' }, { key: 6, label: 'Dimanche' }]} />
        <T v="small" style={{ marginTop: 16, marginBottom: 8 }}>Eau</T><Segmented value={unit} onChange={(waterUnit) => set({ waterUnit })} options={[{ key: 'L', label: 'Litres' }, { key: 'ml', label: 'Millilitres' }]} />
        <T v="small" style={{ marginTop: 16, marginBottom: 8 }}>Charges des nouveaux repères</T><Segmented value={st.loadUnit ?? 'kg'} onChange={(loadUnit) => set({ loadUnit })} options={[{ key: 'kg', label: 'Kilogrammes' }, { key: 'lb', label: 'Livres' }]} />
      </Section>
      <Section title="Rappels">
        {NOTIF_SUPPORTED && perm !== 'granted' && <Button kind="soft" icon="bell" height={50} label="Autoriser les notifications" onPress={async () => { const p = await requestPermission(); setPerm(p); if (p === 'denied') openSystemSettings(); }} style={{ marginBottom: 6 }} />}
        {Sw('Noter mon sport', !!st.sessionReminder, (sessionReminder) => set({ sessionReminder }), 'Seulement les jours où rien n’est noté')}
        {st.sessionReminder && <Item title="Heure" value={st.sessionReminderTime ?? '20:30'} onPress={() => setOpen('remTime')} />}
        {d.reminders.map((r) => <Item key={r.id} title={r.title} sub={`${r.time} · ${daysText(r.days)}`} onPress={() => setRem(r)} right={<Toggle value={r.enabled} label={r.title} onChange={(enabled) => saveR({ ...r, enabled })} />} />)}
        <Item title="Ajouter un rappel" onPress={() => setRem({ id: uid(), title: '', time: '21:00', days: [...EVERY], enabled: true })} right={<Icon name="plus" size={20} color={C.blue} />} last={!(NOTIF_SUPPORTED && perm === 'granted')} />
        {NOTIF_SUPPORTED && perm === 'granted' && <Item title="Envoyer un test" onPress={() => { sendTest(st.name); island('Notification dans 5 s', { icon: 'bell' }); }} last />}
      </Section>
      <Section title="Mes données">
        <T v="small" style={{ marginBottom: 10 }}>Tout reste sur ton téléphone. Une copie est faite automatiquement chaque jour où tu utilises NIVAL. Exporte de temps en temps : c’est ta seule copie hors du téléphone.</T>
        <Button kind="soft" icon="share" label="Exporter tout" height={52} state={busy ? 'loading' : 'idle'} onPress={() => run(async () => { await flush().catch(() => {}); await shareFile(`nival-${today}.json`, toJson(dataOf(useStore.getState()), vault.notes), 'application/json'); })} />
        <T v="small" style={{ marginTop: 14, marginBottom: 8 }}>Pour un tableur</T><Row style={{ gap: 8, flexWrap: 'wrap' }}>{([['seances', 'Activités'], ['jours', 'Sommeil et eau'], ['reperes', 'Repères']] as const).map(([k, l]) => <Chip key={k} small label={l} onPress={() => run(() => shareFile(`nival-${k}-${today}.csv`, toCsv(dataOf(useStore.getState()))[k], 'text/csv'))} />)}</Row>
        <View style={{ height: 8 }} />
        <Item title="Importer un fichier NIVAL" sub="Complète tes données, n’écrase rien" onPress={choose} />
        <Item title="Copies automatiques" value={snaps.length + old.length ? String(snaps.length + old.length) : 'Aucune encore'} onPress={() => setOpen('copies')} />
        <Item title="Archives" sub="Données des versions précédentes" onPress={() => nav.navigate('Archives')} />
        <Item title="Refaire la personnalisation" sub="Tes données ne changent pas" onPress={() => { nav.goBack(); set({ onboarded: false }); }} />
        <Item title="Tout supprimer" onPress={() => { setText(''); setOpen('delete'); }} last />
      </Section>
      <T v="small" style={{ textAlign: 'center', marginTop: 28 }}>NIVAL {APP_VERSION} · Orbit & Linear</T>

      <Sheet visible={open === 'name'} onClose={close} title="Prénom" footer={<Button label="Enregistrer" disabled={!text.trim()} onPress={() => { set({ name: text.trim() }); close(); }} />}><Field value={text} onChangeText={setText} autoFocus maxLength={24} placeholder="Ton prénom" accessibilityLabel="Prénom" /></Sheet>
      <Sheet visible={open === 'sports'} onClose={close} title="Sports favoris" sub="Jusqu’à six, en tête de liste" footer={<Button label="Terminé" onPress={close} />}><FavSports /></Sheet>
      <Sheet visible={open === 'picker'} onClose={close} title="Sélecteur de durée" footer={<Button label="Terminé" onPress={close} />}><PickerChoice value={st.picker ?? 'orbit'} onChange={(picker) => set({ picker })} /></Sheet>
      <GoalSheet visible={open === 'week'} title="Objectif de la semaine" text="Un temps de sport que tu choisis. Le cadran de l’accueil se remplit alors jusqu’à cet objectif." value={st.weekGoalMin} presets={[180, 300, 420, 600]} onClose={close} onPick={(weekGoalMin) => set({ weekGoalMin })} />
      <GoalSheet visible={open === 'sleep'} title="Objectif de sommeil" text="Une durée personnelle, affichée en repère sur tes graphiques. Entre 14 et 17 ans, 8 à 10 heures sont généralement recommandées ; un adulte de confiance ou un médecin peut t’aider à trouver ton rythme." value={st.sleepGoalMin} presets={[480, 510, 540, 570]} onClose={close} onPick={(sleepGoalMin) => set({ sleepGoalMin })} />
      <Sheet visible={open === 'water'} onClose={close} title="Objectif d’eau" footer={<View style={{ gap: 4 }}><Button label="Enregistrer" disabled={!(Number(text) >= 250 && Number(text) <= 6000)} onPress={() => { set({ waterGoalMl: Math.round(Number(text)) }); close(); }} />{st.waterGoalMl ? <Button kind="plain" height={46} label="Retirer l’objectif" onPress={() => { set({ waterGoalMl: undefined }); close(); }} /> : null}</View>}><T style={{ color: C.second, marginBottom: 14 }}>Un repère personnel, facultatif. Les besoins varient selon la personne, le sport et la chaleur.</T><Field value={text} onChangeText={(t) => setText(t.replace(/\D/g, ''))} keyboardType="number-pad" autoFocus placeholder="Quantité par jour, en ml" accessibilityLabel="Objectif en millilitres" /></Sheet>
      <Sheet visible={open === 'boxes' && !box} onClose={close} title="Contenants">{d.containers.map((c) => <Item key={c.id} title={c.label} value={`${c.ml} ml`} sub={c.id === fav.id ? 'Bouton principal' : undefined} onPress={() => setBox(c)} />)}<Item title="Nouveau contenant" onPress={() => setBox({ id: uid(), label: '', ml: 400 })} right={<Icon name="plus" size={20} color={C.blue} />} last /></Sheet>
      <BoxSheet box={box} isNew={!!box && !d.containers.some((c) => c.id === box.id)} fav={fav.id} onClose={() => setBox(null)} onSave={(c, main) => { setBoxes(d.containers.some((x) => x.id === c.id) ? d.containers.map((x) => (x.id === c.id ? c : x)) : [...d.containers, c].sort((a, b) => a.ml - b.ml)); if (main) set({ favContainer: c.id }); setBox(null); }} onDelete={(id) => { setBoxes(d.containers.filter((c) => c.id !== id)); setBox(null); }} />
      <DurationSheet visible={short !== null} onClose={() => setShort(null)} title="Raccourci" value={shorts[short ?? 0]} onPick={(m) => set({ durations: shorts.map((x, i) => (i === short ? m : x)) })} />
      <TimeSheet visible={open === 'remTime'} onClose={close} title="Heure du rappel" value={st.sessionReminderTime ?? '20:30'} onPick={(sessionReminderTime) => set({ sessionReminderTime })} />
      <Sheet visible={!!rem && !remClock} onClose={() => setRem(null)} title={isNewR ? 'Nouveau rappel' : 'Modifier le rappel'} footer={<View style={{ gap: 4 }}><Button label="Enregistrer" disabled={!rem?.title.trim() || !rem.days.length} onPress={() => { saveR({ ...rem!, title: rem!.title.trim() }); setRem(null); haptic.success(); }} />{!isNewR && <Button kind="plain" height={46} label="Supprimer" onPress={() => { delR(rem!.id); setRem(null); }} />}</View>}>
        {rem && <><Field value={rem.title} onChangeText={(title) => setRem({ ...rem, title })} placeholder="Boire un verre, préparer la nuit…" maxLength={60} accessibilityLabel="Texte du rappel" /><Item title="Heure" value={rem.time} onPress={() => setRemClock(true)} last /><Row style={{ justifyContent: 'space-between', marginTop: 8 }}>{DAY_SHORT.map((l, i) => { const on = rem.days.includes(i as Weekday); return <Press key={i} role="checkbox" state={{ checked: on }} label={['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][i]} scale={0.92} onPress={() => { haptic.light(); setRem({ ...rem, days: on ? rem.days.filter((x) => x !== i) : [...rem.days, i as Weekday] }); }} style={{ width: 44, height: 44, borderRadius: 44, backgroundColor: on ? C.night : C.ice, alignItems: 'center', justifyContent: 'center' }}><T style={{ color: on ? C.white : C.ink }}>{l}</T></Press>; })}</Row></>}
      </Sheet>
      <TimeSheet visible={remClock} onClose={() => setRemClock(false)} title="Heure du rappel" value={rem?.time ?? '21:00'} onPick={(time) => rem && setRem({ ...rem, time })} />
      <Confirm visible={!!imp} title="Importer" text={imp && (imp.added || imp.notes?.length) ? `${plural(imp.added + (imp.notes?.length ?? 0), 'élément nouveau', 'éléments nouveaux')} à ajouter. Ce que tu as déjà reste inchangé, et les doublons sont ignorés.` : 'Tout ce que contient ce fichier est déjà dans NIVAL.'} action={imp && (imp.added || imp.notes?.length) ? 'Ajouter' : 'Fermer'} onClose={() => setImp(null)} onConfirm={() => (imp && (imp.added || imp.notes?.length) ? applyImport() : setImp(null))} />
      <Sheet visible={open === 'copies' && !back} onClose={close} title="Copies automatiques" sub="Les 14 derniers jours d’utilisation">
        {snaps.map((s) => <Item key={s.day} title={`Avant le ${fullDay(s.day)}`} onPress={() => setBack(s)} />)}
        {old.map(([k, l, v]) => <Item key={k} title={l} sub="Toucher pour exporter" onPress={() => run(async () => { const raw = await AsyncStorage.getItem(k); if (raw) await shareFile(`${k}.json`, JSON.stringify({ state: JSON.parse(raw), version: v }), 'application/json'); })} right={<Icon name="share" size={19} color={C.second} />} />)}
        {!snaps.length && !old.length && <T v="small" style={{ paddingVertical: 14 }}>La première copie sera faite demain, à ta première saisie.</T>}
      </Sheet>
      <Confirm visible={!!back} title="Restaurer cette copie ?" text={back ? `NIVAL reviendra à l’état d’avant le ${fullDay(back.day)}. Ce que tu as noté depuis sera remplacé ; tu pourras annuler juste après.` : ''} action="Restaurer" onClose={() => setBack(null)} onConfirm={restoreCopy} />
      <Sheet visible={open === 'delete'} onClose={close} title="Tout supprimer ?" footer={<View style={{ gap: 4 }}><Button label="Supprimer définitivement" disabled={text.trim().toUpperCase() !== 'SUPPRIMER'} onPress={wipeAll} /><Button kind="plain" height={48} label="Annuler" onPress={close} /></View>}><T style={{ color: C.second, marginBottom: 14 }}>Activités, santé, repères, archives, photos et copies automatiques seront effacés de ce téléphone. Personne ne pourra les retrouver. Fais un export avant si tu as un doute.</T><T v="caps" style={{ marginBottom: 8 }}>Écris SUPPRIMER pour confirmer</T><Field value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Écris SUPPRIMER" /></Sheet>
    </Screen>
  );
}
export function GoalSheet({ visible, title, text, value, presets, onClose, onPick }: { visible: boolean; title: string; text: string; value?: number; presets: number[]; onClose: () => void; onPick: (v?: number) => void }) {
  const [other, setOther] = useState(false);
  return <><Sheet visible={visible && !other} onClose={onClose} title={title} footer={value ? <Button kind="plain" height={48} label="Retirer l’objectif" onPress={() => { onPick(undefined); onClose(); }} /> : undefined}><T style={{ color: C.second, marginBottom: 14 }}>{text}</T><Row style={{ flexWrap: 'wrap', gap: 10 }}>{presets.map((m) => <Chip key={m} label={dur(m)} on={value === m} onPress={() => { onPick(m); onClose(); }} style={{ flexGrow: 1 }} />)}<Chip label={value && !presets.includes(value) ? dur(value) : 'Autre'} on={!!value && !presets.includes(value)} onPress={() => setOther(true)} style={{ flexGrow: 1 }} /></Row></Sheet><DurationSheet visible={other} onClose={() => { setOther(false); onClose(); }} title={title} value={value ?? presets[0]} onPick={(m) => onPick(m)} /></>;
}
