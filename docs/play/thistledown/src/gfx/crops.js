// Farm art: tilled soil tiles, crop growth stages and giant crops. Procedural and cached.
// soilSprite({ watered, fert, season }) → 16x16 canvas
// cropSprite(cropId, stage, { ready, dead, season }) → { canvas, ox, oy }  (16x32, oy = -16: draw at tile top-left + o)
// giantCropSprite(cropId) → { canvas, ox, oy, shadow }  (over a 3x3 footprint)
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';
import { valueNoise, hash2 } from './noise.js';
import { CROPS } from '../data/crops.js';
import { CROSSES } from '../data/orchard.js'; // Phase 3: crop crosses

const cache = new Map();

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const ramp5 = (c) => [shade(c, -0.5), shade(c, -0.28), c, shade(c, 0.22), shade(c, 0.42)];
const DEAD = ['#3e3020', '#5a4630', '#7a6244', '#9a8260', '#b8a07a'];
const STAKE = ['#553420', '#8a5a34', '#b07a4c'];
const FROST = '#e6eef4';

/** Shaded ellipse, lit top-left, with leafy noise clusters. r: 5-tone ramp. */
function leafBlob(ctx, cx, cy, rx, ry, r, seed, flat = false) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      const rim = 1 - (valueNoise(x, y, 1.6, seed) - 0.5) * 0.45;
      if (d > rim) continue;
      let v = Math.sqrt(Math.max(0, 1 - d)) * 0.45 - dx * 0.3 - dy * 0.45 + 0.2;
      if (!flat) v += (valueNoise(x, y, 2, seed + 7) - 0.5) * 0.45;
      px(ctx, x, y, r[v < 0 ? 0 : v < 0.22 ? 1 : v < 0.46 ? 2 : v < 0.7 ? 3 : 4]);
    }
  }
}

/** Smooth shaded ellipse (fruit). r: 5-tone ramp. */
function ball(ctx, cx, cy, rx, ry, r) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const v = Math.sqrt(1 - d) * 0.55 - dx * 0.35 - dy * 0.45;
      px(ctx, x, y, r[v < -0.2 ? 0 : v < 0.1 ? 1 : v < 0.4 ? 2 : v < 0.65 ? 3 : 4]);
    }
  }
}

/** Thin line from (x0,y0) to (x1,y1). */
function stroke(ctx, x0, y0, x1, y1, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) px(ctx, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
}

// ------------------------------------------------------------------ soil
/** Tilled soil tile. watered → darker, wetter; fert 1/2 → visible granules; winter → frosted when dry. */
export function soilSprite({ watered = false, fert = 0, season = 'spring' } = {}) {
  const key = `soil:${watered ? 1 : 0}:${fert | 0}:${season}`;
  let c = cache.get(key);
  if (c) return c;
  const R = watered ? ['#3a2516', '#4a301c', '#5c3d24', '#6e4a2c'] : ['#6a4628', '#82573a', '#9a6a44', '#b4824f'];
  c = paint(16, 16, (ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        // rounded corners let the ground show through between tiles
        if ((x === 0 || x === 15) && (y === 0 || y === 15)) continue;
        const row = y % 4; // furrows: ridge, lit top, body, shadowed trough
        let i = row === 0 ? 3 : row === 1 ? 2 : row === 2 ? 1 : 0;
        const n = valueNoise(x, y, 3, 41);
        if (n > 0.72 && i < 3) i++;
        else if (n < 0.25 && i > 0) i--;
        if (y === 15 || x === 15) i = Math.max(0, i - 1);
        px(ctx, x, y, R[i]);
        if (hash2(x, y, 7) < 0.05) px(ctx, x, y, watered ? '#2a1a10' : '#c49a68'); // clods
      }
    }
    if (watered) {
      for (let y = 1; y < 16; y += 4) for (let x = 1; x < 15; x++) if (hash2(x, y, 3) < 0.25) px(ctx, x, y, '#7a5a44');
    }
    if (fert > 0) {
      const g = fert >= 2 ? ['#9ad0e8', '#e8f4ff'] : ['#e8d8a0', '#fff4c8'];
      for (let k = 0; k < 14; k++) {
        const x = 1 + Math.floor(hash2(k, fert, 11) * 14);
        const y = 1 + Math.floor(hash2(k, fert, 12) * 14);
        px(ctx, x, y, g[k % 2]);
      }
    }
    if (season === 'winter' && !watered) {
      for (let y = 0; y < 16; y += 4) for (let x = 1; x < 15; x++) if (hash2(x, y, 19) < 0.4) px(ctx, x, y, FROST);
    }
  });
  cache.set(key, c);
  return c;
}

