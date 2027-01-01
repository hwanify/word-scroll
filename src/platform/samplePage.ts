import type { Page } from '@/core/pageWords';

/**
 * A page for the web build, which has no camera and no text reader: what a phone would read
 * from a printed word list. The last two are there to show a doubtful word and a missing meaning.
 */
const ROWS: [string, string][] = [
  ['abandon', '버리다, 포기하다'],
  ['ability', '능력'],
  ['absorb', '흡수하다'],
  ['accurate', '정확한'],
  ['achieve', '이루다, 성취하다'],
  ['adapt', '적응하다'],
  ['admire', '존경하다, 감탄하다'],
  ['affect', '영향을 미치다'],
  ['ancient', '고대의, 아주 오래된'],
  ['approach', '다가가다; 접근법'],
  ['look forward to', '~을 고대하다'],
  ['artificial', '인공의'],
  ['atmosphere', '대기, 분위기'],
  ['attitude', '태도'],
  ['avoid', '피하다'],
  ['aware', '알고 있는'],
  ['behavior', '행동'],
  ['benefit', '이익, 혜택'],
  ['breathe', '숨 쉬다'],
  ['capable', '~할 수 있는'],
  ['cereful', '조심하는'],
  ['zeitgeist', ''],
];

export function samplePages(): Page[] {
  const h = 0.018;
  const line = (text: string, x: number, y: number, c = 1) => {
    let at = x;
    const words = text.split(' ').map((t) => {
      const w = t.length * 0.012;
      const word = { t, x: at, y, w, h };
      at += w + 0.008;
      return word;
    });
    return { text, x, y, w: at - x, h, c, words };
  };
  const lines = [line('Day 12', 0.1, 0.05)];
  ROWS.forEach(([word, meaning], i) => {
    const y = 0.1 + i * 0.038;
    lines.push(line(`${i + 1} ${word}`, 0.1, y));
    if (meaning) lines.push(line(meaning, 0.5, y));
  });
  return [{ width: 1200, height: 1700, lines, odd: ['cereful'] }];
}
