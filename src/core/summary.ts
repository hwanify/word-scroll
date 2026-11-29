import { SUMMARY_HOUR } from '../constants';
import { dayLog, streakDays, type TimeState } from './charge';
import { addDays, startOfDay } from './dates';

export interface DaySummary {
  /** Local midnight of the day. */
  day: number;
  /** Minutes charged that day (what the locked apps could be used for). */
  minutes: number;
  /** Right answers that day. */
  words: number;
  streak: number;
}

export function daySummary(state: TimeState, now: number): DaySummary {
  const log = dayLog(state, now);
  return { day: startOfDay(now), minutes: Math.floor(log.chargedSec / 60), words: log.correct, streak: streakDays(state, now) };
}

/** "오늘 릴스 47분 = 토익 단어 47개 · 연속 5일" */
export function summaryLine(s: DaySummary): string {
  return `오늘 릴스 ${s.minutes}분 = 토익 단어 ${s.words}개 · 연속 ${s.streak}일`;
}

export interface PlannedNotice {
  id: string;
  at: number;
  title: string;
  body: string;
}

/**
 * The 22:00 summary notices for the next `days` days. Today's carries today's numbers (it is
 * planned again after every quiz); later days get a general line until they have numbers.
 */
export function planSummaries(state: TimeState, now: number, days = 7): PlannedNotice[] {
  const out: PlannedNotice[] = [];
  for (let i = 0; i < days; i++) {
    const at = addDays(startOfDay(now), i) + SUMMARY_HOUR * 3600_000;
    if (at <= now) continue;
    const s = daySummary(state, at);
    out.push({
      id: `summary-${i}`,
      at,
      title: '오늘의 결산',
      body: i === 0 && s.words > 0 ? summaryLine(s) : '오늘 단어로 충전한 시간을 카드로 확인해 보세요.',
    });
  }
  return out;
}
