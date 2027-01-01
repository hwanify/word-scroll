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
    ['full-time', '전임의'],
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
    expect(of('career')).toEqual({ word: 'career', meaning: '경력, 직업', unsure: true });
    expect(of('probation')?.meaning.replace(/\s/g, '')).toBe('수습기간');
  });

  it('fills a meaning the reader missed from the books, to be looked at', () => {
    expect(of('recommendation')).toMatchObject({ unsure: true });
    expect(of('recommendation')?.meaning).not.toBe('');
  });

  it('asks for a look where the meaning is likely misread', () => {
    // No telling what these were: better a mark than a wrong word learnt.
    for (const word of ['hire', 'interview', 'qualification', 'recruit']) expect(of(word), word).toMatchObject({ unsure: true });
    // What was read well carries no mark.
    for (const word of ['apply', 'applicant', 'manage', 'contract', 'employment', 'promote', 'salary']) expect(of(word)?.unsure, word).toBeUndefined();
  });

  it('finds 31 of the 32 words: the 30 that were read and one by its meaning', () => {
    expect(got.words).toHaveLength(31);
  });
});
