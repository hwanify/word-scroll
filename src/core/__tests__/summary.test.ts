import { describe, expect, it } from 'vitest';

import { chargeAnswer, emptyTime, type TimeState } from '../charge';
import { addDays, startOfDay } from '../dates';
import { daySummary, planSummaries, summaryLine } from '../summary';

const NOON = new Date(2026, 10, 29, 12, 0).getTime();

function right(state: TimeState, n: number, at: number) {
  for (let i = 0; i < n; i++) state = chargeAnswer(state, true, at).state;
  return state;
}

describe('summary', () => {
  it('reads like the card', () => {
    let s = right(emptyTime(), 2, addDays(NOON, -1));
    s = right(s, 3, NOON);
    s = chargeAnswer(s, false, NOON).state;
    const sum = daySummary(s, NOON);
    expect(sum).toMatchObject({ minutes: 3, words: 3, streak: 2 });
    expect(summaryLine(sum)).toBe('오늘 릴스 3분 = 토익 단어 3개 · 연속 2일');
  });

  it('plans 22:00 notices, today with numbers', () => {
    const s = right(emptyTime(), 4, NOON);
    const plan = planSummaries(s, NOON);
    expect(plan).toHaveLength(7);
    expect(new Date(plan[0].at).getHours()).toBe(22);
    expect(plan[0].at).toBe(startOfDay(NOON) + 22 * 3600_000);
    expect(plan[0].body).toBe('오늘 릴스 4분 = 토익 단어 4개 · 연속 1일');
    expect(plan[1].body).not.toMatch(/\d+분/);
  });

  it('nudges when today has no words yet but a streak is running', () => {
    const s = right(emptyTime(), 2, addDays(NOON, -1));
    const plan = planSummaries(s, NOON);
    expect(plan[0].body).toBe('오늘은 아직 맞힌 단어가 없어요. 1개만 맞혀도 연속 1일이 이어져요.');
    expect(planSummaries(emptyTime(), NOON)[0].body).toBe('오늘의 단어 5개로 릴스 5분을 충전해 보세요.');
  });

  it('skips today after 22:00', () => {
    const late = startOfDay(NOON) + 22.5 * 3600_000;
    const plan = planSummaries(emptyTime(), late);
    expect(plan).toHaveLength(6);
    expect(plan[0].id).toBe('summary-1');
  });
});
