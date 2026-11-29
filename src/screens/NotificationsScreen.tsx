import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { C, S } from '../theme';
import { HeroTitle, Screen, useData } from '../components/layout';
import { Btn, Chip, DaysPicker, Field, Glass, Row, SectionTitle, SettingRow, Sheet, T, TimePill, TimeSheet, Toggle, success } from '../components/ui';
import { Icon } from '../components/Icon';
import { useStore } from '../store';
import { Mode, Step } from '../types';
import { MODE_LABEL } from '../data/defaults';
import { NOTIF_SUPPORTED, PermState, getPermission, openSystemSettings, requestPermission, reschedule, scheduledCount, sendTest } from '../lib/notifications';
import { resolveMode } from '../lib/logic';
import { deviceTimeZone, longDate } from '../lib/time';

export default function NotificationsScreen() {
  const data = useData();
  const st = data.settings;
  const [mode, setMode] = useState<Mode>(resolveMode(st, new Date()));
  const [perm, setPerm] = useState<PermState>('undetermined');
  const [info, setInfo] = useState<{ count: number; last?: Date }>({ count: 0 });
  const [timeFor, setTimeFor] = useState<Step | null>(null);
  const [msgFor, setMsgFor] = useState<Step | null>(null);
  const [testSent, setTestSent] = useState(false);
  const updateStep = useStore((s) => s.updateStep);
  const setSettings = useStore((s) => s.setSettings);
  const tz = deviceTimeZone();

  const refresh = useCallback(async () => {
    setPerm(await getPermission());
    setInfo(await scheduledCount());
  }, []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));
  useEffect(() => {
    const t = setTimeout(refresh, 1500); // après la reprogrammation automatique
    return () => clearTimeout(t);
  }, [data, refresh]);

  const steps = [...data.modes[mode].steps].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <Screen title="Rappels" scene="evening" heroHeight={280} back tabs={false} hero={<HeroTitle eyebrow="Notifications" title="Rappels intelligents" subtitle="Au bon moment, jamais pendant les cours." />}>
      {!NOTIF_SUPPORTED ? (
        <Glass style={{ borderColor: 'rgba(229,154,85,0.4)' }}>
          <T v="h3">Aperçu web</T>
          <T v="body" style={{ marginTop: 4 }}>Les notifications programmées fonctionnent uniquement dans l’application Android ou iOS installée, pas dans ce navigateur.</T>
        </Glass>
      ) : (
        <Glass blur>
          <Row style={{ gap: 12 }}>
            <View style={[styles.status, { backgroundColor: perm === 'granted' ? 'rgba(157,184,160,0.18)' : C.amberSoft }]}>
              <Icon name={perm === 'granted' ? 'bell' : 'belloff'} size={20} color={perm === 'granted' ? C.sage : C.amber} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="h3">{perm === 'granted' ? 'Autorisées' : perm === 'denied' ? 'Bloquées dans les réglages' : 'Pas encore autorisées'}</T>
              <T v="small">
                {perm === 'granted'
                  ? `${info.count} rappels programmés${info.last ? ` jusqu’au ${longDate(info.last).toLowerCase()}` : ''}`
                  : 'Sans autorisation, aucun rappel ne peut arriver.'}
              </T>
            </View>
          </Row>
          <Row style={{ gap: 8, marginTop: S.md, flexWrap: 'wrap' }}>
            {perm !== 'granted' && perm !== 'denied' && (
              <Btn small label="Autoriser" icon="bell" onPress={async () => { const p = await requestPermission(); setPerm(p); if (p === 'granted') { await reschedule(data); refresh(); } }} />
            )}
            {perm === 'denied' && <Btn small label="Ouvrir les réglages" onPress={openSystemSettings} />}
            {perm === 'granted' && (
              <Btn small label={testSent ? 'Arrive dans 5 s…' : 'Notification de test'} icon="sparkle" onPress={async () => { await sendTest(st.name); setTestSent(true); success(); setTimeout(() => setTestSent(false), 6000); }} />
            )}
            {perm === 'granted' && <Btn small kind="ghost" label="Reprogrammer" onPress={async () => { await reschedule(data); refresh(); success(); }} />}
          </Row>
          <T v="small" style={{ marginTop: S.md }}>
            Chaque rappel propose « Fait ✓ », « +5 », « +15 » ou « +30 min ». Les 14 prochains jours sont programmés et recalculés à chaque modification et à chaque ouverture de l’appli.
          </T>
        </Glass>
      )}

      <Glass style={{ marginTop: S.md, paddingVertical: 6 }}>
        <SettingRow icon="book" label="Silence pendant les cours" hint={`${st.schoolStart} – ${st.schoolEnd}, lundi au vendredi`} right={<Toggle value={st.quietDuringSchool} onChange={(v) => setSettings({ quietDuringSchool: v })} />} />
        <SettingRow icon="calendar" label="Fuseau horaire" hint={tz === 'Europe/Madrid' ? 'Europe/Madrid ✓' : `Téléphone réglé sur ${tz}. Les rappels suivent l’heure du téléphone : règle-le sur Madrid.`} />
      </Glass>

      <SectionTitle eyebrow="Par mode" title="Tes rappels" />
      <Row style={{ gap: 8, marginBottom: S.md }}>
        {(['normal', 'intense', 'weekend'] as Mode[]).map((m) => (
          <Chip key={m} label={MODE_LABEL[m]} active={mode === m} onPress={() => setMode(m)} />
        ))}
      </Row>
      <Glass style={{ paddingVertical: 4 }}>
        {steps.map((s, i) => (
          <View key={s.id} style={[styles.row, i > 0 && styles.sep]}>
            <Row style={{ gap: 10 }}>
              <TimePill value={s.time} onPress={() => setTimeFor(s)} muted={!s.notify} />
              <T v="h3" style={{ flex: 1, opacity: s.notify ? 1 : 0.5 }} numberOfLines={1}>{s.title}</T>
              <Toggle value={s.notify} onChange={(v) => updateStep(mode, s.id, { notify: v })} />
            </Row>
            {s.notify && (
              <T v="small" style={{ marginTop: 6, marginLeft: 2 }} onPress={() => setMsgFor(s)}>
                « {(s.message || s.desc).replace('{name}', st.name || '')} » <T v="small" style={{ color: C.champagne }}>· modifier</T>
              </T>
            )}
          </View>
        ))}
      </Glass>

      <Glass style={{ marginTop: S.md }}>
        <Row style={{ gap: 10 }}>
          <Icon name="sparkle" size={18} color={C.champagne} />
          <T v="h3" style={{ flex: 1 }}>Sur ton Samsung</T>
        </Row>
        <T v="small" style={{ marginTop: 6 }}>
          Pour des rappels à l’heure pile : Paramètres → Applications → DECEMBER → Batterie → « Non restreinte ». Sinon One UI peut les retarder de quelques minutes.
        </T>
      </Glass>

      <TimeSheet visible={!!timeFor} value={timeFor?.time ?? '07:00'} title={timeFor?.title} onClose={() => setTimeFor(null)} onPick={(t) => timeFor && updateStep(mode, timeFor.id, { time: t })} />
      <MessageSheet step={msgFor} mode={mode} onClose={() => setMsgFor(null)} />
    </Screen>
  );
}

function MessageSheet({ step, mode, onClose }: { step: Step | null; mode: Mode; onClose: () => void }) {
  const updateStep = useStore((s) => s.updateStep);
  const [msg, setMsg] = useState('');
  const [days, setDays] = useState(step?.days ?? []);
  useEffect(() => {
    setMsg(step?.message ?? step?.desc ?? '');
    setDays(step?.days ?? []);
  }, [step]);
  if (!step) return null;
  return (
    <Sheet visible={!!step} onClose={onClose} title={step.title}>
      <T v="eyebrow" style={{ marginBottom: 6 }}>Message</T>
      <Field value={msg} onChangeText={setMsg} multiline />
      <T v="small" style={{ marginTop: 4 }}>{'{name}'} = ton prénom</T>
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Répétition</T>
      <DaysPicker value={days} onChange={setDays} />
      <Btn label="Enregistrer" icon="check" style={{ marginTop: S.lg }} onPress={() => { updateStep(mode, step.id, { message: msg, days }); success(); onClose(); }} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  status: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  row: { paddingVertical: 12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 },
});
