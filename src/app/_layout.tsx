import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { APP_NAME } from '@/constants';
import { planDailySummaries } from '@/features/summary/schedule';
import { useLockSync } from '@/lock/sync';
import { useNotificationRoutes } from '@/platform/notifications';
import { useAppStore, useHydrated } from '@/store/app-store';
import { colors } from '@/theme';

const WEB_FONTS = [
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
  'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&display=swap',
];

export default function RootLayout() {
  const hydrated = useHydrated();
  const onboarded = useAppStore((s) => s.onboarded);
  useLockSync(hydrated);
  useNotificationRoutes(hydrated && onboarded);
  usePlanSummaries(hydrated && onboarded);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    for (const href of WEB_FONTS) {
      if (document.querySelector(`link[href="${href}"]`)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
    document.documentElement.lang = 'ko';
    document.title = APP_NAME;
  }, []);

  if (!hydrated) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="review" options={{ presentation: 'modal' }} />
        <Stack.Screen name="today" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.75, 1], sheetGrabberVisible: false }} />
        <Stack.Screen name="card" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
      </Stack>
    </SafeAreaProvider>
  );
}

/** Re-plan the 22:00 summary on launch and whenever the app comes back. */
function usePlanSummaries(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    void planDailySummaries();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void planDailySummaries();
    });
    return () => sub.remove();
  }, [enabled]);
}
