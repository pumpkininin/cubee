// Algorithm browser: pick a step (F2L, OLL, PLL or the beginner 2-look set), see every case
// with its picture and algorithms, and open a case to play it on a 3D cube with its video.

import { applyMove, invertAlg, isRotation, moveToString, parseAlg } from './cube.js';
import { ALGS } from './data/algs.js';
import { EOLL, TWO_LOOK, caseState, f2lPictureState, pllId, pllName, setupState } from './cases.js';
import { renderIso, renderTop } from './net.js';
import { CubeView } from './cubeview.js';
import { embedUrl, loadVideos, searchUrl, videoFor } from './video.js';

const STAGES = [
  { id: 'f2l', label: 'F2L' },
  { id: 'oll', label: 'OLL' },
  { id: 'pll', label: 'PLL' },
  { id: '2look', label: 'Beginner 2-look' },
];
const SLOTS = [
  { id: 'fr', label: 'Front right' },
  { id: 'fl', label: 'Front left' },
  { id: 'bl', label: 'Back left' },
  { id: 'br', label: 'Back right' },
];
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

// ---- state --------------------------------------------------------------------------

const hash = new URLSearchParams(location.hash.slice(1));
let stage = STAGES.some((s) => s.id === hash.get('stage')) ? hash.get('stage') : 'oll';
let slot = SLOTS.some((s) => s.id === hash.get('slot')) ? hash.get('slot') : 'fr';
let subset = 'all';
let learned = new Set();
try { learned = new Set(JSON.parse(localStorage.getItem(LEARNED_KEY) || '[]')); } catch { /* none */ }
const saveLearned = () => { try { localStorage.setItem(LEARNED_KEY, JSON.stringify([...learned])); } catch { /* blocked */ } };

// ---- case lists -----------------------------------------------------------------------

const OLL_ITEMS = ALGS.oll.map((c) => ({ id: c.id, group: 'OLL', name: c.name, subset: pretty(c.subset), algs: c.algs }));
const PLL_ITEMS = ALGS.pll.map((c) => ({ id: pllId(c), group: 'PLL', name: pllName(c), subset: pretty(c.subset), algs: c.algs }));
const EOLL_ITEMS = EOLL.map((c) => ({ id: c.id, group: 'EOLL', name: c.name, subset: c.subset, algs: [c.alg] }));
const BY_ID = new Map([...OLL_ITEMS, ...PLL_ITEMS, ...EOLL_ITEMS].map((c) => [c.id, c]));

function items() {
  if (stage === 'f2l') return ALGS.f2l.map((c) => ({ id: c.id, group: 'F2L', name: c.name, subset: c.subset, algs: c.algs[slot], slot }));
  if (stage === 'oll') return OLL_ITEMS;
  if (stage === 'pll') return PLL_ITEMS;
  return TWO_LOOK.flatMap((step) => step.ids.map((id) => ({ ...BY_ID.get(id), section: step.title })));
}

function videoQuery(c) {
  if (c.group === 'PLL') return `${c.name.replace('Permutation', 'Perm')} finger tricks`;
  if (c.group === 'EOLL') return `2 look OLL ${c.name.replace('Edges: ', '')} edges ${c.algs[0]}`;
  if (c.group === 'F2L') return `${c.name} ${c.slot && c.slot !== 'fr' ? `${SLOTS.find((s) => s.id === c.slot).label} slot ` : ''}finger tricks ${c.algs[0]}`;
  return `${c.name} finger tricks`;
}

function picture(c, size) {
  const box = el('div', { class: 'pic-box' });
  const label = `${c.name} picture`;
  if (c.group === 'F2L') renderIso(box, f2lPictureState(c.algs[0], c.slot), { size: size * 7, label });
  else renderTop(box, caseState(c.algs[0]), { size, orientationOnly: c.group !== 'PLL', edgesOnly: c.group === 'EOLL', label });
  return box;
}

// ---- toolbar ------------------------------------------------------------------------------

