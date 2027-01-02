import { afterEach, describe, expect, it } from 'vitest';

import { knownElsewhere } from '../known';
import {
  addDraft,
  BOOK_NAME,
  BOOK_WORDS_MAX,
  bookName,
  builtInMeaning,
  builtInNear,
  cleanBooks,
  dropRecords,
  lettersApart,
  makeBook,
  type MyBook,
  myBookName,
  nextBookId,
  offersFor,
  registerBooks,
  savable,
  wordsOfBook,
} from '../myBooks';
import { packPages, unpackPages } from '../pagePack';
import type { Page } from '../pageWords';
import { buildSession } from '../quiz';
import { seeded } from '../random';
import { emptyStudy, pickSession } from '../review';
import { allWords, spelled, wordById, wordsOf, WORDS } from '../words';

afterEach(() => registerBooks([]));

const pairs = (n: number) => Array.from({ length: n }, (_, i) => ({ word: `word${i}`, meaning: `뜻${i}` }));

describe('a book of the user', () => {
  it('gives every word an id that says its book, in the order of the page', () => {
    const book = makeBook('my-1', 'Day 12', pairs(3));
    expect(book).toEqual({
      id: 'my-1',
      name: 'Day 12',
      words: [
        { id: 'my-1-1', word: 'word0', meaning: '뜻0' },
        { id: 'my-1-2', word: 'word1', meaning: '뜻1' },
        { id: 'my-1-3', word: 'word2', meaning: '뜻2' },
      ],
      next: 4,
    });
  });

  it('keeps the id of a corrected word and never gives the id of a removed word to another', () => {
    const old = makeBook('my-1', 'Day 12', pairs(3));
    const changed = makeBook(
      'my-1',
      'Day 12',
      [
        { id: 'my-1-1', word: 'word0', meaning: '고친 뜻' },
        { id: 'my-1-3', word: 'word2', meaning: '뜻2' },
        { word: 'fresh', meaning: '새로운' },
      ],
      old,
    );
    expect(changed.words.map((w) => w.id)).toEqual(['my-1-1', 'my-1-3', 'my-1-4']);
    expect(changed.words[0].meaning).toBe('고친 뜻');
    expect(changed.next).toBe(5);
  });

  it('does not trust an id that is not one of the book', () => {
    const book = makeBook('my-2', '', [{ id: 'my-1-1', word: 'a b', meaning: '뜻' }]);
    expect(book.words[0].id).toBe('my-2-1');
    expect(book.name).toBe(BOOK_NAME);
  });

  it('saves only whole words, each spelling once', () => {
    expect(
      savable([
        { word: ' Abandon ', meaning: ' 버리다 ' },
        { word: 'abandon', meaning: '포기하다' },
        { word: 'ability', meaning: '  ' },
        { word: '', meaning: '뜻' },
        { word: 'take   off', meaning: '이륙하다' },
      ]),
    ).toEqual([
      { word: 'Abandon', meaning: '버리다' },
      { word: 'take off', meaning: '이륙하다' },
    ]);
    expect(savable(pairs(BOOK_WORDS_MAX + 20)).length).toBe(BOOK_WORDS_MAX);
  });

  it('adds the words of more pages, but not a word it has', () => {
    const more = addDraft(pairs(2), [
      { word: 'WORD1', meaning: '다른 뜻' },
      { word: 'fresh', meaning: '새로운' },
      { word: ' ', meaning: '뜻' },
    ]);
    expect(more.map((w) => w.word)).toEqual(['word0', 'word1', 'fresh']);
  });

  it('numbers a new book above every book there is', () => {
    expect(nextBookId([])).toBe('my-1');
    expect(nextBookId([makeBook('my-1', '', pairs(1)), makeBook('my-7', '', pairs(1))])).toBe('my-8');
  });

  it('keeps a name short and never empty', () => {
    expect(bookName('  Day   12 ')).toBe('Day 12');
    expect(bookName('   ')).toBe(BOOK_NAME);
    expect(bookName('가'.repeat(40)).length).toBe(20);
  });

  it('drops the records of removed words only', () => {
    const study = { review: { 'my-1-1': { step: 0 as const, due: 0, misses: 1 }, w0001: { step: 1 as const, due: 5, misses: 1 } }, check: { 'my-1-2': 3, 'my-2-1': 4 }, learned: { 'my-1-3': 9, s0001: 9 } };
    expect(dropRecords(study, (id) => id.startsWith('my-1-'))).toEqual({
      review: { w0001: { step: 1, due: 5, misses: 1 } },
      check: { 'my-2-1': 4 },
      learned: { s0001: 9 },
    });
  });

  it('repairs what comes out of storage instead of crashing', () => {
    expect(cleanBooks(undefined)).toEqual([]);
    expect(cleanBooks('x')).toEqual([]);
    const good = makeBook('my-1', 'Day 12', pairs(2));
    expect(cleanBooks([good, null, { id: 'toeic', words: [] }, { id: 'my-2' }, { ...good }])).toEqual([good]);
    // A number for the next word that would repeat an id is put right.
    expect(cleanBooks([{ ...good, next: 1 }])[0].next).toBe(3);
    expect(cleanBooks([{ id: 'my-3', words: [{ id: 'my-3-1', word: 'a', meaning: 'b' }, { id: 'my-3-1', word: 'c', meaning: 'd' }, { word: 'e' }] }])).toEqual([
      { id: 'my-3', name: BOOK_NAME, words: [{ id: 'my-3-1', word: 'a', meaning: 'b' }], next: 2 },
    ]);
  });
});

