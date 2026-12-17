// Read a list of timestamps (like a YouTube video's chapter list) and match each line to a case.
//
//   0:00 Intro                -> skipped (no case)
//   1:23 OLL 27 (Sune)        -> oll-27 at 83 s
//   OLL #5 - 4:05             -> oll-5 at 245 s
//   12:40 T Perm              -> pll-t
//   2:10 Case 14              -> 14 of the default group (e.g. oll-14)

const TIME = /(?:^|[^\d:])((?:\d{1,2}:)?\d{1,2}:\d{2})(?![\d:])/;
const PLL_NAMES = ['Aa', 'Ab', 'E', 'F', 'Ga', 'Gb', 'Gc', 'Gd', 'H', 'Ja', 'Jb', 'Na', 'Nb', 'Ra', 'Rb', 'T', 'Ua', 'Ub', 'V', 'Y', 'Z'];
const COUNTS = { oll: 57, f2l: 41 };

export function parseClock(text) {
  const parts = text.split(':').map(Number);
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

function caseFromText(text, defaultGroup) {
  const explicit = /\b(OLL|F2L)\s*(?:case\s*)?#?\s*(\d{1,2})\b/i.exec(text);
  if (explicit) {
    const g = explicit[1].toLowerCase();
    const n = Number(explicit[2]);
    return n >= 1 && n <= COUNTS[g] ? `${g}-${n}` : null;
  }
  const pll = new RegExp(`\\b(${PLL_NAMES.join('|')})[\\s-]*(?:perm(?:utation)?)\\b`, 'i').exec(text);
  if (pll) return `pll-${pll[1].toLowerCase()}`;
  if (defaultGroup === 'pll') {
    const bare = new RegExp(`^\\s*(${PLL_NAMES.join('|')})\\b`, 'i').exec(text);
    return bare ? `pll-${bare[1].toLowerCase()}` : null;
  }
  const num = /(?:^|[^\w:.])#?(\d{1,2})(?![\d:])/.exec(text);
  if (num && COUNTS[defaultGroup]) {
    const n = Number(num[1]);
    if (n >= 1 && n <= COUNTS[defaultGroup]) return `${defaultGroup}-${n}`;
  }
  return null;
}

/**
 * Parse timestamp lines. Returns { matches: [{id, start, end, line}], skipped: [line] }.
 * `end` is the next line's start (any next line with a time, even one that matched no case),
 * so each case plays only its own part of the video.
 */
export function parseTimestamps(text, { defaultGroup = 'oll' } = {}) {
  const timed = [];
  const skipped = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const t = TIME.exec(line);
    if (!t) { skipped.push(line); continue; }
    const rest = (line.slice(0, t.index) + ' ' + line.slice(t.index + t[0].length)).trim();
    timed.push({ line, start: parseClock(t[1]), id: caseFromText(rest, defaultGroup) });
  }
  timed.sort((a, b) => a.start - b.start);
  const matches = [];
  timed.forEach((x, i) => {
    if (!x.id) { skipped.push(x.line); return; }
    const next = timed.slice(i + 1).find((y) => y.start > x.start);
    matches.push({ id: x.id, start: x.start, end: next ? next.start : null, line: x.line });
  });
  return { matches, skipped };
}
