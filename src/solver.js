// CFOP solver: optimal cross by table search, then F2L, OLL and PLL by trying every
// known case algorithm (with rotations and U adjustments) and keeping the shortest one
// that does the job. Recognition is therefore exact: an algorithm is only chosen if
// applying it really solves the step.

import {
  EDGES, GEOM, SOLVED, algToString, applyMoves, applyPerm, centerColor, composeMoves, composePerms,
  faceOf, isCrossSolved, isLastLayerOriented, isRotation, isSolved, moveCount, parseAlg, simplify,
  slotPosition, slots, solvedSlotKeys,
} from './cube.js';
import { ALGS } from './data/algs.js';

const SLOT_NAMES = { fr: 'front-right', fl: 'front-left', bl: 'back-left', br: 'back-right' };

// The source data calls the Y permutation "U Permutation"; its algorithm is a Y perm.
const PLL_FIXES = { U: { id: 'y', name: 'Y Permutation' } };

const permCache = new Map();
function permOf(text) {
  let p = permCache.get(text);
  if (!p) {
    p = composeMoves(parseAlg(text));
    permCache.set(text, p);
  }
  return p;
}

const ROTATIONS = ['', 'y', "y'", 'y2'];
const AUFS = ['', 'U', "U'", 'U2'];

function cost(moves) {
  return moveCount(moves) + 0.6 * moves.filter((m) => isRotation(m.base)).length;
}

// ---- cross ------------------------------------------------------------------

// Rotation that brings the centre of a given colour to the bottom.
function rotationToBottom(state, color) {
  for (const r of ['', 'z2', 'x', "x'", 'z', "z'"]) {
    const s = r ? applyMoves(state, r) : state;
    if (centerColor(s, 3) === color) return r;
  }
  throw new Error(`No centre has colour ${color}`);
}

const FACE_TURNS = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
const EDGE_STICKERS = EDGES.flat();
const EDGE_ID = new Map(EDGE_STICKERS.map((s, i) => [s, i]));
const TURN_MAPS = FACE_TURNS.map((t) => {
  const p = permOf(t);
  return EDGE_STICKERS.map((s) => EDGE_ID.get(p[s]));
});

/** Optimal cross (fewest face turns) for the cross on D, by breadth-first search from the goal. */
export function solveCross(state) {
  const color = centerColor(state, 3);
  const tracked = []; // [current edge-sticker id, goal edge-sticker id] for the four cross edges
  for (const e of EDGES) {
    const i = e.find((s) => state[s] === color);
    if (i === undefined) continue;
    const other = state[e.find((s) => s !== i)];
    const goalEdge = EDGES.find((g) => g.some((s) => faceOf(s) === 3) && g.some((s) => faceOf(s) !== 3 && centerColor(state, faceOf(s)) === other));
    tracked.push([EDGE_ID.get(i), EDGE_ID.get(goalEdge.find((s) => faceOf(s) === 3))]);
  }
  if (tracked.length !== 4) throw new Error('The cross colour does not appear on exactly four edges');

  const enc = (a, b, c, d) => ((a * 24 + b) * 24 + c) * 24 + d;
  const dist = new Uint8Array(24 ** 4).fill(255);
  const goal = enc(...tracked.map((t) => t[1]));
  const queue = new Int32Array(24 ** 4);
  let head = 0;
  let tail = 0;
  dist[goal] = 0;
  queue[tail++] = goal;
  const start = enc(...tracked.map((t) => t[0]));
  while (head < tail && dist[start] === 255) {
    const code = queue[head++];
    const d = code % 24, c = Math.floor(code / 24) % 24, b = Math.floor(code / 576) % 24, a = Math.floor(code / 13824);
    for (const m of TURN_MAPS) {
      const n = enc(m[a], m[b], m[c], m[d]);
      if (dist[n] === 255) {
        dist[n] = dist[code] + 1;
        queue[tail++] = n;
      }
    }
  }
  const moves = [];
  let cur = tracked.map((t) => t[0]);
  while (dist[enc(...cur)] > 0) {
    const here = dist[enc(...cur)];
    const k = TURN_MAPS.findIndex((m) => dist[enc(...cur.map((x) => m[x]))] === here - 1);
    moves.push(FACE_TURNS[k]);
    cur = cur.map((x) => TURN_MAPS[k][x]);
  }
  return parseAlg(moves.join(' '));
}

// ---- F2L --------------------------------------------------------------------

function f2lCandidates() {
  const list = [];
  for (const rot of ROTATIONS) {
    for (const c of ALGS.f2l) {
      for (const slot of rot ? ['fr'] : ['fr', 'fl', 'bl', 'br']) {
        c.algs[slot].forEach((alg, variant) => list.push({ rot, slot, alg, variant, c }));
      }
    }
  }
  return list;
}
let F2L_CANDIDATES;

