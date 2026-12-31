import { describe, expect, it } from 'vitest';

import { countsByBook, isMilestone, learnedIn, myWords, nextMilestone, progressOf } from '../progress';
import { emptyStudy } from '../review';
import { wordById, WORDS } from '../words';

describe('progress', () => {
  it('celebrates 10, 30, 50, 100, … then every 500', () => {
    expect([10, 30, 50, 100, 1000, 1500, 2000].every(isMilestone)).toBe(true);
    expect([1, 11, 150, 1200].some(isMilestone)).toBe(false);
    expect(nextMilestone(0)).toBe(10);
    expect(nextMilestone(10)).toBe(30);
    expect(nextMilestone(1000)).toBe(1500);
    expect(nextMilestone(1499)).toBe(1500);
  });

  it('counts one word book: learned, waiting for a check, and the chosen level', () => {
    const travel = WORDS.filter((w) => w.deck === 'travel');
    const [a, b, c, d, e] = travel.filter((w) => w.level === 'basic');
    const other = WORDS.find((w) => w.deck === 'toeic')!;
    const s = { ...emptyStudy(), learned: { [a.id]: 1, [b.id]: 1, [other.id]: 1 }, check: { [c.id]: 5 }, review: { [d.id]: { step: 1 as const, due: 9, misses: 1 }, [e.id]: { step: 0 as const, due: 9, misses: 1 } } };
    const p = progressOf(s, travel, 'basic');
    expect(p).toMatchObject({ learned: 2, checking: 1, levelLearned: 2 });
    // Right at least once: learned, waiting for a check, or right once in the review (not a missed one).
    expect(p.levelRight).toBe(4);
    expect(p.levelTotal).toBe(travel.filter((w) => w.level === 'basic' && !w.deep).length);
    expect(learnedIn(s, (id) => wordById(id)?.deck, 'travel')).toBe(2);
  });

  it('lists the words of one book: learned newest first, right once by date, missed shakiest first', () => {
    const [a, b, c, d, e, f] = WORDS.filter((w) => w.deck === 'travel');
    const other = WORDS.find((w) => w.deck === 'toeic')!;
    const s = {
      learned: { [a.id]: 1, [other.id]: 9, [b.id]: 5 },
      check: { [c.id]: 20, [d.id]: 10 },
      review: { [e.id]: { step: 2 as const, due: 50, misses: 1 }, [f.id]: { step: 0 as const, due: 9, misses: 3 } },
    };
    const m = myWords(s, WORDS.filter((w) => w.deck === 'travel'), 30);
    const ids = (x: typeof m.learned) => x.map((y) => y.word.id);
    expect(ids(m.learned)).toEqual([b.id, a.id]);
    expect(ids(m.once)).toEqual([d.id, c.id]);
    expect(m.missed.map((x) => [x.word.id, x.step])).toEqual([[f.id, 0], [e.id, 2]]);
    expect(countsByBook(s, (id) => wordById(id)?.deck)).toEqual({ travel: { learned: 2, right: 5 }, toeic: { learned: 1, right: 1 } });
    // Another book has its own words; going back brings these back.
    expect(ids(myWords(s, WORDS.filter((w) => w.deck === 'toeic'), 30).learned)).toEqual([other.id]);
  });
});
