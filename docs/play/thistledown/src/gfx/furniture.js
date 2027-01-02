// Interior furniture sprites, drawn procedurally in the same style as sprites.js (shaded wood, light from
// top-left, top faces lighter than fronts, selective outline). 3/4 top-down view, 16px tiles.
// furnitureSprite(obj) → { canvas, ox, oy, shadow } — ox/oy offset the canvas from the object's footprint
// top-left pixel; shadow = { x, y, rx, ry } relative to the same origin (or null).
import { paint, selOutline } from './pixel.js';
import { hash2 } from './noise.js';
import { shade } from './palette.js';

const WOOD = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
const DARK = ['#2e1c12', '#3e2818', '#553420', '#6e4a2e', '#8a5e3a'];
const STONE = ['#5e5854', '#7d7672', '#9c9590', '#bcb5ae', '#d6d0c8'];
const IRON = ['#1e1e26', '#2e2e3a', '#44444f', '#5f5f6c', '#80808e'];
const BRASS = ['#8a6a20', '#b88d2c', '#e8c050', '#f6dc86'];
const QUILTS = [['#c9534f', '#e07a6a', '#9a3a36'], ['#4f74b0', '#7a9ad0', '#3a5688'], ['#4f8c59', '#78b07a', '#3a6a44'], ['#9a72c8', '#b89ae0', '#7a52a8']];

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/**
 * Make a sprite with a 1px transparent margin so the outline pass has room on every side.
 * w,h = drawing area; ox,oy = where the drawing area's top-left sits relative to the footprint origin.
 */
function make(w, h, ox, oy, shadow, fn) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  selOutline(c);
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}

/** Wooden box: lighter top face of height topH, front face with a dark bottom edge. */
function woodBox(ctx, x, y, w, h, topH, ramp = WOOD) {
  px(ctx, x, y, ramp[3], w, topH);
  px(ctx, x, y, ramp[4], w, 1);
  px(ctx, x, y, ramp[4], 1, topH);
  px(ctx, x, y + topH, ramp[1], w, 1);
  px(ctx, x, y + topH + 1, ramp[2], w, h - topH - 1);
  px(ctx, x, y + topH + 1, ramp[3], 1, h - topH - 1);
  px(ctx, x + w - 1, y + topH + 1, ramp[1], 1, h - topH - 1);
  px(ctx, x, y + h - 1, ramp[0], w, 1);
}

// ------------------------------------------------------------------ bedroom
function bed(v) {
  const [q, ql, qd] = QUILTS[v % QUILTS.length];
  return make(16, 34, 0, -2, { x: 8, y: 32, rx: 8, ry: 2 }, (ctx) => {
    // headboard
    px(ctx, 0, 0, WOOD[1], 16, 9);
    px(ctx, 1, 1, WOOD[3], 14, 6);
    px(ctx, 1, 1, WOOD[4], 14, 1);
    px(ctx, 0, 0, WOOD[2], 2, 10);
    px(ctx, 14, 0, WOOD[1], 2, 10);
    px(ctx, 3, 3, WOOD[2], 10, 1);
    // mattress frame
    px(ctx, 0, 9, WOOD[2], 16, 23);
    // pillow
    px(ctx, 2, 8, '#f4ecdc', 12, 5);
    px(ctx, 2, 8, '#ffffff', 12, 1);
    px(ctx, 2, 12, '#d8ccb6', 12, 1);
    px(ctx, 7, 9, '#e4d8c2', 2, 3);
    // quilt
    px(ctx, 1, 13, q, 14, 17);
    px(ctx, 1, 13, ql, 14, 2);
    px(ctx, 1, 15, '#f4ecdc', 14, 1); // folded sheet edge
    for (let y = 18; y < 30; y += 5) px(ctx, 1, y, qd, 14, 1);
    for (let x = 5; x < 15; x += 5) px(ctx, x, 16, qd, 1, 14);
    for (let y = 19; y < 29; y += 5) for (let x = 2; x < 14; x += 5) px(ctx, x + 1, y + 1, ql, 1, 1);
    px(ctx, 14, 13, qd, 1, 17);
    // footboard
    px(ctx, 0, 29, WOOD[2], 16, 5);
    px(ctx, 0, 29, WOOD[4], 16, 1);
    px(ctx, 0, 33, WOOD[0], 16, 1);
    px(ctx, 0, 29, WOOD[3], 2, 5);
  });
}

function dresser(v) {
  return make(16, 24, 0, -8, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    woodBox(ctx, 1, 6, 14, 18, 3);
    for (let i = 0; i < 3; i++) {
      const y = 10 + i * 4;
      px(ctx, 2, y, WOOD[1], 12, 1);
      px(ctx, 3, y + 1, WOOD[3], 10, 2);
      px(ctx, 7, y + 2, BRASS[2], 2, 1);
    }
    // little lamp on top
    px(ctx, 9, 3, BRASS[1], 2, 4);
    px(ctx, 7, 0, v % 2 ? '#f6dc86' : '#f4ecdc', 6, 3);
    px(ctx, 7, 0, '#fff8e0', 3, 1);
    // book
    px(ctx, 2, 5, '#4f74b0', 4, 2);
    px(ctx, 2, 5, '#7a9ad0', 4, 1);
  });
}

