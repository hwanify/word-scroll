import type { Level } from './words';

/** Built-in word books. 'toeic' is the original list (src/data/words.json); the rest live in src/data/decks/. */
export type BuiltInDeck = 'toeic' | 'suneung' | 'travel' | 'business' | 'daily';
/** A word book the user made from photos of their own (see myBooks.ts). */
export type MyDeck = `my-${string}`;
export type DeckId = BuiltInDeck | MyDeck;

export interface LevelOption {
  level: Level;
  /** An answer to the level question of the first setup. */
  title: string;
  /** Three words of this level: easier to judge than a description. */
  words: string;
}

export interface Deck {
  id: BuiltInDeck;
  name: string;
  /** One line under the name: what kind of words. */
  desc: string;
  /** Onboarding question for the starting level, and its three answers. */
  levelQuestion: string;
  levels: [LevelOption, LevelOption, LevelOption];
}

/** Word books without a score or a grade to ask for. */
const PLAIN_TITLES = ['처음 시작해요', '기본은 알아요', '자신 있어요'];
const plain = (basic: string, core: string, advanced: string): Deck['levels'] => [
  { level: 'basic', title: PLAIN_TITLES[0], words: basic },
  { level: 'core', title: PLAIN_TITLES[1], words: core },
  { level: 'advanced', title: PLAIN_TITLES[2], words: advanced },
];

export const DECKS: Deck[] = [
  {
    id: 'toeic',
    name: '토익',
    desc: '회사·업무에 자주 나오는 단어',
    levelQuestion: '목표 점수가\n몇 점인가요?',
    levels: [
      { level: 'basic', title: '600점대', words: 'delivery, register, available' },
      { level: 'core', title: '700~800점대', words: 'performance, previous, detect' },
      { level: 'advanced', title: '850점 이상', words: 'subsequent, comprehensive, prudent' },
    ],
  },
  {
    id: 'suneung',
    name: '수능',
    desc: '수능·내신 지문에 자주 나오는 어휘',
    levelQuestion: '지금 영어 등급이\n어느 정도예요?',
    levels: [
      { level: 'basic', title: '3등급 이하', words: 'information, discovery, unusual' },
      { level: 'core', title: '2등급', words: 'potential, interpret, reluctant' },
      { level: 'advanced', title: '1등급', words: 'legitimate, indignation, meticulously' },
    ],
  },
  {
    id: 'travel',
    name: '여행 영어',
    desc: '공항·호텔·식당에서 바로 쓰는 말',
    levelQuestion: '영어로 여행하는 게\n어느 정도 편해요?',
    levels: plain('passport, get off, which way', 'transfer, get around, emergency', 'heritage, indigenous, accommodate'),
  },
  {
    id: 'business',
    name: '비즈니스',
    desc: '이메일·회의·보고에 쓰는 말',
    levelQuestion: '영어로 일하는 게\n어느 정도 편해요?',
    levels: plain('office, hand in, let me know', 'confidential, put off, shortage', 'compliance, preliminary, impromptu'),
  },
  {
    id: 'daily',
    name: '일상 회화',
    desc: '친구와 일상 대화에 자주 쓰는 말',
    levelQuestion: '영어 대화가\n어느 정도 편해요?',
    levels: plain('maybe, remember, on my way', 'apparently, get over, no rush', 'hilarious, petty, put up with'),
  },
];

export const DECK_IDS = DECKS.map((d) => d.id);

export function deckById(id: BuiltInDeck): Deck {
  return DECKS.find((d) => d.id === id) ?? DECKS[0];
}

/** True for a built-in word book. */
export function isDeckId(v: unknown): v is BuiltInDeck {
  return typeof v === 'string' && (DECK_IDS as string[]).includes(v);
}

export function isMyDeck(v: unknown): v is MyDeck {
  return typeof v === 'string' && v.startsWith('my-');
}

/** The level to study a book at: the user's own books have no levels, all their words are 'core'. */
export function levelFor(deck: DeckId, level: Level): Level {
  return isMyDeck(deck) ? 'core' : level;
}

/** What a level holds, for 설정: three of its words, after the score or grade if the book has one. */
export function levelAbout(id: BuiltInDeck, level: Level): string {
  const { title, words } = deckById(id).levels.find((x) => x.level === level)!;
  // "기본은 알아요" only makes sense as an answer in the first setup.
  return PLAIN_TITLES.includes(title) ? words : `${title} · ${words}`;
}
