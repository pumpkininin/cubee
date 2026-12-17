// Admin page: edit the finger-trick video link of every case, preview it, and publish
// src/data/videos.json (download it, or commit it to GitHub with a personal token).

import { SOLVED } from './cube.js';
import { CASES, caseState, maskF2L } from './cases.js';
import { renderIso, renderNet, renderTop } from './net.js';
import { DRAFT_KEY, VIDEOS_PATH, canonicalUrl, embedUrl, parseYouTube, searchUrl } from './video.js';
import { parseClock, parseTimestamps } from './timestamps.js';

const DEFAULT_REPO = 'pumpkininin/cubee';
const DEFAULT_BRANCH = 'main';
const GH_KEY = 'cubee.admin.github';
const TOKEN_KEY = 'cubee.admin.token';
const GROUPS = ['All', 'Cross', 'F2L', 'OLL', 'PLL', 'EOLL'];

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
const store = {
  get(k, area = localStorage) { try { return area.getItem(k); } catch { return null; } },
  set(k, v, area = localStorage) { try { if (v === null) area.removeItem(k); else area.setItem(k, v); } catch { /* blocked */ } },
};

let published = {};
let draft = {};
let group = 'All';
let selected = 'cross';
const rows = new Map(); // case id -> {li, input, state}
const typed = new Map(); // case id -> text typed that is not a valid link yet

// ---- data ------------------------------------------------------------------

function serialize(map) {
  const out = {};
  for (const c of CASES) if (map[c.id]) out[c.id] = map[c.id];
  return `${JSON.stringify(out, null, 2)}\n`;
}
const changedIds = () => CASES.filter((c) => (draft[c.id] || '') !== (published[c.id] || '')).map((c) => c.id);

function saveDraft() {
  store.set(DRAFT_KEY, changedIds().length ? JSON.stringify(draft) : null);
  updateSummary();
}

function setLink(id, url) {
  if (url) draft[id] = url;
  else delete draft[id];
  saveDraft();
  updateRow(id);
  if (id === selected) renderPreview();
}

// ---- list ------------------------------------------------------------------

function picture(c, size) {
  const box = el('div');
  if (c.group === 'Cross') renderNet(box, SOLVED, { size: size / 3, label: 'Cross' });
  else if (c.group === 'F2L') renderIso(box, maskF2L(caseState(c.alg)), { size, label: `${c.name} picture` });
  else renderTop(box, caseState(c.alg), { size, orientationOnly: c.group !== 'PLL', edgesOnly: c.group === 'EOLL', label: `${c.name} picture` });
  return box;
}

function buildList() {
  const list = $('case-list');
  for (const c of CASES) {
    const input = el('input', {
      type: 'url', inputmode: 'url', placeholder: 'Paste a YouTube link', 'aria-label': `YouTube link for ${c.name}`,
      spellcheck: 'false', autocomplete: 'off',
    });
    input.value = draft[c.id] || '';
    input.addEventListener('focus', () => select(c.id, { scroll: false }));
    input.addEventListener('input', () => onType(c.id, input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); moveSelection(1, true); }
      if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); moveSelection(1, true); }
      if (e.key === 'ArrowUp' && e.altKey) { e.preventDefault(); moveSelection(-1, true); }
    });
    const state = el('span', { class: 'state' });
    const li = el('li', { class: 'case-row', 'data-id': c.id },
      el('div', { class: 'pic', onclick: () => select(c.id) }, picture(c, c.group === 'F2L' ? 64 : 12)),
      el('div', { class: 'name', onclick: () => select(c.id) },
        el('strong', {}, c.name), el('span', {}, c.subset), c.alg ? el('code', { title: c.alg }, c.alg) : ''),
      input, state);
    rows.set(c.id, { li, input, state, c });
    list.append(li);
    updateRow(c.id);
  }
}

