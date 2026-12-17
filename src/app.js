import { COLOR_NAMES, SOLVED, algToString, applyMove, applyMoves, invertAlg, isRotation, moveCount, moveToString, randomScramble } from './cube.js';
import { solveCFOP } from './solver.js';
import { validateState } from './validate.js';
import { CubeView } from './cubeview.js';
import { renderNet } from './net.js';
import { embedUrl, loadVideos, searchUrl, videoFor } from './video.js';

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

// ---- input -------------------------------------------------------------------

let mode = 'scramble';
let painted = SOLVED;
let paintColor = 'W';

function setMode(m) {
  mode = m;
  $('tab-scramble').setAttribute('aria-selected', m === 'scramble');
  $('tab-paint').setAttribute('aria-selected', m === 'paint');
  $('pane-scramble').hidden = m !== 'scramble';
  $('pane-paint').hidden = m !== 'paint';
  if (m === 'paint') drawPaintNet();
}
$('tab-scramble').addEventListener('click', () => setMode('scramble'));
$('tab-paint').addEventListener('click', () => setMode('paint'));

function drawPaintNet() {
  renderNet($('paint-net'), painted, {
    size: 30,
    label: 'Cube to paint',
    onSticker: (i) => {
      painted = painted.slice(0, i) + paintColor + painted.slice(i + 1);
      drawPaintNet();
      $('paint-net').querySelectorAll('button')[i]?.focus();
    },
  });
}
for (const c of ['W', 'Y', 'G', 'B', 'R', 'O']) {
  $('palette').append(el('button', {
    type: 'button', role: 'radio', 'aria-checked': c === paintColor, 'aria-label': COLOR_NAMES[c], title: COLOR_NAMES[c], 'data-c': c,
    onclick: (e) => {
      paintColor = c;
      $('palette').querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', b === e.currentTarget));
    },
  }));
}
const STAGE_COLORS = { Cross: 'var(--c-cross)', F2L: 'var(--c-f2l)', OLL: 'var(--c-oll)', PLL: 'var(--c-pll)' };

function setCrossColor(c) {
  $('cross-color').value = c;
  $('cross-swatches').querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', b.dataset.c === c));
}
for (const c of ['W', 'Y', 'G', 'B', 'R', 'O']) {
  $('cross-swatches').append(el('button', {
    type: 'button', class: 'swatch', role: 'radio', 'aria-checked': c === 'W', 'data-c': c,
    'aria-label': `${COLOR_NAMES[c]} cross`, title: `${COLOR_NAMES[c]} cross`, onclick: () => setCrossColor(c),
  }));
}
$('paint-reset').addEventListener('click', () => { painted = SOLVED; drawPaintNet(); });
$('paint-from-scramble').addEventListener('click', () => {
  try {
    painted = applyMoves(SOLVED, $('scramble').value);
    drawPaintNet();
    setStatus('');
  } catch (e) {
    setStatus(e.message, true);
  }
});
$('random').addEventListener('click', () => {
  $('scramble').value = randomScramble();
  solve();
});
$('scramble').addEventListener('keydown', (e) => { if (e.key === 'Enter') solve(); });
$('solve').addEventListener('click', () => solve());

function setStatus(text, error = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
}

// ---- solving -------------------------------------------------------------------

let view;
let steps = [];
let states = []; // states[k] = cube after k moves of the whole solution
let timeline = []; // [{move, step, i}]
let stepStart = [];
let pos = 0;
let current = 0; // selected step
let playing = null;

function solve() {
  let start;
  let scrambleText = '';
  try {
    if (mode === 'scramble') {
      scrambleText = $('scramble').value.trim();
      if (!scrambleText) {
        setStatus('Type a scramble or press Random.', true);
        return;
      }
      start = applyMoves(SOLVED, scrambleText);
    } else {
      const problem = validateState(painted);
      if (problem) {
        setStatus(problem, true);
        return;
      }
      start = painted;
    }
  } catch (e) {
    setStatus(e.message, true);
    return;
  }
  setStatus('Solving…');
  $('solve').disabled = true;
  setTimeout(() => {
    try {
      const result = solveCFOP(start, $('cross-color').value);
      showSolution(start, result, scrambleText);
      setStatus('');
      if (scrambleText) history.replaceState(null, '', `#scramble=${encodeURIComponent(scrambleText)}&cross=${$('cross-color').value}`);
    } catch (e) {
      setStatus(e.message, true);
    } finally {
      $('solve').disabled = false;
    }
  }, 20);
}

