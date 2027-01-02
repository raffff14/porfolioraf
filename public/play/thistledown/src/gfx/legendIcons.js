// Phase 4 art: the five Old Ones (one drawing each, used at icon size, on the mount and nowhere else), their mounts, and
// the river finds from Bram's cart. All drawn in code.
//   LEGEND_ICONS  id -> (ctx) 16x16 drawing, outlined by icons.js
//   LEGEND_MAKERS object type -> () => { canvas, ox, oy, shadow }, same contract as sprites.js MAKERS
//   drawLegendShadow(ctx, x, y, t, near): the big shape under the bobber (FishingScene)
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** A side-on fish facing left in a w x h box at (x0, y0). s: colours + shape; s.mark(u, v) may recolour a pixel. */
function drawFish(ctx, s, x0, y0, w, h) {
  const tail = Math.max(3, Math.round(w * 0.2));
  const body = w - tail;
  const cy = y0 + Math.round(h * 0.56);
  const half = h * (s.deep ?? 0.34);
  const small = w < 20;
  for (let i = 0; i <= body; i++) {
    const u = i / body;
    const prof = u < 0.32 ? 0.3 + 0.7 * Math.sqrt(u / 0.32) : 1 - ((u - 0.32) / 0.68) * 0.7;
    const hh = Math.max(1, half * prof);
    const top = Math.round(cy - hh);
    const bot = Math.round(cy + hh);
    if (u > 0.26 && u < 0.8) { // back fin
      const fh = Math.max(1, Math.round(h * (s.fin ?? 0.16) * (1 - Math.abs(u - 0.45) * 1.4)));
      px(ctx, x0 + i, top - fh, i % 2 ? s.finC : shade(s.finC, -0.2), 1, fh);
    }
    if (u > 0.5 && u < 0.66) px(ctx, x0 + i, bot + 1, s.finC, 1, small ? 1 : 2);
    for (let y = top; y <= bot; y++) {
      const v = (y - top) / Math.max(1, bot - top);
      const c = s.mark?.(u, v, i, y - y0) || (v < 0.36 ? s.back : v > 0.72 ? s.belly : s.side);
      px(ctx, x0 + i, y, y === top ? shade(c, 0.22) : c);
    }
  }
  for (let i = 1; i <= tail; i++) { // forked tail
    const sp = Math.round(1 + (i / tail) * h * 0.3);
    for (let y = -sp; y <= sp; y++) if (i < tail * 0.55 || Math.abs(y) > (i / tail) * h * 0.12) px(ctx, x0 + body + i - 1, cy + y, Math.abs(y) === sp ? shade(s.finC, -0.25) : s.finC);
  }
  const ex = x0 + Math.max(2, Math.round(body * 0.15));
  px(ctx, ex, cy - (small ? 1 : 2), s.eye || '#1a1418', small ? 1 : 2, small ? 1 : 2);
  px(ctx, ex, cy - (small ? 1 : 2), small ? s.eye || '#1a1418' : '#fff8e0');
  px(ctx, x0, cy + 1, shade(s.side, -0.45), small ? 1 : 2, 1);
  s.extra?.(ctx, x0, y0, w, h, cy);
}

