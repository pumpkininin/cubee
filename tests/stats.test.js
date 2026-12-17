import test from 'node:test';
import assert from 'node:assert/strict';
import { DNF, averageOf, best, bestAverageOf, formatSolve, formatTime, mean, trimmedAverage } from '../src/stats.js';

const s = (ms, penalty = null) => ({ ms, penalty });

test('formats times', () => {
  assert.equal(formatTime(9876), '9.87');
  assert.equal(formatTime(62345), '1:02.34');
  assert.equal(formatTime(DNF), 'DNF');
  assert.equal(formatTime(null), '–');
  assert.equal(formatSolve(s(10000, '+2')), '12.00+');
  assert.equal(formatSolve(s(10000, 'DNF')), 'DNF(10.00)');
});

test('ao5 drops best and worst', () => {
  assert.equal(trimmedAverage([s(10000), s(12000), s(11000), s(20000), s(9000)]), 11000);
  // one DNF is the worst and is dropped
  assert.equal(trimmedAverage([s(10000), s(12000), s(11000), s(1, 'DNF'), s(9000)]), 11000);
  // two DNFs make the average DNF
  assert.equal(trimmedAverage([s(10000), s(1, 'DNF'), s(11000), s(1, 'DNF'), s(9000)]), DNF);
  // +2 counts
  assert.equal(trimmedAverage([s(10000), s(10000, '+2'), s(11000), s(20000), s(9000)]), 11000);
});

test('rolling and best averages', () => {
  const list = [12, 11, 10, 13, 14, 9, 8].map((x) => s(x * 1000));
  assert.equal(averageOf(list, 5, 3), null);
  assert.equal(averageOf(list, 5), (10000 + 13000 + 9000) / 3);
  assert.equal(bestAverageOf(list, 5), Math.min(12000, (11000 + 10000 + 13000) / 3, (10000 + 13000 + 9000) / 3));
  assert.equal(best(list), 8000);
  assert.equal(mean([s(10000), s(20000), s(5, 'DNF')]), 15000);
});
