import { DEFAULT_QUESTIONS, DEFAULT_WORD_MIN, SUMMARY_HOUR } from '../constants';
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

/** "오늘의 결산", or whose card it is when a notice is opened the next day or later. */
export function summaryTitle(day: number, now: number): string {
  const today = startOfDay(now);
  return day === today ? '오늘의 결산' : day === addDays(today, -1) ? '어제의 결산' : '결산';
}

/** The day in two short lines: "단어 47개로 / 릴스 47분". */
export function summaryLines(s: DaySummary): string {
  if (s.words === 0) return '아직 맞힌\n단어가 없어요';
  // Nothing added: the stored time was full the whole day.
  return s.minutes > 0 ? `단어 ${s.words}개로\n릴스 ${s.minutes}분` : `단어 ${s.words}개\n맞혔어요`;
}

export interface Notice {
  title: string;
  body: string;
  /** Where a tap goes: the summary card, or the word feed when there is nothing to sum up. */
  route: '/' | '/card';
}

export interface PlannedNotice extends Notice {
  id: string;
  at: number;
}

/**
 * Text of a day's 22:00 notice:
 *  - words answered that day: the summary ("단어 47개로 릴스 47분 · 연속 5일"),
 *  - none yet but a streak running (through the day before): one word keeps it going,
 *  - none and no streak: what a few words bring.
 * When none were answered it also says how many words are waiting to be asked again.
 * `wordMin`: the minutes one right answer brings that day.
 */
export function dayNotice(s: DaySummary, waiting = 0, wordMin = DEFAULT_WORD_MIN): Notice {
  if (s.words > 0) {
    const streak = s.streak > 1 ? ` · 연속 ${s.streak}일` : '';
    return { title: '오늘의 결산', body: summaryLines(s).replace('\n', ' ') + streak, route: '/card' };
  }
  const title =
    s.streak > 0 ? `1개만 맞히면 연속 ${s.streak + 1}일` : `단어 ${DEFAULT_QUESTIONS}개면 릴스 ${DEFAULT_QUESTIONS * wordMin}분`;
  return { title, body: waiting > 0 ? `다시 볼 단어 ${waiting}개가 기다려요` : '오늘은 아직 맞힌 단어가 없어요', route: '/' };
}

/**
 * The 22:00 notices for the next `days` days. They are planned again after every answer batch
 * and whenever the app opens, so a later day's notice only shows if the app wasn't opened that
 * day: it speaks as if nothing was answered.
 */
export function planSummaries(
  state: TimeState,
  now: number,
  days = 7,
  waiting: (at: number) => number = () => 0,
  wordMin: (at: number) => number = () => DEFAULT_WORD_MIN,
): PlannedNotice[] {
  const out: PlannedNotice[] = [];
  for (let i = 0; i < days; i++) {
    const at = addDays(startOfDay(now), i) + SUMMARY_HOUR * 3600_000;
    if (at > now) out.push({ id: `summary-${i}`, at, ...dayNotice(daySummary(state, at), waiting(at), wordMin(at)) });
  }
  return out;
}
