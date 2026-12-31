/**
 * 워드락 logo as SVG: a word card that swings open like a door. The blue card is the feed's
 * question card, the green behind it is the card after a right answer.
 */
const C = { night: '#14161B', blue: '#2F5BFF', green: '#3BE08A', white: '#FFFFFF' };

// The card's edges: hinge in the middle, the left edge is nearer, so it is taller by `NEAR` at each end.
const LEFT = 170, HINGE = 534, RIGHT = 856, TOP = 246, BOTTOM = 778, NEAR = 112, ROUND = 44;

/** From a spot on the flat card (0–1 across, 0–1 down) to where it is on the open card. */
function onCard(u, v) {
  const near = BOTTOM - TOP + NEAR * 2, far = BOTTOM - TOP;
  const w = 1 + u * (near / far - 1);
  const x = (LEFT + u * (HINGE * (near / far) - LEFT)) / w;
  const y = (TOP - NEAR + v * near + u * (TOP * (near / far) - (TOP - NEAR))) / w;
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
}
const shape = (spots) => `M${spots.map(([u, v]) => onCard(u, v)).join('L')}Z`;
const oval = (u, v, ru, rv) =>
  shape(Array.from({ length: 120 }, (_, i) => [u + ru * Math.cos((i / 60) * Math.PI), v + rv * Math.sin((i / 60) * Math.PI)]));

function mark() {
  const slope = (ROUND * NEAR) / (HINGE - LEFT);
  const top = TOP - NEAR, bottom = BOTTOM + NEAR;
  return `
  <path fill="${C.green}" d="M${HINGE - 2} ${TOP}H${RIGHT - ROUND}Q${RIGHT} ${TOP} ${RIGHT} ${TOP + ROUND}V${BOTTOM - ROUND}Q${RIGHT} ${BOTTOM} ${RIGHT - ROUND} ${BOTTOM}H${HINGE - 2}Z"/>
  <path fill="${C.blue}" d="M${HINGE} ${TOP}L${LEFT + ROUND} ${top + slope}Q${LEFT} ${top} ${LEFT} ${top + ROUND}V${bottom - ROUND}Q${LEFT} ${bottom} ${LEFT + ROUND} ${bottom - slope}L${HINGE} ${BOTTOM}Z"/>
  <path fill="${C.white}" fill-rule="evenodd" d="${oval(0.425, 0.515, 0.335, 0.205)}${oval(0.425, 0.515, 0.16, 0.098)}"/>
  <path fill="${C.white}" d="${shape([[0.625, 0.31], [0.82, 0.31], [0.82, 0.72], [0.625, 0.72]])}"/>`;
}

/** `bg`: on the dark tile. `round`: its corner radius. `crop`: how much to cut off each side. */
function logo({ bg = true, round = 0, crop = 0 } = {}) {
  const side = 1024 - crop * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${crop} ${crop} ${side} ${side}">${
    bg ? `<rect width="1024" height="1024" rx="${round}" fill="${C.night}"/>` : ''
  }${mark()}
</svg>`;
}

module.exports = { logo };
