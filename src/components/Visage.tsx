import React, { useState } from 'react';
import { Alert, LayoutAnimation, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as FS from 'expo-file-system/legacy';
import { C, F, S } from '../theme';
import { Btn, Glass, Row, SectionTitle, T, Toggle, tap, success } from './ui';
import { AnimRing, CheckBubble, Press, Rise } from './anim';
import { Icon } from './Icon';
import { useStore } from '../store';
import { AppData, logFor } from '../lib/logic';
import { dateKey, daysUntilChristmas, parseKey, MONTHS } from '../lib/time';
import { FACE_TIPS, NECK_ROUTINE } from '../data/visage';
import { GoalStatus } from '../types';

const NEXT: Record<GoalStatus, GoalStatus> = { todo: 'doing', doing: 'done', done: 'todo' };
const STATUS: Record<GoalStatus, { label: string; color: string }> = {
  todo: { label: 'À lancer', color: C.ivory50 },
  doing: { label: 'En cours', color: C.amber },
  done: { label: 'Atteint', color: C.sage },
};

const fmt = (key: string) => {
  const d = parseKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 4)}.`;
};

export function VisageSection({ data }: { data: AppData }) {
  const now = new Date();
  const key = dateKey(now);
  const face = data.face;
  const setGoal = useStore((s) => s.setGoalStatus);
  const addPhoto = useStore((s) => s.addFacePhoto);
  const removePhoto = useStore((s) => s.removeFacePhoto);
  const setReminder = useStore((s) => s.setFaceReminder);
  const toggleHabit = useStore((s) => s.toggleHabit);
  const [open, setOpen] = useState<string | null>(null);
  const [neck, setNeck] = useState<Record<string, boolean>>({});

  const done = face.goals.filter((g) => g.status === 'done').length;
  const first = face.photos[0];
  const last = face.photos.length > 1 ? face.photos[face.photos.length - 1] : null;
  const neckDone = !!logFor(data, key).habits['h-neck'];
  const xmas = daysUntilChristmas(now);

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
      try {
        await FS.copyAsync({ from: uri, to: dest });
        uri = dest;
      } catch {}
    }
    addPhoto(key, uri);
    success();
  };

  const confirmRemove = (uri: string) => {
    const go = () => {
      removePhoto(uri);
      if (Platform.OS !== 'web' && FS.documentDirectory && uri.startsWith(FS.documentDirectory)) FS.deleteAsync(uri, { idempotent: true }).catch(() => {});
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Supprimer cette photo ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: go }]);
  };

  return (
    <View>
      {/* Résumé : objectif Noël */}
      <Glass blur strong style={{ marginTop: S.md }}>
        <Row style={{ gap: S.lg }}>
          <AnimRing ratio={face.goals.length ? done / face.goals.length : 0} size={84} stroke={8} tone="garnet">
            <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.ivory }}>{done}/{face.goals.length}</Text>
          </AnimRing>
          <View style={{ flex: 1 }}>
            <T v="eyebrow" style={{ color: C.berry }}>Objectif Noël · J-{xmas}</T>
            <T v="h2" style={{ marginTop: 4 }}>Ton visage du 25</T>
            <T v="small" style={{ marginTop: 2 }}>Touche un objectif pour voir quoi faire, sa pastille pour changer son statut.</T>
          </View>
        </Row>
      </Glass>

      {/* Photos : maintenant → Noël */}
      <SectionTitle eyebrow={`${face.photos.length} photo${face.photos.length > 1 ? 's' : ''}`} title="Maintenant → Noël" />
      <Glass>
        <Row style={{ gap: 10 }}>
          <PhotoSlot label={first ? `Départ · ${fmt(first.date)}` : 'Départ'} uri={first?.uri} />
          <PhotoSlot label={last ? `Dernière · ${fmt(last.date)}` : 'Noël'} uri={last?.uri} placeholder={!last ? `Dans ${xmas} j` : undefined} />
        </Row>
        <Row style={{ gap: 8, marginTop: S.md }}>
          {Platform.OS !== 'web' && <Btn small label="Prendre la photo" icon="image" style={{ flex: 1 }} onPress={() => pick(true)} />}
          <Btn small kind="ghost" label="Galerie" onPress={() => pick(false)} style={Platform.OS === 'web' ? { flex: 1 } : undefined} />
        </Row>
        <T v="small" style={{ marginTop: 10 }}>De face, à la lumière du jour, même endroit, même heure : sinon la comparaison ne veut rien dire. Les photos restent sur ton téléphone.</T>
        {face.photos.length > 2 && (
          <Row style={{ gap: 6, marginTop: S.md, flexWrap: 'wrap' }}>
            {face.photos.map((p) => (
              <Pressable key={p.uri} onLongPress={() => confirmRemove(p.uri)}>
                <Image source={{ uri: p.uri }} style={styles.thumb} contentFit="cover" />
              </Pressable>
            ))}
          </Row>
        )}
        <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <T v="label">Rappel le dimanche à 10:30</T>
            <T v="small">Une photo par semaine</T>
          </View>
          <Toggle value={face.weeklyReminder} onChange={setReminder} />
        </Row>
      </Glass>

      {/* Objectifs */}
      <SectionTitle eyebrow="Tes points à travailler" title="Objectifs" />
      <View style={{ gap: 10 }}>
        {face.goals.map((g, i) => {
          const isOpen = open === g.id;
          const tip = FACE_TIPS[g.id];
          const st = STATUS[g.status];
          return (
            <Rise key={g.id} delay={i * 40}>
              <Glass style={{ paddingVertical: 14 }}>
                <Row style={{ gap: 12 }}>
                  <View style={[styles.ic, g.status === 'done' && { backgroundColor: 'rgba(157,184,160,0.2)' }]}>
                    <Icon name={g.status === 'done' ? 'check' : g.icon} size={18} color={g.status === 'done' ? C.sage : C.champagne} stroke={g.status === 'done' ? 2.4 : 1.7} />
                  </View>
                  <Pressable style={{ flex: 1 }} onPress={() => { LayoutAnimation.easeInEaseOut(); setOpen(isOpen ? null : g.id); }}>
                    <T v="h3">{g.title}</T>
                    <T v="small" style={{ color: C.champagne }}>{isOpen ? 'Masquer' : 'Voir quoi faire'}</T>
                  </Pressable>
                  <Press onPress={() => { tap(); setGoal(g.id, NEXT[g.status]); }} style={[styles.status, { borderColor: st.color }]}>
                    <Text style={{ fontFamily: F.semi, fontSize: 12, color: st.color }}>{st.label}</Text>
                  </Press>
                </Row>
                {isOpen && tip && (
                  <View style={{ marginTop: 12 }}>
                    <T v="body" style={{ fontStyle: 'italic' }}>{tip.why}</T>
                    <View style={{ marginTop: 10, gap: 8 }}>
                      {tip.tips.map((t, k) => (
                        <Row key={k} style={{ gap: 10, alignItems: 'flex-start' }}>
                          <View style={styles.dot} />
                          <T v="body" style={{ flex: 1, color: C.ivory }}>{t}</T>
                        </Row>
                      ))}
                    </View>
                  </View>
                )}
              </Glass>
            </Rise>
          );
        })}
      </View>

      {/* Routine cou */}
      <SectionTitle eyebrow="5 minutes" title="Routine cou & posture" />
      <Glass>
        {NECK_ROUTINE.map((e, i) => (
          <Row key={e.id} style={[{ gap: 12, paddingVertical: 10, alignItems: 'flex-start' }, i > 0 && styles.sep]}>
            <CheckBubble on={!!neck[e.id] || neckDone} icon="profile" size={36} onPress={() => setNeck({ ...neck, [e.id]: !neck[e.id] })} />
            <View style={{ flex: 1 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="h3" style={{ flex: 1 }}>{e.name}</T>
                <T v="time">{e.dose}</T>
              </Row>
              <T v="small" style={{ marginTop: 2 }}>{e.cue}</T>
            </View>
          </Row>
        ))}
        <Btn
          label={neckDone ? 'Routine faite aujourd’hui' : 'Routine terminée'}
          icon="check"
          kind={neckDone ? 'soft' : 'primary'}
          style={{ marginTop: S.md }}
          onPress={() => { toggleHabit(key, 'h-neck'); if (!neckDone) success(); setNeck({}); }}
        />
      </Glass>
    </View>
  );
}

function PhotoSlot({ label, uri, placeholder }: { label: string; uri?: string; placeholder?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.slot}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} /> : (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Icon name="image" size={26} color={C.ivory30} />
            {placeholder ? <T v="small">{placeholder}</T> : null}
          </View>
        )}
      </View>
      <T v="small" style={{ marginTop: 6, textAlign: 'center' }}>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { aspectRatio: 3 / 4, borderRadius: 22, backgroundColor: C.fill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 54, height: 72, borderRadius: 12 },
  ic: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  status: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.champagne, marginTop: 8 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator },
});
