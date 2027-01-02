/* Sélecteurs réutilisables : durée, heure, date, saisie directe. */
import React, { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { C, F, S } from '../theme';
import { SPRING, spring } from '../motion';
import { Capsule } from '../instruments/Capsule';
import { dur } from '../lib/format';
import { haptic } from '../lib/haptics';
import { DAY_SHORT, MONTHS, dateKey, fromMin, longDate, pad, parseKey, toMin, weekdayOf } from '../lib/time';
import { Arrows, Button, Field, Press, Row, T } from './base';
import { Clock, Span } from './Digits';
import { Liquid } from './Liquid';
import { Sheet } from './Sheet';

export const MAX_MIN = 720;
/** Durée d’une activité terminée : ne lance jamais de chronomètre. */
export function Duration({ minutes, onEnd }: { minutes: SharedValue<number>; onEnd?: (m: number) => void }) {
  const [typing, setTyping] = useState(false);
  return (
    <>
      <Capsule value={minutes} min={1} max={MAX_MIN} step={5} full={120} onEnd={onEnd} onTap={() => setTyping(true)} label="Durée" text={(v) => dur(v)}><Span value={minutes} size={50} font={F.numReg} /></Capsule>
      <DurationSheet visible={typing} onClose={() => setTyping(false)} value={minutes} onPick={(m) => { minutes.value = spring(m, SPRING.smooth); onEnd?.(m); }} />
    </>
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
/** Heure : on glisse sur la capsule, par pas de 5 minutes, ou on l’écrit. */
export function TimeSheet({ visible, onClose, value, onPick, title, onClear }: { visible: boolean; onClose: () => void; value: string; onPick: (t: string) => void; title: string; onClear?: () => void }) {
  // le geste avance par crans de 5 minutes, l’affichage reste en minutes
  const v = useSharedValue(Math.round(toMin(value) / 5)), min = useDerivedValue(() => Math.max(0, Math.min(287, Math.round(v.value))) * 5), [text, setText] = useState('');
  useEffect(() => { if (visible) { v.value = Math.round(toMin(value) / 5); setText(''); } }, [visible, value, v]);
  const ok = /^([01]?\d|2[0-3])[:h]?([0-5]\d)$/.exec(text.trim());
  return (
    <Sheet visible={visible} onClose={onClose} title={title} footer={<View style={{ gap: 4 }}><Button label="Valider" disabled={text.length > 0 && !ok} onPress={() => { onPick(ok ? `${pad(Number(ok[1]))}:${ok[2]}` : fromMin(Math.max(0, Math.min(287, Math.round(v.value))) * 5)); onClose(); }} />{onClear && <Button kind="plain" height={46} label="Retirer l’heure" onPress={() => { onClear(); onClose(); }} />}</View>}>
      <Capsule value={v} min={0} max={287} step={3} full={287} pace={7} label={title} text={(x) => fromMin(x * 5)}><Clock value={min} size={48} /></Capsule>
      <Field value={text} placeholder="Ou écris-la : 22:30" onChangeText={setText} keyboardType="numbers-and-punctuation" accessibilityLabel="Heure au clavier" style={{ marginTop: 14, textAlign: 'center' }} />
    </Sheet>
  );
}
/** Date : un mois à la fois, le jour choisi porte la lentille. Les jours à venir ne se choisissent pas. */
export function DateSheet({ visible, onClose, value, onPick, title = 'Date', max }: { visible: boolean; onClose: () => void; value: string; onPick: (k: string) => void; title?: string; max?: string }) {
  const last = max ?? dateKey(new Date()), [month, setMonth] = useState(() => parseKey(value)), { width } = useWindowDimensions(), cell = Math.floor((Math.min(width - 20, 520) - S.edge * 2 + 4) / 7);
  useEffect(() => { if (visible) setMonth(parseKey(value)); }, [visible, value]);
  const y = month.getFullYear(), m = month.getMonth(), blank = weekdayOf(new Date(y, m, 1)), count = new Date(y, m + 1, 0).getDate(), next = dateKey(new Date(y, m + 1, 1)) <= last, cells = [...Array.from({ length: blank }, () => 0), ...Array.from({ length: count }, (_, i) => i + 1)];
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}><T v="strong" style={{ fontSize: 17, textTransform: 'capitalize' }}>{MONTHS[m]} {y}</T><Arrows back="Mois précédent" next="Mois suivant" onBack={() => setMonth(new Date(y, m - 1, 1))} onNext={next ? () => setMonth(new Date(y, m + 1, 1)) : undefined} /></Row>
      <Row>{DAY_SHORT.map((d, i) => <T key={i} v="small" style={{ width: cell, textAlign: 'center', fontSize: 12.5 }}>{d}</T>)}</Row>
      <Row style={{ flexWrap: 'wrap', minHeight: cell * 6 }}>{cells.map((d, i) => {
        if (!d) return <View key={`v${i}`} style={{ width: cell, height: cell }} />;
        const k = dateKey(new Date(y, m, d)), on = k === value, off = k > last;
        return <Press key={k} disabled={off} onPress={() => { haptic.light(); onPick(k); onClose(); }} label={longDate(parseKey(k))} state={{ selected: on }} glow={null} scale={0.9} style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>{on && <View style={{ position: 'absolute', left: 3, right: 3, top: 3, bottom: 3 }}><Liquid radius={cell} dark bend={14} swell={3} /></View>}<T style={{ fontSize: 16.5, fontFamily: on ? F.medium : F.text, color: on ? C.white : off ? 'rgba(62,76,91,0.38)' : C.ink }}>{d}</T></Press>;
      })}</Row>
    </Sheet>
  );
}