// ------------------------------------------------------------------ dining
function table(v) {
  return make(32, 22, 0, -6, { x: 16, y: 15, rx: 14, ry: 2 }, (ctx) => {
    // legs
    for (const lx of [2, 27]) {
      px(ctx, lx, 13, WOOD[1], 3, 9);
      px(ctx, lx, 13, WOOD[2], 1, 9);
    }
    // top
    px(ctx, 0, 0, WOOD[3], 32, 11);
    px(ctx, 0, 0, WOOD[4], 32, 1);
    for (let y = 3; y < 11; y += 3) px(ctx, 1, y, shade(WOOD[3], -0.08), 30, 1);
    px(ctx, 0, 11, WOOD[1], 32, 3);
    px(ctx, 0, 11, WOOD[2], 32, 1);
    if (v % 2 === 0) {
      // runner + vase
      px(ctx, 10, 0, '#f4ecdc', 12, 11);
      px(ctx, 10, 0, '#ffffff', 12, 1);
      px(ctx, 10, 3, '#c9534f', 12, 1);
      px(ctx, 10, 8, '#c9534f', 12, 1);
      px(ctx, 14, 2, '#4f74b0', 4, 6);
      px(ctx, 14, 2, '#7a9ad0', 1, 6);
      px(ctx, 15, -3, '#3f8a46', 1, 5);
      px(ctx, 13, -4, '#ee8fa8', 2, 2);
      px(ctx, 17, -3, '#f3d35b', 2, 2);
    } else {
      // plates and mugs
      for (const x of [4, 20]) {
        px(ctx, x, 3, '#e8e2d6', 8, 5);
        px(ctx, x + 1, 4, '#ffffff', 6, 3);
        px(ctx, x + 3, 5, '#c98b3c', 2, 1);
      }
      px(ctx, 14, 2, '#8a5a3a', 4, 5);
      px(ctx, 14, 2, '#f4ecdc', 4, 1);
      px(ctx, 18, 3, '#8a5a3a', 1, 2);
    }
  });
}

function chair(v) {
  return make(14, 20, 1, -6, { x: 8, y: 15, rx: 6, ry: 1 }, (ctx) => {
    // back legs + backrest
    px(ctx, 1, 0, WOOD[1], 2, 14);
    px(ctx, 11, 0, WOOD[1], 2, 14);
    px(ctx, 1, 0, WOOD[3], 12, 2);
    px(ctx, 1, 0, WOOD[4], 12, 1);
    for (const x of [4, 7, 10]) px(ctx, x, 2, WOOD[2], 1, 7);
    px(ctx, 1, 5, WOOD[2], 12, 1);
    // seat
    px(ctx, 0, 10, WOOD[3], 14, 3);
    px(ctx, 0, 10, WOOD[4], 14, 1);
    px(ctx, 0, 13, WOOD[1], 14, 1);
    if (v % 2) px(ctx, 2, 10, '#c9534f', 10, 2); // cushion
    // front legs
    px(ctx, 1, 14, WOOD[2], 2, 6);
    px(ctx, 11, 14, WOOD[1], 2, 6);
  });
}

function stool() {
  return make(12, 12, 2, 3, { x: 8, y: 14, rx: 5, ry: 1 }, (ctx) => {
    px(ctx, 1, 5, WOOD[1], 2, 7);
    px(ctx, 9, 5, WOOD[1], 2, 7);
    px(ctx, 5, 6, WOOD[2], 2, 6);
    px(ctx, 2, 8, WOOD[2], 8, 1);
    px(ctx, 1, 1, WOOD[3], 10, 4);
    px(ctx, 0, 2, WOOD[3], 12, 2);
    px(ctx, 2, 1, WOOD[4], 6, 1);
    px(ctx, 0, 4, WOOD[1], 12, 1);
  });
}

