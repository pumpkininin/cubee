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
