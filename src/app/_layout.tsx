import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { T } from '@/components/ui';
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
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.night }}>
        <ActivityIndicator color={colors.nightMute} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      {/* Every screen is dark, so the clock and battery are white. */}
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.night } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="card" options={{ presentation: 'modal' }} />
        <Stack.Screen name="review-quiz" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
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

/**
 * If a screen crashes, show this instead of a blank screen. Saved data is untouched, so
 * "다시 시도" usually gets you back where you were.
 */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.night, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
      <T style={{ color: colors.white, fontSize: 20, fontWeight: '900', textAlign: 'center' }}>잠깐 문제가 생겼어요</T>
      <T style={{ color: colors.nightMute, textAlign: 'center', lineHeight: 21 }}>기록은 그대로 있어요. 다시 시도해도 안 되면 앱을 껐다 켜 주세요.</T>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={{ marginTop: 8, backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 28 }}>
        <T style={{ color: colors.white, fontWeight: '800' }}>다시 시도</T>
      </Pressable>
    </View>
  );
}
