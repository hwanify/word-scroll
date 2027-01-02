// Renders word-book pages in many layouts, as a clean scan and as photos taken at an angle, so
// the real Apple Vision reader can be tried on them (see read.swift and the vision-bench
// workflow). Writes <layout>-<shot>.jpg and truth-<layout>.json (the right words and meanings).
//   node pages.js <out> [only the layouts whose name starts with this]
const { chromium } = require('playwright');
const fs = require('fs');
const S = __dirname;
const OUT = process.argv[2] || S + '/out';
const sets = JSON.parse(fs.readFileSync(S + '/sets.json', 'utf8'));
const POS = { noun: ['n.', '명'], verb: ['v.', '동'], adjective: ['a.', '형'], adverb: ['adv.', '부'], preposition: ['prep.', '전'], conjunction: ['conj.', '접'], phrase: ['phr.', '숙'], interjection: ['int.', '감'], pronoun: ['pron.', '대'], determiner: ['a.', '형'] };
const pos = (w, k) => (POS[w.pos] || ['n.', '명'])[k];
const ipa = (w) => '[' + w.replace(/[aeiou]/g, (c, i) => 'əæɪɔʌ'[(c.charCodeAt(0) + i) % 5]).replace(/th/g, 'θ').replace(/sh/g, 'ʃ').replace(/ng/g, 'ŋ').replace(/ /g, '') + ']';
const half = (a) => Math.ceil(a.length / 2);
const plain = (ws) => ws.map((w) => ({ word: w.word, meaning: w.meaning }));
// [html, expected]
const L = {
  table3: (ws) => [`<style>body{font-family:"NanumGothic"}td,th{border:1px solid #444;padding:9px 14px;font-size:21px}th{background:#e8e8e8}td:first-child{width:50px;text-align:center}.w{font-family:"Liberation Sans";font-weight:bold}</style>
    <h2 style="font-size:26px">고2 영어 단어 시험 범위 (3주차)</h2><table style="border-collapse:collapse;width:100%"><tr><th>번호</th><th>단어</th><th>뜻</th></tr>${ws.map((w, i) => `<tr><td>${i + 1}</td><td class=w>${w.word}</td><td>${w.meaning}</td></tr>`).join('')}</table>`, plain(ws)],
  pairs2: (ws) => { const h = half(ws); const col = (a, o) => `<table>${a.map((w, i) => `<tr><td class=n>${o + i + 1}</td><td class=w>${w.word}</td><td>${w.meaning}</td></tr>`).join('')}</table>`;
    return [`<style>body{font-family:"NanumMyeongjo"}.c{display:flex;gap:34px}table{border-collapse:collapse;flex:1}td{padding:10px 8px;font-size:20px;border-bottom:1px solid #999}.n{color:#777;font-size:15px;width:26px}.w{font-family:"Liberation Serif";font-weight:bold;font-size:22px;width:170px}</style>
    <h2 style="font-family:'Liberation Sans';letter-spacing:2px">DAY 12</h2><div class=c>${col(ws.slice(0, h), 0)}${col(ws.slice(h), h)}</div>`, plain(ws)]; },
  book: (ws) => [`<style>body{font-family:"Noto Sans CJK KR"}.e{display:flex;gap:18px;padding:13px 0;border-bottom:1px solid #bbb}.l{width:250px}.n{color:#c33;font-size:14px;font-weight:bold}.w{font-family:"Liberation Sans";font-weight:bold;font-size:27px}.p{font-family:"DejaVu Sans";color:#666;font-size:14px}.r{flex:1}.m{font-size:20px;font-weight:500}.pos{color:#36c;font-size:15px;margin-right:6px}.x{font-family:"Liberation Serif";font-style:italic;font-size:17px;margin-top:6px;color:#222}.k{font-size:15px;color:#555}</style>
    <div style="display:flex;justify-content:space-between;font-size:15px;color:#888"><span>Unit 08 · 사회와 제도</span><span>p. 94</span></div>${ws.map((w, i) => `<div class=e><div class=l><div class=n>${String(i + 142)}</div><div class=w>${w.word}</div><div class=p>${ipa(w.word)}</div></div><div class=r><div class=m><span class=pos>${pos(w, 0)}</span>${w.meaning}</div><div class=x>${w.example}</div><div class=k>${w.exampleKo}</div></div></div>`).join('')}`, plain(ws)],
  cards: (ws) => [`<style>body{font-family:"NanumSquare"}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.c{border:1.5px solid #333;border-radius:10px;padding:16px 10px;text-align:center}.w{font-family:"Liberation Sans";font-weight:bold;font-size:25px}.m{font-size:18px;margin-top:9px;color:#333}</style>
    <h2 style="font-size:24px">오늘의 단어 카드</h2><div class=g>${ws.map((w) => `<div class=c><div class=w>${w.word}</div><div class=m>${w.meaning}</div></div>`).join('')}</div>`, plain(ws)],
  sheet: (ws) => { const h = half(ws); const col = (a, o) => `<div style="flex:1">${a.map((w, i) => `<div class=q><span class=n>${o + i + 1}.</span><span class=w>${w.word}</span><span class=b></span></div>`).join('')}</div>`;
    return [`<style>body{font-family:"NanumGothic"}.q{display:flex;align-items:flex-end;gap:10px;padding:13px 0;font-size:21px}.n{width:34px;color:#555}.w{font-family:"Liberation Sans";width:170px}.b{flex:1;border-bottom:1px solid #333;height:1px;margin-bottom:5px}</style>
    <h2 style="font-size:27px;text-align:center">Day 7 단어 시험</h2><div style="display:flex;justify-content:flex-end;gap:30px;font-size:18px;margin-bottom:14px"><span>이름: ___________</span><span>점수: ____ / ${ws.length}</span></div><div style="display:flex;gap:40px">${col(ws.slice(0, h), 0)}${col(ws.slice(h), h)}</div>`, ws.map((w) => ({ word: w.word, meaning: null }))]; },
  senses: (ws) => { const note = ' (시험에 자주 나오는 뜻이니 꼭 함께 외워 두기)'; const shown = ws.map((w, i) => { const parts = w.meaning.split(/,\s*/); return (parts.length > 1 && i % 2 === 0 ? parts.map((p, j) => `${j + 1}. ${p}`).join(' ') : w.meaning) + (i % 5 === 0 ? note : ''); });
    return [`<style>body{font-family:"NanumBarunGothic";word-break:keep-all}.e{display:flex;gap:16px;padding:10px 0;border-bottom:1px dotted #888;font-size:20px}.c{width:22px;height:22px;border:1.5px solid #555;margin-top:3px}.w{font-family:"Liberation Sans";font-weight:bold;font-size:23px;width:230px}.m{flex:1;max-width:330px;line-height:1.45}.pos{display:inline-block;border:1px solid #555;border-radius:4px;font-size:14px;padding:0 4px;margin-right:6px}</style>
    <h2 style="font-size:23px">Lesson 5 핵심 어휘</h2>${ws.map((w, i) => `<div class=e><div class=c></div><div class=w>${w.word}</div><div class=m><span class=pos>${pos(w, 1)}</span>${shown[i]}</div></div>`).join('')}`, ws.map((w, i) => ({ word: w.word, meaning: w.meaning + (i % 5 === 0 ? note : '') }))]; },
  dots: (ws) => { const h = half(ws); const col = (a) => `<div style="flex:1">${a.map((w) => `<div class=r><span class=w>${w.word}</span><span class=d></span><span class=m>${w.meaning}</span></div>`).join('')}</div>`;
    return [`<style>body{font-family:"NanumMyeongjo"}.r{display:flex;align-items:baseline;gap:6px;padding:9px 0;font-size:19px}.w{font-family:"Liberation Serif";font-size:21px}.d{flex:1;border-bottom:2px dotted #777;transform:translateY(-4px)}</style>
    <h2 style="font-size:24px">Chapter 3 Word List</h2><div style="display:flex;gap:44px">${col(ws.slice(0, h))}${col(ws.slice(h))}</div>`, plain(ws)]; },
  table6: (ws) => { const h = half(ws); const rows = []; for (let i = 0; i < h; i++) { const a = ws[i], b = ws[h + i]; rows.push(`<tr><td class=n>${i + 1}</td><td class=w>${a.word}</td><td>${a.meaning}</td><td class=n>${b ? h + i + 1 : ''}</td><td class=w>${b ? b.word : ''}</td><td>${b ? b.meaning : ''}</td></tr>`); }
    return [`<style>body{font-family:"NanumGothic"}td,th{border:1px solid #333;padding:8px 8px;font-size:17px}th{background:#ddd;font-size:15px}.n{width:30px;text-align:center}.w{font-family:"Liberation Sans";text-align:center;font-size:18px}</style>
    <div style="font-size:22px;font-weight:bold;margin-bottom:10px">Vocabulary Test ― Unit 4</div><table style="border-collapse:collapse;width:100%"><tr><th>No.</th><th>Word</th><th>Meaning</th><th>No.</th><th>Word</th><th>Meaning</th></tr>${rows.join('')}</table>`, plain(ws)]; },
  inline: (ws) => { const h = half(ws); const long = (w, i) => (i % 4 === 1 ? `${w.meaning}, ${ws[(i + 7) % ws.length].meaning}, ${ws[(i + 11) % ws.length].meaning}` : w.meaning);
    const col = (a, o) => `<div style="flex:1">${a.map((w, i) => `<p><span class=n>${o + i + 1}</span> <b>${w.word}</b> <span class=p>${ipa(w.word)}</span> <span class=s>${pos(w, 0)}</span> ${long(w, o + i)}</p>`).join('')}</div>`;
    return [`<style>body{font-family:"NanumMyeongjo";word-break:keep-all}p{margin:0 0 13px;font-size:18px;line-height:1.4}b{font-family:"Liberation Serif";font-size:20px}.n{font-size:14px;color:#666}.p{font-family:"DejaVu Serif";font-size:14px;color:#555}.s{font-family:"Liberation Serif";font-style:italic;font-size:15px}</style>
    <h3 style="font-size:21px;margin:0 0 16px">Week 6 ― 필수 어휘</h3><div style="display:flex;gap:36px">${col(ws.slice(0, h), 0)}${col(ws.slice(h), h)}</div>`, ws.map((w, i) => ({ word: w.word, meaning: long(w, i) }))]; },
  vocab: (ws) => [`<style>body{font-family:"Noto Sans CJK KR";word-break:keep-all}.e{display:flex;gap:14px;padding:15px 0;border-top:1px solid #999}.l{width:235px}.b{font-size:13px;color:#888;letter-spacing:2px}.w{font-family:"Liberation Sans";font-weight:bold;font-size:28px;color:#124}.p{font-family:"DejaVu Sans";font-size:13px;color:#777}.r{width:520px}.m{font-size:19px;font-weight:500}.d{font-size:14px;color:#444;margin-top:3px}.d b{font-family:"Liberation Sans";font-weight:normal}.lab{display:inline-block;background:#888;color:#fff;font-size:11px;padding:0 3px;margin-right:5px}.x{font-family:"Liberation Serif";font-size:16px;margin-top:7px;max-width:400px}.k{font-size:13.5px;color:#666;max-width:400px}</style>
    <div style="font-size:14px;color:#777;margin-bottom:8px">PART 2 수능 빈출 어휘 <span style="float:right">DAY 21</span></div>${ws.map((w, i) => { const parts = w.meaning.split(/,\s*/); const m = parts.length > 1 ? parts.map((p, j) => `${'①②③④'[j]} ${p}`).join(' ') : `${pos(w, 0)} ${w.meaning}`; const d = w.derived[0];
      return `<div class=e><div class=l><div class=b>□□□ ${String(421 + i).padStart(4, '0')}</div><div class=w>${w.word}</div><div class=p>${ipa(w.word)}</div></div><div class=r><div class=m>${m}</div><div class=d><span class=lab>파</span><b>${d.word}</b> ${pos(d, 0)} ${d.meaning}</div><div class=d>= <b>${w.same[0]}, ${w.same[1]}</b></div><div class=x>${w.example}</div><div class=k>${w.exampleKo}</div></div></div>`; }).join('')}`, plain(ws)],
  korfirst: (ws) => [`<style>body{font-family:"NanumGothic"}td,th{border-bottom:1px solid #666;padding:10px 12px;font-size:20px;text-align:left}th{font-size:16px;border-bottom:2px solid #222}.n{width:44px;color:#555}.w{font-family:"Liberation Sans";font-weight:bold}</style>
    <h2 style="font-size:23px">한 → 영 단어 확인 (정답)</h2><table style="border-collapse:collapse;width:100%"><tr><th>번호</th><th>우리말 뜻</th><th>영어 단어</th></tr>${ws.map((w, i) => `<tr><td class=n>${i + 1}</td><td>${w.meaning}</td><td class=w>${w.word}</td></tr>`).join('')}</table>`, plain(ws)],
  idioms: (ws) => [`<style>body{font-family:"NanumBarunGothic";word-break:keep-all}td{padding:9px 10px;font-size:19px;vertical-align:top;border-bottom:1px solid #aaa}.w{font-family:"Liberation Sans";font-weight:bold;width:300px}.m{width:330px}</style>
    <h2 style="font-size:22px">꼭 나오는 숙어 26</h2><table style="border-collapse:collapse">${ws.map((w) => `<tr><td><input type=checkbox></td><td class=w>${w.word}</td><td class=m>${w.meaning}</td></tr>`).join('')}</table>`, plain(ws)],
  stack2: (ws) => { const h = half(ws); const col = (a) => `<div style="flex:1">${a.map((w) => `<div class=e><div class=w>${w.word}</div><div class=m>${w.meaning}</div></div>`).join('')}</div>`;
    return [`<style>body{font-family:"NanumSquareRound"}.e{margin-bottom:20px}.w{font-family:"Liberation Sans";font-weight:bold;font-size:23px}.m{font-size:17px;color:#333;padding-left:14px;margin-top:3px}</style>
    <h2 style="font-size:22px">Step 2 어휘 정리</h2><div style="display:flex;gap:40px">${col(ws.slice(0, h))}${col(ws.slice(h))}</div>`, plain(ws)]; },
};
// A notebook written by hand: squared paper, a letter for the part of speech in the margin,
// the word, its meaning on a grey band, some of them run over with a highlighter. Letters
// stand apart here and there, lines wander: what a reader makes of handwriting, not of print.
// The fonts come from @fontsource (npm), see FONTS.
const DAY1 = [['apply', '지원하다, 적용하다', 'v'], ['applicant', '지원자', 'n'], ['position', '직책, 자리', 'n'], ['resume', '이력서', 'n'], ['interview', '면접, 면접하다', 'n/v'], ['hire', '고용하다', 'v'], ['training', '교육, 훈련', 'n'], ['experience', '경험', 'n'], ['qualification', '자격, 자격요건', 'n'],
  ['requirement', '요구사항'], ['responsible', '책임이 있는'], ['manage', '관리하다'], ['colleague', '동료'], ['employment', '고용'], ['full-time', '전임의'], ['part-time', '시간제의'], ['contract', '계약'], ['promote', '승진시키다, 홍보하다'], ['salary', '급여'], ['wage', '임금'], ['career', '경력, 직업'],
  ['interviewee', '면접대상자'], ['interviewer', '면접관'], ['probation', '수습기간'], ['vacancy', '공석'], ['recommendation', '추천'], ['recruit', '채용하다, 신입사원'], ['performance', '성과, 공연'], ['efficient', '효율적인'], ['department', '부서'], ['appreciate', '고마워하다'], ['amount', '양, 액수']].map(([word, meaning, mark]) => ({ word, meaning, mark }));
