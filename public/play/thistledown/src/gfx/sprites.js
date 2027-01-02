// Outdoor object sprites, drawn procedurally and cached per (type, variant, season, connections).
// getSprite(obj, map, season) → { canvas, ox, oy, shadow } where ox/oy offset the canvas from the
// object's footprint top-left pixel and shadow = { x, y, rx, ry } relative to the same origin.
import { paint, selOutline } from './pixel.js';
import { valueNoise, hash2 } from './noise.js';
import { LEAVES } from './seasons.js';
import { buildingSprite } from './buildings.js';
import { furnitureSprite } from './furniture.js';
import { miniIcon } from './icons.js';
import { drawWearMarks, wearLevel, seedOf } from './robots.js';
import { coop, barn, trough, nest_box, forage, FARM_OVERLAY_TYPES, drawFarmOverlay } from './farmSprites.js';
import { MINE_TYPES, mineKey, mineSprite, MINE_OVERLAY_TYPES, drawMineOverlay } from './mineSprites.js';
import { STORY_TYPES, storyKey, storySprite, STORY_OVERLAY_TYPES, drawStoryOverlay } from './storySprites.js';
import { HOME_TYPES, homeKey, homeSprite, HOME_OVERLAY_TYPES, drawHomeOverlay } from './homeSprites.js';
import { TOWN_MAKERS } from './townSprites.js'; // village redesign props
import { fruitTreeKey, fruitTreeSprite } from './orchardSprites.js'; // Phase 3 fruit trees
import { ARTISAN_MAKERS, ARTISAN_OVERLAY_TYPES, drawArtisanOverlay } from './artisanSprites.js'; // Phase 1 artisan crafts
import { MARKET_OVERLAY_TYPES, drawMarketOverlay } from './marketSprites.js'; // market day: goods and bunting on the stalls
import { SHORE_MAKERS, SHORE_OVERLAY_TYPES, drawShoreOverlay } from './shoreSprites.js'; // Wendmouth Strand + Glimmer Dell
import { MODERN_MAKERS, MODERN_OVERLAY_TYPES, drawModernOverlay } from './modernSprites.js'; // Phase 2 modern furniture + town pieces
import { PASTURE_MAKERS, PASTURE_OVERLAY_TYPES, drawPastureOverlay } from './pastureSprites.js'; // Phase 3: the incubator
import { NIGHT_MAKERS, NIGHT_OVERLAY_TYPES, drawNightOverlay } from './nightSprites.js'; // Phase 4: night events
import { FEST_MAKERS, QUILT_TYPES, quiltKey, quiltSprite, themeKey, withThemeColors } from './festSprites.js'; // Phase 4 festivals
import { LEGEND_MAKERS } from './legendIcons.js'; // Phase 4: mounts of the Old Ones, river finds
import { DEEP_MAKERS } from './deepSprites.js'; // Phase 3 mines: glowcaps, Moth Lamp, Wisp Bowl

const cache = new Map();

const BARK = ['#3e2818', '#5e3d26', '#7a5236', '#94694a'];
const BIRCH_BARK = ['#9a958c', '#c9c4ba', '#e6e1d6', '#f7f3ea'];
const STONE = ['#5e5854', '#7d7672', '#9c9590', '#bcb5ae', '#d6d0c8'];
const WOODR = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
const SNOW = ['#c9d6e4', '#e6eef4', '#ffffff'];

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/**
 * Leafy canopy from overlapping blobs. Lit from top-left, leaf clusters via fine noise.
 * blobs: [{x,y,r}] (later blobs sit in front). ramp: [deep, dark, mid, light, highlight]
 */
function canopy(ctx, blobs, ramp, seed, opts = {}) {
  let minX = 1e9;
  let minY = 1e9;
  let maxX = -1e9;
  let maxY = -1e9;
  for (const b of blobs) {
    minX = Math.min(minX, b.x - b.r);
    minY = Math.min(minY, b.y - b.r);
    maxX = Math.max(maxX, b.x + b.r);
    maxY = Math.max(maxY, b.y + b.r);
  }
  const cyAll = (minY + maxY) / 2;
  for (let y = Math.floor(minY); y <= maxY; y++) {
    for (let x = Math.floor(minX); x <= maxX; x++) {
      let best = null;
      for (let k = 0; k < blobs.length; k++) {
        const b = blobs[k];
        const dx = (x + 0.5 - b.x) / b.r;
        const dy = (y + 0.5 - b.y) / b.r;
        const dd = dx * dx + dy * dy;
        // ragged leafy rim
        const rim = 1 - (valueNoise(x, y, 2, seed + k) - 0.5) * 0.35;
        if (dd > rim) continue;
        const h = Math.sqrt(Math.max(0, 1 - dd));
        const score = h * 0.6 + k * 0.08;
        if (!best || score > best.score) best = { score, dx, dy, h, dd, k };
      }
      if (!best) continue;
      let v = best.h * 0.45 + (-best.dx * 0.3 - best.dy * 0.5) * 0.55 + 0.25;
      v += (valueNoise(x, y, 2.3, seed + 50) - 0.5) * 0.5; // leaf clusters
      v -= Math.max(0, (y - cyAll) / (maxY - minY)) * 0.35; // underside darker
      const idx = v < 0.0 ? 0 : v < 0.24 ? 1 : v < 0.48 ? 2 : v < 0.72 ? 3 : 4;
      px(ctx, x, y, ramp[idx]);
      if (opts.blossom && idx >= 3 && hash2(x, y, seed + 9) < 0.16) px(ctx, x, y, opts.blossom[hash2(x, y, seed) < 0.5 ? 0 : 1]);
      if (opts.fruit && idx >= 2 && hash2(x, y, seed + 19) < 0.025) {
        px(ctx, x, y, opts.fruit);
        px(ctx, x, y + 1, '#8a2a2a');
      }
    }
  }
}

function trunk(ctx, cx, top, bottom, w, ramp, seed, flare = 3) {
  for (let y = top; y <= bottom; y++) {
    const extra = y > bottom - flare ? (y - (bottom - flare)) * 2 : 0;
    const width = w + extra;
    const x0 = Math.round(cx - width / 2);
    for (let x = x0; x < x0 + width; x++) {
      const rel = (x - x0 + 0.5) / width;
      let idx = rel < 0.3 ? 3 : rel < 0.6 ? 2 : rel < 0.85 ? 1 : 0;
      if (hash2(x, Math.floor(y / 3), seed) < 0.2) idx = Math.max(0, idx - 1);
      px(ctx, x, y, ramp[idx]);
    }
  }
}

/** Bare winter branches (recursive), with snow resting on top. */
function branches(ctx, x, y, angle, len, width, depth, seed, ramp) {
  const ex = x + Math.cos(angle) * len;
  const ey = y + Math.sin(angle) * len;
  const steps = Math.ceil(len * 2);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const bx = x + (ex - x) * t;
    const by = y + (ey - y) * t;
    const wNow = Math.max(1, Math.round(width * (1 - t * 0.5)));
    px(ctx, bx - wNow / 2, by, ramp[1], wNow, 1);
    if (wNow > 1) px(ctx, bx - wNow / 2, by, ramp[2], 1, 1);
    if (depth <= 2 && hash2(Math.round(bx), Math.round(by), seed) < 0.45) px(ctx, bx - wNow / 2, by - 1, SNOW[2], wNow, 1);
  }
  if (depth <= 0) return;
  const spread = 0.42 + hash2(depth, seed, 3) * 0.25;
  branches(ctx, ex, ey, angle - spread, len * 0.72, width * 0.65, depth - 1, seed + 1, ramp);
  branches(ctx, ex, ey, angle + spread * 0.9, len * 0.68, width * 0.65, depth - 1, seed + 2, ramp);
}

function rockBlob(ctx, cx, cy, rx, ry, seed, ramp = STONE) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const flat = dy > 0.45 ? (dy - 0.45) * 1.6 : 0; // flattened base
      const dd = dx * dx + dy * dy + flat;
      if (dd > 1 - (valueNoise(x, y, 3, seed) - 0.5) * 0.25) continue;
      const h = Math.sqrt(Math.max(0, 1 - dd));
      let v = h * 0.5 + (-dx * 0.35 - dy * 0.55) * 0.6 + 0.2 + (valueNoise(x, y, 2.5, seed + 4) - 0.5) * 0.25;
      const idx = v < 0.05 ? 0 : v < 0.3 ? 1 : v < 0.55 ? 2 : v < 0.78 ? 3 : 4;
      px(ctx, x, y, ramp[idx]);
    }
  }
}

function finish(canvas, ox, oy, shadow) {
  selOutline(canvas);
  return { canvas, ox, oy, shadow };
}

// ------------------------------------------------------------------ nature
function oak(variant, season) {
  const leaves = LEAVES[season].oak;
  const seed = 100 + variant * 13;
  const W = 36;
  const H = 48;
  const c = paint(W, H, (ctx) => {
    trunk(ctx, 18, 26, 45, 6, BARK, seed);
    if (!leaves) {
      branches(ctx, 18, 30, -Math.PI / 2, 12, 4, 4, seed, BARK);
      branches(ctx, 17, 32, -Math.PI / 2 - 0.7, 8, 3, 2, seed + 5, BARK);
      branches(ctx, 19, 31, -Math.PI / 2 + 0.75, 8, 3, 2, seed + 7, BARK);
      return;
    }
    const j = (n) => (hash2(variant, n, 7) - 0.5) * 4;
    const blobs = [
      { x: 18 + j(1), y: 20 + j(2), r: 13 },
      { x: 8 + j(3), y: 23 + j(4), r: 8 },
      { x: 28 + j(5), y: 23 + j(6), r: 8 },
      { x: 12 + j(7), y: 12 + j(8), r: 8.5 },
      { x: 24 + j(9), y: 11 + j(10), r: 8.5 },
      { x: 18, y: 27, r: 9 },
    ];
    canopy(ctx, blobs, leaves, seed, {
      blossom: season === 'spring' && variant % 3 === 2 ? LEAVES.spring.blossom : null,
      fruit: season === 'summer' && variant % 3 === 1 ? '#d6453c' : null,
    });
  });
  return finish(c, 8 - 18, 15 - 45, { x: 8, y: 14, rx: 9, ry: 3 });
}

function birch(variant, season) {
  const leaves = LEAVES[season].birch;
  const seed = 300 + variant * 11;
  const W = 30;
  const H = 50;
  const c = paint(W, H, (ctx) => {
    trunk(ctx, 15, 18, 47, 4, BIRCH_BARK, seed, 2);
    for (let y = 20; y < 46; y += 3 + Math.floor(hash2(y, variant, 2) * 3)) px(ctx, 13 + Math.floor(hash2(y, 1, seed) * 3), y, '#3a3434', 2, 1);
    if (!leaves) {
      branches(ctx, 15, 26, -Math.PI / 2, 11, 3, 4, seed, BIRCH_BARK);
      return;
    }
    const j = (n) => (hash2(variant, n, 9) - 0.5) * 3;
    canopy(ctx, [
      { x: 15 + j(1), y: 16, r: 10 },
      { x: 9 + j(2), y: 21, r: 7 },
      { x: 21 + j(3), y: 21, r: 7 },
      { x: 15, y: 8 + j(4), r: 7 },
      { x: 15, y: 25, r: 6.5 },
    ], leaves, seed);
  });
  return finish(c, 8 - 15, 15 - 47, { x: 8, y: 14, rx: 7, ry: 3 });
}

function pine(variant, season) {
  const ramp = LEAVES[season].pine;
  const seed = 500 + variant * 7;
  const W = 32;
  const H = 52;
  const c = paint(W, H, (ctx) => {
    trunk(ctx, 16, 40, 49, 4, BARK, seed, 2);
    const cx = 16;
    for (let k = 3; k >= 0; k--) {
      const top = 3 + k * 8;
      const bottom = top + 14 + (k === 3 ? 2 : 0);
      const halfW = 5 + k * 3.2;
      for (let y = top; y <= bottom; y++) {
        const p = (y - top) / (bottom - top);
        const hw = 1 + p * halfW;
        for (let x = Math.floor(cx - hw); x <= cx + hw; x++) {
          // jagged bottom edge
          if (y >= bottom - 1 && (x + k + Math.floor(hash2(x, k, seed) * 2)) % 3 === 0) continue;
          const rel = (x - (cx - hw)) / (hw * 2);
          let v = 0.85 - rel * 0.85 + (valueNoise(x, y, 2.2, seed + k) - 0.5) * 0.45 - p * 0.15;
          if (y >= bottom - 2) v -= 0.25;
          const idx = v < 0.05 ? 0 : v < 0.3 ? 1 : v < 0.55 ? 2 : v < 0.8 ? 3 : 4;
          px(ctx, x, y, ramp[idx]);
          if (season === 'winter') {
            const edge = x < cx - hw + 2.2 || y <= top + 1;
            if ((edge && rel < 0.55) || (y < top + 3 && hash2(x, y, 5) < 0.7)) px(ctx, x, y, SNOW[rel < 0.3 ? 2 : 1]);
          }
        }
      }
    }
  });
  return finish(c, 8 - 16, 15 - 49, { x: 8, y: 14, rx: 8, ry: 3 });
}

function bush(variant, season) {
  const leaves = LEAVES[season === 'winter' ? 'summer' : season].oak;
  const seed = 700 + variant * 5;
  const c = paint(20, 18, (ctx) => {
    canopy(ctx, [
      { x: 10, y: 10, r: 7.5 },
      { x: 5.5, y: 12, r: 5 },
      { x: 14.5, y: 12, r: 5 },
    ], season === 'winter' ? ['#3d5a46', '#4a6a52', '#5a7a60', '#6e8c70', '#86a286'] : leaves, seed);
    if (season === 'winter') for (let x = 4; x < 17; x++) if (hash2(x, 1, seed) < 0.8) px(ctx, x, 3 + Math.floor(Math.abs(x - 10) / 2.5), SNOW[2], 1, 2);
    if (variant % 3 === 1 && season !== 'winter') {
      for (let n = 0; n < 7; n++) {
        const bx = 4 + Math.floor(hash2(n, 1, seed) * 12);
        const by = 6 + Math.floor(hash2(n, 2, seed) * 8);
        px(ctx, bx, by, season === 'fall' ? '#6a3a8a' : '#d6453c');
        px(ctx, bx, by, '#f6a0a0', 1, 1);
        px(ctx, bx + 1, by, season === 'fall' ? '#4a2a6a' : '#9a2a2a');
      }
    } else if (variant % 3 === 2 && season === 'spring') {
      for (let n = 0; n < 8; n++) px(ctx, 4 + Math.floor(hash2(n, 3, seed) * 12), 5 + Math.floor(hash2(n, 4, seed) * 8), n % 2 ? '#fbf6ea' : '#f6b8cc', 2, 1);
    }
  });
  return finish(c, -2, -3, { x: 8, y: 14, rx: 8, ry: 2 });
}

function rock(variant, season) {
  const seed = 800 + variant;
  const c = paint(16, 14, (ctx) => {
    rockBlob(ctx, 8, 8, 6.5, 5.5, seed);
    px(ctx, 6 + (variant % 3), 7, STONE[1], 1, 2);
    px(ctx, 7 + (variant % 3), 9, STONE[1], 2, 1);
    if (variant % 2 === 0 && season !== 'winter') for (let x = 4; x < 11; x++) if (hash2(x, 0, seed) < 0.6) px(ctx, x, 3 + (x % 2), '#5f9a4a');
    if (season === 'winter') for (let x = 4; x < 12; x++) px(ctx, x, 3 + Math.floor(Math.abs(x - 7.5) / 2), SNOW[2], 1, 1);
  });
  return finish(c, 0, 2, { x: 8, y: 14, rx: 7, ry: 2 });
}

function boulder(variant, season) {
  const seed = 850 + variant;
  const c = paint(34, 30, (ctx) => {
    rockBlob(ctx, 15, 17, 13, 11, seed);
    rockBlob(ctx, 23, 19, 9, 8, seed + 1);
    for (let i = 0; i < 6; i++) px(ctx, 12 + i, 14 + Math.floor(i / 2), STONE[1]);
    if (season === 'winter') for (let x = 6; x < 26; x++) px(ctx, x, 6 + Math.floor(Math.abs(x - 15) / 3), SNOW[2], 1, 2);
    else for (let x = 8; x < 20; x++) if (hash2(x, 1, seed) < 0.55) px(ctx, x, 7 + Math.floor(Math.abs(x - 14) / 3), '#5f9a4a', 1, 2);
  });
  return finish(c, -1, 2, { x: 16, y: 30, rx: 15, ry: 3 });
}

function stump(variant, season) {
  const c = paint(16, 16, (ctx) => {
    for (let y = 6; y < 14; y++) for (let x = 3; x < 13; x++) px(ctx, x, y, BARK[x < 6 ? 3 : x < 10 ? 2 : 1]);
    for (let x = 2; x < 14; x++) px(ctx, x, 13, BARK[1]);
    px(ctx, 1, 13, BARK[1], 2, 1);
    px(ctx, 13, 13, BARK[0], 2, 1);
    // top
    for (let y = 3; y < 8; y++) for (let x = 3; x < 13; x++) {
      const dx = (x + 0.5 - 8) / 5;
      const dy = (y + 0.5 - 5.5) / 2.6;
      if (dx * dx + dy * dy > 1) continue;
      const r = Math.sqrt(dx * dx + dy * dy);
      px(ctx, x, y, r > 0.8 ? '#a87444' : Math.floor(r * 4) % 2 ? '#c99a62' : '#ddb47a');
    }
    if (season === 'winter') px(ctx, 4, 3, SNOW[2], 8, 2);
    else if (variant % 2) px(ctx, 10, 10, '#c9453c', 2, 1), px(ctx, 10, 11, '#efe2c6', 1, 1);
  });
  return finish(c, 0, 0, { x: 8, y: 14, rx: 7, ry: 2 });
}

