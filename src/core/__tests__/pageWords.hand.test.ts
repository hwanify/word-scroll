import { describe, expect, it } from 'vitest';

import { LEXICON } from '../myBooks';
import { readPages, type Page, type PageLine } from '../pageWords';

/**
 * A notebook page written by hand, as the reader took it on a phone: words in pieces,
 * capitals that are not there, the part of speech from the margin, Korean letters
 * misread, two words not read at all.
 */
const ROWS: [mark: string, word: string, meaning: string][] = [
  ['v', 'apply', '지원하다, 적용하다'],
  ['n', 'applicant', '지원자'],
  ['n', 'Position', '직책, 자리'],
  ['n', 'resume', '이력서'],
  ['', 'hv interview', '인성, 연청한다'],
  ['v', 'hire', '과하다'],
  ['n', 'training', '교육, 한련'],
  ['n', 'experience', '가험'],
  ['n', 'qualification)', '자격, 자격 6건'],
  ['', 'requirement', '요구사항'],
  ['', 'responsible', '책임이 있는'],
  ['', 'manage', '관리하다'],
  ['', 'colleague', '동료'],
  ['', 'em Ploy ment', '고당'],
  ['', 'full- time', '전임의'],
  ['', 'part- time', '시간제의'],
  ['', 'contract', '계약'],
  ['', 'Pro mote', '승진시키다, 홍보하다'],
  ['', 'Salary', '급여'],
  ['', 'wage', '임금'],
  ['', '', '경력, 직업'],
  ['', 'interviewee', '민천대상자'],
  ['', 'interviewer', '연정관'],
  ['', 'Probation', '수습기간'],
  ['', '', '공석'],
  ['', 're commendation', ''],
  ['', 'reatit', '채용하다, 신입1원'],
  ['', 'Perfor mance', '성과 공연'],
  ['', 'efficient', '효율적인'],
  ['', 'de par', '부서'],
  ['', 'appreciate', '고마워하다'],
  ['', 'amount', '양, 액수'],
];

function line(text: string, x: number, y: number, c: number): PageLine {
  const h = 0.014;
  const wide = (t: string) => [...t].reduce((n, ch) => n + (/[가-힣]/.test(ch) ? 0.022 : 0.012), 0);
  let at = x;
  const words = text.split(' ').map((t) => {
    const w = { t, x: at, w: wide(t), y, h };
    at += wide(t) + 0.006;
    return w;
  });
  return { text, x, y, w: at - x, h, c, words };
}

function notebook(): Page {
  const lines: PageLine[] = [line('토익 Day 1', 0.3, 0.05, 0.5)];
  ROWS.forEach(([mark, word, meaning], i) => {
    const y = 0.1 + i * 0.027;
    if (mark && word) lines.push(line(mark, 0.12, y, 0.5));
    // The words wander a little, and the meanings are centred on their band.
    if (word) lines.push(line(word, 0.2 + (i % 3) * 0.008, y, 1));
    if (meaning) lines.push(line(meaning, 0.55 - meaning.length * 0.008, y - 0.003, 0.5));
  });
  return { width: 923, height: 2000, lines, odd: ['hv', 'ploy', 'ment', 'perfor', 'mance', 'reatit', 'commendation'] };
}

