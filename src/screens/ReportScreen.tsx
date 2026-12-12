import React, { useMemo, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { C, F, S, THEME } from '../theme';
import { Head, Screen, useData } from '../components/layout';
import { Btn, Field, Glass, Row, T, success } from '../components/ui';
import { AnimRing, Rise } from '../components/anim';
import { Icon } from '../components/Icon';
import { Bars, HBar } from '../components/charts';
import { useStore } from '../store';
import { monthSummary, sleepOf } from '../lib/nival';
import { monthlyReportText } from '../ai/prompts';
import { dateKey, fmtDuration } from '../lib/time';

/* Bilan mensuel : uniquement les chiffres réellement enregistrés, puis le bilan rédigé par l’IA (copier → coller). */
export default function ReportScreen() {
  const { month } = useRoute().params as { month: string };
  const data = useData();
  const save = useStore((s) => s.saveReport);
  const remove = useStore((s) => s.removeReport);
  const s = useMemo(() => monthSummary(data, month), [data, month]);
  const report = data.reports[month];
  const [paste, setPaste] = useState('');
  const [editing, setEditing] = useState(false);
  const regular = s.planned ? s.done / s.planned : 0;
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const sleepVals = Array.from({ length: days }, (_, i) => sleepOf(data, dateKey(new Date(y, m - 1, i + 1)))?.minutes ?? 0);
  const hasSleep = sleepVals.some((v) => v > 0);
  const title = s.label[0].toUpperCase() + s.label.slice(1);

  const prepare = async () => {
    const goals = data.goals.filter((g) => !g.done).map((g) => ({ title: g.title, date: g.date }));
    const text = monthlyReportText(s, { age: data.settings.age, goals });
    try { await Share.share({ message: text }); } catch {}
  };

  return (
    <Screen title={title} subtitle="Bilan du mois" k={0} heroHeight={240} back tabs={false}>
      <Rise>
        <Glass strong>
          <Row style={{ gap: S.lg }}>
            <AnimRing ratio={regular} size={104} stroke={9} delay={200}>
              <Text style={styles.ringNum}>{s.planned ? `${Math.round(regular * 100)} %` : '—'}</Text>
              <T v="small" style={{ fontSize: 10.5 }}>régularité</T>
            </AnimRing>
            <View style={{ flex: 1, gap: 6 }}>
              <Line icon="dumbbell" text={`${s.sessions} séance${s.sessions > 1 ? 's' : ''} · ${fmtDuration(s.minutes)}`} />
              <Line icon="calendar" text={`${s.activeDays} jour${s.activeDays > 1 ? 's' : ''} actifs`} />
              <Line icon="moon" text={s.sleep ? `${fmtDuration(s.sleep.minutes)} de sommeil en moyenne` : 'Sommeil non renseigné'} />
              <Line icon="drop" text={s.water !== null ? `${s.water} % de l’objectif d’eau` : 'Hydratation non renseignée'} />
              <Line icon="pulse" text={s.avgRpe !== null ? `Difficulté moyenne ${String(s.avgRpe).replace('.', ',')}/10` : 'Difficulté non renseignée'} />
            </View>
          </Row>
          <T v="small" style={{ marginTop: 12, color: C.text3 }}>Régularité : jours du programme où une séance a été enregistrée ({s.done}/{s.planned}).</T>
        </Glass>
      </Rise>

      {s.share.length > 0 && (
        <Rise delay={120}>
          <Head title="Activités" />
          <Glass>{s.share.map((a) => <HBar key={a.label} label={a.label} value={a.minutes} max={s.share.reduce((x, b) => Math.max(x, b.minutes), 1)} display={`${a.count} · ${fmtDuration(a.minutes)}`} />)}</Glass>
        </Rise>
      )}

      {hasSleep && (
        <Rise delay={200}>
          <Head title="Sommeil" action={s.sleep?.quality ? <T v="small">qualité estimée {String(s.sleep.quality).replace('.', ',')}/5</T> : undefined} />
          <Glass>
            <Bars values={sleepVals.map((v) => v / 60)} labels={sleepVals.map((_, i) => ((i + 1) % 5 === 1 ? String(i + 1) : ''))} max={11} height={90} tone={C.accentSoft} />
          </Glass>
        </Rise>
      )}

      <Rise delay={260}>
        <Head title="Records du mois" />
        <Glass style={{ paddingVertical: s.records.length ? 4 : undefined }}>
          {s.records.length === 0 ? <T v="body">Aucun nouveau record ce mois-ci.</T> : s.records.map((r, i) => (
            <Row key={i} style={[{ paddingVertical: 11, gap: 10 }, i > 0 && styles.sep]}>
              <Icon name="trophy" size={15} color={C.accent} />
              <T v="label" style={{ flex: 1 }}>{r.name}</T>
              <T v="label" style={{ color: C.accent }}>{r.value}</T>
            </Row>
          ))}
        </Glass>
      </Rise>

      {(s.feelings.length > 0 || s.recovery.energy !== null) && (
        <>
          <Head title="Sensations et récupération" />
          <Glass>
            {s.feelings.length > 0 && <T v="body">Après les séances : {s.feelings.map((f) => `${f.label.toLowerCase()} ×${f.count}`).join(', ')}.</T>}
            {s.recovery.energy !== null && <T v="body" style={{ marginTop: 6 }}>Énergie {s.recovery.energy}/5 · fatigue {s.recovery.fatigue ?? '—'}/5 · courbatures {s.recovery.soreness ?? '—'}/5 (moyennes).</T>}
            {s.recovery.pains.length > 0 && <T v="small" style={{ marginTop: 6 }}>Douleurs notées : {s.recovery.pains.join(' ; ')}</T>}
          </Glass>
        </>
      )}

      {/* Bilan rédigé par l’IA */}
      <Head eyebrow="Claude ou ChatGPT" title="Bilan IA" />
      {report && !editing ? (
        <Glass strong>
          <Row style={{ gap: 8, marginBottom: 8 }}>
            <Icon name="sparkle" size={16} color={C.accent} />
            <T v="eyebrow" style={{ flex: 1 }}>Ton bilan</T>
          </Row>
          <T v="body" style={{ color: C.text, lineHeight: 23 }} selectable>{report.text}</T>
          <Row style={{ gap: 10, marginTop: S.md }}>
            <Btn small kind="ghost" label="Remplacer" style={{ flex: 1 }} onPress={() => { setPaste(report.text); setEditing(true); }} />
            <Btn small kind="danger" label="Supprimer" style={{ flex: 1 }} onPress={() => remove(month)} />
          </Row>
        </Glass>
      ) : (
        <Glass>
          <Step n={1} text="Prépare tes données : seuls les chiffres ci-dessus partent, avec la consigne de ne rien inventer. Aucune photo, aucun repas." />
          <Btn label="Préparer pour l’IA" icon="share" style={{ marginTop: 10 }} onPress={prepare} />
          <Step n={2} text="Envoie-les dans Claude ou ChatGPT, puis copie la réponse." />
          <Step n={3} text="Colle le bilan ici pour le garder avec ce mois." />
          <Field value={paste} onChangeText={setPaste} placeholder="Colle le bilan reçu" multiline style={{ marginTop: 10, minHeight: 120 }} />
          <Btn label="Enregistrer le bilan" icon="check" disabled={paste.trim().length < 40} style={{ marginTop: 10 }} onPress={() => { save(month, paste.trim()); setPaste(''); setEditing(false); success(); }} />
        </Glass>
      )}
      <T v="small" style={{ marginTop: 10, paddingHorizontal: 6, color: C.text3 }}>{data.settings.age ? `L’IA saura que tu as ${data.settings.age} ans (modifiable dans Réglages).` : 'Ajoute ton âge dans Réglages pour que l’IA en tienne compte.'}</T>
    </Screen>
  );
}

function Line({ icon, text }: { icon: string; text: string }) {
  return (
    <Row style={{ gap: 8 }}>
      <Icon name={icon} size={15} color={C.accent} />
      <T v="small" style={{ flex: 1, color: C.text }}>{text}</T>
    </Row>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <Row style={{ gap: 10, marginTop: n === 1 ? 0 : S.md, alignItems: 'flex-start' }}>
      <View style={styles.step}><Text style={styles.stepTxt}>{n}</Text></View>
      <T v="small" style={{ flex: 1, color: C.text }}>{text}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  ringNum: { fontFamily: F.display, fontSize: 24, color: C.text, letterSpacing: -0.3 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.sep },
  step: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontFamily: F.semi, fontSize: 12, color: C.onAccent },
});
