import { spendUsage, type TimeState } from './charge';

export interface LockBook {
  /** When the OS usage monitor was last (re)started (0 = never). */
  lockSince: number;
  /** Seconds of that monitor's usage already taken off the remaining time. */
  lockCounted: number;
  /** When the usage window ends (0 = none running, -1 = unknown). */
  lockUntil: number;
}

/** Restart the monitor this long before its window ends, so it never lapses. */
export const RENEW_BEFORE_MS = 15 * 60_000;

/**
 * One sync step, without touching the OS: take newly reported usage off the remaining time and
 * decide whether the usage monitor must be restarted.
 *
 * `usedSinceStart` is the OS total since `lockSince` (it only grows), so only the part above
 * `lockCounted` is new. A restart starts counting from zero again.
 */
export function planSync(
  time: TimeState,
  book: LockBook,
  usedSinceStart: number,
  now: number,
  wantRestart: boolean,
): { time: TimeState; book: LockBook; restart: boolean } {
  const fresh = Math.max(0, usedSinceStart - book.lockCounted);
  const next = spendUsage(time, fresh, now);
  const until = book.lockUntil ?? -1;
  const stale = until < 0 || (until > 0 && now > until - RENEW_BEFORE_MS);
  if (!wantRestart && !stale) {
    return { time: next, book: { ...book, lockCounted: Math.max(book.lockCounted, usedSinceStart) }, restart: false };
  }
  return { time: next, book: { ...book, lockSince: now, lockCounted: 0 }, restart: true };
}
