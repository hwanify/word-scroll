import { emptyTime, type TimeState } from '../core/charge';
import { emptyStudy, type StudyState } from '../core/review';

/** Saved-data version. Bump it and add a step below whenever the saved shape changes. */
export const STORE_VERSION = 2;

type Saved = Record<string, unknown>;

/**
 * Bring data saved by an older app version up to date, keeping all of the user's records.
 *  1 -> 2: "문제 수" setting removed (always 5 now); make sure study/time records are complete.
 */
export function migrateSaved(saved: unknown, fromVersion: number): Saved {
  const s: Saved = saved && typeof saved === 'object' ? { ...(saved as Saved) } : {};
  if (fromVersion < 2) {
    delete s.questionsPerSession;
  }
  // Whatever the version: never let a half-written record crash the app.
  const study = (s.study ?? {}) as Partial<StudyState>;
  s.study = { ...emptyStudy(), ...study, review: study.review ?? {}, learned: study.learned ?? {} };
  const time = (s.time ?? {}) as Partial<TimeState>;
  const base = emptyTime();
  s.time = {
    ...base,
    ...time,
    remainingSec: Number.isFinite(time.remainingSec) ? Math.max(0, time.remainingSec as number) : 0,
    days: time.days ?? {},
    usedByDay: time.usedByDay ?? {},
    emergency: time.emergency ?? base.emergency,
  };
  return s;
}