function onType(id, text) {
  const v = text.trim();
  if (!v) { typed.delete(id); setLink(id, ''); return; }
  const parsed = parseYouTube(v);
  if (parsed) { typed.delete(id); setLink(id, canonicalUrl(parsed)); } else { typed.set(id, v); updateRow(id); if (id === selected) renderPreview(); }
}

function updateRow(id) {
  const r = rows.get(id);
  const bad = typed.has(id);
  const has = !!draft[id];
  const changed = (draft[id] || '') !== (published[id] || '');
  r.input.classList.toggle('bad', bad);
  r.input.setAttribute('aria-invalid', bad);
  if (document.activeElement !== r.input && !bad) r.input.value = draft[id] || '';
  r.state.className = `state ${bad ? 'bad' : changed ? 'changed' : has ? 'ok' : 'none'}`;
  r.state.textContent = bad ? 'Not a YouTube link' : changed ? (has ? '● Changed' : '● Removed') : has ? '✓ Video' : 'No video';
}

function applyFilters() {
  const q = $('search').value.trim().toLowerCase();
  const f = $('filter').value;
  for (const [id, r] of rows) {
    const c = r.c;
    const text = `${c.name} ${c.subset} ${c.alg} ${c.id}`.toLowerCase();
    const has = !!draft[id];
    const changed = (draft[id] || '') !== (published[id] || '');
    const show = (group === 'All' || c.group === group) && (!q || q.split(/\s+/).every((w) => text.includes(w)))
      && (f === 'all' || (f === 'missing' && !has) || (f === 'has' && has) || (f === 'changed' && changed));
    r.li.hidden = !show;
  }
}

function visibleIds() { return [...rows].filter(([, r]) => !r.li.hidden).map(([id]) => id); }

function moveSelection(delta, focusInput = false) {
  const ids = visibleIds();
  const i = ids.indexOf(selected);
  const next = ids[Math.max(0, Math.min(ids.length - 1, i + delta))];
  if (next) select(next);
  if (focusInput && next) rows.get(next).input.focus();
}

function select(id, { scroll = true } = {}) {
  if (selected && rows.get(selected)) rows.get(selected).li.classList.remove('selected');
  selected = id;
  const r = rows.get(id);
  r.li.classList.add('selected');
  if (scroll) r.li.scrollIntoView({ block: 'nearest' });
  renderPreview();
}

// ---- preview -------------------------------------------------------------------

