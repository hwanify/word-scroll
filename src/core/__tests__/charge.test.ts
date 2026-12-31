import { describe, expect, it } from 'vitest';

import { EMERGENCY_GRANT_SEC } from '../../constants';
import {
  applyEmergency,
  chargeAnswer,
  dayLog,
  emergencyLeft,
  emptyTime,
  spendUsage,
  recentDays,
  streak,
  streakDays,
  checkpointTime,
  usageCheckpoints,
  type TimeState,
} from '../charge';
import { addDays, dayKey, startOfDay } from '../dates';

const NOW = new Date(2026, 10, 29, 14, 0).getTime();
const MAX_TIME_SEC = 60 * 60;

function answers(state: TimeState, right: number, wrong: number, at: number): TimeState {
  for (let i = 0; i < right; i++) state = chargeAnswer(state, true, at).state;
  for (let i = 0; i < wrong; i++) state = chargeAnswer(state, false, at).state;
  return state;
}

describe('charging', () => {
  it('a right answer adds 1 minute, a wrong one nothing', () => {
    const r1 = chargeAnswer(emptyTime(), true, NOW);
    expect(r1.addedSec).toBe(60);
    expect(r1.state.remainingSec).toBe(60);
    const r2 = chargeAnswer(r1.state, false, NOW);
    expect(r2.addedSec).toBe(0);
    expect(r2.state.remainingSec).toBe(60);
    expect(dayLog(r2.state, NOW)).toEqual({ answered: 2, correct: 1, chargedSec: 60 });
  });

  it('stops at the maximum', () => {
    let s: TimeState = { ...emptyTime(), remainingSec: MAX_TIME_SEC - 30 };
    const r = chargeAnswer(s, true, NOW);
    expect(r.addedSec).toBe(30);
    expect(r.state.remainingSec).toBe(MAX_TIME_SEC);
    s = chargeAnswer(r.state, true, NOW).state;
    expect(s.remainingSec).toBe(MAX_TIME_SEC);
    expect(dayLog(s, NOW)).toEqual({ answered: 2, correct: 2, chargedSec: 30 });
  });

  it('never takes away time that is above the maximum (e.g. after an emergency unlock)', () => {
    const s: TimeState = { ...emptyTime(), remainingSec: MAX_TIME_SEC + 120 };
    const r = chargeAnswer(s, true, NOW);
    expect(r.addedSec).toBe(0);
    expect(r.state.remainingSec).toBe(MAX_TIME_SEC + 120);
  });

  it('charges the minutes picked, up to the most picked', () => {
    const rules = { wordMin: 3, maxMin: 30 };
    const r = chargeAnswer({ ...emptyTime(), remainingSec: 25 * 60 }, true, NOW, rules);
    expect(r.addedSec).toBe(180);
    expect(chargeAnswer(r.state, true, NOW, rules)).toMatchObject({ addedSec: 120, state: { remainingSec: 30 * 60 } });
    expect(chargeAnswer(r.state, false, NOW, rules).addedSec).toBe(0);
    // A lower maximum never takes away what is there.
    expect(chargeAnswer({ ...emptyTime(), remainingSec: 50 * 60 }, true, NOW, rules).state.remainingSec).toBe(50 * 60);
  });

  it('keeps 120 days of logs', () => {
    let s = answers(emptyTime(), 1, 0, addDays(NOW, -200));
    s = answers(s, 1, 0, NOW);
    expect(Object.keys(s.days)).toEqual([dayKey(NOW)]);
  });
});

describe('using time', () => {
  it('runs down by what was used, never below zero', () => {
    let s: TimeState = { ...emptyTime(), remainingSec: 300 };
    s = spendUsage(s, 120, NOW);
    expect(s.remainingSec).toBe(180);
    s = spendUsage(s, 999, NOW);
    expect(s.remainingSec).toBe(0);
    expect(s.usedByDay[dayKey(NOW)]).toBe(300);
  });
});

