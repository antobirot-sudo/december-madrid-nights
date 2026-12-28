import { NavigationProp, NavigatorScreenParams, useNavigation } from '@react-navigation/native';
import type { TimerKind } from './lib/timerLogic';

export type HealthTab = 'eau' | 'sommeil' | 'visage' | 'recup' | 'repas' | 'journal';
export type TabParams = {
  Home: undefined;
  Sport: { sport?: string } | undefined;
  Health: { tab?: HealthTab } | undefined;
  Progress: undefined;
  Echo: { ask?: string } | undefined;
};
export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Session: { date: string };
  Sleep: undefined;
  Record: { id: string };
  Report: { month: string };
  Retro: { mode?: 'month' | 'year' } | undefined;
  Timer: { kind?: TimerKind; preset?: number } | undefined;
  Settings: undefined;
  EchoSetup: undefined;
  EchoMemory: undefined;
  Advent: undefined;
};
export const useNav = () => useNavigation<NavigationProp<RootParams>>();
