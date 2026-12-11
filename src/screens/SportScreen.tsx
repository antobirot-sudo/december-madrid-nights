import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { C, F, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Glass, IconBtn, Row, Segmented, Sheet, T } from '../components/ui';
import { Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { WeekDots } from '../components/week';
import { Bars, HBar } from '../components/charts';
import { AdaptSheet, LogSheet, ProgramDaySheet, RecordDefSheet } from '../components/sheets';
import { Celebrate } from '../components/celebrate';
import { useStore } from '../store';
import { useNav } from '../nav';
import { WorkoutEntry } from '../types';
import { activityShare, bestOf, entriesOf, fmtVal, minutesOf, planFor, sportOf, weekDates, weeklyMinutes, workoutsOn } from '../lib/nival';
import { DAY_NAME, MONTHS, MONTHS_SHORT, addDays, dateKey, fmtDuration, parseKey } from '../lib/time';

type Tab = 'week' | 'records' | 'history';
const STATUS: Record<string, string> = { light: 'Allégée', replace: 'Remplacée', cancel: 'Annulée', rest: 'Repos' };

export default function SportScreen() {
  const route = useRoute();
  const initial = (route.params as { tab?: Tab } | undefined)?.tab ?? 'week';
  const [tab, setTab] = useState<Tab>(initial);
  useEffect(() => { if ((route.params as { tab?: Tab } | undefined)?.tab) setTab((route.params as { tab: Tab }).tab); }, [route.params]);
  const [party, setParty] = useState<{ title: string; sub?: string; icon: string } | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <Screen title="Sport" subtitle="Entraînement et régularité" k={1} heroHeight={250}>
        <Segmented value={tab} onChange={setTab} options={[{ key: 'week', label: 'Week' }, { key: 'records', label: 'Records' }, { key: 'history', label: 'History' }]} />
        {tab === 'week' && <WeekTab onSaved={(n) => setParty(n.length ? { title: 'Nouveau record', sub: n.join(' · '), icon: 'trophy' } : { title: 'Séance enregistrée', icon: 'check' })} />}
        {tab === 'records' && <RecordsTab />}
        {tab === 'history' && <HistoryTab />}
      </Screen>
      <Celebrate show={!!party} title={party?.title ?? ''} sub={party?.sub} icon={party?.icon} onDone={() => setParty(null)} />
    </View>
  );
}

