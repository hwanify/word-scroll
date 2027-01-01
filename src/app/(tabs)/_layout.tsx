import { Tabs } from 'expo-router/js-tabs';

import { BottomBar } from '@/components/BottomBar';
import { colors } from '@/theme';

/** Instagram-style tabs: tapping a tab switches the screen right away; each tab keeps its state. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <BottomBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.night }, animation: 'none' }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="review" />
      <Tabs.Screen name="books" />
      <Tabs.Screen name="today" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
