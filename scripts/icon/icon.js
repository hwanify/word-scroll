/**
 * 워드락 icon artwork as SVG. Variants are drawn with the same pieces:
 * a word card (the feed's blue card) that is also the body of a padlock.
 */
const C = { night: '#14161B', night2: '#1E2340', blue: '#2F5BFF', blue2: '#5B7CFF', back: '#24306B', green: '#3BE08A', white: '#FFFFFF' };

/** Padlock = shackle + the blue word card as its body, with a keyhole. */
function lock({ cx = 512, cy = 560, w = 520, h = 400, shackle = true, keyhole = true, lines = false, back = true } = {}) {
  const x = cx - w / 2, y = cy - h / 2, r = 88;
  const sw = 64, sx = w * 0.29;
  return `
  ${back ? `<rect x="${x + 40}" y="${y - 34}" width="${w}" height="${h}" rx="${r}" fill="${C.back}" transform="rotate(8 ${cx} ${cy})"/>` : ''}
  ${shackle ? `<path d="M ${cx - sx} ${y + 10} V ${y - 90} A ${sx} ${sx} 0 0 1 ${cx + sx} ${y - 90} V ${y + 10}" fill="none" stroke="${C.white}" stroke-width="${sw}" stroke-linecap="round"/>` : ''}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#card)"/>
  ${lines ? `<rect x="${x + 70}" y="${cy - 70}" width="${w * 0.5}" height="34" rx="17" fill="${C.white}"/><rect x="${x + 70}" y="${cy}" width="${w * 0.32}" height="26" rx="13" fill="${C.white}" opacity=".55"/>` : ''}
  ${keyhole ? `<circle cx="${lines ? x + w - 120 : cx}" cy="${cy - 22}" r="44" fill="${C.night}"/><rect x="${(lines ? x + w - 120 : cx) - 18}" y="${cy - 10}" width="36" height="96" rx="18" fill="${C.night}"/>` : ''}`;
}

function svg(body, { size = 1024, bg = true, round = 0 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.night2}"/><stop offset="1" stop-color="${C.night}"/></linearGradient>
    <linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.blue2}"/><stop offset="1" stop-color="${C.blue}"/></linearGradient>
  </defs>
  ${bg ? `<rect width="1024" height="1024" rx="${round}" fill="url(#bg)"/>` : ''}
  ${body}
</svg>`;
}

const variants = {
  /** A: padlock whose body is the word card, tilted card behind. */
  a: svg(lock({})),
  /** B: card with text lines + small keyhole, shackle on top. */
  b: svg(lock({ lines: true })),
  /** C: no back card, bigger lock, green time dot. */
  c: svg(lock({ back: false, w: 560, h: 430 }) + `<circle cx="770" cy="300" r="70" fill="${C.green}"/>`),
};

module.exports = { svg, lock, variants, C };