function findF2LStep(state, cross, solvedKeys) {
  F2L_CANDIDATES ||= f2lCandidates();
  let best = null;
  for (const auf of AUFS) {
    for (const cand of F2L_CANDIDATES) {
      const pre = [cand.rot, auf].filter(Boolean).join(' ');
      const p = pre ? composePerms(permOf(pre), permOf(cand.alg)) : permOf(cand.alg);
      const s = applyPerm(state, p);
      if (centerColor(s, 3) !== cross || !isCrossSolved(s, cross)) continue;
      const now = solvedSlotKeys(s, cross);
      if (now.length <= solvedKeys.length || !solvedKeys.every((k) => now.includes(k))) continue;
      const moves = simplify(parseAlg(`${pre} ${cand.alg}`));
      const score = cost(moves) + (cand.variant ? 2 : 0) - 3 * (now.length - solvedKeys.length - 1);
      if (!best || score < best.score) best = { score, moves, s, cand, pre, now };
    }
  }
  return best;
}

const EXTRACT = { FR: "R U R'", FL: "L' U' L", BL: 'L U L\'', BR: "R' U' R" };

function f2lStep(state, cross, pairNumber) {
  const before = solvedSlotKeys(state, cross);
  const direct = findF2LStep(state, cross, before);
  if (direct) return [makeF2LStep(state, direct, before, pairNumber)];

  // A piece is stuck in a wrong slot: take it out with a basic insert, then solve a pair.
  let best = null;
  for (const slot of slots(state, cross).filter((s) => !s.solved)) {
    const pos = slotPosition(state, slot.key);
    for (const auf of AUFS) {
      const extraction = `${auf} ${EXTRACT[pos]}`.trim();
      const s1 = applyMoves(state, extraction);
      const next = findF2LStep(s1, cross, before);
      if (!next) continue;
      const total = cost(parseAlg(extraction)) + next.score;
      if (!best || total < best.total) best = { total, extraction, s1, next, pos };
    }
  }
  if (!best) throw new Error('F2L: no algorithm found for this position');
  return [
    {
      stage: 'F2L', title: `F2L pair ${pairNumber}: free a trapped piece`,
      caseId: null, caseName: `Take the stuck piece out of the ${best.pos} slot`,
      detail: 'A corner or edge needed for this pair is stuck in another empty slot. A basic insert moves it to the top layer.',
      moves: parseAlg(best.extraction), alg: parseAlg(best.extraction), setup: [], before: state, after: best.s1,
      videoQuery: 'F2L how to take out pieces stuck in wrong slot',
    },
    makeF2LStep(best.s1, best.next, before, pairNumber),
  ];
}

function makeF2LStep(state, found, before, pairNumber) {
  const { cand, pre, moves, s, now } = found;
  const newKeys = now.filter((k) => !before.includes(k));
  const colors = newKeys[0].split('').map((ch) => COLOR_WORD[ch]).join('/');
  const slotName = SLOT_NAMES[cand.slot];
  return {
    stage: 'F2L',
    title: `F2L pair ${pairNumber}${newKeys.length > 1 ? `+${pairNumber + 1}` : ''}: ${colors}`,
    caseId: cand.c.id,
    caseName: `${cand.c.name} (${cand.c.subset})`,
    detail: `${pre ? `Set up with ${pre}, then insert` : 'Insert'} into the ${slotName} slot.`,
    setup: parseAlg(pre),
    alg: parseAlg(cand.alg),
    moves,
    alternatives: cand.c.algs[cand.slot].filter((a) => a !== cand.alg),
    before: state,
    after: s,
    pairs: newKeys.length,
    videoQuery: `${cand.c.name} ${slotName === 'front-right' ? '' : slotName + ' slot '}finger tricks ${cand.alg}`,
  };
}

