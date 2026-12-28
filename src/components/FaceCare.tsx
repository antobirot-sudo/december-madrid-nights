import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as FS from 'expo-file-system/legacy';
import { C, F } from '../theme';
import { Head, useData } from './layout';
import { Btn, Chip, Glass, Row, Sheet, T, Toggle, success } from './ui';
import { CheckBubble } from './anim';
import { Icon } from './Icon';
import { useStore } from '../store';
import { FACE_TIPS, SKIN_LABEL, skinTipOfDay } from '../data/visage';
import { SkinType } from '../types';
import { fmtShort } from './repere';
import { dateKey } from '../lib/time';

/* ───────── Face Care : gestes essentiels, conseil du jour, galerie privée facultative ───────── */
export function FaceCare() {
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
      <Head eyebrow={`Peau ${SKIN_LABEL[skin].toLowerCase()}`} title="Soin du visage" action={<Pressable onPress={() => setSkinOpen(true)} hitSlop={8}><T v="label" style={{ color: C.accent, fontSize: 14 }}>Type de peau</T></Pressable>} />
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: C.fill },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  ph: { width: '31.5%', aspectRatio: 3 / 4, borderRadius: 14, overflow: 'hidden', backgroundColor: C.fill },
  phDate: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' },
  phDateTxt: { fontFamily: F.semi, fontSize: 10, color: '#fff' },
});
