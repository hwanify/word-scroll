import { describe, expect, it } from 'vitest';

import { addDays, startOfDay } from '../dates';
import { changeRule, DEFAULT_RULES, ruleAt, rulePicked, rulesNote } from '../timeRules';

const NOW = new Date(2026, 11, 31, 23, 50).getTime();
const TOMORROW = addDays(startOfDay(NOW), 1);

describe('time rules', () => {
  it('starts with 1 minute a word and an hour at most', () => {
    expect(ruleAt(DEFAULT_RULES.perWord, NOW)).toBe(1);
    expect(ruleAt(DEFAULT_RULES.maxTime, NOW)).toBe(60);
  });

  it('more minutes wait until tomorrow (also over the new year)', () => {
    const r = changeRule({ min: 1 }, 3, NOW);
    expect([ruleAt(r, NOW), ruleAt(r, TOMORROW - 1), ruleAt(r, TOMORROW)]).toEqual([1, 1, 3]);
    expect(rulePicked(r)).toBe(3);
  });

  it('fewer minutes hold at once, and drop what was waiting', () => {
    expect(changeRule({ min: 3 }, 2, NOW)).toEqual({ min: 2 });
    expect(changeRule(changeRule({ min: 1 }, 3, NOW), 1, NOW)).toEqual({ min: 1 });
  });

  it('changing the mind keeps today as it is', () => {
    const r = changeRule(changeRule({ min: 1 }, 3, NOW), 2, NOW);
    expect([ruleAt(r, NOW), ruleAt(r, TOMORROW)]).toEqual([1, 2]);
    // The next day the new number is simply the current one.
    expect(changeRule(r, 2, TOMORROW)).toEqual({ min: 2 });
    expect(ruleAt(changeRule(r, 3, TOMORROW), TOMORROW)).toBe(2);
  });

  it('says what changes tomorrow', () => {
    const { perWord, maxTime } = DEFAULT_RULES;
    const word = changeRule(perWord, 2, NOW);
    const max = changeRule(maxTime, 120, NOW);
    expect(rulesNote({ perWord, maxTime }, NOW)).toBe('늘리면 내일부터, 줄이면 바로 바뀌어요');
    expect(rulesNote({ perWord: word, maxTime }, NOW)).toBe('내일부터 단어 1개에 2분이에요');
    expect(rulesNote({ perWord, maxTime: max }, NOW)).toBe('내일부터 최대 2시간이에요');
    expect(rulesNote({ perWord: word, maxTime: max }, NOW)).toBe('내일부터 단어 1개에 2분, 최대 2시간이에요');
    expect(rulesNote({ perWord: word, maxTime: max }, TOMORROW)).toBe('늘리면 내일부터, 줄이면 바로 바뀌어요');
  });
});
