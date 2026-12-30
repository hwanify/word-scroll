import { describe, expect, it } from 'vitest';

import { choiceMeaning, hideAnswer, splitNote } from '../meaning';
import { WORDS } from '../words';

describe('splitNote', () => {
  it('takes a long explanation or an English note off the end', () => {
    expect(splitNote('허슬 문화(쉬지 않고 일하는 걸 미덕으로 여기는 분위기)')).toEqual({ text: '허슬 문화', note: '쉬지 않고 일하는 걸 미덕으로 여기는 분위기' });
    expect(splitNote('상관없이 (regardless of)')).toEqual({ text: '상관없이', note: 'regardless of' });
  });

  it('keeps short additions and notes in front', () => {
    for (const m of ['통근(길)', '염소 (화학 원소)', '(오래 겪는) 고통, 고난', '만(灣)', '습관']) expect(splitNote(m)).toEqual({ text: m });
  });
});

describe('hideAnswer', () => {
  it('drops what says the English word', () => {
    const cases: [string, string, string][] = [
      ['regardless', '상관없이 (regardless of)', '상관없이'],
      ['vouch', '(vouch for) 보증하다', '보증하다'],
      ['spite', '~에도 불구하고 (in spite of); 악의', '~에도 불구하고; 악의'],
      ['user experience', '사용자 경험(UX)', '사용자 경험'],
      ['SIM card', '유심(SIM) 카드', '유심 카드'],
      ['DNA', 'DNA, 유전자 물질', '유전자 물질'],
      ['plan B', '차선책, 플랜 B', '차선책'],
      ['chill pill', '(속어) 진정 (take a chill pill: 진정해)', '(속어) 진정'],
    ];
    for (const [word, meaning, out] of cases) expect(hideAnswer({ word, meaning })).toBe(out);
  });

  it('leaves the rest alone', () => {
    const cases: [string, string][] = [
      ['QR code', 'QR 코드'],
      ['medium', '(크기) 중간 치수의, M 사이즈의'],
      ['helpdesk', '(IT) 지원 창구'],
      ['deepfake', '딥페이크 (AI로 조작한 영상)'],
      ['habit', '습관'],
    ];
    for (const [word, meaning] of cases) expect(hideAnswer({ word, meaning })).toBe(meaning);
  });

  it('never leaves a word without a meaning', () => {
    for (const w of WORDS) {
      expect(hideAnswer(w).trim(), w.id).not.toBe('');
      expect(choiceMeaning(w).trim(), w.id).not.toBe('');
      expect(choiceMeaning(w), w.id).not.toMatch(/^[,;)]|[,;(]$/);
    }
  });
});
