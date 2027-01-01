import { describe, expect, it } from 'vitest';

import { addDays, startOfDay } from '../dates';
import { changeRule, DEFAULT_RULES, LOWEST_MAX_MIN, MAX_HOURS, MAX_MINUTES, ruleAt, ruleHint, rulePicked, waitingNote, waits, WORD_MINUTES } from '../timeRules';

const NOW = new Date(2026, 11, 31, 23, 50).getTime();
const TOMORROW = addDays(startOfDay(NOW), 1);

describe('time rules', () => {
  it('starts with 1 minute a word and an hour at most', () => {
    expect(ruleAt(DEFAULT_RULES.perWord, NOW)).toBe(1);
    expect(ruleAt(DEFAULT_RULES.maxTime, NOW)).toBe(60);
  });

  it('more minutes wait until tomorrow (also over the new year)', () => {
    const r = changeRule('perWord', { min: 1 }, 3, NOW);
    expect([ruleAt(r, NOW), ruleAt(r, TOMORROW - 1), ruleAt(r, TOMORROW)]).toEqual([1, 1, 3]);
    expect(rulePicked(r)).toBe(3);
  });

  it('fewer minutes hold at once, and drop what was waiting', () => {
    expect(ruleAt(changeRule('perWord', { min: 3 }, 2, NOW), NOW)).toBe(2);
    expect(changeRule('perWord', changeRule('perWord', { min: 1 }, 3, NOW), 1, NOW)).toEqual({ min: 1 });
  });

  it('lowered by mistake: that day it goes back up at once, but not higher', () => {
    const low = changeRule('perWord', changeRule('perWord', { min: 5 }, 3, NOW), 1, NOW);
    expect(waits('perWord', low, 5, NOW)).toBe(false);
    expect(changeRule('perWord', low, 5, NOW)).toEqual({ min: 5 });
    const higher = changeRule('perWord', low, 6, NOW);
    expect([ruleAt(higher, NOW), ruleAt(higher, TOMORROW)]).toEqual([1, 6]);
    expect(ruleAt(changeRule('perWord', higher, 5, NOW), NOW)).toBe(5);
    // The next day the lower number is the one to raise from.
    expect(waits('perWord', low, 5, TOMORROW)).toBe(true);
    expect(ruleAt(changeRule('perWord', low, 5, TOMORROW), TOMORROW)).toBe(1);
  });

  it('the most that is stored changes at once, up or down', () => {
    expect(waits('maxTime', { min: 60 }, 24 * 60, NOW)).toBe(false);
    const up = changeRule('maxTime', { min: 60 }, 150, NOW);
    expect(up).toEqual({ min: 150 });
    expect([ruleAt(up, NOW), waitingNote(up, NOW)]).toEqual([150, undefined]);
    expect(changeRule('maxTime', up, 10, NOW)).toEqual({ min: 10 });
    // One that was still waiting from before holds with the next pick.
    expect(changeRule('maxTime', { min: 60, next: { min: 120, day: '2099-01-01' } }, 90, NOW)).toEqual({ min: 90 });
  });

  it('changing the mind keeps today as it is', () => {
    const r = changeRule('perWord', changeRule('perWord', { min: 1 }, 3, NOW), 2, NOW);
    expect([ruleAt(r, NOW), ruleAt(r, TOMORROW)]).toEqual([1, 2]);
    // The next day the new number is simply the current one.
    expect(changeRule('perWord', r, 2, TOMORROW)).toEqual({ min: 2 });
    expect(ruleAt(changeRule('perWord', r, 3, TOMORROW), TOMORROW)).toBe(2);
  });

  it('offers 1 to 10 minutes a word, and hours and minutes for the most', () => {
    expect(WORD_MINUTES).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([MAX_HOURS[0], MAX_HOURS.at(-1), MAX_HOURS.length]).toEqual([0, 24, 25]);
    expect([MAX_MINUTES[0], MAX_MINUTES[1], MAX_MINUTES.at(-1), MAX_MINUTES.length]).toEqual([0, 5, 55, 12]);
    // One word always fits.
    expect(LOWEST_MAX_MIN).toBeGreaterThanOrEqual(Math.max(...WORD_MINUTES));
    expect(MAX_MINUTES).toContain(LOWEST_MAX_MIN);
    expect(WORD_MINUTES).toContain(DEFAULT_RULES.perWord.min);
    expect(MAX_MINUTES).toContain(DEFAULT_RULES.maxTime.min % 60);
  });

  it('says what waits for tomorrow and what a number means', () => {
    const word = changeRule('perWord', { min: 1 }, 3, NOW);
    expect(waitingNote({ min: 1 }, NOW)).toBeUndefined();
    expect(waitingNote(word, NOW)).toBe('내일부터 3분');
    expect(waitingNote(word, TOMORROW)).toBeUndefined();
    expect(ruleHint('perWord', 7, 1)).toBe('단어 10개에 1시간 10분');
    expect(ruleHint('maxTime', 60, 7)).toBe('단어 9개면 가득 차요');
    expect(ruleHint('maxTime', 24 * 60, 1)).toBe('단어 1,440개면 가득 차요');
  });
});
