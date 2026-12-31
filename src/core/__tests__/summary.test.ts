import { describe, expect, it } from 'vitest';

import { chargeAnswer, emptyTime, type TimeState } from '../charge';
import { addDays, startOfDay } from '../dates';
import { dayNotice, daySummary, planSummaries, summaryLines, summaryTitle } from '../summary';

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
    expect(summaryLines(sum)).toBe('단어 3개로\n릴스 3분');
    expect(dayNotice(sum)).toEqual({ title: '오늘의 결산', body: '단어 3개로 릴스 3분 · 연속 2일', route: '/card' });
    // The stored time was full all day: no "릴스 0분".
    expect(summaryLines({ ...sum, minutes: 0 })).toBe('단어 3개\n맞혔어요');
  });

  it('says whose card it is when the notice is opened later', () => {
    const day = startOfDay(NOON);
    expect(summaryTitle(day, NOON)).toBe('오늘의 결산');
    expect(summaryTitle(day, addDays(NOON, 1))).toBe('어제의 결산');
    expect(summaryTitle(day, addDays(NOON, 3))).toBe('결산');
  });

  it('plans 22:00 notices, today with numbers', () => {
    const s = right(emptyTime(), 4, NOON);
    const plan = planSummaries(s, NOON);
    expect(plan).toHaveLength(7);
    expect(new Date(plan[0].at).getHours()).toBe(22);
    expect(plan[0].at).toBe(startOfDay(NOON) + 22 * 3600_000);
    expect(plan[0].body).toBe('단어 4개로 릴스 4분');
    // Later days only show if the app wasn't opened: nothing to sum up, so they lead to the words.
    expect(plan[1]).toMatchObject({ title: '1개만 맞히면 연속 2일', route: '/' });
    // One day off is fine: the next evening is the last chance to go on.
    expect(plan[2]).toMatchObject({ title: '1개만 맞히면 연속 2일', route: '/' });
    expect(plan.slice(3).every((n) => n.title === '단어 5개면 릴스 5분' && n.route === '/')).toBe(true);
  });

  it('nudges when today has no words yet but a streak is running', () => {
    const s = right(emptyTime(), 2, addDays(NOON, -1));
    const plan = planSummaries(s, NOON);
    expect(plan[0]).toMatchObject({ title: '1개만 맞히면 연속 2일', body: '오늘은 아직 맞힌 단어가 없어요', route: '/' });
    expect(planSummaries(emptyTime(), NOON)[0].title).toBe('단어 5개면 릴스 5분');
    // Minutes per word raised today: tomorrow's notice says so.
    const raised = planSummaries(emptyTime(), NOON, 2, undefined, (at) => (at > addDays(NOON, 1) ? 2 : 1));
    expect(raised.map((n) => n.title)).toEqual(['단어 5개면 릴스 5분', '단어 5개면 릴스 10분']);
    // Words waiting by that evening are the reason to come back.
    const waiting = planSummaries(emptyTime(), NOON, 2, (at) => (at > addDays(NOON, 1) ? 6 : 0));
    expect(waiting.map((n) => n.body)).toEqual(['오늘은 아직 맞힌 단어가 없어요', '다시 볼 단어 6개가 기다려요']);
  });

  it('skips today after 22:00', () => {
    const late = startOfDay(NOON) + 22.5 * 3600_000;
    const plan = planSummaries(emptyTime(), late);
    expect(plan).toHaveLength(6);
    expect(plan[0].id).toBe('summary-1');
  });
});
