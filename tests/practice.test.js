import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/cube.js';
import { ALGS } from '../src/data/algs.js';
import { EOLL, caseState, pllId } from '../src/cases.js';
import { START, STEP_DONE, aufFor, makeSetup, toFaceMoves } from '../src/practice-core.js';

let seed = 99;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('toFaceMoves keeps centres still and has the same effect on the pieces', () => {
  for (const alg of ["r U R' U' r' F R F'", "M2 U M2 U2 M2 U M2", "x R2 D2 R U R' D2 R U' R x'", "y' f R U R' U' f' E S'", "Rw U Rw' l d b"]) {
    const faces = toFaceMoves(alg);
    assert.ok(faces.every((m) => 'URFDLB'.includes(m.base)), alg);
    const a = C.applyMoves(START, faces);
    for (let f = 0; f < 6; f++) assert.equal(a[f * 9 + 4], START[f * 9 + 4], alg);
    // same as doing the original and turning the whole cube back so the centres match
    const b = C.applyMoves(START, alg);
    const back = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((p) => ['', 'y', 'y2', "y'"].map((q) => `${p} ${q}`.trim()))
      .map((r) => (r ? C.applyMoves(b, r) : b)).find((s) => s[4] === a[4] && s[22] === a[22]);
    assert.equal(back, a, alg);
  }
});

const groups = [
  ...ALGS.f2l.map((c) => ({ id: c.id, group: 'F2L', algs: c.algs.fr })),
  ...ALGS.oll.map((c) => ({ id: c.id, group: 'OLL', algs: c.algs })),
  ...ALGS.pll.map((c) => ({ id: pllId(c), group: 'PLL', algs: c.algs })),
  ...EOLL.map((c) => ({ id: c.id, group: 'EOLL', algs: [c.alg] })),
];

test('every setup makes its case: the main algorithm solves it after a U turn', () => {
  for (const c of groups) {
    for (let k = 0; k < 6; k++) {
      const s = makeSetup(c.algs, { rand });
      assert.ok(s.moves.every((m) => 'URFDLB'.includes(m.base)), `${c.id}: ${s.setup}`);
      assert.equal(C.applyMoves(START, s.setup), s.state);
      assert.notEqual(aufFor(s.state, c.algs[0], c.group), null, `${c.id}: setup ${s.setup} not solved by ${c.algs[0]}`);
    }
  }
});

test('without AUF the setup from the main algorithm makes exactly the pictured case', () => {
  for (const c of groups.filter((g) => g.group !== 'F2L')) {
    const s = makeSetup([c.algs[0]], { auf: false });
    assert.equal(s.state, caseState(c.algs[0]), c.id);
  }
});

test('every case picture is solved by its main algorithm (F2L slots included)', () => {
  for (const c of groups) assert.notEqual(aufFor(caseState(c.algs[0]), c.algs[0], c.group), null, c.id);
  for (const c of ALGS.f2l) for (const slot of ['fl', 'bl', 'br']) {
    const s = caseState(c.algs[slot][0]);
    assert.ok(STEP_DONE.F2L(C.applyMoves(s, c.algs[slot][0])), `${c.id} ${slot}`);
  }
});
