/* Prompts IA centralisés : modifie-les ici, rien d’autre à toucher.
   L’appli n’envoie rien elle-même : elle prépare un texte que tu copies et colles dans Claude ou ChatGPT.
   Seuls des chiffres agrégés du mois y figurent : aucune photo, aucun repas, aucun nom. */
import { MonthSummary } from '../lib/nival';
import { fmtDuration } from '../lib/time';

export const MONTHLY_REPORT_PROMPT = `Tu es un préparateur physique bienveillant et rigoureux. Rédige mon bilan sportif mensuel en français, à partir UNIQUEMENT des données ci-dessous.

Règles strictes :
- N’invente aucun chiffre, aucun pourcentage de progression, aucun résultat, aucun diagnostic. Si une donnée manque, écris qu’elle manque.
- La qualité du sommeil vient d’une appli de suivi ou de mon ressenti : c’est une estimation, pas une mesure médicale.
- Tiens compte de mon âge et de ma croissance : pas de régime, pas d’objectif de poids, priorité à la récupération, au sommeil et à la technique.
- Si des douleurs sont notées, recommande d’en parler à un professionnel de santé si elles persistent.

Structure attendue (titres courts) :
1. Résumé du mois (3 phrases)
2. Mes progrès sportifs
3. Mes nouveaux records
4. Ma régularité
5. Mon sommeil moyen
6. Sensations et récupération
7. Points positifs
8. Axes d’amélioration
9. 3 à 5 recommandations concrètes pour le mois prochain`;

export function monthlyReportText(s: MonthSummary, ctx: { age?: number; goals: { title: string; date: string }[] }): string {
  const lines: string[] = [];
  lines.push(`Mois : ${s.label}`);
  if (ctx.age) lines.push(`Âge : ${ctx.age} ans`);
  if (ctx.goals.length) lines.push(`Objectifs en cours : ${ctx.goals.map((g) => `${g.title} (${g.date})`).join(' ; ')}`);
  lines.push(`Séances réalisées : ${s.sessions} (${s.minutes} min au total, ${s.activeDays} jours actifs sur ${s.daysInMonth})`);
  lines.push(`Séances prévues au programme jusqu’ici : ${s.planned}, dont ${s.done} jours avec au moins une séance faite`);
  lines.push(`Difficulté ressentie moyenne : ${s.avgRpe !== null ? `${s.avgRpe}/10` : 'non renseignée'}`);
  lines.push(`Répartition des activités : ${s.share.length ? s.share.map((a) => `${a.label} ${a.count} séance${a.count > 1 ? 's' : ''} (${a.minutes} min)`).join(', ') : 'aucune'}`);
  lines.push(`Muscles travaillés : ${s.muscles.length ? s.muscles.map((m) => `${m.label} ×${m.count}`).join(', ') : 'non renseignés'}`);
  lines.push(`Nouveaux records : ${s.records.length ? s.records.map((r) => `${r.name} ${r.value} (${r.date})`).join(', ') : 'aucun'}`);
  lines.push(`Hydratation : ${s.water !== null ? `${s.water} % de l’objectif en moyenne sur les jours renseignés` : 'non renseignée'}`);
  lines.push(`Sommeil moyen : ${s.sleep ? `${fmtDuration(s.sleep.minutes)} sur ${s.sleep.count} nuits notées${s.sleep.quality ? `, qualité estimée ${s.sleep.quality}/5` : ''}` : 'non renseigné'}`);
  lines.push(`Sensations après les séances : ${s.feelings.length ? s.feelings.map((f) => `${f.label} ×${f.count}`).join(', ') : 'non renseignées'}`);
  const r = s.recovery;
  lines.push(`Récupération (moyennes sur 5) : énergie ${r.energy ?? '—'}, fatigue ${r.fatigue ?? '—'}, courbatures ${r.soreness ?? '—'}`);
  if (r.pains.length) lines.push(`Douleurs notées : ${r.pains.join(' ; ')}`);
  return `${MONTHLY_REPORT_PROMPT}\n\n--- MES DONNÉES ---\n${lines.join('\n')}`;
}
