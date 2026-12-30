import type { Level } from './words';

/** Word books. 'toeic' is the original list (src/data/words.json); the rest live in src/data/decks/. */
export type DeckId = 'toeic' | 'suneung' | 'travel' | 'business' | 'daily';

export interface LevelOption {
  level: Level;
  /** An answer to the level question of the first setup. */
  title: string;
  note: string;
}

export interface Deck {
  id: DeckId;
  name: string;
  /** One line under the name: what kind of words. */
  desc: string;
  /** Onboarding question for the starting level, and its three answers. */
  levelQuestion: string;
  levels: [LevelOption, LevelOption, LevelOption];
}

const PLAIN_LEVELS: Deck['levels'] = [
  { level: 'basic', title: '처음 시작해요', note: '쉬운 단어부터' },
  { level: 'core', title: '기본은 알아요', note: '자주 쓰는 단어 위주로' },
  { level: 'advanced', title: '자신 있어요', note: '어려운 단어까지' },
];

export const DECKS: Deck[] = [
  {
    id: 'toeic',
    name: '토익',
    desc: '회사·업무에 자주 나오는 단어',
    levelQuestion: '목표 점수가\n몇 점인가요?',
    levels: [
      { level: 'basic', title: '600점대', note: '기초부터 차근차근' },
      { level: 'core', title: '700~800점대', note: '자주 나오는 단어 위주로' },
      { level: 'advanced', title: '850점 이상', note: '고득점 어휘까지' },
    ],
  },
  {
    id: 'suneung',
    name: '수능',
    desc: '수능·내신 지문에 자주 나오는 어휘',
    levelQuestion: '지금 영어 등급이\n어느 정도예요?',
    levels: [
      { level: 'basic', title: '3등급 이하', note: '필수 기본 어휘부터' },
      { level: 'core', title: '2등급', note: '지문에 자주 나오는 어휘' },
      { level: 'advanced', title: '1등급', note: '고난도 어휘까지' },
    ],
  },
  { id: 'travel', name: '여행 영어', desc: '공항·호텔·식당에서 바로 쓰는 말', levelQuestion: '영어로 여행하는 게\n어느 정도 편해요?', levels: PLAIN_LEVELS },
  { id: 'business', name: '비즈니스', desc: '이메일·회의·보고에 쓰는 말', levelQuestion: '영어로 일하는 게\n어느 정도 편해요?', levels: PLAIN_LEVELS },
  { id: 'daily', name: '일상 회화', desc: '친구와 일상 대화에 자주 쓰는 말', levelQuestion: '영어 대화가\n어느 정도 편해요?', levels: PLAIN_LEVELS },
];

export const DECK_IDS = DECKS.map((d) => d.id);

export function deckById(id: DeckId): Deck {
  return DECKS.find((d) => d.id === id) ?? DECKS[0];
}

export function isDeckId(v: unknown): v is DeckId {
  return typeof v === 'string' && (DECK_IDS as string[]).includes(v);
}

/** What a level holds, for 설정: with the score or grade if the book has one. */
export function levelAbout(id: DeckId, level: Level): string {
  const { levels } = deckById(id);
  const o = levels.find((x) => x.level === level)!;
  // "기본은 알아요" only makes sense as an answer in the first setup.
  return levels === PLAIN_LEVELS ? o.note : `${o.title} · ${o.note}`;
}