/* ───────── Week ───────── */
function WeekTab({ onSaved }: { onSaved: (newRecords: string[]) => void }) {
  const data = useData();
  const nav = useNav();
  const now = new Date();
  const [offset, setOffset] = useState(0);
  const ref = addDays(now, offset * 7);
  const [sel, setSel] = useState(dateKey(now));
  const [adapt, setAdapt] = useState(false);
  const [log, setLog] = useState(false);
  const [edit, setEdit] = useState<WorkoutEntry | null>(null);
  const [progDay, setProgDay] = useState<number | null>(null);
  const selDate = parseKey(sel);
  const plan = planFor(data, selDate);
  const done = workoutsOn(data, sel);
  const rest = plan.status === 'rest' || plan.status === 'cancel';
  const isFuture = sel > dateKey(now);
  const days = weekDates(ref);
  const weekWs = days.flatMap((d) => workoutsOn(data, dateKey(d)));

  return (
    <>
      <Row style={{ justifyContent: 'space-between', marginTop: S.lg, marginBottom: 8 }}>
        <IconBtn name="back" size={17} color={C.text2} onPress={() => setOffset((o) => o - 1)} />
        <T v="label">{offset === 0 ? 'Cette semaine' : `${days[0].getDate()} ${MONTHS_SHORT[days[0].getMonth()]} – ${days[6].getDate()} ${MONTHS_SHORT[days[6].getMonth()]}`}</T>
        <IconBtn name="chevron" size={17} color={offset < 0 ? C.text2 : C.text3} onPress={() => setOffset((o) => Math.min(0, o + 1))} />
      </Row>
      <Glass>
        <WeekDots data={data} now={ref} selected={sel} onSelect={setSel} showDates />
        <T v="small" style={{ textAlign: 'center', marginTop: 12 }}>{weekWs.length} séance{weekWs.length > 1 ? 's' : ''} · {fmtDuration(minutesOf(weekWs))}</T>
      </Glass>

      {/* Séance du jour sélectionné : carte compacte */}
      <Rise key={sel}>
        <Glass style={{ marginTop: 12 }} strong>
          <Row style={{ gap: 8 }}>
            <T v="eyebrow" style={{ flex: 1 }}>{sel === dateKey(now) ? 'Séance du jour' : `${DAY_NAME[(selDate.getDay() + 6) % 7]} ${selDate.getDate()}`}</T>
            {plan.status !== 'planned' && <View style={styles.badge}><Text style={styles.badgeTxt}>{STATUS[plan.status]}</Text></View>}
          </Row>
          <Text style={styles.title}>{rest ? 'Repos' : plan.groups.join(' · ')}</Text>
          {plan.extra ? <T v="small" style={{ marginTop: 3 }}>{plan.extra}</T> : null}
          {!rest && (
            <Row style={{ gap: 10, marginTop: S.md }}>
              <Btn label="Voir ma séance" icon="play" style={{ flex: 1 }} onPress={() => nav.navigate('Session', { date: sel })} />
              <Btn label="Adapter" kind="ghost" onPress={() => setAdapt(true)} />
            </Row>
          )}
          {rest && <Btn label={plan.status === 'cancel' ? 'Revenir au programme' : 'Adapter'} kind="ghost" style={{ marginTop: S.md }} onPress={() => setAdapt(true)} />}

          {done.length > 0 && (
            <View style={{ marginTop: S.md }}>
              <T v="eyebrow" style={{ marginBottom: 4 }}>Réalisé</T>
              {done.map((w) => <WorkoutRow key={w.id} w={w} onPress={() => setEdit(w)} />)}
            </View>
          )}
          {!isFuture && <Btn label={done.length ? 'Ajouter une activité' : 'Enregistrer ma séance'} icon="plus" kind="soft" style={{ marginTop: S.md }} onPress={() => setLog(true)} />}
        </Glass>
      </Rise>

      <Head eyebrow="Mes priorités" title="Programme de la semaine" />
      <Glass style={{ paddingVertical: 4 }}>
        {data.program.map((d, i) => (
          <Pressable key={i} onPress={() => setProgDay(i)} style={[styles.progRow, i > 0 && styles.sep]}>
            <Text style={styles.progDay}>{DAY_NAME[i].slice(0, 3)}</Text>
            <View style={{ flex: 1 }}>
              <T v="label" style={{ fontSize: 14.5 }} numberOfLines={2}>{d.groups.length ? d.groups.join(' · ') : 'Repos'}</T>
              {d.extra ? <T v="small" numberOfLines={1}>{d.extra}</T> : null}
            </View>
            <Icon name="edit" size={15} color={C.text3} />
          </Pressable>
        ))}
      </Glass>
      <T v="small" style={{ marginTop: 8, paddingHorizontal: 6, color: C.text3 }}>Touche un jour pour changer ses groupes. Pour un seul jour, utilise « Adapter ».</T>

      <AdaptSheet visible={adapt} onClose={() => setAdapt(false)} date={sel} groups={data.program[(selDate.getDay() + 6) % 7]?.groups ?? []} />
      <LogSheet visible={log || !!edit} editing={edit} date={sel} groups={rest ? [] : plan.groups} onClose={() => { setLog(false); setEdit(null); }} onSaved={({ newRecords }) => onSaved(newRecords)} />
      <ProgramDaySheet visible={progDay !== null} weekday={progDay ?? 0} onClose={() => setProgDay(null)} />
    </>
  );
}

export function WorkoutRow({ w, onPress, showDate }: { w: WorkoutEntry; onPress?: () => void; showDate?: boolean }) {
  const d = parseKey(w.date);
  return (
    <Pressable onPress={onPress} style={styles.wRow}>
      <View style={styles.wIc}><Icon name="check" size={14} color={C.accent} stroke={2.4} /></View>
      <View style={{ flex: 1 }}>
        <T v="label" style={{ fontSize: 14.5 }} numberOfLines={1}>{w.title}</T>
        <T v="small" numberOfLines={1}>
          {showDate ? `${DAY_NAME[(d.getDay() + 6) % 7].slice(0, 3)}. ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} · ` : ''}{sportOf(w)}{w.durationSec ? ` · ${fmtDuration(Math.round(w.durationSec / 60))}` : ''}{w.feeling ? ` · ${w.feeling}` : ''}
        </T>
      </View>
      {w.rpe ? <View style={styles.rpe}><Text style={styles.rpeTxt}>{w.rpe}/10</Text></View> : null}
    </Pressable>
  );
}

