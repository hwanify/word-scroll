#!/usr/bin/env python3
"""
Word book tools (dev only, not shipped in the app).

  python3 scripts/wordbook.py audit [deck]          numbers and problems per word book
  python3 scripts/wordbook.py add <deck> <draft>    append entries from a draft file
  python3 scripts/wordbook.py remove <deck> <w,...> drop words (their ids are never reused)
  python3 scripts/wordbook.py order                 put every word book in study order

Study order (kept on every save, needs wordfreq): basic, core, advanced; inside each level the
more common words first, phrases spread evenly among single words. Words marked "deep": true
(specialist terms like xylem or load balancer) come last. The app shows new words in this order.

Draft lines: word|pos|level|tag|meaning|example|exampleKo
  pos: n v a adv p c    level: 1 basic, 2 core, 3 advanced    blank lines and # comments are skipped

audit uses word frequency from the `wordfreq` package if installed (pip install wordfreq):
Zipf 7 = "the", 5 = common, 4 = everyday-ish, 3 = rare. It is a hint for levels, not a rule.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'src' / 'data'
RETIRED = Path(__file__).resolve().parent / 'retired-ids.txt'
DECKS = {'toeic': 'w', 'suneung': 's', 'travel': 't', 'business': 'b', 'daily': 'd'}
POS = {'n': 'noun', 'v': 'verb', 'a': 'adjective', 'adv': 'adverb', 'p': 'preposition', 'c': 'conjunction'}
LEVEL = {'1': 'basic', '2': 'core', '3': 'advanced'}
POS_KO = {'noun': '명', 'verb': '동', 'adjective': '형', 'adverb': '부', 'preposition': '전', 'conjunction': '접'}
TOO_EASY = 5.6  # Zipf at or above this: everyone knows it (and, job, today)
# wordfreq can't rate these: phrases, hyphenated words (one-on-one reads as "one"),
# abbreviations (ETA, FYI), and words whose spelling is mostly another word (found = find's past).
FREQ_SKIP = {'found'}


def freq_ok(word):
    return ' ' not in word and '-' not in word and not word.isupper() and word.lower() not in FREQ_SKIP


def path(deck):
    return DATA / 'words.json' if deck == 'toeic' else DATA / 'decks' / f'{deck}.json'


def load(deck):
    words = json.loads(path(deck).read_text(encoding='utf-8'))
    if deck == 'toeic':
        ko = json.loads((DATA / 'examples-ko.json').read_text(encoding='utf-8'))
        for w in words:
            w['exampleKo'] = ko.get(w['id'], '')
    return words


LEVEL_RANK = {'basic': 0, 'core': 1, 'advanced': 2}


def interleave(a, b):
    """Merge two lists keeping each one's order, spread evenly by their sizes."""
    out, i, j = [], 0, 0
    while i < len(a) or j < len(b):
        if j >= len(b) or (i < len(a) and i * len(b) <= j * len(a)):
            out.append(a[i])
            i += 1
        else:
            out.append(b[j])
            j += 1
    return out


def study_order(words):
    z = zipf()
    if not z:
        print('wordfreq가 없어서 단어 순서는 그대로 둬요 (pip install wordfreq)')
        return words
    groups = defaultdict(list)
    for w in words:
        groups[(bool(w.get('deep')), LEVEL_RANK[w['level']])].append(w)
    out = []
    for key in sorted(groups):
        common_first = lambda w: (-z(w['word']), w['id'])
        # wordfreq rates phrases and hyphenated words (half-life) on another scale, so they are
        # ranked among themselves.
        is_phrase = lambda w: ' ' in w['word'] or '-' in w['word']
        single = sorted((w for w in groups[key] if not is_phrase(w)), key=common_first)
        phrase = sorted((w for w in groups[key] if is_phrase(w)), key=common_first)
        out += interleave(single, phrase)
    return out


