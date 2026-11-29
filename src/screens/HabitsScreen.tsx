import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F, S } from '../theme';
import { PosterTitle, Screen, Tagline, useData } from '../components/layout';
import { Btn, Chip, DaysPicker, Field, Glass, IconBtn, Row, Segmented, SectionTitle, Sheet, T, TimeSheet, Toggle, tap, success } from '../components/ui';
import { Icon } from '../components/Icon';
import { CheckBubble } from '../components/anim';
import { SmallStat } from '../components/sheets';
import { useStore } from '../store';
import { Habit, Mode } from '../types';
import { habitRatio, habitsFor, logFor } from '../lib/logic';
import { DAY_SHORT, MONTHS, addDays, dateKey, longDate, parseKey, uid, weekdayOf } from '../lib/time';
import { HABIT_GROUPS, MODE_LABEL } from '../data/defaults';
import { VisageSection } from '../components/Visage';
import { HabitGuideSheet } from '../components/GuideSheet';
import { RouteProp, useRoute } from '@react-navigation/native';
import { TabParams } from '../nav';

const ICONS = ['sun', 'drop', 'bowl', 'bolt', 'book', 'bag', 'clock', 'bag2', 'moon', 'leaf', 'sparkle', 'wave', 'mountain', 'edit', 'calendar'];

