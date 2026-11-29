import { MAX_TIME_SEC, dayLog, streakDays } from '@/core/charge';
import { dueCount } from '@/core/review';
import { useLockPicker } from '@/features/lock/LockPicker';
import { blocker } from '@/lock/blocker';
import { useAppStore, useNow } from '@/store/app-store';

/** What the home screen shows. */
export function useHome() {
  useNow(30_000); // re-render now and then so day changes show up
  // Read the clock on every render: a review word missed a moment ago is due "now".
  const now = Date.now();
  const time = useAppStore((s) => s.time);
  const study = useAppStore((s) => s.study);
  const picker = useLockPicker();
  const remainingSec = time.remainingSec;
  return {
    remainingSec,
    /** Ring fill: share of the 60-minute maximum. */
    ratio: Math.min(1, remainingSec / MAX_TIME_SEC),
    open: remainingSec >= 60,
    today: dayLog(time, now),
    streak: streakDays(time, now),
    due: dueCount(study, now),
    /** iOS only: no app picked yet, so nothing is locked. */
    needsApps: blocker.kind === 'ios-screentime' && picker.count === 0,
  };
}
