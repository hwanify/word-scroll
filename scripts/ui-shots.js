// Screenshots of every screen of the web build, for looking at the UI while working on it.
//   npx expo export --platform web --output-dir <build>
//   NODE_PATH=$(npm root -g) node scripts/ui-shots.js <build> <out> [--small] [--big] [--only=today,right]
//   --only=long: the longest words, meanings and sentences
// Writes <out>/<name>.png and <out>/sheet.png (all of them side by side).
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

const [build, out, ...flags] = process.argv.slice(2);
const small = flags.includes('--small');
const only = (flags.find((f) => f.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const viewport = small ? { width: 375, height: 667 } : { width: 390, height: 844 };
fs.mkdirSync(out, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const root = path.resolve(build);
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});

const words = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/decks/suneung.json'), 'utf8'));
const core = words.filter((w) => w.level === 'core' && !w.deep);
const now = Date.now();
const DAY = 864e5;
const dayKey = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** Saved state: `learned` words done, `review` words due, minutes left, days played in a row. */
function seed({ learned = 0, check = 0, today = 0, review = 0, later = 0, min = 0, streak = 0, extraDay, extra = {} } = {}) {
  const study = { learned: {}, check: {}, review: {} };
  core.slice(0, learned).forEach((w) => (study.learned[w.id] = now - 5 * DAY));
  core.slice(learned, learned + check).forEach((w) => (study.check[w.id] = now - 36e5));
  // Right for the first time today: asked again 3 days from the start of today.
  core.slice(200, 200 + today).forEach((w) => (study.check[w.id] = new Date(new Date(now).setHours(0, 0, 0, 0)).setDate(new Date(now).getDate() + 3)));
  core.slice(400, 400 + later).forEach((w) => (study.review[w.id] = { step: 1, due: now + 2 * DAY, misses: 1 }));
  core.slice(300, 300 + review).forEach((w, i) => (study.review[w.id] = { step: i % 3, due: now - 36e5, misses: 1 }));
  const days = {};
  for (let i = 0; i < streak; i++) days[dayKey(now - i * DAY)] = { answered: 14 + ((i * 7) % 20), correct: 9 + ((i * 5) % 17), chargedSec: (9 + ((i * 5) % 17)) * 60 };
  if (extraDay) days[dayKey(now)] = extraDay;
  const state = { onboarded: true, deck: 'suneung', level: 'core', lockSince: 0, lockCounted: 0, lockUntil: -1, study, time: { remainingSec: min * 60, days, usedByDay: {}, emergency: { day: '', used: 0 } }, ...extra };
  return JSON.stringify({ state, version: 4 });
}
// The longest words, meanings and sentences of the word books, asked one at a time in the review round.
const LONG = ['d4208', 's8986', 's9838', 'b1485', 's8310', 's6466'];
const USED = { learned: 99, check: 12, today: 9, review: 6, min: 25, streak: 6 };
const FEED = { ...USED, review: 0 };

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();
  const taken = [];
  const want = (...names) => !only.length || names.some((n) => only.includes(n));

  const open = async (route, state, random) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => console.log('PAGE ERROR', route, e.message));
    // A fixed Math.random makes the question the same every time (below 0.5: English to Korean).
    if (random) await pg.addInitScript((x) => { Math.random = () => x; }, random);
    if (state) await pg.addInitScript((s) => { if (!sessionStorage.seeded) { localStorage.setItem('wordscroll-v1', s); sessionStorage.seeded = 1; } }, state);
    await pg.goto(base + route);
    // Wait for the screen itself (its title or a button), then for icons and entry animations.
    await pg.waitForFunction(() => {
      const root = document.querySelector('#root');
      return root && [...root.querySelectorAll('div')].some((e) => e.childElementCount === 0 && e.innerText.trim() && e.getBoundingClientRect().top < innerHeight / 2);
    }, null, { timeout: 30000 });
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(1200);
    return pg;
  };
  const shot = async (pg, name, group = name) => {
    if (!want(group)) return;
    // --big: roughly what a large iOS text size does (it ignores maxFontSizeMultiplier).
    const big = process.argv.includes('--big');
    if (big) await pg.evaluate(() => {
      const all = [...document.querySelectorAll('#root *')].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.data.trim()));
      const sizes = all.map((e) => [parseFloat(getComputedStyle(e).fontSize), parseFloat(getComputedStyle(e).lineHeight)]);
      all.forEach((e, i) => { e.style.fontSize = `${sizes[i][0] * 1.35}px`; if (sizes[i][1]) e.style.lineHeight = `${sizes[i][1] * 1.35}px`; });
    });
    await pg.screenshot({ path: path.join(out, `${name}.png`) });
    // Back to normal, so the next shot of this page isn't enlarged twice.
    if (big) await pg.evaluate(() => document.querySelectorAll('#root *').forEach((e) => { e.style.fontSize = ''; e.style.lineHeight = ''; }));
    taken.push(name);
  };
  // What is on screen right now (the feed keeps the neighbour cards mounted).
  const seen = (pg) => pg.evaluate(() => [...document.querySelectorAll('div,span')].flatMap((e) => {
    const r = e.getBoundingClientRect();
    const own = [...e.childNodes].some((c) => c.nodeType === 3 && c.data.trim());
    return own && r.top > 45 && r.bottom < innerHeight - 50 && r.height ? [{ t: e.innerText.trim(), x: r.x + r.width / 2, y: r.y + r.height / 2 }] : [];
  }));
  const tap = async (pg, label) => {
    for (const b of await pg.getByRole('button', { name: label, exact: true }).all()) {
      const r = await b.boundingBox();
      if (r && r.y > 45 && r.y + r.height < viewport.height - 20) { await pg.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await pg.waitForTimeout(900); return true; }
    }
    console.log('no button', label);
    return false;
  };
  const answer = async (pg, right) => {
    const opts = [];
    for (const b of await pg.getByRole('button', { name: /^[1-4]번 / }).all()) {
      const r = await b.boundingBox();
      if (r && r.y > 45 && r.y + r.height < viewport.height) opts.push({ t: (await b.getAttribute('aria-label')).slice(3), x: r.x + r.width / 2, y: r.y + r.height / 2 });
    }
    // Questions leave out some of the notes in () (src/core/meaning.ts).
    const bare = (t) => t.replace(/\([^()]*\)|\s/g, '');
    const texts = (await seen(pg)).map((o) => bare(o.t));
    const has = (t) => opts.some((o) => bare(o.t) === bare(t));
    const w = words.find((x) => (has(x.meaning) && texts.includes(bare(x.word))) || (has(x.word) && texts.includes(bare(x.meaning))));
    if (!w) return console.log('question not found', texts.slice(0, 6));
    const o = opts.find((x) => [bare(w.word), bare(w.meaning)].includes(bare(x.t)) === right);
    await pg.mouse.click(o.x, o.y);
    await pg.waitForTimeout(1500);
  };

  const plain = async (name, route, state) => { if (want(name)) await shot(await open(route, state), name); };
  const jobs = [
    plain('today', '/today', seed(USED)),
    plain('today-new', '/today', seed()),
    // First day: no time, no streak; then a swipe up without answering (it must stay on the card).
    (async () => {
      if (!want('word-new', 'word-peek', 'right-new')) return;
      const pg = await open('/', seed());
      await shot(pg, 'word-new');
      await pg.mouse.move(200, 400);
      await pg.mouse.wheel(0, 160);
      await pg.waitForTimeout(60);
      await shot(pg, 'word-peek');
      await pg.waitForTimeout(900);
      await answer(pg, true);
      await shot(pg, 'right-new');
    })(),
    (async () => {
      if (!want('today-full')) return;
      const pg = await open('/today', seed({ ...USED, learned: 1234, min: 65, streak: 48 }));
      await pg.getByRole('button', { name: /^일요일 / }).click();
      await shot(pg, 'today-full');
    })(),
    // Yesterday was a day off: the streak goes on.
    (async () => {
      if (!want('today-rest')) return;
      const st = JSON.parse(seed(USED));
      delete st.state.time.days[dayKey(now - DAY)];
      await shot(await open('/today', JSON.stringify(st)), 'today-rest');
    })(),
    // "이미 알아요" tapped, then the offer of another level after five cards (25 words were right before).
    (async () => {
      if (!want('known', 'level-up')) return;
      const pg = await open('/', seed({ today: 25, min: 12 }));
      for (let i = 0; i < 5; i++) {
        await answer(pg, true);
        if (i === 0) { await tap(pg, '이미 알아요'); await shot(pg, 'known'); }
        await tap(pg, '다음 단어');
      }
      await tap(pg, '다음 5개');
      await shot(pg, 'level-up');
    })(),
    plain('review', '/review', seed(USED)),
    plain('review-empty', '/review', seed()),
    (async () => {
      if (!want('review-open')) return;
      const pg = await open('/review', seed({ ...USED, later: 3 }));
      await pg.getByRole('button', { name: /외우기까지/ }).nth(1).click();
      await shot(pg, 'review-open');
    })(),
    plain('review-later', '/review', seed({ later: 3 })),
    (async () => {
      if (!want('words')) return;
      const pg = await open('/words', seed(USED));
      await pg.getByRole('button', { name: /, / }).nth(2).click();
      await pg.waitForTimeout(300);
      await shot(pg, 'words');
    })(),
    plain('card', '/card', seed(USED)),
    ...LONG.flatMap((id) => [0.3, 0.7].map(async (random) => {
      const name = `long-${id}-${random < 0.5 ? 'en' : 'ko'}`;
      if (!only.includes('long')) return; // 24 shots, only when asked for
      const pg = await open('/review-quiz', seed({ min: 5, extra: { study: { learned: {}, check: {}, review: { [id]: { step: 0, due: 0, misses: 1 } } } } }), random);
      // As short as a card in the feed, which has the tab bar under it.
      await pg.setViewportSize({ width: viewport.width, height: viewport.height - 70 });
      await pg.waitForTimeout(300);
      await shot(pg, name, 'long');
      // The first choice, right or wrong.
      await pg.getByRole('button', { name: /^1번 / }).click();
      await pg.waitForTimeout(1600);
      await shot(pg, `${name}-back`, 'long');
    })),
    plain('card-new', '/card', seed()),
    plain('card-many', '/card', seed({ ...USED, today: 60, extraDay: { answered: 130, correct: 120, chargedSec: 3600 } })),
    plain('settings', '/settings', seed(USED)),
    (async () => {
      if (!want('settings-end')) return;
      const pg = await open('/settings', seed({ ...USED, min: 0 }));
      await pg.mouse.move(200, 400);
      await pg.mouse.wheel(0, 3000);
      await pg.waitForTimeout(1200);
      await shot(pg, 'settings-end');
    })(),
    (async () => {
      if (!want('word', 'word-ko', 'right', 'milestone', 'wrong', 'summary')) return;
      const pg = await open('/', seed(FEED));
      const got = {};
      const once = async (name) => { if (!got[name]) { got[name] = 1; await shot(pg, name); } };
      for (let i = 0; i < 9; i++) {
        const t = (await seen(pg)).map((o) => o.t);
        if (t.some((x) => /맞혔어요/.test(x))) return void (await once('summary'));
        if (t.some((x) => /외웠어요/.test(x))) { await once('milestone'); await tap(pg, '다음 단어'); continue; }
        const en = await pg.getByRole('button', { name: /^1번 [a-zA-Z]/ }).count();
        await once(en ? 'word-ko' : 'word');
        const right = !(got.milestone && !got.wrong);
        await answer(pg, right);
        await once(right ? 'right' : 'wrong');
        await tap(pg, '다음 단어');
      }
    })(),
    (async () => {
      if (!want('summary-missed')) return;
      const pg = await open('/', seed({ min: 3, streak: 1 }));
      for (let i = 0; i < 5; i++) { await answer(pg, false); await tap(pg, '다음 단어'); }
      await shot(pg, 'summary-missed');
    })(),
    // The time rules: the wheel, and a higher number waiting for tomorrow.
    ...[['settings-time', /^단어 1개 맞히면/, { 분: 2 }], ['settings-max', /^최대로 모으는 시간/, { 시간: 2, 분: 6 }]].map(async ([name, row, to]) => {
      if (!want(name)) return;
      const pg = await open('/settings', seed(USED));
      await pg.getByRole('button', { name: row }).click();
      await pg.waitForTimeout(600);
      for (const [unit, i] of Object.entries(to)) await pg.getByTestId(`wheel-${unit}`).evaluate((e, y) => { e.scrollTop = y; }, i * 58);
      await pg.waitForTimeout(500);
      await shot(pg, name);
      await pg.getByRole('button', { name: /바꾸기$/ }).click();
      await pg.waitForTimeout(400);
      await shot(pg, `${name}-set`);
    }),
    // "잠근 앱" goes to the top of the settings, even when they were scrolled down before.
    (async () => {
      if (!want('settings-apps')) return;
      const pg = await open('/settings', seed(USED));
      await pg.mouse.move(200, 400);
      await pg.mouse.wheel(0, 3000);
      await pg.waitForTimeout(400);
      await pg.getByRole('tab', { name: '오늘' }).click();
      await pg.getByRole('button', { name: '잠근 앱' }).click();
      await pg.waitForTimeout(600);
      await shot(pg, 'settings-apps');
    })(),
    (async () => {
      if (!want('round', 'round-done')) return;
      const pg = await open('/review-quiz', seed(USED));
      await shot(pg, 'round');
      for (let i = 0; i < 6; i++) { await answer(pg, i !== 1); await tap(pg, '다음 단어'); }
      await shot(pg, 'round-done');
    })(),
    // More words waiting than one round asks.
    (async () => {
      if (!want('round-more')) return;
      const pg = await open('/review-quiz', seed({ ...USED, review: 24 }));
      for (let i = 0; i < 10; i++) { await answer(pg, i !== 1); await tap(pg, '다음 단어'); }
      await shot(pg, 'round-more');
    })(),
    (async () => {
      if (!want('start1', 'start1-done', 'start2', 'start3', 'start4', 'start5')) return;
      const pg = await open('/onboarding');
      const go = async (name) => { await pg.getByRole('button', { name }).click(); await pg.waitForTimeout(1500); };
      await shot(pg, 'start1');
      await go(/^2번 습관/);
      await shot(pg, 'start1-done');
      await go('다음');
      await shot(pg, 'start2');
      await go(/^수능/);
      await shot(pg, 'start3');
      await go(/^2등급/);
      await shot(pg, 'start4');
      await go('다음');
      await shot(pg, 'start5');
    })(),
  ];
  await Promise.all(jobs);

  const order = ['today', 'today-full', 'today-rest', 'known', 'level-up', 'today-new', 'word-new', 'word-peek', 'right-new', 'word', 'word-ko', 'right', 'wrong', 'milestone', 'summary', 'summary-missed', 'review', 'review-open', 'review-later', 'review-empty', 'round', 'round-done', 'round-more', 'words', 'card', 'card-many', 'card-new', 'settings', 'settings-time', 'settings-time-set', 'settings-max', 'settings-max-set', 'settings-end', 'settings-apps', 'start1', 'start1-done', 'start2', 'start3', 'start4', 'start5'];
  const names = [...order.filter((n) => taken.includes(n)), ...taken.filter((n) => n.startsWith('long-')).sort()];
  const html = names.map((n) => `<div><p>${n}</p><img src="data:image/png;base64,${fs.readFileSync(path.join(out, `${n}.png`)).toString('base64')}"></div>`).join('');
  const cols = Math.min(6, names.length);
  const sheet = await browser.newPage({ viewport: { width: cols * 330, height: 500 } });
  await sheet.setContent(`<style>body{margin:0;background:#444;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(${cols},1fr)}div{padding:6px}p{margin:2px}img{width:100%;display:block}</style>${html}`);
  await sheet.screenshot({ path: path.join(out, 'sheet.png'), fullPage: true });
  await browser.close();
  server.close();
  console.log(names.length, 'shots:', names.join(' '));
})().catch((e) => { console.error(e); process.exit(1); });