function renderPreview() {
  const r = rows.get(selected);
  const c = r.c;
  const link = draft[c.id];
  const video = parseYouTube(link);
  const query = c.group === 'Cross' ? 'CFOP cross tutorial finger tricks'
    : c.group === 'PLL' ? `${c.name.replace('Permutation', 'Perm')} finger tricks` : `${c.name} finger tricks ${c.alg}`;
  const parts = [
    el('h3', {}, c.name),
    el('p', { class: 'sub' }, c.subset),
    el('div', { class: 'pv-pic' }, picture(c, c.group === 'F2L' ? 130 : 22), c.alg ? el('div', { class: 'alg' }, c.alg) : ''),
  ];
  if (video) {
    parts.push(el('iframe', {
      src: embedUrl(video), title: `Video for ${c.name}`,
      allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture', allowfullscreen: true,
      referrerpolicy: 'strict-origin-when-cross-origin',
    }));
    const toSec = (v) => (/^\d+(:\d{1,2}){0,2}$/.test(v.trim()) ? parseClock(v.trim()) : null);
    const start = el('input', { type: 'text', inputmode: 'numeric', class: 'time-in', value: fmt(video.start), id: 'pv-start', 'aria-label': 'Start time, minutes:seconds' });
    const end = el('input', { type: 'text', inputmode: 'numeric', class: 'time-in', value: video.end ? fmt(video.end) : '', placeholder: 'end of video', id: 'pv-end', 'aria-label': 'End time, minutes:seconds' });
    const apply = () => {
      const a = toSec(start.value) ?? video.start;
      const b = end.value.trim() ? toSec(end.value) : null;
      setLink(c.id, canonicalUrl({ id: video.id, start: a, end: b && b > a ? b : null }));
    };
    start.addEventListener('change', apply);
    end.addEventListener('change', apply);
    parts.push(
      el('div', { class: 'row' },
        el('label', { for: 'pv-start' }, 'Start at'), start,
        el('label', { for: 'pv-end' }, 'End at'), end,
        el('span', { class: 'hint' }, 'm:ss')),
      el('div', { class: 'row' },
        el('a', { class: 'button-like', href: link, target: '_blank', rel: 'noopener' }, 'Open on YouTube ↗'),
        el('a', { class: 'button-like', href: searchUrl(query), target: '_blank', rel: 'noopener' }, 'Find another ↗'),
        el('button', { type: 'button', class: 'secondary', onclick: () => { r.input.value = ''; setLink(c.id, ''); } }, 'Remove')),
    );
  } else {
    parts.push(
      el('div', { class: 'empty' }, typed.has(c.id) ? 'That link is not a YouTube video. Use a link like youtube.com/watch?v=… or youtu.be/…' : 'No video yet. Search YouTube, copy the link of a good video, and paste it in this case\'s box.'),
      el('div', { class: 'row' },
        el('a', { class: 'video-search', href: searchUrl(query), target: '_blank', rel: 'noopener' }, 'Search YouTube ↗'),
        el('button', { type: 'button', class: 'secondary', onclick: () => r.input.focus() }, 'Paste a link')),
    );
  }
  if ((published[c.id] || '') !== (draft[c.id] || '')) {
    parts.push(el('p', { class: 'hint' }, published[c.id] ? `Published link: ${published[c.id]}` : 'Not published yet.',
      ' ', el('button', { type: 'button', class: 'secondary', onclick: () => { typed.delete(c.id); setLink(c.id, published[c.id] || ''); } }, 'Undo change')));
  }
  parts.push(el('p', { class: 'kbd' }, 'Tip: press Enter in a link box to jump to the next case. A time in the link (t=95 or t=1m35s) becomes the start time.'));
  $('preview').replaceChildren(...parts);
}

const fmt = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}`) + `:${String(s % 60).padStart(2, '0')}`;

// ---- summary ---------------------------------------------------------------------

function updateSummary() {
  const filled = CASES.filter((c) => draft[c.id]).length;
  $('count-filled').textContent = filled;
  $('count-total').textContent = CASES.length;
  $('progress-groups').replaceChildren(...GROUPS.slice(1).map((g) => {
    const all = CASES.filter((c) => c.group === g);
    const n = all.filter((c) => draft[c.id]).length;
    return el('span', { class: 'pg' }, `${g} ${n}/${all.length}`, el('span', { class: 'bar' }, el('i', { style: `width:${(100 * n) / all.length}%` })));
  }));
  const n = changedIds().length;
  $('changes').textContent = n ? `${n} change${n > 1 ? 's' : ''} not published` : 'Everything is published';
  $('changes').classList.toggle('dirty', n > 0);
}

// ---- file actions ----------------------------------------------------------------

function download() {
  const blob = new Blob([serialize(draft)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: 'videos.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importFile(file) {
  try {
    const data = JSON.parse(await file.text());
    let n = 0;
    let skipped = 0;
    for (const [id, url] of Object.entries(data)) {
      const v = parseYouTube(url);
      if (rows.has(id) && v) { draft[id] = canonicalUrl(v); n++; } else skipped++;
    }
    saveDraft();
    for (const id of rows.keys()) updateRow(id);
    applyFilters();
    renderPreview();
    alert(`Imported ${n} link${n === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} that were not valid` : ''}.`);
  } catch (e) {
    alert(`Could not read that file: ${e.message}`);
  }
}

