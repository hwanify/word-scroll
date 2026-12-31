import { DEFAULT_MAX_MIN, DEFAULT_WORD_MIN, EMERGENCY_GRANT_SEC, EMERGENCY_PER_DAY } from '../constants';
import { addDays, dayKey, startOfDay } from './dates';

/** Keep this many days of daily logs. */
export const HISTORY_DAYS = 120;

export interface DayLog {
  /** Questions answered that day. */
  answered: number;
  /** Right answers that day. */
  correct: number;
  /** Seconds of time charged by right answers (less than the full minutes when the time was full). */
  chargedSec: number;
}

/**
 * Remaining time for the locked apps. Right answers charge it, using the locked apps (as the
 * OS reports it) runs it down, and at 0 the apps lock again.
 */
export interface TimeState {
  remainingSec: number;
  /** Per local day ("2026-11-29"). */
  days: Record<string, DayLog>;
  /** Seconds used in the locked apps per local day, as reported by Screen Time. */
  usedByDay: Record<string, number>;
  emergency: { day: string; used: number };
}

export function emptyTime(): TimeState {
  return { remainingSec: 0, days: {}, usedByDay: {}, emergency: { day: '', used: 0 } };
}

export class TimeError extends Error {
  constructor(
    public code: 'EMERGENCY_USED',
    message: string,
  ) {
    super(message);
  }
}

function prune<T>(byDay: Record<string, T>, now: number): Record<string, T> {
  const oldest = dayKey(addDays(startOfDay(now), -HISTORY_DAYS));
  return Object.fromEntries(Object.entries(byDay).filter(([day]) => day >= oldest));
}

/** One quiz answer. A right one charges `wordMin` minutes, up to `maxMin`. */
export function chargeAnswer(
  state: TimeState,
  correct: boolean,
  now: number,
  { wordMin = DEFAULT_WORD_MIN, maxMin = DEFAULT_MAX_MIN } = {},
): { state: TimeState; addedSec: number } {
  const day = dayKey(now);
  const log = state.days[day] ?? { answered: 0, correct: 0, chargedSec: 0 };
  const remainingSec = correct ? Math.max(state.remainingSec, Math.min(maxMin * 60, state.remainingSec + wordMin * 60)) : state.remainingSec;
  const addedSec = remainingSec - state.remainingSec;
  const days = prune(
    {
      ...state.days,
      [day]: { answered: log.answered + 1, correct: log.correct + (correct ? 1 : 0), chargedSec: log.chargedSec + addedSec },
    },
    now,
  );
  return { state: { ...state, remainingSec, days }, addedSec };
}

/** Run the remaining time down by what the OS says was used in the locked apps. */
export function spendUsage(state: TimeState, usedSec: number, now: number): TimeState {
  const used = Math.min(Math.max(0, Math.floor(usedSec)), state.remainingSec);
  if (used === 0) return state;
  const day = dayKey(now);
  return {
    ...state,
    remainingSec: state.remainingSec - used,
    usedByDay: prune({ ...state.usedByDay, [day]: (state.usedByDay[day] ?? 0) + used }, now),
  };
}

export function emergencyLeft(state: TimeState, now: number): number {
  const used = state.emergency.day === dayKey(now) ? state.emergency.used : 0;
  return Math.max(0, EMERGENCY_PER_DAY - used);
}

/** Emergency unlock: 5 more minutes at once, once a day. */
export function applyEmergency(state: TimeState, now: number): TimeState {
  if (emergencyLeft(state, now) <= 0) throw new TimeError('EMERGENCY_USED', '오늘 긴급 해제를 이미 썼어요.');
  const day = dayKey(now);
  const used = state.emergency.day === day ? state.emergency.used + 1 : 1;
  return { ...state, remainingSec: state.remainingSec + EMERGENCY_GRANT_SEC, emergency: { day, used } };
}

/* ---------- read models ---------- */

export function dayLog(state: TimeState, now: number): DayLog {
  return state.days[dayKey(now)] ?? { answered: 0, correct: 0, chargedSec: 0 };
}

/** One day off in this many days doesn't end the days in a row. */
export const REST_EVERY_DAYS = 7;

/**
 * Days in a row with at least one right answer, ending today. If today has none yet, the streak
 * still counts through yesterday. One missed day a week is taken as a day off: the streak goes on,
 * without counting that day. `rest` is the latest one.
 */
export function streak(state: TimeState, now: number): { days: number; rest: number | null } {
  const hit = (ms: number) => (state.days[dayKey(ms)]?.correct ?? 0) > 0;
  let cursor = startOfDay(now);
  if (!hit(cursor)) cursor = addDays(cursor, -1);
  let days = 0;
  let rest: number | null = null;
  let lastRest: number | null = null;
  for (;;) {
    if (hit(cursor)) days++;
    else if (hit(addDays(cursor, -1)) && (lastRest === null || cursor <= addDays(lastRest, -REST_EVERY_DAYS))) {
      lastRest = cursor;
      rest ??= cursor;
    } else return { days, rest };
    cursor = addDays(cursor, -1);
  }
}

export function streakDays(state: TimeState, now: number): number {
  return streak(state, now).days;
}

/** Right answers per day for the last `n` days, oldest first, today last. */
export function recentDays(state: TimeState, now: number, n = 7): { day: number; correct: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(startOfDay(now), i - n + 1);
    return { day, correct: state.days[dayKey(day)]?.correct ?? 0 };
  });
}

/* ---------- OS-level usage (iOS Screen Time) ---------- */

/** iOS is asked for at most this many checkpoints, as many as an hour always had. */
const MAX_CHECKPOINTS = 60;

/**
 * Usage checkpoints (in minutes) to report while the apps are open for `remainingSec`.
 * Every minute up to an hour. For more time they start every minute and get further apart the
 * longer the apps are used (up to about a tenth of the time used), always with the exact end.
 */
export function usageCheckpoints(remainingSec: number): number[] {
  const total = Math.floor(remainingSec / 60);
  if (total <= 0) return [];
  for (let grow = 0; ; grow += 0.005) {
    const out: number[] = [];
    for (let m = 1; m < total && out.length < MAX_CHECKPOINTS; m += Math.max(1, Math.round(m * grow))) out.push(m);
    if (out.length < MAX_CHECKPOINTS) return [...out, total];
  }
}

/** A checkpoint as iOS takes it. A whole day is a second short, so its hours stay under 24. */
export function checkpointTime(min: number): { hour: number; minute: number; second?: number } {
  return min < 24 * 60 ? { hour: Math.floor(min / 60), minute: min % 60 } : { hour: 23, minute: 59, second: 59 };
}
