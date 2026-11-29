import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, S } from '../theme';
import { HeroTitle, Screen, useData } from '../components/layout';
import { Btn, Field, Glass, IconBtn, Row, Segmented, SectionTitle, T, tap, success } from '../components/ui';
import { Icon } from '../components/Icon';
import { useStore } from '../store';

const MOMENTS = [
  { key: 'breakfast', title: 'Petit-déjeuner', time: '08:00', icon: 'sun', items: ['Œufs', 'Pain ou flocons d’avoine', 'Yaourt', 'Fruits'], note: 'Le carburant de la matinée, surtout après une séance.' },
  { key: 'lunch', title: 'Déjeuner', time: 'Midi', icon: 'bowl', items: ['Riz, pâtes ou pommes de terre', 'Viande, poisson, œufs ou légumineuses', 'Légumes', 'Huile d’olive'], note: 'Une assiette complète : féculent, protéine, légumes.' },
  { key: 'snack', title: 'Goûter', time: 'Après les cours', icon: 'leaf', items: ['Tartines', 'Banane ou autres fruits', 'Yaourt', 'Fruits à coque'], note: 'Indispensable avant les devoirs et le projet.' },
  { key: 'dinner', title: 'Dîner', time: '20:30', icon: 'moon', items: ['Repas familial complet et varié'], note: 'Le moment de couper, en famille.' },
];

const IDEAS: Record<string, { title: string; items: string[] }[]> = {
  repas: [
    { title: 'Tortilla de patatas & salade', items: ['Œufs', 'Pommes de terre', 'Oignon', 'Tomates'] },
    { title: 'Riz au poulet, légumes sautés', items: ['Riz', 'Poulet', 'Poivrons', 'Courgette'] },
    { title: 'Pâtes au thon & tomates', items: ['Pâtes', 'Thon', 'Tomates concassées'] },
    { title: 'Lentilles, riz & œuf mollet', items: ['Lentilles', 'Riz', 'Œufs'] },
    { title: 'Bowl saumon, patate douce', items: ['Saumon', 'Patate douce', 'Avocat'] },
    { title: 'Porridge banane, cannelle, noix', items: ['Flocons d’avoine', 'Bananes', 'Noix'] },
  ],
  rapide: [
    { title: 'Tostada tomate, huile d’olive, œuf', items: ['Pain', 'Tomates', 'Œufs'] },
    { title: 'Yaourt, granola, fruits', items: ['Yaourts nature', 'Granola'] },
    { title: 'Wrap poulet-crudités', items: ['Tortillas', 'Poulet', 'Salade'] },
    { title: 'Omelette fromage + pain', items: ['Œufs', 'Fromage', 'Pain'] },
  ],
  lycee: [
    { title: 'Banane + poignée d’amandes', items: ['Bananes', 'Amandes'] },
    { title: 'Bocadillo jambon ou fromage', items: ['Pain', 'Jambon', 'Fromage'] },
    { title: 'Mandarines + barre de céréales', items: ['Mandarines', 'Barres de céréales'] },
    { title: 'Compote à boire + noix', items: ['Compotes', 'Noix'] },
  ],
  sport: [
    { title: 'Œufs brouillés, pain, jus d’orange', items: ['Œufs', 'Pain', 'Oranges'] },
    { title: 'Yaourt grec, avoine, miel, fruits', items: ['Yaourt grec', 'Flocons d’avoine', 'Miel'] },
    { title: 'Lait chocolaté + banane', items: ['Lait', 'Cacao', 'Bananes'] },
    { title: 'Après natation : tartines + fromage frais', items: ['Pain', 'Fromage frais'] },
  ],
};

type IdeaKey = keyof typeof IDEAS;

