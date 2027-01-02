/* Sélecteurs réutilisables : durée (Orbit ou Linear), heure, date, saisie directe. */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { S } from '../theme';
import { SPRING, spring } from '../motion';
import { OrbitDial } from '../instruments/OrbitDial';
import { Ruler } from '../instruments/Ruler';
import { MONTHS_SHORT, addDays, dateKey, fromMin, longDate, pad, parseKey, toMin } from '../lib/time';
import { Button, Field, Row, T } from './base';
import { Clock } from './Digits';
import { Sheet } from './Sheet';

export const MAX_MIN = 720;
export function Duration({ minutes, kind, size, onEnd, wave }: { minutes: SharedValue<number>; kind: 'orbit' | 'linear'; size: number; onEnd?: (m: number) => void; wave?: SharedValue<number> }) {
  const { width } = useWindowDimensions(), [typing, setTyping] = useState(false);
  const W = Math.min(width, 480), big = Math.min(104, W * 0.27);
  return (
    <View style={{ alignItems: 'center' }}>
      {kind === 'orbit' ? <OrbitDial minutes={minutes} size={size} max={MAX_MIN} onEnd={onEnd} onPressValue={() => setTyping(true)} wave={wave} /> : (
        <View style={{ height: size, justifyContent: 'center', alignItems: 'center' }}>
          <Pressable onPress={() => setTyping(true)} accessibilityRole="button" accessibilityLabel="Durée. Touche pour saisir au clavier" style={{ alignItems: 'center' }}>
            <Row style={{ width: big * 2.65, justifyContent: 'space-between', marginBottom: 8 }}><T v="caps" style={{ width: big * 1.15, textAlign: 'center' }}>Heures</T><T v="caps" style={{ width: big * 1.15, textAlign: 'center' }}>Minutes</T></Row>
            <Clock value={minutes} size={big} />
          </Pressable>
          <View style={{ marginTop: 20 }}><Ruler value={minutes} width={W} min={0} max={MAX_MIN} step={10.8} major={5} onEnd={onEnd} label="Règle de durée" /></View>
        </View>
      )}
      <DurationSheet visible={typing} onClose={() => setTyping(false)} value={minutes} onPick={(m) => { minutes.value = spring(m, SPRING.smooth); onEnd?.(m); }} />
    </View>
  );
}
const digits = (t: string, max: number, len = 2) => { const v = t.replace(/\D/g, '').slice(0, len); return Number(v) > max ? String(max) : v; };
export function DurationSheet({ visible, onClose, value, onPick, title = 'Durée' }: { visible: boolean; onClose: () => void; value: SharedValue<number> | number; onPick: (m: number) => void; title?: string }) {
  const [h, setH] = useState(''), [m, setM] = useState('');
  useEffect(() => { if (visible) { const v = Math.round(typeof value === 'number' ? value : value.value); setH(String(Math.floor(v / 60))); setM(pad(v % 60)); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = (Number(h) || 0) * 60 + (Number(m) || 0);
  return (
    <Sheet visible={visible} onClose={onClose} title={title} footer={<Button label="Valider" disabled={!total} onPress={() => { onPick(Math.min(1440, total)); onClose(); }} />}>
      <Row style={{ gap: 12, paddingVertical: 8 }}>
        <View style={{ flex: 1 }}><T v="caps" style={{ marginBottom: 8 }}>Heures</T><Field value={h} onChangeText={(t) => setH(digits(t, 23))} keyboardType="number-pad" autoFocus selectTextOnFocus accessibilityLabel="Heures" style={{ fontSize: 26, height: 64, textAlign: 'center' }} /></View>
        <View style={{ flex: 1 }}><T v="caps" style={{ marginBottom: 8 }}>Minutes</T><Field value={m} onChangeText={(t) => setM(digits(t, 59))} keyboardType="number-pad" selectTextOnFocus accessibilityLabel="Minutes" style={{ fontSize: 26, height: 64, textAlign: 'center' }} /></View>
      </Row>
    </Sheet>
  );
}
/** Heure : règle par pas de 5 minutes, ou clavier. */
export function TimeSheet({ visible, onClose, value, onPick, title }: { visible: boolean; onClose: () => void; value: string; onPick: (t: string) => void; title: string }) {
  const { width } = useWindowDimensions(), v = useSharedValue(Math.round(toMin(value) / 5)), min = useDerivedValue(() => Math.max(0, Math.min(287, Math.round(v.value))) * 5), [text, setText] = useState(value), [typed, setTyped] = useState(false);
  const labels = useMemo(() => Array.from({ length: 48 }, (_, i) => fromMin(i * 30)), []);
  useEffect(() => { if (visible) { v.value = Math.round(toMin(value) / 5); setText(value); setTyped(false); } }, [visible, value, v]);
  const ok = /^([01]?\d|2[0-3])[:h]?([0-5]\d)$/.exec(text.trim());
  return (
    <Sheet visible={visible} onClose={onClose} title={title} footer={<Button label="Valider" disabled={typed && !ok} onPress={() => { onPick(typed && ok ? `${pad(Number(ok[1]))}:${ok[2]}` : fromMin(Math.max(0, Math.min(287, Math.round(v.value))) * 5)); onClose(); }} />}>
      <View style={{ alignItems: 'center', paddingTop: 6 }}><Clock value={min} size={76} /></View>
      <View style={{ marginHorizontal: -S.edge, marginTop: 14 }}><Ruler value={v} width={Math.min(width, 480)} min={0} max={287} step={17} major={6} labels={labels} onTick={() => setTyped(false)} label={title} /></View>
      <T v="caps" style={{ marginBottom: 8 }}>Au clavier</T><Field value={typed ? text : ''} placeholder="22:30" onChangeText={(t) => { setTyped(t.length > 0); setText(t); }} keyboardType="numbers-and-punctuation" accessibilityLabel="Heure au clavier" />
    </Sheet>
  );
}
/** Règle des jours. `value` : index depuis `from`. */
export function useDays(from: string, now: Date, ahead = 3) {
  return useMemo(() => {
    const a = parseKey(from), today = Math.round((parseKey(dateKey(now)).getTime() - a.getTime()) / 86400000), n = today + ahead + 1;
    return { today, labels: Array.from({ length: n }, (_, i) => String(addDays(a, i).getDate())), key: (i: number) => dateKey(addDays(a, i)), index: (k: string) => Math.round((parseKey(k).getTime() - a.getTime()) / 86400000) };
  }, [from, dateKey(now), ahead]); // eslint-disable-line react-hooks/exhaustive-deps
}
export function DateSheet({ visible, onClose, value, onPick, title = 'Date', from, max }: { visible: boolean; onClose: () => void; value: string; onPick: (k: string) => void; title?: string; from?: string; max?: string }) {
  const { width } = useWindowDimensions(), now = new Date(), days = useDays(from ?? dateKey(addDays(now, -800)), now), v = useSharedValue(days.index(value)), [sel, setSel] = useState(value);
  useEffect(() => { if (visible) { v.value = days.index(value); setSel(value); } }, [visible, value]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = parseKey(sel), step = (n: number) => { const t = new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), 28)), i = Math.max(0, Math.min(days.today, days.index(dateKey(t)))); v.value = spring(i, SPRING.smooth); setSel(days.key(i)); };
  return (
    <Sheet visible={visible} onClose={onClose} title={title} footer={<Button label="Valider" onPress={() => { onPick(max && sel > max ? max : sel); onClose(); }} />}>
      <T v="title" style={{ fontSize: 22, textAlign: 'center', marginTop: 4 }}>{longDate(d)}</T>
      <View style={{ marginHorizontal: -S.edge, marginTop: 14 }}><Ruler value={v} width={Math.min(width, 480)} min={0} max={days.labels.length - 1} softMax={days.today} step={52} minor={4} major={1} bulb labels={days.labels} onTick={(i) => setSel(days.key(Math.min(i, days.today)))} onEnd={(i) => setSel(days.key(i))} label={title} /></View>
      <Row style={{ gap: 10, justifyContent: 'center' }}><Button kind="soft" height={44} label={`‹ ${MONTHS_SHORT[(d.getMonth() + 11) % 12]}`} onPress={() => step(-1)} style={{ flex: 1 }} /><Button kind="soft" height={44} label="Aujourd’hui" onPress={() => { v.value = spring(days.today, SPRING.smooth); setSel(days.key(days.today)); }} style={{ flex: 1.3 }} /><Button kind="soft" height={44} label={`${MONTHS_SHORT[(d.getMonth() + 1) % 12]} ›`} onPress={() => step(1)} style={{ flex: 1 }} /></Row>
    </Sheet>
  );
}
