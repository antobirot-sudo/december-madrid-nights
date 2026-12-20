import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { C, F, IS_DARK, S, photo } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Glass, Row, T, useNow } from '../components/ui';
import { AnimRing, Press, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { WeekDots } from '../components/week';
import { StatsWidget } from '../components/StatsWidget';
import { LogSheet, SleepSheet } from '../components/sheets';
import { Celebrate } from '../components/celebrate';
import { useStore } from '../store';
import { useNav } from '../nav';
import { ADVENT } from '../data/advent';
import { adventDay } from '../lib/logic';
import { exercisesFor, fmtLiters, minutesOf, planFor, sleepOf, waterGoal, waterOf, weekDates, workoutsOn } from '../lib/nival';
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
  const [statsOpen, setStatsOpen] = useState(false);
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
  const exCount = exercisesFor(data, plan.groups).reduce((a, g) => a + g.list.length, 0);
  const water = waterOf(data, today);
  const goalMl = waterGoal(data);
  const addWater = useStore((s) => s.addWater);

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title={`${hello}${name ? `,\n${name}` : ''}`}
        subtitle={`${DAY_NAME[(now.getDay() + 6) % 7]} ${now.getDate()} ${MONTHS[now.getMonth()]}`}
        heroHeight={330}
        right={
          <Row style={{ gap: 10 }}>
            <Press onPress={() => setStatsOpen((v) => !v)} scaleTo={0.88} style={[styles.avatar, statsOpen && { backgroundColor: C.accent, borderColor: C.accent }]} accessibilityLabel="Statistiques">
              <Icon name="progress" size={19} color={statsOpen ? C.onAccent : C.text} stroke={1.8} />
            </Press>
            <Press onPress={() => nav.navigate('Settings')} scaleTo={0.9} style={styles.avatar} accessibilityLabel="Réglages">
              {name ? <Text style={styles.initial}>{name[0].toUpperCase()}</Text> : <Icon name="gear" size={18} color={C.text} />}
            </Press>
          </Row>
        }
      >
        {/* Statistiques : s’agrandit sur place */}
        <Rise>
          <StatsWidget data={data} now={now} open={statsOpen} onToggle={() => setStatsOpen((v) => !v)} />
        </Rise>
        <View style={{ height: 12 }} />

        {/* Séance du jour */}
        <Rise>
          <View style={styles.hero}>
            <Image source={photo(1).sharp} style={styles.heroPhoto} contentFit="cover" contentPosition={{ top: '58%', left: '60%' }} />
            <LinearGradient colors={[HERO_BG, HERO_BG, HERO_BG0]} locations={[0, 0.3, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.35 }} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={[HERO_BG0, HERO_BG]} locations={[0.35, 1]} style={styles.heroFade} />
            <View style={styles.heroSheen} pointerEvents="none" />
            <Row style={{ gap: 10 }}>
              <Icon name="dumbbell" size={22} color={C.accent} stroke={1.7} />
              <View style={styles.heroBar} />
              <T v="eyebrow" style={{ flex: 1, letterSpacing: 2.4 }}>Aujourd’hui</T>
              {plan.override && <View style={styles.badge}><Text style={styles.badgeTxt}>{STATUS[plan.override.status]}</Text></View>}
              {doneToday.length > 0 && <View style={styles.badge}><Icon name="check" size={12} color={C.accent} stroke={2.6} /><Text style={styles.badgeTxt}>Faite</Text></View>}
            </Row>
            <T v="italic" style={{ marginTop: 22 }}>Séance du jour</T>
            <Text style={styles.heroTitle} numberOfLines={3}>{rest ? 'Repos' : plan.groups.join(' · ')}</Text>
            {plan.extra ? <T v="small" style={{ marginTop: 4 }}>{plan.extra}</T> : null}
            {!rest && (
              <Row style={{ gap: 10, marginTop: 14 }}>
                <View style={styles.chip}><Icon name="timer" size={15} color={C.accent} stroke={1.8} /><Text style={styles.chipTxt}>{exCount > 0 ? `${exCount} exercice${exCount > 1 ? 's' : ''}` : `${plan.groups.length} groupe${plan.groups.length > 1 ? 's' : ''}`}</Text></View>
                {doneToday.length > 0 && <View style={styles.chip}><Icon name="check" size={15} color={C.accent} stroke={2.2} /><Text style={styles.chipTxt}>{fmtDuration(minutesOf(doneToday))}</Text></View>}
              </Row>
            )}
            <Row style={{ gap: 10, marginTop: S.md }}>
              {!rest && (
                <Press onPress={() => nav.navigate('Session', { date: today })} style={{ flex: 1 }}>
                  <LinearGradient colors={IS_DARK ? ['#6D8FB0', '#4C6C8C'] : ['#9C7458', '#6F4F3A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroBtn}>
                    <Text style={styles.heroBtnTxt}>Voir ma séance</Text>
                    <Icon name="arrow" size={20} color="#FBF7F2" stroke={1.8} />
                  </LinearGradient>
                </Press>
              )}
              <Press onPress={() => setLogOpen(true)} style={[styles.heroGhost, rest && { flex: 1 }]} accessibilityLabel="Enregistrer une activité">
                <Icon name="plus" size={18} color={C.accent} stroke={2} />
                {rest && <Text style={[styles.heroBtnTxt, { color: C.accent }]}>Enregistrer une activité</Text>}
              </Press>
            </Row>
          </View>
        </Rise>

        {/* Sommeil + hydratation */}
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
          <Glass style={{ flex: 1 }} onPress={() => addWater(today, 250)}>
            <Row style={{ gap: 6 }}>
              <Icon name="drop" size={16} color={C.accent} />
              <T v="label" style={{ fontSize: 14 }}>Hydratation</T>
            </Row>
            <Row style={{ marginTop: 10, justifyContent: 'space-between' }}>
              <View>
                <Text style={styles.metric}>{fmtLiters(water)}</Text>
                <T v="small">+ 250 ml · {Math.round((water / goalMl) * 100)} %</T>
              </View>
              <AnimRing ratio={water / goalMl} size={44} stroke={5} />
            </Row>
          </Glass>
        </Row>

        {challenge && (
          <Glass style={{ marginTop: 12 }} onPress={() => nav.navigate('Tabs', { screen: 'Advent' })}>
            <Row style={{ gap: 12 }}>
              <View style={styles.giftBubble}><Icon name="gift" size={18} color={C.accent} /></View>
              <View style={{ flex: 1 }}>
                <T v="small">Défi {challenge.day}{data.advent[challenge.day] ? ' · validé' : ' · à relever aujourd’hui'}</T>
                <T v="h3" numberOfLines={1}>{challenge.title}</T>
              </View>
              {data.advent[challenge.day] ? <Icon name="check" size={18} color={C.good} stroke={2.4} /> : <Icon name="chevron" size={16} color={C.text3} />}
            </Row>
          </Glass>
        )}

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

const HERO_BG = IS_DARK ? 'rgba(36,52,70,0.96)' : 'rgba(250,243,236,0.97)';
const HERO_BG0 = IS_DARK ? 'rgba(36,52,70,0)' : 'rgba(250,243,236,0)';

const styles = StyleSheet.create({
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  initial: { fontFamily: F.semi, fontSize: 17, color: C.text },
  hero: { borderRadius: 30, padding: S.lg, overflow: 'hidden', backgroundColor: HERO_BG, borderWidth: 1, borderColor: IS_DARK ? 'rgba(215,232,250,0.2)' : 'rgba(255,255,255,0.9)' },
  heroPhoto: { position: 'absolute', left: 0, right: 0, top: 0, height: '66%' },
  heroFade: { position: 'absolute', left: 0, right: 0, top: 0, height: '66%' },
  heroSheen: { position: 'absolute', top: 0, left: 24, right: 24, height: 1, backgroundColor: IS_DARK ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,1)' },
  heroBar: { width: 1, height: 26, backgroundColor: C.sep },
  heroTitle: { fontFamily: F.display, fontSize: 34, lineHeight: 38, color: C.text, marginTop: 2, letterSpacing: -0.5 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: IS_DARK ? 'rgba(200,220,240,0.14)' : 'rgba(123,90,67,0.1)' },
  chipTxt: { fontFamily: F.medium, fontSize: 14, color: C.text },
  heroBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15, paddingHorizontal: 24, borderRadius: 999 },
  heroBtnTxt: { fontFamily: F.display, fontSize: 19, color: '#FBF7F2', letterSpacing: -0.1 },
  heroGhost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 17, borderRadius: 999, borderWidth: 1, borderColor: C.sep, backgroundColor: C.fill },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: C.accentSoft },
  badgeTxt: { fontFamily: F.semi, fontSize: 11.5, color: C.accent },
  giftBubble: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accentSoft },
  metric: { fontFamily: F.display, fontSize: 28, color: C.text, letterSpacing: -0.3 },
});
