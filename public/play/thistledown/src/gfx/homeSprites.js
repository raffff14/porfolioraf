// M7 home sprites: every movable furniture piece (data/furniture.js), the kitchen fridge, the archive's display
// cases and donation desk, dig spots, and the placed Greenhouse and Shed. Same contract as sprites.js makers:
// → { canvas, ox, oy, shadow } relative to the footprint top-left. 3/4 top-down view, light from the top-left.
// Facing: pieces with `rotates` read obj.variant 0..3 = down/left/right/up. Square pieces draw all four; long
// ones (sofa, desk) draw down and up only and keep their footprint.
// Per-frame bits are drawn by drawHomeOverlay: lamp glow (obj.on !== false), fish and bubbles in the tank,
// the clock pendulum, wiggling dig spots, and the item inside a display case (obj.item, read live).
import { paint, selOutline, mirror } from './pixel.js';
import { hash2 } from './noise.js';
import { shade } from './palette.js';
import { FURNITURE } from '../data/furniture.js';
import { buildingSprite, buildingDef, ROOF_EXTRA } from './buildings.js';
import { site } from './farmSprites.js';
import { miniIcon } from './icons.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const WOOD = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
const DARK = ['#2e1c12', '#3e2818', '#553420', '#6e4a2e', '#8a5e3a'];
const PINE = ['#7a5a30', '#9c7640', '#c09656', '#d8b070', '#ecca92'];
const PAINT = ['#3a5a3a', '#4f7a4a', '#669a5a', '#86b86e', '#a8d08a']; // painted green wood (outdoor)
const STONE = ['#5e5854', '#7d7672', '#9c9590', '#bcb5ae', '#d6d0c8'];
const IRON = ['#1e1e26', '#2e2e3a', '#44444f', '#5f5f6c', '#80808e'];
const BRASS = ['#8a6a20', '#b88d2c', '#e8c050', '#f6dc86'];
const CREAM = ['#a89c86', '#c8bca4', '#e4dac4', '#f4ecdc', '#fffaf0'];
const SAGE = ['#3e5a44', '#4e7256', '#62906a', '#7eac84', '#a0c8a4']; // armchair / sofa fabric
const ROSE = ['#7a3a3a', '#9a4a48', '#bc5e5a', '#d67c72', '#eaa092'];
const LEAF = ['#2d703d', '#3f9049', '#62b257', '#8ccb63'];
const SNOW = ['#c9d6e4', '#e6eef4', '#f7fbfd'];
const FLOWERS = { spring: ['#ee8fa8', '#f3d35b', '#fbf6ea', '#b48ae0'], summer: ['#f3d35b', '#f08a3c', '#e05a6a', '#fbf6ea'], fall: ['#e0843a', '#c9533e', '#e8c050', '#a85a8a'] };

/** Canvas with a 1px margin for the outline. w,h = drawing area; ox,oy = its top-left relative to the footprint. */
let outlineOn = true; // off while drawing a piece for its item icon (icons.js outlines icons itself)
function make(w, h, ox, oy, shadow, fn) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  if (outlineOn) selOutline(c);
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}
/** Flat sprite (rugs, dig spots): no outline pass, no shadow, exactly the footprint. */
function flat(w, h, fn) {
  return { canvas: paint(w, h, fn), ox: 0, oy: 0, shadow: null };
}
const flip = (s) => ({ ...s, canvas: mirror(s.canvas) });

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
function books(ctx, x, y, w, h, seed) {
  const cols = ['#c9534f', '#4f74b0', '#4f8c59', '#e8c050', '#9a72c8', '#e4dac4', '#a85a3a'];
  let bx = x;
  let i = 0;
  while (bx < x + w) {
    const bw = 1 + Math.floor(hash2(i, seed, 3) * 2);
    const bh = h - Math.floor(hash2(i, seed, 5) * 2);
    const c = cols[Math.floor(hash2(i, seed, 7) * cols.length)];
    const ww = Math.min(bw, x + w - bx);
    px(ctx, bx, y + h - bh, c, ww, bh);
    px(ctx, bx, y + h - bh, shade(c, 0.25), ww, 1);
    bx += bw;
    i++;
  }
}
function pot(ctx, x, y, w, h, c = '#b85a3a') {
  px(ctx, x + 1, y, c, w - 2, h);
  px(ctx, x, y - 1, shade(c, 0.12), w, 2);
  px(ctx, x + 1, y + 1, shade(c, 0.18), 2, h - 2);
  px(ctx, x + w - 3, y + 1, shade(c, -0.3), 2, h - 1);
  px(ctx, x + 1, y - 1, '#4a3020', w - 2, 1);
}
function flowersOn(ctx, x, y, w, season, seed) {
  if (season === 'winter') {
    px(ctx, x, y, SNOW[2], w, 2);
    px(ctx, x, y + 2, SNOW[0], w, 1);
    return;
  }
  const fl = FLOWERS[season] || FLOWERS.spring;
  for (let i = 0; i < w; i++) {
    px(ctx, x + i, y + 1 + (i % 2), LEAF[1 + (i % 2)], 1, 2);
    if (hash2(i, seed, 11) < 0.55) px(ctx, x + i, y + (i % 3 === 0 ? -1 : 0), fl[Math.floor(hash2(i, seed, 13) * fl.length)]);
  }
}
function snowCap(ctx, x, y, w) {
  px(ctx, x, y - 1, SNOW[2], w, 2);
  px(ctx, x, y + 1, SNOW[0], w, 1);
}

/** Facing for a rotating piece: 0 down, 1 left, 2 right, 3 up; long pieces only face down or up. */
export function facingOf(obj) {
  const f = FURNITURE[obj.type];
  const v = ((obj.variant | 0) % 4 + 4) % 4;
  if (!f?.rotates) return 0;
  if (f.fw !== f.fh) return v === 3 ? 3 : 0;
  return v;
}

// ------------------------------------------------------------------ beds
function bedTop(ctx, x, y, w, q) {
  // headboard
  px(ctx, x, y, WOOD[1], w, 9);
  px(ctx, x + 1, y + 1, WOOD[3], w - 2, 6);
  px(ctx, x + 1, y + 1, WOOD[4], w - 2, 1);
  px(ctx, x, y, WOOD[2], 2, 10);
  px(ctx, x + w - 2, y, WOOD[1], 2, 10);
}
function bedBody(ctx, x, y, w, len, q, pillows) {
  const [qc, ql, qd] = q;
  px(ctx, x, y + 9, WOOD[2], w, len - 9);
  for (const p of pillows) {
    px(ctx, x + p, y + 8, '#f4ecdc', 12, 5);
    px(ctx, x + p, y + 8, '#ffffff', 12, 1);
    px(ctx, x + p, y + 12, '#d8ccb6', 12, 1);
  }
  px(ctx, x + 1, y + 13, qc, w - 2, len - 17);
  px(ctx, x + 1, y + 13, ql, w - 2, 2);
  px(ctx, x + 1, y + 15, '#f4ecdc', w - 2, 1);
  for (let yy = y + 19; yy < y + len - 5; yy += 4) for (let xx = x + 3; xx < x + w - 2; xx += 4) px(ctx, xx, yy, qd, 2, 1);
  px(ctx, x + w - 2, y + 13, qd, 1, len - 17);
  // footboard
  px(ctx, x, y + len - 5, WOOD[2], w, 5);
  px(ctx, x, y + len - 5, WOOD[4], w, 1);
  px(ctx, x, y + len - 1, WOOD[0], w, 1);
  px(ctx, x, y + len - 5, WOOD[3], 2, 5);
}
function bed_single() {
  return make(16, 34, 0, -2, { x: 8, y: 32, rx: 8, ry: 2 }, (ctx) => {
    bedTop(ctx, 0, 0, 16);
    bedBody(ctx, 0, 0, 16, 34, ['#c9534f', '#e07a6a', '#9a3a36'], [2]);
  });
}
function bed_double() {
  return make(32, 34, 0, -2, { x: 16, y: 32, rx: 15, ry: 2 }, (ctx) => {
    bedTop(ctx, 0, 0, 32);
    px(ctx, 13, 2, WOOD[4], 6, 3); // carved crest
    px(ctx, 14, 1, WOOD[4], 4, 1);
    bedBody(ctx, 0, 0, 32, 34, ['#4f74b0', '#7a9ad0', '#3a5688'], [2, 18]);
  });
}
function bed_bunk() {
  const q1 = ['#4f8c59', '#78b07a', '#3a6a44'];
  const q2 = ['#e8c050', '#f6dc86', '#b88d2c'];
  return make(16, 50, 0, -18, { x: 8, y: 32, rx: 8, ry: 2 }, (ctx) => {
    // posts
    px(ctx, 0, 0, WOOD[1], 2, 50);
    px(ctx, 14, 0, WOOD[1], 2, 50);
    px(ctx, 0, 0, WOOD[3], 1, 50);
    // upper bunk
    px(ctx, 2, 2, WOOD[2], 12, 3);
    px(ctx, 2, 5, '#f4ecdc', 12, 3);
    px(ctx, 2, 8, q1[0], 12, 10);
    px(ctx, 2, 8, q1[1], 12, 2);
    for (let x = 4; x < 14; x += 4) px(ctx, x, 12, q1[2], 2, 1);
    px(ctx, 1, 18, WOOD[3], 14, 3);
    px(ctx, 1, 18, WOOD[4], 14, 1);
    px(ctx, 1, 21, WOOD[0], 14, 1);
    // lower bunk
    px(ctx, 2, 22, WOOD[1], 12, 6);
    px(ctx, 2, 26, '#f4ecdc', 12, 4);
    px(ctx, 2, 30, q2[0], 12, 15);
    px(ctx, 2, 30, q2[1], 12, 2);
    for (let y = 35; y < 44; y += 4) px(ctx, 4, y, q2[2], 8, 1);
    px(ctx, 1, 45, WOOD[2], 14, 5);
    px(ctx, 1, 45, WOOD[4], 14, 1);
    px(ctx, 1, 49, WOOD[0], 14, 1);
    // ladder
    px(ctx, 11, 18, WOOD[0], 1, 14);
    px(ctx, 14, 18, WOOD[0], 1, 14);
    for (let y = 20; y < 32; y += 4) px(ctx, 11, y, WOOD[4], 4, 1);
  });
}