function renderToolbar() {
  $('stage-tabs').replaceChildren(...STAGES.map((s) => el('button', {
    type: 'button', role: 'tab', 'aria-selected': s.id === stage,
    onclick: () => { stage = s.id; subset = 'all'; update(); },
  }, s.label)));
  $('slot-tabs').hidden = stage !== 'f2l';
  $('slot-note').hidden = stage !== 'f2l' || slot === 'fr';
  $('slot-note').textContent = `Pictures show the cube turned so the ${SLOTS.find((s) => s.id === slot).label.toLowerCase()} slot is at the front right, where it is easy to see. The algorithms are done without turning the cube: yellow on top, green in front.`;
  $('slot-tabs').replaceChildren(...SLOTS.map((s) => el('button', {
    type: 'button', role: 'tab', 'aria-selected': s.id === slot, title: `Algorithms for the ${s.label.toLowerCase()} slot`,
    onclick: () => { slot = s.id; update(); },
  }, s.label)));
  const subsets = stage === '2look' ? [] : [...new Set(items().map((c) => c.subset))];
  $('subset-chips').parentElement.hidden = !subsets.length;
  $('subset-chips').replaceChildren(...['all', ...subsets].map((s) => el('button', {
    type: 'button', class: 'chip', 'aria-pressed': s === subset, onclick: () => { subset = s; renderToolbar(); renderList(); },
  }, s === 'all' ? 'All' : s)));
}

// ---- list ---------------------------------------------------------------------------------

function renderList() {
  const q = $('algo-search').value.trim().toLowerCase();
  const hide = $('hide-learned').checked;
  const list = items().filter((c) => (subset === 'all' || c.subset === subset)
    && (!hide || !learned.has(c.id))
    && (!q || `${c.name} ${c.subset} ${c.algs.join(' ')}`.toLowerCase().includes(q) || c.name.toLowerCase().endsWith(` ${q}`)));
  const total = items().length;
  const done = items().filter((c) => learned.has(c.id)).length;
  $('algo-count').textContent = `${list.length} of ${total} cases · ${done} learned`;

  const out = $('algo-list');
  out.replaceChildren();
  let section = null;
  let grid = null;
  for (const c of list) {
    const heading = c.section || c.subset;
    if (heading !== section) {
      section = heading;
      out.append(el('h2', { class: 'algo-section' }, heading));
      grid = el('div', { class: 'algo-grid' });
      out.append(grid);
    }
    grid.append(card(c));
  }
  if (!list.length) out.append(el('p', { class: 'hint empty-list' }, 'No cases match. Try another search or filter.'));
}

function card(c) {
  const video = videoFor(c.id);
  const isLearned = learned.has(c.id);
  const more = c.algs.length - 1;
  return el('article', { class: `algo-card${isLearned ? ' learned' : ''}`, 'data-group': c.group },
    el('button', { type: 'button', class: 'algo-pic', 'aria-label': `Open ${c.name}`, onclick: () => openCase(c) }, picture(c, 15)),
    el('div', { class: 'algo-info' },
      el('div', { class: 'algo-name' },
        el('h3', {}, c.name),
        el('button', {
          type: 'button', class: 'learn', 'aria-pressed': isLearned, title: isLearned ? 'Learned (click to undo)' : 'Mark as learned',
          'aria-label': `${c.name} learned`,
          onclick: () => { if (learned.has(c.id)) learned.delete(c.id); else learned.add(c.id); saveLearned(); renderList(); },
        }, isLearned ? '✓ Learned' : 'Learned?')),
      el('div', { class: 'algo-sub' }, c.section ? c.subset : c.subset),
      el('code', { class: 'algo-alg' }, c.algs[0]),
      el('div', { class: 'algo-actions' },
        el('button', { type: 'button', class: 'secondary', onclick: () => openCase(c) }, '▶ Show on cube'),
        video
          ? el('button', { type: 'button', class: 'secondary video-btn', onclick: () => openCase(c) }, '🎬 Video')
          : el('a', { class: 'link-btn', href: searchUrl(videoQuery(c)), target: '_blank', rel: 'noopener' }, 'Find video ↗'),
        more > 0 ? el('span', { class: 'hint more' }, `+${more} more`) : '')));
}

// ---- case dialog: 3D player -------------------------------------------------------------------

let view = null;
let current = null;
let moves = [];
let states = [];
let pos = 0;
let playing = false;