function weeds(variant, season) {
  const pal = season === 'fall' ? ['#6e6a30', '#8a8238', '#b8a848'] : season === 'winter' ? ['#7a8a8a', '#9aa8a8', '#ffffff'] : ['#3a7a34', '#4f9a3e', '#7cc257'];
  const c = paint(16, 16, (ctx) => {
    for (let n = 0; n < 9; n++) {
      const x = 2 + Math.floor(hash2(n, variant, 41) * 12);
      const h = 6 + Math.floor(hash2(n, variant, 42) * 7);
      const lean = hash2(n, variant, 43) < 0.5 ? -1 : 1;
      for (let k = 0; k < h; k++) px(ctx, x + (k > h * 0.6 ? lean : 0), 15 - k, pal[k > h - 3 ? 2 : k < 3 ? 0 : 1]);
      if (n % 3 === 0 && season !== 'winter') px(ctx, x + lean, 15 - h, season === 'fall' ? '#c9a95a' : '#d8d070', 2, 1);
    }
  });
  return finish(c, 0, 0, { x: 8, y: 15, rx: 6, ry: 2 });
}

function log(variant, season) {
  const c = paint(32, 16, (ctx) => {
    for (let y = 4; y < 14; y++) for (let x = 5; x < 30; x++) {
      const v = y < 6 ? 3 : y < 9 ? 2 : y < 12 ? 1 : 0;
      px(ctx, x, y, BARK[hash2(x >> 2, y, 3) < 0.15 ? Math.max(0, v - 1) : v]);
    }
    for (let y = 4; y < 14; y++) for (let x = 1; x < 9; x++) {
      const dx = (x + 0.5 - 5) / 3.6;
      const dy = (y + 0.5 - 9) / 5;
      if (dx * dx + dy * dy > 1) continue;
      const r = Math.sqrt(dx * dx + dy * dy);
      px(ctx, x, y, r > 0.8 ? '#8a5a34' : Math.floor(r * 4) % 2 ? '#c99a62' : '#ddb47a');
    }
    if (season === 'winter') px(ctx, 8, 3, SNOW[2], 21, 2);
    else if (season !== 'fall') px(ctx, 16, 3, '#5f9a4a', 6, 1), px(ctx, 18, 2, '#78b058', 3, 1);
  });
  return finish(c, 0, 0, { x: 16, y: 15, rx: 14, ry: 2 });
}

function reeds(variant, season) {
  const c = paint(16, 24, (ctx) => {
    for (let n = 0; n < 5; n++) {
      const x = 3 + n * 2 + Math.floor(hash2(n, variant, 5) * 2);
      const h = 12 + Math.floor(hash2(n, variant, 6) * 8);
      px(ctx, x, 23 - h, season === 'fall' ? '#8a8a3a' : '#4f8a3a', 1, h);
      if (n % 2 === 0) {
        px(ctx, x - 0.5, 23 - h, '#7a4a2a', 2, 4);
        px(ctx, x, 23 - h - 2, season === 'fall' ? '#8a8a3a' : '#4f8a3a', 1, 2);
      }
    }
    px(ctx, 1, 21, '#5fa84a', 3, 1);
    px(ctx, 11, 20, '#5fa84a', 4, 1);
  });
  return finish(c, 0, -8, null);
}

// ------------------------------------------------------------------ village props
function fence(mask, season) {
  // mask bits: 1=left 2=right 4=up 8=down
  const c = paint(16, 24, (ctx) => {
    const post = (x) => {
      px(ctx, x, 6, WOODR[3], 4, 14);
      px(ctx, x, 6, WOODR[4], 1, 14);
      px(ctx, x + 3, 6, WOODR[1], 1, 14);
      px(ctx, x, 5, WOODR[2], 4, 1);
      px(ctx, x + 1, 4, WOODR[3], 2, 1);
      if (season === 'winter') px(ctx, x, 3, SNOW[2], 4, 2);
    };
    const railH = (x0, x1) => {
      for (const ry of [9, 15]) {
        px(ctx, x0, ry, WOODR[3], x1 - x0, 2);
        px(ctx, x0, ry, WOODR[4], x1 - x0, 1);
        px(ctx, x0, ry + 2, WOODR[1], x1 - x0, 1);
        if (season === 'winter' && ry === 9) px(ctx, x0, ry - 1, SNOW[2], x1 - x0, 1);
      }
    };
    if (mask & 1) railH(0, 7);
    if (mask & 2) railH(9, 16);
    if (mask & 4) {
      px(ctx, 7, 0, WOODR[3], 2, 7);
      px(ctx, 7, 0, WOODR[4], 1, 7);
    }
    post(6);
    if (mask & 8) {
      px(ctx, 7, 20, WOODR[3], 2, 4);
      px(ctx, 8, 20, WOODR[1], 1, 4);
    }
  });
  return finish(c, 0, -8, { x: 8, y: 13, rx: 4, ry: 1 });
}

function sign(variant, season) {
  const c = paint(18, 22, (ctx) => {
    px(ctx, 8, 10, WOODR[2], 2, 11);
    px(ctx, 8, 10, WOODR[3], 1, 11);
    px(ctx, 2, 3, WOODR[1], 14, 10);
    px(ctx, 3, 4, WOODR[3], 12, 8);
    px(ctx, 3, 4, WOODR[4], 12, 1);
    px(ctx, 5, 6, WOODR[1], 8, 1);
    px(ctx, 5, 8, WOODR[1], 6, 1);
    px(ctx, 5, 10, WOODR[1], 7, 1);
    if (season === 'winter') px(ctx, 2, 2, SNOW[2], 14, 2);
  });
  return finish(c, -1, -6, { x: 8, y: 14, rx: 4, ry: 1 });
}

function mailbox(variant, season) {
  const c = paint(16, 26, (ctx) => {
    px(ctx, 7, 12, WOODR[2], 3, 13);
    px(ctx, 7, 12, WOODR[3], 1, 13);
    px(ctx, 3, 5, '#3f5f8a', 11, 8);
    px(ctx, 4, 3, '#4f74a8', 9, 3);
    px(ctx, 3, 5, '#6a92c8', 11, 1);
    px(ctx, 4, 4, '#6a92c8', 8, 1);
    px(ctx, 12, 6, '#2f4566', 2, 7);
    px(ctx, 4, 7, '#2a3a52', 2, 4); // slot
    px(ctx, 14, 4, '#d6453c', 1, 6); // flag
    px(ctx, 14, 4, '#f06a5a', 1, 2);
    if (season === 'winter') px(ctx, 4, 2, SNOW[2], 9, 2);
  });
  return finish(c, 0, -10, { x: 8, y: 14, rx: 4, ry: 1 });
}

function lamp(variant, season) {
  const c = paint(16, 44, (ctx) => {
    px(ctx, 6, 14, '#3a3a46', 4, 28);
    px(ctx, 6, 14, '#5a5a6a', 1, 28);
    px(ctx, 4, 39, '#3a3a46', 8, 3);
    px(ctx, 4, 39, '#5a5a6a', 8, 1);
    px(ctx, 5, 13, '#3a3a46', 6, 2);
    // lantern
    px(ctx, 3, 4, '#2e2e3a', 10, 10);
    px(ctx, 4, 5, '#ffd36b', 8, 8);
    px(ctx, 5, 6, '#fff0b8', 3, 4);
    px(ctx, 7, 5, '#2e2e3a', 2, 8);
    px(ctx, 2, 3, '#3a3a46', 12, 2);
    px(ctx, 5, 1, '#3a3a46', 6, 2);
    px(ctx, 7, 0, '#3a3a46', 2, 1);
    if (season === 'winter') px(ctx, 3, 1, SNOW[2], 10, 2);
  });
  return finish(c, 0, -28, { x: 8, y: 14, rx: 4, ry: 1 });
}

function bench(variant, season) {
  const c = paint(32, 22, (ctx) => {
    for (const lx of [4, 25]) {
      px(ctx, lx, 12, '#3a3a46', 3, 9);
      px(ctx, lx, 12, '#5a5a6a', 1, 9);
    }
    px(ctx, 2, 3, WOODR[1], 28, 7); // backrest
    for (let y = 4; y < 9; y += 2) {
      px(ctx, 3, y, WOODR[3], 26, 1);
      px(ctx, 3, y, WOODR[4], 26, 1);
    }
    px(ctx, 1, 11, WOODR[2], 30, 4); // seat
    px(ctx, 1, 11, WOODR[4], 30, 1);
    px(ctx, 1, 14, WOODR[0], 30, 1);
    if (season === 'winter') px(ctx, 1, 10, SNOW[2], 30, 1), px(ctx, 2, 2, SNOW[2], 28, 1);
  });
  return finish(c, 0, -6, { x: 16, y: 14, rx: 14, ry: 2 });
}

function fountain(variant, season) {
  const c = paint(48, 44, (ctx) => {
    // basin
    for (let y = 18; y < 42; y++) for (let x = 2; x < 46; x++) {
      const dx = (x + 0.5 - 24) / 22;
      const dy = (y + 0.5 - 30) / 12;
      const dd = dx * dx + dy * dy;
      if (dd > 1) continue;
      if (dd > 0.7) {
        const lit = dy < 0 ? 4 : dx < 0 ? 3 : 2;
        px(ctx, x, y, STONE[y > 34 ? Math.max(1, lit - 2) : lit]);
      } else {
        px(ctx, x, y, season === 'winter' ? '#cfe4f2' : dy < -0.2 ? '#4f97d4' : '#5aa2dc');
        if (season !== 'winter' && hash2(x, y, 3) < 0.06) px(ctx, x, y, '#bfe6ff');
      }
    }
    // front rim face
    for (let x = 4; x < 44; x++) {
      const dx = (x + 0.5 - 24) / 21;
      const yb = 30 + Math.sqrt(Math.max(0, 1 - dx * dx)) * 11.5;
      px(ctx, x, yb - 1, STONE[1], 1, 3);
    }
    // pillar + bowl
    px(ctx, 21, 8, STONE[3], 6, 18);
    px(ctx, 21, 8, STONE[4], 2, 18);
    px(ctx, 25, 8, STONE[1], 2, 18);
    for (let x = 14; x < 34; x++) {
      const dx = (x + 0.5 - 24) / 10;
      const h = Math.sqrt(Math.max(0, 1 - dx * dx)) * 3;
      px(ctx, x, 8 - h, STONE[dx < 0 ? 4 : 2], 1, h + 3);
    }
    if (season !== 'winter') {
      px(ctx, 17, 6, '#9fd3ea', 14, 2);
      px(ctx, 23, 1, '#d8f1fb', 2, 6); // spout
      px(ctx, 22, 0, '#bfe6ff', 4, 2);
      for (const dx of [-8, 8]) px(ctx, 24 + dx, 9, '#9fd3ea', 1, 6);
    } else px(ctx, 15, 4, SNOW[2], 18, 3);
  });
  return finish(c, 0, -12, { x: 24, y: 32, rx: 23, ry: 3 });
}

function well(variant, season) {
  const c = paint(32, 42, (ctx) => {
    // roof posts
    px(ctx, 5, 10, WOODR[1], 3, 22);
    px(ctx, 24, 10, WOODR[1], 3, 22);
    px(ctx, 5, 10, WOODR[3], 1, 22);
    px(ctx, 24, 10, WOODR[3], 1, 22);
    // roof
    for (let y = 2; y < 12; y++) {
      const inset = Math.max(0, 9 - y);
      for (let x = 1 + inset; x < 31 - inset; x++) px(ctx, x, y, (y + (x >> 2)) % 3 === 0 ? '#8a3a2e' : y < 6 ? '#c95a44' : '#b04c3a');
    }
    if (season === 'winter') for (let y = 2; y < 7; y++) px(ctx, 1 + Math.max(0, 9 - y), y, SNOW[2], 30 - 2 * Math.max(0, 9 - y), 1);
    // crank + bucket
    px(ctx, 8, 15, WOODR[2], 16, 2);
    px(ctx, 15, 17, '#6a6a74', 1, 6);
    px(ctx, 13, 23, '#7a5236', 5, 4);
    px(ctx, 13, 23, '#9c6b43', 5, 1);
    // stone ring
    for (let y = 24; y < 40; y++) for (let x = 2; x < 30; x++) {
      const top = y < 29;
      const v = top ? 4 : ((x >> 2) + (y >> 2)) % 2 ? 2 : 3;
      px(ctx, x, y, (y - 24) % 4 === 0 && !top ? STONE[1] : STONE[v]);
    }
    px(ctx, 5, 25, '#2a3a52', 22, 3);
    px(ctx, 6, 26, '#4a7ab0', 20, 1);
  });
  return finish(c, 0, -10, { x: 16, y: 30, rx: 15, ry: 2 });
}

function noticeboard(variant, season) {
  const c = paint(32, 34, (ctx) => {
    px(ctx, 4, 18, WOODR[1], 3, 15);
    px(ctx, 25, 18, WOODR[1], 3, 15);
    px(ctx, 1, 2, WOODR[1], 30, 22);
    px(ctx, 2, 3, WOODR[3], 28, 1);
    px(ctx, 3, 5, '#b58a5a', 26, 17); // cork
    for (let n = 0; n < 40; n++) px(ctx, 3 + Math.floor(hash2(n, 1, 9) * 26), 5 + Math.floor(hash2(n, 2, 9) * 17), '#a07848');
    const papers = [[5, 7, 8, 9, '#f4ecd8'], [15, 6, 7, 7, '#f6e0a0'], [23, 8, 5, 8, '#e8f0f4'], [9, 15, 9, 6, '#f4ecd8']];
    for (const [x, y, w, h, col] of papers) {
      px(ctx, x, y, col, w, h);
      for (let ly = y + 2; ly < y + h - 1; ly += 2) px(ctx, x + 1, ly, '#9a8a70', w - 2, 1);
      px(ctx, x + (w >> 1), y, '#d6453c');
    }
    px(ctx, 0, 0, WOODR[2], 32, 3);
    px(ctx, 0, 0, WOODR[4], 32, 1);
    if (season === 'winter') px(ctx, 0, -1, SNOW[2], 32, 2);
  });
  return finish(c, 0, -18, { x: 16, y: 14, rx: 14, ry: 2 });
}

function barrel(variant, season) {
  const c = paint(16, 20, (ctx) => {
    for (let y = 3; y < 19; y++) for (let x = 2; x < 14; x++) {
      const bulge = Math.abs(y - 11) > 6 && (x === 2 || x === 13);
      if (bulge) continue;
      px(ctx, x, y, WOODR[x < 5 ? 4 : x < 9 ? 3 : x < 12 ? 2 : 1]);
      if (x % 3 === 1) px(ctx, x, y, WOODR[1]);
    }
    for (const y of [5, 15]) px(ctx, 2, y, '#5a5a66', 12, 2), px(ctx, 2, y, '#8a8a96', 12, 1);
    px(ctx, 3, 2, WOODR[2], 10, 3);
    px(ctx, 4, 2, WOODR[4], 8, 1);
    if (season === 'winter') px(ctx, 3, 1, SNOW[2], 10, 2);
  });
  return finish(c, 0, -4, { x: 8, y: 15, rx: 6, ry: 1 });
}

function crate(variant, season) {
  const c = paint(16, 18, (ctx) => {
    px(ctx, 1, 2, WOODR[3], 14, 15);
    px(ctx, 1, 2, WOODR[4], 14, 4); // top
    px(ctx, 1, 6, WOODR[1], 14, 1);
    for (const x of [1, 14]) px(ctx, x, 6, WOODR[1], 1, 11);
    for (let y = 9; y < 17; y += 3) px(ctx, 2, y, WOODR[2], 12, 1);
    for (let i = 0; i < 10; i++) px(ctx, 3 + i, 7 + Math.floor(i * 0.9), WOODR[1], 1, 1);
    if (season === 'winter') px(ctx, 1, 1, SNOW[2], 14, 2);
  });
  return finish(c, 0, -2, { x: 8, y: 15, rx: 7, ry: 1 });
}

function flowerpot(variant, season) {
  const cols = [['#ee8fa8', '#f6c0d0'], ['#f3d35b', '#fbe9a0'], ['#9a72c8', '#c4a8e8'], ['#e05a4a', '#f69a8a']][variant % 4];
  const c = paint(16, 18, (ctx) => {
    px(ctx, 4, 10, '#b85a3a', 8, 7);
    px(ctx, 3, 9, '#d0704a', 10, 2);
    px(ctx, 4, 10, '#d8805a', 2, 6);
    px(ctx, 10, 11, '#8a3e26', 2, 6);
    if (season === 'winter') {
      px(ctx, 4, 7, SNOW[2], 8, 2);
      return;
    }
    canopy(ctx, [{ x: 8, y: 6, r: 5 }], LEAVES.summer.oak, 900 + variant);
    if (season !== 'fall') for (let n = 0; n < 5; n++) {
      const fx = 4 + Math.floor(hash2(n, variant, 3) * 8);
      const fy = 2 + Math.floor(hash2(n, variant, 4) * 6);
      px(ctx, fx, fy, cols[0], 2, 2);
      px(ctx, fx, fy, cols[1]);
    }
  });
  return finish(c, 0, -3, { x: 8, y: 15, rx: 5, ry: 1 });
}

