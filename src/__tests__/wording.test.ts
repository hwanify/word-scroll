import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * House rule: the app talks about time and charging, never about money or trading.
 * No word that suggests money may appear in screens, code or comments, and the app has no
 * ads, in-app purchases, subscriptions or donations.
 *
 * Word data (src/data/words.json, examples-ko.json, english.json, src/data/decks/) is not checked: real exam vocabulary may need such words.
 * This file holds the list itself, so it is skipped too.
 */
const ROOT = join(__dirname, '..', '..');
const SCAN_DIRS = ['src', 'modules', 'scripts', 'plugins'];
const SCAN_FILES = ['app.json', 'app.config.ts', 'brand.json', 'eas.json'];
const SKIP = new Set(['src/__tests__/wording.test.ts', 'src/data/words.json', 'src/data/examples-ko.json', 'src/data/english.json']);
const EXTENSIONS = /\.(ts|tsx|js|json|swift|py|md)$/;

/** Korean words: matched anywhere in the text. */
const KOREAN = [
  '통행료', '잔액', '잔고', '적립', '은행', '코인', '결제', '비용', '지불', '포인트',
  '요금', '가격', '구독', '광고', '후원', '환율', '벌었', '벌어', '벌기', '돈',
];
/** English words: matched as whole words inside identifiers too (camelCase is split). */
const ENGLISH = new Set([
  'toll', 'tolls', 'balance', 'balances', 'bank', 'banks', 'banking', 'coin', 'coins',
  'payment', 'payments', 'pay', 'pays', 'paid', 'cost', 'costs', 'point', 'points',
  'credit', 'credits', 'wallet', 'earn', 'earns', 'earned', 'earning', 'price', 'prices',
  'purchase', 'purchases', 'subscription', 'subscriptions', 'subscribe', 'donate',
  'donation', 'ad', 'ads', 'advert', 'advertisement', 'iap', 'money', 'cash', 'fee', 'fees',
]);

function files(dir: string): string[] {
  let out: string[] = [];
  let names: string[] = [];
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out = out.concat(files(path));
    else if (EXTENSIONS.test(name)) out.push(path);
  }
  return out;
}

function englishWords(text: string): string[] {
  return (text.match(/[A-Za-z]+/g) ?? []).flatMap((w) => w.match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g) ?? []).map((w) => w.toLowerCase());
}

const targets = [...SCAN_DIRS.flatMap((d) => files(join(ROOT, d))), ...SCAN_FILES.map((f) => join(ROOT, f))]
  .map((p) => relative(ROOT, p))
  .filter((p) => !SKIP.has(p) && !p.startsWith('src/data/decks/'));

describe('wording', () => {
  it('finds files to check', () => {
    expect(targets.length).toBeGreaterThan(3);
  });

  it.each(targets)('%s has no money words', (path) => {
    const text = readFileSync(join(ROOT, path), 'utf8');
    const found: string[] = [];
    text.split('\n').forEach((line, i) => {
      for (const k of KOREAN) if (line.includes(k)) found.push(`${i + 1}: ${k}`);
      for (const w of englishWords(line)) if (ENGLISH.has(w)) found.push(`${i + 1}: ${w}`);
    });
    expect(found).toEqual([]);
  });
});