// ------------------------------------------------------------------ kitchen / hearth
function stove() {
  return make(32, 40, 0, -24, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    // stovepipe up the wall
    px(ctx, 22, 0, IRON[2], 5, 16);
    px(ctx, 22, 0, IRON[3], 1, 16);
    px(ctx, 21, 6, IRON[1], 7, 2);
    // body
    px(ctx, 1, 16, IRON[1], 30, 22);
    px(ctx, 1, 16, IRON[2], 30, 1);
    // cooktop
    px(ctx, 0, 12, IRON[2], 32, 5);
    px(ctx, 0, 12, IRON[3], 32, 1);
    for (const x of [4, 13]) {
      px(ctx, x, 13, IRON[0], 7, 3);
      px(ctx, x + 1, 13, IRON[3], 5, 1);
    }
    // pot
    px(ctx, 4, 7, '#7a7a86', 8, 6);
    px(ctx, 4, 7, '#a4a4b0', 8, 1);
    px(ctx, 5, 8, '#c95a3a', 6, 1); // stew
    px(ctx, 3, 9, IRON[2], 1, 2);
    px(ctx, 12, 9, IRON[2], 1, 2);
    px(ctx, 6, 4, '#e6eef4', 1, 2); // steam
    px(ctx, 9, 2, '#e6eef4', 1, 2);
    // oven door with glow
    px(ctx, 4, 21, IRON[3], 14, 12);
    px(ctx, 5, 22, IRON[0], 12, 10);
    px(ctx, 6, 26, '#c9532a', 10, 5);
    px(ctx, 7, 27, '#f08a3c', 8, 3);
    px(ctx, 9, 28, '#ffd36b', 4, 1);
    px(ctx, 4, 20, BRASS[2], 14, 1); // handle
    // side drawer + knobs
    px(ctx, 21, 22, IRON[2], 8, 5);
    px(ctx, 21, 29, IRON[2], 8, 5);
    px(ctx, 24, 24, BRASS[2], 2, 1);
    px(ctx, 24, 31, BRASS[2], 2, 1);
    // feet
    px(ctx, 2, 38, IRON[0], 4, 2);
    px(ctx, 26, 38, IRON[0], 4, 2);
  });
}

function fireplace() {
  return make(32, 40, 0, -24, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    // stone surround
    for (let y = 0; y < 38; y++) {
      for (let x = 0; x < 32; x++) {
        const row = Math.floor(y / 5);
        const off = row % 2 ? 3 : 0;
        const brick = (x + off) % 7;
        let c = STONE[[2, 3, 2, 4][Math.floor(hash2(Math.floor((x + off) / 7), row, 61) * 4)]];
        if (y % 5 === 4 || brick === 6) c = STONE[1];
        else if (y % 5 === 0) c = shade(c, 0.1);
        px(ctx, x, y, c);
      }
    }
    // mantel
    px(ctx, -1, 10, WOOD[3], 34, 3);
    px(ctx, -1, 10, WOOD[4], 34, 1);
    px(ctx, -1, 13, WOOD[1], 34, 1);
    // mantel decor
    px(ctx, 4, 5, '#d6d0c8', 3, 5); // candle
    px(ctx, 5, 3, '#ffd36b', 1, 2);
    px(ctx, 24, 6, BRASS[1], 4, 4); // clock
    px(ctx, 25, 7, '#f4ecdc', 2, 2);
    // firebox
    px(ctx, 7, 18, '#1a1218', 18, 18);
    px(ctx, 6, 17, STONE[1], 20, 1);
    px(ctx, 8, 19, '#3a1e18', 16, 4);
    // logs
    px(ctx, 9, 32, WOOD[1], 14, 3);
    px(ctx, 9, 32, WOOD[2], 14, 1);
    px(ctx, 9, 32, '#c99a62', 2, 3);
    // flames
    const flame = [[11, 24, 3, 8, '#c9532a'], [15, 21, 3, 11, '#c9532a'], [19, 25, 3, 7, '#c9532a'], [12, 26, 2, 6, '#f08a3c'], [15, 23, 3, 9, '#f08a3c'], [19, 27, 2, 5, '#f08a3c'], [16, 26, 1, 6, '#ffd36b'], [12, 28, 1, 4, '#ffd36b'], [20, 29, 1, 3, '#ffd36b']];
    for (const [x, y, w, h, c] of flame) px(ctx, x, y, c, w, h);
    px(ctx, 16, 30, '#fff0b8', 1, 2);
    // hearth
    px(ctx, -1, 36, STONE[3], 34, 4);
    px(ctx, -1, 36, STONE[4], 34, 1);
    px(ctx, -1, 39, STONE[1], 34, 1);
  });
}

// ------------------------------------------------------------------ study / decor
function bookshelf(v) {
  const spines = ['#c9534f', '#4f74b0', '#4f8c59', '#e8c050', '#9a72c8', '#8a5a3a', '#e0843a', '#3f6a8a'];
  return make(32, 40, 0, -24, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    px(ctx, 0, 0, WOOD[1], 32, 40);
    px(ctx, 0, 0, WOOD[3], 32, 2);
    px(ctx, 0, 0, WOOD[4], 32, 1);
    px(ctx, 0, 0, WOOD[2], 2, 40);
    px(ctx, 30, 0, WOOD[0], 2, 40);
    for (let s = 0; s < 3; s++) {
      const top = 3 + s * 12;
      px(ctx, 2, top, DARK[1], 28, 10); // shelf back
      let x = 3;
      let n = 0;
      while (x < 28) {
        const w = 2 + Math.floor(hash2(n, s, 71 + v) * 2);
        const h = 6 + Math.floor(hash2(n, s, 72 + v) * 4);
        if (hash2(n, s, 73 + v) < 0.12 && x < 24) {
          // a leaning book or a small object
          px(ctx, x, top + 10 - 3, '#d6d0c8', 4, 3);
          px(ctx, x, top + 10 - 3, '#f4ecdc', 4, 1);
          x += 5;
        } else {
          const c = spines[Math.floor(hash2(n, s, 74 + v) * spines.length)];
          px(ctx, x, top + 10 - h, c, w, h);
          px(ctx, x, top + 10 - h, shade(c, 0.25), 1, h);
          px(ctx, x, top + 10 - h + 2, shade(c, -0.3), w, 1);
          x += w;
        }
        n++;
      }
      px(ctx, 1, top + 10, WOOD[3], 30, 2); // shelf plank
      px(ctx, 1, top + 10, WOOD[4], 30, 1);
    }
  });
}

