import React from 'react';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler, requestWidgetUpdate } from 'react-native-android-widget';
import { dataOf, useStore } from '../store';
import { dateKey } from '../lib/time';
import { widgetData } from './data';
import { WIDGETS, WidgetName } from './widgets';

function render(name: string, w: number, h: number) {
  const Comp = WIDGETS[name as WidgetName];
  if (!Comp) return null;
  return <Comp d={widgetData(dataOf(useStore.getState()))} w={w} h={h} />;
}

/* Appelé par Android : ajout, mise à jour (toutes les 30 min), redimensionnement, clic. */
if (Platform.OS === 'android') {
  registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, clickAction, renderWidget }) => {
    try {
      await useStore.persist.rehydrate();
      if (widgetAction === 'WIDGET_DELETED') return;
      if (widgetAction === 'WIDGET_CLICK' && clickAction === 'ADD_WATER') {
        useStore.getState().addWater(dateKey(new Date()), 250);
        await new Promise((r) => setTimeout(r, 200)); // laisse la sauvegarde s’écrire
        updateAllWidgets(['Bilan']);
      }
      const el = render(widgetInfo.widgetName, widgetInfo.width, widgetInfo.height);
      if (el) renderWidget(el);
    } catch {
      // un widget ne doit jamais faire planter l’appli
    }
  });
}

/* Rafraîchit les widgets posés sur l’écran d’accueil (depuis l’appli). */
export function updateAllWidgets(names: WidgetName[] = Object.keys(WIDGETS) as WidgetName[]) {
  if (Platform.OS !== 'android') return;
  for (const name of names) {
    requestWidgetUpdate({ widgetName: name, renderWidget: (info) => render(name, info.width, info.height) ?? <></> }).catch(() => {});
  }
}
