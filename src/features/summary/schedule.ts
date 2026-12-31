import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { waitingCount } from '@/core/review';
import { planSummaries } from '@/core/summary';
import { ruleAt } from '@/core/timeRules';
import { wordById } from '@/core/words';
import { notificationsAllowed } from '@/platform/notifications';
import { useAppStore } from '@/store/app-store';

const DAYS = 7;

let queue: Promise<void> = Promise.resolve();

/**
 * Plan the 22:00 summary notifications again (after a quiz, on launch, after onboarding).
 * Today's one gets today's numbers. Needs notification permission; quiet otherwise.
 */
export function planDailySummaries(): Promise<void> {
  const run = queue.then(planOnce);
  queue = run.catch(() => {});
  return run;
}

async function planOnce(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  for (let i = 0; i < DAYS; i++) await Notifications.cancelScheduledNotificationAsync(`summary-${i}`).catch(() => {});
  // After "delete all data" (not onboarded) nothing new is planned.
  if (!useAppStore.getState().onboarded || !(await notificationsAllowed())) return;
  const now = Date.now();
  const { time, study, deck, perWord } = useAppStore.getState();
  const waiting = (at: number) => waitingCount(study, at, (id) => wordById(id)?.deck === deck);
  for (const n of planSummaries(time, now, DAYS, waiting, (at) => ruleAt(perWord, at))) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, data: { route: n.route, day: n.at } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at },
    });
  }
}
