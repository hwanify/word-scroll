import { useEffect } from 'react';
import { AppState } from 'react-native';

import { planSync } from '@/core/lockPlan';
import { useAppStore } from '@/store/app-store';

import { blocker } from './blocker';

let queue: Promise<void> = Promise.resolve();

/**
 * Keep Screen Time in step with the remaining time: take off what the OS says was used since
 * the last sync, then shield or open the picked apps to match.
 *
 * `restart: true` (default) restarts the usage monitor with the new remaining time; use it
 * after charging, an emergency unlock or a change of picked apps. `restart: false` only counts
 * usage, and restarts just when the usage window is about to end.
 *
 * One sync at a time: two overlapping restarts could leave the monitor half set up.
 */
export function syncLock(opts?: { restart?: boolean }): Promise<void> {
  const run = queue.then(() => syncOnce(opts));
  queue = run.catch(() => {});
  return run;
}

async function syncOnce({ restart = true }: { restart?: boolean } = {}): Promise<void> {
  if (blocker.kind === 'simulated') return;
  const { getState: get, setState: set } = useAppStore;
  const now = Date.now();
  const s = get();
  const used = s.lockSince > 0 ? blocker.usedSecondsSince(s.lockSince) : 0;
  const plan = planSync(s.time, { lockSince: s.lockSince, lockCounted: s.lockCounted, lockUntil: s.lockUntil }, used, now, restart);
  set({ time: plan.time, ...plan.book });
  if (!plan.restart) return;
  try {
    const ends = await blocker.apply(get().time.remainingSec);
    set({ lockUntil: ends });
  } catch {
    // Screen Time refused (e.g. permission taken back): keep the in-app time as is.
  }
}

/** Sync on launch and whenever the app comes back to the front. */
export function useLockSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || blocker.kind === 'simulated') return;
    void blocker.refreshShield();
    void syncLock({ restart: false });
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      void blocker.refreshShield();
      void syncLock({ restart: false });
    });
    return () => sub.remove();
  }, [enabled]);
}