export default function HabitsScreen() {
  const data = useData();
  const now = new Date();
  const todayKey = dateKey(now);
  const [selKey, setSelKey] = useState(todayKey);
  const [view, setView] = useState<'week' | 'month'>('week');
  const [edit, setEdit] = useState<{ h: Habit; isNew?: boolean } | null>(null);
  const [guide, setGuide] = useState<Habit | null>(null);
  const toggleHabit = useStore((s) => s.toggleHabit);
  const route = useRoute<RouteProp<TabParams, 'Habits'>>();
  const [seg, setSeg] = useState<'habits' | 'visage'>(route.params?.segment ?? 'habits');
  React.useEffect(() => {
    if (route.params?.segment) setSeg(route.params.segment);
  }, [route.params?.segment]);

  const sel = parseKey(selKey);
  const list = habitsFor(data, sel);
  const log = logFor(data, selKey);

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(now, i - weekdayOf(now))), []); // eslint-disable-line react-hooks/exhaustive-deps
  const month = useMemo(() => {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return { offset: weekdayOf(first), days, y: now.getFullYear(), m: now.getMonth() };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const monthPrefix = todayKey.slice(0, 7);
  const monthLogs = Object.entries(data.logs).filter(([k]) => k.startsWith(monthPrefix));
  const totalDone = monthLogs.reduce((a, [, l]) => a + Object.keys(l.habits).length, 0);
  const activeDays = monthLogs.filter(([, l]) => Object.keys(l.habits).length > 0).length;

  return (
    <Screen title={seg === 'visage' ? 'Visage' : 'Habitudes'} scene={seg === 'visage' ? 'dawn' : 'plaza'} heroHeight={340} hero={seg === 'visage' ? <PosterTitle top="Visage" gold="Objectif Noël" sub="Santé d’abord" /> : <PosterTitle top="Habitudes" sub="Décembre — le système" />}>
      <Segmented value={seg} onChange={setSeg} options={[{ key: 'habits', label: 'Habitudes' }, { key: 'visage', label: 'Visage · Noël' }]} />
      {seg === 'visage' ? (
        <VisageSection data={data} />
      ) : (
      <>
      <Row style={{ gap: 10, marginTop: S.md }}>
        <SmallStat label="Accomplies ce mois" value={String(totalDone)} />
        <SmallStat label="Jours actifs" value={String(activeDays)} />
      </Row>

      <SectionTitle
        eyebrow={selKey === todayKey ? 'Aujourd’hui' : longDate(sel)}
        title={`${list.filter((h) => log.habits[h.id]).length} sur ${list.length}`}
        action={<IconBtn name="plus" color={C.champagne} onPress={() => setEdit({ isNew: true, h: { id: uid(), title: '', icon: 'sparkle', group: 'vie', days: [0, 1, 2, 3, 4, 5, 6], reminder: false, reminderTime: '18:00' } })} />}
      />
      {HABIT_GROUPS.map((g) => {
        const items = list.filter((h) => (h.group ?? 'vie') === g.key);
        if (!items.length) return null;
        return (
          <View key={g.key} style={{ marginBottom: S.md }}>
            <T v="eyebrow" style={{ marginBottom: 8, marginLeft: 4 }}>{g.label} · {items.filter((h) => log.habits[h.id]).length}/{items.length}</T>
            <Glass style={{ paddingVertical: 6 }}>
              {items.map((h, i) => {
                const on = !!log.habits[h.id];
                return (
                  <View key={h.id} style={[styles.row, i > 0 && styles.sep]}>
                    <CheckBubble on={on} icon={h.icon} size={42} onPress={() => { tap(); toggleHabit(selKey, h.id); }} />
                    <Pressable style={{ flex: 1 }} onPress={() => setGuide(h)}>
                      <T v="h3" style={{ opacity: on ? 0.6 : 1 }}>{h.title}</T>
                      <T v="small">{h.days.length === 7 ? 'Tous les jours' : h.days.map((d) => DAY_SHORT[d]).join(' ')}{h.reminder ? ` · rappel ${h.reminderTime}` : ''}</T>
                    </Pressable>
                    <IconBtn name="edit" size={16} color={C.ivory30} onPress={() => setEdit({ h })} />
                  </View>
                );
              })}
            </Glass>
          </View>
        );
      })}
      {list.length === 0 && <Glass><T v="body">Aucune habitude prévue ce jour-là.</T></Glass>}
      {selKey !== todayKey && <Btn small kind="ghost" label="Revenir à aujourd’hui" style={{ marginTop: S.sm, alignSelf: 'center' }} onPress={() => setSelKey(todayKey)} />}

      <SectionTitle eyebrow="Vue d’ensemble" title={view === 'week' ? 'Cette semaine' : `${MONTHS[month.m][0].toUpperCase()}${MONTHS[month.m].slice(1)}`} />
      <Segmented value={view} onChange={setView} options={[{ key: 'week', label: 'Semaine' }, { key: 'month', label: 'Mois' }]} />

      {view === 'week' ? (
        <Glass style={{ marginTop: S.md, padding: S.md }}>
          <Row style={{ marginBottom: 8 }}>
            <View style={{ flex: 1 }} />
            {week.map((d, i) => (
              <Pressable key={i} onPress={() => setSelKey(dateKey(d))} style={{ width: 30, alignItems: 'center' }}>
                <T v="eyebrow" style={{ fontSize: 9.5, color: dateKey(d) === selKey ? C.amber : C.champagne }}>{DAY_SHORT[i]}</T>
                <T style={{ fontFamily: F.semi, fontSize: 10, color: C.ivory50 }}>{d.getDate()}</T>
              </Pressable>
            ))}
          </Row>
          {data.habits.map((h) => (
            <Row key={h.id} style={{ paddingVertical: 5 }}>
              <T v="small" style={{ flex: 1, color: C.ivory70 }} numberOfLines={1}>{h.title}</T>
              {week.map((d, i) => {
                const k = dateKey(d);
                const planned = habitsFor(data, d).some((x) => x.id === h.id);
                const on = !!data.logs[k]?.habits[h.id];
                return (
                  <Pressable key={i} disabled={!planned} onPress={() => { tap(); toggleHabit(k, h.id); }} style={{ width: 30, alignItems: 'center' }}>
                    <View style={[styles.cellDot, !planned && { opacity: 0.15 }, on && { backgroundColor: C.champagne, borderColor: C.champagne }]} />
                  </Pressable>
                );
              })}
            </Row>
          ))}
        </Glass>
      ) : (
        <Glass style={{ marginTop: S.md, padding: S.md }}>
          <Row style={{ marginBottom: 6 }}>
            {DAY_SHORT.map((d, i) => (
              <T key={i} v="eyebrow" style={{ flex: 1, textAlign: 'center', fontSize: 9.5 }}>{d}</T>
            ))}
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {Array.from({ length: month.offset }, (_, i) => (
              <View key={`e${i}`} style={styles.mCell} />
            ))}
            {Array.from({ length: month.days }, (_, i) => {
              const d = new Date(month.y, month.m, i + 1);
              const k = dateKey(d);
              const ratio = habitRatio(data, d) ?? 0;
              const future = d > now;
              const selected = k === selKey;
              return (
                <Pressable key={k} style={styles.mCell} onPress={() => { tap(); setSelKey(k); }}>
                  <View style={[styles.mInner, { backgroundColor: ratio > 0 ? `rgba(210,188,144,${0.15 + ratio * 0.75})` : C.ivory06 }, selected && { borderColor: C.amber, borderWidth: 1.5 }, future && { opacity: 0.4 }]}>
                    <T style={{ fontFamily: F.semi, fontSize: 12, color: ratio > 0.6 ? C.ink : C.ivory70 }}>{i + 1}</T>
                    {k === `${month.y}-12-25` && <T style={{ fontSize: 7, color: C.amber, position: 'absolute', top: 2, right: 4 }}>✦</T>}
                  </View>
                </Pressable>
              );
            })}
          </View>
          <T v="small" style={{ marginTop: 8 }}>Plus la case est dorée, plus la journée a été remplie. Touche un jour pour le compléter.</T>
        </Glass>
      )}

      </>
      )}
      <Tagline text="La régularité bat la perfection." sub="Une journée différente ne fait rien perdre." />
      <HabitSheet edit={edit} onClose={() => setEdit(null)} />
      <HabitGuideSheet habit={guide} day={selKey} onClose={() => setGuide(null)} />
    </Screen>
  );
}

function HabitSheet({ edit, onClose }: { edit: { h: Habit; isNew?: boolean } | null; onClose: () => void }) {
  const upsert = useStore((s) => s.upsertHabit);
  const remove = useStore((s) => s.removeHabit);
  const modes = useStore((s) => s.modes);
  const setModeHabits = useStore((s) => s.setModeHabits);
  const [h, setH] = useState<Habit | null>(null);
  const [pick, setPick] = useState(false);
  React.useEffect(() => setH(edit?.h ?? null), [edit]);
  if (!h || !edit) return null;
  return (
    <Sheet visible={!!edit} onClose={onClose} title={edit.isNew ? 'Nouvelle habitude' : 'Habitude'}>
      <T v="eyebrow" style={{ marginBottom: 6 }}>Nom</T>
      <Field value={h.title} onChangeText={(t) => setH({ ...h, title: t })} placeholder="Ex. Lire 10 pages" autoFocus={edit.isNew} />
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Icône</T>
      <Row style={{ gap: 6, flexWrap: 'wrap' }}>
        {ICONS.map((ic) => (
          <Pressable key={ic} onPress={() => setH({ ...h, icon: ic })} style={[styles.ic, h.icon === ic && { backgroundColor: C.champagne }]}>
            <Icon name={ic} size={17} color={h.icon === ic ? C.ink : C.champagne} />
          </Pressable>
        ))}
      </Row>
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Catégorie</T>
      <Row style={{ gap: 6 }}>
        {HABIT_GROUPS.map((g) => (
          <Chip key={g.key} label={g.label} active={(h.group ?? 'vie') === g.key} onPress={() => setH({ ...h, group: g.key })} />
        ))}
      </Row>
      <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Jours concernés</T>
      <DaysPicker value={h.days} onChange={(days) => setH({ ...h, days })} />
      {!edit.isNew && (
        <>
          <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 8 }}>Active dans les modes</T>
          <Row style={{ gap: 6 }}>
            {(['normal', 'intense', 'weekend'] as Mode[]).map((m) => {
              const on = modes[m].habitIds.includes(h.id);
              return <Chip key={m} label={MODE_LABEL[m]} active={on} onPress={() => setModeHabits(m, on ? modes[m].habitIds.filter((x) => x !== h.id) : [...modes[m].habitIds, h.id])} />;
            })}
          </Row>
        </>
      )}
      <Row style={{ justifyContent: 'space-between', marginTop: S.lg }}>
        <View style={{ flex: 1 }}>
          <T v="label">Rappel</T>
          <T v="small">Notification les jours concernés</T>
        </View>
        {h.reminder && (
          <Pressable onPress={() => setPick(true)} style={{ marginRight: 12 }}>
            <T v="time">{h.reminderTime}</T>
          </Pressable>
        )}
        <Toggle value={h.reminder} onChange={(v) => setH({ ...h, reminder: v })} />
      </Row>
      <Btn
        label="Enregistrer"
        icon="check"
        disabled={!h.title.trim()}
        style={{ marginTop: S.lg }}
        onPress={() => {
          upsert({ ...h, title: h.title.trim() });
          success();
          onClose();
        }}
      />
      {!edit.isNew && <Btn small kind="danger" icon="trash" label="Supprimer" style={{ marginTop: S.sm }} onPress={() => { remove(h.id); onClose(); }} />}
      <TimeSheet visible={pick} value={h.reminderTime} onClose={() => setPick(false)} onPick={(t) => setH({ ...h, reminderTime: t })} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.separator },
  check: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.champagneLine, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: C.champagne, borderColor: C.champagne },
  cellDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: C.ivory30 },
  mCell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  mInner: { flex: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  ic: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ivory06 },
});