/* ───────── Records ───────── */
function RecordsTab() {
  const data = useData();
  const nav = useNav();
  const [add, setAdd] = useState(false);
  const list = useMemo(() => data.recordDefs.map((d) => {
    const es = entriesOf(data, d.id);
    return { d, best: bestOf(d, es), last: es[es.length - 1], count: es.length };
  }).sort((a, b) => (b.last?.date ?? b.d.createdAt).localeCompare(a.last?.date ?? a.d.createdAt)), [data]);
  return (
    <>
      <Btn label="Nouveau record" icon="plus" style={{ marginTop: S.lg }} onPress={() => setAdd(true)} />
      {list.length === 0 ? (
        <Glass style={{ marginTop: S.md }}>
          <T v="h3">Aucun record pour l’instant</T>
          <T v="body" style={{ marginTop: 6 }}>Crée tes records : pompes, burpees en 1 min, gainage, tractions, 5 km, vélo, natation, charges de muscu, tests de boxe… Chacun garde son historique et sa courbe.</T>
        </Glass>
      ) : (
        <View style={{ marginTop: S.md, gap: 10 }}>
          {list.map(({ d, best, last, count }, i) => (
            <Rise key={d.id} delay={i * 30}>
              <Glass onPress={() => nav.navigate('Record', { id: d.id })}>
                <Row style={{ gap: 12 }}>
                  <View style={styles.trophy}><Icon name="trophy" size={18} color={C.accent} /></View>
                  <View style={{ flex: 1 }}>
                    <T v="label">{d.name}</T>
                    <T v="small">{count ? `${count} mesure${count > 1 ? 's' : ''} · dernière le ${fmtDay(last!.date)}` : 'Pas encore de mesure'}</T>
                  </View>
                  <Text style={styles.best}>{best ? fmtVal(best.value, d.unit) : '—'}</Text>
                </Row>
              </Glass>
            </Rise>
          ))}
        </View>
      )}
      <RecordDefSheet visible={add} onClose={() => setAdd(false)} onCreated={(id) => nav.navigate('Record', { id })} />
    </>
  );
}

const fmtDay = (k: string) => { const d = parseKey(k); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; };

/* ───────── History ───────── */
function HistoryTab() {
  const data = useData();
  const now = new Date();
  const [edit, setEdit] = useState<WorkoutEntry | null>(null);
  const [limit, setLimit] = useState(30);
  const weeks = weeklyMinutes(data, now, 8);
  const monthStart = dateKey(new Date(now.getFullYear(), now.getMonth(), 1));
  const monthWs = data.workouts.filter((w) => w.date >= monthStart && w.status !== 'rest');
  const share = activityShare(data, dateKey(addDays(now, -59)), dateKey(now));
  const all = data.workouts.filter((w) => w.status !== 'rest').sort((a, b) => b.date.localeCompare(a.date));
  const maxW = Math.max(60, ...weeks.map((w) => w.minutes));
  return (
    <>
      <Row style={{ gap: 10, marginTop: S.lg }}>
        <Stat label="Cette semaine" value={fmtDuration(weeks[weeks.length - 1].minutes)} />
        <Stat label={`En ${MONTHS[now.getMonth()]}`} value={`${monthWs.length} séance${monthWs.length > 1 ? 's' : ''}`} />
      </Row>
      <Head eyebrow="8 dernières semaines" title="Temps de sport" />
      <Glass>
        <Bars values={weeks.map((w) => w.minutes)} labels={weeks.map((w) => w.label)} max={maxW} highlight={weeks.length - 1} height={110} tone={C.accentSoft} />
        <T v="small" style={{ marginTop: 6 }}>Minutes par semaine, séances réellement enregistrées.</T>
      </Glass>
      {share.length > 0 && (
        <>
          <Head eyebrow="60 derniers jours" title="Répartition des activités" />
          <Glass>
            {share.map((s) => <HBar key={s.label} label={s.label} value={s.count} max={share[0].count} display={`${s.count} · ${fmtDuration(s.minutes)}`} />)}
          </Glass>
        </>
      )}
      <Head eyebrow={`${all.length} au total`} title="Séances réalisées" />
      {all.length === 0 ? (
        <Glass><T v="body">Rien d’enregistré pour l’instant. Ta première séance apparaîtra ici.</T></Glass>
      ) : (
        <Glass style={{ paddingVertical: 4 }}>
          {all.slice(0, limit).map((w, i) => <View key={w.id} style={i > 0 ? styles.sep : undefined}><WorkoutRow w={w} showDate onPress={() => setEdit(w)} /></View>)}
          {all.length > limit && <Btn label="Voir plus" kind="ghost" small style={{ marginVertical: 10 }} onPress={() => setLimit((l) => l + 30)} />}
        </Glass>
      )}
      <T v="small" style={{ marginTop: 8, paddingHorizontal: 6, color: C.text3 }}>Touche une séance pour la consulter, la modifier ou la supprimer.</T>
      <EditSheet w={edit} onClose={() => setEdit(null)} />
    </>
  );
}

