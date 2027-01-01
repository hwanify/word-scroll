// Prints every single word of the built-in word books, one a line: what the text reader can
// be told to expect.  node book-words.js > words.txt
const fs = require('fs');
const path = require('path');

const seen = new Set();
const walk = (dir) => {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (fs.statSync(file).isDirectory()) walk(file);
    else if (name.endsWith('.json')) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      const list = Array.isArray(data) ? data : (data.words ?? []);
      for (const w of list) {
        if (!w || typeof w.word !== 'string') continue;
        for (const part of w.word.split(/[^A-Za-z]+/)) if (part.length >= 3) seen.add(part.toLowerCase());
      }
    }
  }
};
walk(path.join(__dirname, '..', '..', 'src', 'data'));
process.stdout.write([...seen].sort().join('\n') + '\n');
