import { stickerAt } from './cube.js';

// Flat (unfolded) picture of the cube:      U
//                                          L F R B
//                                            D
const LAYOUT = { U: [0, 1], L: [1, 0], F: [1, 1], R: [1, 2], B: [1, 3], D: [2, 1] };
const FACE_INDEX = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };

/**
 * Draw a net into `container`. Options: size (px per sticker), onSticker(index) makes the
 * stickers clickable buttons (used by the colour editor).
 */
export function renderNet(container, state, { size = 18, onSticker = null, label = 'Cube net' } = {}) {
  const net = document.createElement('div');
  net.className = 'net';
  net.style.setProperty('--n', `${size}px`);
  net.setAttribute('role', onSticker ? 'group' : 'img');
  net.setAttribute('aria-label', label);
  for (const [face, [row, col]] of Object.entries(LAYOUT)) {
    const f = FACE_INDEX[face];
    const grid = document.createElement('div');
    grid.className = 'net-face';
    grid.style.gridRow = row + 1;
    grid.style.gridColumn = col + 1;
    for (let k = 0; k < 9; k++) {
      const idx = f * 9 + k;
      const cell = document.createElement(onSticker ? 'button' : 'div');
      cell.className = 'net-cell';
      cell.dataset.c = state[idx];
      if (onSticker) {
        cell.type = 'button';
        cell.title = `${face} face, sticker ${k + 1}`;
        if (k === 4) cell.disabled = true;
        else cell.addEventListener('click', () => onSticker(idx));
      }
      grid.appendChild(cell);
    }
    net.appendChild(grid);
  }
  container.replaceChildren(net);
  return net;
}

/**
 * Top-down picture of the last layer: the U face plus the top row of each side.
 * With `orientationOnly`, every sticker that is not the U colour is drawn grey (OLL style).
 */
export function renderTop(container, state, { size = 12, orientationOnly = false, edgesOnly = false, label = 'Top layer' } = {}) {
  const grid = document.createElement('div');
  grid.className = 'top-view';
  grid.style.setProperty('--n', `${size}px`);
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', label);
  const top = state[4];
  for (let gz = -2; gz <= 2; gz++) {
    for (let gx = -2; gx <= 2; gx++) {
      const cell = document.createElement('div');
      let idx;
      if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) idx = stickerAt([gx, 1, gz], [0, 1, 0]);
      else if (Math.abs(gx) <= 1) idx = stickerAt([gx, 1, Math.sign(gz)], [0, 0, Math.sign(gz)]);
      else if (Math.abs(gz) <= 1) idx = stickerAt([Math.sign(gx), 1, gz], [Math.sign(gx), 0, 0]);
      if (idx !== undefined) {
        const c = state[idx];
        cell.className = Math.abs(gx) === 2 || Math.abs(gz) === 2 ? 'tv-side' : 'tv-face';
        const isCorner = (Math.abs(gx) >= 1 && Math.abs(gz) >= 1);
        cell.dataset.c = (edgesOnly && isCorner) || (orientationOnly && c !== top) ? 'X' : c;
      }
      grid.appendChild(cell);
    }
  }
  container.replaceChildren(grid);
  return grid;
}

const COLORS = { W: '#ffffff', Y: '#ffd500', G: '#009e60', B: '#0051ba', R: '#c41e3a', O: '#ff6a13', X: '#8d939c' };

/** Small isometric picture showing the U, F and R faces (the usual way to draw F2L cases). */
export function renderIso(container, state, { size = 90, label = 'Cube picture' } = {}) {
  const ex = [0.866, 0.5], ez = [-0.866, 0.5], ey = [0, -1];
  const proj = ([x, y, z]) => [x * ex[0] + z * ez[0] + y * ey[0], x * ex[1] + z * ez[1] + y * ey[1]];
  const faces = [
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  ];
  const quad = (c, u, v, h) => [[1, 1], [1, -1], [-1, -1], [-1, 1]]
    .map(([a, b]) => proj([0, 1, 2].map((k) => c[k] + u[k] * a * h + v[k] * b * h))).map((p) => p.map((q) => q.toFixed(3)).join(',')).join(' ');
  let body = '';
  for (const f of faces) {
    body += `<polygon points="${quad(f.n.map((k) => k * 1.5), f.u, f.v, 1.5)}" fill="#15171c" stroke="#15171c" stroke-width=".12" stroke-linejoin="round"/>`;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const pos = [0, 1, 2].map((k) => f.n[k] + f.u[k] * a + f.v[k] * b);
      const idx = stickerAt(pos, f.n);
      const c = pos.map((k, i) => k + f.n[i] * 0.5);
      body += `<polygon points="${quad(c, f.u, f.v, 0.42)}" fill="${COLORS[state[idx]] || '#888'}" stroke="rgba(0,0,0,.25)" stroke-width=".03"/>`;
    }
  }
  container.innerHTML = `<svg viewBox="-2.75 -3.1 5.5 6.2" width="${size}" height="${(size * 6.2) / 5.5}" role="img" aria-label="${label.replace(/"/g, '')}">${body}</svg>`;
  return container.firstChild;
}
