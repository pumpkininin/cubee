// Practice page: pick cases, then drill them one by one. Each case comes with setup moves
// that turn a solved cube into it; the answer (the case and its algorithm) shows on request.

import { applyMove, parseAlg } from './cube.js';
import { ALGS } from './data/algs.js';
import { EOLL, TWO_LOOK, caseState, f2lPictureState, pllId, pllName } from './cases.js';
import { renderIso, renderTop } from './net.js';
import { CubeView } from './cubeview.js';
import { START, aufFor, makeSetup } from './practice-core.js';

const STAGES = [
  { id: 'f2l', label: 'F2L' },
  { id: 'oll', label: 'OLL' },
  { id: 'pll', label: 'PLL' },
  { id: '2look', label: 'Beginner 2-look' },
];
const SELECTED_KEY = 'cubee.practice.selected';
const OPTIONS_KEY = 'cubee.practice.options';
const LEARNED_KEY = 'cubee.learned';
const pretty = (s) => (/^(epll|coll|oll|pll)$/i.test(s) ? s.toUpperCase() : s.replace(/-/g, ' ').replace(/^\w/, (m) => m.toUpperCase()));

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
const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* blocked */ } };

// ---- cases ------------------------------------------------------------------------------
// F2L cases are practised in the front-right slot (yellow on top, green in front).

const F2L_ITEMS = ALGS.f2l.map((c) => ({ id: c.id, group: 'F2L', name: c.name, subset: pretty(c.subset), algs: c.algs.fr }));
const OLL_ITEMS = ALGS.oll.map((c) => ({ id: c.id, group: 'OLL', name: c.name, subset: pretty(c.subset), algs: c.algs }));
const PLL_ITEMS = ALGS.pll.map((c) => ({ id: pllId(c), group: 'PLL', name: pllName(c), subset: pretty(c.subset), algs: c.algs }));
const EOLL_ITEMS = EOLL.map((c) => ({ id: c.id, group: 'EOLL', name: c.name, subset: c.subset, algs: [c.alg] }));
const ALL = [...F2L_ITEMS, ...OLL_ITEMS, ...PLL_ITEMS, ...EOLL_ITEMS];
const BY_ID = new Map(ALL.map((c) => [c.id, c]));

function items(stage) {
  if (stage === 'f2l') return F2L_ITEMS;
  if (stage === 'oll') return OLL_ITEMS;
  if (stage === 'pll') return PLL_ITEMS;
  return TWO_LOOK.flatMap((step) => step.ids.map((id) => ({ ...BY_ID.get(id), section: step.title })));
}

function picture(c, size, state = null) {
  const box = el('div', { class: 'pic-box' });
  const label = `${c.name} picture`;
  if (c.group === 'F2L') renderIso(box, f2lPictureState(c.algs[0]), { size: size * 7, label });
  else renderTop(box, state || caseState(c.algs[0]), { size, orientationOnly: c.group !== 'PLL', edgesOnly: c.group === 'EOLL', label });
  return box;
}

// ---- state ------------------------------------------------------------------------------

let stage = 'oll';
const selected = new Set(load(SELECTED_KEY, []).filter((id) => BY_ID.has(id)));
const options = { picture: true, auf: true, ...load(OPTIONS_KEY, {}) };
const learned = new Set(load(LEARNED_KEY, []));
const saveSelected = () => save(SELECTED_KEY, [...selected]);

// ---- picker -----------------------------------------------------------------------------

