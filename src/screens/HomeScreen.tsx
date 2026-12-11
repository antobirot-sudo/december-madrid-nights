import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F, IS_DARK, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Glass, Row, T, useNow } from '../components/ui';
import { AnimRing, Press, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { WeekDots } from '../components/week';
import { LogSheet, SleepSheet } from '../components/sheets';
import { Celebrate } from '../components/celebrate';
import { useStore } from '../store';
import { useNav } from '../nav';
import { ADVENT } from '../data/advent';
import { adventDay } from '../lib/logic';
import { minutesOf, planFor, planTitle, sleepOf, weekDates, workoutsOn } from '../lib/nival';
import { DAY_NAME, MONTHS, dateKey, fmtDuration } from '../lib/time';

const STATUS: Record<string, string> = { light: 'Allégée', replace: 'Remplacée', cancel: 'Annulée' };

export default function HomeScreen() {
  const data = useData();
  const now = useNow(60000);
  const nav = useNav();
  const today = dateKey(now);
  const hydrated = useStore((s) => s.hydrated);
  const [sleepOpen, setSleepOpen] = useState<null | 'morning' | 'edit'>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [party, setParty] = useState<{ title: string; sub?: string; icon: string } | null>(null);

  // Premier passage de la journée (à partir de 4 h) : on demande la nuit, une seule fois.
  useEffect(() => {
    if (!hydrated) return;
    if (now.getHours() >= 4 && !data.sleep[today] && data.settings.lastMorning !== today) setSleepOpen('morning');
  }, [hydrated, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const plan = planFor(data, now);
  const doneToday = workoutsOn(data, today);
  const sleep = sleepOf(data, today);
  const target = (data.settings.sleepTargetH || 8) * 60;
  const aDay = adventDay(now);
  const challenge = aDay ? ADVENT.find((c) => c.day === aDay) : undefined;
  const weekWs = weekDates(now).flatMap((d) => workoutsOn(data, dateKey(d)));
  const h = now.getHours();
  const hello = h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
  const name = data.settings.name?.trim();
  const rest = plan.status === 'rest' || plan.status === 'cancel';

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title={`${hello}${name ? `,\n${name}` : ''}`}
        subtitle={`${DAY_NAME[(now.getDay() + 6) % 7]} ${now.getDate()} ${MONTHS[now.getMonth()]}`}
        heroHeight={330}
        right={
          <Press onPress={() => nav.navigate('Settings')} scaleTo={0.9} style={styles.avatar} accessibilityLabel="Réglages">
            {name ? <Text style={styles.initial}>{name[0].toUpperCase()}</Text> : <Icon name="gear" size={18} color={C.text} />}
          </Press>
        }
      >
        {/* Séance du jour */}
        <Rise>
          <View style={[styles.hero, IS_DARK ? styles.heroB : styles.heroA]}>
            <Row style={{ gap: 8 }}>
              <T v="eyebrow" style={{ color: IS_DARK ? C.text2 : 'rgba(251,247,242,0.75)', flex: 1 }}>Séance du jour</T>
              {plan.override && <View style={styles.badge}><Text style={styles.badgeTxt}>{STATUS[plan.override.status]}</Text></View>}
              {doneToday.length > 0 && <View style={styles.badge}><Icon name="check" size={12} color={heroInk} stroke={2.6} /><Text style={styles.badgeTxt}>Faite</Text></View>}
            </Row>
            <Text style={styles.heroTitle}>{rest ? 'Repos' : plan.groups.join(' · ')}</Text>
            {plan.extra ? <T v="small" style={{ color: heroInk2, marginTop: 4 }}>{plan.extra}</T> : null}
            <Row style={{ gap: 10, marginTop: S.md }}>
              {!rest && (
                <Press onPress={() => nav.navigate('Session', { date: today })} style={[styles.heroBtn, { flex: 1 }]}>
                  <Icon name="play" size={15} color={IS_DARK ? C.onAccent : C.accent} stroke={2} />
                  <Text style={styles.heroBtnTxt}>Voir ma séance</Text>
                </Press>
              )}
              <Press onPress={() => setLogOpen(true)} style={[styles.heroGhost, rest && { flex: 1 }]} accessibilityLabel="Enregistrer une activité">
                <Icon name="plus" size={16} color={heroInk} stroke={2} />
                {rest && <Text style={[styles.heroBtnTxt, { color: heroInk }]}>Enregistrer une activité</Text>}
              </Press>
            </Row>
          </View>
        </Rise>

        {/* Sommeil + défi */}
        <Row style={{ gap: 12, marginTop: 12, alignItems: 'stretch' }}>
          <Glass style={{ flex: 1 }} onPress={() => (sleep ? nav.navigate('Sleep') : setSleepOpen('edit'))}>
            <Row style={{ gap: 6 }}>
              <Icon name="moon" size={16} color={C.accent} />
              <T v="label" style={{ fontSize: 14 }}>Sommeil</T>
            </Row>
            <Row style={{ marginTop: 10, justifyContent: 'space-between' }}>
              <View>
                <Text style={styles.metric}>{sleep ? fmtDuration(sleep.minutes) : '—'}</Text>
                <T v="small">{sleep ? (sleep.quality ? `Qualité ${sleep.quality}/5` : 'Cette nuit') : 'À renseigner'}</T>
              </View>
              <AnimRing ratio={sleep ? sleep.minutes / target : 0} size={44} stroke={5} />
            </Row>
          </Glass>
          {challenge ? (
            <Glass style={{ flex: 1 }} onPress={() => nav.navigate('Tabs', { screen: 'Advent' })}>
              <Row style={{ gap: 6 }}>
                <Icon name="gift" size={16} color={C.accent} />
                <T v="label" style={{ fontSize: 14 }}>Défi {challenge.day}</T>
                {data.advent[challenge.day] && <Icon name="check" size={15} color={C.good} stroke={2.4} />}
              </Row>
              <T v="h3" style={{ marginTop: 10 }} numberOfLines={2}>{challenge.title}</T>
              <T v="small" numberOfLines={1}>{data.advent[challenge.day] ? 'Validé' : 'À relever aujourd’hui'}</T>
            </Glass>
          ) : (
            <Glass style={{ flex: 1 }} onPress={() => nav.navigate('Tabs', { screen: 'Sport' })}>
              <Row style={{ gap: 6 }}>
                <Icon name="dumbbell" size={16} color={C.accent} />
                <T v="label" style={{ fontSize: 14 }}>Semaine</T>
              </Row>
              <Text style={[styles.metric, { marginTop: 10 }]}>{weekWs.length}</Text>
              <T v="small">séance{weekWs.length > 1 ? 's' : ''} · {fmtDuration(minutesOf(weekWs))}</T>
            </Glass>
          )}
        </Row>

        <Head eyebrow="Cette semaine" title="Ma semaine sportive" action={<T v="small">{weekWs.length} séance{weekWs.length > 1 ? 's' : ''} · {fmtDuration(minutesOf(weekWs))}</T>} />
        <Glass onPress={() => nav.navigate('Tabs', { screen: 'Sport' })}>
          <WeekDots data={data} now={now} />
        </Glass>

        <Btn label="Enregistrer une activité" icon="plus" kind="soft" style={{ marginTop: S.lg }} onPress={() => setLogOpen(true)} />
      </Screen>

      <SleepSheet visible={!!sleepOpen} morning={sleepOpen === 'morning'} date={today} onClose={() => setSleepOpen(null)} />
      <LogSheet visible={logOpen} date={today} groups={rest ? [] : plan.groups} onClose={() => setLogOpen(false)} onSaved={({ newRecords }) => setParty(newRecords.length ? { title: 'Nouveau record', sub: newRecords.join(' · '), icon: 'trophy' } : { title: 'Séance enregistrée', icon: 'check' })} />
      <Celebrate show={!!party} title={party?.title ?? ''} sub={party?.sub} icon={party?.icon} onDone={() => setParty(null)} />
    </View>
  );
}

const heroInk = IS_DARK ? C.text : '#FBF7F2';
const heroInk2 = IS_DARK ? C.text2 : 'rgba(251,247,242,0.78)';

const styles = StyleSheet.create({
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  initial: { fontFamily: F.semi, fontSize: 17, color: C.text },
  hero: { borderRadius: 28, padding: S.lg, overflow: 'hidden' },
  heroA: { backgroundColor: C.accent },
  heroB: { backgroundColor: C.cardHero, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  heroTitle: { fontFamily: F.display, fontSize: THEME === 'A' ? 32 : 26, lineHeight: THEME === 'A' ? 36 : 31, color: heroInk, marginTop: 8, letterSpacing: THEME === 'A' ? 0 : -0.6 },
  heroBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 999, backgroundColor: IS_DARK ? C.accent : '#FBF7F2' },
  heroBtnTxt: { fontFamily: F.semi, fontSize: 15.5, color: IS_DARK ? C.onAccent : C.accent },
  heroGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: IS_DARK ? C.border : 'rgba(251,247,242,0.4)' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: IS_DARK ? C.fillStrong : 'rgba(251,247,242,0.18)' },
  badgeTxt: { fontFamily: F.semi, fontSize: 11.5, color: heroInk },
  metric: { fontFamily: F.display, fontSize: THEME === 'A' ? 30 : 26, color: C.text, letterSpacing: THEME === 'A' ? 0 : -0.6 },
});