function wireMenu() {
  const btn = $('more-btn');
  const menu = $('more-menu');
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', () => { menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.menu')) close(); });
  $('download').addEventListener('click', () => { close(); download(); });
  $('copy').addEventListener('click', async () => {
    close();
    try { await navigator.clipboard.writeText(serialize(draft)); $('changes').textContent = 'JSON copied'; } catch { alert(serialize(draft)); }
  });
  $('import').addEventListener('change', (e) => { close(); if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });
  $('discard').addEventListener('click', () => {
    close();
    if (!changedIds().length || !confirm('Throw away all changes that are not published?')) return;
    draft = { ...published };
    typed.clear();
    saveDraft();
    for (const id of rows.keys()) updateRow(id);
    applyFilters();
    renderPreview();
  });
}

// ---- GitHub publishing --------------------------------------------------------------

const b64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};

export async function publishToGitHub({ repo, branch, token, message, content, fetchImpl = fetch }) {
  const api = `https://api.github.com/repos/${repo}/contents/${VIDEOS_PATH}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const cur = await fetchImpl(`${api}?ref=${encodeURIComponent(branch)}`, { headers, cache: 'no-store' });
  let sha;
  if (cur.ok) sha = (await cur.json()).sha;
  else if (cur.status !== 404) throw new Error(await ghError(cur));
  const res = await fetchImpl(api, {
    method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: b64(content), branch, ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) throw new Error(await ghError(res));
  return res.json();
}

async function ghError(res) {
  let msg = '';
  try { msg = (await res.json()).message || ''; } catch { /* no body */ }
  if (res.status === 401) return 'GitHub did not accept the token. Check it has not expired.';
  if (res.status === 403) return `The token is not allowed to write to this repository (${msg}). It needs Contents: read and write.`;
  if (res.status === 404) return 'Repository or branch not found, or the token cannot see it.';
  if (res.status === 409) return 'The file changed on GitHub meanwhile. Reload the page and try again.';
  return `GitHub error ${res.status}: ${msg}`;
}

function wirePublish() {
  const dlg = $('publish-dialog');
  const status = $('publish-status');
  const settings = JSON.parse(store.get(GH_KEY) || '{}');
  $('publish').addEventListener('click', () => {
    $('gh-repo').value = settings.repo || DEFAULT_REPO;
    $('gh-branch').value = settings.branch || DEFAULT_BRANCH;
    const remembered = store.get(TOKEN_KEY);
    $('gh-token').value = remembered || store.get(TOKEN_KEY, sessionStorage) || '';
    $('gh-remember').checked = !!remembered;
    const n = changedIds().length;
    $('gh-message').value = `Update finger-trick videos (${n} change${n === 1 ? '' : 's'})`;
    status.textContent = n ? `${n} change${n === 1 ? '' : 's'} will be published.` : 'Nothing has changed since the last publish.';
    status.className = 'hint';
    dlg.showModal();
  });
  $('publish-download').addEventListener('click', download);
  $('publish-go').addEventListener('click', async () => {
    const repo = $('gh-repo').value.trim();
    const branch = $('gh-branch').value.trim();
    const token = $('gh-token').value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { status.textContent = 'Write the repository as owner/name.'; status.className = 'hint error'; return; }
    if (!branch || !token) { status.textContent = 'Fill in the branch and a token.'; status.className = 'hint error'; return; }
    Object.assign(settings, { repo, branch });
    store.set(GH_KEY, JSON.stringify(settings));
    store.set(TOKEN_KEY, $('gh-remember').checked ? token : null);
    store.set(TOKEN_KEY, token, sessionStorage);
    status.textContent = 'Publishing…';
    status.className = 'hint';
    $('publish-go').disabled = true;
    try {
      const result = await publishToGitHub({ repo, branch, token, message: $('gh-message').value.trim() || 'Update finger-trick videos', content: serialize(draft) });
      published = { ...draft };
      saveDraft();
      for (const id of rows.keys()) updateRow(id);
      renderPreview();
      status.replaceChildren('Published. ', el('a', { href: result.commit?.html_url || '#', target: '_blank', rel: 'noopener' }, 'See the commit ↗'),
        ' The live site updates after your host redeploys.');
      status.className = 'hint ok';
    } catch (e) {
      status.textContent = e.message;
      status.className = 'hint error';
    } finally {
      $('publish-go').disabled = false;
    }
  });
}

// ---- one video, many cases ------------------------------------------------------------

function wireBulk() {
  const dlg = $('bulk-dialog');
  let result = null;
  const preview = () => {
    const video = parseYouTube($('bulk-url').value);
    result = parseTimestamps($('bulk-text').value, { defaultGroup: $('bulk-group').value });
    const known = result.matches.filter((m) => rows.has(m.id));
    const box = $('bulk-preview');
    const parts = [];
    if ($('bulk-url').value.trim() && !video) parts.push(el('p', { class: 'bad' }, 'The link is not a YouTube video.'));
    if (known.length) {
      const replace = $('bulk-replace').checked;
      const kept = known.filter((m) => !replace && draft[m.id]).length;
      parts.push(el('p', {}, el('span', { class: 'ok' }, `${known.length} case${known.length === 1 ? '' : 's'} found`),
        kept ? ` (${kept} already have a video and will be kept)` : '',
        result.skipped.length ? `, ${result.skipped.length} line${result.skipped.length === 1 ? '' : 's'} skipped` : ''));
      parts.push(el('ul', {}, known.map((m) => el('li', {},
        el('span', {}, rows.get(m.id).c.name),
        el('span', {}, `${fmt(m.start)}${$('bulk-end').checked && m.end ? ` – ${fmt(m.end)}` : ''}`)))));
    } else if ($('bulk-text').value.trim()) {
      parts.push(el('p', { class: 'bad' }, 'No cases found. Each line needs a time like 1:23 and a case like OLL 27.'));
    }
    box.replaceChildren(...parts);
    $('bulk-apply').disabled = !video || !known.length;
  };
  $('bulk-open').addEventListener('click', () => { preview(); dlg.showModal(); });
  for (const id of ['bulk-url', 'bulk-text']) $(id).addEventListener('input', preview);
  for (const id of ['bulk-group', 'bulk-end', 'bulk-replace']) $(id).addEventListener('change', preview);
  $('bulk-apply').addEventListener('click', () => {
    const video = parseYouTube($('bulk-url').value);
    if (!video || !result) return;
    const withEnd = $('bulk-end').checked;
    const replace = $('bulk-replace').checked;
    let n = 0;
    for (const m of result.matches) {
      if (!rows.has(m.id) || (!replace && draft[m.id])) continue;
      draft[m.id] = canonicalUrl({ id: video.id, start: m.start, end: withEnd ? m.end : null });
      typed.delete(m.id);
      n++;
    }
    saveDraft();
    for (const id of rows.keys()) updateRow(id);
    applyFilters();
    renderPreview();
    dlg.close();
    $('changes').textContent = `${n} case${n === 1 ? '' : 's'} updated, not published yet`;
  });
}

// ---- start -------------------------------------------------------------------------

async function start() {
  try {
    const res = await fetch(VIDEOS_PATH, { cache: 'no-cache' });
    published = res.ok ? await res.json() : {};
  } catch {
    published = {};
  }
  let saved = null;
  try { saved = JSON.parse(store.get(DRAFT_KEY) || 'null'); } catch { /* none */ }
  draft = saved || { ...published };

  $('group-tabs').replaceChildren(...GROUPS.map((g) => el('button', {
    type: 'button', role: 'tab', 'aria-selected': g === group,
    onclick: (e) => {
      group = g;
      $('group-tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b === e.currentTarget));
      applyFilters();
      const ids = visibleIds();
      if (!ids.includes(selected) && ids[0]) select(ids[0]);
    },
  }, g)));
  buildList();
  wireMenu();
  wirePublish();
  wireBulk();
  $('search').addEventListener('input', applyFilters);
  $('filter').addEventListener('change', applyFilters);
  updateSummary();
  select('cross', { scroll: false });
}

if (typeof document !== 'undefined' && document.getElementById('case-list')) start();
