// Writes src/data/english.json: the English words a photographed page is checked against
// (is "applicant" a word? is "plicant"?), most common first, in seven steps.
// From SCOWL by Kevin Atkinson, as packaged in wordlist-english on npm; its notice is kept in
// src/data/english.COPYRIGHT.txt.
//   npm pack wordlist-english && tar xzf wordlist-english-*.tgz
//   node scripts/english-words.js package
const fs = require('fs');
const path = require('path');
const from = process.argv[2];
if (!from) throw new Error('usage: node scripts/english-words.js <unpacked wordlist-english>');
const STEPS = [10, 20, 35, 40, 50, 55, 60];
const seen = new Set();
const steps = STEPS.map((step) => {
  const words = [];
  for (const region of ['english', 'american', 'british']) {
    for (const w of JSON.parse(fs.readFileSync(path.join(from, `${region}-words-${step}.json`), 'utf8'))) {
      if (!/^[A-Za-z][A-Za-z'-]*$/.test(w) || (w.length === 1 && !/^[aI]$/.test(w)) || seen.has(w)) continue;
      seen.add(w);
      words.push(w);
    }
  }
  return words.sort().join(' ');
});
const out = path.join(__dirname, '..', 'src', 'data', 'english.json');
fs.writeFileSync(out, JSON.stringify({ steps }) + '\n');
fs.copyFileSync(path.join(from, 'Copyright'), path.join(__dirname, '..', 'src', 'data', 'english.COPYRIGHT.txt'));
console.log(seen.size, 'words,', fs.statSync(out).size, 'bytes');
