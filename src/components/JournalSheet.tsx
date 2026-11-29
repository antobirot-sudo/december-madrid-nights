import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { Btn, Field, IconBtn, Row, Sheet, T, tap, success } from './ui';
import { AnimRing } from './anim';
import { Icon } from './Icon';
import { useStore } from '../store';
import { computeScore, SCORE_MODEL } from '../lib/logic';
import { JournalEntry } from '../types';
import { fmtDuration } from '../lib/time';

const FIELDS: { key: 'homework' | 'business' | 'scroll' | 'videos'; label: string; icon: string; hint: string; good: boolean }[] = [
  { key: 'homework', label: 'Devoirs', icon: 'book', hint: 'révisions comprises', good: true },
  { key: 'business', label: 'Business', icon: 'bag', hint: 'projet e-commerce', good: true },
  { key: 'videos', label: 'Vidéos pour apprendre', icon: 'play', hint: 'formation, tutos', good: true },
  { key: 'scroll', label: 'Scroll', icon: 'belloff', hint: 'réseaux, vidéos courtes', good: false },
];

const EMPTY: JournalEntry = { homework: 0, business: 0, scroll: 0, videos: 0 };

export function JournalSheet({ visible, onClose, day, dayLabel }: { visible: boolean; onClose: () => void; day: string; dayLabel: string }) {
  const existing = useStore((s) => s.journal[day]);
  const save = useStore((s) => s.saveJournal);
  const [j, setJ] = useState<JournalEntry>(existing ?? EMPTY);
  useEffect(() => {
    if (visible) setJ(existing ?? EMPTY);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const auto = computeScore(j);
  const score = j.manualScore ?? auto;
  const set = (p: Partial<JournalEntry>) => setJ({ ...j, ...p });
  const bump = (k: (typeof FIELDS)[number]['key'], d: number) => {
    tap();
    set({ [k]: Math.max(0, j[k] + d) } as Partial<JournalEntry>);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Bilan du soir">
      <T v="small" style={{ marginTop: -8, marginBottom: S.md }}>{dayLabel} · comme dans ton Google Sheet</T>

      <View style={{ alignItems: 'center', marginBottom: S.md }}>
        <AnimRing ratio={score / 100} size={132} stroke={10} tone={score >= 80 ? 'gold' : score >= 65 ? 'amber' : 'garnet'}>
          <Text style={{ fontFamily: F.display, fontSize: 44, color: C.ivory, lineHeight: 48 }}>{score}<Text style={{ fontSize: 22 }}>%</Text></Text>
          <T v="eyebrow" style={{ fontSize: 9 }}>{j.manualScore !== undefined ? 'corrigée' : 'journée'}</T>
        </AnimRing>
        <Row style={{ gap: 6, marginTop: 10 }}>
          <IconBtn name="minus" size={15} onPress={() => set({ manualScore: Math.max(0, score - 1) })} style={styles.mini} />
          <T v="small">Ajuster la note</T>
          <IconBtn name="plus" size={15} onPress={() => set({ manualScore: Math.min(100, score + 1) })} style={styles.mini} />
          {j.manualScore !== undefined && (
            <Pressable onPress={() => set({ manualScore: undefined })}>
              <T v="small" style={{ color: C.champagne }}> · auto ({auto}%)</T>
            </Pressable>
          )}
        </Row>
      </View>

      {FIELDS.map((f) => (
        <View key={f.key} style={styles.field}>
          <Row style={{ gap: 10 }}>
            <View style={[styles.ic, !f.good && { backgroundColor: C.garnetSoft }]}>
              <Icon name={f.icon} size={17} color={f.good ? C.champagne : C.berry} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="label">{f.label}</T>
              <T v="small">{f.hint}</T>
            </View>
            <Text style={styles.val}>{j[f.key] ? fmtDuration(j[f.key]).replace(' h ', ' h ') : '0 min'}</Text>
          </Row>
          <Row style={{ gap: 6, marginTop: 10 }}>
            <Chip label="−15" onPress={() => bump(f.key, -15)} />
            <Chip label="−5" onPress={() => bump(f.key, -5)} />
            <Chip label="+5" onPress={() => bump(f.key, 5)} />
            <Chip label="+15" onPress={() => bump(f.key, 15)} />
            <Chip label="+1 h" onPress={() => bump(f.key, 60)} strong />
          </Row>
        </View>
      ))}

      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Énergie de la journée</T>
      <Row style={{ gap: 8 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => { tap(); set({ energy: n }); }} style={[styles.energy, j.energy === n && styles.energyOn]}>
            <Text style={{ fontFamily: F.semi, color: j.energy === n ? C.ink : C.ivory70 }}>{n}</Text>
          </Pressable>
        ))}
      </Row>
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Ta victoire du jour</T>
      <Field value={j.win ?? ''} onChangeText={(t) => set({ win: t })} placeholder="Ce dont tu es fier aujourd’hui" />
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Une chose à faire mieux demain</T>
      <Field value={j.improve ?? ''} onChangeText={(t) => set({ improve: t })} placeholder="Une seule, concrète" />

      <Btn label="Enregistrer le bilan" icon="check" style={{ marginTop: S.lg }} onPress={() => { save(day, j); success(); onClose(); }} />
      <T v="small" style={{ marginTop: S.sm, textAlign: 'center' }}>
        Note calculée sur tes 123 journées notées du Sheet (écart moyen ±{SCORE_MODEL.mae} pts). Tu peux l’ajuster.
      </T>
    </Sheet>
  );
}

function Chip({ label, onPress, strong }: { label: string; onPress: () => void; strong?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, strong && { borderColor: C.champagneLine }, { transform: [{ scale: pressed ? 0.92 : 1 }] }]}>
      <Text style={{ fontFamily: F.semi, fontSize: 12.5, color: strong ? C.champagne : C.ivory70 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mini: { backgroundColor: C.ivory06, padding: 6 },
  field: { backgroundColor: C.ivory06, borderRadius: 24, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.ivory12 },
  ic: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.champagneSoft, alignItems: 'center', justifyContent: 'center' },
  val: { fontFamily: F.display, fontSize: 22, color: C.ivory, fontVariant: ['tabular-nums'] },
  chip: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: C.ivory12, backgroundColor: 'rgba(6,9,19,0.4)' },
  energy: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.ivory12, backgroundColor: C.ivory06 },
  energyOn: { backgroundColor: C.champagne, borderColor: C.champagne },
});
