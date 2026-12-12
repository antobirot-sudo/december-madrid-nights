import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as FS from 'expo-file-system/legacy';
import { C, F, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Chip, Glass, IconBtn, Row, Sheet, T, Toggle, success } from '../components/ui';
import { AnimRing, CheckBubble, Press, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { MealSheet, RecoverySheet, SleepSheet } from '../components/sheets';
import { useStore } from '../store';
import { useNav } from '../nav';
import { FACE_TIPS, SKIN_LABEL, skinTipOfDay } from '../data/visage';
import { SkinType } from '../types';
import { fmtLiters, sleepAverage, sleepOf, waterGoal, waterOf } from '../lib/nival';
import { MONTHS, MONTHS_SHORT, dateKey, fmtDuration, parseKey } from '../lib/time';

export default function HealthScreen() {
  const data = useData();
  const nav = useNav();
  const now = new Date();
  const today = dateKey(now);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [mealOpen, setMealOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const removeMeal = useStore((s) => s.removeMeal);
  const sleep = sleepOf(data, today);
  const week = sleepAverage(data, now, 7);
  const target = (data.settings.sleepTargetH || 8) * 60;
  const rec = data.recovery[today];
  const meals = data.meals.filter((m) => m.date === today);
  const water = waterOf(data, today);
  const goalMl = waterGoal(data);
  const addWater = useStore((st) => st.addWater);
  const pct = Math.round((water / goalMl) * 100);
  const recentMeals = data.meals.filter((m) => m.date !== today).slice(0, 3);

  return (
    <Screen title="Health" subtitle="Sommeil, récupération, soins" k={0} heroHeight={240}>
      {/* Sommeil : élément principal */}
      <Rise>
        <Glass strong style={{ alignItems: 'center', paddingVertical: S.lg }}>
          <Press onPress={() => (sleep ? nav.navigate('Sleep') : setSleepOpen(true))} scaleTo={0.97}>
            <AnimRing ratio={sleep ? sleep.minutes / target : 0} size={220} stroke={14}>
              <Icon name="moon" size={24} color={C.accent} />
              <Text style={styles.ringBig}>{sleep ? fmtDuration(sleep.minutes) : '—'}</Text>
              <T v="small">{sleep ? 'cette nuit' : 'nuit non renseignée'}</T>
              {sleep?.quality ? <View style={styles.qual}><Text style={styles.qualTxt}>Qualité {sleep.quality}/5{sleep.source === 'app' ? ' · appli' : ''}</Text></View> : null}
            </AnimRing>
          </Press>
          <Row style={{ gap: 10, marginTop: S.lg, alignSelf: 'stretch' }}>
            <View style={styles.tile}><T v="small">Moyenne 7 j</T><Text style={styles.tileVal}>{week ? fmtDuration(week.minutes) : '—'}</Text></View>
            <View style={styles.tile}><T v="small">Qualité 7 j</T><Text style={styles.tileVal}>{week?.quality ? `${String(week.quality).replace('.', ',')}/5` : '—'}</Text></View>
          </Row>
          <Row style={{ gap: 10, marginTop: 12, alignSelf: 'stretch' }}>
            <Btn label={sleep ? 'Modifier' : 'Renseigner ma nuit'} kind={sleep ? 'ghost' : 'primary'} style={{ flex: 1 }} onPress={() => setSleepOpen(true)} />
            <Btn label="Historique" kind="ghost" style={{ flex: 1 }} onPress={() => nav.navigate('Sleep')} />
          </Row>
        </Glass>
      </Rise>

      {/* Hydratation */}
      <Head eyebrow="Aujourd’hui" title="Hydratation" />
      <Glass strong>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Row style={{ alignItems: 'baseline', gap: 6 }}>
              <Text style={styles.waterBig}>{fmtLiters(water)}</Text>
              <Text style={styles.waterGoal}>/ {fmtLiters(goalMl)}</Text>
            </Row>
            <View style={styles.waterTrack}><View style={[styles.waterFill, { width: `${Math.min(100, pct)}%` }]} /></View>
          </View>
          <AnimRing ratio={water / goalMl} size={86} stroke={9}>
            <Text style={styles.waterPct}>{pct} %</Text>
          </AnimRing>
        </Row>
        <View style={styles.waterNote}>
          <Icon name="target" size={20} color={C.accent} />
          <View style={styles.waterBar} />
          <View>
            <T v="label" style={{ fontSize: 14 }}>Objectif du jour</T>
            <T v="italic" style={{ fontSize: 15, lineHeight: 19 }}>{pct >= 100 ? 'Objectif atteint' : `${pct} % atteint`}</T>
          </View>
        </View>
        <Row style={{ gap: 8, marginTop: 14 }}>
          <Btn label="+ 250 ml" kind="primary" small style={{ flex: 1 }} onPress={() => addWater(today, 250)} />
          <Btn label="+ 500 ml" kind="soft" small style={{ flex: 1 }} onPress={() => addWater(today, 500)} />
          <Btn label="− 250" kind="ghost" small disabled={water <= 0} onPress={() => addWater(today, -250)} />
        </Row>
      </Glass>

      {/* Récupération */}
      <Head eyebrow="Aujourd’hui" title="Récupération" />
      <Glass onPress={() => setRecOpen(true)}>
        <Row style={{ gap: 10 }}>
          <Meter label="Énergie" v={rec?.energy} />
          <Meter label="Fatigue" v={rec?.fatigue} />
          <Meter label="Courbatures" v={rec?.soreness} />
        </Row>
        {rec?.pain ? <T v="small" style={{ marginTop: 10, color: C.text }}>Douleur : {rec.pain}</T> : null}
        <T v="small" style={{ marginTop: 10 }}>{rec ? 'Touche pour ajuster.' : 'Note ton énergie, ta fatigue et tes douleurs en 10 secondes.'}</T>
      </Glass>

      {/* Alimentation */}
      <Head eyebrow="Simple, sans calories" title="Alimentation" action={<IconBtn name="plus" color={C.accent} onPress={() => setMealOpen(true)} />} />
      <Glass style={{ paddingVertical: meals.length ? 4 : undefined }}>
        {meals.length === 0 ? (
          <Pressable onPress={() => setMealOpen(true)}><T v="body">Rien de noté aujourd’hui. Note un repas ou une observation, si tu en as envie.</T></Pressable>
        ) : meals.map((m, i) => (
          <Row key={m.id} style={[styles.row, i > 0 && styles.sep]}>
            <Icon name="fork" size={16} color={C.accent} />
            <View style={{ flex: 1 }}>
              <T v="label" style={{ fontSize: 14 }}>{m.tag ?? 'Repas'} · {m.time}</T>
              <T v="small">{m.text}</T>
            </View>
            <IconBtn name="trash" size={13} color={C.text3} onPress={() => removeMeal(m.id)} />
          </Row>
        ))}
      </Glass>
      {recentMeals.length > 0 && (
        <T v="small" style={{ marginTop: 8, paddingHorizontal: 6, color: C.text3 }}>Derniers jours : {recentMeals.map((m) => `${fmtShort(m.date)} ${m.tag?.toLowerCase() ?? ''}`).join(' · ')}</T>
      )}

      <FaceCare />

      <SleepSheet visible={sleepOpen} date={today} onClose={() => setSleepOpen(false)} />
      <MealSheet visible={mealOpen} date={today} onClose={() => setMealOpen(false)} />
      <RecoverySheet visible={recOpen} date={today} onClose={() => setRecOpen(false)} />
    </Screen>
  );
}

const fmtShort = (k: string) => { const d = parseKey(k); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; };

function Meter({ label, v }: { label: string; v?: number }) {
  return (
    <View style={{ flex: 1 }}>
      <T v="small">{label}</T>
      <Row style={{ gap: 3, marginTop: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => <View key={n} style={[styles.bar, { backgroundColor: v && n <= v ? C.accent : C.track }]} />)}
      </Row>
    </View>
  );
}

/* ───────── Face Care : gestes essentiels, conseil du jour, galerie privée facultative ───────── */
function FaceCare() {
  const data = useData();
  const now = new Date();
  const key = dateKey(now);
  const toggle = useStore((s) => s.toggleHabit);
  const setSettings = useStore((s) => s.setSettings);
  const addPhoto = useStore((s) => s.addFacePhoto);
  const removePhoto = useStore((s) => s.removeFacePhoto);
  const [gallery, setGallery] = useState(false);
  const [tips, setTips] = useState<string | null>(null);
  const [skinOpen, setSkinOpen] = useState(false);
  const skin: SkinType = data.settings.skinType ?? 'mixte';
  const habits = ['h-cleanse', 'h-spf'].map((id) => data.habits.find((h) => h.id === id) ?? { id, title: id === 'h-cleanse' ? 'Nettoyer le visage matin et soir' : 'Hydratant + SPF 30 le matin', icon: id === 'h-cleanse' ? 'drop' : 'sun' });
  const log = data.logs[key]?.habits ?? {};
  const goals = data.face.goals.filter((g) => FACE_TIPS[g.id]);
  const photos = data.face.photos;

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [3, 4] };
    let res: ImagePicker.ImagePickerResult;
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
      res = await ImagePicker.launchCameraAsync({ ...opts, cameraType: ImagePicker.CameraType.front });
    } else res = await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    let uri = res.assets[0].uri;
    if (Platform.OS !== 'web' && FS.documentDirectory) {
      const dest = `${FS.documentDirectory}visage-${key}-${Date.now()}.jpg`;
      try { await FS.copyAsync({ from: uri, to: dest }); uri = dest; } catch {}
    }
    addPhoto(key, uri);
    success();
  };
  const del = (uri: string) => {
    const go = () => {
      removePhoto(uri);
      if (Platform.OS !== 'web' && FS.documentDirectory && uri.startsWith(FS.documentDirectory)) FS.deleteAsync(uri, { idempotent: true }).catch(() => {});
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Supprimer cette photo ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: go }]);
  };

  return (
    <>
      <Head eyebrow={`Peau ${SKIN_LABEL[skin].toLowerCase()}`} title="Face Care" action={<Pressable onPress={() => setSkinOpen(true)} hitSlop={8}><T v="label" style={{ color: C.accent, fontSize: 14 }}>Type de peau</T></Pressable>} />
      <Glass>
        {habits.map((h, i) => (
          <Row key={h.id} style={[styles.row, i > 0 && styles.sep]}>
            <CheckBubble on={!!log[h.id]} icon={h.icon} size={38} onPress={() => toggle(key, h.id)} />
            <T v="label" style={{ flex: 1, fontSize: 14.5 }}>{h.title}</T>
          </Row>
        ))}
        <View style={styles.tip}>
          <Icon name="sparkle" size={15} color={C.accent} />
          <T v="small" style={{ flex: 1, color: C.text }}>{skinTipOfDay(now, skin)}</T>
        </View>
      </Glass>

      {goals.length > 0 && (
        <Glass style={{ marginTop: 10, paddingVertical: 4 }}>
          {goals.map((g, i) => (
            <View key={g.id} style={i > 0 ? styles.sep : undefined}>
              <Pressable onPress={() => setTips(tips === g.id ? null : g.id)} style={styles.row}>
                <Icon name={g.icon} size={16} color={C.accent} />
                <T v="label" style={{ flex: 1, fontSize: 14 }}>{g.title}</T>
                <Icon name="chevron" size={14} color={C.text3} />
              </Pressable>
              {tips === g.id && (
                <View style={{ paddingBottom: 12, gap: 6 }}>
                  <T v="small" style={{ fontStyle: 'italic' }}>{FACE_TIPS[g.id].why}</T>
                  {FACE_TIPS[g.id].tips.map((t, j) => <T key={j} v="small" style={{ color: C.text }}>• {t}</T>)}
                </View>
              )}
            </View>
          ))}
        </Glass>
      )}

      <Glass style={{ marginTop: 10 }}>
        <Row style={{ gap: 10 }}>
          <Icon name="image" size={17} color={C.accent} />
          <View style={{ flex: 1 }}>
            <T v="label" style={{ fontSize: 14.5 }}>Galerie privée</T>
            <T v="small">{photos.length} photo{photos.length > 1 ? 's' : ''} · stockées sur ton téléphone uniquement</T>
          </View>
          <Toggle value={gallery} onChange={setGallery} />
        </Row>
        {gallery && (
          <>
            <View style={styles.grid}>
              {[...photos].reverse().map((p) => (
                <Pressable key={p.uri} onLongPress={() => del(p.uri)} style={styles.ph}>
                  <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={styles.phDate}><Text style={styles.phDateTxt}>{fmtShort(p.date)}</Text></View>
                </Pressable>
              ))}
            </View>
            <Row style={{ gap: 10, marginTop: 10 }}>
              <Btn small label="Photo" icon="image" kind="soft" style={{ flex: 1 }} onPress={() => pick(true)} />
              <Btn small label="Depuis la galerie" kind="ghost" style={{ flex: 1 }} onPress={() => pick(false)} />
            </Row>
            <T v="small" style={{ marginTop: 8, color: C.text3 }}>Appui long sur une photo pour la supprimer. Aucune analyse, aucun score.</T>
          </>
        )}
      </Glass>

      <Sheet visible={skinOpen} onClose={() => setSkinOpen(false)} title="Ton type de peau">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(SKIN_LABEL) as SkinType[]).map((s) => <Chip key={s} label={SKIN_LABEL[s]} active={s === skin} onPress={() => { setSettings({ skinType: s }); setSkinOpen(false); }} />)}
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  waterBig: { fontFamily: F.display, fontSize: 38, color: C.text, letterSpacing: -0.5 },
  waterGoal: { fontFamily: F.display, fontSize: 20, color: C.text3 },
  waterTrack: { height: 10, borderRadius: 5, backgroundColor: C.track, marginTop: 12, marginRight: 14, overflow: 'hidden' },
  waterFill: { height: 10, borderRadius: 5, backgroundColor: C.accent },
  waterPct: { fontFamily: F.display, fontSize: 20, color: C.text },
  waterNote: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  waterBar: { width: 1, height: 30, backgroundColor: C.sep },
  ringBig: { fontFamily: F.display, fontSize: 42, color: C.text, letterSpacing: -0.3, marginTop: 4 },
  qual: { marginTop: 8, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: C.accentSoft },
  qualTxt: { fontFamily: F.semi, fontSize: 12, color: C.accent },
  tile: { flex: 1, padding: 12, borderRadius: 18, backgroundColor: C.fill },
  tileVal: { fontFamily: F.display, fontSize: 22, color: C.text, marginTop: 2, letterSpacing: -0.3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: C.fill },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  ph: { width: '31.5%', aspectRatio: 3 / 4, borderRadius: 14, overflow: 'hidden', backgroundColor: C.fill },
  phDate: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' },
  phDateTxt: { fontFamily: F.semi, fontSize: 10, color: '#fff' },
});
