// Light/dark theme switch shared by all pages. The <head> of each page applies the saved
// theme before first paint; this wires the toggle button in the nav.
const KEY = 'cubee.theme';
const root = document.documentElement;

function apply(theme) {
  root.dataset.theme = theme;
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀' : '☾';
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    btn.title = btn.getAttribute('aria-label');
  }
}

apply(root.dataset.theme || 'light');
document.getElementById('theme-toggle')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(KEY, next); } catch { /* storage blocked */ }
  apply(next);
});
