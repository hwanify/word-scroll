import { describe, expect, it } from 'vitest';

import { emptyTime, type TimeState } from '../charge';
import { planSync, RENEW_BEFORE_MS, type LockBook } from '../lockPlan';

const NOW = new Date(2026, 10, 29, 14, 0).getTime();
const WEEK = 7 * 24 * 3600_000;
const time = (sec: number): TimeState => ({ ...emptyTime(), remainingSec: sec });
const running = (since: number, counted = 0): LockBook => ({ lockSince: since, lockCounted: counted, lockUntil: since + WEEK });

describe('lock sync plan', () => {
  it('takes only new usage off, so the same minutes are never counted twice', () => {
    const a = planSync(time(600), running(NOW), 120, NOW + 5 * 60_000, false);
    expect(a.time.remainingSec).toBe(480);
    expect(a.restart).toBe(false);
    // Next sync: the OS still reports the running total (now 180 s); only 60 s are new.
    const b = planSync(a.time, a.book, 180, NOW + 10 * 60_000, false);
    expect(b.time.remainingSec).toBe(420);
    expect(b.book.lockCounted).toBe(180);
  });

  it('short visits add up across syncs (30 s + 30 s = 1 min once the OS reports it)', () => {
    let s = planSync(time(300), running(NOW), 0, NOW + 60_000, false);
    expect(s.time.remainingSec).toBe(300);
    s = planSync(s.time, s.book, 60, NOW + 120_000, false);
    expect(s.time.remainingSec).toBe(240);
  });

  it('restarts after charging and starts counting from zero', () => {
    const r = planSync(time(60), running(NOW, 120), 180, NOW + 600_000, true);
    expect(r.restart).toBe(true);
    expect(r.time.remainingSec).toBe(0);
    expect(r.book).toMatchObject({ lockSince: NOW + 600_000, lockCounted: 0 });
  });

  it('restarts when the window is unknown or about to end', () => {
    expect(planSync(time(60), { lockSince: 0, lockCounted: 0, lockUntil: -1 }, 0, NOW, false).restart).toBe(true);
    const book = running(NOW);
    expect(planSync(time(60), book, 0, book.lockUntil - RENEW_BEFORE_MS - 1000, false).restart).toBe(false);
    expect(planSync(time(60), book, 0, book.lockUntil - RENEW_BEFORE_MS + 1000, false).restart).toBe(true);
  });

  it('does not restart a locked state that has no window', () => {
    const r = planSync(time(0), { lockSince: NOW, lockCounted: 0, lockUntil: 0 }, 0, NOW + 3600_000, false);
    expect(r.restart).toBe(false);
  });
});