function openCase(c, algIndex = 0) {
  current = c;
  const alg = c.algs[algIndex];
  $('cd-stage').textContent = c.group === 'EOLL' ? '2-look OLL' : c.group + (c.slot ? ` · ${SLOTS.find((s) => s.id === c.slot).label} slot` : '');
  $('cd-title').textContent = c.name;
  $('cd-sub').textContent = c.subset;
  moves = parseAlg(alg);
  states = [setupState(alg)];
  for (const m of moves) states.push(applyMove(states[states.length - 1], m));
  pos = 0;
  playing = false;
  const dlg = $('case-dialog');
  if (!dlg.open) dlg.showModal();
  if (!view) view = new CubeView($('cd-3d'), { size: 46 });
  view.resetView();
  view.setState(states[0]);

  $('cd-moves').replaceChildren(...moves.map((m, i) => el('button', {
    type: 'button', class: `move${isRotation(m.base) ? ' setup' : ''}`, 'data-i': i, onclick: () => goTo(i),
  }, moveToString(m))));
  $('cd-alts').replaceChildren(
    c.algs.length > 1 ? el('div', { class: 'cd-alt-list' },
      el('div', { class: 'hint' }, 'Algorithms for this case (click one to play it):'),
      ...c.algs.map((a, i) => el('button', { type: 'button', class: `alt${i === algIndex ? ' active' : ''}`, 'aria-pressed': i === algIndex, onclick: () => openCase(c, i) }, a))) : '',
  );
  const video = videoFor(c.id);
  $('cd-video').replaceChildren(
    el('h3', {}, 'Finger tricks'),
    video
      ? el('iframe', { src: embedUrl(video), title: `Video for ${c.name}`, allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' })
      : el('div', { class: 'cd-novideo' },
        el('p', { class: 'hint' }, 'No video has been added for this case yet.'),
        el('a', { class: 'video-search', href: searchUrl(videoQuery(c)), target: '_blank', rel: 'noopener' }, 'Search YouTube ↗')),
    el('p', { class: 'hint' }, 'Hold the cube with yellow on top. The 3D cube starts at the case and plays the algorithm. Drag it to look around.'),
  );
  history.replaceState(null, '', `#stage=${stage}${stage === 'f2l' ? `&slot=${slot}` : ''}&case=${c.id}`);
  sync();
}

const dur = () => 380;
async function goTo(p, animate = false) {
  p = Math.max(0, Math.min(moves.length, p));
  const from = pos;
  pos = p;
  if (animate && p === from + 1) await view.animate(moves[from], states[p], dur());
  else if (animate && p === from - 1) await view.animate(invertAlg([moves[p]])[0], states[p], dur());
  else view.setState(states[p]);
  sync();
}

function sync() {
  $('cd-moves').querySelectorAll('.move').forEach((b) => {
    const i = Number(b.dataset.i);
    b.classList.toggle('done', i < pos);
    b.classList.toggle('next', i === pos);
  });
  $('cd-back').disabled = pos === 0;
  $('cd-reset').disabled = pos === 0;
  $('cd-fwd').disabled = pos === moves.length;
  $('cd-play').textContent = playing ? '⏸ Pause' : pos === moves.length ? '↺ Replay' : '▶ Play';
}

async function play() {
  if (playing) { playing = false; sync(); return; }
  if (pos === moves.length) await goTo(0);
  playing = true;
  sync();
  while (playing && pos < moves.length && $('case-dialog').open) {
    await goTo(pos + 1, true);
    await new Promise((r) => setTimeout(r, 90));
  }
  playing = false;
  sync();
}

$('cd-play').addEventListener('click', play);
$('cd-fwd').addEventListener('click', () => { playing = false; goTo(pos + 1, true); });
$('cd-back').addEventListener('click', () => { playing = false; goTo(pos - 1, true); });
$('cd-reset').addEventListener('click', () => { playing = false; goTo(0); });
$('cd-close').addEventListener('click', () => $('case-dialog').close());
$('case-dialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('case-dialog').addEventListener('close', () => {
  playing = false;
  $('cd-video').replaceChildren(); // stop the video
  history.replaceState(null, '', `#stage=${stage}${stage === 'f2l' ? `&slot=${slot}` : ''}`);
});
$('case-dialog').addEventListener('keydown', (e) => {
  if (e.target.closest('input')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); playing = false; goTo(pos + 1, true); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); playing = false; goTo(pos - 1, true); }
});

// ---- start ----------------------------------------------------------------------------------

function update() {
  history.replaceState(null, '', `#stage=${stage}${stage === 'f2l' ? `&slot=${slot}` : ''}`);
  renderToolbar();
  renderList();
}
$('algo-search').addEventListener('input', renderList);
$('hide-learned').addEventListener('change', renderList);

loadVideos().then(() => {
  update();
  const want = hash.get('case');
  const c = want && items().find((x) => x.id === want);
  if (c) openCase(c);
});