function plant(v) {
  const leaf = ['#2d703d', '#3f9049', '#62b257', '#8ccb63'];
  return make(16, 24, 0, -8, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    // pot
    px(ctx, 4, 16, '#b85a3a', 8, 8);
    px(ctx, 3, 15, '#d0704a', 10, 2);
    px(ctx, 4, 17, '#d8805a', 2, 6);
    px(ctx, 10, 17, '#8a3e26', 2, 7);
    px(ctx, 4, 15, '#4a3020', 8, 1); // soil
    // fronds
    const fronds = v % 2
      ? [[8, 15, -5, -10], [8, 15, 4, -12], [8, 15, -7, -4], [8, 15, 7, -5], [8, 15, 0, -14]]
      : [[8, 15, -6, -8], [8, 15, 6, -9], [8, 15, -2, -13], [8, 15, 3, -12], [8, 15, -7, -2], [8, 15, 7, -3]];
    for (const [x0, y0, dx, dy] of fronds) {
      const steps = 14;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = x0 + dx * t;
        const y = y0 + dy * t + Math.sin(t * Math.PI) * -1;
        const w = t > 0.2 && t < 0.85 ? 2 : 1;
        px(ctx, x - (w > 1 ? 1 : 0), y, leaf[t < 0.4 ? 1 : t < 0.75 ? 2 : 3], w + 1, 1);
        px(ctx, x, y + 1, leaf[0]);
      }
    }
  });
}

// ------------------------------------------------------------------ shop / tavern
function counter(obj) {
  const fw = Math.max(1, obj.fw || 1);
  const W = fw * 16;
  const bar = obj.variant % 2 === 1;
  const ramp = bar ? DARK : WOOD;
  return make(W, 24, 0, -8, { x: W / 2, y: 15, rx: W / 2, ry: 2 }, (ctx) => {
    // top
    px(ctx, 0, 0, ramp[4], W, 8);
    px(ctx, 0, 0, shade(ramp[4], 0.2), W, 1);
    for (let x = 12; x < W; x += 16) px(ctx, x, 1, shade(ramp[4], -0.1), 1, 7);
    px(ctx, 0, 8, ramp[1], W, 1);
    // front panels
    px(ctx, 0, 9, ramp[2], W, 15);
    px(ctx, 0, 23, ramp[0], W, 1);
    for (let x = 0; x < W; x += 16) {
      px(ctx, x + 2, 11, ramp[1], 12, 1);
      px(ctx, x + 2, 11, ramp[1], 1, 10);
      px(ctx, x + 3, 12, ramp[3], 10, 8);
      px(ctx, x + 3, 12, shade(ramp[3], 0.12), 10, 1);
      px(ctx, x + 13, 12, ramp[1], 1, 9);
    }
    if (bar) {
      // brass foot rail and taps
      px(ctx, 0, 19, BRASS[1], W, 2);
      px(ctx, 0, 19, BRASS[3], W, 1);
      for (let x = 6; x < W; x += 24) {
        px(ctx, x, -6, BRASS[1], 2, 7);
        px(ctx, x - 1, -7, BRASS[2], 4, 2);
        px(ctx, x, -3, '#e8e2d6', 2, 1);
      }
      for (let x = 14; x < W - 4; x += 20) {
        px(ctx, x, 1, '#c98b3c', 4, 5); // mug
        px(ctx, x, 1, '#f4ecdc', 4, 1);
        px(ctx, x + 4, 2, '#c98b3c', 1, 3);
      }
    } else {
      // brass bell + ledger + scale
      px(ctx, 4, 2, BRASS[1], 5, 3);
      px(ctx, 5, 1, BRASS[3], 3, 1);
      px(ctx, 6, 0, BRASS[2], 1, 1);
      if (W >= 32) {
        px(ctx, 13, 2, '#7a3a2e', 8, 5);
        px(ctx, 14, 2, '#f4ecdc', 6, 4);
        px(ctx, 17, 2, '#7a3a2e', 1, 4);
        px(ctx, 15, 3, '#9a8a70', 1, 1);
      }
      if (W >= 48) {
        px(ctx, W - 12, 3, IRON[3], 8, 1);
        px(ctx, W - 9, 0, IRON[3], 2, 5);
        px(ctx, W - 13, 4, BRASS[2], 4, 1);
        px(ctx, W - 5, 4, BRASS[2], 4, 1);
      }
    }
  });
}

