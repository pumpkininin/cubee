import { VIDEOS } from './data/videos.js';

const KEY = (caseId) => `cubee.video.${caseId}`;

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
  return { id, start };
}

export function videoFor(caseId) {
  if (!caseId) return null;
  let saved = null;
  try {
    saved = localStorage.getItem(KEY(caseId));
  } catch {
    // storage blocked
  }
  return parseYouTube(saved) || parseYouTube(VIDEOS[caseId]);
}

export function saveVideo(caseId, url) {
  try {
    if (url) localStorage.setItem(KEY(caseId), url);
    else localStorage.removeItem(KEY(caseId));
  } catch {
    // storage blocked
  }
}

export const hasSavedVideo = (caseId) => {
  try {
    return !!localStorage.getItem(KEY(caseId));
  } catch {
    return false;
  }
};

export const embedUrl = ({ id, start }) => `https://www.youtube-nocookie.com/embed/${id}?rel=0${start ? `&start=${start}` : ''}`;
export const searchUrl = (query) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
