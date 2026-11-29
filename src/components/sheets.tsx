import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { C, F, S } from '../theme';
import { Btn, Chip, DaysPicker, Divider, Field, Row, Sheet, T, TimePill, TimeSheet, Toggle, tap, success } from './ui';
import { Icon } from './Icon';
import { useStore } from '../store';
import { MODE_DESC, MODE_LABEL } from '../data/defaults';
import { Mode, Step, Weekday } from '../types';
import { addMin, fmtDuration, sleepDuration, dateKey, addDays, longDate, parseKey } from '../lib/time';

/* Enregistrer sa vraie nuit */
export function SleepSheet({ visible, onClose, day, plannedBed, plannedWake }: { visible: boolean; onClose: () => void; day: string; plannedBed: string; plannedWake: string }) {
  const log = useStore((s) => s.logs[day]);
  const updateLog = useStore((s) => s.updateLog);
  const [bed, setBed] = useState(plannedBed);
  const [wake, setWake] = useState(plannedWake);
  const [pick, setPick] = useState<'bed' | 'wake' | null>(null);
  useEffect(() => {
    if (visible) {
      setBed(log?.sleep?.bed ?? plannedBed);
      setWake(log?.sleep?.wake ?? plannedWake);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const dur = sleepDuration(bed, wake);
  return (
    <Sheet visible={visible} onClose={onClose} title="Ma nuit">
      <T v="body" style={{ marginBottom: S.md }}>Ton heure réelle d’endormissement approximative et de réveil. L’appli adapte la journée si la nuit a été courte.</T>
      <Row style={{ gap: S.md }}>
        <Pressable style={{ flex: 1 }} onPress={() => { tap(); setPick('bed'); }}>
          <View style={{ backgroundColor: C.ivory06, borderRadius: 18, padding: S.md, borderWidth: 1, borderColor: C.ivory12 }}>
            <T v="eyebrow">Coucher</T>
            <T v="title" style={{ marginTop: 6 }}>{bed}</T>
          </View>
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => { tap(); setPick('wake'); }}>
          <View style={{ backgroundColor: C.ivory06, borderRadius: 18, padding: S.md, borderWidth: 1, borderColor: C.ivory12 }}>
            <T v="eyebrow">Réveil</T>
            <T v="title" style={{ marginTop: 6 }}>{wake}</T>
          </View>
        </Pressable>
      </Row>
      <T v="h3" style={{ marginTop: S.md, textAlign: 'center' }}>{fmtDuration(dur)} de nuit</T>
      <Btn
        label="Enregistrer"
        icon="check"
        style={{ marginTop: S.lg }}
        onPress={() => {
          updateLog(day, (l) => ({ ...l, sleep: { bed, wake } }));
          success();
          onClose();
        }}
      />
      {log?.sleep && (
        <Btn label="Effacer" kind="ghost" small style={{ marginTop: S.sm }} onPress={() => { updateLog(day, (l) => ({ ...l, sleep: undefined })); onClose(); }} />
      )}
      <TimeSheet visible={pick !== null} value={pick === 'bed' ? bed : wake} title={pick === 'bed' ? 'Heure de coucher' : 'Heure de réveil'} onClose={() => setPick(null)} onPick={(t) => (pick === 'bed' ? setBed(t) : setWake(t))} />
    </Sheet>
  );
}

/* Reporter une étape */
export function PostponeSheet({ visible, onClose, day, step }: { visible: boolean; onClose: () => void; day: string; step: { id: string; title: string; time: string; originalTime: string; postponed: boolean } | null }) {
  const postpone = useStore((s) => s.postpone);
  const [custom, setCustom] = useState(false);
  if (!step) return null;
  const apply = (t: string | null) => {
    postpone(day, step.id, t);
    success();
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Reporter">
      <T v="body" style={{ marginBottom: S.md }}>
        {step.title} · prévu à {step.originalTime}
        {step.postponed ? ` (reporté à ${step.time})` : ''}
      </T>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        {[15, 30, 60].map((m) => (
          <Btn key={m} kind="soft" label={`+${m} min`} onPress={() => apply(addMin(step.time, m))} />
        ))}
        <Btn kind="ghost" label="Autre heure" icon="clock" onPress={() => setCustom(true)} />
      </Row>
      {step.postponed && <Btn kind="ghost" label="Revenir à l’heure prévue" style={{ marginTop: S.md }} onPress={() => apply(null)} />}
      <T v="small" style={{ marginTop: S.md }}>Le rappel est reprogrammé automatiquement.</T>
      <TimeSheet visible={custom} value={step.time} onClose={() => setCustom(false)} onPick={(t) => apply(t)} />
    </Sheet>
  );
}

/* Choisir le mode en un clic */
export function ModeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  return (
    <Sheet visible={visible} onClose={onClose} title="Mode">
      <ModePicker />
      <Divider />
      <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <T v="label">Week-end automatique</T>
          <T v="small">Samedi et dimanche passent en mode Week-end.</T>
        </View>
        <Toggle value={settings.autoWeekend} onChange={(v) => setSettings({ autoWeekend: v })} />
      </Row>
    </Sheet>
  );
}

export function ModePicker() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const today = new Date();
  const until = settings.intenseUntil ?? dateKey(addDays(today, 13));
  return (
    <View style={{ gap: 10 }}>
      {(['normal', 'intense', 'weekend'] as Mode[]).map((m) => {
        const on = settings.activeMode === m;
        return (
          <Pressable
            key={m}
            onPress={() => {
              tap();
              setSettings({ activeMode: m, ...(m === 'intense' && !settings.intenseUntil ? { intenseUntil: until } : {}) });
            }}
            style={{ borderRadius: 20, padding: S.md, borderWidth: 1, borderColor: on ? C.champagne : C.ivory12, backgroundColor: on ? C.champagneSoft : C.ivory06 }}
          >
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h2" style={{ fontSize: 21 }}>{MODE_LABEL[m]}</T>
              {on && <Icon name="check" size={18} color={C.champagne} stroke={2.2} />}
            </Row>
            <T v="small" style={{ marginTop: 3 }}>{MODE_DESC[m]}</T>
          </Pressable>
        );
      })}
      {settings.activeMode === 'intense' && (
        <View style={{ backgroundColor: C.ivory06, borderRadius: 18, padding: S.md }}>
          <T v="eyebrow">Durée de la période intense</T>
          <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <T v="label" style={{ flex: 1 }}>{settings.intenseUntil ? `Jusqu’au ${longDate(parseKey(settings.intenseUntil)).toLowerCase()} inclus` : 'Sans date de fin'}</T>
            <Row style={{ gap: 6 }}>
              <Chip label="−1 j" onPress={() => setSettings({ intenseUntil: dateKey(addDays(parseKey(until), -1)) })} />
              <Chip label="+1 j" onPress={() => setSettings({ intenseUntil: dateKey(addDays(parseKey(until), 1)) })} />
            </Row>
          </Row>
          <Row style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            <Chip label="1 semaine" onPress={() => setSettings({ intenseUntil: dateKey(addDays(today, 6)) })} />
            <Chip label="2 semaines" onPress={() => setSettings({ intenseUntil: dateKey(addDays(today, 13)) })} />
            <Chip label="Sans fin" active={!settings.intenseUntil} onPress={() => setSettings({ intenseUntil: undefined })} />
          </Row>
          <T v="small" style={{ marginTop: 8 }}>Ensuite, retour automatique au mode Normal.</T>
        </View>
      )}
    </View>
  );
}

