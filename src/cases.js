// Every case the solver can show, with a stable id used for video links.

import { CORNERS, EDGES, GEOM, SOLVED, applyMoves, invertAlg, isPieceSolved, parseAlg } from './cube.js';
import { ALGS } from './data/algs.js';

// The source data calls the Y permutation "U Permutation"; its algorithm is a Y perm.
export const PLL_FIXES = { U: { id: 'y', name: 'Y Permutation' } };
export const pllId = (c) => `pll-${(PLL_FIXES[c.id] || c).id}`;
export const pllName = (c) => (PLL_FIXES[c.id] || c).name;

const ORIENTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((a) => ['', 'y', 'y2', "y'"].map((b) => `${a} ${b}`.trim()));

/** The cube a case algorithm solves, held with yellow on top and green in front. */
export function caseState(alg) {
  const s = applyMoves(applyMoves(SOLVED, 'z2'), invertAlg(parseAlg(alg)));
  for (const r of ORIENTATIONS) {
    const t = r ? applyMoves(s, r) : s;
    if (t[4] === 'Y' && t[22] === 'G') return t;
  }
  return s;
}

export const CASES = [
  { id: 'cross', group: 'Cross', name: 'Cross', subset: 'general tips', alg: '' },
  ...ALGS.f2l.map((c) => ({ id: c.id, group: 'F2L', name: c.name, subset: c.subset, alg: c.algs.fr[0] })),
  ...ALGS.oll.map((c) => ({ id: c.id, group: 'OLL', name: c.name, subset: c.subset.replace(/-/g, ' '), alg: c.algs[0] })),
  ...ALGS.pll.map((c) => ({ id: pllId(c), group: 'PLL', name: pllName(c), subset: c.subset.replace(/-/g, ' '), alg: c.algs[0] })),
];

/**
 * F2L picture style: keep the colours of the pair being solved (the front-right slot's
 * corner and edge) and of solved pieces below the top layer; grey out everything else.
 */
export function maskF2L(state) {
  const pair = new Set([state[3 * 9 + 4], state[2 * 9 + 4], state[1 * 9 + 4]]); // D, F, R centres
  const out = [...state];
  for (const piece of [...CORNERS, ...EDGES]) {
    const colors = piece.map((i) => state[i]);
    const isPair = colors.every((c) => pair.has(c)) && colors.includes(state[22]) && colors.includes(state[13]);
    const keep = isPair || (GEOM[piece[0]].pos[1] < 1 && isPieceSolved(state, piece));
    if (!keep) for (const i of piece) out[i] = 'X';
  }
  return out.join('');
}
