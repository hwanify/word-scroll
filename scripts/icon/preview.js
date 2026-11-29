// Renders the icon concepts side by side: node scripts/icon/preview.js <out.png>
const { chromium } = require('playwright');
const { variants } = require('./icon');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 420 } });
  const cell = (k) => `<div style="text-align:center;font:700 18px sans-serif;color:#333">${k.toUpperCase()}<br>
    <div style="width:260px;height:260px;border-radius:58px;overflow:hidden;margin:10px auto">${variants[k].replace('width="1024" height="1024"', 'width="260" height="260"')}</div>
    <div style="display:inline-block;width:60px;height:60px;border-radius:14px;overflow:hidden">${variants[k].replace('width="1024" height="1024"', 'width="60" height="60"')}</div></div>`;
  await p.setContent(`<body style="margin:0;background:#e9ecf2;display:flex;gap:40px;justify-content:center;padding:30px">${Object.keys(variants).map(cell).join('')}</body>`);
  await p.screenshot({ path: process.argv[2] });
  await b.close();
})();