function haybale(variant, season) {
  const c = paint(16, 16, (ctx) => {
    for (let y = 3; y < 15; y++) for (let x = 1; x < 15; x++) {
      const v = y < 6 ? '#f0d27a' : x < 5 ? '#e2bf62' : x < 11 ? '#d4ae54' : '#b89040';
      px(ctx, x, y, hash2(x, y, 8) < 0.2 ? '#c49a44' : v);
    }
    px(ctx, 1, 8, '#8a5a2a', 14, 1);
    px(ctx, 1, 11, '#8a5a2a', 14, 1);
    if (season === 'winter') px(ctx, 1, 2, SNOW[2], 14, 2);
  });
  return finish(c, 0, 0, { x: 8, y: 15, rx: 7, ry: 1 });
}

function shippingbin(variant, season) {
  const c = paint(32, 26, (ctx) => {
    px(ctx, 1, 8, WOODR[2], 30, 16);
    for (let y = 10; y < 24; y += 4) px(ctx, 1, y, WOODR[1], 30, 1);
    for (const x of [1, 15, 30]) px(ctx, x, 8, WOODR[1], 1, 16);
    px(ctx, 0, 2, WOODR[3], 32, 7); // lid
    px(ctx, 0, 2, WOODR[4], 32, 2);
    px(ctx, 0, 8, WOODR[0], 32, 1);
    px(ctx, 14, 9, '#e8c050', 4, 3);
    px(ctx, 15, 10, '#8a6a20', 2, 1);
    if (season === 'winter') px(ctx, 0, 1, SNOW[2], 32, 2);
  });
  return finish(c, 0, -10, { x: 16, y: 15, rx: 15, ry: 2 });
}

// ------------------------------------------------------------------ player-placed craftables
const IRON = ['#3a3a46', '#5a5a66', '#8a8a96', '#b4b4c0'];

function chest(variant, season) {
  const c = paint(16, 20, (ctx) => {
    px(ctx, 1, 8, WOODR[2], 14, 11); // body
    for (const y of [11, 14, 17]) px(ctx, 2, y, WOODR[1], 12, 1);
    px(ctx, 1, 18, WOODR[0], 14, 1);
    px(ctx, 1, 2, WOODR[3], 14, 6); // domed lid
    px(ctx, 2, 1, WOODR[3], 12, 1);
    px(ctx, 2, 1, WOODR[4], 12, 1);
    px(ctx, 1, 3, WOODR[4], 14, 1);
    px(ctx, 1, 7, WOODR[0], 14, 1);
    for (const x of [1, 14]) px(ctx, x, 2, IRON[1], 1, 17); // iron corners
    for (const x of [4, 11]) px(ctx, x, 1, IRON[2], 1, 7), px(ctx, x, 1, IRON[3], 1, 1);
    px(ctx, 7, 6, '#e8c050', 2, 4); // latch
    px(ctx, 7, 6, '#fff0b8', 1, 1);
    px(ctx, 7, 9, '#8a6a20', 2, 1);
    if (season === 'winter') px(ctx, 2, 0, SNOW[2], 12, 2), px(ctx, 1, 1, SNOW[1], 1, 1);
  });
  return finish(c, 0, -4, { x: 8, y: 15, rx: 7, ry: 1 });
}

function scarecrow(variant, season) {
  const v = (variant | 0) % 3;
  const shirt = [['#8a3a32', '#c9534f', '#e07a6a'], ['#2f4f7a', '#4f6fab', '#7a9ad0'], ['#5a6a2a', '#8a9a3a', '#b0c060']][v];
  const c = paint(20, 34, (ctx) => {
    px(ctx, 9, 12, BARK[1], 2, 21); // post
    px(ctx, 9, 12, BARK[3], 1, 21);
    px(ctx, 2, 15, BARK[1], 16, 2); // crossbar
    px(ctx, 3, 14, shirt[0], 14, 5); // sleeves
    px(ctx, 3, 14, shirt[1], 14, 3);
    px(ctx, 6, 14, shirt[1], 8, 10); // shirt body
    px(ctx, 6, 14, shirt[2], 2, 8);
    px(ctx, 6, 23, shirt[0], 8, 1);
    px(ctx, 9, 17, '#f3d35b', 2, 2); // patch
    for (const x of [1, 17]) px(ctx, x, 15, '#e8c86a', 2, 3), px(ctx, x + (x < 9 ? 0 : 1), 18, '#c8a04a', 1, 2); // straw hands
    px(ctx, 7, 24, '#e8c86a', 1, 2), px(ctx, 12, 24, '#c8a04a', 1, 2);
    px(ctx, 6, 6, '#e6d2a0', 8, 8); // sack head
    px(ctx, 6, 6, '#f4e6c0', 2, 6);
    px(ctx, 12, 7, '#c8b080', 2, 7);
    px(ctx, 7, 9, '#2a1f33', 2, 2); // button eyes
    px(ctx, 11, 9, '#2a1f33', 2, 2);
    px(ctx, 8, 12, '#7a4a2e', 4, 1); // stitched smile
    px(ctx, 7, 11, '#7a4a2e', 1, 1), px(ctx, 12, 11, '#7a4a2e', 1, 1);
    px(ctx, 6, 13, '#a07a4a', 8, 1); // neck tie
    px(ctx, 3, 5, '#c8a050', 14, 2); // straw hat brim
    px(ctx, 3, 5, '#e8c878', 14, 1);
    px(ctx, 6, 1, '#b08840', 8, 4);
    px(ctx, 6, 1, '#d6b064', 3, 4);
    px(ctx, 6, 3, shirt[1], 8, 1); // band
    if (season === 'winter') px(ctx, 3, 4, SNOW[2], 14, 1), px(ctx, 6, 0, SNOW[2], 8, 1), px(ctx, 2, 13, SNOW[1], 5, 1), px(ctx, 13, 13, SNOW[1], 5, 1);
  });
  return finish(c, -2, -18, { x: 8, y: 15, rx: 4, ry: 1 });
}

function torch(variant, season) {
  const c = paint(16, 28, (ctx) => {
    px(ctx, 7, 9, BARK[1], 3, 18); // post
    px(ctx, 7, 9, BARK[3], 1, 18);
    px(ctx, 9, 9, BARK[0], 1, 18);
    px(ctx, 6, 25, BARK[0], 5, 2); // foot
    px(ctx, 5, 8, IRON[1], 7, 2); // iron cup
    px(ctx, 5, 8, IRON[3], 7, 1);
    px(ctx, 6, 10, IRON[0], 5, 1);
    // flame: hot core, warm body, licking tip
    px(ctx, 6, 4, '#c9532a', 5, 4);
    px(ctx, 6, 3, '#f08a3c', 5, 4);
    px(ctx, 7, 1, '#f08a3c', 3, 3);
    px(ctx, 8, 0, '#ffd36b', 1, 2);
    px(ctx, 7, 3, '#ffd36b', 3, 4);
    px(ctx, 8, 4, '#fff6d8', 1, 3);
    if (season === 'winter') px(ctx, 5, 7, SNOW[1], 1, 1), px(ctx, 11, 7, SNOW[1], 1, 1);
  });
  return finish(c, 0, -12, { x: 8, y: 15, rx: 3, ry: 1 });
}

function sprinkler(variant, season) {
  const c = paint(16, 16, (ctx) => {
    for (let y = 9; y < 15; y++) { // round base plate
      const half = Math.round(6 * Math.sqrt(Math.max(0, 1 - ((y - 12) / 3) ** 2)));
      px(ctx, 8 - half, y, y < 11 ? IRON[3] : y < 13 ? IRON[2] : IRON[1], half * 2, 1);
    }
    px(ctx, 7, 4, IRON[1], 2, 7); // riser
    px(ctx, 7, 4, IRON[3], 1, 7);
    px(ctx, 4, 3, '#a8602e', 8, 2); // copper spray arms
    px(ctx, 4, 3, '#d8904c', 8, 1);
    px(ctx, 3, 4, '#6a3a22', 1, 1), px(ctx, 12, 4, '#6a3a22', 1, 1);
    px(ctx, 7, 2, '#d8904c', 2, 1); // nozzle cap
    px(ctx, 6, 11, '#79b8e8', 1, 1), px(ctx, 10, 12, '#79b8e8', 1, 1); // wet sheen
    if (season === 'winter') px(ctx, 4, 2, SNOW[2], 8, 1), px(ctx, 4, 9, SNOW[1], 8, 1);
  });
  return finish(c, 0, 0, { x: 8, y: 13, rx: 6, ry: 1 });
}

// Flat flagstones; drawn under everything, so no ink outline (it would read as raised).
const PATH_LAYOUTS = [
  [[1, 1, 7, 6], [9, 1, 6, 5], [1, 8, 5, 7], [7, 7, 8, 8]],
  [[1, 1, 9, 5], [11, 1, 4, 7], [1, 7, 6, 8], [8, 9, 7, 6]],
  [[1, 1, 5, 8], [7, 1, 8, 6], [7, 8, 8, 7], [1, 10, 5, 5]],
  [[1, 1, 14, 6], [1, 8, 7, 7], [9, 8, 6, 7]],
];

function stone_path(variant, season) {
  const v = Math.abs(variant | 0);
  const layout = PATH_LAYOUTS[v % PATH_LAYOUTS.length];
  const canvas = paint(16, 16, (ctx) => {
    layout.forEach(([x0, y0, w, h], k) => {
      const tone = hash2(k, v, 77);
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          const corner = (x === x0 || x === x0 + w - 1) && (y === y0 || y === y0 + h - 1);
          if (corner) continue;
          let i = tone < 0.5 ? 2 : 3;
          if (y === y0 || x === x0) i = 4; // lit top-left lip
          else if (y === y0 + h - 1 || x === x0 + w - 1) i = 1; // shaded lip
          else if (valueNoise(x + v * 16, y, 2, 33) > 0.68) i = Math.max(1, i - 1);
          px(ctx, x, y, STONE[i]);
        }
      }
      if (season === 'winter') px(ctx, x0 + 1, y0, SNOW[2], Math.max(1, w - 3), 1);
    });
  });
  return { canvas, ox: 0, oy: 0, shadow: null };
}

// ------------------------------------------------------------------ energy equipment (T1)
// Static bodies are cached like every other sprite; anything that changes with the simulation
// (battery LEDs, status LEDs, lamp head, screen, panel glint) is drawn by drawPowerOverlay().
const ALU = ['#4e545e', '#7c848e', '#aeb6c0', '#e4e9ee'];
const CELL = ['#1c3060', '#243c72', '#2e4a86', '#3f5f9e'];
const LED_OFF = '#3a4048';
const LED_GREEN = '#5ad06a';
const LED_AMBER = '#f0b040';
const LED_RED = '#e0483a';

function solar_panel(variant, season) {
  const c = paint(20, 26, (ctx) => {
    // front legs + concrete pads
    for (const x of [4, 15]) {
      px(ctx, x, 15, ALU[1], 1, 9);
      px(ctx, x - 1, 15, ALU[2], 1, 9);
      px(ctx, x - 2, 23, '#8c857e', 4, 2);
      px(ctx, x - 2, 23, '#b3aba1', 4, 1);
    }
    px(ctx, 5, 18, ALU[0], 10, 1); // cross brace
    // panel underside lip (thickness)
    px(ctx, 1, 14, ALU[0], 18, 2);
    // frame
    px(ctx, 1, 2, ALU[3], 18, 1);
    px(ctx, 1, 2, ALU[2], 1, 12);
    px(ctx, 18, 2, ALU[1], 1, 12);
    px(ctx, 1, 13, ALU[1], 18, 1);
    // cells: 4 columns × 3 rows, darker toward the bottom (sky reflection gradient)
    for (let y = 3; y < 13; y++) {
      for (let x = 2; x < 18; x++) {
        const bus = x === 6 || x === 10 || x === 14 || y === 6 || y === 10;
        let col = bus ? '#7f90b0' : y < 4 ? CELL[3] : y < 7 ? CELL[2] : y < 11 ? CELL[1] : CELL[0];
        const d = x + (y - 3) * 1.4;
        if (!bus && (Math.round(d) === 9 || Math.round(d) === 10)) col = '#6f8fd0'; // reflection streak
        else if (!bus && Math.round(d) === 18) col = '#4f6fb4';
        px(ctx, x, y, col);
      }
    }
    // junction box peeking under the panel
    px(ctx, 9, 15, '#2a2e36', 3, 2);
    if (season === 'winter') {
      px(ctx, 2, 1, SNOW[2], 16, 2);
      px(ctx, 3, 3, SNOW[1], 5, 1);
      px(ctx, 12, 3, SNOW[1], 4, 1);
    }
  });
  return finish(c, -2, -10, { x: 8, y: 14, rx: 8, ry: 2 });
}

function battery_bank(variant, season) {
  const c = paint(16, 28, (ctx) => {
    // top face (3/4 view)
    px(ctx, 2, 2, '#c9ced6', 12, 4);
    px(ctx, 3, 2, '#f4f6f8', 10, 3);
    px(ctx, 3, 5, '#b8bec8', 10, 1);
    // front face
    px(ctx, 2, 6, '#d8dce2', 12, 19);
    px(ctx, 2, 6, '#eef0f4', 1, 19); // lit left edge
    px(ctx, 13, 6, '#a8aeb8', 1, 19); // shaded right edge
    // accent stripe + brand mark
    px(ctx, 3, 8, '#2fa59a', 10, 2);
    px(ctx, 3, 8, '#5ac8bc', 10, 1);
    px(ctx, 11, 8, '#f4f6f8', 1, 1);
    // LED slot (segments drawn by the overlay)
    px(ctx, 3, 11, '#1e2228', 11, 4);
    for (let i = 0; i < 5; i++) px(ctx, 4 + i * 2, 12, LED_OFF, 1, 2);
    // vents
    for (let y = 17; y < 23; y += 2) px(ctx, 4, y, '#9aa0aa', 8, 1);
    // plinth
    px(ctx, 2, 25, '#5a606a', 12, 2);
    px(ctx, 2, 25, '#7c848e', 12, 1);
    if (season === 'winter') px(ctx, 3, 1, SNOW[2], 10, 2), px(ctx, 2, 3, SNOW[1], 12, 1);
  });
  return finish(c, 0, -12, { x: 8, y: 14, rx: 6, ry: 1 });
}

function hybrid_inverter(variant, season) {
  const c = paint(16, 28, (ctx) => {
    // galvanised mounting posts
    for (const x of [3, 12]) {
      px(ctx, x, 16, ALU[1], 1, 11);
      px(ctx, x, 16, ALU[2], 1, 1);
    }
    px(ctx, 2, 26, ALU[0], 12, 1);
    // conduit into the ground
    px(ctx, 7, 16, '#5a606a', 2, 10);
    px(ctx, 7, 16, '#7c848e', 1, 10);
    px(ctx, 6, 25, '#4e545e', 4, 1);
    // backplate
    px(ctx, 1, 1, ALU[0], 14, 16);
    px(ctx, 1, 1, ALU[1], 14, 1);
    // inverter box
    px(ctx, 2, 2, '#e8eaee', 12, 13);
    px(ctx, 2, 2, '#f8f9fb', 12, 1);
    px(ctx, 2, 2, '#f4f6f8', 1, 13);
    px(ctx, 13, 2, '#b8bec8', 1, 13); // heat-sink side
    for (let y = 4; y < 14; y += 2) px(ctx, 13, y, '#8a909a', 1, 1);
    px(ctx, 2, 14, '#a8aeb8', 12, 1);
    // LCD (contents by overlay) + status LED socket
    px(ctx, 4, 4, '#2a3a3a', 6, 4);
    px(ctx, 5, 5, '#3a5250', 4, 2);
    px(ctx, 11, 5, LED_OFF, 1, 1);
    // brand stripe
    px(ctx, 3, 11, '#e8862a', 10, 1);
    px(ctx, 3, 12, '#c9652a', 10, 1);
    if (season === 'winter') px(ctx, 1, 0, SNOW[2], 14, 2);
  });
  return finish(c, 0, -12, { x: 8, y: 15, rx: 6, ry: 1 });
}

function grid_meter(variant, season) {
  const c = paint(16, 34, (ctx) => {
    // creosoted pole stub
    px(ctx, 6, 2, '#3e3028', 4, 31);
    px(ctx, 6, 2, '#6e5a48', 1, 31);
    px(ctx, 9, 2, '#2e241e', 1, 31);
    for (let y = 6; y < 31; y += 5) px(ctx, 7, y, '#4a3a2e', 2, 1);
    // cap + insulator, service cable down to the meter
    px(ctx, 5, 1, '#4a3a2e', 6, 2);
    px(ctx, 7, 0, '#c8d8e0', 2, 1);
    px(ctx, 10, 2, '#22222a', 1, 11);
    // meter box
    px(ctx, 3, 12, '#7c848e', 10, 11);
    px(ctx, 3, 12, '#aeb6c0', 10, 1);
    px(ctx, 3, 12, '#9aa0aa', 1, 11);
    px(ctx, 3, 22, '#5a606a', 10, 1);
    // round glass face with dial
    for (let y = -3; y <= 3; y++) {
      const half = Math.round(Math.sqrt(9 - y * y));
      px(ctx, 8 - half, 17 + y, '#cfe2ea', half * 2, 1);
    }
    px(ctx, 6, 15, '#f4fbff', 2, 1);
    px(ctx, 7, 18, '#22222a', 2, 1); // needle
    px(ctx, 8, 17, '#22222a', 1, 1);
    // co-op tag
    px(ctx, 5, 23, '#3f9049', 6, 2);
    px(ctx, 5, 23, '#62b257', 6, 1);
    px(ctx, 9, 24, '#f4f6f8', 1, 1);
    px(ctx, 12, 13, LED_OFF, 1, 1); // status LED socket
    if (season === 'winter') px(ctx, 5, 0, SNOW[2], 6, 2), px(ctx, 3, 11, SNOW[2], 10, 1);
  });
  return finish(c, 0, -18, { x: 8, y: 15, rx: 3, ry: 1 });
}