// ------------------------------------------------------------------ tables
function legs(ctx, xs, y, h, ramp = WOOD) {
  for (const x of xs) {
    px(ctx, x, y, ramp[1], 2, h);
    px(ctx, x, y, ramp[2], 1, h);
  }
}
function tableTop(ctx, w, ramp = WOOD) {
  px(ctx, 0, 0, ramp[3], w, 11);
  px(ctx, 0, 0, ramp[4], w, 1);
  for (let y = 3; y < 11; y += 3) px(ctx, 1, y, shade(ramp[3], -0.08), w - 2, 1);
  px(ctx, 0, 11, ramp[1], w, 3);
  px(ctx, 0, 11, ramp[2], w, 1);
}
function table_small() {
  return make(32, 22, 0, -6, { x: 16, y: 15, rx: 14, ry: 2 }, (ctx) => {
    legs(ctx, [2, 28], 13, 9);
    tableTop(ctx, 32);
    // a little jug of flowers and a bowl
    px(ctx, 6, 3, '#e8e2d6', 8, 5);
    px(ctx, 7, 4, '#ffffff', 6, 3);
    px(ctx, 9, 5, '#d6533e', 2, 1);
    px(ctx, 21, 2, '#c9b8a0', 4, 6);
    px(ctx, 21, 2, '#e4dac4', 1, 6);
    px(ctx, 22, -2, '#3f8a46', 1, 4);
    px(ctx, 20, -3, '#f3d35b', 2, 2);
    px(ctx, 23, -2, '#ee8fa8', 2, 2);
  });
}
function table_long() {
  return make(48, 22, 0, -6, { x: 24, y: 15, rx: 22, ry: 2 }, (ctx) => {
    legs(ctx, [2, 23, 44], 13, 9);
    tableTop(ctx, 48);
    px(ctx, 4, 4, '#f4ecdc', 40, 4); // runner
    px(ctx, 4, 4, '#ffffff', 40, 1);
    for (let x = 6; x < 44; x += 6) px(ctx, x, 6, '#c9534f', 2, 1);
    for (const x of [14, 33]) {
      px(ctx, x, 3, BRASS[1], 3, 3); // candlesticks
      px(ctx, x + 1, -2, '#f4ecdc', 1, 5);
      px(ctx, x + 1, -3, '#ffc860', 1, 1);
    }
    px(ctx, 22, 2, '#b85a3a', 5, 5); // fruit bowl
    px(ctx, 22, 1, '#e05a4a', 2, 2);
    px(ctx, 24, 1, '#f3d35b', 2, 2);
  });
}
function table_round() {
  return make(32, 30, 0, -2, { x: 16, y: 29, rx: 12, ry: 2 }, (ctx) => {
    // pedestal and feet
    px(ctx, 13, 16, WOOD[1], 6, 11);
    px(ctx, 13, 16, WOOD[2], 2, 11);
    px(ctx, 8, 26, WOOD[1], 16, 3);
    px(ctx, 8, 26, WOOD[3], 16, 1);
    // round top
    for (let y = 0; y < 18; y++) {
      const t = (y - 8.5) / 9;
      const half = Math.round(16 * Math.sqrt(Math.max(0, 1 - t * t)));
      const c = y >= 15 ? WOOD[1] : y === 14 ? WOOD[2] : y < 3 ? WOOD[4] : WOOD[3];
      px(ctx, 16 - half, y, c, half * 2, 1);
    }
    // cloth doily, teapot and cups
    for (let y = 4; y < 12; y++) {
      const t = (y - 7.5) / 4;
      const half = Math.round(9 * Math.sqrt(Math.max(0, 1 - t * t)));
      px(ctx, 16 - half, y, (y + half) % 3 ? '#f4ecdc' : '#ffffff', half * 2, 1);
    }
    px(ctx, 13, 3, '#4f74b0', 6, 5);
    px(ctx, 13, 3, '#7a9ad0', 6, 1);
    px(ctx, 19, 5, '#4f74b0', 2, 1);
    px(ctx, 15, 2, '#3a5688', 2, 1);
    px(ctx, 7, 8, '#ffffff', 3, 2);
    px(ctx, 23, 8, '#ffffff', 3, 2);
  });
}

