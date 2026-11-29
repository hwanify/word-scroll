import data from '../data/words.json';

export type Level = 'basic' | 'core' | 'advanced';
export type Pos = 'noun' | 'verb' | 'adjective' | 'adverb' | 'preposition' | 'conjunction';

export interface Word {
  id: string;
  word: string;
  meaning: string;
  pos: Pos;
  example: string;
  level: Level;
  tags: string[];
}

export const LEVELS: Level[] = ['basic', 'core', 'advanced'];

export const LEVEL_LABEL: Record<Level, string> = { basic: '기본', core: '핵심', advanced: '고급' };

export const POS_LABEL: Record<Pos, string> = {
  noun: '명사',
  verb: '동사',
  adjective: '형용사',
  adverb: '부사',
  preposition: '전치사',
  conjunction: '접속사',
};

const POS_SET = new Set(Object.keys(POS_LABEL));
const LEVEL_SET = new Set<string>(LEVELS);

/**
 * Problems in a word list, as Korean messages (empty = fine). Run by the tests, so a broken
 * entry in words.json fails `npm test` instead of crashing the quiz.
 */
export function validateWords(list: unknown[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  list.forEach((raw, i) => {
    const w = raw as Partial<Word>;
    const at = `#${i + 1} (${w?.word ?? w?.id ?? '?'})`;
    for (const key of ['id', 'word', 'meaning', 'example'] as const) {
      if (typeof w?.[key] !== 'string' || !w[key]!.trim()) errors.push(`${at}: ${key}가 비어 있어요`);
    }
    if (typeof w?.pos !== 'string' || !POS_SET.has(w.pos)) errors.push(`${at}: pos "${w?.pos}"는 쓸 수 없어요`);
    if (typeof w?.level !== 'string' || !LEVEL_SET.has(w.level)) errors.push(`${at}: level "${w?.level}"는 쓸 수 없어요`);
    if (!Array.isArray(w?.tags)) errors.push(`${at}: tags는 배열이어야 해요`);
    if (w?.id) {
      if (ids.has(w.id)) errors.push(`${at}: id ${w.id}가 겹쳐요`);
      ids.add(w.id);
    }
  });
  return errors;
}

/**
 * Parts of speech with fewer than 4 words. Their questions can't get 3 wrong choices of the
 * same part of speech, so the quiz fills in with other words (fine, just easier).
 */
export function thinPos(list: Pick<Word, 'pos'>[]): Pos[] {
  const count = new Map<Pos, number>();
  for (const w of list) count.set(w.pos, (count.get(w.pos) ?? 0) + 1);
  return [...count].filter(([, n]) => n < 4).map(([pos]) => pos);
}

/** Built-in word list (src/data/words.json). */
export const WORDS: Word[] = data as Word[];

const BY_ID = new Map(WORDS.map((w) => [w.id, w]));

export function wordById(id: string): Word | undefined {
  return BY_ID.get(id);
}

/** TOEIC target score -> starting word level. */
export function levelForScore(score: number): Level {
  if (score < 700) return 'basic';
  if (score < 850) return 'core';
  return 'advanced';
}