function energy_monitor(variant, season) {
  const c = paint(16, 26, (ctx) => {
    px(ctx, 4, 23, '#3e4450', 8, 2); // base plate
    px(ctx, 4, 23, '#5a606a', 8, 1);
    px(ctx, 7, 14, '#4e545e', 2, 9); // stand
    px(ctx, 7, 14, '#7c848e', 1, 9);
    // bezel
    px(ctx, 1, 1, '#2e323c', 14, 14);
    px(ctx, 1, 1, '#4e545e', 14, 1);
    px(ctx, 1, 1, '#3e4450', 1, 14);
    // screen with a little bar chart (overlay blanks it when the monitor has no power)
    px(ctx, 3, 3, '#16222e', 10, 9);
    const bars = [[4, 3, '#f3c83a'], [6, 5, '#f3c83a'], [8, 4, '#5ad06a'], [10, 6, '#5ad06a']];
    for (const [x, h, col] of bars) px(ctx, x, 11 - h, col, 1, h);
    px(ctx, 3, 11, '#4a6a8a', 10, 1);
    px(ctx, 12, 13, LED_OFF, 1, 1);
    if (season === 'winter') px(ctx, 2, 0, SNOW[2], 12, 2);
  });
  return finish(c, 0, -10, { x: 8, y: 15, rx: 4, ry: 1 });
}

function electric_lamp(variant, season) {
  const c = paint(16, 40, (ctx) => {
    px(ctx, 3, 36, '#2e323a', 5, 3); // footing
    px(ctx, 3, 36, '#4e545e', 5, 1);
    px(ctx, 4, 4, '#3e4450', 2, 32); // slim pole
    px(ctx, 4, 4, '#7c848e', 1, 32);
    px(ctx, 4, 3, '#4e545e', 9, 2); // arm
    px(ctx, 4, 3, '#7c848e', 9, 1);
    px(ctx, 7, 5, '#3e4450', 7, 2); // flat LED head
    px(ctx, 7, 5, '#5a606a', 7, 1);
    px(ctx, 8, 7, '#5a606a', 5, 1); // diffuser (lit by the overlay)
    if (season === 'winter') px(ctx, 4, 2, SNOW[2], 9, 1), px(ctx, 7, 4, SNOW[1], 7, 1);
  });
  return finish(c, 0, -24, { x: 5, y: 15, rx: 3, ry: 1 });
}

// ------------------------------------------------------------------ T2 smart home devices
const HUB_RING = [[3, 0], [3, 1], [2, 2], [1, 3], [0, 3], [-1, 3], [-2, 2], [-3, 1], [-3, 0], [-3, -1], [-2, -2], [-1, -3], [0, -3], [1, -3], [2, -2], [3, -1]];
const PUMP_GREEN = ['#215638', '#2d703d', '#3f9049', '#62b257', '#8ccf74'];
const BRASS = ['#6a4a1e', '#a07a30', '#c9a040', '#e8c868'];
const WATER_DROP = ['#cfeeff', '#a8dcf6', '#79bfe8'];

function smart_hub(variant, season) {
  const c = paint(16, 26, (ctx) => {
    // antenna with a red tip
    px(ctx, 12, 1, '#3e4450', 1, 4);
    px(ctx, 12, 0, '#e0483a', 1, 1);
    // top face
    px(ctx, 2, 4, '#c9ced6', 12, 4);
    px(ctx, 3, 4, '#f4f6f8', 10, 3);
    px(ctx, 3, 7, '#b8bec8', 10, 1);
    // front face
    px(ctx, 2, 8, '#e2e6ec', 12, 15);
    px(ctx, 2, 8, '#f4f6f8', 1, 15);
    px(ctx, 13, 8, '#a8aeb8', 1, 15);
    // status ring (lit by the overlay) around a dark centre
    for (const [dx, dy] of HUB_RING) px(ctx, 8 + dx, 14 + dy, '#9aa0aa');
    px(ctx, 7, 13, '#2e323c', 2, 2);
    // door seam, LED socket, plinth
    px(ctx, 3, 20, '#c9ced6', 10, 1);
    px(ctx, 4, 21, LED_OFF, 1, 1);
    px(ctx, 2, 23, '#5a606a', 12, 2);
    px(ctx, 2, 23, '#7c848e', 12, 1);
    if (season === 'winter') px(ctx, 3, 3, SNOW[2], 10, 2), px(ctx, 2, 5, SNOW[1], 12, 1);
  });
  return finish(c, 0, -10, { x: 8, y: 14, rx: 6, ry: 1 });
}

function irrigation_pump(variant, season) {
  const c = paint(20, 20, (ctx) => {
    // concrete pad
    px(ctx, 1, 15, '#a39b92', 18, 4);
    px(ctx, 1, 15, '#c9c1b6', 18, 1);
    px(ctx, 1, 18, '#7d7570', 18, 1);
    // supply pipe going down into the ground (blue PVC)
    px(ctx, 1, 9, '#3a6ab0', 2, 9);
    px(ctx, 1, 9, '#6a9ad8', 1, 9);
    px(ctx, 1, 9, '#3a6ab0', 4, 2);
    px(ctx, 1, 9, '#6a9ad8', 4, 1);
    px(ctx, 0, 17, '#2a4a80', 4, 1);
    // housing: top face + front
    px(ctx, 4, 4, PUMP_GREEN[3], 10, 3);
    px(ctx, 5, 4, PUMP_GREEN[4], 8, 1);
    px(ctx, 4, 7, PUMP_GREEN[2], 10, 8);
    px(ctx, 4, 7, PUMP_GREEN[3], 1, 8);
    px(ctx, 13, 7, PUMP_GREEN[1], 1, 8);
    px(ctx, 4, 14, PUMP_GREEN[0], 10, 1);
    // name plate + LED socket
    px(ctx, 6, 11, '#e8d4a8', 4, 2);
    px(ctx, 6, 11, '#f4e6c6', 4, 1);
    px(ctx, 11, 8, LED_OFF, 1, 1);
    // motor cylinder on the right with a grille end cap
    px(ctx, 14, 6, '#e4e9ee', 4, 1);
    px(ctx, 14, 7, '#aeb6c0', 4, 2);
    px(ctx, 14, 9, '#7c848e', 4, 3);
    px(ctx, 14, 12, '#4e545e', 4, 2);
    px(ctx, 18, 7, '#2e323c', 1, 6);
    for (let y = 7; y < 13; y += 2) px(ctx, 18, y, '#5a606a', 1, 1);
    // pressure gauge on top
    px(ctx, 6, 1, '#4e545e', 4, 4);
    px(ctx, 7, 1, '#f4f6f8', 2, 3);
    px(ctx, 6, 2, '#f4f6f8', 4, 1);
    px(ctx, 8, 2, '#e0483a', 1, 1);
    if (season === 'winter') px(ctx, 4, 3, SNOW[2], 10, 2), px(ctx, 14, 5, SNOW[2], 4, 1), px(ctx, 1, 14, SNOW[1], 18, 1);
  });
  return finish(c, -2, -4, { x: 8, y: 14, rx: 9, ry: 2 });
}

function smart_sprinkler(variant, season) {
  const c = paint(16, 16, (ctx) => {
    // green valve collar in the ground
    for (let y = -2; y <= 2; y++) {
      const half = Math.round(5 * Math.sqrt(1 - (y * y) / 6.25));
      px(ctx, 8 - half, 12 + y, y < 0 ? '#3f9049' : y === 0 ? '#2d703d' : '#215638', half * 2, 1);
    }
    px(ctx, 6, 11, '#1e2a22', 4, 2); // opening
    // riser
    px(ctx, 7, 6, '#7c848e', 2, 6);
    px(ctx, 7, 6, '#aeb6c0', 1, 6);
    // brass head + nozzle
    px(ctx, 5, 4, BRASS[2], 6, 2);
    px(ctx, 5, 4, BRASS[3], 6, 1);
    px(ctx, 5, 6, BRASS[1], 6, 1);
    px(ctx, 7, 3, BRASS[0], 2, 1);
    px(ctx, 11, 11, LED_OFF, 1, 1); // status LED socket on the collar
    if (season === 'winter') px(ctx, 5, 3, SNOW[2], 6, 1), px(ctx, 4, 10, SNOW[1], 8, 1);
  });
  return finish(c, 0, 0, null);
}

function soil_sensor(variant, season) {
  const c = paint(10, 22, (ctx) => {
    // stake into the ground
    px(ctx, 4, 9, '#7c848e', 2, 11);
    px(ctx, 4, 9, '#aeb6c0', 1, 11);
    px(ctx, 3, 19, '#4a3424', 4, 2); // disturbed soil
    // body + cap
    px(ctx, 1, 3, '#e8eaee', 8, 6);
    px(ctx, 1, 3, '#f8f9fb', 1, 6);
    px(ctx, 8, 3, '#b8bec8', 1, 6);
    px(ctx, 1, 8, '#a8aeb8', 8, 1);
    px(ctx, 1, 1, '#2d703d', 8, 2);
    px(ctx, 2, 1, '#62b257', 6, 1);
    // three LED sockets (overlay lights one)
    for (const x of [2, 4, 6]) px(ctx, x, 5, LED_OFF, 1, 1);
    if (season === 'winter') px(ctx, 1, 0, SNOW[2], 8, 2);
  });
  return finish(c, 3, -6, { x: 5, y: 13, rx: 3, ry: 1 });
}

function light_sensor(variant, season) {
  const c = paint(10, 24, (ctx) => {
    px(ctx, 4, 8, '#3e4450', 2, 15); // post
    px(ctx, 4, 8, '#7c848e', 1, 15);
    px(ctx, 3, 22, '#2e323a', 4, 2);
    // base ring + glass dome
    px(ctx, 1, 6, '#4e545e', 8, 2);
    px(ctx, 1, 6, '#7c848e', 8, 1);
    px(ctx, 2, 3, '#cfe2ea', 6, 3);
    px(ctx, 3, 2, '#cfe2ea', 4, 1);
    px(ctx, 3, 3, '#f4fbff', 2, 1);
    px(ctx, 4, 4, '#3a4a5a', 2, 2); // sensor cell
    px(ctx, 2, 8, '#5a606a', 6, 3); // small box on the post
    px(ctx, 2, 8, '#7c848e', 6, 1);
    px(ctx, 7, 9, LED_OFF, 1, 1); // daylight LED socket
    px(ctx, 2, 9, LED_OFF, 1, 1); // status LED socket
    if (season === 'winter') px(ctx, 2, 1, SNOW[2], 6, 2);
  });
  return finish(c, 3, -10, { x: 5, y: 14, rx: 3, ry: 1 });
}

function motion_sensor(variant, season) {
  const c = paint(12, 24, (ctx) => {
    px(ctx, 5, 8, '#5e3d26', 2, 15); // wooden post
    px(ctx, 5, 8, '#7a5236', 1, 15);
    px(ctx, 4, 22, '#3e2818', 4, 2);
    px(ctx, 5, 7, '#4e545e', 2, 2); // bracket
    // rounded white PIR head
    px(ctx, 3, 1, '#e8eaee', 6, 6);
    px(ctx, 2, 2, '#e8eaee', 8, 4);
    px(ctx, 3, 1, '#f8f9fb', 5, 1);
    px(ctx, 2, 2, '#f8f9fb', 1, 3);
    px(ctx, 9, 3, '#b8bec8', 1, 3);
    // faceted lens
    px(ctx, 4, 4, '#cfd6e0', 4, 3);
    px(ctx, 4, 4, '#e4e9f0', 1, 1);
    px(ctx, 6, 5, '#b0bac8', 1, 1);
    px(ctx, 5, 6, '#b0bac8', 2, 1);
    px(ctx, 3, 2, LED_OFF, 1, 1); // status
    px(ctx, 8, 2, LED_OFF, 1, 1); // detection
    if (season === 'winter') px(ctx, 3, 0, SNOW[2], 6, 1), px(ctx, 2, 1, SNOW[1], 8, 1);
  });
  return finish(c, 2, -10, { x: 6, y: 14, rx: 3, ry: 1 });
}

// cup positions around the anemometer hub (sprite coords), in rotation order W, N, E, S
const ANEMO_CUPS = [[3, 3], [9, 0], [15, 3], [9, 6]];

function weather_station(variant, season) {
  const c = paint(20, 36, (ctx) => {
    // tripod feet + mast
    px(ctx, 6, 34, '#4e545e', 8, 1);
    px(ctx, 5, 35, '#3e4450', 2, 1);
    px(ctx, 13, 35, '#3e4450', 2, 1);
    px(ctx, 9, 4, '#7c848e', 2, 31);
    px(ctx, 9, 4, '#aeb6c0', 1, 31);
    // anemometer: arms + cups (overlay highlights one cup to spin it)
    px(ctx, 4, 3, '#4e545e', 12, 1);
    px(ctx, 9, 1, '#4e545e', 2, 5);
    px(ctx, 9, 3, '#2e323c', 2, 1);
    for (const [x, y] of ANEMO_CUPS) {
      px(ctx, x, y, '#3e4450', 2, 2);
      px(ctx, x, y, '#5a606a', 1, 1);
    }
    // wind vane
    px(ctx, 5, 10, '#4e545e', 10, 1);
    px(ctx, 4, 9, '#3e4450', 1, 3);
    px(ctx, 3, 10, '#3e4450', 1, 1);
    px(ctx, 14, 8, '#c9534f', 2, 5);
    px(ctx, 14, 8, '#e07a6e', 1, 5);
    // instrument screen (white louvred box) on a bracket
    px(ctx, 8, 19, '#4e545e', 2, 1);
    px(ctx, 2, 16, '#f4f6f8', 7, 8);
    px(ctx, 2, 16, '#ffffff', 7, 1);
    px(ctx, 8, 16, '#c9ced6', 1, 8);
    for (let y = 18; y < 23; y += 2) px(ctx, 3, y, '#c9ced6', 5, 1);
    px(ctx, 2, 24, '#a8aeb8', 7, 1);
    px(ctx, 7, 23, LED_OFF, 1, 1);
    // rain gauge
    px(ctx, 12, 21, '#aeb6c0', 4, 1);
    px(ctx, 12, 22, '#e4e9ee', 4, 5);
    px(ctx, 15, 22, '#aeb6c0', 1, 5);
    px(ctx, 11, 20, '#7c848e', 1, 1);
    px(ctx, 11, 23, '#4e545e', 1, 1);
    if (season === 'winter') px(ctx, 2, 15, SNOW[2], 7, 1), px(ctx, 12, 20, SNOW[2], 4, 1), px(ctx, 8, 2, SNOW[1], 4, 1);
  });
  return finish(c, -2, -20, { x: 8, y: 15, rx: 5, ry: 1 });
}

/** Spray arcs over the 3×3 area of a smart sprinkler. sx, sy = screen pixel of the nozzle. */
function drawSpray(ctx, sx, sy, time, seed) {
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * 0.8;
  // nozzle plume
  for (let j = 0; j < 3; j++) px(ctx, sx - 1 + ((time * 12 + j) | 0) % 3, sy - 1 - j, WATER_DROP[j], 1, 1);
  const JETS = 12;
  for (let k = 0; k < JETS; k++) {
    const a = (k / JETS) * Math.PI * 2 + time * 0.8;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j < 4; j++) {
      const t = (time * 1.4 + j / 4 + ((k * 7 + seed) % 5) * 0.05) % 1;
      const r = 3 + t * 17;
      const lift = Math.sin(Math.PI * t) * 8; // arc height
      const dx = ca * r;
      const dy = sa * r * 0.8 - lift;
      const col = WATER_DROP[(j + k) % 3];
      px(ctx, sx + dx, sy + 8 + dy, col, 1, 1);
      // short trailing streak back toward the nozzle
      const t2 = Math.max(0, t - 0.04);
      const r2 = 3 + t2 * 17;
      px(ctx, sx + ca * r2, sy + 8 + sa * r2 * 0.8 - Math.sin(Math.PI * t2) * 8, '#e8f8ff', 1, 1);
      if (t > 0.9) { // splash ring on landing
        const gy = sy + 8 + sa * r * 0.8;
        px(ctx, sx + dx - 1, gy, '#ffffff', 1, 1);
        px(ctx, sx + dx + 1, gy, '#ffffff', 1, 1);
      }
    }
  }
  ctx.globalAlpha = prev;
}

// ------------------------------------------------------------------ T3 robots: charging dock + robot crate
const TF_SHELL = ['#8a8274', '#c6bead', '#ebe4d4', '#fbf8ef'];
const TF_TEAL = ['#1f5c5e', '#2e8784', '#4cb3a6', '#90e0d0'];

function charging_dock(variant, season) {
  const c = paint(16, 26, (ctx) => {
    // concrete footing
    px(ctx, 1, 21, '#a39b92', 14, 4);
    px(ctx, 1, 21, '#c9c1b6', 14, 1);
    px(ctx, 1, 24, '#7d7570', 14, 1);
    // housing
    px(ctx, 3, 6, TF_SHELL[2], 10, 15);
    px(ctx, 3, 6, TF_SHELL[3], 1, 15);
    px(ctx, 4, 6, TF_SHELL[3], 8, 1);
    px(ctx, 12, 6, TF_SHELL[1], 1, 15);
    px(ctx, 3, 20, TF_SHELL[0], 10, 1);
    // teal roof cap
    px(ctx, 2, 3, TF_TEAL[2], 12, 3);
    px(ctx, 3, 2, TF_TEAL[3], 10, 1);
    px(ctx, 2, 5, TF_TEAL[1], 12, 1);
    px(ctx, 7, 3, LED_OFF, 2, 1); // status light
    // charge display (the bolt is drawn live)
    px(ctx, 5, 8, '#26323e', 6, 6);
    px(ctx, 5, 8, '#3a4a58', 6, 1);
    // stripe + two slot lights
    px(ctx, 3, 15, TF_TEAL[2], 10, 1);
    px(ctx, 3, 16, TF_TEAL[1], 10, 1);
    px(ctx, 5, 18, LED_OFF, 1, 1);
    px(ctx, 10, 18, LED_OFF, 1, 1);
    // charging cable looping down to the parking tile below
    px(ctx, 13, 12, '#2e323c', 1, 3);
    px(ctx, 14, 14, '#2e323c', 1, 7);
    px(ctx, 13, 21, '#2e323c', 1, 3);
    px(ctx, 12, 24, TF_TEAL[1], 3, 2); // plug head on the ground
    px(ctx, 12, 24, TF_TEAL[3], 3, 1);
    if (season === 'winter') px(ctx, 2, 2, SNOW[2], 12, 2), px(ctx, 1, 20, SNOW[1], 14, 1);
  });
  return finish(c, 0, -10, { x: 8, y: 14, rx: 7, ry: 2 });
}

