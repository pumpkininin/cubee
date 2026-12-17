// Finger-trick video links, one per case id, published in src/data/videos.json.
// The admin page (admin.html) edits that file. While editing, its unsaved draft lives in
// this browser's localStorage, and index.html?draft shows the draft instead.

export const VIDEOS_PATH = 'src/data/videos.json';
export const DRAFT_KEY = 'cubee.admin.draft';

let videos = {};

/** Load the published links (and the admin draft when the page URL has ?draft). */
export async function loadVideos({ useDraft = new URLSearchParams(location.search).has('draft') } = {}) {
  try {
    const res = await fetch(VIDEOS_PATH, { cache: 'no-cache' });
    videos = res.ok ? await res.json() : {};
  } catch {
    videos = {};
  }
  if (useDraft) {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (draft) videos = draft;
    } catch {
      // no draft
    }
  }
  return videos;
}

/** Read a YouTube link: returns {id, start} or null. */
export function parseYouTube(url) {
  if (!url) return null;
  let u;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = /^\/(embed|shorts|live|v)\/([^/?]+)/.exec(u.pathname);
      if (m) id = m[2];
    }
  }
  if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
  const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
  let start = 0;
  if (/^\d+s?$/.test(t)) start = parseInt(t, 10);
  else {
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
    if (m) start = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
  }
  const endRaw = u.searchParams.get('end');
  const end = endRaw && /^\d+$/.test(endRaw) ? parseInt(endRaw, 10) : null;
  return end && end > start ? { id, start, end } : { id, start };
}

/** A tidy link for storing: https://www.youtube.com/watch?v=ID[&t=START][&end=END] (end is used by the embed). */
export const canonicalUrl = ({ id, start, end }) => `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}` : ''}${end ? `&end=${end}` : ''}`;

export const videoFor = (caseId) => (caseId ? parseYouTube(videos[caseId]) : null);
export const embedUrl = ({ id, start, end }) => `https://www.youtube-nocookie.com/embed/${id}?rel=0${start ? `&start=${start}` : ''}${end ? `&end=${end}` : ''}`;
export const searchUrl = (query) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