export default function FoodScreen() {
  const data = useData();
  const addShop = useStore((s) => s.addShop);
  const toggleShop = useStore((s) => s.toggleShop);
  const removeShop = useStore((s) => s.removeShop);
  const clearChecked = useStore((s) => s.clearCheckedShop);
  const [tab, setTab] = useState<IdeaKey>('repas');
  const [input, setInput] = useState('');
  const [added, setAdded] = useState<string | null>(null);

  const addMany = (items: string[], label: string) => {
    const existing = new Set(data.shopping.map((x) => x.label.toLowerCase()));
    items.filter((i) => !existing.has(i.toLowerCase())).forEach((i) => addShop(i));
    success();
    setAdded(label);
    setTimeout(() => setAdded(null), 1800);
  };

  const pending = data.shopping.filter((x) => !x.checked);
  const checked = data.shopping.filter((x) => x.checked);

  return (
    <Screen scene="cafe" heroHeight={330} back tabs={false} hero={<HeroTitle eyebrow="Alimentation" title="Le café du coin" subtitle="Manger assez, varié, avec plaisir." />}>
      <Glass>
        <T v="body">De l’énergie pour grandir, t’entraîner, apprendre et récupérer. Ici, pas de calories ni de restrictions : quatre vrais repas et des idées pour varier.</T>
      </Glass>

      <SectionTitle eyebrow="Quatre moments" title="Ta journée à table" />
      <View style={{ gap: 12 }}>
        {MOMENTS.map((m) => (
          <Glass key={m.key}>
            <Row style={{ gap: 12 }}>
              <View style={styles.badge}>
                <Icon name={m.icon} size={20} color={C.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="h2" style={{ fontSize: 22 }}>{m.title}</T>
                <T v="small">{m.time}</T>
              </View>
            </Row>
            <Row style={{ flexWrap: 'wrap', gap: 6, marginTop: S.md }}>
              {m.items.map((it) => (
                <View key={it} style={styles.item}>
                  <T v="label" style={{ fontSize: 12.5 }}>{it}</T>
                </View>
              ))}
            </Row>
            <T v="small" style={{ marginTop: 10, fontStyle: 'italic' }}>{m.note}</T>
          </Glass>
        ))}
      </View>

      <SectionTitle eyebrow="Inspiration" title="Idées" />
      <Segmented<IdeaKey>
        value={tab}
        onChange={setTab}
        options={[
          { key: 'repas', label: 'Repas' },
          { key: 'rapide', label: 'Rapide' },
          { key: 'lycee', label: 'Lycée' },
          { key: 'sport', label: 'Après sport' },
        ]}
      />
      <Glass style={{ marginTop: S.md, paddingVertical: 6 }}>
        {IDEAS[tab].map((idea, i) => (
          <Row key={idea.title} style={[{ paddingVertical: 12, gap: 10 }, i > 0 && styles.sep]}>
            <View style={{ flex: 1 }}>
              <T v="h3">{idea.title}</T>
              <T v="small">{idea.items.join(' · ')}</T>
            </View>
            <Pressable onPress={() => { tap(); addMany(idea.items, idea.title); }} style={styles.addBtn}>
              <Icon name={added === idea.title ? 'check' : 'cart'} size={16} color={C.champagne} />
            </Pressable>
          </Row>
        ))}
      </Glass>
      <T v="small" style={{ marginTop: 6, textAlign: 'center' }}>Le chariot ajoute les ingrédients à ta liste de courses.</T>

      <SectionTitle eyebrow={`${pending.length} à acheter`} title="Liste de courses" action={checked.length ? <Btn small kind="ghost" label="Vider les cochés" onPress={clearChecked} /> : undefined} />
      <Row style={{ gap: 8, marginBottom: S.md }}>
        <Field value={input} onChangeText={setInput} placeholder="Ajouter un article" style={{ flex: 1 }} />
        <Btn
          label="Ajouter"
          disabled={!input.trim()}
          onPress={() => {
            addShop(input.trim());
            setInput('');
          }}
        />
      </Row>
      <Glass style={{ paddingVertical: 4 }}>
        {[...pending, ...checked].map((x, i) => (
          <Row key={x.id} style={[{ paddingVertical: 10, gap: 12 }, i > 0 && styles.sep]}>
            <Pressable onPress={() => { tap(); toggleShop(x.id); }} style={[styles.box, x.checked && styles.boxOn]}>
              {x.checked && <Icon name="check" size={13} color={C.ink} stroke={2.6} />}
            </Pressable>
            <Pressable style={{ flex: 1 }} onPress={() => toggleShop(x.id)}>
              <T v="label" style={{ opacity: x.checked ? 0.4 : 1, textDecorationLine: x.checked ? 'line-through' : 'none' }}>{x.label}</T>
            </Pressable>
            <IconBtn name="close" size={15} color={C.ivory30} onPress={() => removeShop(x.id)} />
          </Row>
        ))}
        {data.shopping.length === 0 && <T v="body" style={{ paddingVertical: S.md }}>Liste vide.</T>}
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badge: { width: 44, height: 44, borderRadius: 16, backgroundColor: C.amberSoft, alignItems: 'center', justifyContent: 'center' },
  item: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: C.ivory06, borderWidth: 1, borderColor: C.ivory12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.ivory12 },
  addBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.champagneLine, alignItems: 'center', justifyContent: 'center' },
  box: { width: 24, height: 24, borderRadius: 8, borderWidth: 1, borderColor: C.champagneLine, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.champagne, borderColor: C.champagne },
});
