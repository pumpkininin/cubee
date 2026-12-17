// Facelet model of a 3x3x3 cube.
//
// A state is a 54-character string of colour letters, faces in the order U R F D L B,
// nine stickers per face read row by row (the Kociemba layout):
//   U: seen from above, back edge at the top.     D: seen from below, front edge at the top.
//   R, F, L, B: seen from outside, U edge at the top.
// Centres are part of the state, so whole-cube rotations (x, y, z) are real moves and
// every "is it solved" check compares stickers with the centre of the face they sit on.
//
// Geometry: x points right (R), y up (U), z to the front (F). Every move is a quarter turn
// of some layers about one axis, so all moves (faces, wide, slices, rotations) are
// generated from one routine instead of hand-written cycles.

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
export const SOLVED = 'WWWWWWWWWRRRRRRRRRGGGGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB';
export const COLOR_NAMES = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' };

function stickerGeometry(f, r, c) {
  switch (f) {
    case 0: return { pos: [c - 1, 1, r - 1], n: [0, 1, 0] }; // U
    case 1: return { pos: [1, 1 - r, 1 - c], n: [1, 0, 0] }; // R
    case 2: return { pos: [c - 1, 1 - r, 1], n: [0, 0, 1] }; // F
    case 3: return { pos: [c - 1, -1, 1 - r], n: [0, -1, 0] }; // D
    case 4: return { pos: [-1, 1 - r, c - 1], n: [-1, 0, 0] }; // L
    default: return { pos: [1 - c, 1 - r, -1], n: [0, 0, -1] }; // B
  }
}

export const GEOM = [];
for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) GEOM.push(stickerGeometry(f, r, c));
const geomKey = (p, n) => p.join(',') + '|' + n.join(',');
const INDEX_BY_GEOM = new Map(GEOM.map((g, i) => [geomKey(g.pos, g.n), i]));
export const stickerAt = (pos, n) => INDEX_BY_GEOM.get(geomKey(pos, n));

// Rotate a vector a quarter turn about an axis. sign +1 = clockwise as seen from the
// positive end of the axis (the way R, U and F turn); sign -1 = the other way.
function rot(v, axis, sign) {
  const [x, y, z] = v;
  if (axis === 0) return sign > 0 ? [x, z, -y] : [x, -z, y];
  if (axis === 1) return sign > 0 ? [-z, y, x] : [z, y, -x];
  return sign > 0 ? [y, -x, z] : [-y, x, z];
}

// base -> [axis, layers, sign]
export const MOVE_DEFS = {
  R: [0, [1], 1], L: [0, [-1], -1], M: [0, [0], -1], r: [0, [0, 1], 1], l: [0, [-1, 0], -1], x: [0, [-1, 0, 1], 1],
  U: [1, [1], 1], D: [1, [-1], -1], E: [1, [0], -1], u: [1, [0, 1], 1], d: [1, [-1, 0], -1], y: [1, [-1, 0, 1], 1],
  F: [2, [1], 1], B: [2, [-1], -1], S: [2, [0], 1], f: [2, [0, 1], 1], b: [2, [-1, 0], -1], z: [2, [-1, 0, 1], 1],
};
export const isRotation = (base) => base === 'x' || base === 'y' || base === 'z';

// PERMS[base][amount] : sticker i moves to PERMS[...][i]
const PERMS = {};
for (const [base, [axis, layers, sign]] of Object.entries(MOVE_DEFS)) {
  const q = GEOM.map((g, i) => (layers.includes(g.pos[axis]) ? stickerAt(rot(g.pos, axis, sign), rot(g.n, axis, sign)) : i));
  const q2 = q.map((j) => q[j]);
  const q3 = q2.map((j) => q[j]);
  PERMS[base] = [null, q, q2, q3];
}

const TOKEN = /([URFDLBMES]w?|[xyzrludfb])(\d*)('?)(\d*)/g;
const WIDE = { Rw: 'r', Lw: 'l', Uw: 'u', Dw: 'd', Fw: 'f', Bw: 'b' };

/** Parse an algorithm string such as "R U2' (r U r') y Rw". Returns [{base, amount}] (amount 1..3). */
export function parseAlg(text) {
  const moves = [];
  const clean = text.replace(/[()[\]]/g, ' ');
  let m;
  let last = 0;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(clean))) {
    if (clean.slice(last, m.index).trim()) throw new Error(`Cannot read "${clean.slice(last, m.index).trim()}"`);
    last = TOKEN.lastIndex;
    const base = WIDE[m[1]] || m[1];
    if (m[1].endsWith('w') && !WIDE[m[1]]) throw new Error(`Cannot read "${m[0]}"`);
    const n = Number(m[2] || m[4] || 1) % 4;
    const amount = m[3] ? (4 - n) % 4 : n;
    if (amount) moves.push({ base, amount });
  }
  if (clean.slice(last).trim()) throw new Error(`Cannot read "${clean.slice(last).trim()}"`);
  return moves;
}