function shelf(v) {
  return make(32, 40, 0, -24, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    px(ctx, 0, 0, WOOD[1], 32, 40);
    px(ctx, 0, 0, WOOD[3], 32, 2);
    px(ctx, 0, 0, WOOD[4], 32, 1);
    px(ctx, 0, 0, WOOD[2], 2, 40);
    px(ctx, 30, 0, WOOD[0], 2, 40);
    for (let s = 0; s < 3; s++) {
      const top = 3 + s * 12;
      px(ctx, 2, top, DARK[2], 28, 10);
      if (v >= 10) {
        themedShelfRow(ctx, v, s, top);
        px(ctx, 1, top + 10, WOOD[3], 30, 2);
        px(ctx, 1, top + 10, WOOD[4], 30, 1);
        continue;
      }
      const kind = (s + v) % 3;
      if (kind === 0) {
        // glass jars with preserves
        const fills = ['#c9534f', '#e8c050', '#4f8c59', '#9a72c8'];
        for (let i = 0; i < 4; i++) {
          const x = 3 + i * 7;
          px(ctx, x, top + 3, '#cfe8f0', 5, 7);
          px(ctx, x, top + 5, fills[(i + v) % 4], 5, 5);
          px(ctx, x, top + 3, '#ffffff', 1, 6);
          px(ctx, x, top + 2, '#8a5a3a', 5, 1);
        }
      } else if (kind === 1) {
        // burlap sacks
        for (let i = 0; i < 3; i++) {
          const x = 3 + i * 9;
          px(ctx, x + 1, top + 2, '#c9a46a', 6, 8);
          px(ctx, x, top + 4, '#c9a46a', 8, 6);
          px(ctx, x + 1, top + 4, '#e0c088', 2, 5);
          px(ctx, x + 6, top + 5, '#a8844c', 2, 5);
          px(ctx, x + 2, top + 3, '#8a6a3a', 4, 1);
          px(ctx, x + 2, top + 1, ['#f3d35b', '#e8e2d6', '#7a4a2a'][i], 4, 2);
        }
      } else {
        // bread loaves and a cheese wheel
        for (let i = 0; i < 2; i++) {
          const x = 3 + i * 8;
          px(ctx, x, top + 5, '#c98b3c', 7, 5);
          px(ctx, x + 1, top + 4, '#dca456', 5, 2);
          px(ctx, x + 2, top + 5, '#8a5a2a', 1, 2);
          px(ctx, x + 4, top + 5, '#8a5a2a', 1, 2);
        }
        px(ctx, 20, top + 4, '#e8c050', 9, 6);
        px(ctx, 20, top + 4, '#f6dc86', 9, 2);
        px(ctx, 26, top + 6, '#b88d2c', 3, 4);
      }
      px(ctx, 1, top + 10, WOOD[3], 30, 2);
      px(ctx, 1, top + 10, WOOD[4], 30, 1);
    }
  });
}

/** Interiors pass: rows for themed shelves (variant 10 smithy ore, 11 tavern bottles, 12 kitchen/cellar crockery). */
function themedShelfRow(ctx, v, s, top) {
  if (v === 10) {
    if (s === 0) {
      // ingots stacked in a pyramid
      for (let i = 0; i < 3; i++) {
        px(ctx, 4 + i * 8, top + 7, '#c87a3a', 7, 3);
        px(ctx, 4 + i * 8, top + 7, '#e8a060', 7, 1);
      }
      for (let i = 0; i < 2; i++) {
        px(ctx, 8 + i * 8, top + 4, '#a8acb8', 7, 3);
        px(ctx, 8 + i * 8, top + 4, '#d8dce4', 7, 1);
      }
    } else {
      // lumps of ore with tags
      const ores = s === 1 ? ['#8a6a5a', '#b07a4a', '#7a7a86'] : ['#5a6a7a', '#7a8a9a', '#c87a3a'];
      for (let i = 0; i < 4; i++) {
        const x = 3 + i * 7;
        px(ctx, x, top + 5, ores[i % 3], 6, 5);
        px(ctx, x + 1, top + 4, ores[(i + 1) % 3], 4, 2);
        px(ctx, x + 1, top + 5, '#ffffff55', 1, 1);
        px(ctx, x + 4, top + 7, '#e8e2d6', 2, 2);
      }
    }
  } else if (v === 11) {
    if (s === 1) {
      // copper kettles
      for (let i = 0; i < 3; i++) {
        const x = 3 + i * 9;
        px(ctx, x + 1, top + 4, '#b8683a', 6, 6);
        px(ctx, x, top + 6, '#b8683a', 8, 3);
        px(ctx, x + 2, top + 4, '#e8a070', 2, 3);
        px(ctx, x + 7, top + 5, '#8a4a2a', 2, 1);
        px(ctx, x + 3, top + 2, '#8a4a2a', 3, 2);
      }
    } else {
      // bottles of cordial
      const cols = ['#c9534f', '#4f8c59', '#e8c050', '#9a72c8', '#6a9ae0', '#e0843a'];
      for (let i = 0; i < 6; i++) {
        const x = 3 + i * 4 + (s === 2 ? 1 : 0);
        px(ctx, x, top + 4, cols[(i + s) % 6], 3, 6);
        px(ctx, x + 1, top + 2, cols[(i + s) % 6], 1, 2);
        px(ctx, x, top + 4, '#ffffff66', 1, 4);
        px(ctx, x + 1, top + 1, '#8a6a3a', 1, 1);
      }
    }
  } else {
    if (s === 0) {
      // plates standing on edge
      for (let i = 0; i < 4; i++) {
        const x = 4 + i * 6;
        px(ctx, x, top + 2, '#e8e2d6', 5, 8);
        px(ctx, x + 1, top + 3, '#6a9ae0', 3, 6);
        px(ctx, x + 2, top + 4, '#f4ecdc', 1, 4);
      }
    } else if (s === 1) {
      // cups and a teapot
      for (let i = 0; i < 3; i++) {
        px(ctx, 3 + i * 5, top + 6, ['#c9534f', '#e8c050', '#4f8c59'][i], 4, 4);
        px(ctx, 7 + i * 5, top + 7, '#8a5a3a', 1, 2);
      }
      px(ctx, 19, top + 4, '#f4ecdc', 8, 6);
      px(ctx, 18, top + 6, '#f4ecdc', 10, 3);
      px(ctx, 22, top + 2, '#c9534f', 2, 2);
      px(ctx, 27, top + 5, '#e8e2d6', 2, 2);
    } else {
      // tins and jars
      for (let i = 0; i < 4; i++) {
        const x = 3 + i * 7;
        px(ctx, x, top + 4, ['#a8acb8', '#c9534f', '#e8c050', '#a8acb8'][i], 5, 6);
        px(ctx, x, top + 4, '#ffffff55', 5, 1);
        px(ctx, x + 1, top + 6, '#f4ecdc', 3, 2);
      }
    }
  }
}