// ------------------------------------------------------------------ seats (with facings)
function chairDown(ramp, fabric) {
  return make(14, 20, 1, -6, { x: 8, y: 15, rx: 6, ry: 1 }, (ctx) => {
    px(ctx, 1, 0, ramp[1], 2, 14);
    px(ctx, 11, 0, ramp[1], 2, 14);
    px(ctx, 1, 0, ramp[3], 12, 2);
    px(ctx, 1, 0, ramp[4], 12, 1);
    if (fabric) {
      px(ctx, 2, 2, fabric[2], 10, 8);
      px(ctx, 2, 2, fabric[3], 10, 1);
      for (let x = 4; x < 12; x += 3) px(ctx, x, 5, fabric[1], 1, 1);
    } else {
      for (const x of [4, 7, 10]) px(ctx, x, 2, ramp[2], 1, 7);
      px(ctx, 1, 5, ramp[2], 12, 1);
    }
    px(ctx, 0, 10, ramp[3], 14, 3);
    px(ctx, 0, 10, ramp[4], 14, 1);
    px(ctx, 0, 13, ramp[1], 14, 1);
    if (fabric) px(ctx, 1, 10, fabric[3], 12, 2);
    px(ctx, 1, 14, ramp[2], 2, 6);
    px(ctx, 11, 14, ramp[1], 2, 6);
  });
}
function chairUp(ramp, fabric) {
  return make(14, 20, 1, -6, { x: 8, y: 15, rx: 6, ry: 1 }, (ctx) => {
    // seat behind, then the back of the backrest in front
    px(ctx, 0, 4, ramp[3], 14, 3);
    px(ctx, 0, 4, ramp[4], 14, 1);
    if (fabric) px(ctx, 1, 4, fabric[3], 12, 2);
    px(ctx, 1, 2, ramp[1], 2, 18);
    px(ctx, 11, 2, ramp[1], 2, 18);
    px(ctx, 1, 2, ramp[3], 12, 2);
    px(ctx, 1, 2, ramp[4], 12, 1);
    if (fabric) {
      px(ctx, 3, 4, fabric[1], 8, 9);
      px(ctx, 3, 4, fabric[2], 8, 1);
    } else {
      px(ctx, 3, 6, ramp[2], 8, 2);
      px(ctx, 3, 10, ramp[2], 8, 2);
    }
    px(ctx, 1, 13, ramp[2], 12, 1);
  });
}
function chairLeft(ramp, fabric) {
  return make(14, 20, 1, -6, { x: 8, y: 15, rx: 6, ry: 1 }, (ctx) => {
    // backrest on the right (the seat faces left)
    px(ctx, 10, 0, ramp[1], 3, 20);
    px(ctx, 10, 0, ramp[3], 3, 1);
    if (fabric) {
      px(ctx, 9, 1, fabric[2], 2, 9);
      px(ctx, 9, 1, fabric[3], 1, 9);
    } else px(ctx, 11, 2, ramp[3], 1, 8);
    px(ctx, 1, 10, ramp[3], 11, 3);
    px(ctx, 1, 10, ramp[4], 11, 1);
    px(ctx, 1, 13, ramp[1], 11, 1);
    if (fabric) px(ctx, 1, 9, fabric[3], 9, 2);
    px(ctx, 1, 14, ramp[2], 2, 6);
    px(ctx, 4, 14, ramp[1], 1, 5);
  });
}
const SEAT_FACES = (ramp, fabric) => [() => chairDown(ramp, fabric), () => chairLeft(ramp, fabric), () => flip(chairLeft(ramp, fabric)), () => chairUp(ramp, fabric)];
const chairWoodFaces = SEAT_FACES(WOOD, null);
function chair_wood(obj) {
  return chairWoodFaces[facingOf(obj)]();
}
function armchair(face) {
  const F = SAGE;
  const arm = (ctx, x) => {
    px(ctx, x, 6, F[1], 3, 9);
    px(ctx, x, 6, F[3], 3, 1);
    px(ctx, x, 7, F[2], 1, 7);
  };
  if (face === 0) {
    return make(16, 20, 0, -5, { x: 8, y: 16, rx: 7, ry: 1 }, (ctx) => {
      px(ctx, 2, 0, F[1], 12, 9); // back
      px(ctx, 2, 0, F[3], 12, 1);
      px(ctx, 3, 1, F[2], 10, 7);
      for (let x = 4; x < 13; x += 3) px(ctx, x, 4, F[1], 1, 1);
      px(ctx, 2, 9, F[3], 12, 4); // cushion
      px(ctx, 2, 9, F[4], 12, 1);
      px(ctx, 2, 13, F[1], 12, 3);
      arm(ctx, 0);
      arm(ctx, 13);
      px(ctx, 1, 16, WOOD[1], 2, 4);
      px(ctx, 13, 16, WOOD[1], 2, 4);
    });
  }
  if (face === 3) {
    return make(16, 20, 0, -5, { x: 8, y: 16, rx: 7, ry: 1 }, (ctx) => {
      arm(ctx, 0);
      arm(ctx, 13);
      px(ctx, 1, 4, F[1], 14, 13); // the back, seen from behind
      px(ctx, 1, 4, F[3], 14, 1);
      px(ctx, 2, 5, F[2], 12, 2);
      for (let y = 8; y < 16; y += 3) px(ctx, 3, y, F[0], 10, 1);
      px(ctx, 1, 17, WOOD[1], 2, 3);
      px(ctx, 13, 17, WOOD[1], 2, 3);
    });
  }
  const left = make(16, 20, 0, -5, { x: 8, y: 16, rx: 7, ry: 1 }, (ctx) => {
    px(ctx, 11, 0, F[1], 4, 17); // back on the right
    px(ctx, 11, 0, F[3], 4, 1);
    px(ctx, 12, 1, F[2], 2, 14);
    px(ctx, 1, 9, F[3], 11, 4);
    px(ctx, 1, 9, F[4], 11, 1);
    px(ctx, 1, 13, F[1], 11, 3);
    px(ctx, 2, 6, F[2], 9, 3); // near arm
    px(ctx, 2, 6, F[4], 9, 1);
    px(ctx, 1, 16, WOOD[1], 2, 4);
    px(ctx, 12, 16, WOOD[1], 2, 4);
  });
  return face === 2 ? flip(left) : left;
}
function chair_arm(obj) {
  return armchair(facingOf(obj));
}
function sofa(obj) {
  const F = ROSE;
  const up = facingOf(obj) === 3;
  return make(32, 20, 0, -5, { x: 16, y: 16, rx: 15, ry: 1 }, (ctx) => {
    const arms = () => {
      for (const x of [0, 28]) {
        px(ctx, x, 5, F[1], 4, 11);
        px(ctx, x, 5, F[3], 4, 1);
        px(ctx, x + 1, 6, F[2], 2, 9);
      }
    };
    if (!up) {
      px(ctx, 2, 0, F[1], 28, 9);
      px(ctx, 2, 0, F[3], 28, 1);
      for (const x of [3, 16]) {
        px(ctx, x, 1, F[2], 13, 7);
        px(ctx, x, 1, F[3], 13, 1);
        px(ctx, x + 6, 4, F[1], 1, 1);
      }
      for (const x of [3, 16]) {
        px(ctx, x, 9, F[3], 13, 4);
        px(ctx, x, 9, F[4], 13, 1);
        px(ctx, x + 12, 9, F[2], 1, 4);
      }
      px(ctx, 2, 13, F[1], 28, 3);
      arms();
      px(ctx, 4, 7, '#e8c050', 4, 4); // a mustard cushion
      px(ctx, 4, 7, '#f6dc86', 4, 1);
    } else {
      arms();
      px(ctx, 1, 4, F[1], 30, 13);
      px(ctx, 1, 4, F[3], 30, 1);
      px(ctx, 2, 5, F[2], 28, 2);
      for (let y = 9; y < 16; y += 3) px(ctx, 3, y, F[0], 26, 1);
    }
    for (const x of [2, 28]) px(ctx, x, 16, WOOD[1], 2, 4);
  });
}
function stool_tall() {
  return make(12, 22, 2, -6, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    px(ctx, 1, 4, WOOD[1], 2, 18);
    px(ctx, 9, 4, WOOD[1], 2, 18);
    px(ctx, 5, 5, WOOD[2], 2, 15);
    px(ctx, 2, 14, WOOD[2], 8, 1);
    px(ctx, 1, 0, '#c9534f', 10, 4); // padded red seat
    px(ctx, 0, 1, '#c9534f', 12, 2);
    px(ctx, 2, 0, '#e07a6a', 6, 1);
    px(ctx, 0, 3, '#9a3a36', 12, 1);
  });
}

// ------------------------------------------------------------------ storage
function bookcase() {
  return make(16, 32, 0, -16, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    px(ctx, 0, 0, WOOD[1], 16, 32);
    px(ctx, 0, 0, WOOD[3], 16, 2);
    px(ctx, 0, 0, WOOD[4], 16, 1);
    px(ctx, 1, 2, WOOD[0], 14, 28);
    for (let i = 0; i < 4; i++) {
      const y = 3 + i * 7;
      books(ctx, 2, y, 12, 5, 7 + i);
      px(ctx, 1, y + 5, WOOD[3], 14, 2);
      px(ctx, 1, y + 5, WOOD[4], 14, 1);
    }
    px(ctx, 0, 30, WOOD[0], 16, 2);
    px(ctx, 0, 2, WOOD[2], 1, 28);
    px(ctx, 15, 2, WOOD[0], 1, 28);
  });
}
function dresser_low() {
  // the farmhouse Wardrobe: a painted dresser with a standing mirror and a folded shirt
  return make(16, 26, 0, -10, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    woodBox(ctx, 0, 8, 16, 18, 3, PINE);
    for (let i = 0; i < 3; i++) {
      const y = 12 + i * 4;
      px(ctx, 1, y, PINE[1], 14, 1);
      px(ctx, 2, y + 1, PINE[3], 12, 2);
      px(ctx, 5, y + 2, BRASS[2], 1, 1);
      px(ctx, 10, y + 2, BRASS[2], 1, 1);
    }
    // mirror on a stand
    px(ctx, 4, 0, WOOD[1], 8, 9);
    px(ctx, 5, 1, '#9cc4d8', 6, 7);
    px(ctx, 5, 1, '#d8eef6', 2, 3);
    px(ctx, 7, 8, WOOD[1], 2, 2);
    // folded shirt
    px(ctx, 11, 7, '#c9534f', 4, 2);
    px(ctx, 11, 7, '#e07a6a', 4, 1);
  });
}
function wardrobe() {
  return make(16, 36, 0, -20, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    px(ctx, 0, 0, DARK[3], 16, 3); // cornice
    px(ctx, 0, 0, DARK[4], 16, 1);
    woodBox(ctx, 0, 3, 16, 33, 2, DARK);
    px(ctx, 2, 6, DARK[3], 5, 24); // doors
    px(ctx, 9, 6, DARK[3], 5, 24);
    px(ctx, 2, 6, DARK[4], 5, 1);
    px(ctx, 9, 6, DARK[4], 5, 1);
    px(ctx, 3, 8, DARK[2], 3, 9);
    px(ctx, 10, 8, DARK[2], 3, 9);
    px(ctx, 3, 19, DARK[2], 3, 9);
    px(ctx, 10, 19, DARK[2], 3, 9);
    px(ctx, 7, 16, BRASS[2], 1, 3);
    px(ctx, 8, 16, BRASS[2], 1, 3);
    px(ctx, 1, 33, DARK[0], 2, 3);
    px(ctx, 13, 33, DARK[0], 2, 3);
  });
}
function toy_chest() {
  return make(16, 16, 0, 0, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    woodBox(ctx, 0, 2, 16, 14, 4, ['#3a5688', '#4f74b0', '#5a82c0', '#7a9ad0', '#a8c0e8']);
    px(ctx, 0, 1, '#3a5688', 16, 2); // lid edge
    px(ctx, 3, 9, '#f3d35b', 3, 3); // painted star and heart
    px(ctx, 4, 8, '#f3d35b', 1, 5);
    px(ctx, 10, 9, '#e05a6a', 4, 2);
    px(ctx, 11, 11, '#e05a6a', 2, 1);
    px(ctx, 7, 6, BRASS[2], 2, 2);
    px(ctx, 12, -2, '#e8c050', 3, 4); // a teddy's ear poking out
    px(ctx, 12, -2, '#c98b3c', 1, 1);
  });
}
function coat_rack() {
  return make(14, 34, 1, -18, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    px(ctx, 6, 2, WOOD[1], 2, 30);
    px(ctx, 6, 2, WOOD[3], 1, 30);
    px(ctx, 2, 31, WOOD[1], 10, 2);
    px(ctx, 3, 32, WOOD[0], 8, 2);
    px(ctx, 5, 0, WOOD[3], 4, 2);
    for (const [x, y] of [[3, 4], [10, 4], [3, 9], [10, 9]]) px(ctx, x, y, WOOD[2], 2, 1);
    // a coat and a hat
    px(ctx, 1, 6, '#4f8c59', 5, 14);
    px(ctx, 1, 6, '#78b07a', 1, 14);
    px(ctx, 2, 6, '#3a6a44', 1, 2);
    px(ctx, 9, 2, '#c95a4a', 5, 3);
    px(ctx, 8, 5, '#9a3a36', 7, 1);
    px(ctx, 9, 10, '#e8c050', 3, 6); // scarf
  });
}

