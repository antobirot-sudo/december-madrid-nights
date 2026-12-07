import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { C, F, S } from '../theme';
import { Btn, Chip, DaysPicker, Divider, Field, Row, Sheet, T, TimePill, TimeSheet, Toggle, tap, success } from './ui';
import { Icon } from './Icon';
import { useStore } from '../store';
import { MODE_DESC, MODE_LABEL } from '../data/defaults';
import { Mode, Step, Weekday } from '../types';
import { addMin, fmtDuration, sleepDuration, dateKey, addDays, longDate, parseKey, fromMin } from '../lib/time';
import { plannedSleep, resolveMode } from '../lib/logic';
import { useData } from './layout';

const toMinS = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/* Ma nuit : s'ouvre seul à la première ouverture de la journée (après 4 h).
   Coucher + réveil → durée calculée, habitude « Dormir suffisamment » cochée si l'objectif est atteint.
   En dessous : les horaires prévus de ce soir et de demain, modifiables. */
export function SleepSheet({ visible, onClose, day, plannedBed, plannedWake, morning }: { visible: boolean; onClose: () => void; day: string; plannedBed: string; plannedWake: string; morning?: boolean }) {
  const log = useStore((s) => s.logs[day]);
  const updateLog = useStore((s) => s.updateLog);
  const updateStep = useStore((s) => s.updateStep);
  const data = useData();
  const target = data.settings.sleepTargetH * 60;
  const [bed, setBed] = useState(plannedBed);
  const [wake, setWake] = useState(plannedWake);
  const [pick, setPick] = useState<'bed' | 'wake' | 'tonight' | 'tomorrow' | null>(null);
  useEffect(() => {
    if (visible) {
      setBed(log?.sleep?.bed ?? plannedBed);
      // Le matin, le réveil proposé est l'heure actuelle (arrondie à 5 min) si elle est plausible.
      const n = new Date();
      const nm = n.getHours() * 60 + n.getMinutes();
      const guess = dateKey(n) === day && nm >= 4 * 60 && nm <= 13 * 60 ? fromMin(Math.floor(nm / 5) * 5) : plannedWake;
      setWake(log?.sleep?.wake ?? guess);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  // Horaires prévus : coucher de ce soir (mode du jour), réveil de demain (mode de demain).
  const d = parseKey(day);
  const modeToday = resolveMode(data.settings, d);
  const modeTomorrow = resolveMode(data.settings, addDays(d, 1));
  const bedStep = data.modes[modeToday].steps.find((x) => x.kind === 'sleep');
  const wakeStep = data.modes[modeTomorrow].steps.find((x) => x.kind === 'wake');
  const tonight = plannedSleep(data, addDays(d, 1));

  const dur = sleepDuration(bed, wake);
  const verdict = dur >= target ? { c: C.sage, t: 'Objectif atteint. « Dormir suffisamment » sera coché.' }
    : dur >= 420 ? { c: C.champagne, t: `${fmtDuration(target - dur)} sous ton objectif. Vise un coucher plus tôt ce soir.` }
    : { c: C.berry, t: 'Nuit courte : l’appli te proposera du repos au lieu du sport.' };
  const early = toMinS(bed) >= 18 * 60 && toMinS(bed) <= 22 * 60 + 30;
  const save = () => {
    updateLog(day, (l) => ({ ...l, sleep: { bed, wake }, habits: { ...l.habits, 'h-sleep': dur >= target, 'h-early': toMinS(bed) >= 18 * 60 && toMinS(bed) <= 22 * 60 + 30 } }));
    success();
    onClose();
  };
  const tile = (label: string, value: string, onPress: () => void, small?: boolean) => (
    <Pressable style={{ flex: 1 }} onPress={() => { tap(); onPress(); }}>
      <View style={{ backgroundColor: C.fill, borderRadius: 18, padding: small ? 12 : S.md }}>
        <T v="eyebrow">{label}</T>
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <T v={small ? 'h3' : 'title'}>{value}</T>
          <Icon name="edit" size={14} color={C.ivory50} />
        </Row>
      </View>
    </Pressable>
  );
  return (
    <Sheet visible={visible} onClose={onClose} title={morning ? 'Bonjour. Ta nuit ?' : 'Ma nuit'}>
      <Row style={{ gap: S.sm }}>
        {tile('Couché à', bed, () => setPick('bed'))}
        {tile('Réveillé à', wake, () => setPick('wake'))}
      </Row>
      <T v="display" style={{ marginTop: S.md, textAlign: 'center', fontSize: 34, lineHeight: 38 }}>{fmtDuration(dur)}</T>
      <T v="small" style={{ textAlign: 'center', color: verdict.c, marginTop: 4 }}>{verdict.t}</T>
      <T v="small" style={{ textAlign: 'center', color: early ? C.sage : C.ivory50, marginTop: 2 }}>{early ? 'Couché avant 22:30 : « Au lit entre 22:00 et 22:30 » sera coché.' : 'Couché après 22:30 : vise 22:00–22:30 ce soir.'}</T>
      <Btn label="Enregistrer ma nuit" icon="check" style={{ marginTop: S.md }} onPress={save} />
      {morning && <Btn label="Plus tard" kind="ghost" small style={{ marginTop: S.sm }} onPress={onClose} />}
      {!morning && log?.sleep && <Btn label="Effacer" kind="ghost" small style={{ marginTop: S.sm }} onPress={() => { updateLog(day, (l) => ({ ...l, sleep: undefined })); onClose(); }} />}

      <Divider />
      <T v="eyebrow">Prévu ce soir · {fmtDuration(tonight.inBedMin)} au lit</T>
      <Row style={{ gap: S.sm, marginTop: 8 }}>
        {tile(`Coucher · ${MODE_LABEL[modeToday]}`, bedStep?.time ?? tonight.bed, () => setPick('tonight'), true)}
        {tile(`Réveil demain · ${MODE_LABEL[modeTomorrow]}`, wakeStep?.time ?? tonight.wake, () => setPick('tomorrow'), true)}
      </Row>
      <T v="small" style={{ marginTop: 10 }}>Ces heures viennent de tes routines : les changer ici les change pour tous les jours du même mode. Ton objectif de sommeil ({String(data.settings.sleepTargetH).replace('.', ',')} h) se règle dans Profil.</T>

      <TimeSheet
        visible={pick !== null}
        value={pick === 'bed' ? bed : pick === 'wake' ? wake : pick === 'tonight' ? bedStep?.time ?? '23:00' : wakeStep?.time ?? '07:00'}
        title={pick === 'bed' ? 'Heure de coucher' : pick === 'wake' ? 'Heure de réveil' : pick === 'tonight' ? `Coucher prévu · ${MODE_LABEL[modeToday]}` : `Réveil prévu · ${MODE_LABEL[modeTomorrow]}`}
        onClose={() => setPick(null)}
        onPick={(t) => {
          if (pick === 'bed') setBed(t);
          else if (pick === 'wake') setWake(t);
          else if (pick === 'tonight' && bedStep) updateStep(modeToday, bedStep.id, { time: t });
          else if (pick === 'tomorrow' && wakeStep) updateStep(modeTomorrow, wakeStep.id, { time: t });
        }}
      />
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