describe('a notebook page written by hand', () => {
  const got = readPages([notebook()], LEXICON);
  const of = (word: string) => got.words.find((w) => w.word === word);

  it('takes the name of the page', () => {
    expect(got.title).toBe('Day 1');
  });

  it('leaves the margin letters out', () => {
    expect(got.words.some((w) => /^[nv]$/.test(w.word) || /^[nv] /.test(w.word))).toBe(false);
    expect(of('interview')).toBeDefined();
    expect(of('hv interview')).toBeUndefined();
  });

  it.each([
    ['employment', '고용'],
    ['promote', '승진시키다, 홍보하다'],
    ['performance', '성과, 공연'],
    ['part-time', '시간제의'],
  ])('puts %s together again', (word, meaning) => {
    expect(of(word)?.meaning).toBe(meaning);
  });

  it.each(['position', 'salary', 'probation'])('writes %s small, as the page does', (word) => {
    expect(of(word)).toBeDefined();
  });

  it.each([
    ['experience', '경험'],
    ['training', '교육, 훈련'],
    ['interviewer', '면접관'],
  ])('reads the meaning of %s as the books spell it', (word, meaning) => {
    expect(of(word)?.meaning).toBe(meaning);
  });

  it('finds a word by its meaning when its letters are too far gone', () => {
    expect(of('department')?.meaning).toBe('부서');
    expect(of('recruit')).toBeDefined();
    expect(of('reatit')).toBeUndefined();
  });

  it('keeps a word that is one: resume is not made into another spelling', () => {
    expect(of('resume')?.meaning).toBe('이력서');
  });

  it('drops a stroke read as a bracket', () => {
    expect(of('qualification')).toBeDefined();
  });

  it('does not give the meaning of a word it missed to the word above', () => {
    expect(of('wage')?.meaning).toBe('임금');
    // Two senses that one word alone has: no doubt which.
    expect(of('career')).toEqual({ word: 'career', meaning: '경력, 직업' });
    expect(of('probation')?.meaning.replace(/\s/g, '')).toBe('수습기간');
  });

  it('fills a meaning the reader missed from the books: theirs is right for the word', () => {
    expect(of('recommendation')).toEqual({ word: 'recommendation', meaning: '추천, 권고' });
    // Every sense misread: the books' meaning, and nothing to look at.
    expect(of('interview')).toEqual({ word: 'interview', meaning: '면접' });
  });

  it('takes a sense with a digit in it from what another book says the word means', () => {
    expect(of('qualification')).toEqual({ word: 'qualification', meaning: '자격, 자격 요건' });
  });

  it('shows the meaning of the books where the page says what no book knows, on a page read this badly', () => {
    // "과하다" was "고용하다". What the page seemed to say stays a tap away.
    expect(of('hire')).toEqual({ word: 'hire', meaning: '고용하다', unsure: true, alt: '과하다' });
    // The same where the page was right: the books' wording, and the page's to go back to.
    expect(of('full-time')).toMatchObject({ unsure: true, alt: '전임의' });
  });

  it('guesses a letter read as a digit, and a stem read wrong, to be looked at', () => {
    expect(of('recruit')).toMatchObject({ unsure: true });
    expect(of('recruit')?.meaning).toMatch(/^채용하다, 신입[가-힣]원$/);
    // "interview" is "면접": "민천대상자" starts with it.
    expect(of('interviewee')).toEqual({ word: 'interviewee', meaning: '면접대상자', unsure: true });
  });

  it('marks nothing that was read well, or set right from the books', () => {
    for (const word of ['apply', 'applicant', 'manage', 'contract', 'employment', 'promote', 'salary', 'experience', 'career']) expect(of(word)?.unsure, word).toBeUndefined();
    expect(got.words.filter((w) => w.unsure).map((w) => w.word)).toEqual(['hire', 'full-time', 'interviewee', '', 'recruit']);
  });

  it('finds 31 of the 32 words, and leaves a row for the one it missed', () => {
    expect(got.words.filter((w) => w.word)).toHaveLength(31);
    // "공석" is "vacancy", "opening", "job opening": no telling which was on the page.
    expect(got.words.filter((w) => !w.word)).toEqual([{ word: '', meaning: '공석', unsure: true }]);
  });
});

/** A page of ordinary rows with some rows of a hurried hand among them. */
function among(rows: [word: string, meaning: string][]): ReturnType<typeof readPages>['words'] {
  const plain: [string, string][] = [
    ['apply', '지원하다, 적용하다'],
    ['applicant', '지원자'],
    ['position', '직책, 자리'],
    ['training', '교육, 훈련'],
    ['colleague', '동료'],
    ['efficient', '효율적인'],
    ['amount', '양, 액수'],
  ];
  const all = [...plain.slice(0, 4), ...rows, ...plain.slice(4)];
  const lines: PageLine[] = [];
  all.forEach(([word, meaning], i) => {
    const y = 0.1 + i * 0.027;
    if (word) lines.push(line(word, 0.2, y, 1));
    if (meaning) lines.push(line(meaning, 0.55 - meaning.length * 0.008, y - 0.003, 0.5));
  });
  const known = new Set(plain.map(([w]) => w));
  return readPages([{ width: 923, height: 2000, lines }], LEXICON).words.filter((w) => !known.has(w.word));
}