// ------------------------------------------------------------------ lamps
function floor_lamp() {
  return make(12, 32, 2, -16, { x: 8, y: 15, rx: 4, ry: 1 }, (ctx) => {
    px(ctx, 5, 9, BRASS[1], 2, 21);
    px(ctx, 5, 9, BRASS[3], 1, 21);
    px(ctx, 2, 29, BRASS[1], 8, 3);
    px(ctx, 2, 29, BRASS[3], 8, 1);
    // fabric shade (unlit colours; the overlay glows it when on)
    px(ctx, 3, 0, '#d8c8a4', 6, 1);
    px(ctx, 2, 1, '#d8c8a4', 8, 4);
    px(ctx, 1, 5, '#c8b48c', 10, 4);
    px(ctx, 1, 8, '#a8946c', 10, 1);
    px(ctx, 2, 1, '#e8dcc0', 1, 7);
  });
}
function table_lamp() {
  return make(14, 24, 1, -8, { x: 8, y: 15, rx: 6, ry: 1 }, (ctx) => {
    woodBox(ctx, 0, 11, 14, 13, 3); // little table
    px(ctx, 2, 17, WOOD[1], 10, 1);
    px(ctx, 6, 18, BRASS[2], 2, 1);
    px(ctx, 6, 7, '#4f74b0', 3, 5); // ceramic base
    px(ctx, 6, 7, '#7a9ad0', 1, 5);
    px(ctx, 4, 0, '#d8c8a4', 7, 2);
    px(ctx, 3, 2, '#c8b48c', 9, 5);
    px(ctx, 3, 6, '#a8946c', 9, 1);
    px(ctx, 3, 2, '#e8dcc0', 1, 4);
  });
}

// ------------------------------------------------------------------ plants
function fronds(ctx, list, base, leaf = LEAF) {
  for (const [dx, dy] of list) {
    const steps = 14;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = base[0] + dx * t;
      const y = base[1] + dy * t - Math.sin(t * Math.PI);
      const w = t > 0.2 && t < 0.85 ? 2 : 1;
      px(ctx, x - (w > 1 ? 1 : 0), y, leaf[t < 0.4 ? 1 : t < 0.75 ? 2 : 3], w + 1, 1);
      px(ctx, x, y + 1, leaf[0]);
    }
  }
}
function potted_fern() {
  return make(16, 24, 0, -8, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    pot(ctx, 3, 16, 10, 8);
    fronds(ctx, [[-6, -8], [6, -9], [-2, -13], [3, -12], [-7, -2], [7, -3]], [8, 15]);
  });
}
function potted_palm() {
  return make(20, 34, -2, -18, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    pot(ctx, 5, 26, 10, 8, '#c9b8a0');
    px(ctx, 9, 12, '#8a6a3a', 2, 14); // trunk
    for (let y = 13; y < 26; y += 2) px(ctx, 9, y, '#6e5228', 2, 1);
    fronds(ctx, [[-9, 2], [9, 3], [-6, -6], [6, -7], [-1, -10], [-9, -2], [9, -1]], [10, 13], ['#2e6a3a', '#3f8a46', '#5aa64e', '#86c464']);
  });
}
function potted_cactus() {
  const G = ['#2e5a32', '#3e7a42', '#5a9a52', '#7ab868'];
  return make(14, 24, 1, -8, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    pot(ctx, 2, 17, 10, 7, '#d0704a');
    px(ctx, 5, 3, G[1], 4, 14);
    px(ctx, 5, 3, G[3], 1, 14);
    px(ctx, 8, 3, G[0], 1, 14);
    px(ctx, 6, 2, G[2], 2, 1);
    px(ctx, 1, 8, G[1], 3, 2); // arms
    px(ctx, 1, 5, G[1], 2, 4);
    px(ctx, 1, 5, G[3], 1, 4);
    px(ctx, 9, 10, G[1], 3, 2);
    px(ctx, 10, 6, G[1], 2, 5);
    px(ctx, 10, 6, G[3], 1, 5);
    for (const [x, y] of [[6, 6], [7, 10], [6, 13], [2, 6], [11, 8]]) px(ctx, x, y, '#e8e2c0');
    px(ctx, 6, 1, '#ee8fa8', 2, 1); // a flower on top
  });
}

