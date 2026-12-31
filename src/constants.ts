import brand from '../brand.json';

/** The app's display name. It may change, so every screen reads it from here (brand.json). */
export const APP_NAME = brand.name;

/** One correct answer opens the locked apps for this many minutes, unless picked otherwise (core/timeRules.ts). */
export const DEFAULT_WORD_MIN = 1;
/** Most minutes stored at once, so a long quiz streak can't stock up hours. Can be picked too. */
export const DEFAULT_MAX_MIN = 60;
/** Word cards between two summary cards in the feed. */
export const DEFAULT_QUESTIONS = 5;

/** Emergency unlock: once a day, one tap opens the apps for a few minutes. */
export const EMERGENCY_PER_DAY = 1;
export const EMERGENCY_GRANT_SEC = 5 * 60;

/** Daily summary reminder (local time). */
export const SUMMARY_HOUR = 22;