// ------------------------------------------------------------------ smithy / carpentry
function anvil() {
  return make(16, 14, 0, 2, { x: 8, y: 14, rx: 7, ry: 1 }, (ctx) => {
    // stump base
    px(ctx, 4, 8, WOOD[2], 8, 6);
    px(ctx, 4, 8, WOOD[3], 2, 6);
    px(ctx, 10, 8, WOOD[1], 2, 6);
    px(ctx, 3, 13, WOOD[1], 10, 1);
    // anvil
    px(ctx, 5, 5, IRON[2], 6, 3);
    px(ctx, 1, 1, IRON[2], 14, 4);
    px(ctx, 0, 2, IRON[2], 2, 2); // horn
    px(ctx, 1, 1, IRON[4], 13, 1);
    px(ctx, 1, 4, IRON[1], 14, 1);
    px(ctx, 4, 7, IRON[1], 8, 1);
  });
}

function forge() {
  return make(32, 40, 0, -24, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    // hood
    for (let y = 0; y < 14; y++) {
      const inset = Math.max(0, 6 - Math.floor(y / 2));
      px(ctx, inset + 2, y, y < 2 ? IRON[3] : IRON[1], 28 - inset * 2, 1);
      px(ctx, inset + 2, y, IRON[3], 1, 1);
    }
    px(ctx, 12, 0, IRON[2], 8, 4);
    // brick hearth
    for (let y = 14; y < 40; y++) {
      for (let x = 0; x < 32; x++) {
        const row = Math.floor((y - 14) / 4);
        const brick = (x + (row % 2 ? 3 : 0)) % 6;
        let c = (y - 14) % 4 === 3 || brick === 5 ? '#5e2e24' : x < 4 ? '#c4664e' : '#a8503e';
        px(ctx, x, y, c);
      }
    }
    // coal bed
    px(ctx, 4, 16, '#1a1218', 24, 8);
    for (let x = 5; x < 27; x++) {
      const hgt = hash2(x, 0, 81);
      px(ctx, x, 19, hgt < 0.4 ? '#c9532a' : hgt < 0.75 ? '#f08a3c' : '#ffd36b', 1, 4);
      if (hgt > 0.85) px(ctx, x, 18, '#fff0b8');
    }
    px(ctx, 3, 24, '#3a3a46', 26, 2);
    px(ctx, 3, 24, '#5f5f6c', 26, 1);
    // bellows on the side
    px(ctx, 25, 28, '#7a4a2e', 7, 9);
    px(ctx, 25, 28, '#9c6040', 7, 2);
    px(ctx, 27, 34, '#3a3a46', 3, 4);
    // tongs leaning
    px(ctx, 3, 27, IRON[3], 1, 11);
    px(ctx, 5, 27, IRON[3], 1, 11);
    px(ctx, 3, 27, IRON[2], 3, 1);
  });
}