// ------------------------------------------------------------------ small tables, desk, kitchen
function side_table() {
  return make(14, 20, 1, -4, { x: 8, y: 15, rx: 6, ry: 1 }, (ctx) => {
    legs(ctx, [1, 11], 8, 12);
    px(ctx, 0, 0, WOOD[3], 14, 7);
    px(ctx, 0, 0, WOOD[4], 14, 1);
    px(ctx, 0, 7, WOOD[1], 14, 2);
    px(ctx, 2, 11, WOOD[2], 10, 1); // under-shelf
    px(ctx, 3, 2, '#4f74b0', 6, 3); // a book and a cup
    px(ctx, 3, 2, '#7a9ad0', 6, 1);
    px(ctx, 10, 1, '#f4ecdc', 2, 3);
  });
}
function desk(obj) {
  const up = facingOf(obj) === 3;
  return make(32, 24, 0, -8, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    if (!up) {
      // shelf of pigeonholes along the back
      px(ctx, 0, 0, WOOD[1], 32, 6);
      for (let x = 2; x < 30; x += 5) px(ctx, x, 1, WOOD[0], 4, 4);
      px(ctx, 3, 2, '#f4ecdc', 2, 3);
      px(ctx, 13, 2, '#c9534f', 2, 3);
      px(ctx, 23, 3, '#e8c050', 3, 2);
      px(ctx, 0, 6, WOOD[3], 32, 6);
      px(ctx, 0, 6, WOOD[4], 32, 1);
      px(ctx, 6, 7, '#f4ecdc', 9, 4); // papers, ink and a quill
      px(ctx, 7, 8, '#9a8a70', 6, 1);
      px(ctx, 7, 10, '#9a8a70', 5, 1);
      px(ctx, 20, 8, '#2a2a3a', 3, 3);
      px(ctx, 22, 4, '#f4ecdc', 1, 5);
      woodBox(ctx, 0, 12, 10, 12, 1);
      for (let y = 15; y < 24; y += 4) px(ctx, 4, y, BRASS[2], 2, 1);
      px(ctx, 29, 12, WOOD[1], 3, 12);
      px(ctx, 10, 12, WOOD[1], 19, 2);
    } else {
      // back panel facing the room
      px(ctx, 0, 4, WOOD[3], 32, 3);
      px(ctx, 0, 4, WOOD[4], 32, 1);
      px(ctx, 0, 7, WOOD[2], 32, 17);
      for (let x = 2; x < 30; x += 10) {
        px(ctx, x, 9, WOOD[1], 8, 1);
        px(ctx, x, 9, WOOD[1], 1, 12);
        px(ctx, x + 1, 10, WOOD[3], 7, 11);
      }
      px(ctx, 0, 23, WOOD[0], 32, 1);
      px(ctx, 6, 1, '#2a2a3a', 3, 3); // inkpot top just visible
      px(ctx, 20, 2, '#f4ecdc', 6, 2);
    }
  });
}
function kitchen_counter() {
  return make(16, 24, 0, -8, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    px(ctx, 0, 0, '#d8d0c4', 16, 8); // stone worktop
    px(ctx, 0, 0, '#f0eae0', 16, 1);
    px(ctx, 0, 7, '#a8a096', 16, 1);
    px(ctx, 2, 2, PINE[3], 8, 5); // chopping board with a carrot and a knife
    px(ctx, 2, 2, PINE[4], 8, 1);
    px(ctx, 4, 4, '#f08a3c', 4, 1);
    px(ctx, 8, 3, '#4f8c59', 1, 2);
    px(ctx, 11, 3, '#c4ccd4', 4, 1);
    px(ctx, 11, 3, IRON[1], 1, 1);
    woodBox(ctx, 0, 8, 16, 16, 1, PINE);
    px(ctx, 2, 11, PINE[1], 12, 1);
    px(ctx, 2, 11, PINE[1], 1, 11);
    px(ctx, 13, 11, PINE[1], 1, 11);
    px(ctx, 10, 15, BRASS[2], 2, 2);
  });
}
function piano() {
  return make(32, 30, 0, -14, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    px(ctx, 0, 0, DARK[2], 32, 30);
    px(ctx, 0, 0, DARK[4], 32, 2);
    px(ctx, 1, 2, DARK[3], 30, 9); // upper panel with fretwork
    for (let x = 4; x < 28; x += 4) px(ctx, x, 4, DARK[1], 2, 5);
    px(ctx, 13, 0, '#f4ecdc', 6, 4); // sheet music
    px(ctx, 14, 1, '#9a8a70', 4, 1);
    px(ctx, 14, 3, '#9a8a70', 3, 1);
    for (const x of [3, 27]) {
      px(ctx, x, -3, BRASS[1], 2, 3); // candle holders
      px(ctx, x, -4, '#f4ecdc', 1, 1);
    }
    px(ctx, 0, 11, DARK[4], 32, 2); // key bed
    px(ctx, 1, 13, '#f8f4ea', 30, 4);
    for (let x = 1; x < 31; x += 2) px(ctx, x, 13, '#d8d0c0', 1, 4);
    for (let x = 2; x < 30; x += 4) if (x % 14 !== 0) px(ctx, x, 13, '#1e1e26', 2, 2);
    px(ctx, 0, 17, DARK[1], 32, 2);
    px(ctx, 2, 19, DARK[3], 28, 9);
    px(ctx, 2, 26, DARK[1], 2, 4);
    px(ctx, 28, 26, DARK[1], 2, 4);
    px(ctx, 13, 27, BRASS[2], 2, 1); // pedals
    px(ctx, 17, 27, BRASS[2], 2, 1);
  });
}
function grandfather_clock() {
  return make(14, 40, 1, -24, { x: 8, y: 15, rx: 6, ry: 1 }, (ctx) => {
    px(ctx, 0, 2, DARK[2], 14, 38);
    px(ctx, 1, 0, DARK[3], 12, 3); // bonnet
    px(ctx, 3, -1, DARK[4], 8, 2);
    px(ctx, 0, 2, DARK[4], 14, 1);
    // face
    px(ctx, 2, 4, BRASS[1], 10, 10);
    px(ctx, 3, 5, '#f4ecdc', 8, 8);
    px(ctx, 7, 6, '#2a2a3a', 1, 3);
    px(ctx, 7, 8, '#2a2a3a', 3, 1);
    for (const [x, y] of [[7, 5], [10, 8], [7, 12], [3, 8]]) px(ctx, x, y, '#5a5a66');
    // trunk window (the pendulum is drawn by the overlay)
    px(ctx, 3, 16, DARK[1], 8, 18);
    px(ctx, 4, 17, '#3a2818', 6, 16);
    px(ctx, 4, 17, '#5a4030', 1, 16);
    px(ctx, 0, 36, DARK[0], 14, 4);
    px(ctx, 0, 36, DARK[3], 14, 1);
  });
}
function fish_tank() {
  return make(32, 28, 0, -12, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    // stand
    woodBox(ctx, 0, 16, 32, 12, 1, DARK);
    px(ctx, 3, 19, DARK[1], 26, 1);
    // glass tank (fish and bubbles come from the overlay)
    px(ctx, 1, 0, '#c4dce8', 30, 16);
    px(ctx, 2, 3, '#4a8ab8', 28, 12);
    px(ctx, 2, 3, '#6aa8d2', 28, 2);
    px(ctx, 2, 1, '#e8f4fa', 28, 1);
    px(ctx, 2, 12, '#d8c08a', 28, 3); // sand
    px(ctx, 5, 11, '#a39b92', 4, 2); // stones and weed
    px(ctx, 20, 11, '#968e86', 3, 2);
    for (const [x, h] of [[11, 6], [13, 4], [25, 7], [27, 5]]) {
      for (let y = 0; y < h; y++) px(ctx, x + (y % 2), 12 - y, LEAF[1 + (y % 2)]);
    }
    px(ctx, 2, 3, '#a8d0e8', 1, 9); // glass glint
    px(ctx, 0, 0, IRON[2], 32, 1);
    px(ctx, 0, 15, IRON[2], 32, 1);
    px(ctx, 0, 0, IRON[2], 1, 16);
    px(ctx, 31, 0, IRON[2], 1, 16);
  });
}
function fridge() {
  // a rounded cream kitchen fridge (1×2 footprint)
  return make(16, 42, 0, -10, { x: 8, y: 31, rx: 7, ry: 1 }, (ctx) => {
    px(ctx, 1, 0, CREAM[3], 14, 42);
    px(ctx, 0, 2, CREAM[3], 16, 38);
    px(ctx, 2, 0, CREAM[4], 10, 1);
    px(ctx, 0, 2, CREAM[4], 1, 36);
    px(ctx, 15, 2, CREAM[1], 1, 38);
    px(ctx, 1, 14, CREAM[1], 14, 1); // door split
    px(ctx, 1, 15, CREAM[4], 14, 1);
    px(ctx, 12, 5, '#c4ccd4', 2, 6); // chrome handles
    px(ctx, 12, 5, '#ffffff', 1, 6);
    px(ctx, 12, 18, '#c4ccd4', 2, 10);
    px(ctx, 12, 18, '#ffffff', 1, 10);
    px(ctx, 3, 20, '#e05a6a', 3, 3); // magnets and a drawing
    px(ctx, 7, 22, '#4f74b0', 2, 2);
    px(ctx, 3, 25, '#ffffff', 6, 6);
    px(ctx, 4, 27, '#4f8c59', 3, 1);
    px(ctx, 5, 26, '#f3d35b', 1, 1);
    px(ctx, 1, 40, CREAM[0], 14, 2);
    px(ctx, 2, 41, IRON[1], 3, 1);
    px(ctx, 11, 41, IRON[1], 3, 1);
  });
}

