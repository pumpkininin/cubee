import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalUrl, parseYouTube } from '../src/video.js';
import { publishToGitHub } from '../src/admin.js';
import { CASES } from '../src/cases.js';

test('reads the usual YouTube link shapes', () => {
  assert.deepEqual(parseYouTube('https://www.youtube.com/watch?v=YvgWA5n7-y0'), { id: 'YvgWA5n7-y0', start: 0 });
  assert.deepEqual(parseYouTube('https://youtu.be/YvgWA5n7-y0?t=95'), { id: 'YvgWA5n7-y0', start: 95 });
  assert.deepEqual(parseYouTube('https://m.youtube.com/watch?v=YvgWA5n7-y0&t=1m35s'), { id: 'YvgWA5n7-y0', start: 95 });
  assert.deepEqual(parseYouTube('https://www.youtube.com/shorts/YvgWA5n7-y0'), { id: 'YvgWA5n7-y0', start: 0 });
  assert.deepEqual(parseYouTube('https://www.youtube.com/embed/YvgWA5n7-y0?start=12'), { id: 'YvgWA5n7-y0', start: 12 });
  assert.equal(parseYouTube('https://vimeo.com/123456'), null);
  assert.equal(parseYouTube('not a link'), null);
  assert.equal(canonicalUrl({ id: 'abc123def45', start: 90 }), 'https://www.youtube.com/watch?v=abc123def45&t=90');
});

test('case list has 123 unique ids', () => {
  assert.equal(CASES.length, 1 + 41 + 57 + 21 + 3);
  assert.equal(new Set(CASES.map((c) => c.id)).size, CASES.length);
  assert.ok(CASES.some((c) => c.id === 'pll-y'));
});

test('publishing sends the file with the current sha', async () => {
  const calls = [];
  const fetchImpl = async (url, opts = {}) => {
    calls.push({ url, opts });
    if (!opts.method) return { ok: true, status: 200, json: async () => ({ sha: 'old-sha' }) };
    return { ok: true, status: 200, json: async () => ({ commit: { html_url: 'https://github.com/o/r/commit/1' } }) };
  };
  const res = await publishToGitHub({ repo: 'o/r', branch: 'main', token: 't', message: 'm', content: '{"a":"é"}\n', fetchImpl });
  assert.equal(res.commit.html_url, 'https://github.com/o/r/commit/1');
  assert.match(calls[0].url, /repos\/o\/r\/contents\/src\/data\/videos\.json\?ref=main$/);
  const body = JSON.parse(calls[1].opts.body);
  assert.equal(body.sha, 'old-sha');
  assert.equal(Buffer.from(body.content, 'base64').toString('utf8'), '{"a":"é"}\n');
  assert.equal(calls[1].opts.headers.Authorization, 'Bearer t');
});

test('publishing explains a rejected token', async () => {
  const fetchImpl = async () => ({ ok: false, status: 401, json: async () => ({ message: 'Bad credentials' }) });
  await assert.rejects(publishToGitHub({ repo: 'o/r', branch: 'main', token: 'x', message: 'm', content: '{}', fetchImpl }), /token/);
});