function EditSheet({ w, onClose }: { w: WorkoutEntry | null; onClose: () => void }) {
  const remove = useStore((s) => s.removeWorkout);
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  useEffect(() => { if (w) setMode('view'); }, [w]);
  if (!w) return null;
  if (mode === 'edit') return <LogSheet visible editing={w} date={w.date} onClose={onClose} onSaved={() => {}} />;
  const d = parseKey(w.date);
  return (
    <ViewSheet title={w.title} onClose={onClose}>
      <T v="small">{DAY_NAME[(d.getDay() + 6) % 7]} {d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}</T>
      <View style={{ marginTop: S.md, gap: 8 }}>
        <Line k="Sport" v={sportOf(w)} />
        {(w.muscles?.length || w.parts?.length) ? <Line k="Muscles" v={(w.muscles ?? w.parts ?? []).join(', ')} /> : null}
        <Line k="Durée" v={w.durationSec ? fmtDuration(Math.round(w.durationSec / 60)) : '—'} />
        <Line k="Difficulté" v={w.rpe ? `${w.rpe}/10` : '—'} />
        {w.feeling ? <Line k="Sensations" v={w.feeling} /> : null}
        {(w.exercises ?? []).map((e, i) => <Line key={i} k={e.name} v={`${e.sets}×${e.reps}${e.kg ? ` · ${String(e.kg).replace('.', ',')} kg` : ''}`} />)}
        {w.notes ? <T v="body" style={{ marginTop: 4, fontStyle: 'italic' }}>« {w.notes} »</T> : null}
      </View>
      <Row style={{ gap: 10, marginTop: S.lg }}>
        <Btn label="Modifier" icon="edit" style={{ flex: 1 }} onPress={() => setMode('edit')} />
        <Btn label="Supprimer" kind="danger" style={{ flex: 1 }} onPress={() => { remove(w.id); onClose(); }} />
      </Row>
    </ViewSheet>
  );
}

function ViewSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <Sheet visible onClose={onClose} title={title}>{children}</Sheet>;
}
function Line({ k, v }: { k: string; v: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', gap: 12 }}>
      <T v="small">{k}</T>
      <T v="label" style={{ fontSize: 14, flexShrink: 1, textAlign: 'right' }}>{v}</T>
    </Row>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Glass style={{ flex: 1 }}>
      <T v="small">{label}</T>
      <Text style={styles.stat}>{value}</Text>
    </Glass>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: F.display, fontSize: THEME === 'A' ? 30 : 24, lineHeight: THEME === 'A' ? 34 : 29, color: C.text, marginTop: 6, letterSpacing: THEME === 'A' ? 0 : -0.5 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: C.accentSoft },
  badgeTxt: { fontFamily: F.semi, fontSize: 11.5, color: C.accent },
  progRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  progDay: { fontFamily: F.semi, fontSize: 13, color: C.accent, width: 34 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  wRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  wIc: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.4, borderColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  rpe: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: C.accentSoft },
  rpeTxt: { fontFamily: F.semi, fontSize: 12, color: C.accent },
  trophy: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  best: { fontFamily: F.display, fontSize: THEME === 'A' ? 24 : 19, color: C.text, letterSpacing: THEME === 'A' ? 0 : -0.4 },
  stat: { fontFamily: F.display, fontSize: THEME === 'A' ? 26 : 21, color: C.text, marginTop: 4, letterSpacing: THEME === 'A' ? 0 : -0.4 },
});