// ------------------------------------------------------------------ wall pieces (hung on the lower wall row)
function frame(ctx, x, y, w, h, ramp = BRASS) {
  px(ctx, x, y, ramp[1], w, h);
  px(ctx, x, y, ramp[3], w, 1);
  px(ctx, x, y, ramp[2], 1, h);
  px(ctx, x + w - 1, y + 1, ramp[0], 1, h - 1);
  px(ctx, x, y + h - 1, ramp[0], w, 1);
}
function painting_meadow() {
  return make(28, 18, 2, -12, null, (ctx) => {
    frame(ctx, 0, 0, 28, 18);
    px(ctx, 2, 2, '#9cd0ec', 24, 7);
    px(ctx, 2, 2, '#c4e4f4', 24, 2);
    px(ctx, 19, 3, '#fbf2b8', 3, 3);
    px(ctx, 2, 9, '#78b45e', 24, 7);
    px(ctx, 2, 9, '#a8d080', 24, 1);
    for (let i = 0; i < 12; i++) px(ctx, 3 + i * 2, 11 + (i % 3), ['#ee8fa8', '#f3d35b', '#fbf6ea'][i % 3]);
    px(ctx, 6, 5, '#3f7a38', 4, 4);
    px(ctx, 7, 9, '#5a3a22', 1, 2);
  });
}
function painting_hills() {
  return make(28, 18, 2, -12, null, (ctx) => {
    frame(ctx, 0, 0, 28, 18, WOOD.slice(1));
    px(ctx, 2, 2, '#f2c890', 24, 14);
    px(ctx, 2, 2, '#e8a070', 24, 3);
    px(ctx, 6, 4, '#fff0c0', 3, 2);
    for (let x = 2; x < 26; x++) {
      const h1 = 9 + Math.round(Math.sin(x / 4) * 2);
      const h2 = 12 + Math.round(Math.sin(x / 3 + 2) * 1.5);
      px(ctx, x, h1, '#8a7aa8', 1, 16 - h1);
      px(ctx, x, h2, '#5a6a8a', 1, 16 - h2);
    }
    px(ctx, 2, 15, '#3e4a6a', 24, 1);
  });
}
function painting_still() {
  return make(14, 16, 1, -10, null, (ctx) => {
    frame(ctx, 0, 0, 14, 16, DARK.slice(1));
    px(ctx, 2, 2, '#3a3040', 10, 12);
    px(ctx, 2, 11, '#6a4a3a', 10, 3);
    px(ctx, 4, 6, '#4f74b0', 3, 5); // vase
    px(ctx, 5, 4, '#f3d35b', 2, 2);
    px(ctx, 8, 8, '#e05a4a', 3, 3); // apple
    px(ctx, 8, 8, '#f08a7a', 1, 1);
  });
}
function wall_clock() {
  return make(12, 12, 2, -9, null, (ctx) => {
    for (let y = 0; y < 12; y++) {
      const t = (y - 5.5) / 6;
      const half = Math.round(6 * Math.sqrt(Math.max(0, 1 - t * t)));
      px(ctx, 6 - half, y, WOOD[2], half * 2, 1);
    }
    for (let y = 1; y < 11; y++) {
      const t = (y - 5.5) / 5;
      const half = Math.round(5 * Math.sqrt(Math.max(0, 1 - t * t)));
      px(ctx, 6 - half, y, '#f4ecdc', half * 2, 1);
    }
    px(ctx, 6, 3, '#2a2a3a', 1, 3);
    px(ctx, 6, 6, '#2a2a3a', 3, 1);
    for (const [x, y] of [[6, 1], [10, 6], [6, 10], [1, 6]]) px(ctx, x, y, '#5a5a66');
  });
}
function wall_shelf() {
  return make(30, 14, 1, -10, null, (ctx) => {
    px(ctx, 0, 9, WOOD[3], 30, 2);
    px(ctx, 0, 9, WOOD[4], 30, 1);
    px(ctx, 0, 11, WOOD[1], 30, 1);
    px(ctx, 3, 12, WOOD[1], 2, 2);
    px(ctx, 25, 12, WOOD[1], 2, 2);
    for (const [x, c] of [[2, '#c9b8a0'], [7, '#b85a3a'], [12, '#4f74b0']]) {
      px(ctx, x, 3, c, 4, 6); // jars
      px(ctx, x, 3, shade(c, 0.3), 1, 6);
      px(ctx, x, 2, '#e8e2d6', 4, 1);
    }
    books(ctx, 18, 2, 9, 7, 31);
  });
}
function mirror_piece() {
  return make(12, 18, 2, -12, null, (ctx) => {
    for (let y = 0; y < 18; y++) {
      const t = (y - 8.5) / 9;
      const half = Math.round(6 * Math.sqrt(Math.max(0, 1 - t * t)));
      px(ctx, 6 - half, y, BRASS[1], half * 2, 1);
      const t2 = (y - 8.5) / 7.5;
      const h2 = Math.round(4.6 * Math.sqrt(Math.max(0, 1 - t2 * t2)));
      if (y > 1 && y < 17) px(ctx, 6 - h2, y, y < 8 ? '#bcdcec' : '#9cc4d8', h2 * 2, 1);
    }
    px(ctx, 3, 4, '#f4fbff', 1, 3);
    px(ctx, 4, 3, '#f4fbff', 1, 1);
  });
}
function window_box() {
  return make(28, 20, 2, -14, null, (ctx) => {
    px(ctx, 2, 0, '#f1e6cc', 24, 15); // painted window frame
    px(ctx, 3, 1, '#8ec8e6', 22, 13);
    px(ctx, 3, 1, '#c4e4f4', 22, 4);
    px(ctx, 6, 3, '#e8f6fc', 2, 2);
    px(ctx, 13, 1, '#f1e6cc', 2, 13);
    px(ctx, 3, 7, '#f1e6cc', 22, 1);
    px(ctx, 0, 14, WOOD[2], 28, 6); // box
    px(ctx, 0, 14, WOOD[4], 28, 1);
    px(ctx, 0, 19, WOOD[0], 28, 1);
    for (let i = 0; i < 13; i++) {
      px(ctx, 1 + i * 2, 12 + (i % 2), LEAF[1 + (i % 2)], 2, 2);
      px(ctx, 1 + i * 2 + (i % 2), 11 + (i % 3 === 0 ? 0 : 1), ['#ee8fa8', '#f3d35b', '#b48ae0', '#fbf6ea'][i % 4]);
    }
  });
}

// ------------------------------------------------------------------ rugs (flat)
function rug_round() {
  return flat(32, 32, (ctx) => {
    const rings = ['#8f4a7a', '#c78ab8', '#e8d0e0', '#a8606e', '#d8a8c0', '#f4e6ee'];
    for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
      const d = Math.hypot((x + 0.5 - 16) / 15, (y + 0.5 - 16) / 13.5);
      if (d > 1) continue;
      const k = Math.min(rings.length - 1, Math.floor((1 - d) * 7));
      px(ctx, x, y, (x + y) % 5 === 0 && k > 0 ? shade(rings[k], -0.08) : rings[k]);
    }
  });
}
function rug_long() {
  return flat(48, 16, (ctx) => {
    px(ctx, 3, 2, '#3a5a8a', 42, 12);
    px(ctx, 5, 4, '#c9534f', 38, 8);
    px(ctx, 7, 6, '#f1e6cc', 34, 4);
    for (let x = 9; x < 41; x += 6) {
      px(ctx, x, 7, '#3a5a8a', 2, 2);
      px(ctx, x + 3, 6, '#e8c050', 1, 4);
    }
    for (let y = 3; y < 13; y += 2) {
      px(ctx, 0, y, '#e4dac4', 3, 1);
      px(ctx, 45, y, '#e4dac4', 3, 1);
    }
  });
}
function rug_woven() {
  return flat(48, 32, (ctx) => {
    const C = ['#c4a868', '#a8804a', '#e0c888', '#7a5a3a', '#4f8c59', '#c9534f'];
    for (let y = 2; y < 30; y++) for (let x = 2; x < 46; x++) {
      const cx = Math.abs(x + 0.5 - 24);
      const cy = Math.abs(y + 0.5 - 16);
      let c = C[(x + y) % 2 ? 0 : 2];
      if (y < 4 || y > 27 || x < 4 || x > 43) c = C[3];
      else if ((cx + cy * 1.5) % 10 < 1.5) c = C[5];
      else if ((cx + cy * 1.5) % 10 > 5 && (cx + cy * 1.5) % 10 < 6.5) c = C[4];
      else if ((x >> 1) % 2 === (y >> 1) % 2) c = C[1];
      px(ctx, x, y, c);
    }
    for (let x = 3; x < 46; x += 2) {
      px(ctx, x, 0, '#e4dac4', 1, 2);
      px(ctx, x, 30, '#e4dac4', 1, 2);
    }
  });
}

