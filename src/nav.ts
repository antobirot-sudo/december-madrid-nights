import { NavigationProp, NavigatorScreenParams, useNavigation } from '@react-navigation/native';

export type TabParams = { Home: undefined; Sport: { date?: string } | undefined; Health: undefined; Evolution: undefined };
export type RootParams = {
  Tabs: NavigatorScreenParams<TabParams> | undefined;
  Pick: { date?: string } | undefined;
  Entry: { sport: string; date?: string; id?: string };
  Activity: { id: string; fresh?: boolean };
  Day: { date?: string; page?: 'day' | 'recap' } | undefined;
  Water: { date?: string } | undefined;
  WaterAdd: { date?: string } | undefined;
  Sleep: { date?: string } | undefined;
  Face: { date?: string } | undefined;
  RoutineEdit: undefined;
  Records: undefined;
  Mark: { id: string; add?: boolean };
  Settings: undefined;
  Archives: undefined;
};
export const useNav = () => useNavigation<NavigationProp<RootParams>>();