export const moveToString = ({ base, amount }) => base + (amount === 2 ? '2' : amount === 3 ? "'" : '');
export const algToString = (moves) => moves.map(moveToString).join(' ');
export const invertAlg = (moves) => moves.slice().reverse().map(({ base, amount }) => ({ base, amount: (4 - amount) % 4 }));

/** Merge neighbouring turns of the same layer(s): U U -> U2, U U' -> nothing. */
export function simplify(moves) {
  const out = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.base === m.base) {
      const amount = (last.amount + m.amount) % 4;
      if (amount) out[out.length - 1] = { base: m.base, amount };
      else out.pop();
    } else out.push({ ...m });
  }
  return out;
}

/** Slice-turn metric move count, rotations not counted. */
export const moveCount = (moves) => moves.filter((m) => !isRotation(m.base)).length;

export function applyMove(state, { base, amount }) {
  const p = PERMS[base][amount];
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[p[i]] = state[i];
  return out.join('');
}

export function applyMoves(state, moves) {
  if (typeof moves === 'string') moves = parseAlg(moves);
  return applyPerm(state, composeMoves(moves));
}

/** One permutation that does a whole move sequence. */
export function composeMoves(moves) {
  let p = Array.from({ length: 54 }, (_, i) => i);
  for (const { base, amount } of moves) {
    const q = PERMS[base][amount];
    p = p.map((j) => q[j]);
  }
  return p;
}

export const composePerms = (a, b) => a.map((j) => b[j]); // a then b

export function applyPerm(state, p) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[p[i]] = state[i];
  return out.join('');
}

// ---- pieces ---------------------------------------------------------------

const byPos = new Map();
GEOM.forEach((g, i) => {
  const k = g.pos.join(',');
  if (!byPos.has(k)) byPos.set(k, []);
  byPos.get(k).push(i);
});
const nonZero = (p) => p.filter((v) => v !== 0).length;
export const EDGES = [];
export const CORNERS = [];
for (const [k, list] of byPos) {
  const nz = nonZero(k.split(',').map(Number));
  if (nz === 2) EDGES.push(list);
  if (nz === 3) CORNERS.push(list);
}
export const faceOf = (i) => Math.floor(i / 9);
export const centerColor = (state, face) => state[face * 9 + 4];
export const isPieceSolved = (state, piece) => piece.every((i) => state[i] === state[faceOf(i) * 9 + 4]);

export const isSolved = (state) => {
  for (let f = 0; f < 6; f++) for (let k = 0; k < 9; k++) if (state[f * 9 + k] !== state[f * 9 + 4]) return false;
  return true;
};

export function faceWithCenter(state, color) {
  for (let f = 0; f < 6; f++) if (state[f * 9 + 4] === color) return f;
  return -1;
}

/** Edges touching the face whose centre is `color`, solved relative to the centres. */
export function isCrossSolved(state, color) {
  const f = faceWithCenter(state, color);
  return EDGES.filter((e) => e.some((i) => faceOf(i) === f)).every((e) => isPieceSolved(state, e));
}

/**
 * F2L slots around the face whose centre is `color` (the cross face). Each slot is a corner
 * plus the edge between the same two side faces. Slots are keyed by their two side colours
 * so they stay the same slot whatever way the cube is held.
 */
export function slots(state, color) {
  const f = faceWithCenter(state, color);
  const result = [];
  for (const corner of CORNERS) {
    if (!corner.some((i) => faceOf(i) === f)) continue;
    const sideFaces = corner.map(faceOf).filter((g) => g !== f);
    const edge = EDGES.find((e) => e.every((i) => sideFaces.includes(faceOf(i))));
    const key = sideFaces.map((g) => state[g * 9 + 4]).sort().join('');
    result.push({ key, corner, edge, solved: isPieceSolved(state, corner) && isPieceSolved(state, edge) });
  }
  return result;
}

export const solvedSlotKeys = (state, color) => slots(state, color).filter((s) => s.solved).map((s) => s.key);

/** Where the slot with the given colours sits as the cube is held now: FR, FL, BL or BR (cross on D). */
export function slotPosition(state, key) {
  const names = { '1,1': 'FR', '-1,1': 'FL', '-1,-1': 'BL', '1,-1': 'BR' };
  for (const corner of CORNERS) {
    const g = GEOM[corner[0]];
    if (g.pos[1] !== -1) continue;
    const k = corner.map(faceOf).filter((f) => f !== 3).map((f) => state[f * 9 + 4]).sort().join('');
    if (k === key) return names[`${g.pos[0]},${g.pos[2]}`];
  }
  return '?';
}

export function isLastLayerOriented(state) {
  for (let k = 0; k < 9; k++) if (state[k] !== state[4]) return false;
  return true;
}

// ---- scrambles --------------------------------------------------------------

export function randomScramble(length = 21, rand = Math.random) {
  const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
  const axisOf = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
  const out = [];
  while (out.length < length) {
    const f = faces[Math.floor(rand() * 6)];
    const n = out.length;
    if (n && out[n - 1].base === f) continue;
    if (n > 1 && axisOf[out[n - 1].base] === axisOf[f] && out[n - 2].base === f) continue;
    out.push({ base: f, amount: 1 + Math.floor(rand() * 3) });
  }
  return algToString(out);
}
