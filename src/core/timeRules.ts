import { DEFAULT_MAX_MIN, DEFAULT_WORD_MIN } from '../constants';
import { addDays, dayKey, startOfDay } from './dates';
import { formatMinutes } from './format';

const range = (from: number, to: number, step: number) => Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);

/** Minutes one right answer may open the apps for: 1 to 10. */
export const WORD_MINUTES = range(1, 10, 1);
/** The most that may be stored, picked as hours and minutes: 10 minutes to 24 hours. */
export const MAX_HOURS = range(0, 24, 1);
export const MAX_MINUTES = range(0, 55, 5);
export const LOWEST_MAX_MIN = 10;
export const HIGHEST_MAX_MIN = 24 * 60;

/**
 * One time rule the user picks (minutes). The most that is stored changes at once, up or down:
 * a higher one opens nothing by itself, it still has to be filled with words. Minutes per word
 * are time for the same word, so only a lower number holds at once and a higher one waits until
 * tomorrow: it can't be raised in the moment you want the apps.
 */
export interface TimeRule {
  min: number;
  /** A higher number picked, and the local day it starts. */
  next?: { min: number; day: string };
  /** The most that held on the day it was lowered: that day it can go back up to this at once. */
  top?: { min: number; day: string };
}

export interface TimeRules {
  /** Minutes per right answer. */
  perWord: TimeRule;
  /** Most minutes stored at once. */
  maxTime: TimeRule;
}

export const DEFAULT_RULES: TimeRules = { perWord: { min: DEFAULT_WORD_MIN }, maxTime: { min: DEFAULT_MAX_MIN } };

/** The minutes that hold at `now`. */
export function ruleAt(rule: TimeRule, now: number): number {
  return rule.next && dayKey(now) >= rule.next.day ? rule.next.min : rule.min;
}

/** The minutes picked last, whether they hold yet or not. */
export function rulePicked(rule: TimeRule): number {
  return rule.next?.min ?? rule.min;
}

/** The highest number that can be picked for today. */
function topToday(rule: TimeRule, now: number): number {
  const current = ruleAt(rule, now);
  return rule.top?.day === dayKey(now) ? Math.max(current, rule.top.min) : current;
}

/** Whether picking `min` would only start tomorrow. */
export function waits(id: keyof TimeRules, rule: TimeRule, min: number, now: number): boolean {
  return id === 'perWord' && min > topToday(rule, now);
}

export function changeRule(id: keyof TimeRules, rule: TimeRule, min: number, now: number): TimeRule {
  if (id === 'maxTime') return { min };
  const top = topToday(rule, now);
  const next = waits(id, rule, min, now);
  const holds = next ? ruleAt(rule, now) : min;
  return {
    min: holds,
    ...(next && { next: { min, day: dayKey(addDays(startOfDay(now), 1)) } }),
    ...(top > holds && { top: { min: top, day: dayKey(now) } }),
  };
}

/** "내일부터 3분" while a higher number waits, else nothing. */
export function waitingNote(rule: TimeRule, now: number): string | undefined {
  return rulePicked(rule) === ruleAt(rule, now) ? undefined : `내일부터 ${formatMinutes(rulePicked(rule) * 60)}`;
}

/** What a number means in words, under the wheel. */
export function ruleHint(rule: keyof TimeRules, min: number, wordMin: number): string {
  return rule === 'perWord' ? `단어 10개에 ${formatMinutes(min * 600)}` : `단어 ${Math.ceil(min / wordMin).toLocaleString('ko-KR')}개면 가득 차요`;
}
