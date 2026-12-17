// Speedcubing timer: random scramble, hold-to-start timer, saved history and statistics.
//
// Space (or press and hold on the timer area): the time turns red, then green after a short
// hold. Releasing while green starts the clock. Any key, click or tap stops it.

import { SOLVED, applyMoves, randomScramble } from './cube.js';
import { renderNet } from './net.js';
import { averageOf, best, bestAverageOf, formatSolve, formatTime, mean, solveTime } from './stats.js';

const STORE = 'cubee.timer.solves';
const HOLD_MS = 300;

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('aria-')) e.setAttribute(k, String(v));
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
};

// ---- storage -------------------------------------------------------------------

let solves = load(); // chronological, oldest first
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || '[]');
    return Array.isArray(v) ? v.filter((s) => typeof s.ms === 'number') : [];
  } catch {
    return [];
  }
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(solves)); } catch { /* storage blocked or full */ }
}

// ---- scramble --------------------------------------------------------------------

let scramble = '';
function newScramble() {
  scramble = randomScramble(20);
  $('scramble-text').textContent = scramble;
  $('solve-scramble').href = `index.html#scramble=${encodeURIComponent(scramble)}`;
  renderNet($('scramble-net'), applyMoves(SOLVED, scramble), { size: 16, label: 'Cube after the scramble' });
}
$('new-scramble').addEventListener('click', (e) => { e.currentTarget.blur(); newScramble(); });
$('copy-scramble').addEventListener('click', async (e) => {
  e.currentTarget.blur();
  try {
    await navigator.clipboard.writeText(scramble);
    e.currentTarget.textContent = 'Copied';
    setTimeout(() => { $('copy-scramble').textContent = 'Copy'; }, 1200);
  } catch { /* clipboard blocked */ }
});

// ---- timer state machine ------------------------------------------------------------

// idle -> holding -> ready -> running -> stopped -> idle
let state = 'idle';
let holdTimer = null;
let startAt = 0;
let raf = 0;
const area = $('timer-area');

function setState(s) {
  state = s;
  area.dataset.state = s;
  document.body.classList.toggle('timing', s === 'running' || s === 'ready');
}

function beginHold() {
  if (state !== 'idle') return;
  setState('holding');
  $('time').textContent = formatTime(0);
  $('last-actions').hidden = true;
  holdTimer = setTimeout(() => { if (state === 'holding') setState('ready'); }, HOLD_MS);
}

function endHold() {
  clearTimeout(holdTimer);
  if (state === 'ready') start();
  else if (state === 'holding') { setState('idle'); showLast(); }
}

function cancelHold() {
  clearTimeout(holdTimer);
  if (state === 'holding' || state === 'ready') { setState('idle'); showLast(); }
}

