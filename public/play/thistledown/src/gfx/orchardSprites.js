// Phase 3 crops art: fruit trees (4 sizes, seasonal, up to 3 hanging fruit), crows on the field, a scarecrow's reach.
// Procedural. sprites.js caches the tree sprites and lends its canopy/trunk/branches painters.
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';
import { LEAVES } from './seasons.js';
import { TILE } from '../core/util.js';
import { FRUIT_TREES, CROWS } from '../data/orchard.js';
import { treeSize } from '../systems/Orchard.js';

const BARK = ['#3e2818', '#5e3d26', '#7a5236', '#94694a'];
const SNOW = '#f4f8fa';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const treeOf = (obj) => FRUIT_TREES[obj.data?.kind] || FRUIT_TREES.coppercoat_apple;

export const fruitTreeKey = (obj, season) => `fruit_tree:${obj.data?.kind}:${treeSize(obj.data?.age || 0)}:${obj.data?.fruit | 0}:${season}`;

/** One hanging fruit, 4x4 with a stem and a glint. */
function hang(ctx, x, y, color) {
  px(ctx, x + 1, y - 1, BARK[0]);
  px(ctx, x, y, shade(color, -0.3), 4, 4);
  px(ctx, x, y, color, 3, 3);
  px(ctx, x + 1, y + 1, shade(color, 0.45));
}

const SHAPES = [
  { w: 14, h: 18, trunk: [7, 6, 16, 1], blobs: [{ x: 4.5, y: 8, r: 2.6 }, { x: 9.5, y: 6, r: 2.8 }, { x: 7, y: 3.5, r: 2.4 }] },
  { w: 22, h: 28, trunk: [11, 12, 26, 2], blobs: [{ x: 11, y: 11, r: 7 }, { x: 7, y: 14, r: 4.5 }, { x: 15, y: 14, r: 4.5 }, { x: 11, y: 6.5, r: 4.5 }] },
  { w: 30, h: 38, trunk: [15, 19, 36, 4], blobs: [{ x: 15, y: 16, r: 10 }, { x: 8, y: 19, r: 6.5 }, { x: 22, y: 19, r: 6.5 }, { x: 11, y: 10, r: 6.5 }, { x: 19, y: 9, r: 6.5 }] },
  { w: 40, h: 48, trunk: [20, 26, 45, 6], blobs: [{ x: 20, y: 20, r: 13 }, { x: 10, y: 23, r: 9 }, { x: 30, y: 23, r: 9 }, { x: 13, y: 12, r: 8.5 }, { x: 27, y: 12, r: 8.5 }, { x: 20, y: 27, r: 8.5 }] },
];
const SPOTS = [[9, 22], [27, 20], [18, 29]];
const WINTER_SPOTS = [[9, 21], [27, 20], [17, 24]];

export function fruitTreeSprite(obj, season, { canopy, trunk, branches }) {
  const t = treeOf(obj);
  const size = treeSize(obj.data?.age || 0);
  const s = SHAPES[size];
  const seed = 700 + Object.values(FRUIT_TREES).indexOf(t) * 17 + size * 3;
  const c = paint(s.w, s.h, (ctx) => {
    const [cx, top, bottom, w] = s.trunk;
    trunk(ctx, cx, top, bottom, w, BARK, seed, size > 1 ? 3 : 1);
    if (season === 'winter') {
      const len = [3, 5, 8, 11][size];
      const depth = [0, 1, 2, 3][size];
      const y0 = top + [0, 1, 2, 3][size];
      for (const a of [0, -0.75, 0.75]) branches(ctx, cx, y0, -Math.PI / 2 + a, len * (a ? 0.8 : 1), Math.max(1, w * 0.6), depth, seed + a * 8, BARK);
      if (size < 2) px(ctx, cx - 1, bottom, SNOW, 3, 1);
    } else {
      const ramp = season === 'fall' ? (t.season === 'fall' ? LEAVES.fall.birch : LEAVES.fall.oak) : t.leaf;
      canopy(ctx, s.blobs, ramp, seed, { blossom: season === 'spring' && size >= 2 ? t.blossom : null });
    }
    const n = size === 3 ? Math.min(3, obj.data?.fruit | 0) : 0;
    for (let i = 0; i < n; i++) hang(ctx, ...(season === 'winter' ? WINTER_SPOTS : SPOTS)[i], t.color);
  });
  selOutline(c);
  const r = [3, 5, 7, 9][size];
  return { canvas: c, ox: 8 - s.trunk[0], oy: 15 - s.trunk[2], shadow: { x: 8, y: 14, rx: r, ry: size > 1 ? 3 : 1 } };
}