const FONTS = ['gaegu', 'nanum-pen-script', 'hi-melody', 'gamja-flower', 'caveat', 'indie-flower', 'poor-story', 'shadows-into-light', 'east-sea-dokdo', 'reenie-beanie', 'yeon-sung'];
// `rough`: a hurried hand. Every letter sits a little off its line and leans its own way, the
// pen leaves the paper more often, and the strokes waver (see WAVER).
const hand = (title, latin, korean, size, seed, rough = false) => (ws) => {
  let at = seed;
  const rnd = () => (at = (at * 1103515245 + 12345) % 2147483648) / 2147483648;
  const marks = ['', '', 'n', 'v', 'n', 'a'];
  const shaky = (text, lean, lift) => [...text].map((ch) => (ch === ' ' ? ' ' : `<span style="display:inline-block;transform:translateY(${(rnd() * lift * 2 - lift).toFixed(1)}px) rotate(${(rnd() * lean * 2 - lean).toFixed(1)}deg) scale(${(0.9 + rnd() * 0.22).toFixed(2)})">${ch}</span>`)).join('');
  // A pen lifted inside a word: a gap after one of its letters.
  const lifted = (word) => {
    if (rough) {
      if (word.length < 5 || rnd() > 0.55) return shaky(word, 9, 3);
      const i = 2 + Math.floor(rnd() * (word.length - 3));
      return `${shaky(word.slice(0, i), 9, 3)}<span style="margin-left:.${2 + Math.floor(rnd() * 3)}em">${shaky(word.slice(i), 9, 3)}</span>`;
    }
    if (word.length < 6 || rnd() > 0.3) return word;
    const i = 2 + Math.floor(rnd() * (word.length - 4));
    return `${word.slice(0, i)}<span style="margin-left:.${2 + Math.floor(rnd() * 2)}em">${word.slice(i)}</span>`;
  };
  const glow = (text) => (rnd() < 0.2 ? `<span style="background:${rnd() < 0.5 ? 'rgba(150,140,255,.55)' : 'rgba(215,240,60,.8)'};padding:0 6px">${text}</span>` : text);
  const rows = ws.map((w) => {
    const mark = w.mark ?? marks[Math.floor(rnd() * marks.length)];
    const turn = `transform:rotate(${(rnd() * 3 - 1.5).toFixed(2)}deg) translate(${Math.floor(rnd() * 26)}px,${Math.floor(rnd() * 8 - 4)}px)`;
    return `<div class=r><span class=k>${mark}</span><span class=w style="${turn};letter-spacing:${(rnd() * 2).toFixed(1)}px">${glow(lifted(w.word))}</span><span class=m><span style="display:inline-block;${turn}">${glow(rough ? shaky(w.meaning, 6, 2.5) : w.meaning)}</span></span></div>`;
  });
  return [`<style>.h{background-image:linear-gradient(#d9dde2 1px,transparent 1px),linear-gradient(90deg,#d9dde2 1px,transparent 1px);background-size:${size + 18}px ${size + 18}px;border:1.5px solid #8b9096;padding:6px 0}
    .r{display:flex;align-items:center;height:${size + 18}px;color:#2b2b33}.k{width:70px;text-align:center;font-family:"${latin}";font-size:${size - 6}px}.w{width:330px;font-family:"${latin}";font-size:${size}px;display:inline-block;white-space:nowrap}
    .m{width:300px;height:100%;background:rgba(150,160,175,.32);font-family:"${korean}";font-size:${size - 2}px;display:flex;align-items:center;justify-content:center;white-space:nowrap}</style>
    ${rough ? WAVER : ''}<div style="font-family:'${korean}';font-size:${size + 4}px;margin:0 0 18px 190px;color:#33333b">${title}</div><div class=h>${rows.join('')}</div>`, plain(ws)];
};
// Strokes that waver, as a pen in a hand does.
const WAVER = '<svg width="0" height="0" style="position:absolute"><filter id="waver"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter></svg><style>.w,.m>span,.k{filter:url(#waver)}</style>';
const HAND = {
  hand1: [hand('토익 Day 1', 'Gaegu', 'Gaegu', 30, 7), DAY1],
  hand2: [hand('Day 3 단어', 'Nanum Pen Script', 'Nanum Pen Script', 38, 19), sets.pairs2.slice(0, 30)],
  hand3: [hand('Unit 2', 'Caveat', 'Hi Melody', 32, 31), sets.dots.slice(0, 30)],
  hand4: [hand('영단어 5일차', 'Gamja Flower', 'Gamja Flower', 30, 43), sets.table6.slice(0, 30)],
  hand5: [hand('토익 Day 1', 'Indie Flower', 'Poor Story', 28, 53), DAY1],
  hand6: [hand('Day 9', 'Shadows Into Light', 'East Sea Dokdo', 34, 61), sets.stack2.slice(0, 30)],
  hand7: [hand('토익 Day 1', 'Reenie Beanie', 'Yeon Sung', 34, 71), DAY1],
  rough1: [hand('토익 Day 1', 'Gaegu', 'Gaegu', 30, 83, true), DAY1],
  rough2: [hand('토익 Day 1', 'Nanum Pen Script', 'Nanum Pen Script', 36, 97, true), DAY1],
  rough3: [hand('Day 3 단어', 'Caveat', 'Hi Melody', 32, 101, true), sets.pairs2.slice(0, 30)],
  rough4: [hand('토익 Day 1', 'Reenie Beanie', 'East Sea Dokdo', 34, 113, true), DAY1],
  rough5: [hand('영단어 5일차', 'Indie Flower', 'Gamja Flower', 29, 127, true), sets.table6.slice(0, 30)],
  rough6: [hand('Day 9', 'Shadows Into Light', 'Yeon Sung', 32, 131, true), sets.stack2.slice(0, 30)],
};
const fontCss = () => FONTS.map((name) => {
  const dir = require('path').join(process.cwd(), 'node_modules', '@fontsource', name);
  return fs.readFileSync(`${dir}/400.css`, 'utf8').replace(/url\(\.\//g, `url(file://${dir}/`);
}).join('\n');

// [how the paper is turned, blur in px, paper, table, JPEG quality, device scale]
const SHOTS = {
  clean: [null, 0, '#fff', '#fff', 92, 2],
  photo: ['perspective(2400px) rotateX(5deg) rotateZ(-1.6deg)', 0.6, 'linear-gradient(115deg,#f4f0e4,#d9d3c2)', '#5b5348', 62, 1.5],
  tilt: ['perspective(2600px) rotateY(-4deg) rotateZ(3.2deg)', 0.6, 'linear-gradient(115deg,#f4f0e4,#d9d3c2)', '#5b5348', 62, 1.5],
  // Evening light, a hurried hand.
  dim: ['perspective(2000px) rotateX(8deg) rotateY(3deg) rotateZ(2.2deg)', 1.1, 'linear-gradient(200deg,#d8d2c0,#9d9788)', '#2f2b26', 45, 1.2],
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const only = process.argv[3];
  const all = [...Object.entries(L).map(([name, make]) => [name, make, sets[name], '']), ...Object.entries(HAND).map(([name, [make, words]]) => [name, make, words, `<style>${fontCss()}</style>`])];
  for (const [name, make, words, fonts] of all) {
    if (only && !name.startsWith(only)) continue;
    const [html, truth] = make(words);
    fs.writeFileSync(`${OUT}/truth-${name}.json`, JSON.stringify(truth));
    for (const [shot, [turn, blur, paper, table, quality, scale]] of Object.entries(SHOTS)) {
      const p = await b.newPage({ viewport: { width: 1100, height: 1500 }, deviceScaleFactor: scale });
      const sheet = `<div style="width:${turn ? 900 : 1020}px;margin:${turn ? 80 : 30}px auto;padding:44px;background:${paper};color:#111;${turn ? `transform:${turn};filter:blur(${blur}px);box-shadow:0 10px 50px rgba(0,0,0,.5)` : ''}">${html}</div>`;
      const page = `<meta charset="utf-8">${fonts}<body style="margin:0;background:${table}">${sheet}</body>`;
      if (fonts) {
        // Fonts from files load only into a page that is a file itself.
        fs.writeFileSync(`${OUT}/_page.html`, page);
        await p.goto(`file://${require('path').resolve(OUT)}/_page.html`);
      } else await p.setContent(page);
      await p.evaluate(() => document.fonts.ready);
      const h = await p.evaluate(() => document.documentElement.scrollHeight);
      await p.setViewportSize({ width: 1100, height: Math.min(h + (turn ? 80 : 0), 2700) });
      await p.screenshot({ path: `${OUT}/${name}-${shot}.jpg`, type: 'jpeg', quality });
      await p.close();
    }
  }
  fs.rmSync(`${OUT}/_page.html`, { force: true });
  await b.close();
})();
