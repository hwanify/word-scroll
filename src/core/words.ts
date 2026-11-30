import exampleKo from '../data/examples-ko.json';
import data from '../data/words.json';

export type Level = 'basic' | 'core' | 'advanced';
export type Pos = 'noun' | 'verb' | 'adjective' | 'adverb' | 'preposition' | 'conjunction';

export interface Word {
  id: string;
  word: string;
  meaning: string;
  pos: Pos;
  example: string;
  /** Korean meaning of the example sentence (src/data/examples-ko.json). */
  exampleKo?: string;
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

/** One-letter part of speech for the round badge (명 동 형 부 전 접). */
export const POS_SHORT: Record<Pos, string> = {
  noun: '명',
  verb: '동',
  adjective: '형',
  adverb: '부',
  preposition: '전',
  conjunction: '접',
};

/** Korean names for topic tags (unknown tags are shown as they are; 'general' etc. are hidden). */
export const TAG_LABEL: Record<string, string> = {
  business: '비즈니스', finance: '재무', legal: '규정·계약', daily: '일상', retail: '쇼핑', meeting: '회의',
  communication: '연락', travel: '여행', marketing: '마케팅', work: '업무', hr: '인사', tech: '기술',
  factory: '생산', office: '사무실', event: '행사', shipping: '배송', facility: '시설', media: '언론',
  schedule: '일정', customer: '고객', transport: '교통', realestate: '부동산', food: '식당', health: '건강',
  hotel: '호텔', environment: '환경', rules: '규칙', email: '이메일', product: '제품', planning: '기획',
  report: '보고', contract: '계약',
};
const HIDDEN_TAGS = new Set(['general', 'adverb', 'adjective', 'linking']);

/** The topic shown on a card ("회의"), or undefined for general words. */
export function topicOf(w: Pick<Word, 'tags'>): string | undefined {
  const tag = w.tags.find((t) => !HIDDEN_TAGS.has(t));
  return tag ? (TAG_LABEL[tag] ?? tag) : undefined;
}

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
const KO = exampleKo as Record<string, string>;
export const WORDS: Word[] = (data as Word[]).map((w) => (KO[w.id] ? { ...w, exampleKo: KO[w.id] } : w));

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
