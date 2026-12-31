import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { openWords } from '@/navigation';

/**
 * Local notifications only (no push, no server):
 *  - the lock screen's button sends one (from the Screen Time extension) that opens the word feed,
 *  - the one at 22:00 opens the summary card, or the word feed if there is nothing to sum up yet.
 * Both carry the screen to open in their data: { route: '/' | '/card' }, the summary also its day.
 */
const ROUTES = ['/', '/card'] as const;
type Route = (typeof ROUTES)[number];

const supported = Platform.OS === 'ios';

if (supported) {
  // Show the banner even while the app is open (e.g. the 22:00 summary).
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function notificationsAllowed(): Promise<boolean> {
  if (!supported) return false;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Ask once (iOS shows its own dialog). True when notifications may be shown. */
export async function requestNotifications(): Promise<boolean> {
  if (!supported) return false;
  try {
    const now = await Notifications.getPermissionsAsync();
    if (now.granted) return true;
    if (!now.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
  } catch {
    return false;
  }
}

/** Turned down before: iOS shows its dialog only once, after that only the 설정 app can turn it on. */
export async function notificationsBlocked(): Promise<boolean> {
  if (!supported) return false;
  try {
    const now = await Notifications.getPermissionsAsync();
    return !now.granted && !now.canAskAgain;
  } catch {
    return false;
  }
}

function routeOf(response: Notifications.NotificationResponse | null): Route | null {
  const route = response?.notification.request.content.data?.route;
  return typeof route === 'string' && (ROUTES as readonly string[]).includes(route) ? (route as Route) : null;
}

/** Open the screen named in a tapped notification (also when the tap launched the app). */
export function useNotificationRoutes(enabled: boolean): void {
  useEffect(() => {
    if (!supported || !enabled) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const route = routeOf(response);
      if (!route) return;
      Notifications.clearLastNotificationResponse();
      if (route === '/') openWords();
      else router.push({ pathname: route, params: { day: String(response?.notification.request.content.data?.day ?? '') } });
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [enabled]);
}