// ------------------------------------------------------------------ outdoor pieces (seasonal)
function garden_bench(season) {
  return make(32, 20, 0, -6, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    px(ctx, 0, 0, IRON[2], 2, 20); // iron ends
    px(ctx, 30, 0, IRON[2], 2, 20);
    px(ctx, 0, 0, IRON[3], 1, 20);
    for (let y = 1; y < 9; y += 3) {
      px(ctx, 2, y, PAINT[3], 28, 2);
      px(ctx, 2, y, PAINT[4], 28, 1);
    }
    for (let y = 10; y < 15; y += 2) {
      px(ctx, 1, y, PAINT[2], 30, 2);
      px(ctx, 1, y, PAINT[4], 30, 1);
    }
    px(ctx, 1, 15, PAINT[0], 30, 1);
    px(ctx, 3, 16, IRON[1], 2, 4);
    px(ctx, 27, 16, IRON[1], 2, 4);
    if (season === 'winter') snowCap(ctx, 1, 10, 30);
    else if (season === 'fall') for (const [x, y] of [[6, 11], [19, 12], [24, 10]]) px(ctx, x, y, '#e0843a', 2, 1);
  });
}
function garden_lamp(season) {
  return make(10, 34, 3, -18, { x: 8, y: 15, rx: 4, ry: 1 }, (ctx) => {
    px(ctx, 4, 10, IRON[2], 2, 22);
    px(ctx, 4, 10, IRON[3], 1, 22);
    px(ctx, 2, 30, IRON[1], 6, 4);
    px(ctx, 2, 30, IRON[3], 6, 1);
    px(ctx, 1, 2, IRON[1], 8, 1); // lantern cage
    px(ctx, 2, 0, IRON[2], 6, 2);
    px(ctx, 1, 3, IRON[1], 1, 6);
    px(ctx, 8, 3, IRON[1], 1, 6);
    px(ctx, 2, 3, '#5a6a78', 6, 6); // unlit glass (the overlay lights it)
    px(ctx, 2, 3, '#7a8a98', 1, 6);
    px(ctx, 1, 9, IRON[2], 8, 1);
    if (season === 'winter') px(ctx, 2, -1, SNOW[2], 6, 1);
  });
}
function planter_box(season) {
  return make(32, 22, 0, -8, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    woodBox(ctx, 0, 6, 32, 16, 2);
    for (let x = 0; x < 32; x += 8) px(ctx, x, 9, WOOD[1], 1, 12);
    px(ctx, 1, 6, '#4a3020', 30, 2);
    if (season === 'winter') {
      snowCap(ctx, 1, 6, 30);
      return;
    }
    const fl = FLOWERS[season] || FLOWERS.spring;
    for (let i = 0; i < 10; i++) {
      const x = 2 + i * 3;
      const h = 3 + Math.floor(hash2(i, 5, 41) * 4);
      px(ctx, x + 1, 6 - h, LEAF[1], 1, h);
      px(ctx, x, 5 - h, fl[i % fl.length], 3, 2);
      px(ctx, x + 1, 5 - h, '#fff4c0', 1, 1);
      px(ctx, x + 2, 4, LEAF[2], 2, 2);
    }
  });
}
function bird_bath(season) {
  return make(16, 20, 0, -4, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    px(ctx, 6, 8, STONE[2], 4, 9); // pedestal
    px(ctx, 6, 8, STONE[3], 1, 9);
    px(ctx, 3, 16, STONE[2], 10, 4);
    px(ctx, 3, 16, STONE[3], 10, 1);
    px(ctx, 0, 3, STONE[3], 16, 5); // basin
    px(ctx, 0, 3, STONE[4], 16, 1);
    px(ctx, 1, 7, STONE[1], 14, 2);
    px(ctx, 2, 4, season === 'winter' ? '#dfeef8' : '#6aa8d2', 12, 3);
    px(ctx, 3, 4, season === 'winter' ? '#ffffff' : '#a8d8f0', 4, 1);
    if (season !== 'winter') {
      px(ctx, 11, 0, '#4f74b0', 3, 3); // a little bluebird on the rim
      px(ctx, 13, 1, '#e8c050', 1, 1);
      px(ctx, 10, 2, '#3a5688', 2, 1);
    } else px(ctx, 0, 2, SNOW[2], 16, 1);
  });
}
function garden_arch(season) {
  return make(48, 46, 0, -31, { x: 24, y: 15, rx: 20, ry: 1 }, (ctx) => {
    const col = WOOD;
    for (const x of [2, 42]) {
      px(ctx, x, 10, col[2], 4, 36);
      px(ctx, x, 10, col[4], 1, 36);
      px(ctx, x + 3, 10, col[1], 1, 36);
    }
    for (let x = 2; x < 46; x++) {
      const t = (x - 24) / 22;
      const y = Math.round(10 - Math.sqrt(Math.max(0, 1 - t * t)) * 9);
      px(ctx, x, y, col[3], 1, 4);
      px(ctx, x, y, col[4], 1, 1);
      px(ctx, x, y + 3, col[1], 1, 1);
    }
    // climbing leaves and roses
    if (season === 'winter') {
      for (let x = 4; x < 44; x += 3) {
        const t = (x - 24) / 22;
        px(ctx, x, Math.round(9 - Math.sqrt(Math.max(0, 1 - t * t)) * 9), SNOW[2], 3, 2);
      }
      return;
    }
    const fl = FLOWERS[season] || FLOWERS.spring;
    const leaf = season === 'fall' ? ['#8a5a2a', '#b8742a', '#d89a3a', '#e8c050'] : LEAF;
    let i = 0;
    for (let x = 1; x < 47; x += 2) {
      const t = (x - 24) / 22;
      const y = Math.round(10 - Math.sqrt(Math.max(0, 1 - t * t)) * 9);
      px(ctx, x, y - 1 + (i % 2), leaf[1 + (i % 3)], 2, 2);
      if (hash2(i, 3, 17) < 0.4) px(ctx, x, y - 1, fl[i % fl.length], 2, 2);
      i++;
    }
    for (const x of [1, 41]) for (let y = 12; y < 44; y += 3) {
      px(ctx, x + ((y >> 1) % 3), y, leaf[1 + (y % 3)], 2, 2);
      if (hash2(x, y, 19) < 0.3) px(ctx, x + 2, y, fl[(x + y) % fl.length], 2, 2);
    }
  });
}
function sundial(season) {
  return make(14, 20, 1, -4, { x: 8, y: 15, rx: 5, ry: 1 }, (ctx) => {
    px(ctx, 4, 8, STONE[2], 6, 9);
    px(ctx, 4, 8, STONE[3], 1, 9);
    px(ctx, 2, 16, STONE[2], 10, 4);
    px(ctx, 2, 16, STONE[3], 10, 1);
    px(ctx, 0, 3, BRASS[1], 14, 5); // dial
    px(ctx, 1, 3, BRASS[2], 12, 4);
    px(ctx, 1, 3, BRASS[3], 12, 1);
    for (const [x, y] of [[2, 5], [7, 4], [11, 5], [4, 6], [9, 6]]) px(ctx, x, y, BRASS[0]);
    px(ctx, 7, 0, BRASS[0], 1, 5); // gnomon
    px(ctx, 6, 2, BRASS[0], 1, 3);
    if (season === 'winter') px(ctx, 0, 2, SNOW[2], 14, 1);
  });
}
function picnic_table(season) {
  return make(48, 34, 0, -4, { x: 24, y: 31, rx: 22, ry: 2 }, (ctx) => {
    const bench = (y) => {
      px(ctx, 2, y, WOOD[3], 44, 3);
      px(ctx, 2, y, WOOD[4], 44, 1);
      px(ctx, 2, y + 3, WOOD[1], 44, 1);
      px(ctx, 5, y + 4, WOOD[1], 2, 3);
      px(ctx, 41, y + 4, WOOD[1], 2, 3);
    };
    bench(0);
    // table top
    px(ctx, 0, 8, WOOD[3], 48, 14);
    for (let y = 8; y < 22; y += 4) px(ctx, 0, y, WOOD[4], 48, 1);
    px(ctx, 0, 22, WOOD[1], 48, 2);
    px(ctx, 8, 24, WOOD[1], 3, 3);
    px(ctx, 37, 24, WOOD[1], 3, 3);
    if (season === 'winter') snowCap(ctx, 1, 9, 46);
    else {
      px(ctx, 6, 11, '#c9534f', 14, 8); // a checked cloth and a basket
      for (let y = 11; y < 19; y += 2) for (let x = 6; x < 20; x += 2) px(ctx, x + ((y >> 1) % 2), y, '#f4ecdc');
      px(ctx, 30, 11, '#c49a5a', 8, 6);
      px(ctx, 30, 11, '#dcb67e', 8, 1);
      px(ctx, 31, 8, '#8a6a3a', 6, 1);
      px(ctx, 32, 12, '#e05a4a', 2, 2);
    }
    bench(27);
  });
}
function flag_pole(season) {
  return make(18, 48, 0, -32, { x: 4, y: 15, rx: 4, ry: 1 }, (ctx) => {
    px(ctx, 2, 1, '#c4ccd4', 2, 45);
    px(ctx, 2, 1, '#ffffff', 1, 45);
    px(ctx, 1, 0, BRASS[2], 4, 2);
    px(ctx, 0, 44, STONE[2], 6, 4);
    px(ctx, 0, 44, STONE[3], 6, 1);
    // a green-and-cream farm pennant with a thistle (no lettering)
    for (let x = 0; x < 13; x++) {
      const dy = Math.round(Math.sin(x / 2.5) * 1);
      px(ctx, 4 + x, 3 + dy, x < 6 ? '#4f8c59' : '#3f7a4a', 1, 9);
      px(ctx, 4 + x, 3 + dy, '#f1e6cc', 1, 2);
    }
    px(ctx, 9, 7, '#9a72c8', 3, 2);
    px(ctx, 10, 9, '#3a6a44', 1, 2);
    if (season === 'winter') px(ctx, 1, -1, SNOW[2], 4, 1);
  });
}

// ------------------------------------------------------------------ archive and digging
function display_case() {
  return make(16, 24, 0, -8, { x: 8, y: 15, rx: 7, ry: 1 }, (ctx) => {
    woodBox(ctx, 1, 12, 14, 12, 2, DARK); // plinth
    px(ctx, 4, 17, BRASS[1], 8, 3); // label plate (no text)
    px(ctx, 4, 17, BRASS[3], 8, 1);
    // glass box (the item is drawn inside by the overlay)
    px(ctx, 1, 0, '#b8d8e4', 14, 12);
    px(ctx, 2, 1, '#d8ecf2', 12, 10);
    px(ctx, 2, 9, '#7a4a5a', 12, 2); // velvet base
    px(ctx, 1, 0, '#ffffff', 14, 1);
    px(ctx, 2, 2, '#ffffff', 1, 4);
    px(ctx, 3, 2, '#f4fbff', 1, 2);
  });
}
function donation_desk() {
  return make(32, 26, 0, -10, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    px(ctx, 0, 6, DARK[3], 32, 6); // top
    px(ctx, 0, 6, DARK[4], 32, 1);
    woodBox(ctx, 0, 12, 32, 14, 1, DARK);
    for (const x of [3, 18]) {
      px(ctx, x, 15, DARK[1], 11, 1);
      px(ctx, x, 15, DARK[1], 1, 8);
      px(ctx, x + 1, 16, DARK[3], 10, 7);
    }
    px(ctx, 4, 7, '#f4ecdc', 10, 4); // open ledger
    px(ctx, 8, 7, '#9a8a70', 1, 4);
    px(ctx, 5, 8, '#b0a488', 2, 1);
    px(ctx, 10, 9, '#b0a488', 3, 1);
    px(ctx, 13, 3, '#f4ecdc', 1, 5); // quill
    px(ctx, 19, 2, DARK[2], 8, 6); // donation box with a slot
    px(ctx, 19, 2, DARK[4], 8, 1);
    px(ctx, 21, 3, '#1e1e26', 4, 1);
    px(ctx, 28, 5, BRASS[1], 3, 2); // a little bell
    px(ctx, 29, 4, BRASS[3], 1, 1);
  });
}
function dig_spot() {
  // churned earth with a few worm-cast curls (the wiggle is drawn by the overlay)
  return flat(16, 16, (ctx) => {
    for (const [x, y, w] of [[4, 6, 8], [3, 7, 10], [4, 8, 9], [5, 9, 6]]) px(ctx, x, y, '#7a5232', w, 1);
    for (const [x, y] of [[5, 6], [9, 7], [7, 8], [11, 8], [6, 9]]) px(ctx, x, y, '#a07448');
    for (const [x, y] of [[4, 5], [10, 5], [12, 7], [3, 9], [9, 10]]) px(ctx, x, y, '#5a3a22');
  });
}