function start() {
  setState('running');
  startAt = performance.now();
  const tick = () => {
    $('time').textContent = formatTime(performance.now() - startAt);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function stop() {
  const ms = Math.round(performance.now() - startAt);
  cancelAnimationFrame(raf);
  setState('stopped');
  $('time').textContent = formatTime(ms);
  solves.push({ id: Date.now(), ms, penalty: null, scramble, at: new Date().toISOString() });
  save();
  $('timer-status').textContent = `Time ${formatTime(ms)}`;
  newScramble();
  render();
  showLast();
}

const typing = (e) => e.target.closest?.('input, textarea, select, dialog');

document.addEventListener('keydown', (e) => {
  if (typing(e)) return;
  if (state === 'running') { e.preventDefault(); stop(); return; }
  if (e.code === 'Space') {
    e.preventDefault(); // no page scroll, no button click
    if (!e.repeat && state === 'idle') { document.activeElement?.blur?.(); beginHold(); }
    return;
  }
  if (state === 'idle' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === 'n' || e.key === 'N') newScramble();
  }
  if (e.key === 'Escape') cancelHold();
});
document.addEventListener('keyup', (e) => {
  if (typing(e)) return;
  if (e.code === 'Space' && (state === 'holding' || state === 'ready')) { e.preventDefault(); endHold(); return; }
  if (state === 'stopped') setState('idle');
});

// touch / mouse: press and hold on the timer area; while running, a press anywhere stops
area.addEventListener('pointerdown', (e) => {
  if (state !== 'idle' || e.target.closest('button')) return;
  e.preventDefault();
  area.setPointerCapture?.(e.pointerId);
  beginHold();
});
area.addEventListener('pointerup', () => { if (state === 'holding' || state === 'ready') endHold(); });
area.addEventListener('pointercancel', cancelHold);
document.addEventListener('pointerdown', (e) => { if (state === 'running') { e.preventDefault(); stop(); } }, true);
document.addEventListener('pointerup', () => { if (state === 'stopped') setState('idle'); });
window.addEventListener('blur', cancelHold);

// ---- last solve actions -------------------------------------------------------------

function showLast() {
  const last = solves[solves.length - 1];
  $('last-actions').hidden = !last || state !== 'idle' && state !== 'stopped';
  if (!last) return;
  $('last-ok').setAttribute('aria-pressed', !last.penalty);
  $('last-plus2').setAttribute('aria-pressed', last.penalty === '+2');
  $('last-dnf').setAttribute('aria-pressed', last.penalty === 'DNF');
}
function setPenalty(solve, penalty) {
  solve.penalty = solve.penalty === penalty ? null : penalty;
  save();
  render();
  showLast();
  if (solve === solves[solves.length - 1]) $('time').textContent = formatSolve(solve);
}
const lastSolve = () => solves[solves.length - 1];
$('last-ok').addEventListener('click', (e) => { e.currentTarget.blur(); if (lastSolve()) setPenalty(lastSolve(), lastSolve().penalty); });
$('last-plus2').addEventListener('click', (e) => { e.currentTarget.blur(); if (lastSolve()) setPenalty(lastSolve(), '+2'); });
$('last-dnf').addEventListener('click', (e) => { e.currentTarget.blur(); if (lastSolve()) setPenalty(lastSolve(), 'DNF'); });
$('last-delete').addEventListener('click', (e) => {
  e.currentTarget.blur();
  if (!lastSolve()) return;
  solves.pop();
  save();
  $('time').textContent = formatTime(0);
  render();
  showLast();
});

// ---- statistics and history -----------------------------------------------------------

function render() {
  const n = solves.length;
  const last = solves[n - 1];
  $('quick-stats').replaceChildren(
    tile('Last', last ? formatSolve(last) : '–'),
    tile('ao5', formatTime(averageOf(solves, 5))),
    tile('ao12', formatTime(averageOf(solves, 12))),
    tile('Best', formatTime(best(solves))),
  );
  const rows = [
    ['Single', last ? solveTime(last) : null, best(solves)],
    ['ao5', averageOf(solves, 5), bestAverageOf(solves, 5)],
    ['ao12', averageOf(solves, 12), bestAverageOf(solves, 12)],
    ['ao50', averageOf(solves, 50), bestAverageOf(solves, 50)],
    ['ao100', averageOf(solves, 100), bestAverageOf(solves, 100)],
  ];
  $('stats-table').tBodies[0].replaceChildren(
    ...rows.map(([k, cur, b]) => el('tr', {}, el('td', {}, k), el('td', {}, formatTime(cur)), el('td', {}, formatTime(b)))),
    el('tr', {}, el('td', {}, 'Mean'), el('td', {}, formatTime(mean(solves))), el('td', {}, '')),
    el('tr', {}, el('td', {}, 'Solves'), el('td', {}, String(n)), el('td', {}, '')),
  );

  $('history-count').textContent = n;
  $('history-empty').hidden = n > 0;
  const pb = best(solves);
  const list = $('history');
  list.replaceChildren();
  for (let i = n - 1; i >= 0 && i >= n - 500; i--) {
    const s = solves[i];
    const ao5 = averageOf(solves, 5, i);
    const date = new Date(s.at);
    list.append(el('li', {},
      el('span', { class: 'n' }, `${i + 1}.`),
      el('div', {},
        el('span', { class: `t${solveTime(s) === pb ? ' pb' : ''}`, title: solveTime(s) === pb ? 'Best single' : '' }, formatSolve(s)),
        el('span', { class: 'meta', title: `${s.scramble}\n${date.toLocaleString()}` },
          `${ao5 !== null ? `ao5 ${formatTime(ao5)} · ` : ''}${s.scramble}`)),
      el('div', { class: 'acts' },
        el('button', { type: 'button', class: 'secondary', 'aria-pressed': s.penalty === '+2', 'aria-label': `+2 on solve ${i + 1}`, onclick: () => setPenalty(s, '+2') }, '+2'),
        el('button', { type: 'button', class: 'secondary', 'aria-pressed': s.penalty === 'DNF', 'aria-label': `DNF on solve ${i + 1}`, onclick: () => setPenalty(s, 'DNF') }, 'DNF'),
        el('a', { href: `index.html#scramble=${encodeURIComponent(s.scramble)}`, title: 'See a CFOP solution for this scramble', 'aria-label': `Solve scramble ${i + 1}` }, 'Solve'),
        el('button', {
          type: 'button', class: 'secondary', 'aria-label': `Delete solve ${i + 1}`, title: 'Delete',
          onclick: () => { solves.splice(solves.indexOf(s), 1); save(); render(); showLast(); },
        }, '✕')),
    ));
  }
}

const tile = (k, v) => el('div', { class: 'tile' }, el('div', { class: 'k' }, k), el('div', { class: 'v' }, v));

$('clear-all').addEventListener('click', (e) => {
  e.currentTarget.blur();
  if (!solves.length || !confirm(`Delete all ${solves.length} solves? This cannot be undone.`)) return;
  solves = [];
  save();
  $('time').textContent = formatTime(0);
  render();
  showLast();
});

$('export-csv').addEventListener('click', (e) => {
  e.currentTarget.blur();
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = ['No,Time,Seconds,Penalty,Scramble,Date'];
  solves.forEach((s, i) => {
    const t = solveTime(s);
    lines.push([i + 1, q(formatSolve(s)), Number.isFinite(t) ? (t / 1000).toFixed(2) : 'DNF', s.penalty || '', q(s.scramble), s.at].join(','));
  });
  const a = el('a', { href: URL.createObjectURL(new Blob([`${lines.join('\n')}\n`], { type: 'text/csv' })), download: 'cubee-times.csv' });
  document.body.append(a);
  a.click();
  a.remove();
});

newScramble();
render();
if (solves.length) {
  $('time').textContent = formatSolve(solves[solves.length - 1]);
  showLast();
}
