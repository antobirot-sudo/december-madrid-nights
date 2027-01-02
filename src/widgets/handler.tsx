import React from 'react';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler, requestWidgetUpdate } from 'react-native-android-widget';
import { dataOf, useStore } from '../store';
import { favContainer } from '../lib/format';
import { flush } from '../lib/persist';
import { dateKey } from '../lib/time';
import { widgetData } from './data';
import { WIDGETS, WidgetName } from './widgets';

function render(name: string, w: number, h: number) {
  const Comp = WIDGETS[name as WidgetName];
  return Comp ? <Comp d={widgetData(dataOf(useStore.getState()))} w={w} h={h} /> : null;
}
/* Appelé par Android : ajout, rafraîchissement, redimensionnement, toucher. */
if (Platform.OS === 'android') {
  registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, clickAction, renderWidget }) => {
    try {
      if (widgetAction === 'WIDGET_DELETED') return;
      // l’application ouverte a déjà l’état le plus récent : on ne relit la base que si elle dort
      if (!useStore.getState().hydrated) await useStore.persist.rehydrate();
      if (!useStore.getState().hydrated) return;
      if (widgetAction === 'WIDGET_CLICK' && clickAction === 'ADD_WATER') {
        const s = useStore.getState(), c = favContainer(s);
        s.addWater(dateKey(new Date()), c.ml, 'Widget');
        await flush();
        updateAllWidgets((['Hydratation', 'Bilan', 'Journee'] as WidgetName[]).filter((n) => n !== widgetInfo.widgetName));
      }
      const el = render(widgetInfo.widgetName, widgetInfo.width, widgetInfo.height);
      if (el) renderWidget(el);
    } catch {
      // un widget ne doit jamais faire planter l’appli
    }
  });
}
export function updateAllWidgets(names: WidgetName[] = Object.keys(WIDGETS) as WidgetName[]) {
  if (Platform.OS !== 'android' || !useStore.getState().hydrated) return;
  for (const name of names) requestWidgetUpdate({ widgetName: name, renderWidget: (i) => render(name, i.width, i.height) ?? <></> }).catch(() => {});
}