// ------------------------------------------------------------------ crows
const INK = ['#15131c', '#252330', '#3a3a50', '#5a6080'];
let crowArt = null;

function buildCrows() {
  const body = (ctx, peck) => {
    const hy = peck ? 6 : 1;
    px(ctx, 3, 5, INK[1], 8, 4); // body
    px(ctx, 4, 4, INK[2], 6, 2);
    px(ctx, 5, 4, INK[3], 3, 1); // sheen
    px(ctx, 0, 6, INK[0], 4, 2); // tail
    px(ctx, 4, 7, INK[0], 5, 1); // wing edge
    px(ctx, 9, hy, INK[1], 4, 4); // head
    px(ctx, 9, hy, INK[2], 3, 1);
    px(ctx, 11, hy + 1, '#f4e8b0'); // eye
    px(ctx, 13, hy + 2, '#8a8478', 2, 1); // beak
    px(ctx, 5, 9, '#4a4650', 1, 2), px(ctx, 8, 9, '#4a4650', 1, 2); // legs
  };
  const fly = (ctx, up) => {
    px(ctx, 4, 6, INK[1], 8, 3);
    px(ctx, 1, 7, INK[0], 3, 1);
    px(ctx, 11, 5, INK[1], 3, 3), px(ctx, 14, 6, '#8a8478', 2, 1), px(ctx, 12, 5, '#f4e8b0');
    if (up) px(ctx, 6, 1, INK[2], 3, 5), px(ctx, 5, 0, INK[1], 3, 2);
    else px(ctx, 5, 8, INK[2], 4, 3), px(ctx, 4, 10, INK[1], 3, 2);
  };
  const make = (fn, a) => {
    const r = paint(17, 13, (ctx) => { ctx.translate(1, 1); fn(ctx, a); });
    const l = paint(17, 13, (ctx) => { ctx.translate(17, 0); ctx.scale(-1, 1); ctx.drawImage(r, 0, 0); });
    return { 1: r, [-1]: l };
  };
  return { sit: make(body, false), peck: make(body, true), up: make(fly, true), down: make(fly, false) };
}

/** c from World.crowsOn; (x, y) = its feet on screen. */
export function drawCrow(ctx, c, x, y, time = 0) {
  crowArt ||= buildCrows();
  const dir = c.dir < 0 ? -1 : 1;
  if (c.fly == null) {
    const pecking = (time * 0.7 + (c.x % 7) * 0.31) % 1 < 0.3;
    ctx.fillStyle = 'rgba(20,10,30,0.2)';
    ctx.fillRect(x - 5, y - 1, 10, 2);
    ctx.drawImage((pecking ? crowArt.peck : crowArt.sit)[dir], x - 8, y - 12);
    return;
  }
  const f = c.fly;
  ctx.globalAlpha = f > 0.75 ? Math.max(0, (1 - f) * 4) : 1;
  ctx.drawImage((Math.floor(time * 9) % 2 ? crowArt.up : crowArt.down)[dir], Math.round(x - 8 + dir * f * 130), Math.round(y - 12 - f * 110));
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ a scarecrow's reach
/** While you hold a scarecrow: the square the new one would guard at tile t, and faintly what the others already do. */
export function drawScarecrowReach(ctx, placed, t, cam) {
  const box = (tx, ty, fill, line) => {
    const x = (tx - CROWS.reach) * TILE - Math.round(cam.x);
    const y = (ty - CROWS.reach) * TILE - Math.round(cam.y);
    const s = (CROWS.reach * 2 + 1) * TILE;
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, s, s);
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  };
  for (const p of placed || []) if (p.type === 'scarecrow') box(p.tx, p.ty, 'rgba(255,240,180,0.07)', 'rgba(255,240,180,0.3)');
  box(t.x, t.y, 'rgba(255,226,120,0.13)', 'rgba(255,236,160,0.75)');
}
