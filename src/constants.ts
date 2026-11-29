import brand from '../brand.json';

/** The app's display name. It may change, so every screen reads it from here (brand.json). */
export const APP_NAME = brand.name;

/** One correct answer opens the locked apps for this long. */
export const SECONDS_PER_WORD = 60;
/** Most time that can be stored at once, so a long quiz streak can't stock up hours. */
export const MAX_TIME_MIN = 60;
/** Word cards between two summary cards in the feed. */
export const DEFAULT_QUESTIONS = 5;

/** Emergency unlock: once a day, wait this long, then the apps open for a few minutes. */
export const EMERGENCY_PER_DAY = 1;
export const EMERGENCY_WAIT_SEC = 30;
export const EMERGENCY_GRANT_SEC = 5 * 60;

/** Daily summary reminder (local time). */
export const SUMMARY_HOUR = 22;