function robot_crate(variant, season) {
  const c = paint(16, 18, (ctx) => {
    // body with moulded ribs
    px(ctx, 1, 5, '#e4e0d4', 14, 12);
    for (const x of [3, 6, 9, 12]) px(ctx, x, 10, '#c9c4b6', 1, 6);
    px(ctx, 1, 5, '#f4f1e8', 1, 12);
    px(ctx, 14, 5, '#b8b2a4', 1, 12);
    px(ctx, 1, 16, '#8a8274', 14, 1);
    // teal band + handle cut-outs
    px(ctx, 1, 8, TF_TEAL[2], 14, 2);
    px(ctx, 1, 9, TF_TEAL[1], 14, 1);
    px(ctx, 4, 6, '#3a3a40', 3, 1);
    px(ctx, 9, 6, '#3a3a40', 3, 1);
    // lid
    px(ctx, 0, 2, '#d4cfc0', 16, 3);
    px(ctx, 1, 2, '#fbf8ef', 14, 1);
    px(ctx, 0, 4, '#a8a294', 16, 1);
    px(ctx, 7, 3, TF_TEAL[3], 2, 1); // Tinkerfield tab
    if (season === 'winter') px(ctx, 1, 1, SNOW[2], 14, 2);
  });
  return finish(c, 0, -2, { x: 8, y: 15, rx: 7, ry: 2 });
}

// ------------------------------------------------------------------ T4 drone landing pad (flat, walk-over)
// Flat like path stones: drawn on the ground under every actor, so no ink outline and no shadow.
// The corner lights and ring glow are drawn live by drawPowerOverlay().
const PAD_CORNERS = [[1, 1], [14, 1], [14, 14], [1, 14]];

function drone_pad(variant, season) {
  const canvas = paint(16, 16, (ctx) => {
    // concrete slab with bevelled edge
    px(ctx, 1, 0, '#6a6e76', 14, 16);
    px(ctx, 0, 1, '#6a6e76', 16, 14);
    px(ctx, 1, 1, '#5a5e66', 14, 14);
    px(ctx, 1, 0, '#8a8e96', 14, 1); // lit top lip
    px(ctx, 0, 1, '#7e828a', 1, 14);
    px(ctx, 1, 15, '#44474e', 14, 1); // shaded bottom lip
    px(ctx, 15, 1, '#4c5058', 1, 14);
    // teal landing ring (radius ~5.5)
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        if (d > 4.6 && d < 5.9) px(ctx, x, y, d < 5.2 ? TF_TEAL[2] : TF_TEAL[1]);
      }
    }
    // H mark
    px(ctx, 5, 5, '#e8e6e0', 1, 6);
    px(ctx, 10, 5, '#e8e6e0', 1, 6);
    px(ctx, 6, 7, '#e8e6e0', 4, 2);
    px(ctx, 5, 10, '#c4c2bc', 1, 1);
    px(ctx, 10, 10, '#c4c2bc', 1, 1);
    // corner light housings (lit live)
    for (const [x, y] of PAD_CORNERS) px(ctx, x, y, LED_OFF, 1, 1);
    // charge contacts
    px(ctx, 7, 2, '#b8a060', 2, 1);
    if (season === 'winter') {
      px(ctx, 0, 1, SNOW[2], 2, 1);
      px(ctx, 14, 14, SNOW[2], 2, 1);
      px(ctx, 0, 13, SNOW[1], 1, 2);
    }
  });
  return { canvas, ox: 0, oy: 0, shadow: null };
}

// ------------------------------------------------------------------ T5 industry (Ironwheel Industrial)
// Gunmetal, safety yellow and rivets. Conveyor + sorter are flat (drawn on the ground, no outline/shadow);
// the arm and the four machines stand up. Directional types are cached per obj.dir (see getSprite).
// Moving parts (belt slats, the arm, pistons, fans, wheels, glow, stack lights) are drawn by drawPowerOverlay.
const GUN = ['#2a2e34', '#3c424a', '#555d66', '#76808a', '#a2acb6'];
const IW_YEL = ['#8a6a10', '#c8961a', '#f0c030', '#ffe27a'];
const HAZ = '#24262c';
const RIVET = '#c4ccd4';
const WINDOW = '#1e2228';
const BELT = { rubber: '#2b2d32', slat: '#5a606a', roller: '#8a929c', rollerDark: '#5a616a' };
const IND_DIRS = ['up', 'right', 'down', 'left'];
const DIR_ANG = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
/** Belt slats move at item speed: 1 tile per game minute = 16 px per 0.7 real seconds. */
const BELT_PX_PER_SEC = 16 / 0.7;
/** Industry types whose sprite depends on obj.dir. */
export const DIRECTIONAL_TYPES = new Set(['conveyor', 'sorter', 'robot_arm']);

function dirOf(obj) {
  if (IND_DIRS.includes(obj.dir)) return obj.dir;
  return IND_DIRS[obj.variant] || 'right';
}

/** Screen pixel → belt frame: u runs along travel (0 back .. 15 front), v across (0 = left of travel). */
function toBelt(dir, x, y) {
  switch (dir) {
    case 'right': return [x, y];
    case 'down': return [y, 15 - x];
    case 'left': return [15 - x, 15 - y];
    default: return [15 - y, x];
  }
}
/** Belt frame → screen pixel. */
function fromBelt(dir, u, v) {
  switch (dir) {
    case 'right': return [u, v];
    case 'down': return [15 - v, u];
    case 'left': return [15 - u, 15 - v];
    default: return [v, 15 - u];
  }
}

function paintBelt(dir, colorAt) {
  return paint(16, 16, (ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const [u, v] = toBelt(dir, x, y);
        const c = colorAt(u, v);
        if (c) px(ctx, x, y, c);
      }
    }
  });
}

function hazard(ctx, x, y, w, h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(ctx, x + i, y + j, ((i + j) >> 1) % 2 ? HAZ : IW_YEL[2]);
}

/** Rubber belt with forward-pointing chevron slats. mid = belt centre line (v). */
function beltPx(u, v, phase, mid) {
  if (u === 0) return BELT.rollerDark;
  if (u === 15) return BELT.roller;
  const c = (((u - phase + Math.abs(v - mid) * 0.6) % 4) + 4) % 4;
  return c < 1 ? BELT.slat : BELT.rubber;
}

/** Side rail: 3 px (outer edge, riveted top, inner shadow). The front end of the top is safety yellow. */
function railPx(u, v, season) {
  const side = v < 8 ? v : 15 - v;
  if (side === 0) return GUN[0];
  if (side === 1) {
    if (season === 'winter' && (u * 7 + v) % 5 === 0) return SNOW[1];
    if (u >= 13) return IW_YEL[2];
    return u % 5 === 2 ? RIVET : GUN[3];
  }
  return GUN[1];
}

function conveyorSurface(u, v, phase, season) {
  if (v <= 2 || v >= 13) return railPx(u, v, season);
  return beltPx(u, v, phase, 7.5);
}

// Sorter (belt frame): left rail v0-1 with an exit gap at u5-10, belt v2-8, divider v9, control strip v10-15
// with the filter window at u5-11 (v9-15 when the mini icon is drawn). The flap is hinged at the front of the gap.
const SORTER_FLAP_OUT = [[11, 2], [10, 3], [9, 4], [8, 5]]; // filter set: swung into the belt, deflects left
const SORTER_FLAP_IN = [[8, 1], [9, 1], [10, 1]]; // no filter: folded back along the rail
function sorterSurface(u, v, phase, season, flapOut) {
  const flap = flapOut ? SORTER_FLAP_OUT : SORTER_FLAP_IN;
  for (const [fu, fv] of flap) {
    if (u === fu && v === fv) return IW_YEL[2];
    if (flapOut && u === fu + 1 && v === fv) return IW_YEL[0];
  }
  if (v <= 1) {
    if (u === 4 || u === 11) return v === 0 ? IW_YEL[1] : IW_YEL[3]; // exit posts
    if (u >= 5 && u <= 10) return (u + phase) % 3 === 0 && v === 1 ? BELT.slat : BELT.rubber; // exit lane
    return v === 0 ? GUN[0] : u % 5 === 2 ? RIVET : GUN[3];
  }
  if (v <= 8) return beltPx(u, v, phase, 5);
  if (v === 9) return GUN[1];
  if (v === 15) return GUN[0];
  if (u >= 5 && u <= 11 && v >= 10 && v <= 14) return u === 5 || u === 11 || v === 10 || v === 14 ? GUN[1] : WINDOW;
  if (u <= 3 || u >= 13) return ((u + v) >> 1) % 2 ? HAZ : IW_YEL[2];
  if (season === 'winter' && (u * 5 + v) % 7 === 0) return SNOW[1];
  return v === 10 ? GUN[3] : GUN[2];
}

function conveyor(dir, season) {
  const canvas = paintBelt(dir, (u, v) => conveyorSurface(u, v, 0, season));
  return { canvas, ox: 0, oy: 0, shadow: null };
}

function sorter(dir, season) {
  const canvas = paintBelt(dir, (u, v) => {
    if (u === 2 && v === 12) return LED_OFF; // status light socket
    return sorterSurface(u, v, 0, season, false);
  });
  return { canvas, ox: 0, oy: 0, shadow: null };
}

/** Moving belt surfaces for the overlay (no rails/strip pixels that depend on the season), cached. */
const beltFrames = new Map();
function beltFrame(type, dir, phase, flapOut) {
  const key = `${type}:${dir}:${phase}:${flapOut ? 1 : 0}`;
  let c = beltFrames.get(key);
  if (!c) {
    c = type === 'sorter'
      ? paintBelt(dir, (u, v) => (v <= 8 && (v >= 2 || (u >= 5 && u <= 10)) ? sorterSurface(u, v, phase, null, flapOut) : null))
      : paintBelt(dir, (u, v) => (v >= 3 && v <= 12 ? beltPx(u, v, phase, 7.5) : null));
    beltFrames.set(key, c);
  }
  return c;
}

// Robotic arm: a riveted plinth (front face in hazard stripes) and a yellow turret drum. The jointed arm and
// gripper are drawn live by the overlay, rotating by obj.swing from the tile behind to the tile in front.
const ARM_ARROWS = {
  right: [[10, 16], [11, 16], [12, 15], [12, 16], [12, 17], [13, 16]],
  left: [[4, 16], [5, 16], [3, 15], [3, 16], [3, 17], [2, 16]],
  down: [[6, 15], [9, 15], [7, 16], [8, 16], [7, 17], [8, 17]],
  up: [[7, 15], [8, 15], [6, 16], [9, 16], [7, 16], [8, 16]],
};
function drawArmTurret(ctx) {
  px(ctx, 4, 14, GUN[2], 8, 1); // flange
  px(ctx, 5, 8, IW_YEL[2], 6, 6);
  px(ctx, 5, 8, IW_YEL[3], 1, 6);
  px(ctx, 10, 8, IW_YEL[1], 1, 6);
  px(ctx, 5, 11, HAZ, 6, 1);
  px(ctx, 5, 7, GUN[3], 6, 1); // cap
  px(ctx, 6, 7, GUN[4], 3, 1);
}
let armTurretCanvas = null;
function armTurret() {
  if (!armTurretCanvas) armTurretCanvas = selOutline(paint(16, 22, drawArmTurret));
  return armTurretCanvas;
}

function robot_arm(dir, season) {
  const c = paint(16, 22, (ctx) => {
    // plinth: top face rows 14-17, hazard front rows 18-19, foot row 20
    px(ctx, 2, 14, GUN[3], 12, 1);
    px(ctx, 1, 15, GUN[3], 14, 3);
    px(ctx, 2, 14, GUN[4], 10, 1);
    hazard(ctx, 1, 18, 14, 2);
    px(ctx, 1, 20, GUN[0], 14, 1);
    for (const [x, y] of [[2, 16], [13, 16], [2, 15], [13, 15]]) px(ctx, x, y, y === 16 ? RIVET : GUN[4]);
    px(ctx, 12, 16, LED_OFF, 1, 1); // power light
    for (const [x, y] of ARM_ARROWS[dir]) px(ctx, x, y, IW_YEL[2]);
    drawArmTurret(ctx);
    if (season === 'winter') px(ctx, 2, 14, SNOW[2], 3, 1), px(ctx, 11, 14, SNOW[2], 3, 1), px(ctx, 5, 7, SNOW[2], 6, 1);
  });
  return finish(c, 0, -6, { x: 8, y: 14, rx: 7, ry: 2 });
}

// Machines: 16x26 canvases, footprint top at canvas row 10. Each carries a 3-lamp stack light
// (red / amber / green from the top) at STACK[type] = [x, y] in canvas pixels; the overlay lights it.
const STACK = { juice_press: [13, 0], dehydrator: [11, 0], seed_mill: [14, 2], arc_furnace: [0, 2] };
function stackLamps(ctx, type) {
  const [x, y] = STACK[type];
  for (let i = 0; i < 3; i++) px(ctx, x, y + i, LED_OFF, 2, 1);
}

function juice_press(variant, season) {
  const c = paint(16, 26, (ctx) => {
    // plinth
    px(ctx, 0, 22, GUN[2], 16, 4);
    px(ctx, 0, 22, GUN[3], 16, 1);
    hazard(ctx, 0, 23, 16, 2);
    px(ctx, 0, 25, GUN[0], 16, 1);
    // dark back panel the piston travels over
    px(ctx, 3, 6, WINDOW, 10, 6);
    px(ctx, 4, 6, '#2a2f36', 8, 1);
    // uprights
    for (const x of [1, 12]) {
      px(ctx, x, 3, GUN[2], 3, 19);
      px(ctx, x, 3, GUN[3], 1, 19);
      px(ctx, x + 2, 3, GUN[1], 1, 19);
      px(ctx, x + 1, 9, RIVET, 1, 1);
      px(ctx, x + 1, 16, RIVET, 1, 1);
    }
    // yellow crossbar + motor
    px(ctx, 0, 3, IW_YEL[2], 16, 3);
    px(ctx, 0, 3, IW_YEL[3], 16, 1);
    px(ctx, 0, 5, IW_YEL[1], 16, 1);
    px(ctx, 1, 4, RIVET, 1, 1);
    px(ctx, 14, 4, RIVET, 1, 1);
    px(ctx, 5, 0, GUN[2], 6, 3);
    px(ctx, 5, 0, GUN[3], 6, 1);
    px(ctx, 6, 2, GUN[0], 4, 1);
    stackLamps(ctx, 'juice_press');
    // stainless press basket with pulp on top
    px(ctx, 4, 11, '#8a929c', 8, 6);
    for (const x of [6, 8, 10]) px(ctx, x, 12, '#5a616a', 1, 5);
    px(ctx, 4, 11, '#c4ccd4', 1, 6);
    px(ctx, 5, 11, '#8a3a4a', 6, 1);
    // tray, spout, empty bottle (filled by the overlay)
    px(ctx, 3, 17, GUN[3], 10, 1);
    px(ctx, 7, 18, GUN[2], 2, 1);
    px(ctx, 7, 19, '#cfe6ec', 2, 1);
    px(ctx, 6, 20, '#9ccbd8', 4, 2);
    px(ctx, 6, 20, '#e4f4f8', 1, 2);
    if (season === 'winter') px(ctx, 0, 2, SNOW[2], 5, 1), px(ctx, 11, 2, SNOW[2], 2, 1), px(ctx, 5, 0, SNOW[2], 6, 1);
  });
  return finish(c, 0, -10, { x: 8, y: 15, rx: 7, ry: 2 });
}

function dehydrator(variant, season) {
  const c = paint(16, 26, (ctx) => {
    // top face + body
    px(ctx, 1, 3, GUN[3], 14, 2);
    px(ctx, 2, 3, GUN[4], 12, 1);
    px(ctx, 1, 5, GUN[2], 14, 17);
    px(ctx, 1, 5, GUN[3], 1, 17);
    px(ctx, 14, 5, GUN[1], 1, 17);
    px(ctx, 1, 21, GUN[1], 14, 1);
    px(ctx, 1, 6, IW_YEL[2], 14, 1);
    px(ctx, 1, 7, IW_YEL[1], 14, 1);
    // door with a window onto four drying trays
    px(ctx, 2, 8, GUN[1], 8, 12);
    px(ctx, 3, 9, WINDOW, 6, 10);
    for (const row of [11, 14, 17]) {
      px(ctx, 3, row, '#76808a', 6, 1);
      for (const x of [3, 5, 7]) px(ctx, x + (row % 2), row - 1, '#8a5a34', 1, 1);
    }
    px(ctx, 9, 12, GUN[4], 1, 3); // handle
    // round fan vent (blades drawn live) + control panel
    px(ctx, 10, 9, GUN[0], 4, 4);
    px(ctx, 10, 9, GUN[2], 1, 1);
    px(ctx, 13, 9, GUN[2], 1, 1);
    px(ctx, 10, 12, GUN[2], 1, 1);
    px(ctx, 13, 12, GUN[2], 1, 1);
    px(ctx, 11, 14, '#d8dce2', 2, 2); // thermostat dial
    px(ctx, 12, 14, GUN[0], 1, 1);
    px(ctx, 11, 18, LED_OFF, 1, 1);
    px(ctx, 12, 18, GUN[4], 1, 1);
    // legs
    px(ctx, 2, 22, GUN[0], 2, 3);
    px(ctx, 12, 22, GUN[0], 2, 3);
    px(ctx, 1, 25, GUN[1], 4, 1);
    px(ctx, 11, 25, GUN[1], 4, 1);
    stackLamps(ctx, 'dehydrator');
    if (season === 'winter') px(ctx, 1, 3, SNOW[2], 9, 1), px(ctx, 2, 4, SNOW[1], 6, 1);
  });
  return finish(c, 0, -10, { x: 8, y: 15, rx: 7, ry: 2 });
}

