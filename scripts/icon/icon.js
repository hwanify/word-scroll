/**
 * The logo as SVG: a frog that keeps its mouth shut, looking down at it. Shut is locked.
 * The colours are the feed's: the blue question card and the green after a right answer.
 */
const C = { night: '#14161B', blue: '#2F5BFF', green: '#3BE08A', white: '#FFFFFF' };

const EYES = [
  { x: 300, look: 52 },
  { x: 724, look: -52 },
];

function face() {
  const lids = EYES.map((e) => `<circle cx="${e.x}" cy="372" r="200" fill="${C.green}"/>`).join('');
  const eyes = EYES.map(
    (e) => `<circle cx="${e.x}" cy="372" r="146" fill="${C.white}"/><circle cx="${e.x + e.look}" cy="412" r="66" fill="${C.night}"/>`,
  ).join('');
  return `${lids}${eyes}<path d="M176 736H848" stroke="${C.night}" stroke-width="44" stroke-linecap="round"/>`;
}

const svg = (view, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${view}">${body}
</svg>`;

/** The icon: the frog fills the blue tile up to its edges. `round`: the tile's corner radius. */
function tile({ round = 0 } = {}) {
  return svg(
    '0 0 1024 1024',
    `<clipPath id="tile"><rect width="1024" height="1024" rx="${round}"/></clipPath><g clip-path="url(#tile)">
  <rect width="1024" height="1024" fill="${C.blue}"/>
  <path fill="${C.green}" d="M0 1024V700C70 520 270 420 512 420S954 520 1024 700V1024Z"/>${face()}</g>`,
  );
}

/** The whole head on its own, with nothing behind it. */
function head() {
  return svg(
    '-36 10 1096 1096',
    `<path fill="${C.green}" d="M512 420C770 420 1010 540 1010 730S790 944 512 944S14 920 14 730S254 420 512 420Z"/>${face()}`,
  );
}

module.exports = { tile, head };