const COLOR_WORD = { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' };

// ---- last layer -----------------------------------------------------------

function f2lIntact(s, cross) {
  return centerColor(s, 3) === cross && isCrossSolved(s, cross) && solvedSlotKeys(s, cross).length === 4;
}

function solveOLL(state, cross) {
  if (isLastLayerOriented(state)) {
    return { stage: 'OLL', title: 'OLL', caseId: null, caseName: 'OLL skip', detail: 'The top face is already one colour.', moves: [], alg: [], setup: [], before: state, after: state, videoQuery: null };
  }
  let best = null;
  for (const auf of AUFS) {
    for (const c of ALGS.oll) {
      c.algs.forEach((alg, variant) => {
        const s = applyPerm(state, auf ? composePerms(permOf(auf), permOf(alg)) : permOf(alg));
        if (!isLastLayerOriented(s) || !f2lIntact(s, cross)) return;
        const moves = simplify(parseAlg(`${auf} ${alg}`));
        const score = cost(moves) + (variant ? 3 : 0);
        if (!best || score < best.score) best = { score, moves, s, c, alg, auf };
      });
    }
  }
  if (!best) throw new Error('OLL: no algorithm matched (is the cube state valid?)');
  return {
    stage: 'OLL', title: 'OLL', caseId: best.c.id, caseName: `${best.c.name} (${best.c.subset.replace(/-/g, ' ')})`,
    detail: best.auf ? `Turn the top (${best.auf}) so the pattern matches, then apply the algorithm.` : 'Apply the algorithm.',
    setup: parseAlg(best.auf), alg: parseAlg(best.alg), moves: best.moves,
    alternatives: best.c.algs.filter((a) => a !== best.alg), before: state, after: best.s,
    videoQuery: `${best.c.name} finger tricks`,
  };
}

function solvePLL(state) {
  if (isSolved(state)) {
    return { stage: 'PLL', title: 'PLL', caseId: null, caseName: 'PLL skip', detail: 'Already solved.', moves: [], alg: [], setup: [], before: state, after: state, videoQuery: null };
  }
  for (const auf of AUFS.slice(1)) {
    const s = applyMoves(state, auf);
    if (isSolved(s)) {
      return { stage: 'PLL', title: 'PLL', caseId: null, caseName: 'PLL skip', detail: 'Only the top layer needs turning.', moves: parseAlg(auf), alg: [], setup: parseAlg(auf), before: state, after: s, videoQuery: null };
    }
  }
  let best = null;
  for (const auf of AUFS) {
    for (const c of ALGS.pll) {
      c.algs.forEach((alg, variant) => {
        const base = applyPerm(state, auf ? composePerms(permOf(auf), permOf(alg)) : permOf(alg));
        for (const post of AUFS) {
          const s = post ? applyMoves(base, post) : base;
          if (!isSolved(s)) continue;
          const moves = simplify(parseAlg(`${auf} ${alg} ${post}`));
          const score = cost(moves) + (variant ? 3 : 0);
          if (!best || score < best.score) best = { score, moves, s, c, alg, auf, post };
        }
      });
    }
  }
  if (!best) throw new Error('PLL: no algorithm matched (is the cube state valid?)');
  const fix = PLL_FIXES[best.c.id] || {};
  const id = fix.id || best.c.id;
  const name = fix.name || best.c.name;
  return {
    stage: 'PLL', title: 'PLL', caseId: `pll-${id}`, caseName: name,
    detail: [best.auf && `Turn the top (${best.auf}) first`, 'apply the algorithm', best.post && `finish with ${best.post}`].filter(Boolean).join(', ') + '.',
    setup: parseAlg(best.auf), alg: parseAlg(best.alg), post: parseAlg(best.post), moves: best.moves,
    alternatives: best.c.algs.filter((a) => a !== best.alg), before: state, after: best.s,
    videoQuery: `${name.replace('Permutation', 'Perm')} finger tricks`,
  };
}

// ---- whole solve --------------------------------------------------------------

/**
 * Solve a cube state with CFOP.
 * @param {string} state 54-letter facelet string (see cube.js)
 * @param {string} crossColor colour letter to build the cross with (default: white)
 * @returns {{steps: object[], moves: object[]}}
 */
export function solveCFOP(state, crossColor = 'W') {
  const steps = [];
  const rotation = rotationToBottom(state, crossColor);
  let s = rotation ? applyMoves(state, rotation) : state;

  const cross = solveCross(s);
  const afterCross = applyMoves(s, cross);
  steps.push({
    stage: 'Cross', title: `Cross (${COLOR_WORD[crossColor]})`, caseId: 'cross', caseName: `${moveCount(cross)}-move cross`,
    detail: rotation ? `Hold the cube with the ${COLOR_WORD[crossColor]} centre on the bottom (${rotation}), then build the cross.` : 'Build the cross on the bottom.',
    setup: parseAlg(rotation), alg: cross, moves: [...parseAlg(rotation), ...cross], before: state, after: afterCross,
    videoQuery: 'CFOP cross tutorial finger tricks',
  });
  s = afterCross;

  let pair = 1;
  while (solvedSlotKeys(s, crossColor).length < 4) {
    for (const step of f2lStep(s, crossColor, pair)) {
      steps.push(step);
      s = step.after;
      pair += step.pairs || 0;
    }
  }

  const oll = solveOLL(s, crossColor);
  steps.push(oll);
  s = oll.after;
  const pll = solvePLL(s);
  steps.push(pll);

  const moves = steps.flatMap((st) => st.moves);
  if (applyMoves(state, moves) !== pll.after || !isSolved(pll.after)) throw new Error('Internal error: solution does not solve the cube');
  return { steps, moves, text: algToString(moves) };
}

export { SOLVED, GEOM };
