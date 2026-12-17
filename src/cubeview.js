// 3D cube drawn with CSS transforms. 26 cubies stay at fixed places; after each turn the
// sticker colours are repainted from the facelet state, so the picture always matches it.

import { GEOM, MOVE_DEFS, stickerAt } from './cube.js';

const SIZE = 56; // px per cubie
const FACE_TRANSFORMS = {
  '0,0,1': 'translateZ(H)',
  '0,0,-1': 'rotateY(180deg) translateZ(H)',
  '1,0,0': 'rotateY(90deg) translateZ(H)',
  '-1,0,0': 'rotateY(-90deg) translateZ(H)',
  '0,1,0': 'rotateX(90deg) translateZ(H)',
  '0,-1,0': 'rotateX(-90deg) translateZ(H)',
};

export class CubeView {
  constructor(container, { size = SIZE } = {}) {
    this.size = size;
    this.viewX = -28;
    this.viewY = -36;
    this.root = document.createElement('div');
    this.root.className = 'cube3d';
    this.root.style.setProperty('--s', `${size}px`);
    this.scene = document.createElement('div');
    this.scene.className = 'cube3d-scene';
    this.root.appendChild(this.scene);
    container.appendChild(this.root);
    this.cubies = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const el = document.createElement('div');
      el.className = 'cubie';
      const pos = [x, y, z];
      el.style.transform = this.place(pos);
      const stickers = [];
      for (const [nk, t] of Object.entries(FACE_TRANSFORMS)) {
        const n = nk.split(',').map(Number);
        const face = document.createElement('div');
        face.className = 'cubie-face';
        face.style.transform = t.replace('H', `${size / 2}px`);
        const idx = stickerAt(pos, n);
        if (idx !== undefined) {
          const st = document.createElement('div');
          st.className = 'sticker';
          face.appendChild(st);
          stickers.push({ idx, el: st });
        }
        el.appendChild(face);
      }
      this.scene.appendChild(el);
      this.cubies.push({ pos, el, stickers });
    }
    this.applyView();
    this.enableDrag();
  }

  place([x, y, z]) {
    const s = this.size;
    return `translate3d(${x * s}px, ${-y * s}px, ${z * s}px)`;
  }

  applyView() {
    this.scene.style.transform = `rotateX(${this.viewX}deg) rotateY(${this.viewY}deg)`;
  }

  resetView() {
    this.viewX = -28;
    this.viewY = -36;
    this.applyView();
  }

  enableDrag() {
    let start = null;
    this.root.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, vx: this.viewX, vy: this.viewY };
      this.root.setPointerCapture(e.pointerId);
    });
    this.root.addEventListener('pointermove', (e) => {
      if (!start) return;
      this.viewY = start.vy + (e.clientX - start.x) * 0.5;
      this.viewX = Math.max(-89, Math.min(89, start.vx - (e.clientY - start.y) * 0.5));
      this.applyView();
    });
    const end = () => { start = null; };
    this.root.addEventListener('pointerup', end);
    this.root.addEventListener('pointercancel', end);
  }

  setState(state) {
    this.state = state;
    for (const c of this.cubies) {
      c.el.getAnimations().forEach((a) => a.cancel());
      for (const s of c.stickers) s.el.dataset.c = state[s.idx];
    }
  }

  /** Animate one move, then show `newState`. */
  async animate(move, newState, duration = 300) {
    const [axis, layers, sign] = MOVE_DEFS[move.base];
    const q = move.amount === 3 ? -1 : move.amount;
    const theta = -90 * sign * q; // maths angle about the +axis (y up)
    const cssAngle = axis === 1 ? theta : -theta;
    const fn = ['rotateX', 'rotateY', 'rotateZ'][axis];
    const moving = this.cubies.filter((c) => layers.includes(c.pos[axis]));
    const anims = moving.map((c) => c.el.animate(
      [{ transform: `${fn}(0deg) ${this.place(c.pos)}` }, { transform: `${fn}(${cssAngle}deg) ${this.place(c.pos)}` }],
      { duration: duration * (q === 2 ? 1.4 : 1), easing: 'ease-in-out', fill: 'forwards' },
    ));
    try {
      await Promise.all(anims.map((a) => a.finished));
    } catch {
      // cancelled by a newer setState
    }
    this.setState(newState);
  }
}

export { GEOM };