function renderPicker() {
  $('stage-tabs').replaceChildren(...STAGES.map((s) => el('button', {
    type: 'button', role: 'tab', 'aria-selected': s.id === stage, onclick: () => { stage = s.id; renderPicker(); },
  }, s.label, ...countBadge(items(s.id)))));

  const groupOf = (c) => (stage === '2look' ? c.section : c.subset);
  const groups = [...new Set(items(stage).map(groupOf))];
  const list = groups.flatMap((g) => items(stage).filter((c) => groupOf(c) === g)); // each group in one place
  $('subset-chips').replaceChildren(...groups.map((g) => {
    const members = list.filter((c) => groupOf(c) === g);
    const on = members.every((c) => selected.has(c.id));
    return el('button', {
      type: 'button', class: 'chip', 'aria-pressed': on, title: on ? `Unselect all of ${g}` : `Select all of ${g}`,
      onclick: () => { for (const c of members) { if (on) selected.delete(c.id); else selected.add(c.id); } changed(); },
    }, `${g} (${members.length})`);
  }));

  const out = $('tiles');
  out.replaceChildren();
  let section = null;
  let grid = null;
  for (const c of list) {
    if (groupOf(c) !== section) {
      section = groupOf(c);
      out.append(el('h2', { class: 'algo-section' }, section));
      grid = el('div', { class: 'tile-grid' });
      out.append(grid);
    }
    grid.append(el('button', {
      type: 'button', class: 'tile', 'data-group': c.group, 'aria-pressed': selected.has(c.id), 'data-id': c.id,
      title: c.algs[0],
      onclick: () => { if (selected.has(c.id)) selected.delete(c.id); else selected.add(c.id); changed(); },
    }, learned.has(c.id) ? el('span', { class: 'learned-dot', title: 'Learned' }, '✓ learned') : '', picture(c, 12), el('span', { class: 'tile-name' }, c.name)));
  }
  const n = list.filter((c) => selected.has(c.id)).length;
  $('stage-count').textContent = `${n} of ${list.length} selected here`;
  $('sel-learned').disabled = !list.some((c) => learned.has(c.id));

  const counts = ['F2L', 'OLL', 'PLL', 'EOLL'].map((g) => [g, ALL.filter((c) => c.group === g && selected.has(c.id)).length]).filter(([, k]) => k);
  $('sel-total').textContent = `${selected.size} case${selected.size === 1 ? '' : 's'} selected`;
  $('sel-detail').textContent = counts.length ? counts.map(([g, k]) => `${g === 'EOLL' ? '2-look edges' : g} ${k}`).join(' · ') : 'Tap the cases you want to practise.';
  $('start').disabled = !selected.size;
  $('sel-clear-all').disabled = !selected.size;
}

function countBadge(list) {
  const n = list.filter((c) => selected.has(c.id)).length;
  return n ? [' ', el('span', { class: 'pill tab-count' }, String(n))] : [];
}

function changed() {
  saveSelected();
  renderPicker();
}

$('sel-all').addEventListener('click', () => { for (const c of items(stage)) selected.add(c.id); changed(); });
$('sel-none').addEventListener('click', () => { for (const c of items(stage)) selected.delete(c.id); changed(); });
$('sel-learned').addEventListener('click', () => {
  for (const c of items(stage)) { if (learned.has(c.id)) selected.add(c.id); else selected.delete(c.id); }
  changed();
});
$('sel-clear-all').addEventListener('click', () => { selected.clear(); changed(); });
$('start').addEventListener('click', () => startDrill());
$('change').addEventListener('click', () => showPicker());

// ---- drill -------------------------------------------------------------------------------

let deck = [];
let deckPos = 0;
let round = 1;
let current = null; // { item, setup }
let revealed = false;
let view = null;
let busy = false;
let cubeState = START;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startDrill() {
  if (!selected.size) return;
  deck = shuffle([...selected]);
  deckPos = 0;
  round = 1;
  $('picker').hidden = true;
  $('drill').hidden = false;
  history.replaceState(null, '', '#practice');
  if (!view) view = new CubeView($('cube3d'), { size: 50 });
  showCase(BY_ID.get(deck[0]));
  window.scrollTo({ top: 0 });
}

function showPicker() {
  $('drill').hidden = true;
  $('picker').hidden = false;
  history.replaceState(null, '', location.pathname + location.search);
  renderPicker();
}

function nextCase() {
  deckPos++;
  if (deckPos >= deck.length) {
    const last = deck[deck.length - 1];
    deck = shuffle([...selected]);
    if (deck.length > 1 && deck[0] === last) deck.push(deck.shift()); // no case twice in a row
    deckPos = 0;
    round++;
  }
  showCase(BY_ID.get(deck[deckPos]));
}

function showCase(item, { keepAnswer = false } = {}) {
  const setup = makeSetup(item.algs, { auf: options.auf });
  current = { item, setup };
  revealed = keepAnswer && revealed;
  $('setup-moves').replaceChildren(...setup.moves.map((m, i) => el('span', { 'data-i': i }, setup.setup.split(' ')[i])));
  $('setup-count').textContent = `${setup.moves.length} moves`;
  $('progress').textContent = `Case ${deckPos + 1} of ${deck.length}${round > 1 ? ` · round ${round}` : ''}`;
  cubeState = setup.state;
  view.resetView();
  view.setState(cubeState);
  renderAnswer();
  syncPicture();
}

