import React, { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { requestPinWidget, WidgetPreview } from 'react-native-android-widget';
import { WIDGETS } from '../widgets/widgets';
import { widgetData } from '../widgets/data';
import { useData } from '../components/layout';
import { C, S } from '../theme';
import { PosterTitle, Screen } from '../components/layout';
import { Btn, Glass, Row, T, success } from '../components/ui';
import { Rise } from '../components/anim';
import { WIDGET_META, WidgetName } from '../widgets/widgets';
import { updateAllWidgets } from '../widgets/handler';

const PREVIEW: Record<WidgetName, number> = {
  Noel: require('../../assets/widgets/noel.png'),
  Maintenant: require('../../assets/widgets/maintenant.png'),
  Journee: require('../../assets/widgets/journee.png'),
  Avent: require('../../assets/widgets/avent.png'),
  Habitudes: require('../../assets/widgets/habitudes.png'),
  Planning: require('../../assets/widgets/planning.png'),
  Madrid: require('../../assets/widgets/madrid.png'),
};

export default function WidgetsScreen() {
  const data = useData();
  const d = widgetData(data);
  const [msg, setMsg] = useState<Partial<Record<WidgetName, string>>>({});
  const add = async (name: WidgetName) => {
    if (Platform.OS !== 'android') {
      setMsg((m) => ({ ...m, [name]: 'Disponible dans l’appli Android.' }));
      return;
    }
    try {
      const ok = await requestPinWidget({ widgetName: name });
      if (ok) {
        success();
        setMsg((m) => ({ ...m, [name]: 'Confirme sur l’écran qui s’affiche.' }));
        setTimeout(() => updateAllWidgets([name]), 3000);
      } else {
        setMsg((m) => ({ ...m, [name]: 'Appui long sur l’écran d’accueil → Widgets → DECEMBER.' }));
      }
    } catch {
      setMsg((m) => ({ ...m, [name]: 'Appui long sur l’écran d’accueil → Widgets → DECEMBER.' }));
    }
  };

  return (
    <Screen title="Widgets" scene="evening" heroHeight={320} back tabs={false} hero={<PosterTitle top="Widgets" sub="7 widgets · toutes les tailles" />}>
      <T v="body" style={{ marginBottom: S.md }}>
        Chaque widget se redimensionne : fais un appui long dessus sur ton écran d’accueil, puis tire les poignées. La mise en page s’adapte à la taille.
      </T>
      <View style={{ gap: 14 }}>
        {(Object.keys(WIDGET_META) as WidgetName[]).map((name, i) => {
          const m = WIDGET_META[name];
          const ratio = m.h / m.w;
          return (
            <Rise key={name} delay={i * 50}>
              <Glass>
                {Platform.OS === 'android' ? (
                  <WidgetPreview renderWidget={({ width, height }) => { const W = WIDGETS[name]; return <W d={d} w={width} h={height} />; }} width={m.w === 150 ? 150 : 300} height={m.w === 150 ? 150 : Math.round(300 * ratio)} />
                ) : (
                  <Image source={PREVIEW[name]} style={{ width: m.w === 150 ? 150 : '100%', aspectRatio: 1 / ratio, alignSelf: 'flex-start', borderRadius: 26 }} resizeMode="contain" />
                )}
                <Row style={{ marginTop: S.md, gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <T v="h3">{m.label}</T>
                    <T v="small">{m.desc}</T>
                    <T v="small" style={{ color: C.champagne, marginTop: 2 }}>Tailles {m.sizes}</T>
                  </View>
                  <Btn small label="Ajouter" icon="plus" onPress={() => add(name)} />
                </Row>
                {msg[name] ? <T v="small" style={{ marginTop: 8 }}>{msg[name]}</T> : null}
              </Glass>
            </Rise>
          );
        })}
      </View>
      <T v="small" style={{ textAlign: 'center', marginTop: S.lg }}>Les widgets se mettent à jour quand tu utilises l’appli et toutes les 30 minutes.</T>
    </Screen>
  );
}
