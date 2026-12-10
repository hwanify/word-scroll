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

/** "오늘 릴스 47분 = 영어 단어 47개 · 연속 5일" */
export function summaryLine(s: DaySummary): string {
  return `오늘 릴스 ${s.minutes}분 = 영어 단어 ${s.words}개 · 연속 ${s.streak}일`;
}

export interface PlannedNotice {
  id: string;
  at: number;
  title: string;
  body: string;
}

/**
 * Text of today's 22:00 notice:
 *  - words answered today: the summary line ("오늘 릴스 47분 = 영어 단어 47개 · 연속 5일"),
 *  - none yet but a streak running (through yesterday): a nudge before it breaks at midnight,
 *  - none and no streak: a gentle invite.
 */
export function todayNotice(s: DaySummary): string {
  if (s.words > 0) return summaryLine(s);
  if (s.streak > 0) return `오늘은 아직 맞힌 단어가 없어요. 1개만 맞혀도 연속 ${s.streak}일이 이어져요.`;
  return '오늘의 단어 5개로 릴스 5분을 충전해 보세요.';
}

/**
 * The 22:00 summary notices for the next `days` days. Today's carries today's numbers (it is
 * planned again after every answer batch and whenever the app opens); later days get a general
 * line until they have numbers.
 */
export function planSummaries(state: TimeState, now: number, days = 7): PlannedNotice[] {
  const out: PlannedNotice[] = [];
  for (let i = 0; i < days; i++) {
    const at = addDays(startOfDay(now), i) + SUMMARY_HOUR * 3600_000;
    if (at <= now) continue;
    out.push({
      id: `summary-${i}`,
      at,
      title: '오늘의 결산',
      body: i === 0 ? todayNotice(daySummary(state, at)) : '오늘 단어로 충전한 시간을 결산 카드로 확인해 보세요.',
    });
  }
  return out;
}