describe('a word read in part, or as another word', () => {
  it.each([
    // A part of the word: its start, its end, letters of it.
    ['rep', '책임이 있는', 'responsible'],
    ['flex', '유연한', 'flexible'],
    ['dept', '부서', 'department'],
    ['mote', '홍보하다', 'promote'],
    ['cruit', '채용하다', 'recruit'],
    // Another word that looks like it.
    ['wire', '고용하다', 'hire'],
    ['salad', '급여', 'salary'],
  ])('%s %s is %s', (word, meaning, want) => {
    expect(among([[word, meaning]])).toEqual([{ word: want, meaning }]);
  });

  it('finds the word with its meaning a stroke off as well', () => {
    expect(among([['rep', '책임이 었는']])).toEqual([{ word: 'responsible', meaning: '책임이 있는' }]);
    expect(among([['sala', '금여']])).toEqual([{ word: 'salary', meaning: '급여' }]);
  });

  it('leaves a word whose meaning is its own', () => {
    expect(among([['wage', '임금']])).toEqual([{ word: 'wage', meaning: '임금' }]);
    expect(among([['resume', '이력서']])).toEqual([{ word: 'resume', meaning: '이력서' }]);
  });

  it('leaves a short word with a meaning of its own, marked for a look', () => {
    expect(among([['rep', '담당자']])).toEqual([{ word: 'rep', meaning: '담당자', unsure: true }]);
  });

  it('does not guess between two words that fit as well', () => {
    // "experience 경험" and "expedition 탐험" are both two strokes away.
    expect(among([['exp', '가험']])).toEqual([{ word: 'exp', meaning: '가험', unsure: true }]);
  });
});

describe('a meaning that does not read like Korean', () => {
  it('gives way to the meaning of the books when the word is in one', () => {
    // Theirs is a meaning of the word for certain: nothing to look at.
    expect(among([['interview', '인성, 연청한다']])).toEqual([{ word: 'interview', meaning: '면접' }]);
  });

  it('is marked when no book has the word', () => {
    expect(among([['zorp', '민천대상자']])).toEqual([{ word: 'zorp', meaning: '민천대상자', unsure: true }]);
  });

  it('starts with what a word of the same stem means, where that is near: a guess to look at', () => {
    expect(among([['interviewee', '민천대상자']])).toEqual([{ word: 'interviewee', meaning: '면접대상자', unsure: true }]);
  });

  it('is set right when one sense of the books is a stroke away', () => {
    // No sense of "qualification" in the books, but one of other words.
    expect(among([['qualification', '자격, 자격요전']])).toEqual([{ word: 'qualification', meaning: '자격, 자격 요건' }]);
    // A sense the books do not have, and nothing odd about it: left alone.
    expect(among([['full-time', '전임의']])[0].meaning).toBe('전임의');
  });

  it('is not said of ordinary meanings', () => {
    expect(among([['interviewee', '면접 대상자']])).toEqual([{ word: 'interviewee', meaning: '면접 대상자' }]);
  });
});

describe('what else is marked for a look', () => {
  it('a word that is none', () => {
    expect(among([['zorp', '이상한']])).toEqual([{ word: 'zorp', meaning: '이상한', unsure: true }]);
  });

  it('a meaning that belongs to another word of the page', () => {
    expect(among([['manage', '효율적인']])).toEqual([{ word: 'manage', meaning: '효율적인', unsure: true }]);
  });
});