describe('emergency unlock', () => {
  it('adds 5 minutes once a day', () => {
    let s = emptyTime();
    expect(emergencyLeft(s, NOW)).toBe(1);
    s = applyEmergency(s, NOW);
    expect(s.remainingSec).toBe(EMERGENCY_GRANT_SEC);
    expect(emergencyLeft(s, NOW)).toBe(0);
    expect(() => applyEmergency(s, NOW + 1000)).toThrow();
    expect(emergencyLeft(s, addDays(NOW, 1))).toBe(1);
  });
});

describe('streak', () => {
  it('counts days in a row with a right answer', () => {
    let s = emptyTime();
    for (let d = 4; d >= 0; d--) s = answers(s, 1, 0, addDays(NOW, -d));
    expect(streakDays(s, NOW)).toBe(5);
  });

  it('still counts through yesterday before today has an answer', () => {
    let s = answers(emptyTime(), 1, 0, addDays(NOW, -2));
    s = answers(s, 2, 0, addDays(NOW, -1));
    expect(streakDays(s, NOW)).toBe(2);
  });

  /** Right answers on these days before NOW. */
  const on = (...ago: number[]) => ago.reduce((s, d) => answers(s, 1, 0, addDays(NOW, -d)), emptyTime());

  it('one day off keeps it going, without counting that day', () => {
    expect(streak(on(4, 3, 2, 0), NOW)).toEqual({ days: 4, rest: addDays(startOfDay(NOW), -1) });
    // A day with only wrong answers is a day off too.
    expect(streakDays(answers(on(2, 0), 0, 3, addDays(NOW, -1)), NOW)).toBe(2);
    // Yesterday was off and today is still open.
    expect(streakDays(on(4, 3, 2), NOW)).toBe(3);
  });

  it('two days off in a row end it', () => {
    expect(streak(on(5, 4, 3, 0), NOW)).toEqual({ days: 1, rest: null });
    expect(streakDays(on(5, 4, 3), NOW)).toBe(0);
    expect(streak(emptyTime(), NOW)).toEqual({ days: 0, rest: null });
  });

  it('only one day off in a week', () => {
    // Off 1 and 5 days ago.
    expect(streakDays(on(7, 6, 4, 3, 2, 0), NOW)).toBe(4);
    // Off 1 and 8 days ago.
    expect(streakDays(on(10, 9, 7, 6, 5, 4, 3, 2, 0), NOW)).toBe(9);
  });
});

describe('recent days', () => {
  it('gives 7 days with today last, and 0 for days without answers', () => {
    let s = answers(emptyTime(), 3, 1, addDays(NOW, -6));
    s = answers(s, 9, 0, addDays(NOW, -7));
    s = answers(s, 2, 0, NOW);
    expect(recentDays(s, NOW).map((d) => d.correct)).toEqual([3, 0, 0, 0, 0, 0, 2]);
  });
});

describe('usage checkpoints', () => {
  it('every minute for an hour, then further apart, always the exact end', () => {
    expect(usageCheckpoints(0)).toEqual([]);
    expect(usageCheckpoints(59)).toEqual([]);
    expect(usageCheckpoints(3 * 60)).toEqual([1, 2, 3]);
    expect(usageCheckpoints(60 * 60)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    for (let m = 1; m <= 24 * 60; m++) {
      const marks = usageCheckpoints(m * 60);
      expect(marks.at(-1)).toBe(m);
      expect(marks.length).toBeLessThanOrEqual(60);
      expect(new Set(marks).size).toBe(marks.length);
    }
  });

  it('with a whole day stored it still counts the first minutes one by one', () => {
    const marks = usageCheckpoints(24 * 3600);
    expect(marks.slice(0, 12)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    marks.slice(1).forEach((m, i) => expect(m - marks[i]).toBeLessThanOrEqual(Math.max(1, Math.ceil(m * 0.12))));
  });

  it('asks iOS for hours under 24', () => {
    expect(checkpointTime(65)).toEqual({ hour: 1, minute: 5 });
    expect(checkpointTime(23 * 60 + 59)).toEqual({ hour: 23, minute: 59 });
    expect(checkpointTime(24 * 60)).toEqual({ hour: 23, minute: 59, second: 59 });
  });
});
