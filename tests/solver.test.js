import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/cube.js';
import { solveCFOP } from '../src/solver.js';
import { ALGS } from '../src/data/algs.js';

let seed = 12345;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Algorithms are checked from the solved cube with yellow on D (the frame the data uses).
const F2L_OK = (s) => C.isCrossSolved(s, 'Y') && C.solvedSlotKeys(s, 'Y').length === 4;

test('every OLL algorithm keeps F2L and only changes the last layer', () => {
  for (const c of ALGS.oll) {
    for (const alg of c.algs) {
      const caseState = C.applyMoves(C.SOLVED, C.invertAlg(C.parseAlg(alg)));
      assert.ok(F2L_OK(caseState), `${c.id}: ${alg}`);
    }
    const primary = C.applyMoves(C.SOLVED, C.invertAlg(C.parseAlg(c.algs[0])));
    assert.ok(!C.isLastLayerOriented(primary), c.id);
  }
});

test('every F2L algorithm only uses its own slot', () => {
  for (const c of ALGS.f2l) {
    for (const [slot, algs] of Object.entries(c.algs)) {
      for (const alg of algs) {
        const s = C.applyMoves(C.SOLVED, C.invertAlg(C.parseAlg(alg)));
        assert.ok(C.isCrossSolved(s, 'Y'), `${c.id} ${slot}: ${alg}`);
        assert.equal(C.solvedSlotKeys(s, 'Y').length, 3, `${c.id} ${slot}: ${alg}`);
      }
    }
  }
});

test('PLL "U Permutation" entry is really a Y perm (diagonal corner swap plus an edge swap)', () => {
  const y = ALGS.pll.find((c) => c.id === 'U');
  let ok = false;
  for (const auf of ['', 'U', "U'", 'U2']) {
    const s = C.applyMoves(C.applyMoves(C.SOLVED, C.invertAlg(C.parseAlg(y.algs[0]))), auf);
    const corners = C.CORNERS.filter((c) => c.some((i) => C.faceOf(i) === 0) && !C.isPieceSolved(s, c));
    const edges = C.EDGES.filter((e) => e.some((i) => C.faceOf(i) === 0) && !C.isPieceSolved(s, e));
    if (corners.length === 2 && edges.length === 2) {
      const [p, q] = corners.map((c) => C.GEOM[c[0]].pos);
      if (p[0] !== q[0] && p[2] !== q[2]) ok = true;
    }
  }
  assert.ok(ok);
});

test('solves random scrambles, every step does what it says', () => {
  for (let i = 0; i < 40; i++) {
    const scramble = C.randomScramble(21, rand);
    const start = C.applyMoves(C.SOLVED, scramble);
    const { steps, moves } = solveCFOP(start);
    assert.ok(C.isSolved(C.applyMoves(start, moves)), scramble);
    let s = start;
    for (const st of steps) {
      assert.equal(st.before, s);
      s = C.applyMoves(s, st.moves);
      assert.equal(st.after, s, `${scramble}: ${st.title}`);
    }
    const pairs = steps.filter((st) => st.stage === 'F2L');
    assert.ok(pairs.length >= 1);
    const cross = steps[0];
    assert.ok(C.isCrossSolved(cross.after, 'W'));
    const oll = steps.find((st) => st.stage === 'OLL');
    assert.ok(C.isLastLayerOriented(oll.after));
  }
});

test('handles a solved cube and other cross colours', () => {
  const { steps } = solveCFOP(C.SOLVED);
  assert.equal(C.moveCount(steps.flatMap((s) => s.moves)), 0);
  for (const color of ['Y', 'G', 'R']) {
    const start = C.applyMoves(C.SOLVED, C.randomScramble(21, rand));
    const r = solveCFOP(start, color);
    assert.ok(C.isSolved(C.applyMoves(start, r.moves)));
    assert.ok(C.isCrossSolved(r.steps[0].after, color));
  }
});

test('2-look edge algorithms orient exactly the edges their names say', async () => {
  const { EOLL, TWO_LOOK, CASES, setupState } = await import('../src/cases.js');
  const badEdges = { 'eoll-line': 2, 'eoll-l': 2, 'eoll-dot': 4 };
  for (const c of EOLL) {
    const s = setupState(c.alg);
    assert.ok(C.isCrossSolved(s, 'W') && C.solvedSlotKeys(s, 'W').length === 4, `${c.id} keeps F2L`);
    const top = C.centerColor(s, 0);
    const bad = C.EDGES.filter((e) => e.some((i) => C.faceOf(i) === 0)).filter((e) => s[e.find((i) => C.faceOf(i) === 0)] !== top);
    assert.equal(bad.length, badEdges[c.id], c.id);
  }
  const ids = new Set(CASES.map((c) => c.id));
  for (const step of TWO_LOOK) for (const id of step.ids) assert.ok(ids.has(id), id);
});