// ------------------------------------------------------------------ crop stages
// Canvas 16x32; the plant's foot sits at (8, BASE) = tile y 12.
const BASE = 28;

function seedMound(ctx) {
  px(ctx, 5, BASE - 1, '#5c3d24', 6, 2);
  px(ctx, 6, BASE - 2, '#6e4a2c', 4, 1);
  px(ctx, 6, BASE - 2, '#e8d8a8');
  px(ctx, 9, BASE - 1, '#d8c890');
}

function sprout(ctx, r) {
  px(ctx, 8, BASE - 4, r[1], 1, 4);
  px(ctx, 6, BASE - 5, r[3], 2, 2);
  px(ctx, 9, BASE - 6, r[2], 2, 2);
  px(ctx, 6, BASE - 5, r[4]);
}

/** Fan of leaf blades from the foot. */
function fronds(ctx, r, n, h, spread, seed) {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5;
    const tx = 8 + t * spread * 2;
    const ty = BASE - h * (1 - Math.abs(t) * 0.5);
    stroke(ctx, 8, BASE - 1, tx, ty, r[1]);
    leafBlob(ctx, tx, ty, 1.6 + h * 0.08, 1.4 + h * 0.06, r, seed + i, true);
  }
}

const SHAPES = {
  root(ctx, crop, g, ready, r, prod, seed) {
    const h = 4 + g * 7;
    fronds(ctx, r, crop.produce === 'carrot' ? 5 : 4, h, 2 + g * 3, seed);
    if (ready) {
      ball(ctx, 8, BASE - 0.5, 3.5, 2.5, prod);
      px(ctx, 6, BASE - 2, prod[4]);
      fronds(ctx, r, 3, h + 2, 3, seed + 9);
    }
  },
  leafy(ctx, crop, g, ready, r, prod, seed) {
    const kale = crop.produce === 'winter_kale';
    const rx = 2.5 + g * 4.5;
    const ry = 2 + g * (kale ? 5 : 3.5);
    leafBlob(ctx, 8, BASE - ry + 1, rx, ry, r, seed);
    if (ready) {
      if (kale) {
        leafBlob(ctx, 8, BASE - 7, 4, 6, prod, seed + 3);
        for (let y = BASE - 12; y < BASE; y += 2) px(ctx, 8 + ((y >> 1) % 2 ? 3 : -4), y, prod[4]);
      } else {
        ball(ctx, 8, BASE - 4, 4.5, 4, prod);
        stroke(ctx, 8, BASE - 7, 8, BASE - 1, prod[4]);
        stroke(ctx, 8, BASE - 4, 5, BASE - 6, prod[3]);
      }
    }
  },
  bush(ctx, crop, g, ready, r, prod, seed, stage, n) {
    const tall = crop.produce === 'eggplant' || crop.produce === 'hot_pepper' ? 1.3 : crop.produce === 'strawberry' ? 0.75 : 1;
    const rx = 2 + g * 4.5;
    const ry = (2 + g * 4.5) * tall;
    if (g > 0.5) stroke(ctx, 8, BASE, 8, BASE - ry, r[0]);
    leafBlob(ctx, 8, BASE - ry, rx, ry, r, seed);
    if (!ready && stage === n - 1) {
      for (let k = 0; k < 4; k++) px(ctx, 8 + (hash2(k, 1, seed) - 0.5) * rx * 1.6, BASE - ry + (hash2(k, 2, seed) - 0.5) * ry * 1.4, '#fbf6ea');
    }
    if (ready) {
      const spots = [[-3, -0.6], [2, -0.9], [0, 0.1], [3, 0.3], [-2, 0.5], [1, 1.1]];
      for (const [ox, oy] of spots) {
        const x = Math.round(8 + ox);
        const y = Math.round(BASE - ry + oy * ry * 0.7);
        if (crop.produce === 'eggplant') { px(ctx, x, y, prod[1], 2, 4); px(ctx, x, y, prod[3], 1, 2); px(ctx, x, y - 1, r[1], 2, 1); }
        else if (crop.produce === 'hot_pepper') { px(ctx, x, y, prod[2], 1, 3); px(ctx, x + 1, y, prod[1], 1, 2); px(ctx, x, y - 1, r[1]); }
        else { px(ctx, x, y, prod[2], 2, 2); px(ctx, x, y, prod[4]); if (crop.produce === 'strawberry') px(ctx, x + 1, y + 1, '#f7e08a'); }
      }
    }
  },
  vine(ctx, crop, g, ready, r, prod, seed) {
    const top = BASE - 22;
    px(ctx, 8, top, STAKE[1], 2, BASE - top);
    px(ctx, 8, top, STAKE[2], 1, BASE - top);
    px(ctx, 6, top + 3, STAKE[1], 6, 1); // cross tie
    const h = 3 + g * 20;
    for (let y = 0; y < h; y += 3) {
      const side = (y / 3) % 2 ? 1 : -1;
      const ly = BASE - 1 - y;
      px(ctx, 8 + (side > 0 ? 2 : -1), ly, r[1]);
      leafBlob(ctx, 8 + side * 3, ly - 1, 2.2, 1.7, r, seed + y, true);
    }
    if (ready) {
      const hang = [[4, -16], [12, -12], [5, -8], [11, -19]];
      for (const [x, oy] of hang) {
        const y = BASE + oy;
        if (crop.produce === 'tomato') { ball(ctx, x, y, 1.8, 1.8, prod); px(ctx, x - 1, y - 1, prod[4]); }
        else { px(ctx, x, y, prod[1], 2, 5); px(ctx, x, y, prod[3], 1, 4); if (crop.produce === 'frostpea') px(ctx, x + 1, y + 2, '#f4fdff'); }
      }
    }
  },
  stalk(ctx, crop, g, ready, r, prod, seed) {
    const h = 5 + g * 23;
    const top = BASE - h;
    px(ctx, 7, top, r[1], 2, h);
    px(ctx, 7, top, r[3], 1, h);
    for (let y = BASE - 4; y > top + 2; y -= 4) {
      const side = ((BASE - y) >> 2) % 2 ? 1 : -1;
      const len = 3 + g * 3;
      stroke(ctx, 8, y, 8 + side * len, y - 2, r[2]);
      stroke(ctx, 8 + side * len, y - 2, 8 + side * (len + 2), y, r[1]);
      px(ctx, 8 + side * 2, y - 1, r[3]);
    }
    if (ready) {
      px(ctx, 9, top + 9, r[2], 3, 7); // husk
      px(ctx, 10, top + 8, prod[2], 2, 6); // kernels
      px(ctx, 10, top + 8, prod[4], 1, 5);
      px(ctx, 11, top + 7, '#c89a6a', 1, 2); // silk
      px(ctx, 6, top - 3, '#d8b060', 1, 3); // tassel
      px(ctx, 8, top - 4, '#e8c878', 1, 4);
      px(ctx, 9, top - 2, '#c89a50', 1, 2);
    }
  },
  flower(ctx, crop, g, ready, r, prod, seed, stage, n) {
    const h = 5 + g * 20;
    const top = BASE - h;
    px(ctx, 8, top, r[1], 1, h);
    for (let y = BASE - 5; y > top + 3; y -= 6) {
      leafBlob(ctx, 5, y, 2.6, 1.6, r, seed + y, true);
      leafBlob(ctx, 11, y - 2, 2.6, 1.6, r, seed + y + 1, true);
    }
    if (ready) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        px(ctx, 8 + Math.cos(ang) * 4.5 - 0.5, top + Math.sin(ang) * 4 - 0.5, prod[a % 3 === 0 ? 4 : 2], 2, 2);
      }
      ball(ctx, 8.5, top + 0.5, 2.6, 2.4, ['#2a180c', '#3a2414', '#5a3a1c', '#7a5226', '#9a6a34']);
    } else if (stage === n - 1) {
      ball(ctx, 8.5, top, 2, 2, r);
      px(ctx, 8, top - 2, prod[3], 2, 1);
    }
  },
  fruit(ctx, crop, g, ready, r, prod, seed, stage, n) {
    const rx = 2.5 + g * 5;
    leafBlob(ctx, 8, BASE - 2 - g * 2, rx, 2 + g * 2.5, r, seed);
    for (let k = 0; k < 3; k++) stroke(ctx, 8, BASE - 1, 8 + (k - 1) * rx, BASE - 1 + (k % 2), r[1]); // runners
    if (ready) {
      ball(ctx, 8, BASE - 3, 5, 4, prod);
      for (const sx of [-2.5, 0, 2.5]) {
        for (let y = BASE - 6; y <= BASE; y++) {
          const dy = (y - (BASE - 3)) / 4;
          if (dy * dy > 0.85) continue;
          px(ctx, 8 + sx * Math.sqrt(1 - dy * dy), y, crop.produce === 'melon' ? '#3f7a2e' : prod[0]);
        }
      }
      px(ctx, 5, BASE - 5, prod[4], 2, 1);
      if (crop.produce === 'pumpkin') px(ctx, 8, BASE - 8, '#5a3a1c', 1, 2);
    } else if (stage === n - 1) {
      ball(ctx, 9, BASE - 2, 2, 1.6, ramp5(crop.produce === 'pumpkin' ? '#8aa83a' : '#6aa84a'));
    }
  },
};