/* Éditeur d’étape de routine */
export function StepSheet({ visible, onClose, mode, step, isNew }: { visible: boolean; onClose: () => void; mode: Mode; step: Step | null; isNew?: boolean }) {
  const updateStep = useStore((s) => s.updateStep);
  const addStep = useStore((s) => s.addStep);
  const removeStep = useStore((s) => s.removeStep);
  const [d, setD] = useState<Step | null>(step);
  const [pick, setPick] = useState(false);
  useEffect(() => {
    if (visible) setD(step);
  }, [visible, step]);
  if (!d) return null;
  const set = (p: Partial<Step>) => setD({ ...d, ...p });
  return (
    <Sheet visible={visible} onClose={onClose} title={isNew ? 'Nouvelle étape' : 'Modifier l’étape'}>
      <T v="eyebrow" style={{ marginBottom: 6 }}>Horaire · mode {MODE_LABEL[mode]}</T>
      <Pressable onPress={() => setPick(true)}>
        <T v="display" style={{ fontSize: 46 }}>{d.time}</T>
      </Pressable>
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Nom</T>
      <Field value={d.title} onChangeText={(t) => set({ title: t })} />
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Description</T>
      <Field value={d.desc} onChangeText={(t) => set({ desc: t })} multiline />
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Jours</T>
      <DaysPicker value={d.days} onChange={(days: Weekday[]) => set({ days })} />
      <Row style={{ justifyContent: 'space-between', marginTop: S.lg }}>
        <View style={{ flex: 1 }}>
          <T v="label">Notification</T>
          <T v="small">Rappel programmé sur le téléphone</T>
        </View>
        <Toggle value={d.notify} onChange={(v) => set({ notify: v })} />
      </Row>
      {d.notify && (
        <>
          <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Message du rappel</T>
          <Field value={d.message ?? ''} onChangeText={(t) => set({ message: t })} placeholder={d.desc} />
          <T v="small" style={{ marginTop: 4 }}>{'{name}'} est remplacé par ton prénom.</T>
        </>
      )}
      <Btn
        label="Enregistrer"
        icon="check"
        style={{ marginTop: S.lg }}
        onPress={() => {
          if (isNew) addStep(mode, d);
          else updateStep(mode, d.id, d);
          success();
          onClose();
        }}
      />
      {!isNew && (
        <Btn label="Supprimer l’étape" kind="danger" icon="trash" small style={{ marginTop: S.sm }} onPress={() => { removeStep(mode, d.id); onClose(); }} />
      )}
      <TimeSheet visible={pick} value={d.time} onClose={() => setPick(false)} onPick={(t) => set({ time: t })} />
    </Sheet>
  );
}

export function SmallStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.ivory06, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.ivory12 }}>
      <T v="eyebrow" style={{ fontSize: 9.5 }}>{label}</T>
      <T style={{ fontFamily: F.display, fontSize: 26, color: C.ivory, marginTop: 4 }}>{value}</T>
    </View>
  );
}

export { TimePill };