function workbench(v) {
  return make(32, 22, 0, -6, { x: 16, y: 15, rx: 14, ry: 2 }, (ctx) => {
    for (const lx of [2, 27]) {
      px(ctx, lx, 12, WOOD[1], 3, 10);
      px(ctx, lx, 12, WOOD[2], 1, 10);
    }
    px(ctx, 2, 17, WOOD[2], 28, 2); // stretcher
    px(ctx, 0, 2, WOOD[3], 32, 9);
    px(ctx, 0, 2, WOOD[4], 32, 1);
    for (let y = 4; y < 11; y += 3) px(ctx, 1, y, shade(WOOD[3], -0.1), 30, 1);
    px(ctx, 0, 11, WOOD[1], 32, 2);
    // vise
    px(ctx, 26, 4, IRON[2], 6, 4);
    px(ctx, 26, 4, IRON[4], 6, 1);
    px(ctx, 29, 8, IRON[3], 1, 4);
    // hammer
    px(ctx, 4, 6, WOOD[1], 8, 1);
    px(ctx, 11, 4, IRON[2], 3, 4);
    px(ctx, 11, 4, IRON[4], 3, 1);
    // saw
    px(ctx, 14, 5, '#c9c4ba', 9, 3);
    px(ctx, 14, 5, '#ece8e0', 9, 1);
    for (let x = 14; x < 23; x += 2) px(ctx, x, 8, '#8a8a96');
    px(ctx, 22, 4, WOOD[1], 3, 4);
    // shavings
    for (let i = 0; i < 4; i++) px(ctx, 5 + i * 5, 0 + (i % 2), '#e8c88a', 3, 2);
    if (v % 2) px(ctx, 5, 1, '#d6a472', 10, 2); // a plank on top
  });
}

function lumber() {
  return make(32, 20, 0, -4, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    for (let layer = 0; layer < 3; layer++) {
      const y = 13 - layer * 5;
      const inset = layer * 2;
      const ramp = [['#b8864e', '#d6a472', '#8a5a34'], ['#c99a62', '#e0b47e', '#94643c'], ['#ad7a46', '#cc9a64', '#7d5232']][layer];
      px(ctx, inset, y, ramp[0], 32 - inset * 2, 5);
      px(ctx, inset, y, ramp[1], 32 - inset * 2, 1);
      px(ctx, inset, y + 4, ramp[2], 32 - inset * 2, 1);
      for (let x = inset + 8; x < 32 - inset; x += 9) px(ctx, x, y + 1, ramp[2], 1, 3);
      // end grain
      px(ctx, inset, y + 1, '#e8c88a', 2, 3);
      px(ctx, inset + 1, y + 2, '#a87444', 1, 1);
    }
    px(ctx, 0, 18, WOOD[0], 32, 2);
  });
}

// ------------------------------------------------------------------ clinic
function cot() {
  const metal = ['#7d8794', '#a4aeba', '#d4dce4'];
  return make(16, 34, 0, -2, { x: 8, y: 32, rx: 8, ry: 2 }, (ctx) => {
    // head rail
    px(ctx, 0, 0, metal[0], 16, 8);
    px(ctx, 1, 1, metal[2], 14, 1);
    for (let x = 3; x < 14; x += 3) px(ctx, x, 2, metal[1], 1, 5);
    px(ctx, 0, 0, metal[1], 2, 9);
    px(ctx, 14, 0, metal[0], 2, 9);
    // frame and mattress
    px(ctx, 0, 8, metal[0], 16, 23);
    px(ctx, 1, 8, '#ffffff', 14, 5); // pillow
    px(ctx, 1, 12, '#dfe6ec', 14, 1);
    px(ctx, 1, 13, '#a8cce8', 14, 17); // blanket
    px(ctx, 1, 13, '#ffffff', 14, 3); // folded sheet
    px(ctx, 1, 15, '#dfe6ec', 14, 1);
    for (let y = 19; y < 30; y += 4) px(ctx, 1, y, '#8ab4d8', 14, 1);
    px(ctx, 14, 13, '#7aa4c8', 1, 17);
    // foot rail + wheels
    px(ctx, 0, 30, metal[0], 16, 2);
    px(ctx, 0, 30, metal[2], 16, 1);
    px(ctx, 1, 32, '#2e2e3a', 2, 2);
    px(ctx, 13, 32, '#2e2e3a', 2, 2);
  });
}

function cabinet(v) {
  if (v === 2) return kitchenDresser();
  if (v === 3) return toolRack();
  return make(16, 32, 0, -16, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    const body = v % 2 ? WOOD : ['#7a8a96', '#a4b0ba', '#c4ced6', '#dfe6ec', '#f4f8fa'];
    px(ctx, 0, 0, body[1], 16, 32);
    px(ctx, 0, 0, body[3], 16, 2);
    px(ctx, 0, 0, body[4], 16, 1);
    px(ctx, 0, 0, body[2], 1, 32);
    px(ctx, 15, 0, body[0], 1, 32);
    // red cross emblem
    px(ctx, 6, 3, '#d6453c', 4, 1);
    px(ctx, 7, 2, '#d6453c', 2, 3);
    // glass doors with bottles
    px(ctx, 2, 6, '#cfe8f0', 12, 14);
    px(ctx, 8, 6, body[1], 1, 14);
    px(ctx, 2, 12, body[2], 12, 1);
    const bottles = ['#4f8c59', '#c9534f', '#e8c050', '#6a9ae0', '#9a72c8'];
    for (let i = 0; i < 4; i++) {
      px(ctx, 3 + i * 3, 8, bottles[i], 2, 4);
      px(ctx, 3 + i * 3, 7, '#f4ecdc', 2, 1);
      px(ctx, 3 + i * 3, 14, bottles[i + 1], 2, 5);
    }
    px(ctx, 2, 6, '#ffffff', 1, 14);
    // drawers
    px(ctx, 2, 22, body[2], 12, 4);
    px(ctx, 2, 27, body[2], 12, 4);
    px(ctx, 7, 23, BRASS[2], 2, 1);
    px(ctx, 7, 28, BRASS[2], 2, 1);
  });
}