function showSolution(start, result, scrambleText) {
  stop();
  steps = result.steps;
  timeline = [];
  stepStart = [];
  steps.forEach((st, s) => {
    stepStart.push(timeline.length);
    st.moves.forEach((move, i) => timeline.push({ move, step: s, i }));
  });
  stepStart.push(timeline.length);
  states = [start];
  for (const t of timeline) states.push(applyMove(states[states.length - 1], t.move));

  $('result').hidden = false;
  if (!view) view = new CubeView($('cube3d'));
  $('summary').replaceChildren(
    el('span', { class: 'pill' }, `${moveCount(result.moves)} moves`),
    el('span', { class: 'pill' }, `${steps.length} steps`),
    scrambleText ? el('code', { title: 'Scramble' }, scrambleText) : '',
  );
  const list = $('steps');
  list.replaceChildren();
  steps.forEach((st, s) => {
    const mini = el('div', { class: 'mini' });
    renderNet(mini, st.before, { size: 5, label: `Cube before ${st.title}` });
    list.append(el('li', {}, el('button', { type: 'button', class: 'step', 'data-step': s, 'data-stage': st.stage, onclick: () => selectStep(s) },
      mini,
      el('div', {},
        el('div', { class: 'tag' }, st.stage),
        el('div', { class: 'title' }, st.title),
        el('div', { class: 'sub' }, `${st.caseName} · ${moveCount(st.moves)} moves`)),
    )));
  });
  selectStep(0);
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function selectStep(s, { keepPos = false } = {}) {
  current = s;
  if (!keepPos) goTo(stepStart[s]);
  document.querySelectorAll('.step').forEach((b) => b.setAttribute('aria-current', Number(b.dataset.step) === s));
  renderDetail();
}

function stepOfPos(p) {
  if (p >= stepStart[current] && p <= stepStart[current + 1]) return current;
  let s = 0;
  while (s < steps.length - 1 && p >= stepStart[s + 1]) s++;
  return s;
}

async function goTo(p, animate = false) {
  p = Math.max(0, Math.min(timeline.length, p));
  const from = pos;
  pos = p;
  if (animate && p === from + 1) await view.animate(timeline[from].move, states[p], duration());
  else if (animate && p === from - 1) await view.animate(invertAlg([timeline[p].move])[0], states[p], duration());
  else view.setState(states[p]);
  renderNet($('net-now'), states[p], { size: 14, label: 'Current cube, all sides' });
  const s = stepOfPos(p);
  if (s !== current) selectStep(s, { keepPos: true });
  else highlightMoves();
  updateButtons();
}

const duration = () => [700, 480, 320, 200, 120][$('speed').value - 1];

function updateButtons() {
  $('btn-back').disabled = pos === 0;
  $('btn-fwd').disabled = pos === timeline.length;
  $('btn-step-start').disabled = pos === stepStart[current];
  $('btn-step-end').disabled = pos === stepStart[current + 1];
  $('btn-play').textContent = playing === 'step' ? '⏸ Pause' : '▶ Play';
  $('btn-play-all').textContent = playing === 'all' ? '⏸ Pause' : 'Play whole solve';
}

function stop() {
  playing = null;
  if (steps.length) updateButtons();
}

async function play(kind) {
  if (playing) {
    stop();
    return;
  }
  const end = kind === 'step' ? stepStart[current + 1] : timeline.length;
  if (pos >= end) await goTo(kind === 'step' ? stepStart[current] : 0);
  playing = kind;
  updateButtons();
  while (playing === kind && pos < end) {
    await goTo(pos + 1, true);
    await new Promise((r) => setTimeout(r, duration() / 4));
  }
  if (playing === kind) stop();
}

$('btn-play').addEventListener('click', () => play('step'));
$('btn-play-all').addEventListener('click', () => play('all'));
$('btn-fwd').addEventListener('click', () => { stop(); goTo(pos + 1, true); });
$('btn-back').addEventListener('click', () => { stop(); goTo(pos - 1, true); });
$('btn-step-start').addEventListener('click', () => { stop(); goTo(stepStart[current]); });
$('btn-step-end').addEventListener('click', () => { stop(); goTo(stepStart[current + 1]); });
$('btn-view').addEventListener('click', () => view?.resetView());
document.addEventListener('keydown', (e) => {
  if (!steps.length || e.target.closest('input, select, textarea')) return;
  if (e.key === 'ArrowRight') { stop(); goTo(pos + 1, true); e.preventDefault(); }
  if (e.key === 'ArrowLeft') { stop(); goTo(pos - 1, true); e.preventDefault(); }
  if (e.key === ' ' && !e.target.closest('button')) { play('step'); e.preventDefault(); }
});

// ---- step detail -------------------------------------------------------------

function renderDetail() {
  const st = steps[current];
  // leading moves that only set up the case (AUF / rotation), if they survived simplification
  const setupCount = st.setup.every((m, i) => st.moves[i] && moveToString(st.moves[i]) === moveToString(m)) ? st.setup.length : 0;
  const moveChips = el('div', { class: 'moves', 'aria-label': 'Moves of this step' },
    st.moves.map((m, i) => el('button', {
      type: 'button', class: `move${i < setupCount && st.stage !== 'Cross' ? ' setup' : ''}${isRotation(m.base) ? ' setup' : ''}`,
      'data-i': i, title: 'Show the cube at this move',
      onclick: () => { stop(); goTo(stepStart[current] + i); },
    }, moveToString(m))),
  );
  const body = [
    el('span', { class: 'stage-tag', style: `background:${STAGE_COLORS[st.stage]}` }, st.stage),
    el('h3', {}, st.title),
    el('p', { class: 'case' }, st.caseName),
    el('p', {}, st.detail),
  ];
  if (st.moves.length) {
    body.push(moveChips, el('p', { class: 'legend' }, 'Dashed moves are set-up turns or cube rotations. Click a move to see the cube before it; the blue one is next.'));
    if (st.alg.length && st.stage !== 'Cross') {
      body.push(el('p', { class: 'alg-line' }, 'Algorithm: ', el('code', {}, algToString(st.alg))));
    }
    if (st.alternatives?.length) {
      body.push(el('details', {}, el('summary', {}, `Other algorithms for this case (${st.alternatives.length})`),
        el('ul', { class: 'alts' }, st.alternatives.map((a) => el('li', {}, a)))));
    }
  } else {
    body.push(el('p', { class: 'legend' }, 'Nothing to do in this step.'));
  }
  if (st.caseId && ['F2L', 'OLL', 'PLL'].includes(st.stage)) {
    body.push(el('p', {}, el('a', { href: `algorithms.html#stage=${st.stage.toLowerCase()}&case=${st.caseId}` }, `See this case in the ${st.stage} algorithm list →`)));
  }
  body.push(renderVideo(st));
  $('detail').replaceChildren(...body);
  highlightMoves();
}

function highlightMoves() {
  const base = stepStart[current];
  $('detail').querySelectorAll('.move').forEach((b) => {
    const i = Number(b.dataset.i);
    b.classList.toggle('done', base + i < pos);
    b.classList.toggle('next', base + i === pos);
  });
}

function renderVideo(st) {
  if (!st.videoQuery) return '';
  const box = el('div', { class: 'video' }, el('h4', {}, st.caseId === 'cross' ? 'Cross tips' : `Finger tricks: ${st.caseName.split(' (')[0]}`));
  const video = videoFor(st.caseId);
  if (video) {
    box.append(el('iframe', {
      src: embedUrl(video), title: `Video for ${st.caseName}`, loading: 'lazy',
      allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture', allowfullscreen: true,
      referrerpolicy: 'strict-origin-when-cross-origin',
    }));
  } else {
    box.append(el('p', { class: 'hint' }, 'No video has been added for this case yet. You can search YouTube for one:'));
  }
  if (video) {
    box.append(el('p', { class: 'hint' }, el('a', { href: searchUrl(st.videoQuery), target: '_blank', rel: 'noopener' }, 'Find a different video on YouTube ↗')));
  } else {
    box.append(el('p', {}, el('a', { class: 'video-search', href: searchUrl(st.videoQuery), target: '_blank', rel: 'noopener' }, 'Search YouTube ↗')));
  }
  return box;
}

// ---- start -------------------------------------------------------------------

function loadFromHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (/^[WYGBRO]$/.test(params.get('cross') || '')) setCrossColor(params.get('cross'));
  if (params.get('scramble')) {
    $('scramble').value = params.get('scramble');
    setMode('scramble');
    solve();
  }
}
window.addEventListener('hashchange', loadFromHash);
loadVideos().then(() => {
  if (new URLSearchParams(location.search).has('draft')) {
    document.querySelector('main').prepend(el('p', { class: 'draft-banner', role: 'note' },
      'Preview: videos come from your unpublished admin draft. ', el('a', { href: 'index.html' }, 'Show the published videos')));
  }
  loadFromHash();
});