/**
 * Crop at a visual stage: 0 = seed mound, 1..n-1 growing, n = ready (n = crop.stages.length).
 * opts.ready forces the ready art; opts.dead draws the withered version (no produce).
 * opts.cross (a CROSSES id) draws the cross the plant turned into.
 */
export function cropSprite(cropId, stageIndex, { ready = false, dead = false, season = 'spring', cross = null } = {}) {
  const look = !dead && CROSSES[cross]?.art;
  const crop = look ? { ...CROPS[cropId], ...look, produce: look.as } : CROPS[cropId];
  const n = crop ? crop.stages.length : 4;
  const stage = ready ? n : Math.max(0, Math.min(n, stageIndex | 0));
  const isReady = !dead && (ready || stage === n);
  const key = `crop:${cropId}:${stage}:${isReady ? 1 : 0}:${dead ? 1 : 0}:${season}${look ? `:${cross}` : ''}`;
  let s = cache.get(key);
  if (s) return s;
  const canvas = paint(16, 32, (ctx) => {
    if (!crop || stage === 0) {
      seedMound(ctx);
      return;
    }
    const r = dead ? DEAD : ramp5(crop.leaf);
    const prod = ramp5(crop.color);
    const seed = 300 + cropId.length * 17 + stage * 5;
    if (stage === 1 && !isReady) {
      sprout(ctx, r);
    } else {
      const g = Math.min(1, stage / n);
      (SHAPES[crop.shape] || SHAPES.bush)(ctx, crop, g, isReady, r, prod, seed, stage, n);
    }
    if (dead) {
      // droop: knock a few pixels out of the top and scatter fallen leaves
      for (let k = 0; k < 3; k++) px(ctx, 4 + k * 4, BASE - 1, DEAD[1 + (k % 2)]);
    }
    if (season === 'winter') {
      // frost on the upper edges of whatever is drawn
      const img = ctx.getImageData(0, 0, 16, 32).data;
      for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 32; y++) {
          if (img[(y * 16 + x) * 4 + 3] > 0) {
            if (hash2(x, y, 5) < (dead ? 0.8 : 0.45)) px(ctx, x, y, FROST);
            break;
          }
        }
      }
    }
  });
  if (look) { // two glints, so a cross stands out in the row
    const g = canvas.getContext('2d');
    for (const [x, y] of [[2, 14], [13, 9]]) px(g, x, y - 1, '#fff6c8', 1, 3), px(g, x - 1, y, '#fff6c8', 3, 1), px(g, x, y, '#ffffff');
  }
  selOutline(canvas);
  s = { canvas, ox: 0, oy: -16 };
  cache.set(key, s);
  return s;
}

