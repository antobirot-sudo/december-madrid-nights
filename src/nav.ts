import { NavigationProp, NavigatorScreenParams, useNavigation } from '@react-navigation/native';
import type { Rect } from './ui/Screen';

export type TabParams = { Home: undefined; Sport: { date?: string } | undefined; Health: undefined; Evolution: undefined };
export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Pick: { date?: string } | undefined;
  Entry: { sport: string; date?: string; id?: string };
  Activity: { id: string; fresh?: boolean };
  Week: { from?: Rect; date?: string } | undefined;
  Water: { from?: Rect; date?: string } | undefined;
  Sleep: { from?: Rect; date?: string } | undefined;
  Face: { from?: Rect } | undefined;
  RoutineEdit: undefined;
  Mark: { id: string };
  Settings: undefined;
  Archives: undefined;
};
export const useNav = () => useNavigation<NavigationProp<RootParams>>();