/** Interiors pass: a painted kitchen dresser (cupboard variant 2): plate rack on top, cupboard doors below. */
function kitchenDresser() {
  const P = ['#3e5a44', '#4e7256', '#62906a', '#7eac84', '#a0c8a4'];
  return make(16, 32, 0, -16, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    px(ctx, 0, 0, P[1], 16, 32);
    px(ctx, 0, 0, P[3], 16, 2);
    px(ctx, 0, 0, P[4], 16, 1);
    px(ctx, 0, 0, P[2], 1, 32);
    px(ctx, 15, 0, P[0], 1, 32);
    // open plate rack
    px(ctx, 2, 3, DARK[2], 12, 13);
    for (let i = 0; i < 3; i++) {
      px(ctx, 3 + i * 4, 4, '#e8e2d6', 3, 5);
      px(ctx, 4 + i * 4, 5, '#6a9ae0', 1, 3);
    }
    px(ctx, 2, 9, P[3], 12, 1);
    for (let i = 0; i < 3; i++) {
      px(ctx, 3 + i * 4, 12, ['#c9534f', '#e8c050', '#f4ecdc'][i], 3, 3);
      px(ctx, 6 + i * 4, 13, P[0], 1, 1);
    }
    // worktop and doors
    px(ctx, 0, 16, WOOD[3], 16, 2);
    px(ctx, 0, 16, WOOD[4], 16, 1);
    px(ctx, 2, 19, P[2], 5, 11);
    px(ctx, 9, 19, P[2], 5, 11);
    px(ctx, 2, 19, P[3], 5, 1);
    px(ctx, 9, 19, P[3], 5, 1);
    px(ctx, 6, 24, BRASS[2], 1, 2);
    px(ctx, 9, 24, BRASS[2], 1, 2);
  });
}

/** Interiors pass: the smithy's tool rack (cupboard variant 3): a pegboard of hammers, tongs and files. */
function toolRack() {
  return make(16, 32, 0, -16, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    px(ctx, 0, 0, WOOD[1], 16, 32);
    px(ctx, 0, 0, WOOD[3], 16, 2);
    px(ctx, 1, 2, '#8a6a4a', 14, 22);
    for (let y = 4; y < 24; y += 3) for (let x = 3; x < 15; x += 3) px(ctx, x, y, '#6a4a32', 1, 1);
    // hammers
    for (const [x, h] of [[3, 9], [6, 11]]) {
      px(ctx, x, 6, WOOD[3], 1, h);
      px(ctx, x - 1, 5, IRON[3], 3, 2);
    }
    // tongs (with a gap beside them: the missing lantern tongs)
    px(ctx, 9, 5, IRON[2], 1, 12);
    px(ctx, 11, 5, IRON[2], 1, 12);
    px(ctx, 9, 5, IRON[4], 3, 1);
    // files
    px(ctx, 3, 18, IRON[3], 8, 1);
    px(ctx, 3, 20, IRON[3], 6, 1);
    // drawer
    px(ctx, 1, 25, WOOD[2], 14, 6);
    px(ctx, 1, 25, WOOD[3], 14, 1);
    px(ctx, 7, 27, BRASS[2], 2, 1);
  });
}

function crateBox() {
  return make(14, 16, 1, 0, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    woodBox(ctx, 0, 0, 14, 16, 4);
    for (let y = 7; y < 15; y += 3) px(ctx, 1, y, WOOD[1], 12, 1);
  });
}

const MAKERS = {
  bed: (o) => bed(o.variant || 0),
  table: (o) => table(o.variant || 0),
  chair: (o) => chair(o.variant || 0),
  stool,
  stove,
  bookshelf: (o) => bookshelf(o.variant || 0),
  fireplace,
  plant: (o) => plant(o.variant || 0),
  counter,
  shelf: (o) => shelf(o.variant || 0),
  anvil,
  forge,
  workbench: (o) => workbench(o.variant || 0),
  lumber,
  cot,
  cabinet: (o) => cabinet(o.variant || 0),
  dresser: (o) => dresser(o.variant || 0),
};

export function furnitureSprite(obj) {
  const maker = MAKERS[obj.type];
  return maker ? maker(obj) : crateBox();
}