const MILL_C = [7.5, 14.5];
function millFace(ctx, ox = 0, oy = 0) {
  for (let y = 9; y <= 20; y++) {
    for (let x = 2; x <= 13; x++) {
      const dx = x - MILL_C[0];
      const dy = y - MILL_C[1];
      const d = Math.hypot(dx, dy);
      let c = null;
      if (d <= 1.2) c = GUN[1];
      else if (d <= 3.6) c = dx + dy < -1 ? '#d6d0c8' : dx + dy < 2 ? '#bcb5ae' : '#9c9590';
      else if (d <= 4.6) c = '#7d7672';
      if (c) px(ctx, ox + x, oy + y, c);
    }
  }
}
function seed_mill(variant, season) {
  const c = paint(16, 26, (ctx) => {
    // yellow hopper
    px(ctx, 2, 0, IW_YEL[0], 12, 1);
    for (let r = 1; r <= 7; r++) {
      const l = 2 + Math.floor((r - 1) * 0.5);
      const w = 12 - 2 * Math.floor((r - 1) * 0.5);
      px(ctx, l, r, IW_YEL[2], w, 1);
      px(ctx, l, r, IW_YEL[3], 1, 1);
      px(ctx, l + w - 1, r, IW_YEL[1], 1, 1);
    }
    px(ctx, 3, 1, '#8a6a3a', 10, 1); // seed heap
    px(ctx, 5, 1, '#b08a4a', 2, 1);
    px(ctx, 9, 1, '#6a4a2a', 1, 1);
    px(ctx, 6, 8, GUN[1], 4, 1); // throat
    // body with the big millstone wheel on the front
    px(ctx, 2, 9, GUN[2], 12, 13);
    px(ctx, 2, 9, GUN[3], 1, 13);
    px(ctx, 13, 9, GUN[1], 1, 13);
    for (let k = 0; k < 16; k++) {
      if (k % 2) continue;
      const a = (k / 16) * Math.PI * 2;
      px(ctx, Math.round(MILL_C[0] + Math.cos(a) * 5.2), Math.round(MILL_C[1] + Math.sin(a) * 5.2), GUN[0]);
    }
    millFace(ctx);
    // chute and seed sack
    px(ctx, 12, 18, GUN[3], 3, 1);
    px(ctx, 14, 19, GUN[2], 1, 2);
    px(ctx, 11, 21, '#c8a46a', 5, 5);
    px(ctx, 11, 21, '#e2c08a', 5, 1);
    px(ctx, 12, 22, '#8a6a3e', 3, 1);
    px(ctx, 15, 22, '#a8864e', 1, 4);
    // base
    px(ctx, 1, 22, GUN[1], 10, 4);
    hazard(ctx, 1, 22, 10, 1);
    px(ctx, 1, 25, GUN[0], 10, 1);
    // stack light on a pole
    px(ctx, 14, 5, GUN[0], 1, 4);
    stackLamps(ctx, 'seed_mill');
    if (season === 'winter') px(ctx, 2, 0, SNOW[2], 12, 1), px(ctx, 11, 21, SNOW[2], 4, 1);
  });
  return finish(c, 0, -10, { x: 8, y: 15, rx: 7, ry: 2 });
}

const FURNACE_RODS = [[2, 2], [7, 0], [12, 2]]; // [x, top row]; each rod is 2 px wide down to row 8
function arc_furnace(variant, season) {
  const c = paint(16, 26, (ctx) => {
    // heavy cable bundle down the right side
    px(ctx, 14, 3, '#1c1a20', 1, 2);
    px(ctx, 15, 4, '#1c1a20', 1, 8);
    px(ctx, 15, 7, IW_YEL[2], 1, 2);
    // lid dome
    px(ctx, 3, 8, GUN[3], 10, 1);
    px(ctx, 2, 9, GUN[3], 12, 1);
    px(ctx, 2, 9, GUN[4], 3, 1);
    px(ctx, 1, 10, GUN[2], 14, 1);
    px(ctx, 1, 11, GUN[1], 14, 1);
    // graphite electrodes with yellow clamps
    for (const [x, top] of FURNACE_RODS) {
      px(ctx, x, top, GUN[1], 2, 9 - top);
      px(ctx, x, top, GUN[3], 1, 9 - top);
      px(ctx, x, top, GUN[4], 2, 1);
      px(ctx, x, 5, IW_YEL[2], 2, 1);
    }
    // steel shell with a vent slot
    px(ctx, 0, 12, GUN[2], 16, 5);
    px(ctx, 0, 12, GUN[3], 1, 5);
    px(ctx, 15, 12, GUN[1], 1, 5);
    px(ctx, 5, 13, WINDOW, 6, 2);
    px(ctx, 2, 13, RIVET, 1, 1);
    px(ctx, 13, 13, RIVET, 1, 1);
    hazard(ctx, 0, 17, 16, 1);
    // refractory brick base
    px(ctx, 0, 18, '#8a3e2a', 16, 6);
    px(ctx, 0, 18, '#a8543a', 16, 1);
    px(ctx, 0, 20, '#5a2a1e', 16, 1);
    px(ctx, 0, 23, '#5a2a1e', 16, 1);
    for (const x of [3, 11]) px(ctx, x, 21, '#5a2a1e', 1, 2);
    for (const x of [1, 14]) px(ctx, x, 18, '#5a2a1e', 1, 2);
    // pouring spout
    px(ctx, 6, 18, GUN[1], 4, 2);
    px(ctx, 6, 18, GUN[2], 4, 1);
    px(ctx, 7, 19, '#2a1410', 2, 1);
    // feet
    px(ctx, 1, 24, GUN[0], 3, 2);
    px(ctx, 12, 24, GUN[0], 3, 2);
    // stack light on a pole, left
    px(ctx, 0, 5, GUN[0], 1, 5);
    stackLamps(ctx, 'arc_furnace');
    if (season === 'winter') px(ctx, 4, 8, SNOW[2], 3, 1), px(ctx, 9, 8, SNOW[2], 3, 1);
  });
  return finish(c, 0, -10, { x: 8, y: 15, rx: 8, ry: 2 });
}

/** Thick (2 px) pixel line. */
function thickLine(ctx, x0, y0, x1, y1, c) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    px(ctx, Math.round(x0 + (x1 - x0) * t - 0.5), Math.round(y0 + (y1 - y0) * t - 0.5), c, 2, 2);
  }
}

function drawArmOverlay(ctx, obj, x, y, time) {
  const dir = dirOf(obj);
  const swing = Number.isFinite(obj.swing) ? Math.max(0, Math.min(1, obj.swing)) : 0;
  const a = DIR_ANG[dir] + Math.PI + swing * Math.PI; // clockwise from behind to in front
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const sx = x + 8;
  const sy = y + 1;
  const wx = x + 8 + ca * 9;
  const wy = y + 8 + sa * 6 - 4;
  const ex = (sx + wx) / 2;
  const ey = Math.min(sy, wy) - 4;
  const behind = sa < -0.3;
  const draw = () => {
    thickLine(ctx, sx, sy + 1, ex, ey + 1, IW_YEL[0]);
    thickLine(ctx, ex, ey + 1, wx, wy + 1, IW_YEL[0]);
    thickLine(ctx, sx, sy, ex, ey, IW_YEL[2]);
    thickLine(ctx, ex, ey, wx, wy, IW_YEL[2]);
    px(ctx, Math.round(sx) - 1, sy - 1, GUN[1], 3, 3); // shoulder
    px(ctx, Math.round(sx), sy, RIVET, 1, 1);
    px(ctx, Math.round(ex) - 1, Math.round(ey) - 1, GUN[1], 3, 3); // elbow
    px(ctx, Math.round(ex), Math.round(ey), RIVET, 1, 1);
    const gx = Math.round(wx);
    const gy = Math.round(wy);
    px(ctx, gx - 1, gy, GUN[0], 3, 1); // wrist + two fingers
    px(ctx, gx - 2, gy + 1, GUN[0], 1, 2);
    px(ctx, gx + 2, gy + 1, GUN[0], 1, 2);
    if (obj.held) ctx.drawImage(miniIcon(obj.held, 6), gx - 4, gy + 1);
  };
  if (behind) {
    draw();
    ctx.drawImage(armTurret(), x, y - 6);
  } else draw();
  const busy = obj.active && (obj.held || (swing > 0.02 && swing < 0.98));
  px(ctx, x + 12, y + 10, obj.active ? (busy && ((time * 6) | 0) % 2 ? LED_AMBER : LED_GREEN) : LED_OFF, 1, 1);
}

function drawStackLight(ctx, obj, x, y, time) {
  const [lx, ly] = STACK[obj.type];
  const X = x + lx;
  const Y = y - 10 + ly;
  const noPower = !obj.active && obj.progress > 0 && !obj.ready;
  if (noPower && ((time * 2) | 0) % 2) px(ctx, X, Y, LED_RED, 2, 1);
  if (obj.active && obj.running) px(ctx, X, Y + 1, LED_AMBER, 2, 1);
  if (obj.ready) px(ctx, X, Y + 2, ((time * 3) | 0) % 2 ? LED_GREEN : '#c8ffd0', 2, 1);
  else if (obj.active && !obj.running) px(ctx, X, Y + 2, '#3f8a46', 2, 1);
}

function drawProgressBar(ctx, obj, x, y) {
  if (obj.ready || !(obj.running || obj.progress > 0)) return;
  const p = Math.max(0, Math.min(1, obj.progress || 0));
  px(ctx, x + 1, y + 16, '#14161a', 14, 3);
  px(ctx, x + 2, y + 17, '#3a3e46', 12, 1);
  const f = Math.max(1, Math.round(p * 12));
  px(ctx, x + 2, y + 17, obj.running ? IW_YEL[2] : '#8a8e96', f, 1);
}

/** Warm flicker colour for heated parts. */
function heat(time, seed, hot = false) {
  const k = (Math.sin(time * 11 + seed * 2.3) + Math.sin(time * 17 + seed)) * 0.5;
  if (hot) return k > 0.3 ? '#fff0b0' : k > -0.3 ? '#ffc860' : '#f08a30';
  return k > 0.3 ? '#ffb050' : k > -0.3 ? '#f07a2a' : '#c8501e';
}

const FAN = [
  [[1, 0], [2, 3], [0, 2], [3, 1]],
  [[2, 0], [3, 2], [1, 3], [0, 1]],
];

function drawMachineOverlay(ctx, obj, x, y, time) {
  const run = !!(obj.active && obj.running);
  const Y = y - 10; // canvas top
  switch (obj.type) {
    case 'juice_press': {
      const k = run ? [0, 1, 2, 3, 3, 2, 1, 0][((time * 6) | 0) % 8] : 0;
      px(ctx, x + 7, Y + 6, '#c4ccd4', 2, k + 1); // rod
      px(ctx, x + 4, Y + 6 + k, GUN[3], 8, 1); // head
      px(ctx, x + 4, Y + 7 + k, GUN[1], 8, 1);
      if (run && k === 3) px(ctx, x + 5, Y + 11, '#c85a6a', 6, 1); // pulp squeezed
      const fill = obj.ready ? 2 : run ? Math.round((obj.progress || 0) * 2) : 0;
      if (fill > 0) px(ctx, x + 7, Y + 22 - fill, '#e8a03a', 3, fill), px(ctx, x + 6, Y + 22 - fill, '#ffd070', 1, fill);
      if (run && ((time * 4) | 0) % 3 === 0) px(ctx, x + 8, Y + 19, '#e8a03a', 1, 1); // drip
      break;
    }
    case 'dehydrator': {
      if (run) {
        for (let r = 9; r <= 18; r++) {
          if (r === 11 || r === 14 || r === 17) continue;
          px(ctx, x + 3, Y + r, r === 10 || r === 13 || r === 16 ? heat(time, r) : '#5a2a1a', 6, 1);
        }
        for (const row of [11, 14, 17]) for (const xx of [3, 5, 7]) px(ctx, x + xx + (row % 2), Y + row - 1, '#c8783a', 1, 1);
        // heat shimmer over the top
        const s = ((time * 3) | 0) % 4;
        px(ctx, x + 3 + s * 2, Y + 1 - (s % 2), 'rgba(255,220,170,0.55)', 1, 1);
      }
      const f = FAN[run ? ((time * 12) | 0) % 2 : 0];
      for (const [fx, fy] of f) px(ctx, x + 10 + fx, Y + 9 + fy, run ? '#cfd6e0' : '#6c747e', 1, 1);
      if (obj.active) px(ctx, x + 11, Y + 18, run ? LED_AMBER : LED_GREEN, 1, 1);
      break;
    }
    case 'seed_mill': {
      // the stone face is redrawn so the spokes can turn
      if (!millFaceCanvas) millFaceCanvas = paint(16, 26, (c) => millFace(c));
      ctx.drawImage(millFaceCanvas, x, Y);
      const a = run ? time * 4 : 0.4;
      for (let i = 0; i < 4; i++) {
        const ang = a + (i * Math.PI) / 2;
        for (const r of [2, 3]) px(ctx, x + Math.round(MILL_C[0] + Math.cos(ang) * r), Y + Math.round(MILL_C[1] + Math.sin(ang) * r), '#5e5854', 1, 1);
      }
      if (run) {
        const t = ((time * 8) | 0) % 3;
        px(ctx, x + 14, Y + 19 + t, '#8a6a3a', 1, 1); // seeds trickling into the sack
        if (((time * 2) | 0) % 2) px(ctx, x + 4 + (((time * 5) | 0) % 6), Y + 1, '#b08a4a', 1, 1); // hopper settling
      }
      break;
    }
    case 'arc_furnace': {
      if (run) {
        px(ctx, x + 5, Y + 13, heat(time, 1), 6, 2);
        px(ctx, x + 6, Y + 13, heat(time, 2, true), 4, 1);
        px(ctx, x + 7, Y + 19, heat(time, 3, true), 2, 1);
        // soft glow around the vent
        ctx.fillStyle = 'rgba(255,150,60,0.18)';
        ctx.fillRect(x + 3, Y + 12, 10, 4);
        // arcs crackling at the electrode tips
        const f = (time * 14) | 0;
        FURNACE_RODS.forEach(([rx, top], i) => {
          const h = hash2(f, i, 77);
          if (h < 0.55) {
            px(ctx, x + rx + (h < 0.27 ? 0 : 1), Y + top - 1, h < 0.2 ? '#ffffff' : '#9ad0ff', 1, 1);
            if (h < 0.15) px(ctx, x + rx + 2, Y + top - 2, '#e8f4ff', 1, 1);
          }
        });
        if (hash2(f, 9, 3) < 0.3) px(ctx, x + 6 + ((f % 4) | 0), Y + 7 - (f % 3), '#ffd070', 1, 1); // spark
      } else if (obj.ready) {
        px(ctx, x + 7, Y + 19, '#c8783a', 2, 1); // cooling bar in the spout
      }
      break;
    }
    default:
      break;
  }
  drawStackLight(ctx, obj, x, y, time);
  drawProgressBar(ctx, obj, x, y);
}
let millFaceCanvas = null;

function drawBeltOverlay(ctx, obj, x, y, time) {
  const dir = dirOf(obj);
  const flapOut = obj.type === 'sorter' && !!obj.filter;
  if (obj.active || flapOut) {
    const phase = obj.active ? Math.floor(time * BELT_PX_PER_SEC) % 4 : 0;
    ctx.drawImage(beltFrame(obj.type, dir, phase, flapOut), x, y);
  }
  if (obj.type !== 'sorter') return;
  const [lx, ly] = fromBelt(dir, 2, 12);
  px(ctx, x + lx, y + ly, obj.active ? (obj.filter ? LED_GREEN : LED_AMBER) : LED_OFF, 1, 1);
  if (obj.filter) {
    const [ax, ay] = fromBelt(dir, 5, 9);
    const [bx, by] = fromBelt(dir, 11, 15);
    ctx.drawImage(miniIcon(obj.filter, 5), x + Math.min(ax, bx), y + Math.min(ay, by));
  }
}

const DOCK_BOLT = ['..##', '.##.', '####', '.##.', '##..'];

