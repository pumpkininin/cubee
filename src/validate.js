// Check that a painted facelet string is a real, solvable cube.

import { CORNERS, EDGES, GEOM, faceOf } from './cube.js';

// Order a piece's stickers: corners start with the U/D sticker and go clockwise seen from
// outside; edges start with the U/D sticker, or the F/B sticker for middle-layer edges.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const ORDERED_CORNERS = CORNERS.map((c) => {
  const first = c.find((i) => GEOM[i].n[1] !== 0);
  const rest = c.filter((i) => i !== first);
  const pos = GEOM[first].pos;
  // clockwise seen from outside: n0 x n1 points into the cube for clockwise order
  const [a, b] = rest;
  return dot(cross(GEOM[a].n, GEOM[b].n), pos) > 0 ? [first, b, a] : [first, a, b];
});
const ORDERED_EDGES = EDGES.map((e) => {
  const first = e.find((i) => GEOM[i].n[1] !== 0) ?? e.find((i) => GEOM[i].n[2] !== 0);
  return [first, e.find((i) => i !== first)];
});

function parity(perm) {
  const seen = new Array(perm.length).fill(false);
  let p = 0;
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue;
    let len = 0;
    for (let j = i; !seen[j]; j = perm[j]) { seen[j] = true; len++; }
    p += len - 1;
  }
  return p % 2;
}

/** Returns null if the state is a valid cube, or a message saying what is wrong. */
export function validateState(state) {
  if (typeof state !== 'string' || state.length !== 54) return 'A cube has 54 stickers.';
  const centers = [0, 1, 2, 3, 4, 5].map((f) => state[f * 9 + 4]);
  if (new Set(centers).size !== 6) return 'The six centres must all be different colours.';
  for (const c of centers) {
    const n = [...state].filter((x) => x === c).length;
    if (n !== 9) return `There are ${n} stickers of one colour (${c}); every colour needs exactly 9.`;
  }
  const faceColor = (i) => centers[faceOf(i)];
  const homeCorners = ORDERED_CORNERS.map((c) => c.map(faceColor));
  const homeEdges = ORDERED_EDGES.map((e) => e.map(faceColor));

  const cornerPerm = [];
  let twist = 0;
  for (const c of ORDERED_CORNERS) {
    const cols = c.map((i) => state[i]);
    let found = -1;
    for (let k = 0; k < 8 && found < 0; k++) {
      for (let o = 0; o < 3; o++) {
        if ([0, 1, 2].every((j) => homeCorners[k][j] === cols[(j + o) % 3])) { found = k; twist += o; break; }
      }
    }
    if (found < 0) return `A corner has colours ${cols.join('-')}, which no real corner has.`;
    if (cornerPerm.includes(found)) return `The corner ${cols.join('-')} appears twice.`;
    cornerPerm.push(found);
  }
  const edgePerm = [];
  let flip = 0;
  for (const e of ORDERED_EDGES) {
    const cols = e.map((i) => state[i]);
    let found = -1;
    for (let k = 0; k < 12 && found < 0; k++) {
      if (homeEdges[k][0] === cols[0] && homeEdges[k][1] === cols[1]) found = k;
      else if (homeEdges[k][0] === cols[1] && homeEdges[k][1] === cols[0]) { found = k; flip++; }
    }
    if (found < 0) return `An edge has colours ${cols.join('-')}, which no real edge has.`;
    if (edgePerm.includes(found)) return `The edge ${cols.join('-')} appears twice.`;
    edgePerm.push(found);
  }
  if (twist % 3) return 'One corner is twisted. Check the corner stickers.';
  if (flip % 2) return 'One edge is flipped. Check the edge stickers.';
  if (parity(cornerPerm) !== parity(edgePerm)) return 'Two pieces are swapped. Check the stickers.';
  return null;
}
