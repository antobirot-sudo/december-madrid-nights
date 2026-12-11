import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { Chip, Field, IconBtn, Row, T, tap } from './ui';
import { Icon } from './Icon';
import { MONTHS, addDays, dateKey, parseKey } from '../lib/time';

export function Label({ children, first }: { children: string; first?: boolean }) {
  return <T v="eyebrow" style={{ marginTop: first ? 0 : S.lg, marginBottom: 8 }}>{children}</T>;
}

/* Échelle 1…n (difficulté, énergie…) */
export function Scale({ value, onChange, max = 10, labels }: { value?: number; onChange: (n: number) => void; max?: number; labels?: [string, string] }) {
  return (
    <View>
      <Row style={{ gap: max > 5 ? 4 : 8 }}>
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
          const on = n === value;
          return (
            <Pressable key={n} onPress={() => { tap(); onChange(n); }} style={[styles.num, on && styles.numOn]} accessibilityLabel={`${n}`}>
              <Text style={{ fontFamily: F.semi, fontSize: 14, color: on ? C.onAccent : C.text2 }}>{n}</Text>
            </Pressable>
          );
        })}
      </Row>
      {labels && (
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <T v="small" style={{ color: C.text3 }}>{labels[0]}</T>
          <T v="small" style={{ color: C.text3 }}>{labels[1]}</T>
        </Row>
      )}
    </View>
  );
}

/* Étoiles de qualité (1–5) */
export function Stars({ value, onChange, size = 30 }: { value?: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <Row style={{ gap: 10, justifyContent: 'center' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => { tap(); onChange?.(n); }} hitSlop={6} accessibilityLabel={`${n} sur 5`}>
          <Icon name="star" size={size} color={(value ?? 0) >= n ? C.accent : C.text3} stroke={1.5} />
        </Pressable>
      ))}
    </Row>
  );
}

/* Choix multiple parmi des suggestions + saisie libre */
export function MultiChips({ value, options, onChange, addLabel = 'Autre…' }: { value: string[]; options: string[]; onChange: (v: string[]) => void; addLabel?: string }) {
  const [adding, setAdding] = useState(false);
  const [txt, setTxt] = useState('');
  const all = [...options, ...value.filter((v) => !options.includes(v))];
  return (
    <View>
      <View style={styles.wrap}>
        {all.map((o) => (
          <Chip key={o} label={o} active={value.includes(o)} onPress={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])} />
        ))}
        {!adding && <Chip label={addLabel} icon="plus" onPress={() => setAdding(true)} />}
      </View>
      {adding && (
        <Row style={{ gap: 8, marginTop: 8 }}>
          <View style={{ flex: 1 }}><Field value={txt} onChangeText={setTxt} placeholder="Tape un nom" autoFocus /></View>
          <IconBtn name="check" color={C.accent} onPress={() => { const t = txt.trim(); if (t && !value.includes(t)) onChange([...value, t]); setTxt(''); setAdding(false); }} />
        </Row>
      )}
    </View>
  );
}

/* Choix unique parmi des options */
export function OneChip({ value, options, onChange }: { value?: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => <Chip key={o} label={o} active={value === o} onPress={() => onChange(o)} />)}
    </View>
  );
}

/* Sélecteur de date au pouce : ← jour →, mois, année */
export function DatePick({ value, onChange }: { value: string; onChange: (k: string) => void }) {
  const d = parseKey(value);
  const shiftMonth = (n: number) => { const x = new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), 28)); onChange(dateKey(x)); };
  return (
    <View style={styles.date}>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconBtn name="back" size={18} onPress={() => onChange(dateKey(addDays(d, -1)))} />
        <Text style={{ fontFamily: F.semi, fontSize: 17, color: C.text }}>{d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}</Text>
        <IconBtn name="chevron" size={18} onPress={() => onChange(dateKey(addDays(d, 1)))} />
      </Row>
      <Row style={{ justifyContent: 'center', gap: 8, marginTop: 6 }}>
        <Chip label="− 1 mois" onPress={() => shiftMonth(-1)} />
        <Chip label="+ 1 mois" onPress={() => shiftMonth(1)} />
        <Chip label="+ 1 an" onPress={() => onChange(dateKey(new Date(d.getFullYear() + 1, d.getMonth(), d.getDate())))} />
      </Row>
    </View>
  );
}

/* Petit nombre éditable au clavier */
export function NumField({ value, onChange, placeholder, suffix }: { value?: number; onChange: (n: number | undefined) => void; placeholder?: string; suffix?: string }) {
  const [txt, setTxt] = useState(value !== undefined ? String(value).replace('.', ',') : '');
  return (
    <Row style={{ gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Field
          value={txt}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          onChangeText={(t) => {
            setTxt(t);
            const n = parseFloat(t.replace(',', '.'));
            onChange(Number.isFinite(n) ? n : undefined);
          }}
        />
      </View>
      {suffix ? <T v="label" style={{ color: C.text2 }}>{suffix}</T> : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  num: { flex: 1, height: 38, borderRadius: 19, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  numOn: { backgroundColor: C.accent },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  date: { backgroundColor: C.fill, borderRadius: 18, padding: 10 },
});