def save(deck, words):
    words = study_order(words)
    if deck == 'toeic':
        ko = {w['id']: w['exampleKo'] for w in words}
        plain = [{k: v for k, v in w.items() if k != 'exampleKo'} for w in words]
        path(deck).write_text(json.dumps(plain, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        # One entry per line, like the file was first written, so diffs stay small.
        lines = ',\n'.join(f'{json.dumps(k)}:{json.dumps(v, ensure_ascii=False)}' for k, v in ko.items())
        (DATA / 'examples-ko.json').write_text('{' + lines + '}\n', encoding='utf-8')
    else:
        path(deck).write_text(json.dumps(words, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def retired():
    return set(RETIRED.read_text().split()) if RETIRED.exists() else set()


def in_example(word, example):
    """Same rule as the app test: the example must contain the word (a final -e may drop)."""
    stem = word[:-1] if len(word) > 4 and word.endswith('e') else word
    return re.search(r'\b' + re.escape(stem), example, re.I) is not None


def senses(meaning):
    return {s.strip() for s in re.split(r'[,;/·]', re.sub(r'\([^)]*\)', '', meaning)) if s.strip()}


def zipf():
    try:
        from wordfreq import zipf_frequency
        return lambda w: zipf_frequency(w, 'en')
    except ImportError:
        return None


def plain_ko(text):
    # A sentence that ends in the plain "~다." style (했다·한다·이다), not "~요" or "~ㅂ시다".
    # Daily conversation may use 반말 between friends, so only the other decks are checked.
    body = text.strip().rstrip('.!?"\'')
    if not body.endswith('다') or body.endswith('니다'):
        return False
    if body.endswith('시다') and len(body) > 2 and (ord(body[-3]) - 0xAC00) % 28 == 17:
        return False  # ~ㅂ시다 (합시다·봅시다) is polite
    return True


def add(deck, draft):
    words = load(deck)
    prefix = DECKS[deck]
    used = {w['id'] for w in words} | retired()
    nums = [int(i[1:]) for i in used if i.startswith(prefix) and i[1:].isdigit()]
    nxt = max(nums, default=0) + 1
    have = {w['word'].lower() for w in words}
    new, errors = [], []
    for n, line in enumerate(Path(draft).read_text(encoding='utf-8').splitlines(), 1):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        p = [x.strip() for x in line.split('|')]
        if len(p) != 7:
            errors.append(f'{n}: 칸이 {len(p)}개예요 (7개여야 해요): {line}')
            continue
        word, pos, lv, tag, meaning, example, example_ko = p
        if pos not in POS:
            errors.append(f'{n}: 품사 "{pos}"')
        if lv not in LEVEL:
            errors.append(f'{n}: 레벨 "{lv}"')
        if word.lower() in have:
            errors.append(f'{n}: "{word}"는 이미 있어요')
        if not in_example(word, example):
            errors.append(f'{n}: 예문에 "{word}"가 없어요: {example}')
        if not re.search('[가-힣]', meaning) or not re.search('[가-힣]', example_ko):
            errors.append(f'{n}: 뜻이나 예문 해석이 비었어요')
        if deck != 'daily' and plain_ko(example_ko):
            errors.append(f'{n}: 예문 해석은 존댓말(~요)로 써요: {example_ko}')
        have.add(word.lower())
        new.append({'word': word, 'meaning': meaning, 'pos': POS.get(pos, pos), 'example': example,
                    'exampleKo': example_ko, 'level': LEVEL.get(lv, lv), 'tags': [tag or 'general']})
    if errors:
        print('\n'.join(errors))
        sys.exit(1)
    for w in new:
        w['id'] = f'{prefix}{nxt:04d}'
        nxt += 1
    ordered = [{k: w[k] for k in ['id', 'word', 'meaning', 'pos', 'example', 'exampleKo', 'level', 'tags']} for w in new]
    save(deck, words + ordered)
    print(f'{deck}: {len(new)}개 추가 → {len(words) + len(new)}개')


def remove(deck, names):
    words = load(deck)
    drop = {n.strip().lower() for n in names.split(',') if n.strip()}
    gone = [w for w in words if w['word'].lower() in drop]
    missing = drop - {w['word'].lower() for w in gone}
    if missing:
        print('없는 단어:', ', '.join(sorted(missing)))
        sys.exit(1)
    with RETIRED.open('a') as f:
        for w in gone:
            f.write(w['id'] + '\n')
    save(deck, [w for w in words if w['word'].lower() not in drop])
    print(f'{deck}: {len(gone)}개 뺌 → {len(words) - len(gone)}개 (id는 다시 쓰지 않아요)')


def audit(only=None):
    z = zipf()
    toeic = {w['word'].lower() for w in load('toeic')}
    for deck in DECKS:
        if only and deck != only:
            continue
        words = load(deck)
        lv = Counter(w['level'] for w in words)
        pos = Counter(POS_KO[w['pos']] for w in words)
        ex = [len(w['example'].split()) for w in words]
        print(f"\n■ {deck}  {len(words)}개  기본 {lv['basic']} · 핵심 {lv['core']} · 고급 {lv['advanced']}")
        print('  품사', ' '.join(f'{k}{v}' for k, v in pos.most_common()),
              f"· 숙어 {sum(' ' in w['word'] for w in words)} · 예문 평균 {sum(ex) / max(len(ex), 1):.1f}단어")
        if deck != 'toeic':
            ov = [w['word'] for w in words if w['word'].lower() in toeic]
            print(f'  토익과 겹침 {len(ov)} ({100 * len(ov) // max(len(words), 1)}%)')
        odd = [w['word'] for w in words if not 8 <= len(w['example'].split()) <= 14]
        if odd:
            print(f'  예문 길이가 8~14단어 밖 {len(odd)}:', ', '.join(odd[:20]))
        if deck != 'daily':
            plain = [w['word'] for w in words if plain_ko(w.get('exampleKo', ''))]
            if plain:
                print(f'  해석이 존댓말이 아님 (~다.) {len(plain)}:', ', '.join(plain[:20]))
        by = defaultdict(list)
        for w in words:
            for s in senses(w['meaning']):
                by[(w['pos'], s)].append(w['word'])
        same = [f"{s}({'/'.join(v)})" for (p, s), v in by.items() if len(v) > 1]
        if same:
            print(f'  같은 뜻 {len(same)}:', ', '.join(same[:15]))
        if z:
            easy = [w['word'] for w in words if freq_ok(w['word']) and z(w['word']) >= TOO_EASY]
            if easy:
                print(f'  너무 쉬움 (Zipf≥{TOO_EASY}) {len(easy)}:', ', '.join(easy))
            hi = [f"{w['word']}({z(w['word']):.1f})" for w in words if w['level'] == 'basic' and freq_ok(w['word']) and z(w['word']) < 3.4]
            lo = [f"{w['word']}({z(w['word']):.1f})" for w in words if w['level'] == 'advanced' and freq_ok(w['word']) and z(w['word']) > 4.6]
            if hi:
                print(f'  기본인데 드문 단어 {len(hi)}:', ', '.join(hi[:15]))
            if lo:
                print(f'  고급인데 흔한 단어 {len(lo)}:', ', '.join(lo[:15]))


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['audit']:
        audit(args[1] if len(args) > 1 else None)
    elif args[:1] == ['add'] and len(args) == 3 and args[1] in DECKS:
        add(args[1], args[2])
    elif args[:1] == ['remove'] and len(args) == 3 and args[1] in DECKS:
        remove(args[1], args[2])
    elif args[:1] == ['order']:
        for deck in DECKS:
            save(deck, load(deck))
        print('모든 단어장을 공부 순서로 정리했어요')
    else:
        print(__doc__)
        sys.exit(1)
