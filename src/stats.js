// Timer statistics, following WCA rules: an "average of N" drops the best and worst time
// and takes the mean of the rest. A DNF counts as the worst time; with two or more DNFs in
// an ao5 (or more than one in each trimmed end for bigger averages) the average is DNF.

export const DNF = Infinity;

/** Effective time of a solve in ms (Infinity for DNF). */
export const solveTime = (s) => (s.penalty === 'DNF' ? DNF : s.ms + (s.penalty === '+2' ? 2000 : 0));

/** Mean of all non-DNF solves, or null. */
export function mean(solves) {
  const t = solves.map(solveTime).filter(Number.isFinite);
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
}

export function best(solves) {
  const t = solves.map(solveTime).filter(Number.isFinite);
  return t.length ? Math.min(...t) : null;
}

/** WCA-style average of the given solves (5 or more). Returns ms, DNF, or null if too few. */
export function trimmedAverage(solves) {
  const n = solves.length;
  if (n < 3) return null;
  const trim = Math.ceil(n * 0.05) || 1;
  const t = solves.map(solveTime).sort((a, b) => a - b);
  const kept = t.slice(trim, n - trim);
  if (kept.some((x) => !Number.isFinite(x))) return DNF;
  return kept.reduce((a, b) => a + b, 0) / kept.length;
}

/** Average of the last n solves ending at index `end` (inclusive) of a chronological list. */
export function averageOf(solves, n, end = solves.length - 1) {
  if (end + 1 < n) return null;
  return trimmedAverage(solves.slice(end + 1 - n, end + 1));
}

/** Best average of n over the whole list. */
export function bestAverageOf(solves, n) {
  let bestAvg = null;
  for (let i = n - 1; i < solves.length; i++) {
    const a = averageOf(solves, n, i);
    if (a !== null && (bestAvg === null || a < bestAvg)) bestAvg = a;
  }
  return bestAvg;
}

/** 12.34, 1:02.34, DNF or a dash. */
export function formatTime(ms) {
  if (ms === null || ms === undefined) return '–';
  if (!Number.isFinite(ms)) return 'DNF';
  const cs = Math.floor(ms / 10);
  const m = Math.floor(cs / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = String(cs % 100).padStart(2, '0');
  return m ? `${m}:${String(s).padStart(2, '0')}.${c}` : `${s}.${c}`;
}

export function formatSolve(s) {
  if (s.penalty === 'DNF') return `DNF(${formatTime(s.ms)})`;
  return formatTime(solveTime(s)) + (s.penalty === '+2' ? '+' : '');
}
