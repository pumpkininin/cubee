import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTimestamps } from '../src/timestamps.js';
import { canonicalUrl, embedUrl, parseYouTube } from '../src/video.js';

test('reads a YouTube chapter list', () => {
  const text = `0:00 Intro
0:45 OLL 1
1:30 OLL #2 (dot)
OLL 3 - 2:15
3:00 Outro
1:02:03 OLL 57`;
  const { matches, skipped } = parseTimestamps(text);
  assert.deepEqual(matches.map((m) => [m.id, m.start, m.end]), [
    ['oll-1', 45, 90], ['oll-2', 90, 135], ['oll-3', 135, 180], ['oll-57', 3723, null],
  ]);
  assert.deepEqual(skipped, ['0:00 Intro', '3:00 Outro']);
});

test('bare numbers use the chosen group, PLL names are recognised', () => {
  assert.deepEqual(parseTimestamps('0:10 Case 14\n0:40 #15\n1:00 99').matches.map((m) => m.id), ['oll-14', 'oll-15']);
  assert.deepEqual(parseTimestamps('0:10 T Perm\n0:50 Ua-perm\n1:20 Y permutation').matches.map((m) => m.id), ['pll-t', 'pll-ua', 'pll-y']);
  assert.deepEqual(parseTimestamps('0:10 Aa\n0:20 Jb', { defaultGroup: 'pll' }).matches.map((m) => m.id), ['pll-aa', 'pll-jb']);
  assert.deepEqual(parseTimestamps('2:05 F2L 41', { defaultGroup: 'oll' }).matches.map((m) => m.id), ['f2l-41']);
});

test('links keep a start and an end time', () => {
  assert.deepEqual(parseYouTube('https://www.youtube.com/watch?v=Q947zZRYMdg&t=45&end=90'), { id: 'Q947zZRYMdg', start: 45, end: 90 });
  assert.equal(canonicalUrl({ id: 'Q947zZRYMdg', start: 45, end: 90 }), 'https://www.youtube.com/watch?v=Q947zZRYMdg&t=45&end=90');
  assert.equal(embedUrl({ id: 'Q947zZRYMdg', start: 45, end: 90 }), 'https://www.youtube-nocookie.com/embed/Q947zZRYMdg?rel=0&start=45&end=90');
  assert.deepEqual(parseYouTube('https://youtu.be/Q947zZRYMdg'), { id: 'Q947zZRYMdg', start: 0 });
});
