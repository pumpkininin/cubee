// Practice setups: the moves that turn a solved cube into a chosen case.
//
// The setup is the inverse of one of the case's algorithms (picked at random, so it does
// not always spell out the algorithm being practised) with a random U turn before and after,
// rewritten with outer-face turns only. That way it is done without turning the cube over:
// hold it with yellow on top and green in front, the same way the algorithms are written.

import { SOLVED, algToString, applyMoves, invertAlg, isLastLayerOriented, isSolved, parseAlg, simplify } from './cube.js';

// Wide turns, slices and rotations written as outer turns plus a whole-cube rotation.
// (r = L x, M = R L' x', ...: same axis, so the parts commute.)
const AS_FACES = {
  r: [['L', 1]], l: [['R', 1]], u: [['D', 1]], d: [['U', 1]], f: [['B', 1]], b: [['F', 1]],
  M: [['R', 1], ['L', 3]], E: [['U', 1], ['D', 3]], S: [['F', 3], ['B', 1]],
};
const ROTATION_OF = { r: ['x', 1], l: ['x', 3], u: ['y', 1], d: ['y', 3], f: ['z', 1], b: ['z', 3], M: ['x', 3], E: ['y', 3], S: ['z', 1] };

/** The whole-cube turns an algorithm makes, in order (its rotations, plus those hidden in wide turns and slices). */
export function rotationsOf(moves) {
  if (typeof moves === 'string') moves = parseAlg(moves);
  return moves.flatMap(({ base, amount }) => {
    if (base === 'x' || base === 'y' || base === 'z') return [{ base, amount }];
    const r = ROTATION_OF[base];
    return r ? [{ base: r[0], amount: (r[1] * amount) % 4 }] : [];
  });
}
const LABELS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
const FACE_INDEX = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };

/**
 * Rewrite any move sequence with outer-face turns only (U R F D L B), keeping the centres
 * still. The pieces end up in the same places relative to the centres as with the original.
 */
export function toFaceMoves(moves) {
  if (typeof moves === 'string') moves = parseAlg(moves);
  let frame = LABELS; // which original face sits at each position after the rotations so far
  const out = [];
  const turn = (face, amount) => out.push({ base: frame[FACE_INDEX[face] * 9 + 4], amount });
  for (const { base, amount } of moves) {
    if (base === 'x' || base === 'y' || base === 'z') {
      frame = applyMoves(frame, [{ base, amount }]);
    } else if (AS_FACES[base]) {
      for (const [face, k] of AS_FACES[base]) turn(face, (k * amount) % 4);
      const [rot, k] = ROTATION_OF[base];
      frame = applyMoves(frame, [{ base: rot, amount: (k * amount) % 4 }]);
    } else {
      turn(base, amount);
    }
  }
  return simplifyAll(out);
}

// Merge turns of the same face, also across a turn of the opposite face (R L R -> R2 L).
const OPPOSITE = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
function simplifyAll(moves) {
  let cur = simplify(moves);
  for (;;) {
    const out = [];
    for (const m of cur) {
      const n = out.length;
      if (n >= 2 && out[n - 1].base === OPPOSITE[m.base] && out[n - 2].base === m.base) {
        const amount = (out[n - 2].amount + m.amount) % 4;
        const keep = out.pop();
        out.pop();
        if (amount) out.push({ base: m.base, amount });
        out.push(keep);
      } else out.push({ ...m });
    }
    const next = simplify(out);
    if (next.length === cur.length) return next;
    cur = next;
  }
}

/** The solved cube held for practice: yellow on top, green in front. */
export const START = applyMoves(SOLVED, 'z2');

const AUF = ['', 'U', 'U2', "U'"];

/**
 * A setup for a case. `algs` are the case's algorithms (the first is the main one).
 * Returns { setup, moves, state, algIndex }: the setup text, its moves, the cube it makes
 * (from START) and which algorithm it was built from.
 */
export function makeSetup(algs, { rand = Math.random, auf = true } = {}) {
  const usable = algs.map((a, i) => i).filter((i) => {
    try { parseAlg(algs[i]); return true; } catch { return false; }
  });
  const algIndex = usable[Math.floor(rand() * usable.length)] ?? 0;
  const pre = auf ? AUF[Math.floor(rand() * 4)] : '';
  const post = auf ? AUF[Math.floor(rand() * 4)] : '';
  // An algorithm can end with the cube held differently (it starts with y', say). Its
  // inverse starts from that grip, so turn into it first; the turns cancel out at the end.
  const alg = parseAlg(algs[algIndex]);
  const raw = [...parseAlg(pre), ...rotationsOf(alg), ...invertAlg(alg), ...parseAlg(post)];
  const moves = toFaceMoves(raw);
  // Never hand out an empty setup (a case that is already solved would look broken).
  if (!moves.length) return makeSetup(algs, { rand, auf });
  return { setup: algToString(moves), moves, state: applyMoves(START, moves), algIndex };
}

const F2L_DONE = (s) => {
  for (let f = 1; f < 6; f++) {
    if (f === 3) continue;
    for (let k = 3; k < 9; k++) if (s[f * 9 + k] !== s[f * 9 + 4]) return false;
  }
  for (let k = 0; k < 9; k++) if (s[27 + k] !== s[31]) return false;
  return true;
};

/** What "this step is done" means for each group, from the practice frame (yellow on top). */
export const STEP_DONE = {
  F2L: F2L_DONE,
  OLL: (s) => F2L_DONE(s) && isLastLayerOriented(s),
  EOLL: (s) => F2L_DONE(s) && [1, 3, 5, 7].every((k) => s[k] === s[4]),
  PLL: (s) => [0, 1, 2, 3].some((k) => isSolved(applyMoves(s, AUF[k]))),
};

/**
 * The U turn to do before `alg` so it solves the step from `state` ('' if none is needed),
 * or null if no U turn makes it work.
 */
export function aufFor(state, alg, group) {
  const done = STEP_DONE[group] || STEP_DONE.PLL;
  const moves = parseAlg(alg);
  for (const a of AUF) if (done(applyMoves(applyMoves(state, a), moves))) return a;
  return null;
}
