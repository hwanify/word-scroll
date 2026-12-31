import { DEFAULT_MAX_MIN, DEFAULT_WORD_MIN } from '../constants';
import { addDays, dayKey, startOfDay } from './dates';
import { formatMinutes } from './format';

/** Minutes one right answer may open the apps for. */
export const WORD_MINUTES = [1, 2, 3] as const;
/** Minutes that may be stored at most. */
export const MAX_MINUTES = [30, 60, 120] as const;

/**
 * One time rule the user picks (minutes). A lower number holds at once. A higher one makes the
 * lock weaker, so it waits until tomorrow: it can't be raised in the moment you want the apps.
 */
export interface TimeRule {
  min: number;
  /** A higher number picked, and the local day it starts. */
  next?: { min: number; day: string };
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

export function changeRule(rule: TimeRule, min: number, now: number): TimeRule {
  const current = ruleAt(rule, now);
  return min <= current ? { min } : { min: current, next: { min, day: dayKey(addDays(startOfDay(now), 1)) } };
}

/** The line under the rules in 설정: what changes tomorrow, or how a change works. */
export function rulesNote({ perWord, maxTime }: TimeRules, now: number): string {
  const word = rulePicked(perWord) > ruleAt(perWord, now) ? `단어 1개에 ${rulePicked(perWord)}분` : '';
  const max = rulePicked(maxTime) > ruleAt(maxTime, now) ? `최대 ${formatMinutes(rulePicked(maxTime) * 60)}` : '';
  return word || max ? `내일부터 ${[word, max].filter(Boolean).join(', ')}이에요` : '늘리면 내일부터, 줄이면 바로 바뀌어요';
}