function answerFor() {
  const { item, setup } = current;
  const alg = item.algs[0];
  const auf = aufFor(setup.state, alg, item.group) ?? '';
  return { alg, auf };
}

function renderAnswer() {
  $('reveal').textContent = '';
  $('reveal').append(revealed ? 'Hide answer' : 'Show answer', el('kbd', {}, 'A'));
  $('watch-answer').hidden = !revealed;
  const box = $('answer');
  box.hidden = !revealed;
  if (!revealed) { box.replaceChildren(); return; }
  const { item, setup } = current;
  const { alg, auf } = answerFor();
  const others = item.algs.filter((a, i) => i !== 0);
  const stageId = { F2L: 'f2l', OLL: 'oll', PLL: 'pll', EOLL: '2look' }[item.group];
  box.dataset.group = item.group;
  box.replaceChildren(
    el('div', { class: 'answer-head' },
      picture(item, 9, item.group === 'F2L' ? null : setup.state),
      el('div', {},
        el('h2', {}, item.name),
        el('p', { class: 'hint' }, `${item.group === 'EOLL' ? '2-look OLL' : item.group} · ${item.subset}`))),
    el('div', { class: 'answer-alg' },
      auf ? el('span', { class: 'auf', title: 'Turn the top layer first so the case lines up' }, `(${auf}) `) : '',
      alg),
    auf ? el('p', { class: 'hint' }, `Turn the top layer first (${auf}), or start from another side, then do the algorithm.`) : '',
    others.length ? el('details', { class: 'answer-alts' },
      el('summary', {}, `${others.length} other algorithm${others.length > 1 ? 's' : ''}`),
      ...others.map((a) => el('code', {}, a))) : '',
    el('a', { href: `algorithms.html#stage=${stageId}&case=${item.id}` }, 'Open in the algorithm list →'),
  );
}

function syncPicture() {
  $('cube-wrap').hidden = !options.picture && !revealed;
  $('cube-hidden').hidden = options.picture || revealed;
}

function toggleAnswer() {
  revealed = !revealed;
  renderAnswer();
  syncPicture();
}

// Animations on the 3D cube.
async function playMoves(from, moves, highlight = false) {
  if (busy) return;
  busy = true;
  let s = from;
  view.setState(s);
  const spans = [...$('setup-moves').children];
  for (const [i, m] of moves.entries()) {
    if (!current || $('drill').hidden) break;
    if (highlight) spans.forEach((sp, k) => sp.classList.toggle('on', k === i));
    const next = applyMove(s, m);
    await view.animate(m, next, 300);
    s = next;
    await new Promise((r) => setTimeout(r, 60));
  }
  spans.forEach((sp) => sp.classList.remove('on'));
  busy = false;
  return s;
}

$('watch-setup').addEventListener('click', async () => {
  if (!options.picture && !revealed) return;
  view.resetView();
  await playMoves(START, current.setup.moves, true);
});
$('watch-answer').addEventListener('click', async () => {
  const { alg, auf } = answerFor();
  view.resetView();
  await playMoves(current.setup.state, [...parseAlg(auf), ...parseAlg(alg)]);
});

$('reveal').addEventListener('click', toggleAnswer);
$('next').addEventListener('click', () => { if (!busy) nextCase(); });
$('again').addEventListener('click', () => { if (!busy) showCase(current.item, { keepAnswer: true }); });
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(current.setup.setup);
    $('copy').textContent = 'Copied ✓';
  } catch { $('copy').textContent = 'Copy failed'; }
  setTimeout(() => { $('copy').textContent = 'Copy'; }, 1400);
});

for (const [key, id] of [['picture', 'opt-picture'], ['auf', 'opt-auf']]) {
  $(id).checked = options[key];
  $(id).addEventListener('change', () => {
    options[key] = $(id).checked;
    save(OPTIONS_KEY, options);
    if (key === 'picture') syncPicture();
    else if (current && !busy) showCase(current.item, { keepAnswer: true });
  });
}

document.addEventListener('keydown', (e) => {
  if ($('drill').hidden || e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'n') {
    if (e.target.closest('button, a') && e.key !== ' ') return; // let Enter press the focused button
    e.preventDefault();
    if (!busy) nextCase();
  } else if (e.key.toLowerCase() === 'a') {
    e.preventDefault();
    toggleAnswer();
  }
});

// ---- start -------------------------------------------------------------------------------

renderPicker();
if (location.hash === '#practice' && selected.size) startDrill();