const speck = (i, y, n) => ((i * 7 + y * 13) % n) === 0;
const FISH_ART = {
  grandmother_moss: { back: '#4a5a34', side: '#7a7a48', belly: '#c8bc88', finC: '#5a6a3c', deep: 0.38, fin: 0.12,
    mark: (u, v, i, y) => (v < 0.3 ? (speck(i, y, 3) ? '#8fc060' : '#5f9444') : speck(i, y, 9) ? '#5a5a34' : null),
    extra: (ctx, x0, y0, w, h, cy) => { // moss trailing off her back, two whiskers
      const n = w < 20 ? 2 : 4;
      for (let k = 0; k < n; k++) px(ctx, x0 + Math.round(w * (0.3 + k * (0.36 / n))), cy - Math.round(h * 0.2), '#78b050', 1, w < 20 ? 2 : 4);
      px(ctx, x0 + 1, cy + 2, '#e0d4a0', 1, w < 20 ? 2 : 3);
    } },
  the_ferryman: { back: '#6a4420', side: '#b8803a', belly: '#ecd098', finC: '#8a5a2a', deep: 0.25, fin: 0.14,
    mark: (u, v) => (u > 0.24 && Math.floor(u * 9) % 2 === 0 && v < 0.62 ? '#4e3018' : null) }, // plank stripes, like a boat
  tarn_mirror: { back: '#6f8ea8', side: '#cfe0ec', belly: '#ffffff', finC: '#8fb0c8', deep: 0.4, fin: 0.2,
    mark: (u, v, i, y) => ((i + y) % 5 === 0 ? '#ffffff' : (i + y) % 5 === 1 && v < 0.7 ? '#a8c4d8' : null),
    extra: (ctx, x0, y0, w, h, cy) => { // a small bolt of light on the flank
      const x = x0 + Math.round(w * 0.44);
      px(ctx, x, cy - 2, '#fff2a0', 1, 2), px(ctx, x - 1, cy, '#fff2a0', 2, 1), px(ctx, x - 1, cy + 1, '#fff2a0', 1, 1);
    } },
  old_cinderback: { back: '#3a2424', side: '#6a3a30', belly: '#a86a4a', finC: '#d8602a', deep: 0.33, fin: 0.22, eye: '#ffd060',
    mark: (u, v, i, y) => (v < 0.4 && speck(i, y, 4) ? '#ffb040' : v < 0.4 && speck(i, y, 3) ? '#e8602a' : null) },
  pale_admiral: { back: '#d8dce6', side: '#f2f4f8', belly: '#ffffff', finC: '#6a86b8', deep: 0.31, fin: 0.1,
    mark: (u, v, i) => (v > 0.42 && v < 0.56 && u > 0.22 ? (i % 3 ? '#c8a040' : '#f0d070') : null), // braid
    extra: (ctx, x0, y0, w, h, cy) => { // the crest, worn like a hat
      const s = w < 20 ? 1 : 2;
      px(ctx, x0 + 2 * s, cy - Math.round(h * 0.42), '#3a5088', 4 * s, s), px(ctx, x0 + 3 * s, cy - Math.round(h * 0.42) - s, '#3a5088', 2 * s, s), px(ctx, x0 + 3 * s, cy - Math.round(h * 0.42), '#f0d070', s, s);
    } },
};

const WOOD = ['#4a2e1c', '#6e4628', '#946238', '#bc8850'];
const BRASS = ['#7a5a1c', '#b08a30', '#e0b850', '#fbe69a'];