/** Object types drawPowerOverlay handles. */
export const POWER_OVERLAY_TYPES = new Set([
  'solar_panel', 'battery_bank', 'hybrid_inverter', 'grid_meter', 'energy_monitor', 'electric_lamp',
  'smart_hub', 'irrigation_pump', 'smart_sprinkler', 'soil_sensor', 'light_sensor', 'motion_sensor', 'weather_station',
  'charging_dock', 'drone_pad',
  'conveyor', 'sorter', 'robot_arm', 'juice_press', 'dehydrator', 'seed_mill', 'arc_furnace',
  'ground_station', 'telescope',
  ...FARM_OVERLAY_TYPES, // M4: trough hay, nest-box eggs, forage sparkle, building-site dust
  ...MINE_OVERLAY_TYPES, // M5: kiln fire/smoke/bar, crystal and gem glints, chest shine, dust in the ladder light
  ...STORY_OVERLAY_TYPES, // M6: lantern flames, bonfire, paper lanterns, a fluttering journal page
  ...HOME_OVERLAY_TYPES, // M7: lamp glow, fish tank, clock pendulum, dig-spot wiggle, display-case items, building sites
  ...ARTISAN_OVERLAY_TYPES, // Phase 1: artisan crafts working / ready
  ...MARKET_OVERLAY_TYPES, // market day: the village stalls (draws only when obj.market is set)
  ...SHORE_OVERLAY_TYPES, // glow-moth swarms, rock-pool glints and bubbles, the tide chime's twinkle
  ...MODERN_OVERLAY_TYPES, // Phase 2: LED lamp glow, the kiosk screen, the vending machine's light, a TV that's on
  ...PASTURE_OVERLAY_TYPES, // Phase 3: the incubator with an egg in it
  ...NIGHT_OVERLAY_TYPES, // Phase 4: a glint on what the night left
]);

/**
 * Dynamic bits of energy equipment, drawn after the object's cached sprite.
 * x, y = screen pixel of the object's footprint top-left (obj.tx * 16 - camX, obj.ty * 16 - camY).
 * Reads obj.soc, obj.active, obj.powered, obj.output (T1) and obj.running, obj.spraying, obj.triggered,
 * obj.reading (T2) at draw time.
 */
export function drawPowerOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  if (FARM_OVERLAY_TYPES.has(obj.type)) return drawFarmOverlay(ctx, obj, x, y, time);
  if (MINE_OVERLAY_TYPES.has(obj.type)) return drawMineOverlay(ctx, obj, x, y, time);
  if (STORY_OVERLAY_TYPES.has(obj.type)) return drawStoryOverlay(ctx, obj, x, y, time);
  if (HOME_OVERLAY_TYPES.has(obj.type)) return drawHomeOverlay(ctx, obj, x, y, time);
  if (ARTISAN_OVERLAY_TYPES.has(obj.type)) return drawArtisanOverlay(ctx, obj, x, y, time); // Phase 1
  if (MARKET_OVERLAY_TYPES.has(obj.type)) return drawMarketOverlay(ctx, obj, x, y, time); // market day
  if (SHORE_OVERLAY_TYPES.has(obj.type)) return drawShoreOverlay(ctx, obj, x, y, time); // coast + dell
  if (MODERN_OVERLAY_TYPES.has(obj.type)) return drawModernOverlay(ctx, obj, x, y, time); // Phase 2 modern touches
  if (PASTURE_OVERLAY_TYPES.has(obj.type)) return drawPastureOverlay(ctx, obj, x, y, time); // Phase 3 incubator
  if (NIGHT_OVERLAY_TYPES.has(obj.type)) return drawNightOverlay(ctx, obj, x, y, time); // Phase 4 night events
  switch (obj.type) {
    case 'battery_bank': {
      if (!Number.isFinite(obj.soc)) return;
      const lit = obj.soc <= 0.005 ? 0 : Math.max(1, Math.ceil(obj.soc * 5 - 1e-9));
      const col = lit <= 1 ? LED_RED : lit === 2 ? LED_AMBER : LED_GREEN;
      for (let i = 0; i < lit; i++) px(ctx, x + 4 + i * 2, y, col, 1, 2);
      // charging/discharging: the top lit segment breathes
      if (obj.active && lit > 0 && Math.sin(time * 4) > 0) px(ctx, x + 4 + (lit - 1) * 2, y, '#d8ffe0', 1, 1);
      break;
    }
    case 'hybrid_inverter': {
      if (!obj.active) return;
      px(ctx, x + 11, y - 7, LED_GREEN, 1, 1);
      px(ctx, x + 5, y - 7, '#5ad0c0', 4, 1); // LCD readout
      px(ctx, x + 5, y - 6, '#5ad0c0', ((time * 2) | 0) % 2 ? 3 : 2, 1);
      break;
    }
    case 'grid_meter': {
      if (!obj.active) return;
      px(ctx, x + 12, y - 5, LED_GREEN, 1, 1);
      // spinning dial tick
      const k = ((time * 3) | 0) % 4;
      px(ctx, x + [9, 10, 9, 8][k], y - [3, 2, 1, 2][k], '#22222a', 1, 1);
      break;
    }
    case 'energy_monitor': {
      if (obj.active) {
        px(ctx, x + 12, y + 3, LED_GREEN, 1, 1);
        if (((time * 2) | 0) % 2) px(ctx, x + 12, y - 6, '#cfe2ea', 1, 1); // cursor blink
      } else {
        px(ctx, x + 3, y - 7, '#121820', 10, 9); // screen off
        px(ctx, x + 4, y - 6, '#22303c', 2, 1);
      }
      break;
    }
    case 'electric_lamp': {
      if (obj.powered !== true) return;
      px(ctx, x + 8, y - 17, '#d8e8ff', 5, 1);
      px(ctx, x + 9, y - 17, '#ffffff', 3, 1);
      px(ctx, x + 9, y - 16, '#eaf2ff', 3, 1);
      break;
    }
    case 'solar_panel': {
      drawPanelDust(ctx, obj, x, y); // T7: dusty panels (rain or a watering can cleans them)
      if (!(obj.output > 0.6)) return;
      // a glint sliding down the reflection streak every few seconds
      const t = (time * 0.5 + (obj.tx || 0) * 0.13) % 3;
      if (t > 1) return;
      const k = Math.floor(t * 6);
      const gx = x + 7 - Math.round(k * 1.4);
      const gy = y - 7 + k;
      px(ctx, gx, gy, '#e8f0ff', 1, 1);
      px(ctx, gx + 1, gy, '#b8cbf0', 1, 1);
      break;
    }
    case 'smart_hub': {
      if (!obj.active) return;
      const head = ((time * 8) | 0) % HUB_RING.length;
      HUB_RING.forEach(([dx, dy], i) => {
        const d = (i - head + HUB_RING.length) % HUB_RING.length;
        px(ctx, x + 8 + dx, y + 4 + dy, d === 0 ? '#e8fcff' : d < 3 ? '#8fe4f4' : '#3fb0c8', 1, 1);
      });
      px(ctx, x + 4, y + 11, LED_GREEN, 1, 1);
      break;
    }
    case 'irrigation_pump': {
      if (obj.running) {
        px(ctx, x + 9, y + 4, LED_GREEN, 1, 1);
        const f = ((time * 16) | 0) % 3;
        px(ctx, x + 16, y + 3 + f * 2, '#cfd6e0', 1, 1); // fan blades turning behind the grille
        px(ctx, x + 16, y + 4 + ((f + 1) % 3) * 2, '#8a929c', 1, 1);
        if (((time * 20) | 0) % 2) px(ctx, x + 3, y, '#a8e090', 8, 1); // motor vibration shimmer
        px(ctx, x - 1, y + 5 + (((time * 10) | 0) % 8), '#bfe0ff', 1, 1); // water pulse in the pipe
      } else if (obj.active) px(ctx, x + 9, y + 4, '#3f8a46', 1, 1);
      break;
    }
    case 'smart_sprinkler': {
      if (obj.active || obj.spraying) px(ctx, x + 11, y + 11, LED_GREEN, 1, 1);
      if (obj.spraying) drawSpray(ctx, x + 8, y, time, (obj.tx || 0) + (obj.ty || 0) * 3);
      break;
    }
    case 'soil_sensor': {
      if (!obj.active || !Number.isFinite(obj.reading)) return;
      const r = obj.reading;
      const i = r < 0.34 ? 0 : r < 0.67 ? 1 : 2;
      if (i === 2 && Math.sin(time * 6) < -0.3) return; // dry: red blinks
      px(ctx, x + 5 + i * 2, y - 1, [LED_GREEN, LED_AMBER, LED_RED][i], 1, 1);
      break;
    }
    case 'light_sensor': {
      if (!obj.active) return;
      px(ctx, x + 5, y - 1, LED_GREEN, 1, 1);
      const r = Number.isFinite(obj.reading) ? obj.reading : 0;
      px(ctx, x + 10, y - 1, r > 0.5 ? '#fff4b0' : r > 0.15 ? '#d8a840' : '#5a4a30', 1, 1);
      break;
    }
    case 'motion_sensor': {
      if (!obj.active) return;
      px(ctx, x + 5, y - 8, LED_GREEN, 1, 1);
      if (obj.triggered && ((time * 4) | 0) % 2 === 0) {
        px(ctx, x + 10, y - 8, LED_RED, 1, 1);
        px(ctx, x + 10, y - 9, '#ff9a8a', 1, 1);
      }
      break;
    }
    case 'weather_station': {
      // the cups always turn a little; wind and storms spin them fast
      const speed = obj.reading === 'wind' || obj.reading === 'storm' ? 14 : 4;
      const k = ((time * speed) | 0) % ANEMO_CUPS.length;
      const [cx, cy] = ANEMO_CUPS[k];
      px(ctx, x - 2 + cx, y - 20 + cy, '#e4e9ee', 2, 1);
      if (obj.active) px(ctx, x + 5, y + 3, LED_GREEN, 1, 1);
      break;
    }
    case 'charging_dock': {
      // canvas top sits 10px above the footprint
      const oy = y - 10;
      if (obj.active) px(ctx, x + 7, oy + 3, LED_GREEN, 2, 1);
      const n = Math.max(0, Math.min(2, obj.docked | 0));
      for (let i = 0; i < n; i++) px(ctx, x + (i ? 10 : 5), oy + 18, obj.charging ? LED_AMBER : LED_GREEN, 1, 1);
      if (obj.charging) {
        // bolt fills from the bottom, then flashes
        const k = ((time * 6) | 0) % 7;
        DOCK_BOLT.forEach((row, j) => {
          for (let i = 0; i < 4; i++) {
            if (row[i] !== '#') continue;
            const lit = k >= 5 || DOCK_BOLT.length - 1 - j < k;
            px(ctx, x + 6 + i, oy + 8 + j, lit ? '#f8d850' : '#6a5a20', 1, 1);
          }
        });
        px(ctx, x + 14, oy + 14 + (((time * 10) | 0) % 7), '#f8d850', 1, 1); // pulse down the cable
      } else if (obj.active) {
        px(ctx, x + 7, oy + 10, '#5ad0c0', 2, 1); // idle readout
      }
      break;
    }
    case 'drone_pad': {
      // flat pad: x, y is the tile's top-left
      if (!obj.active) break;
      if (obj.charging) {
        // lights chase round the corners; the ring brightens in a sweep
        const k = ((time * 5) | 0) % 4;
        PAD_CORNERS.forEach(([cx, cy], i) => px(ctx, x + cx, y + cy, i === k ? '#f8d850' : '#8a7a30', 1, 1));
        const a = time * 4;
        for (let j = 0; j < 3; j++) {
          const ang = a + j * 0.35;
          px(ctx, x + Math.round(7.5 + Math.cos(ang) * 5.2), y + Math.round(7.5 + Math.sin(ang) * 5.2), '#b0f8ea', 1, 1);
        }
      } else {
        for (const [cx, cy] of PAD_CORNERS) px(ctx, x + cx, y + cy, (obj.docked | 0) > 0 ? LED_GREEN : '#3fa04e', 1, 1);
        // empty pad waiting for its drone: slow beacon on the top-left light
        if (!((obj.docked | 0) > 0) && ((time * 1.5) | 0) % 2) px(ctx, x + 1, y + 1, '#c8ffd0', 1, 1);
      }
      break;
    }
    case 'ground_station':
      drawGroundStationOverlay(ctx, obj, x, y, time);
      break;
    case 'telescope':
      drawTelescopeOverlay(ctx, obj, x, y, time);
      break;
    case 'conveyor':
    case 'sorter':
      drawBeltOverlay(ctx, obj, x, y, time);
      break;
    case 'robot_arm':
      drawArmOverlay(ctx, obj, x, y, time);
      break;
    case 'juice_press':
    case 'dehydrator':
    case 'seed_mill':
    case 'arc_furnace':
      drawMachineOverlay(ctx, obj, x, y, time);
      drawMachineWear(ctx, obj, x, y, time); // T7: worn below 50%
      break;
    default:
      break;
  }
}

// ------------------------------------------------------------------ T7 research desk (2×1, furniture)
const BLUEPRINT = ['#1f3f72', '#2a5592', '#3a6aaa', '#cfe0f4'];
const DESK_BRASS = ['#6e5420', '#9c7a30', '#c8a040', '#ead27a'];
function research_desk(variant, season) {
  const c = paint(32, 22, (ctx) => {
    // legs (back pair peeks between the front ones)
    for (const lx of [2, 28]) px(ctx, lx, 13, WOODR[0], 2, 8), px(ctx, lx, 13, WOODR[1], 1, 8);
    for (const lx of [5, 25]) px(ctx, lx, 12, WOODR[0], 1, 5);
    px(ctx, 4, 18, WOODR[1], 24, 1); // foot rail
    // drawer block on the right
    px(ctx, 19, 12, WOODR[1], 9, 5);
    px(ctx, 19, 12, WOODR[2], 9, 1);
    px(ctx, 22, 14, DESK_BRASS[2], 3, 1);
    // desk top (3/4 view) + front edge
    px(ctx, 1, 8, WOODR[3], 30, 3);
    px(ctx, 1, 8, WOODR[4], 30, 1);
    px(ctx, 1, 11, WOODR[2], 30, 1);
    px(ctx, 1, 12, WOODR[1], 30, 1);
    px(ctx, 1, 8, WOODR[2], 1, 4);
    // tilted drafting board (left), leaning back on two struts
    px(ctx, 4, 7, WOODR[0], 1, 2), px(ctx, 15, 7, WOODR[0], 1, 2);
    for (let y = 0; y < 8; y++) {
      const x0 = 3 + Math.floor((7 - y) / 4);
      const w = 14 - Math.floor((7 - y) / 4) * 2 + 0;
      px(ctx, x0, y, WOODR[3], w, 1);
    }
    px(ctx, 3, 7, WOODR[1], 14, 1); // board's front lip
    // blueprint sheet with a gear and a few lines
    for (let y = 1; y < 7; y++) {
      const x0 = 4 + Math.floor((7 - y) / 4);
      const w = 12 - Math.floor((7 - y) / 4) * 2;
      px(ctx, x0, y, y < 3 ? BLUEPRINT[2] : BLUEPRINT[1], w, 1);
    }
    const gx = 8;
    const gy = 4;
    for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, -2], [2, 0], [0, 2], [-2, 0]]) px(ctx, gx + dx, gy + dy, BLUEPRINT[3]);
    px(ctx, gx, gy, BLUEPRINT[0]);
    px(ctx, 11, 2, BLUEPRINT[3], 3, 1);
    px(ctx, 11, 4, BLUEPRINT[3], 2, 1);
    px(ctx, 11, 6, BLUEPRINT[3], 3, 1);
    px(ctx, 13, 3, BLUEPRINT[3], 1, 3);
    // ruler and compass on the desk
    px(ctx, 17, 10, '#e8d8a8', 8, 1);
    for (let i = 0; i < 4; i++) px(ctx, 18 + i * 2, 10, '#9c8a5a');
    px(ctx, 19, 8, '#3a3e46'), px(ctx, 18, 9, '#5a606a'), px(ctx, 20, 9, '#5a606a');
    // rolled plans
    px(ctx, 26, 9, '#e8eef6', 4, 2);
    px(ctx, 26, 10, '#b8c4d4', 4, 1);
    px(ctx, 29, 9, BLUEPRINT[2], 1, 2);
    // desk lamp: base, jointed arm, brass shade with a warm bulb
    px(ctx, 22, 8, '#3a3e46', 3, 1);
    px(ctx, 23, 4, '#5a606a', 1, 4);
    px(ctx, 22, 3, '#5a606a', 1, 1);
    px(ctx, 21, 2, '#5a606a', 1, 1);
    px(ctx, 18, 1, DESK_BRASS[2], 4, 2);
    px(ctx, 18, 1, DESK_BRASS[3], 4, 1);
    px(ctx, 17, 2, DESK_BRASS[1], 1, 1);
    px(ctx, 19, 3, '#fff0b0', 2, 1);
  });
  return finish(c, 0, -6, { x: 16, y: 15, rx: 14, ry: 2 });
}

// ------------------------------------------------------------------ T7 wear overlays
/** Solar panel dust: a film plus speckles, none at cond >= 0.95. (x, y) = footprint top-left. */
function drawPanelDust(ctx, obj, x, y) {
  const cond = obj.cond;
  if (!(Number.isFinite(cond) && cond < 0.95)) return;
  const d = Math.min(1, (0.95 - Math.max(0, cond)) / 0.95);
  const X = x - 2; // canvas origin (ox -2, oy -10); glass = canvas x 2..17, y 3..12
  const Y = y - 10;
  px(ctx, X + 2, Y + 3, `rgba(168,146,104,${(0.08 + 0.3 * d).toFixed(3)})`, 16, 10);
  const sx = (obj.tx || 0) * 19;
  const sy = (obj.ty || 0) * 7;
  for (let cy = 3; cy < 13; cy++) {
    for (let cx = 2; cx < 18; cx++) {
      const h = hash2(cx + sx, cy + sy, 77);
      if (h < d * 0.32) px(ctx, X + cx, Y + cy, h < d * 0.12 ? '#8c7a58' : '#a8946c');
    }
  }
  // grime collects along the bottom edge of the frame
  if (d > 0.3) px(ctx, X + 2, Y + 12, `rgba(120,98,64,${(0.5 * d).toFixed(3)})`, 16, 1);
  if (d > 0.6) px(ctx, X + 12 + ((obj.tx || 0) % 3), Y + 5, '#eeeae0', 2, 1), px(ctx, X + 13 + ((obj.tx || 0) % 3), Y + 6, '#d8d2c4'); // a bird visited
}