// ------------------------------------------------------------------ placed buildings
function placed(type, season, building) {
  const def = buildingDef(type);
  if (!building) return buildingSprite(type, season);
  const W = def.w * 16 + 4;
  const bottom = ROOF_EXTRA + def.h * 16;
  const c = paint(W, bottom + 1, (ctx) => site(ctx, 2, 2 + def.w * 16, ROOF_EXTRA, bottom, type === 'greenhouse' ? 30 : 24, type.length * 13, def.door));
  selOutline(c);
  return { canvas: c, ox: -2, oy: -ROOF_EXTRA, shadow: { x: def.w * 8, y: def.h * 16, rx: def.w * 8 + 3, ry: 3 }, chimney: null };
}

// ------------------------------------------------------------------ registry
const SEASONAL = new Set(['garden_bench', 'garden_lamp', 'planter_box', 'bird_bath', 'garden_arch', 'sundial', 'picnic_table', 'flag_pole', 'greenhouse', 'shed']);
const MAKERS = {
  bed_single, bed_double, bed_bunk, table_small, table_long, table_round, chair_wood, chair_arm, sofa, stool_tall,
  bookcase, dresser_low, wardrobe, floor_lamp, table_lamp, potted_fern, potted_palm, potted_cactus, side_table, desk,
  piano, grandfather_clock, kitchen_counter, fish_tank, toy_chest, coat_rack,
  painting_meadow, painting_hills, painting_still, wall_clock, wall_shelf, mirror: mirror_piece, window_box,
  rug_round, rug_long, rug_woven,
  garden_bench: (o, s) => garden_bench(s), garden_lamp: (o, s) => garden_lamp(s), planter_box: (o, s) => planter_box(s),
  bird_bath: (o, s) => bird_bath(s), garden_arch: (o, s) => garden_arch(s), sundial: (o, s) => sundial(s),
  picnic_table: (o, s) => picnic_table(s), flag_pole: (o, s) => flag_pole(s),
  fridge, display_case, donation_desk, dig_spot,
  greenhouse: (o, s) => placed('greenhouse', s, !!(o.building ?? o.data?.building)),
  shed: (o, s) => placed('shed', s, !!(o.building ?? o.data?.building)),
};
/** Object types drawn here. */
export const HOME_TYPES = new Set(Object.keys(MAKERS));
/** Walk-over home pieces drawn on the ground under actors (rugs and dig spots). */
export const HOME_FLAT = new Set(['rug_round', 'rug_long', 'rug_woven', 'dig_spot']);

export function homeKey(obj, map, season = 'spring') {
  const s = SEASONAL.has(obj.type) ? season : '';
  if (obj.type === 'greenhouse' || obj.type === 'shed') return `${!!(obj.building ?? obj.data?.building)}:${s}`;
  return `${facingOf(obj)}:${s}`;
}

/** A furniture piece facing down, without the outline pass (for its item icon). */
export function homeIconCanvas(type) {
  const f = FURNITURE[type] || { fw: 1, fh: 1 };
  outlineOn = false;
  try {
    return homeSprite({ type, tx: 0, ty: 0, fw: f.fw, fh: f.fh, variant: 0, data: {} }, null, 'spring').canvas;
  } finally {
    outlineOn = true;
  }
}

export function homeSprite(obj, map, season = 'spring') {
  const make = MAKERS[obj.type];
  return make(obj, season);
}

// ------------------------------------------------------------------ per-frame overlays
export const HOME_OVERLAY_TYPES = new Set(['floor_lamp', 'table_lamp', 'garden_lamp', 'fish_tank', 'grandfather_clock', 'dig_spot', 'display_case', 'greenhouse', 'shed']);
/** Light sources (px from the footprint top-left; r = FURNITURE.light). */
export const HOME_LIGHTS = {
  floor_lamp: { x: 8, y: -12, r: FURNITURE.floor_lamp?.light ?? 56 },
  table_lamp: { x: 8, y: -3, r: FURNITURE.table_lamp?.light ?? 40 },
  garden_lamp: { x: 8, y: -12, r: FURNITURE.garden_lamp?.light ?? 64 },
};
export const lampOn = (obj) => (obj?.on ?? obj?.data?.on) !== false;

export function drawHomeOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const t = Number.isFinite(time) ? time : 0;
  switch (obj.type) {
    case 'floor_lamp':
    case 'table_lamp': {
      if (!lampOn(obj)) return;
      // the shade glows warm from inside
      const tl = obj.type === 'table_lamp';
      const sx = x + (tl ? 4 : 3);
      const sy = y + (tl ? -8 : -17);
      const w = tl ? 9 : 10;
      ctx.fillStyle = '#fff2c4';
      ctx.fillRect(sx + 1, sy + 1, w - 2, tl ? 3 : 6);
      ctx.fillStyle = '#ffd884';
      ctx.fillRect(sx, sy + (tl ? 4 : 7), w, 1);
      const a = (0.32 + Math.sin(t * 2.1 + obj.tx) * 0.04).toFixed(3);
      ctx.fillStyle = `rgba(255,220,140,${a})`;
      ctx.fillRect(sx - 1, sy + (tl ? 5 : 8), w + 2, 2);
      return;
    }
    case 'garden_lamp': {
      if (!lampOn(obj)) return;
      ctx.fillStyle = '#ffe08a';
      ctx.fillRect(x + 5, y - 16, 6, 6);
      ctx.fillStyle = '#fff8d8';
      ctx.fillRect(x + 7, y - 14 + (Math.sin(t * 7 + obj.tx) > 0.6 ? 1 : 0), 2, 3);
      return;
    }
    case 'fish_tank': {
      // two fish cruising and a stream of bubbles
      const fish = [['#f08a3c', 0.6, 4], ['#f3d35b', 0.45, 8]];
      fish.forEach(([c, sp, fy], i) => {
        const p = (t * sp + i * 0.37) % 2;
        const dir = p < 1 ? 1 : -1;
        const fx = x + 3 + Math.round((p < 1 ? p : 2 - p) * 22);
        ctx.fillStyle = c;
        ctx.fillRect(fx, y - 12 + fy, 3, 2);
        ctx.fillRect(dir > 0 ? fx - 1 : fx + 3, y - 12 + fy + (Math.sin(t * 9 + i) > 0 ? 0 : 1), 1, 1);
        ctx.fillStyle = '#1e1e26';
        ctx.fillRect(dir > 0 ? fx + 2 : fx, y - 12 + fy, 1, 1);
      });
      for (let k = 0; k < 3; k++) {
        const p = (t * 0.7 + k / 3) % 1;
        ctx.fillStyle = 'rgba(230,246,255,0.85)';
        ctx.fillRect(x + 26 + (k % 2), y - 12 + 11 - Math.round(p * 9), 1, 1);
      }
      return;
    }
    case 'grandfather_clock': {
      const sw = Math.round(Math.sin(t * 3.2) * 2);
      ctx.fillStyle = BRASS[1];
      ctx.fillRect(x + 8, y - 8, 1, 9);
      ctx.fillStyle = BRASS[2];
      ctx.fillRect(x + 7 + sw, y, 3, 3);
      ctx.fillStyle = BRASS[3];
      ctx.fillRect(x + 7 + sw, y, 1, 1);
      return;
    }
    case 'dig_spot': {
      // two-frame wiggle: the curls swap sides
      const f = Math.floor(t * 3 + hash2(obj.tx | 0, obj.ty | 0, 3) * 2) % 2;
      ctx.fillStyle = '#c98b7a';
      for (const [dx, dy] of f ? [[6, 4], [7, 3], [8, 4], [9, 3]] : [[6, 3], [7, 4], [8, 3], [9, 4]]) ctx.fillRect(x + dx, y + dy, 1, 1);
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x + (f ? 11 : 3), y + 7, 1, 1);
      return;
    }
    case 'display_case': {
      const id = obj.item ?? obj.data?.item;
      if (!id) return;
      ctx.drawImage(miniIcon(id, 9), x + 2, y - 8);
      return;
    }
    case 'greenhouse':
    case 'shed': {
      if (!(obj.building ?? obj.data?.building)) return;
      const W = buildingDef(obj.type).w * 16;
      const H = buildingDef(obj.type).h * 16;
      const d = (t * 0.5) % 1;
      ctx.fillStyle = `rgba(236,202,146,${((1 - d) * 0.6).toFixed(3)})`;
      ctx.fillRect(x + Math.round(W * 0.62) + Math.round(d * 6), y + H - 12 - Math.round(d * 8), 2, 1);
      return;
    }
  }
}