/** Small things, drawn once at sprite size (w x h) and squeezed only by the icon's own 16x16 version below. */
const FIND_ART = {
  glass_float(ctx, k) { // k: 0 icon, 1 sprite
    const cx = 7.5;
    const cy = 8 + k * 2;
    for (let y = 0; y < 16; y++) {
      for (let x = 1; x < 15; x++) {
        const d = Math.hypot(x + 0.5 - cx - 0.5, y + 0.5 - 8) / 6;
        if (d > 1) continue;
        const lit = (x - 5) ** 2 + (y - 5) ** 2 < 4;
        px(ctx, x, y + cy - 8, lit ? '#d8fff0' : (x + y) % 5 === 0 || (x - y + 20) % 5 === 0 ? '#c8a870' : d > 0.8 ? '#1f6a58' : x + y < 14 ? '#58c0a0' : '#349078');
      }
    }
    px(ctx, 7, cy - 8, '#a88850', 2, 3);
    if (k) px(ctx, 3, 16, WOOD[1], 10, 2), px(ctx, 3, 16, WOOD[3], 10, 1);
  },
  barge_bottle(ctx, k) {
    const o = k * 2;
    px(ctx, 1, 5 + o, '#8fc0c8', 11, 8), px(ctx, 2, 6 + o, '#d0ecf0', 9, 6), px(ctx, 12, 7 + o, '#8fc0c8', 2, 4), px(ctx, 14, 7 + o, '#b88850', 2, 4);
    px(ctx, 2, 10 + o, '#3f86b0', 9, 2);
    px(ctx, 3, 9 + o, '#a83c30', 7, 1), px(ctx, 4, 8 + o, '#3f7a4a', 4, 1), px(ctx, 6, 6 + o, WOOD[0], 1, 2), px(ctx, 7, 6 + o, '#f0c850', 2, 1);
    px(ctx, 2, 5 + o, '#ffffff', 6, 1);
    px(ctx, 3, 13 + o, WOOD[1], 2, 2), px(ctx, 9, 13 + o, WOOD[1], 2, 2);
    if (k) px(ctx, 1, 17, WOOD[2], 13, 1);
  },
  brass_spyglass(ctx, k) {
    const o = k * 3;
    for (let i = 0; i < 13; i++) {
      const y = 8 - Math.round(i * 0.45) + o;
      const t = i < 4 ? 2 : i < 9 ? 3 : 4;
      px(ctx, 1 + i, y, BRASS[3]), px(ctx, 1 + i, y + 1, i === 4 || i === 9 ? BRASS[0] : BRASS[2], 1, t - 1), px(ctx, 1 + i, y + t - 1, BRASS[1]);
    }
    px(ctx, 14, 3 + o, '#9ad8e8', 1, 4);
    px(ctx, 7, 9 + o, WOOD[1], 2, 5);
    px(ctx, 4, 14 + o, WOOD[2], 8, 1), px(ctx, 3, 15 + o, WOOD[1], 10, 1);
  },
  painted_oar(ctx, k) {
    const top = k ? 0 : 1;
    const len = k ? 24 : 14;
    const bl = k ? 10 : 6;
    px(ctx, 7, top, WOOD[3], 1, len), px(ctx, 8, top, WOOD[1], 1, len);
    px(ctx, 5, top, '#2f7a5a', 6, bl), px(ctx, 5, top, '#4aa07a', 1, bl), px(ctx, 6, top + bl, '#2f7a5a', 4, 1);
    for (const [x, y] of k ? [[6, 2], [8, 5], [6, 8]] : [[6, 1], [8, 4]]) px(ctx, x, top + y, '#e8607a', 2, 2), px(ctx, x, top + y, '#ffc0c8');
    px(ctx, 6, top + bl + 1, '#f0d060', 4, 1);
    px(ctx, 4, top + len - 1, '#8a8680', 8, 2), px(ctx, 5, top + len - 2, '#b4b0a8', 6, 1);
  },
  otter_carving(ctx, k) {
    const o = k * 3;
    px(ctx, 5, 1 + o, WOOD[2], 6, 5), px(ctx, 5, 1 + o, WOOD[3], 5, 1), px(ctx, 4, 1 + o, WOOD[1], 1, 2), px(ctx, 11, 1 + o, WOOD[1], 1, 2); // head, ears
    px(ctx, 6, 3 + o, '#1a1418'), px(ctx, 9, 3 + o, '#1a1418'), px(ctx, 6, 4 + o, '#e0c090', 4, 2), px(ctx, 7, 4 + o, '#3a2418', 2, 1);
    px(ctx, 5, 6 + o, WOOD[2], 6, 8), px(ctx, 4, 8 + o, WOOD[2], 8, 6), px(ctx, 6, 7 + o, '#d0a870', 4, 6), px(ctx, 11, 8 + o, WOOD[1], 1, 6);
    px(ctx, 4, 9 + o, '#7ab0c8', 7, 2), px(ctx, 3, 8 + o, '#7ab0c8', 1, 4), px(ctx, 10, 9 + o, '#1a1418'); // the wooden fish
    px(ctx, 12, 12 + o, WOOD[1], 2, 2);
    px(ctx, 3, 14 + o, WOOD[0], 11, 2), px(ctx, 3, 14 + o, WOOD[1], 11, 1);
  },
  fog_bell(ctx, k) {
    const o = k * 4;
    if (k) px(ctx, 1, 0, WOOD[1], 2, 21), px(ctx, 13, 0, WOOD[1], 2, 21), px(ctx, 1, 0, WOOD[2], 14, 2), px(ctx, 0, 20, WOOD[0], 4, 2), px(ctx, 12, 20, WOOD[0], 4, 2);
    px(ctx, 7, 0 + (k ? 2 : 0), '#8a7a60', 2, 3);
    const rows = [4, 6, 6, 8, 8, 8, 8, 10, 12];
    rows.forEach((w, i) => {
      if (k && w > 10) w = 10;
      const x = 8 - w / 2;
      px(ctx, x, 3 + i + o - k * 1, BRASS[1], w, 1), px(ctx, x + 1, 3 + i + o - k * 1, BRASS[2], Math.floor(w / 2), 1), px(ctx, x + 1, 3 + i + o - k * 1, BRASS[3]), px(ctx, x + w - 1, 3 + i + o - k * 1, BRASS[0]);
    });
    px(ctx, 7, 12 + o - k, BRASS[0], 2, 2);
  },
};