describe('the words of a book of the user in the quiz', () => {
  // A word only one built-in book has: no doubt about which example is borrowed.
  const twin = WORDS.find((w) => w.deck === 'suneung' && !w.word.includes(' ') && spelled(w.word).length === 1)!;
  const book: MyBook = makeBook('my-1', 'Day 12', [
    { word: twin.word, meaning: twin.meaning },
    { word: twin.word.toUpperCase() + 'x', meaning: twin.meaning },
    { word: 'zyxwv', meaning: '아무 뜻' },
  ]);

  it('borrow the example of a built-in book only for the same word in the same sense', () => {
    const [same, other, unknown] = wordsOfBook(book);
    expect(same).toMatchObject({ id: 'my-1-1', deck: 'my-1', level: 'core', pos: twin.pos, example: twin.example });
    expect([other.example, other.pos]).toEqual(['', undefined]);
    expect(unknown).toEqual({ id: 'my-1-3', word: 'zyxwv', meaning: '아무 뜻', example: '', level: 'core', tags: [], deck: 'my-1' });
    const differs = wordsOfBook(makeBook('my-2', '', [{ word: twin.word, meaning: '전혀 다른 뜻' }]))[0];
    expect(differs.example).toBe('');
  });

  it('are found by book and by id once the books are registered, and gone when the book is', () => {
    expect(wordsOf('my-1')).toEqual([]);
    registerBooks([book]);
    expect(wordsOf('my-1').map((w) => w.word)).toEqual(book.words.map((w) => w.word));
    expect(wordById('my-1-3')?.word).toBe('zyxwv');
    expect(myBookName('my-1')).toBe('Day 12');
    expect(allWords().length).toBe(WORDS.length + 3);
    expect(wordById(WORDS[0].id)).toBe(WORDS[0]);
    registerBooks([]);
    expect(wordById('my-1-3')).toBeUndefined();
    expect(myBookName('my-1')).toBe('');
    expect(allWords()).toBe(WORDS);
  });

  it('are all asked, whatever the level: a book of three words gives three questions', () => {
    registerBooks([book]);
    const picks = pickSession(emptyStudy(), wordsOf('my-1'), 'core', 5, 0, seeded(1));
    expect(picks.map((p) => p.wordId)).toEqual(['my-1-1', 'my-1-2', 'my-1-3']);
  });

  it('get four choices even in a book of one word: school words fill in', () => {
    const one = makeBook('my-3', '', [{ word: 'zyxwv', meaning: '아무 뜻' }]);
    registerBooks([one]);
    for (let seed = 1; seed <= 20; seed++) {
      const [q] = buildSession([{ wordId: 'my-3-1', review: false }], wordsOf('my-3'), seeded(seed));
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices[q.answerIndex]).toBe(q.direction === 'en-ko' ? '아무 뜻' : 'zyxwv');
    }
  });

  it('get their wrong choices from the book itself when it has enough', () => {
    const big = makeBook('my-4', '', pairs(12));
    registerBooks([big]);
    const own = new Set(big.words.flatMap((w) => [w.word, w.meaning]));
    const qs = buildSession(
      big.words.map((w) => ({ wordId: w.id, review: false })),
      wordsOf('my-4'),
      seeded(7),
    );
    expect(qs.length).toBe(12);
    for (const q of qs) for (const c of q.choices) expect(own.has(c), c).toBe(true);
  });

  it('a word learned in the user book is not new in a built-in book, and not the other way round', () => {
    registerBooks([book]);
    const learnedMine = { ...emptyStudy(), learned: { 'my-1-1': 1 } };
    expect(knownElsewhere(learnedMine, 'suneung').has(twin.id)).toBe(true);
    const learnedBuiltIn = { ...emptyStudy(), learned: { [twin.id]: 1 } };
    expect(knownElsewhere(learnedBuiltIn, 'my-1').size).toBe(0);
  });

  it('finds a meaning in the built-in books for a page that prints none', () => {
    expect(builtInMeaning(twin.word.toUpperCase())).toBe(twin.meaning.replaceAll('\u00A0', ' '));
    expect(builtInMeaning('zyxwv')).toBeUndefined();
  });
});