describe('a meaning whose word the reader missed', () => {
  it('names its word, to be looked at', () => {
    expect(among([['robust', '튼튼한, 강건한'], ['', '잠수함']])).toEqual([
      { word: 'robust', meaning: '튼튼한, 강건한' },
      { word: 'submarine', meaning: '잠수함', unsure: true },
    ]);
  });

  it('goes to its word where the rows slid, and the other meaning to the word it names', () => {
    expect(among([['submarine', '(출입을) 막다, 봉쇄하다'], ['', '잠수함']])).toEqual([
      { word: 'submarine', meaning: '잠수함' },
      { word: 'close off', meaning: '(출입을) 막다, 봉쇄하다' },
    ]);
  });

  it('is marked where it stands by a word that means nothing of it', () => {
    expect(among([['initially', '바삭바삭한']])).toEqual([{ word: 'initially', meaning: '바삭바삭한', unsure: true }]);
  });
});

describe('a word in two pieces, or written another way', () => {
  it('joins two words alone on their line that make one as common', () => {
    expect(among([['man age', '관리하다']])).toEqual([{ word: 'manage', meaning: '관리하다' }]);
    expect(among([['re unite', '재회시키다, 재결합하다']])).toEqual([{ word: 'reunite', meaning: '재회시키다, 재결합하다' }]);
  });

  it('leaves a phrase of the books', () => {
    expect(among([['hold up', '지연시키다']])[0].word).toBe('hold up');
  });

  it('writes a hyphen where the books do', () => {
    expect(among([['full time', '전임의']])[0].word).toBe('full-time');
  });

  it('marks capitals inside a word no book has', () => {
    expect(among([['cONes', '계약']])[0]).toMatchObject({ word: 'cONes', unsure: true });
  });
});

describe('a meaning with a number or a mark read into it', () => {
  it('is the meaning of the books where that is all of the rest', () => {
    expect(among([['museum', '1, 박물관, 미술관']])).toEqual([{ word: 'museum', meaning: '박물관, 미술관' }]);
  });

  it('gets the letter back where a digit stands for it', () => {
    expect(among([['temperature', '2도, 체온']])).toEqual([{ word: 'temperature', meaning: '온도, 체온' }]);
  });

  it('takes a note in brackets a stroke off from the books', () => {
    expect(among([['map out', '(세일하게) 계획을 짜다']])).toEqual([{ word: 'map out', meaning: '(세밀하게) 계획을 짜다' }]);
  });

  it('is marked where the books do not have the word', () => {
    expect(among([['zorp', '13이상한']])[0]).toMatchObject({ unsure: true });
  });
});

describe('a meaning with the next on its line', () => {
  it('parts them where one is the word\u2019s and the other another word\u2019s', () => {
    // "공석" is the meaning of a word the reader missed: a row to be given its word.
    expect(among([['probation', '수습기간 공석']])).toEqual([
      { word: 'probation', meaning: '수습 기간' },
      { word: '', meaning: '공석', unsure: true },
    ]);
    expect(among([['robust', '튼튼한, 강건한 잠수함']])).toEqual([
      { word: 'robust', meaning: '튼튼한, 강건한' },
      { word: 'submarine', meaning: '잠수함', unsure: true },
    ]);
  });

  it('leaves a sense of several words whole', () => {
    expect(among([['arms control', '군비 통제']])).toEqual([{ word: 'arms control', meaning: '군비 통제' }]);
  });
});

describe('a meaning the books confirm', () => {
  it('carries no mark, however unsure the reader was', () => {
    const lines: PageLine[] = [];
    [
      ['apply', '지원하다, 적용하다'],
      ['applicant', '지원자'],
      ['hire', '고용하다'],
      ['colleague', '동료'],
      ['amount', '양, 액수'],
    ].forEach(([word, meaning], i) => {
      lines.push(line(word, 0.2, 0.1 + i * 0.027, 0.3));
      lines.push(line(meaning, 0.5, 0.1 + i * 0.027, 0.3));
    });
    expect(readPages([{ width: 923, height: 2000, lines }], LEXICON).words.filter((w) => w.unsure)).toEqual([]);
  });

  it('takes the meaning nearest to what was read where the books give the word two', () => {
    // "resume" is "재개하다" in one book and "이력서" (résumé) in another.
    expect(among([['resume', '어려서']])).toEqual([{ word: 'resume', meaning: '이력서' }]);
  });
});