function brew(ctx) { // a tin mug of black tea, steaming
  px(ctx, 3, 6, '#5a7a94', 8, 9), px(ctx, 3, 6, '#9ab8cc', 1, 9), px(ctx, 10, 6, '#3e5a70', 1, 9), px(ctx, 3, 6, '#d0e0ea', 8, 1);
  px(ctx, 4, 7, '#3a1e10', 6, 1), px(ctx, 5, 7, '#7a4420', 2, 1);
  px(ctx, 11, 8, '#5a7a94', 2, 1), px(ctx, 13, 8, '#5a7a94', 1, 4), px(ctx, 11, 12, '#5a7a94', 3, 1);
  px(ctx, 5, 10, '#f0f0e8', 4, 2);
  for (const [x, y] of [[5, 4], [6, 3], [5, 2], [8, 4], [9, 3], [8, 1]]) px(ctx, x, y, '#e8f0f4');
}

export const LEGEND_ICONS = { bargemans_brew: brew };
for (const [id, s] of Object.entries(FISH_ART)) {
  LEGEND_ICONS[id] = (ctx) => drawFish(ctx, s, 0, 1, 16, 13);
  LEGEND_ICONS[`mount_${id}`] = (ctx) => {
    px(ctx, 0, 2, WOOD[1], 16, 12), px(ctx, 1, 3, WOOD[2], 14, 10), px(ctx, 1, 3, WOOD[3], 14, 1);
    drawFish(ctx, s, 2, 4, 12, 8);
  };
}
for (const [id, fn] of Object.entries(FIND_ART)) LEGEND_ICONS[id] = (ctx) => fn(ctx, 0);

function make(w, h, ox, oy, shadow, fn) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  selOutline(c);
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}

export const LEGEND_MAKERS = {};
for (const [id, s] of Object.entries(FISH_ART)) {
  // a plaque on a low stand, two tiles wide, so the fish can be bigger than life
  LEGEND_MAKERS[`mount_${id}`] = () => make(32, 29, 0, -14, { x: 16, y: 14, rx: 14, ry: 2 }, (ctx) => {
    px(ctx, 6, 20, WOOD[1], 3, 7), px(ctx, 23, 20, WOOD[1], 3, 7), px(ctx, 6, 20, WOOD[2], 1, 7), px(ctx, 23, 20, WOOD[2], 1, 7);
    px(ctx, 3, 26, WOOD[0], 9, 2), px(ctx, 20, 26, WOOD[0], 9, 2), px(ctx, 3, 26, WOOD[2], 9, 1), px(ctx, 20, 26, WOOD[2], 9, 1);
    px(ctx, 0, 1, WOOD[1], 32, 20), px(ctx, 1, 2, WOOD[2], 30, 18), px(ctx, 1, 2, WOOD[3], 30, 1), px(ctx, 1, 19, WOOD[0], 30, 1);
    px(ctx, 3, 4, '#e8dcc0', 26, 13), px(ctx, 3, 4, '#cdbf9c', 26, 1);
    drawFish(ctx, s, 4, 4, 24, 12);
    px(ctx, 12, 18, BRASS[2], 8, 2), px(ctx, 12, 18, BRASS[3], 8, 1);
  });
}
const TALL = { painted_oar: 25, fog_bell: 22, brass_spyglass: 19, otter_carving: 19 };
for (const [id, fn] of Object.entries(FIND_ART)) {
  const h = TALL[id] || 18;
  LEGEND_MAKERS[id] = () => make(16, h, 0, 15 - h, { x: 8, y: 14, rx: 6, ry: 2 }, (ctx) => fn(ctx, 1));
}

/** The big shape under the line. It circles; `close` (a bite from the Old One itself) brings it right under the bobber. */
export function drawLegendShadow(ctx, x, y, t, close = false) {
  const a = t * 0.7;
  const cx = x + Math.cos(a) * (close ? 5 : 20);
  const cy = y + 3 + Math.sin(a) * (close ? 2 : 7);
  const dir = Math.sin(a) > 0 ? 1 : -1; // nose first around the circle
  const fade = Math.min(1, t / 1.5);
  ctx.fillStyle = `rgba(10,24,44,${(0.38 * fade).toFixed(3)})`;
  for (let i = -19; i <= 19; i++) {
    const u = (i * dir + 19) / 38; // 0 tail .. 1 nose
    const wave = Math.sin(t * 3 + u * 5) * (1 - u) * 2;
    const hh = u < 0.18 ? 1 + (0.18 - u) * 26 : 9 * Math.sin(Math.min(1, (u - 0.1) * 1.05) * Math.PI) ** 0.6;
    if (!(hh > 0)) continue;
    ctx.fillRect(Math.round(cx + i), Math.round(cy + wave - hh / 2), 1, Math.max(1, Math.round(hh)));
  }
}
