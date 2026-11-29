import { describe, expect, it } from 'vitest';

import { migrateSaved, STORE_VERSION } from '../migrate';

describe('saved data migration', () => {
  it('drops the removed setting and keeps all saved records (v1 -> v2)', () => {
    const v1 = {
      onboarded: true,
      level: 'core',
      questionsPerSession: 10,
      study: { review: { w0001: { step: 1, due: 5, misses: 2 } }, learned: { w0002: 3 } },
      time: { remainingSec: 420, days: { '2026-11-29': { answered: 9, correct: 7, chargedSec: 420 } }, usedByDay: {}, emergency: { day: '', used: 0 } },
    };
    const out = migrateSaved(v1, 1);
    expect(out.questionsPerSession).toBeUndefined();
    expect(out.onboarded).toBe(true);
    expect(out.study).toEqual(v1.study);
    expect((out.time as { remainingSec: number }).remainingSec).toBe(420);
    expect(STORE_VERSION).toBe(2);
  });

  it('repairs missing or broken records instead of crashing', () => {
    const out = migrateSaved({ time: { remainingSec: Number.NaN } }, 1) as { study: object; time: { remainingSec: number; days: object } };
    expect(out.study).toEqual({ review: {}, learned: {} });
    expect(out.time.remainingSec).toBe(0);
    expect(out.time.days).toEqual({});
    expect(migrateSaved(null, 0)).toMatchObject({ study: { review: {} } });
  });
});