const machineBase = new Map();
const LAMP_AT = { juice_press: [2, 4], dehydrator: [2, 4], seed_mill: [2, 6], arc_furnace: [13, 7] };
/** Machines below 50% condition: grime, a blinking amber service lamp, the odd smoke wisp. */
function drawMachineWear(ctx, obj, x, y, time) {
  const w = wearLevel(obj.cond);
  if (!w) return;
  let base = machineBase.get(obj.type);
  if (!base) machineBase.set(obj.type, (base = MAKERS[obj.type](0, 'spring')));
  const dx = x + base.ox;
  const dy = y + base.oy;
  drawWearMarks(ctx, base.canvas, dx, dy, obj.cond, time, seedOf(`${obj.tx},${obj.ty}`), { grime: true, spark: false });
  // service lamp: dark housing, amber blink
  const [lx, ly] = LAMP_AT[obj.type] || [2, 4];
  px(ctx, dx + lx - 1, dy + ly - 1, '#1e2024', 3, 3);
  const on = ((time * 1.6) | 0) % 2 === 0;
  px(ctx, dx + lx, dy + ly, on ? LED_AMBER : '#5a4420');
  if (on) px(ctx, dx + lx, dy + ly - 1, 'rgba(255,200,90,0.55)');
  // a thin smoke wisp every few seconds
  const per = 5 + ((obj.tx || 0) % 3);
  const ph = (time + (obj.tx || 0) * 0.9 + (obj.ty || 0) * 0.4) % per;
  if (ph < 1.8) {
    const k = ph / 1.8;
    const sx0 = dx + 8 + ((obj.tx || 0) % 2 ? 2 : -2);
    for (let i = 0; i < 4; i++) {
      const yy = dy - 1 - Math.round(k * 7) - i * 2;
      const xx = sx0 + Math.round(Math.sin(time * 2.2 + i) * 1.2);
      const a = (0.5 * (1 - k) * (1 - i * 0.2)).toFixed(3);
      px(ctx, xx, yy, `rgba(120,120,124,${a})`);
    }
  }
}

// ------------------------------------------------------------------ T6 space (Skyward Orbital, Larkspur Optics)
// The ground station's dish pose is baked into the sprite, cached in 9 buckets of obj.az while obj.tracking
// (bucket 4 = parked, pointing at the zenith). The overlay adds the status LED and the radio pulses.
const GS_DISH_C = { x: 10, y: 10 }; // dish pivot inside the 20x36 canvas
const GS_STEEL = ['#3a404a', '#5a626e', '#8a939e', '#bcc4cc', '#e8ecf0'];
const GS_FACE = ['#9aa4ae', '#c4ccd4', '#e2e7ec', '#f6f8fa'];
/** Dish facing angle (radians, screen space) for a bucket 0..8: low left -> zenith -> low right. */
function dishAngle(bucket) {
  const t = Math.max(0, Math.min(8, bucket)) / 8;
  return -Math.PI + 0.35 + t * (Math.PI - 0.7);
}
function gsBucket(obj) {
  if (!obj?.tracking) return 4;
  const az = Number.isFinite(obj.az) ? Math.max(0, Math.min(1, obj.az)) : 0.5;
  return Math.round(az * 8);
}

function ground_station(bucket, season) {
  const c = paint(20, 36, (ctx) => {
    // concrete footing + base plate
    px(ctx, 3, 33, '#7d7672', 14, 3);
    px(ctx, 3, 33, '#9c9590', 14, 1);
    px(ctx, 3, 35, '#5e5854', 14, 1);
    // equipment cabinet (radio + computer), right of the mast
    px(ctx, 12, 24, '#d8dce2', 6, 9);
    px(ctx, 12, 24, '#f2f4f6', 6, 1);
    px(ctx, 17, 24, '#a8aeb8', 1, 9);
    px(ctx, 12, 32, '#8a909a', 6, 1);
    for (let y = 26; y < 31; y += 2) px(ctx, 13, y, '#a8aeb8', 3, 1); // vents
    px(ctx, 16, 26, LED_OFF, 1, 1); // status LED (lit by the overlay)
    px(ctx, 13, 23, '#3a404a', 1, 1); // cable gland
    // mast (2px, lit left edge) with a bracing collar
    px(ctx, 9, 13, GS_STEEL[2], 2, 21);
    px(ctx, 9, 13, GS_STEEL[3], 1, 21);
    px(ctx, 8, 26, GS_STEEL[1], 4, 2);
    px(ctx, 8, 26, GS_STEEL[2], 4, 1);
    px(ctx, 11, 22, '#3a404a', 1, 4); // cable down the mast
    px(ctx, 11, 25, '#3a404a', 1, 1);
    // rotator head
    px(ctx, 8, 11, GS_STEEL[1], 4, 3);
    px(ctx, 8, 11, GS_STEEL[2], 4, 1);
    // the dish
    const th = dishAngle(bucket);
    const fx = Math.cos(th), fy = Math.sin(th); // facing
    const rx = -fy, ry = fx; // rim axis
    const C = GS_DISH_C;
    const R = 7.5;
    for (let y = 0; y < 22; y++) {
      for (let x = 0; x < 20; x++) {
        const dx = x + 0.5 - C.x, dy = y + 0.5 - C.y;
        const u = dx * rx + dy * ry;
        const v = dx * fx + dy * fy;
        if (Math.abs(u) > R) continue;
        const surf = 2.6 * (u / R) ** 2 - 2.6; // parabola: centre at the back, rim at 0
        if (v >= surf - 1.1 && v < surf + 0.2) {
          // back shell, lit from the top-left
          const lit = -(rx * 0.6 + ry * 0.8) * (u / R) - fy * 0.3;
          px(ctx, x, y, GS_STEEL[lit > 0.35 ? 3 : lit > -0.05 ? 2 : lit > -0.4 ? 1 : 0]);
        } else if (v >= surf + 0.2 && v <= 0.4 && fy < 0.2) {
          // inside of the bowl, visible when the dish looks up or to the side
          const k = (u / R) * (rx < 0 ? -1 : 1);
          px(ctx, x, y, GS_FACE[k < -0.45 ? 0 : k < 0 ? 1 : k < 0.5 ? 2 : 3]);
        }
      }
    }
    // feed struts + horn at the focus
    const hx = C.x + fx * 4.8, hy = C.y + fy * 4.8;
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        const ax = C.x + rx * side * 5.5 * (1 - t) + (hx - C.x) * t;
        const ay = C.y + ry * side * 5.5 * (1 - t) + (hy - C.y) * t;
        px(ctx, ax, ay, GS_STEEL[1]);
      }
    }
    px(ctx, hx - 1, hy - 1, '#3a404a', 2, 2);
    px(ctx, hx - 1, hy - 1, '#c8961a', 1, 1);
    if (season === 'winter') {
      px(ctx, 12, 23, SNOW[2], 6, 1);
      px(ctx, 3, 32, SNOW[1], 3, 1);
    }
  });
  return finish(c, -2, -20, { x: 8, y: 15, rx: 6, ry: 1 });
}

/** Larkspur Optics refractor on a tripod with a step stool; tube raised steeply while observing. */
function telescope(observing, season) {
  const c = paint(16, 26, (ctx) => {
    const LEG = ['#3a3430', '#5a504a', '#7a6e64'];
    // tripod legs
    for (let i = 0; i < 12; i++) {
      px(ctx, 7 - Math.round(i * 0.42), 13 + i, LEG[1]);
      px(ctx, 8 + Math.round(i * 0.42), 13 + i, LEG[0]);
    }
    for (let i = 0; i < 10; i++) px(ctx, 8, 14 + i, LEG[2]);
    px(ctx, 6, 18, LEG[1], 5, 1); // accessory tray
    px(ctx, 6, 18, LEG[2], 5, 1);
    px(ctx, 7, 17, '#c8c0b0', 1, 1), px(ctx, 9, 17, '#8a929c', 1, 1); // eyepieces in the tray
    // mount head
    px(ctx, 6, 11, '#2e3238', 4, 3);
    px(ctx, 6, 11, '#4a5058', 4, 1);
    // tube: white with a dark dew shield, from the eyepiece end (low) to the objective (high)
    const [x0, y0, x1, y1] = observing ? [5, 13, 9, 1] : [2, 13, 14, 5];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      const shield = i > n - 3;
      px(ctx, x, y, shield ? '#2a2e34' : '#e8ecf0', 2, 2);
      px(ctx, x, y, shield ? '#4a5058' : '#ffffff', 1, 1);
      if (!shield) px(ctx, x + 1, y + 1, '#b8c0c8', 1, 1);
    }
    px(ctx, x0 - 1, y0 + 1, '#2a2e34', 2, 2); // eyepiece + diagonal
    px(ctx, x0 - 1, y0 + 1, '#5a606a', 1, 1);
    // finder scope
    const mx = Math.round((x0 + x1) / 2), my = Math.round((y0 + y1) / 2);
    px(ctx, mx - 1, my - 1, '#5a606a', 1, 1);
    px(ctx, mx, my - 1, '#9c3a30', 1, 1); // little red finder dot (blinks in the overlay while observing)
    // step stool
    px(ctx, 11, 21, '#8a5a34', 4, 1);
    px(ctx, 11, 21, '#b07a4c', 4, 1);
    px(ctx, 11, 22, '#553420', 1, 3), px(ctx, 14, 22, '#553420', 1, 3);
    if (season === 'winter') px(ctx, 11, 20, SNOW[2], 4, 1), px(ctx, 6, 10, SNOW[2], 4, 1);
  });
  return finish(c, 0, -10, { x: 8, y: 14, rx: 6, ry: 1 });
}

/** Status LED and the radio pulses of the ground station. x, y = footprint top-left on screen. */
function drawGroundStationOverlay(ctx, obj, x, y, time) {
  const ox = x - 2, oy = y - 20;
  if (!obj.active) return;
  if (obj.tracking) {
    px(ctx, ox + 16, oy + 26, ((time * 6) | 0) % 2 ? LED_AMBER : '#8a6020', 1, 1); // transmitting
    const th = dishAngle(gsBucket(obj));
    const fx = Math.cos(th), fy = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const ph = (time * 1.6 + k / 3) % 1;
      const d = 6 + ph * 10;
      const a = (0.7 * (1 - ph)).toFixed(3);
      const cx = ox + GS_DISH_C.x + fx * d, cy = oy + GS_DISH_C.y + fy * d;
      const rx = -fy, ry = fx;
      for (let j = -2; j <= 2; j++) px(ctx, cx + rx * j * (0.8 + ph), cy + ry * j * (0.8 + ph), `rgba(150,230,255,${a})`);
    }
  } else {
    px(ctx, ox + 16, oy + 26, ((time * 0.8) | 0) % 2 ? LED_GREEN : '#2e6a38', 1, 1); // idle heartbeat
  }
}

function drawTelescopeOverlay(ctx, obj, x, y, time) {
  if (!obj.observing) return;
  const oy = y - 10;
  // red finder dot breathing (observers keep their lights red)
  const a = (0.55 + Math.sin(time * 3) * 0.35).toFixed(3);
  px(ctx, x + 7, oy + 6, `rgba(255,80,60,${a})`, 1, 1);
}

// ------------------------------------------------------------------ registry
const MAKERS = {
  tree_oak: oak, tree_birch: birch, tree_pine: pine, bush, rock, boulder, stump, weeds, log, reeds,
  sign, mailbox, lamp, bench, fountain, well, noticeboard, barrel, crate, flowerpot, haybale, shippingbin,
  chest, scarecrow, torch, sprinkler, stone_path,
  solar_panel, battery_bank, hybrid_inverter, grid_meter, energy_monitor, electric_lamp,
  smart_hub, irrigation_pump, smart_sprinkler, soil_sensor, light_sensor, motion_sensor, weather_station,
  charging_dock, robot_crate, drone_pad,
  conveyor, sorter, robot_arm, juice_press, dehydrator, seed_mill, arc_furnace,
  research_desk,
  ground_station, telescope,
  trough, nest_box,
  ...TOWN_MAKERS,
  ...ARTISAN_MAKERS, // Phase 1: preserves jar, cheese press, whisking crock, spinning wheel (artisanSprites.js)
  ...SHORE_MAKERS, // Wendmouth Strand + Glimmer Dell: sea rocks, marram, rock pools, driftwood, the old hull, ... (shoreSprites.js)
  ...MODERN_MAKERS, // Phase 2: modern furniture, the bus shelter, the Co-op kiosk, the vending machine, bike racks (modernSprites.js)
  ...PASTURE_MAKERS, // Phase 3: the incubator (pastureSprites.js)
  ...FEST_MAKERS, // Phase 4: festival keepsakes and the kite table (festSprites.js)
  ...LEGEND_MAKERS, // Phase 4: mounts of the Old Ones, river finds (legendIcons.js)
  ...DEEP_MAKERS, // Phase 3: glowcaps, Moth Lamp, Wisp Bowl (deepSprites.js)
  ...NIGHT_MAKERS, // Phase 4: the fallen star, mushroom ring, river parcel, windfalls, frost ferns, tracks (nightSprites.js)
};

function fenceMask(obj, map) {
  if (!map.cache.fenceAt) {
    map.cache.fenceAt = new Set(map.objects.filter((o) => o.type === 'fence').map((o) => `${o.tx},${o.ty}`));
  }
  const s = map.cache.fenceAt;
  return (s.has(`${obj.tx - 1},${obj.ty}`) ? 1 : 0) | (s.has(`${obj.tx + 1},${obj.ty}`) ? 2 : 0) |
    (s.has(`${obj.tx},${obj.ty - 1}`) ? 4 : 0) | (s.has(`${obj.tx},${obj.ty + 1}`) ? 8 : 0);
}

export function getSprite(obj, map, season = 'spring') {
  let key;
  let make;
  if (obj.type === 'fence') {
    const mask = fenceMask(obj, map);
    key = `fence:${mask}:${season}`;
    make = () => fence(mask, season);
  } else if (obj.type === 'building') {
    // M7: the farmhouse exterior grows with obj.tier (0-3); tier 0 keeps the old key and art
    const tier = obj.variant === 'farmhouse' ? Math.max(0, Math.min(3, (obj.tier ?? obj.data?.tier) | 0)) : 0;
    key = tier ? `building:${obj.variant}:t${tier}:${season}` : `building:${obj.variant}:${season}`;
    make = () => buildingSprite(obj.variant, season, tier);
  } else if (obj.type === 'ground_station') {
    const b = gsBucket(obj);
    key = `ground_station:${b}:${season}`;
    make = () => ground_station(b, season);
  } else if (obj.type === 'telescope') {
    const o = !!obj.observing;
    key = `telescope:${o}:${season}`;
    make = () => telescope(o, season);
  } else if (obj.type === 'coop' || obj.type === 'barn') {
    const b = !!(obj.building ?? obj.data?.building);
    key = `${obj.type}:${b}:${season}`;
    make = () => (obj.type === 'coop' ? coop : barn)(obj.variant, season, b);
  } else if (obj.type === 'forage') {
    const item = obj.data?.item ?? obj.item;
    key = `forage:${item}`;
    make = () => forage(item);
  } else if (MINE_TYPES.has(obj.type)) {
    // M5: palette follows the mine floor's tier (0 outside the mines)
    const tier = Math.max(0, Math.min(2, map?.mine?.tier | 0));
    key = `${obj.type}:${mineKey(obj)}:${tier}:${obj.type === 'mine_entrance' ? season : ''}`;
    make = () => mineSprite(obj, tier, season);
  } else if (HOME_TYPES.has(obj.type)) {
    // M7: furniture (facings by obj.variant), fridge, display cases, donation desk, dig spots, greenhouse, shed
    key = `home:${obj.type}:${homeKey(obj, map, season)}`;
    make = () => homeSprite(obj, map, season);
  } else if (STORY_TYPES.has(obj.type)) {
    // M6: lanterns, restoration pairs, the keepers' gate and lodge props, festival decor, keepsakes
    key = `story:${obj.type}:${storyKey(obj, map, season)}${themeKey(map)}`; // Phase 4: a themed year has its own colours
    make = () => withThemeColors(map, () => storySprite(obj, map, season));
  } else if (QUILT_TYPES.has(obj.type)) {
    key = quiltKey(obj, season); // Phase 4: the rows sewn so far, from obj.quilt
    make = () => quiltSprite(obj, season);
  } else if (obj.type === 'fruit_tree') {
    // Phase 3: size and hanging fruit from obj.data
    key = fruitTreeKey(obj, season);
    make = () => fruitTreeSprite(obj, season, { canopy, trunk, branches });
  } else if (DIRECTIONAL_TYPES.has(obj.type)) {
    const dir = dirOf(obj);
    key = `${obj.type}:${dir}:${season}`;
    make = () => MAKERS[obj.type](dir, season);
  } else if (MAKERS[obj.type]) {
    key = `${obj.type}:${obj.variant}:${season}`;
    make = () => MAKERS[obj.type](obj.variant, season);
  } else {
    key = `furn:${obj.type}:${obj.variant}:${obj.fw}`;
    make = () => furnitureSprite(obj);
  }
  let s = cache.get(key);
  if (!s) {
    s = make();
    cache.set(key, s);
  }
  return s;
}

export function clearSpriteCache() {
  cache.clear();
}
