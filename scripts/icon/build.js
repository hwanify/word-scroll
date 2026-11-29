// Writes the app icons from icon.js (variant B): node scripts/icon/build.js
const path = require('path');
const { chromium } = require('playwright');
const { svg, lock, variants } = require('./icon');

const OUT = path.join(__dirname, '..', '..', 'assets', 'images');
const SITE = path.join(__dirname, '..', '..', 'site');
const shape = lock({ lines: true });

const files = [
  // App icon: full square, no transparency (iOS rounds the corners itself).
  { file: path.join(OUT, 'icon.png'), size: 1024, svg: variants.b, transparent: false },
  // Splash: the lock alone on the splash background colour.
  { file: path.join(OUT, 'splash-icon.png'), size: 512, svg: svg(shape, { bg: false }), transparent: true },
  // Shield (lock screen) icon: rounded tile.
  { file: path.join(OUT, 'shield-icon.png'), size: 180, svg: svg(shape, { round: 230 }), transparent: true },
  { file: path.join(OUT, 'favicon.png'), size: 48, svg: svg(shape, { round: 230 }), transparent: true },
  { file: path.join(SITE, 'favicon.png'), size: 48, svg: svg(shape, { round: 230 }), transparent: true },
  // Web trial added to the iPhone home screen.
  { file: path.join(SITE, 'apple-touch-icon.png'), size: 180, svg: variants.b, transparent: false },
];

(async () => {
  const b = await chromium.launch();
  for (const f of files) {
    const p = await b.newPage({ viewport: { width: f.size, height: f.size } });
    const body = f.svg.replace('width="1024" height="1024"', `width="${f.size}" height="${f.size}"`);
    await p.setContent(`<html><body style="margin:0;background:transparent">${body}</body></html>`);
    await p.screenshot({ path: f.file, omitBackground: f.transparent, clip: { x: 0, y: 0, width: f.size, height: f.size } });
    await p.close();
    console.log('wrote', path.relative(process.cwd(), f.file));
  }
  await b.close();
})();