describe('a packed reading', () => {
  const pages: Page[] = [
    {
      width: 1000.4,
      height: 1400,
      odd: ['abaendan'],
      lines: [
        { text: 'abandon 버리다', x: 0.1, y: 0.123456, w: 0.5, h: 0.02, c: 0.987654, words: [{ t: 'abandon', x: 0.1, y: 0.123456, w: 0.2, h: 0.02 }, { t: '버리다', x: 0.4, w: 0.2 }] },
        { text: 'no boxes here', x: 0.1, y: 0.2, w: 0.5, h: 0.02 },
      ],
    },
  ];

  it('unpacks to the same pages, to four decimals', () => {
    expect(unpackPages(packPages(pages))).toEqual([
      {
        width: 1000,
        height: 1400,
        odd: ['abaendan'],
        lines: [
          { text: 'abandon 버리다', x: 0.1, y: 0.1235, w: 0.5, h: 0.02, c: 0.9877, words: [{ t: 'abandon', x: 0.1, y: 0.1235, w: 0.2, h: 0.02 }, { t: '버리다', x: 0.4, y: 0.1235, w: 0.2, h: 0.02 }] },
          { text: 'no boxes here', x: 0.1, y: 0.2, w: 0.5, h: 0.02, c: 1 },
        ],
      },
    ]);
  });

  it('keeps the second reading of a page', () => {
    const line = { text: 'flask', x: 0.1, y: 0.1, w: 0.2, h: 0.02, c: 1, words: [{ t: 'flask', x: 0.1, y: 0.1, w: 0.2, h: 0.02 }] };
    const page: Page = { width: 1000, height: 1400, odd: ['fask'], lines: [{ ...line, text: 'fask', words: [{ ...line.words[0], t: 'fask' }] }], english: { lines: [line], odd: ['zz'] } };
    expect(unpackPages(packPages([page]))).toEqual([page]);
  });

  it('refuses text that is not a reading', () => {
    expect(() => unpackPages('{"pages":[]}')).toThrow();
    expect(() => unpackPages('hello')).toThrow();
  });
});

describe('words spelled almost alike', () => {
  it('counts the letters to change, up to a limit', () => {
    expect(lettersApart('flask', 'fask', 2)).toBe(1);
    expect(lettersApart('difficulty', 'dittficulty', 2)).toBe(2);
    expect(lettersApart('ship', 'slip', 2)).toBe(1);
    expect(lettersApart('abandon', 'ability', 2)).toBe(3);
    expect(lettersApart('a', 'abandon', 2)).toBe(3);
  });

  it('finds the built-in words a misread word may have been, nearest first', () => {
    expect(builtInNear('fask')).toContain('flask');
    expect(builtInNear('mminimalism')[0]).toBe('minimalism');
    expect(builtInNear('stubborn y')).toContain('stubbornly');
    expect(builtInNear('sensa tion')).toContain('sensation');
    // Not the word itself.
    expect(builtInNear('flask')).not.toContain('flask');
    expect(builtInNear('zzzzzzzzzz')).toEqual([]);
  });

  it('is quick enough to ask for every word of a page', () => {
    const start = Date.now();
    for (const w of ['fask', 'mminimalism', 'dittficulty', 'seriousily', 'urgenty', 'muclear', 'personallity', 'iinconvenience', 'heartess', 'occurtence']) builtInNear(w);
    expect(Date.now() - start).toBeLessThan(2000);
  });
});

describe('what is offered while a word is corrected', () => {
  it('offers the built-in words that mean it, for a meaning without a word', () => {
    expect(offersFor({ word: '', meaning: '공석' }).map((o) => o.word)).toContain('vacancy');
    expect(offersFor({ word: '', meaning: '공석' }).length).toBeLessThanOrEqual(4);
  });

  it('offers what the books say a word means, unless that is there', () => {
    expect(offersFor({ word: 'hire', meaning: '과하다' })).toEqual([{ meaning: '고용하다' }]);
    expect(offersFor({ word: 'hire', meaning: '고용하다' })).toEqual([]);
    expect(offersFor({ word: 'resume', meaning: '재개하다, 다시 시작하다' })).toEqual([{ meaning: '이력서' }]);
  });

  it('offers the other reading of the meaning first', () => {
    expect(offersFor({ word: 'hire', meaning: '고용하다', alt: '과하다' })).toEqual([{ meaning: '과하다' }]);
  });

  it('offers nothing for a word no book has', () => {
    expect(offersFor({ word: 'zorp', meaning: '이상한' })).toEqual([]);
  });

  it('keeps a meaning whose word the reader missed when more pages are added', () => {
    const more = addDraft(pairs(1), [
      { word: '', meaning: '공석', unsure: true },
      { word: '', meaning: '뜻' },
    ]);
    expect(more.map((w) => w.meaning)).toEqual([pairs(1)[0].meaning, '공석']);
  });
});