// ------------------------------------------------------------------ giant crops
const GIANT = {
  cabbage(ctx) {
    const outer = ramp5('#5f9e40');
    leafBlob(ctx, 24, 40, 22, 12, outer, 71);
    leafBlob(ctx, 10, 34, 9, 9, outer, 72);
    leafBlob(ctx, 38, 34, 9, 9, outer, 73);
    ball(ctx, 24, 31, 15, 14, ramp5('#a8d878'));
    for (let a = -3; a <= 3; a++) stroke(ctx, 24, 40, 24 + a * 4, 20 + Math.abs(a) * 2, '#d8f0b8');
    stroke(ctx, 24, 19, 24, 42, '#e4f6c8');
    px(ctx, 15, 22, '#f0fbe0', 4, 2);
  },
  melon(ctx) {
    const r = ramp5('#8ac85a');
    ball(ctx, 24, 34, 21, 18, r);
    for (const sx of [-15, -8, 0, 8, 15]) {
      for (let y = 17; y <= 51; y++) {
        const dy = (y - 34) / 18;
        if (dy * dy > 0.96) continue;
        const x = Math.round(24 + sx * Math.sqrt(1 - dy * dy));
        px(ctx, x, y, '#3f7a2e', 2, 1);
      }
    }
    px(ctx, 12, 22, '#e0f8c0', 5, 2);
    px(ctx, 11, 24, '#c8e8a0', 2, 3);
    px(ctx, 23, 13, '#6a5a30', 2, 5);
    leafBlob(ctx, 30, 15, 5, 3, ramp5('#4f9a44'), 74, true);
  },
  pumpkin(ctx) {
    const r = ramp5('#e8862a');
    ball(ctx, 24, 36, 22, 16, r);
    for (const sx of [-16, -9, -3, 3, 9, 16]) {
      for (let y = 21; y <= 51; y++) {
        const dy = (y - 36) / 16;
        if (dy * dy > 0.9) continue;
        px(ctx, 24 + sx * Math.sqrt(1 - dy * dy), y, r[1]);
      }
    }
    px(ctx, 11, 26, '#ffd8a8', 5, 2);
    px(ctx, 22, 14, '#4a2e14', 4, 8);
    px(ctx, 22, 14, '#7a5a2c', 1, 8);
    px(ctx, 25, 12, '#4a2e14', 3, 3);
    leafBlob(ctx, 32, 20, 6, 3.5, ramp5('#5a9a44'), 75, true);
  },
};

/** Giant crop over a 3x3 footprint (cabbage, melon, pumpkin; anything else falls back to melon art). */
export function giantCropSprite(cropId) {
  const key = `giant:${cropId}`;
  let s = cache.get(key);
  if (s) return s;
  const canvas = paint(48, 58, (ctx) => {
    ctx.translate(0, 4);
    (GIANT[cropId] || GIANT.melon)(ctx);
  });
  selOutline(canvas);
  s = { canvas, ox: 0, oy: -10, shadow: { x: 24, y: 45, rx: 21, ry: 3 } };
  cache.set(key, s);
  return s;
}

export function clearCropCache() {
  cache.clear();
}
