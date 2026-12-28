import React, { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { C, F, S } from '../theme';
import { Screen, useData } from '../components/layout';
import { Btn, Field, Glass, IconBtn, Row, SectionTitle, Sheet, T, success } from '../components/ui';
import { AnimRing, Press, Pulse, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { useStore } from '../store';
import { ADVENT, ADVENT_MAX, Challenge, DIFF_LABEL, POINTS } from '../data/advent';
import { adventDay, adventPoints, adventState, pointsBalance } from '../lib/logic';
import { dateKey, MONTHS } from '../lib/time';

const DIFF_TONE: Record<string, string> = { facile: C.good, moyen: C.accent2, difficile: C.warn, epique: C.bad };

export default function AdventScreen() {
  const data = useData();
  const now = new Date();
  const today = dateKey(now);
  const [open, setOpen] = useState<Challenge | null>(null);
  const [rewardSheet, setRewardSheet] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [burst, setBurst] = useState<number | null>(null);
  const [newCost, setNewCost] = useState('100');
  const complete = useStore((s) => s.completeAdvent);
  const undo = useStore((s) => s.undoAdvent);
  const redeem = useStore((s) => s.redeem);
  const cancel = useStore((s) => s.cancelRedemption);
  const addReward = useStore((s) => s.addReward);
  const removeReward = useStore((s) => s.removeReward);

  const { earned, balance } = pointsBalance(data);
  const doneCount = Object.keys(data.advent).length;
  const tday = adventDay(now);
  const before = now.getMonth() < 11;
  const daysToStart = before ? Math.ceil((new Date(now.getFullYear(), 11, 1).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000) : 0;

  const st = open ? adventState(data, open.day, now) : 'locked';
  const archived = !(now.getMonth() === 11 && now.getDate() <= 24) && !before;

  return (
    <Screen title="Calendrier de l’Avent" subtitle={archived ? `Décembre ${now.getFullYear() - (now.getMonth() < 11 ? 1 : 0)} · archivé` : 'Le challenge de décembre'} k={2} heroHeight={250}>
      {archived && (
        <Glass style={{ marginBottom: 12 }}>
          <Row style={{ gap: 10 }}>
            <Icon name="archive" size={17} color={C.accent} />
            <T v="small" style={{ flex: 1, color: C.text }}>Calendrier terminé : il reste consultable comme un souvenir. {doneCount}/24 défis réussis.</T>
          </Row>
        </Glass>
      )}
      <Glass strong>
        <Row style={{ gap: S.lg }}>
          <AnimRing ratio={earned / ADVENT_MAX} size={92} stroke={8}>
            <Text style={{ fontFamily: F.display, fontSize: 28, color: C.text, lineHeight: 32 }}>{balance}</Text>
            <T v="eyebrow" style={{ fontSize: 8.5 }}>points</T>
          </AnimRing>
          <View style={{ flex: 1 }}>
            <T v="h2">{doneCount} / 24 défis</T>
            <T v="small" style={{ marginTop: 4 }}>{earned} points gagnés sur {ADVENT_MAX} possibles. Un jour passé rattrapé après le 7 déc. : moitié des points.</T>
            {before && <T v="label" style={{ marginTop: 8, color: C.accent }}>Ouverture dans {daysToStart} jour{daysToStart > 1 ? 's' : ''}</T>}
          </View>
        </Row>
      </Glass>

      <View style={styles.grid}>
        {ADVENT.map((c, i) => {
          const s = adventState(data, c.day, now);
          const size = 46;
          return (
            <Rise key={c.day} delay={i * 18} style={styles.cell}>
              <Press onPress={() => setOpen(c)} scaleTo={0.88} style={{ alignItems: 'center' }}>
                <View style={{ alignItems: 'center', justifyContent: 'center', width: size, height: size }}>
                  {s === 'today' && <Pulse size={size + 6} color={C.accent} />}
                  <View
                    style={[
                      styles.ball,
                      { width: size, height: size, borderRadius: 14 },
                      s === 'done' && { backgroundColor: C.champagne, borderColor: C.champagne },
                      s === 'today' && { backgroundColor: C.accent, borderColor: C.accent },
                      s === 'open' && { borderColor: C.accent, borderStyle: 'dashed' },
                      s === 'locked' && { opacity: 0.45 },
                    ]}
                  >
                    {s === 'done' ? (
                      <Icon name="check" size={20} color={C.onAccent} stroke={2.4} />
                    ) : (
                      <Text style={{ fontFamily: F.semi, fontSize: 16, color: s === 'today' ? C.onAccent : C.text2 }}>{c.day}</Text>
                    )}
                  </View>
                  <View style={[styles.diffDot, { backgroundColor: DIFF_TONE[c.diff] }]} />
                </View>
              </Press>
            </Rise>
          );
        })}
      </View>
      <Row style={{ gap: 14, justifyContent: 'center', marginTop: S.sm, flexWrap: 'wrap' }}>
        {(['facile', 'moyen', 'difficile', 'epique'] as const).map((d) => (
          <Row key={d} style={{ gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: DIFF_TONE[d] }} />
            <T v="small">{DIFF_LABEL[d]} · {POINTS[d]}</T>
          </Row>
        ))}
      </Row>

      <SectionTitle eyebrow={`Solde : ${balance} pts`} title="Récompenses" action={<IconBtn name="plus" color={C.champagne} onPress={() => setRewardSheet(true)} />} />
      <Glass style={{ paddingVertical: 6 }}>
        {data.rewards.map((r, i) => {
          const can = balance >= r.cost;
          return (
            <Row key={r.id} style={[{ paddingVertical: 12, gap: 12 }, i > 0 && styles.sep]}>
              <View style={[styles.rIc, can && { backgroundColor: C.accentSoft }]}>
                <Icon name="gift" size={18} color={can ? C.accent : C.text3} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="h3">{r.title}</T>
                <View style={styles.track}>
                  <View style={[styles.trackFill, { width: `${Math.min(100, (balance / r.cost) * 100)}%` }]} />
                </View>
              </View>
              {can ? (
                <Btn small label={`${r.cost} pts`} onPress={() => { redeem(r.id, today); success(); }} />
              ) : (
                <T v="time" style={{ color: C.ivory50 }}>{r.cost} pts</T>
              )}
            </Row>
          );
        })}
      </Glass>

      {data.redemptions.length > 0 && (
        <>
          <SectionTitle eyebrow="Déjà obtenues" title="Tes récompenses" />
          <Glass style={{ paddingVertical: 6 }}>
            {data.redemptions.map((r, i) => (
              <Row key={r.id} style={[{ paddingVertical: 11, gap: 10 }, i > 0 && styles.sep]}>
                <Icon name="star" size={16} color={C.champagne} />
                <T v="label" style={{ flex: 1 }}>{r.title}</T>
                <T v="small">−{r.cost}</T>
                <IconBtn name="close" size={14} color={C.ivory30} onPress={() => cancel(r.id)} />
              </Row>
            ))}
          </Glass>
        </>
      )}

      <Sheet visible={!!open} onClose={() => setOpen(null)} title={open ? `${open.day} ${MONTHS[11]}` : ''}>
        {open && (
          <>
            <View style={{ alignItems: 'center', marginBottom: S.md }}>
              <View style={[styles.bigBall, { backgroundColor: C.accent }]}>
                <Icon name={st === 'done' ? 'check' : open.icon} size={34} color={C.onAccent} stroke={1.8} />
              </View>
              <T v="title" style={{ marginTop: S.md, textAlign: 'center' }}>{open.title}</T>
              <Row style={{ gap: 8, marginTop: 8 }}>
                <View style={[styles.badge, { borderColor: DIFF_TONE[open.diff] }]}>
                  <T style={{ fontFamily: F.semi, fontSize: 11.5, color: DIFF_TONE[open.diff] }}>{DIFF_LABEL[open.diff]}</T>
                </View>
                <T v="time">{st === 'locked' ? `${POINTS[open.diff]} pts` : st === 'open' ? `${adventPoints(open.day, true)} pts${open.day > 7 ? ' (rattrapage)' : ''}` : `${POINTS[open.diff]} pts`}</T>
              </Row>
            </View>
            <T v="body" style={{ textAlign: 'center', fontSize: 16, lineHeight: 24 }}>{open.desc}</T>
            <View style={{ marginTop: S.md, padding: 14, borderRadius: 16, backgroundColor: C.fill, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Icon name="check" size={16} color={C.sage} stroke={2.4} />
              <T v="small" style={{ flex: 1, color: C.ivory }}>Réussi si : {open.goal}</T>
            </View>
            {st === 'done' ? (
              <>
                <T v="label" style={{ textAlign: 'center', marginTop: S.lg, color: C.sage }}>Défi réussi · +{data.advent[open.day].points} pts</T>
                <Btn small kind="ghost" label="Annuler" style={{ marginTop: S.md, alignSelf: 'center' }} onPress={() => { undo(open.day); setOpen(null); }} />
              </>
            ) : st === 'locked' ? (
              <View style={{ marginTop: S.lg, padding: 14, borderRadius: 16, backgroundColor: C.fill, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Icon name="clock" size={16} color={C.champagne} />
                <T v="small" style={{ flex: 1, color: C.ivory }}>{tday !== null && open.day === tday + 1 ? 'C’est le défi de demain : prépare-toi dès ce soir.' : `Se valide à partir du ${open.day} décembre. Tu peux le préparer dès maintenant.`}</T>
              </View>
            ) : (
              <Btn label="Défi réussi" icon="check" style={{ marginTop: S.lg }} onPress={() => { const late = st === 'open' && open.day !== tday; complete(open.day, today, late); success(); setBurst(adventPoints(open.day, late)); setOpen(null); }} />
            )}
          </>
        )}
      </Sheet>

      <Burst points={burst} onEnd={() => setBurst(null)} />

      <Sheet visible={rewardSheet} onClose={() => setRewardSheet(false)} title="Nouvelle récompense">
        <T v="eyebrow" style={{ marginBottom: 6 }}>Récompense</T>
        <Field value={newTitle} onChangeText={setNewTitle} placeholder="Ex. Place de cinéma" />
        <T v="eyebrow" style={{ marginTop: S.md, marginBottom: 6 }}>Coût en points</T>
        <Field value={newCost} onChangeText={(t) => setNewCost(t.replace(/[^0-9]/g, ''))} />
        <Btn
          label="Ajouter"
          icon="plus"
          disabled={!newTitle.trim() || !Number(newCost)}
          style={{ marginTop: S.lg }}
          onPress={() => { addReward(newTitle.trim(), Number(newCost)); setNewTitle(''); setRewardSheet(false); }}
        />
        {data.rewards.length > 0 && <T v="eyebrow" style={{ marginTop: S.lg, marginBottom: 6 }}>Supprimer</T>}
        {data.rewards.map((r) => (
          <Row key={r.id} style={{ paddingVertical: 6 }}>
            <T v="small" style={{ flex: 1 }}>{r.title} · {r.cost}</T>
            <IconBtn name="trash" size={15} color={C.rose} onPress={() => removeReward(r.id)} />
          </Row>
        ))}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  burstWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  burst: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 40, borderRadius: 32, backgroundColor: C.sheet, borderWidth: 1, borderColor: C.border },
  burstBall: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.champagne, alignItems: 'center', justifyContent: 'center' },
  burstPts: { fontFamily: F.bold, fontSize: 40, color: C.ivory, letterSpacing: -1, marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: S.lg, rowGap: 14 },
  cell: { width: '16.66%', alignItems: 'center' },
  ball: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  diffDot: { position: 'absolute', top: -2, right: -2, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: C.bg },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 },
  rIc: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.ivory06, alignItems: 'center', justifyContent: 'center' },
  track: { height: 5, borderRadius: 3, backgroundColor: C.ivory12, marginTop: 7, overflow: 'hidden' },
  trackFill: { height: 5, borderRadius: 3, backgroundColor: C.accent },
  bigBall: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
});

/* Célébration à la validation d'un défi : médaille qui rebondit, « +X pts » qui monte, puis disparaît. */
function Burst({ points, onEnd }: { points: number | null; onEnd: () => void }) {
  const a = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (points === null) return;
    a.setValue(0);
    Animated.sequence([
      Animated.spring(a, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.delay(900),
      Animated.timing(a, { toValue: 2, duration: 320, useNativeDriver: true }),
    ]).start(() => onEnd());
  }, [points]); // eslint-disable-line react-hooks/exhaustive-deps
  if (points === null) return null;
  const scale = a.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, 1.15] });
  const opacity = a.interpolate({ inputRange: [0, 0.4, 1, 1.6, 2], outputRange: [0, 1, 1, 1, 0] });
  const lift = a.interpolate({ inputRange: [0, 1, 2], outputRange: [20, 0, -30] });
  return (
    <View pointerEvents="none" style={styles.burstWrap}>
      <Animated.View style={[styles.burst, { opacity, transform: [{ translateY: lift }, { scale }] }]}>
        <View style={styles.burstBall}><Icon name="check" size={34} color={C.ink} stroke={2.6} /></View>
        <Text style={styles.burstPts}>+{points} pts</Text>
        <T v="label" style={{ color: C.champagne }}>Défi réussi</T>
      </Animated.View>
    </View>
  );
}
