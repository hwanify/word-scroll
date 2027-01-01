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
    expect(out.study).toEqual({ ...v1.study, check: {} });
    expect((out.time as { remainingSec: number }).remainingSec).toBe(420);
    expect(STORE_VERSION).toBe(6);
  });

  it('a higher most-stored time that waited for tomorrow holds now (4 -> 5)', () => {
    const waiting = { maxTime: { min: 60, next: { min: 1440, day: '2027-01-02' } }, perWord: { min: 1, next: { min: 3, day: '2027-01-02' } } };
    const out = migrateSaved(waiting, 4);
    expect(out.maxTime).toEqual({ min: 1440 });
    // Minutes per word still wait.
    expect(out.perWord).toEqual(waiting.perWord);
    expect(migrateSaved({ maxTime: { min: 90, top: { min: 120, day: '2027-01-01' } } }, 4).maxTime).toEqual({ min: 90 });
    expect(migrateSaved({}, 4).maxTime).toBeUndefined();
  });

  it('repairs missing or broken records instead of crashing', () => {
    const out = migrateSaved({ time: { remainingSec: Number.NaN } }, 1) as { study: object; time: { remainingSec: number; days: object } };
    expect(out.study).toEqual({ review: {}, check: {}, learned: {} });
    expect(out.time.remainingSec).toBe(0);
    expect(out.time.days).toEqual({});
    expect(migrateSaved(null, 0)).toMatchObject({ study: { review: {} } });
  });

  it('2 -> 3: TOEIC users keep studying TOEIC, target score dropped', () => {
    const out = migrateSaved({ targetScore: 800, level: 'core' }, 2);
    expect(out.deck).toBe('toeic');
    expect(out.targetScore).toBeUndefined();
    expect(out.level).toBe('core');
    expect(migrateSaved({ deck: 'travel' }, 3).deck).toBe('travel');
    expect(migrateSaved({ deck: 'nope' }, 3).deck).toBe('toeic');
  });

  it('3 -> 4: learned words stay learned, nothing waits for a check yet', () => {
    const out = migrateSaved({ study: { review: {}, learned: { w0002: 3 } } }, 3);
    expect(out.study).toEqual({ review: {}, check: {}, learned: { w0002: 3 } });
  });

  it('5 -> 6: no books of the user yet, and the built-in book is the one to go back to', () => {
    const s = migrateSaved({ deck: 'suneung', level: 'basic' }, 5);
    expect(s.myBooks).toEqual([]);
    expect(s.baseDeck).toBe('suneung');
    expect(s.deck).toBe('suneung');
  });

  it('keeps studying a book of the user while it is there, and goes back when it is not', () => {
    const book = { id: 'my-1', name: 'Day 12', words: [{ id: 'my-1-1', word: 'abandon', meaning: '버리다' }], next: 2 };
    const kept = migrateSaved({ deck: 'my-1', baseDeck: 'daily', myBooks: [book] }, 6);
    expect(kept.deck).toBe('my-1');
    expect(kept.myBooks).toEqual([book]);
    const gone = migrateSaved({ deck: 'my-1', baseDeck: 'daily', myBooks: 'broken' }, 6);
    expect(gone.deck).toBe('daily');
    expect(gone.myBooks).toEqual([]);
    expect(migrateSaved({ deck: 'my-9' }, 6).deck).toBe('toeic');
  });
});
