import business from '../data/decks/business.json';
import daily from '../data/decks/daily.json';
import suneung from '../data/decks/suneung.json';
import travel from '../data/decks/travel.json';
import exampleKo from '../data/examples-ko.json';
import data from '../data/words.json';
import type { BuiltInDeck, DeckId } from './decks';

export type Level = 'basic' | 'core' | 'advanced';
export type Pos = 'noun' | 'verb' | 'adjective' | 'adverb' | 'preposition' | 'conjunction';

export interface Word {
  id: string;
  word: string;
  meaning: string;
  /** Not known for a word of the user's own books, unless a built-in book has the word. */
  pos?: Pos;
  /** '' when there is none (the user's own books). */
  example: string;
  /** Korean meaning of the example sentence (src/data/examples-ko.json). */
  exampleKo?: string;
  level: Level;
  tags: string[];
  /** Specialist term (xylem, load balancer): shown after every other word of the book. */
  deep?: boolean;
  /** Word book it belongs to (set when the lists are loaded). */
  deck?: DeckId;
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
  science: '과학', society: '사회', psychology: '심리', nature: '자연', culture: '문화', economy: '경제',
  education: '교육', history: '역사', language: '언어', art: '예술', philosophy: '생각', airport: '공항',
  sightseeing: '관광', direction: '길 찾기', home: '집', feeling: '감정', politics: '정치', sports: '스포츠',
  family: '가족',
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
    if (w?.deep !== undefined && w.deep !== true) errors.push(`${at}: deep은 true만 쓸 수 있어요`);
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
  for (const w of list) if (w.pos) count.set(w.pos, (count.get(w.pos) ?? 0) + 1);
  return [...count].filter(([, n]) => n < 4).map(([pos]) => pos);
}

/**
 * All built-in words. TOEIC: src/data/words.json (+ examples-ko.json, ids w0001…);
 * other word books: src/data/decks/<deck>.json with exampleKo inline (ids s…, t…, b…, d…).
 */
const KO = exampleKo as Record<string, string>;
/** "~ 내내, ~ 전체에": a line never ends with the ~. */
const joined = (meaning: string) => meaning.replaceAll('~ ', '~\u00A0');
const TOEIC: Word[] = (data as Word[]).map((w) => ({ ...w, meaning: joined(w.meaning), deck: 'toeic', ...(KO[w.id] ? { exampleKo: KO[w.id] } : {}) }));
const OTHER: Record<Exclude<BuiltInDeck, 'toeic'>, unknown[]> = { suneung, travel, business, daily };
export const WORDS: Word[] = [
  ...TOEIC,
  ...Object.entries(OTHER).flatMap(([deck, list]) => (list as Word[]).map((w) => ({ ...w, meaning: joined(w.meaning), deck: deck as DeckId }))),
];

const BY_DECK = new Map<DeckId, Word[]>();
for (const w of WORDS) {
  const d = w.deck ?? 'toeic';
  if (!BY_DECK.has(d)) BY_DECK.set(d, []);
  BY_DECK.get(d)!.push(w);
}

/** Words of the user's own books, put here whenever the books change (see myBooks.ts). */
let mine = new Map<string, Word[]>();
let mineById = new Map<string, Word>();
let everything: Word[] | undefined;

export function setMyWords(books: ReadonlyMap<string, Word[]>): void {
  mine = new Map(books);
  mineById = new Map([...books.values()].flat().map((w) => [w.id, w]));
  everything = undefined;
}

/** Words of one word book (empty if it has none yet). */
export function wordsOf(deck: DeckId): Word[] {
  return BY_DECK.get(deck) ?? mine.get(deck) ?? [];
}

const BY_ID = new Map(WORDS.map((w) => [w.id, w]));

export function wordById(id: string): Word | undefined {
  return BY_ID.get(id) ?? mineById.get(id);
}

/** Every word there is: the built-in books and the user's own. */
export function allWords(): readonly Word[] {
  if (mineById.size === 0) return WORDS;
  return (everything ??= [...WORDS, ...mineById.values()]);
}

let bySpelling: Map<string, Word[]> | undefined;

/** The built-in words spelled like this, whatever the capitals. */
export function spelled(word: string): readonly Word[] {
  if (!bySpelling) {
    bySpelling = new Map();
    for (const w of WORDS) {
      const key = w.word.toLowerCase();
      const list = bySpelling.get(key);
      if (list) list.push(w);
      else bySpelling.set(key, [w]);
    }
  }
  return bySpelling.get(word.toLowerCase()) ?? [];
}

