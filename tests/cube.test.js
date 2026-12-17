import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/cube.js';
import { validateState } from '../src/validate.js';

test('every move has order 4', () => {
  for (const b of Object.keys(C.MOVE_DEFS)) assert.equal(C.applyMoves(C.SOLVED, `${b} ${b} ${b} ${b}`), C.SOLVED, b);
});

test('sexy move has order 6 and slices match their definitions', () => {
  assert.equal(C.applyMoves(C.SOLVED, "R U R' U' ".repeat(6)), C.SOLVED);
  const eq = (a, b) => assert.equal(C.applyMoves(C.SOLVED, a), C.applyMoves(C.SOLVED, b), `${a} vs ${b}`);
  eq('M', "L' R x'");
  eq('E', "U D' y'");
  eq('S', "F' B z");
  eq('r', "R M'");
  eq('Rw', 'r');
  eq('d', "D E");
});

test('R turns the front column up', () => {
  const s = C.applyMoves(C.SOLVED, 'R');
  assert.equal(s.slice(0, 9), 'WWGWWGWWG');
});

test('parser reads common notation', () => {
  assert.equal(C.algToString(C.parseAlg("R2' (U' Rw) x2 r'2 [M2']")), "R2 U' r x2 r2 M2");
  assert.throws(() => C.parseAlg('R Q'));
});

test('simplify merges turns', () => {
  assert.equal(C.algToString(C.simplify(C.parseAlg("U U R R' U2 U"))), 'U');
});

test('validator accepts scrambles and rejects impossible cubes', () => {
  assert.equal(validateState(C.SOLVED), null);
  for (let i = 0; i < 50; i++) assert.equal(validateState(C.applyMoves(C.SOLVED, C.randomScramble())), null);
  const swap = (s, i, j) => { const a = [...s]; [a[i], a[j]] = [a[j], a[i]]; return a.join(''); };
  // flip the UF edge (U index 7, F index 1)
  assert.match(validateState(swap(C.SOLVED, 7, 19)), /flipped/);
  // twist the UFR corner (U 8, R 0, F 2): cycle three stickers
  const a = [...C.SOLVED]; [a[8], a[9], a[20]] = [a[20], a[8], a[9]];
  assert.match(validateState(a.join('')), /twisted/);
  // swap two edges' stickers: UF and UR edges
  let s = swap(C.SOLVED, 7, 5); s = swap(s, 19, 10);
  assert.match(validateState(s), /swapped/);
  assert.match(validateState(swap(C.SOLVED, 0, 4 + 9)), /centre|colour/);
});
