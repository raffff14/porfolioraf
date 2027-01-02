// M6 object sprites: the Wayfinder Lanterns (posts and the Great Lantern), the Restoration Ledger, journal pages,
// every restoration before/after pair, the keepers' gate and lodge props, festival decor for the Hollow Green and
// the placeable festival keepsakes (incl. prize ribbons). Same contract as sprites.js makers:
// → { canvas, ox, oy, shadow } relative to the footprint top-left.
// Lanterns stay a village mystery: iron, glass and flame only — nothing technological.
// Variants: lanterns follow obj.lit (or data.lit); wall_hook shows the tongs unless obj.empty / data.empty;
// stalls, bunting, pennants, tables, the toss stand and the bandstand take their colours from map.festival.
// Per-frame bits (flames, glass flicker, a fluttering page, bonfire sparks) are drawn by drawStoryOverlay.
import { paint, selOutline, blob } from './pixel.js';
import { hash2, valueNoise } from './noise.js';
import { shade } from './palette.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** A sprite whose footprint (fw×fh tiles) sits at (pad, top) inside the canvas. draw(ctx, X, Y, W, H). */
function mk(fw, fh, top, pad, draw, shadow = null) {
  const W = fw * 16 + pad * 2;
  const H = fh * 16 + top;
  const c = paint(W, H, (ctx) => draw(ctx, pad, top, W, H));
  selOutline(c);
  return { canvas: c, ox: -pad, oy: -top, shadow };
}

const WOOD = ['#3e2818', '#5a3a22', '#7a5232', '#9c6e44', '#b88a58'];
const PALE = ['#6e5a44', '#8e7656', '#b09670', '#d2b892', '#ead6b0']; // weathered timber
const WHITE = ['#7a6a5a', '#a89a88', '#d8d0c4', '#ece6dc', '#fbf8f2']; // whitewashed rails
const STONE = ['#4e4844', '#6e6660', '#8e867e', '#aea69c', '#cac2b6'];
const IRON = ['#1a1d22', '#2a2e36', '#40464f', '#5e6670', '#848c96'];
const SNOW = ['#c9d6e4', '#e6eef4', '#f7fbfd'];
const LEAF = ['#2e5a2a', '#3f7a38', '#55964a', '#78b45e'];
const FLAME = ['#c8501e', '#f08a30', '#ffc860', '#fff0b0'];
const GLASS_LIT = ['#e8a03a', '#ffd36b', '#ffe9a0', '#fff8d8'];
const GLASS_DARK = ['#1c2430', '#26323e', '#3a4a5a', '#5a7088'];

/** Festival colours [main, trim, accent]. */
export const FESTIVAL_COLORS = {
  blossom_fair: ['#e27a9a', '#fbf2e8', '#f3d35b'],
  wend_derby: ['#3f7ec4', '#f4ead6', '#e8c050'],
  harvest_fair: ['#cf6f26', '#f2d270', '#8a3a2a'],
  frostfall: ['#3a62a0', '#eaf4fb', '#c8453c'],
  lantern_night: ['#5e3a86', '#f2c860', '#2a2a4a'],
  none: ['#a06c3f', '#f4ead6', '#5a8a4a'],
};
const festOf = (map) => (map && FESTIVAL_COLORS[map.festival] ? map.festival : 'none');

const flag = (obj, k) => obj?.[k] ?? obj?.data?.[k];
const isLit = (obj) => !!flag(obj, 'lit');

function flowerColors(season) {
  return season === 'summer' ? ['#f3d35b', '#f08a3c', '#e05a6a', '#fbf6ea'] : season === 'fall' ? ['#e0843a', '#c9533e', '#e8c050', '#a85a8a'] : ['#ee8fa8', '#f3d35b', '#fbf6ea', '#b48ae0', '#7ab0f0'];
}

/** Boards: rows of 4 px (vertical = boards run top-bottom). */
function planks(ctx, x, y, w, h, ramp, seed, vertical = false) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const a = vertical ? i : j;
      const b = vertical ? j : i;
      const row = Math.floor(a / 4);
      const la = a % 4;
      const off = Math.floor(hash2(row, 0, seed) * 12);
      let c = ramp[2 + (hash2(Math.floor((b + off) / 12), row, seed) < 0.5 ? 0 : 1)];
      if (la === 3) c = ramp[0];
      else if (la === 0) c = ramp[3];
      if ((b + off) % 12 === 0 && la !== 3) c = ramp[1];
      px(ctx, x + i, y + j, c);
    }
  }
}

/** Fieldstone wall/block area. */
function stones(ctx, x, y, w, h, seed, ramp = STONE) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const row = Math.floor(j / 4);
      const off = row % 2 ? 3 : 0;
      const bx = Math.floor((i + off) / 6);
      const lj = j % 4;
      const li = (i + off) % 6;
      const base = ramp[1 + Math.floor(hash2(bx, row, seed) * 3)];
      px(ctx, x + i, y + j, lj === 3 || li === 5 ? ramp[0] : lj === 0 ? shade(base, 0.12) : base);
    }
  }
}

function post(ctx, x, y, h, ramp = WOOD, w = 2) {
  px(ctx, x, y, ramp[1], w, h);
  px(ctx, x, y, ramp[3], 1, h);
  px(ctx, x, y, ramp[4], w, 1);
}

function snowCap(ctx, x, y, w) {
  px(ctx, x, y, SNOW[2], w, 1);
  px(ctx, x, y + 1, SNOW[1], w, 1);
}

function flowersOn(ctx, x, y, w, h, season, seed, density = 0.5) {
  if (season === 'winter') {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const r = hash2(i, j, seed);
      if (r < 0.35) px(ctx, x + i, y + j, r < 0.12 ? '#2e5a3a' : '#3f6e48'); // evergreen sprigs
      else if (r > 0.9) px(ctx, x + i, y + j, '#c8453c'); // berries
      else if (r > 0.78) px(ctx, x + i, y + j, SNOW[1]);
    }
    return;
  }
  const cols = flowerColors(season);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(ctx, x + i, y + j, LEAF[1 + Math.floor(hash2(i, j, seed + 1) * 3)]);
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    if (hash2(i, j, seed + 2) > density) continue;
    const c = cols[Math.floor(hash2(i, j, seed + 3) * cols.length)];
    px(ctx, x + i, y + j, c);
    if (hash2(i, j, seed + 4) < 0.5) px(ctx, x + i + 1, y + j, shade(c, -0.18));
    px(ctx, x + i, y + j + 1, shade(c, -0.3));
  }
}

// ------------------------------------------------------------------ lanterns
/** A lantern head (7×10, or 13×16 when big), top-left at (x, y). */
function lanternHead(ctx, x, y, lit, big = false) {
  const g = lit ? GLASS_LIT : GLASS_DARK;
  const w = big ? 13 : 7;
  const h = big ? 16 : 10;
  px(ctx, x + 1, y, IRON[2], w - 2, 1); // cap
  px(ctx, x, y + 1, IRON[1], w, 2);
  px(ctx, x + Math.floor(w / 2), y - 1, IRON[2], 1, 1); // ring
  px(ctx, x, y + 3, IRON[1], w, h - 4); // frame
  px(ctx, x + 1, y + 3, g[1], w - 2, h - 5); // glass
  px(ctx, x + 1, y + 3, g[2], 1, h - 5);
  if (big) {
    px(ctx, x + Math.floor(w / 2), y + 3, IRON[1], 1, h - 5); // mullions
    px(ctx, x + 1, y + 3 + Math.floor((h - 5) / 2), IRON[1], w - 2, 1);
  }
  if (lit) {
    const cx = x + Math.floor(w / 2);
    px(ctx, cx - (big ? 2 : 1), y + h - 5, g[0], big ? 5 : 3, 2); // wick cup glow
    px(ctx, cx, y + h - 7, g[3], 1, big ? 4 : 2); // flame core
  } else {
    px(ctx, x + w - 2, y + 4, g[3], 1, 1); // cold glint
    px(ctx, x + 2, y + h - 3, g[0], 1, 1);
  }
  px(ctx, x, y + h - 1, IRON[2], w, 1); // base rim
}

function lanternPost(lit, season) {
  return mk(1, 1, 30, 0, (ctx, X, Y) => {
    // cairn at the foot
    for (const [sx, sy, w, h, k] of [[3, 10, 5, 4, 2], [8, 10, 5, 4, 1], [5, 7, 6, 4, 3], [2, 12, 11, 3, 1]]) {
      px(ctx, X + sx, Y + sy, STONE[k], w, h);
      px(ctx, X + sx, Y + sy, STONE[k + 1], w, 1);
    }
    // iron shepherd's crook
    px(ctx, X + 5, Y - 26, IRON[1], 2, 34);
    px(ctx, X + 5, Y - 26, IRON[3], 1, 34);
    px(ctx, X + 6, Y - 29, IRON[1], 4, 2); // the curl
    px(ctx, X + 10, Y - 28, IRON[1], 2, 2);
    px(ctx, X + 11, Y - 26, IRON[1], 1, 2);
    px(ctx, X + 6, Y - 29, IRON[3], 4, 1);
    px(ctx, X + 4, Y - 18, IRON[2], 4, 1); // collar
    lanternHead(ctx, X + 8, Y - 23, lit);
    // a strip of old ribbon tied under the collar
    px(ctx, X + 7, Y - 17, lit ? '#c8453c' : '#7a4a44', 1, 3);
    if (season === 'winter') {
      snowCap(ctx, X + 6, Y - 30, 4);
      px(ctx, X + 9, Y - 24, SNOW[2], 5, 1);
      px(ctx, X + 4, Y + 7, SNOW[2], 8, 1);
    }
  }, { x: 8, y: 14, rx: 5, ry: 1 });
}

function greatLantern(lit, season) {
  return mk(2, 3, 42, 2, (ctx, X, Y) => {
    // stepped plinth (three courses) filling the footprint
    stones(ctx, X + 1, Y + 30, 30, 18, 2101);
    stones(ctx, X + 4, Y + 16, 24, 15, 2103);
    stones(ctx, X + 8, Y + 4, 16, 13, 2105);
    px(ctx, X + 1, Y + 30, STONE[4], 30, 1);
    px(ctx, X + 4, Y + 16, STONE[4], 24, 1);
    px(ctx, X + 8, Y + 4, STONE[4], 16, 1);
    // twelve notches cut along the lowest course, one per hill
    for (let i = 0; i < 12; i++) px(ctx, X + 3 + i * 2 + (i > 5 ? 2 : 0), Y + 40, lit ? '#e8a03a' : STONE[0], 1, 2);
    // the iron cage on top
    px(ctx, X + 10, Y - 2, IRON[1], 12, 6); // collar
    px(ctx, X + 10, Y - 2, IRON[3], 12, 1);
    lanternHead(ctx, X + 9, Y - 20, lit, true);
    // peaked cap and finial
    for (let k = 0; k < 6; k++) px(ctx, X + 10 + k, Y - 22 - k, IRON[1], 12 - k * 2, 1);
    px(ctx, X + 15, Y - 30, IRON[2], 2, 3);
    px(ctx, X + 14, Y - 33, IRON[3], 4, 1);
    px(ctx, X + 15, Y - 35, IRON[3], 2, 2);
    // side scrolls
    px(ctx, X + 6, Y - 10, IRON[1], 3, 1);
    px(ctx, X + 6, Y - 10, IRON[1], 1, 6);
    px(ctx, X + 23, Y - 10, IRON[1], 3, 1);
    px(ctx, X + 25, Y - 10, IRON[1], 1, 6);
    if (season === 'winter') {
      snowCap(ctx, X + 11, Y - 27, 10);
      px(ctx, X + 1, Y + 29, SNOW[2], 30, 1);
      px(ctx, X + 4, Y + 15, SNOW[2], 24, 1);
      px(ctx, X + 8, Y + 3, SNOW[2], 16, 1);
    } else {
      for (let i = 0; i < 30; i += 3) if (hash2(i, 1, 2107) < 0.45) px(ctx, X + 1 + i, Y + 45, LEAF[1 + (i % 2)], 2, 2); // grass at the foot
    }
  }, { x: 16, y: 46, rx: 15, ry: 2 });
}

// ------------------------------------------------------------------ story props
function ledger(season) {
  return mk(1, 1, 16, 0, (ctx, X, Y) => {
    post(ctx, X + 7, Y - 6, 18, WOOD, 3);
    px(ctx, X + 4, Y + 11, WOOD[1], 9, 3); // foot
    px(ctx, X + 4, Y + 11, WOOD[3], 9, 1);
    // slanted reading board
    for (let k = 0; k < 6; k++) px(ctx, X + 1, Y - 12 + k, WOOD[k < 1 ? 4 : 2], 15, 1);
    px(ctx, X + 1, Y - 6, WOOD[0], 15, 1);
    // the open ledger
    px(ctx, X + 2, Y - 14, '#f2e6c8', 6, 7);
    px(ctx, X + 9, Y - 14, '#ece0c0', 6, 7);
    px(ctx, X + 8, Y - 14, '#6a4a2e', 1, 7);
    for (let r = 0; r < 3; r++) {
      px(ctx, X + 3, Y - 12 + r * 2, '#8a7a68', 4, 1);
      px(ctx, X + 10, Y - 12 + r * 2, '#8a7a68', 3 + (r % 2), 1);
    }
    px(ctx, X + 11, Y - 7, '#c8453c', 1, 3); // ribbon marker
    px(ctx, X + 13, Y - 13, '#e8a03a', 1, 1); // a tiny lantern stamped in the corner
    if (season === 'winter') px(ctx, X + 1, Y - 15, SNOW[2], 15, 1);
  }, { x: 8, y: 14, rx: 5, ry: 1 });
}

function journalPage() {
  return mk(1, 1, 0, 0, (ctx, X, Y) => {
    px(ctx, X + 3, Y + 7, '#efe4c6', 9, 6); // paper scrap, curled
    px(ctx, X + 4, Y + 6, '#f6eed6', 7, 1);
    px(ctx, X + 3, Y + 12, '#cbbf9e', 9, 1);
    for (let r = 0; r < 2; r++) px(ctx, X + 5, Y + 8 + r * 2, '#7a6a58', 5 - r, 1);
    px(ctx, X + 11, Y + 7, '#d8cba8', 1, 2);
    px(ctx, X + 7, Y + 9, STONE[1], 5, 4); // pebble holding it down
    px(ctx, X + 8, Y + 8, STONE[3], 3, 1);
    px(ctx, X + 8, Y + 9, STONE[2], 3, 2);
  }, { x: 8, y: 13, rx: 5, ry: 1 });
}

// ------------------------------------------------------------------ restoration pairs
function flowerbed(bloom, season) {
  return mk(2, 1, 6, 0, (ctx, X, Y) => {
    stones(ctx, X + 1, Y - 2, 30, 16, 2201);
    px(ctx, X + 1, Y - 2, STONE[4], 30, 1);
    for (let j = 0; j < 9; j++) for (let i = 0; i < 26; i++) px(ctx, X + 3 + i, Y + 1 + j, ['#5a3e2a', '#4a3222', '#6a4a32'][Math.floor(hash2(i, j, 2203) * 3)]);
    if (bloom) {
      flowersOn(ctx, X + 3, Y - 4, 26, 12, season, 2205, 0.45);
      if (season === 'winter') px(ctx, X + 1, Y - 3, SNOW[2], 30, 1);
    } else {
      // dry stalks, a weed, a cracked kerb stone
      for (const [i, h] of [[5, 4], [9, 3], [15, 5], [21, 3], [25, 4]]) px(ctx, X + 3 + i, Y + 5 - h, '#8a7a4a', 1, h);
      px(ctx, X + 11, Y + 3, '#6a7a3a', 3, 2);
      px(ctx, X + 20, Y - 2, '#2a2420', 1, 4);
      if (season === 'winter') for (let i = 0; i < 26; i += 2) px(ctx, X + 3 + i, Y + 1 + (i % 3), SNOW[1], 2, 1);
    }
  }, { x: 16, y: 14, rx: 15, ry: 2 });
}

function jetty(broken, season) {
  // seen from above: a plank deck running left-right over the water, its boards laid across, piles below the
  // front edge standing in the river; the broken one has gaps, a sagging end and a board adrift
  return mk(3, 2, 2, 1, (ctx, X, Y) => {
    const deckTop = Y + 2;
    const deckBot = Y + 22;
    for (const i of [3, 22, 41]) { // piles under the front edge, down into the water
      if (broken && i === 41) continue;
      px(ctx, X + i, deckBot, WOOD[1], 4, 8);
      px(ctx, X + i, deckBot, WOOD[0], 4, 1);
      px(ctx, X + i, deckBot + 7, '#5a7a8a', 4, 1); // waterline ring
    }
    for (let i = 0; i < 46; i++) {
      const board = Math.floor(i / 4);
      const li = i % 4;
      if (broken && (board === 6 || (board >= 9 && hash2(board, 0, 2301) < 0.7))) continue;
      const sag = broken && board >= 8 ? 2 : 0;
      for (let j = deckTop + sag; j < deckBot + sag; j++) {
        if (broken && board === 7 && j > deckTop + 12) continue;
        let c = li === 3 ? WOOD[1] : WOOD[3 + (hash2(board, (j - deckTop) >> 2, 2303) < 0.4 ? 1 : 0)];
        if (li === 0) c = shade(c, 0.06);
        if ((j - deckTop) % 9 === 4 && li === 1) c = '#3a2a20'; // nail heads
        px(ctx, X + 1 + i, j, c);
      }
      px(ctx, X + 1 + i, deckBot + sag, WOOD[0], 1, 2); // deck edge
    }
    // stringers showing at the open end
    px(ctx, X + 1, deckTop + 3, WOOD[1], 46, 1);
    px(ctx, X + 1, deckBot - 4, WOOD[1], 46, 1);
    for (let i = 0; i < 46; i += 4) if (!broken || hash2(Math.floor(i / 4), 0, 2301) >= 0.7 || i < 24) px(ctx, X + 1 + i, deckTop + 3, WOOD[2], 3, 1);
    if (broken) {
      for (let k = 0; k < 12; k++) px(ctx, X + 30 + k, Y + 26 + Math.floor(k / 4), WOOD[3], 1, 3); // a board adrift
      px(ctx, X + 30, Y + 26, WOOD[1], 1, 3);
    } else {
      px(ctx, X + 40, deckTop + 6, WOOD[1], 4, 5); // bollard
      px(ctx, X + 40, deckTop + 6, WOOD[4], 4, 1);
      for (const [i, j] of [[32, 12], [33, 11], [34, 11], [35, 12], [35, 13], [34, 14], [33, 14], [32, 13]]) px(ctx, X + i, deckTop + j, '#c8a868'); // rope coil
      px(ctx, X + 33, deckTop + 12, '#9a7a48', 2, 2);
    }
    if (season === 'winter') for (let i = 0; i < 46; i += 3) if (!broken || hash2(i, 5, 2305) < 0.5) px(ctx, X + 1 + i, deckTop + 1 + (i % 2), SNOW[2], 2, 1);
  });
}

function rowboat(season) {
  return mk(2, 1, 4, 1, (ctx, X, Y) => {
    for (let j = 0; j < 14; j++) {
      const t = Math.abs(j - 6.5) / 7;
      const inset = Math.round(t * t * 6);
      for (let i = 1 + inset; i < 31 - inset; i++) {
        const edge = i === 1 + inset || i === 30 - inset || j === 0 || j === 13;
        px(ctx, X + i, Y - 2 + j, edge ? WOOD[1] : j < 3 || j > 10 ? '#3e6a8a' : WOOD[2 + ((i >> 2) % 2)]);
      }
    }
    px(ctx, X + 8, Y + 2, WOOD[4], 2, 6); // thwarts
    px(ctx, X + 20, Y + 2, WOOD[4], 2, 6);
    for (let k = 0; k < 20; k++) px(ctx, X + 6 + k, Y + 6 + (k > 9 ? 1 : 0), WOOD[3]); // oars resting across
    px(ctx, X + 25, Y + 6, WOOD[4], 4, 3);
    px(ctx, X + 1, Y - 3, '#c8a868', 3, 1); // painter rope
    if (season === 'winter') px(ctx, X + 6, Y - 2, SNOW[2], 20, 1);
  }, { x: 16, y: 13, rx: 15, ry: 2 });
}

function footbridge(season) {
  return mk(3, 1, 8, 0, (ctx, X, Y) => {
    planks(ctx, X, Y + 2, 48, 11, WOOD, 2401, true); // boards across, spanning left-right
    for (const ry of [-6, 11]) {
      px(ctx, X, Y + ry, WOOD[1], 48, 2);
      px(ctx, X, Y + ry, WOOD[4], 48, 1);
    }
    for (const i of [0, 15, 31, 46]) {
      px(ctx, X + i, Y - 6, WOOD[1], 2, 9);
      px(ctx, X + i, Y - 6, WOOD[3], 1, 9);
      px(ctx, X + i, Y + 11, WOOD[1], 2, 4);
    }
    if (season === 'winter') px(ctx, X, Y - 7, SNOW[2], 48, 1);
  }, { x: 24, y: 15, rx: 22, ry: 1 });
}

function brambles(season) {
  return mk(1, 1, 10, 1, (ctx, X, Y) => {
    const winter = season === 'winter';
    blob(ctx, X + 8, Y + 6, 7, 7, winter ? ['#3a2a24', '#4a3a30', '#5e4a3a', '#6e5a48'] : ['#1e3a22', '#2e5230', '#3e6a3a', '#567e44'], 2501);
    for (let k = 0; k < 4; k++) { // thorny canes arching over
      const a = hash2(k, 0, 2503);
      for (let s = 0; s < 10; s++) {
        const x = X + 2 + k * 3 + Math.round(Math.sin(s / 3 + a * 6) * 2);
        const y = Y - 6 + s * 1.5;
        px(ctx, x, y, '#5a3a2a');
        if (s % 3 === 1) px(ctx, x + 1, y, '#c8b890'); // thorn
      }
    }
    if (season === 'summer' || season === 'fall') for (const [i, j] of [[4, 2], [10, 5], [7, 9], [12, 1]]) px(ctx, X + i, Y + j, season === 'fall' ? '#3a2240' : '#c8304a');
    if (season === 'spring') for (const [i, j] of [[5, 1], [11, 4]]) px(ctx, X + i, Y + j, '#f6eef0');
    if (winter) px(ctx, X + 3, Y - 2, SNOW[2], 10, 1);
  }, { x: 8, y: 14, rx: 7, ry: 2 });
}

function deadfall(season) {
  return mk(2, 1, 12, 0, (ctx, X, Y) => {
    for (let i = 0; i < 30; i++) { // split trunk lying across
      const y = Y + 2 - Math.round(i * 0.12);
      px(ctx, X + 1 + i, y, WOOD[2], 1, 8);
      px(ctx, X + 1 + i, y, WOOD[3], 1, 2);
      px(ctx, X + 1 + i, y + 7, WOOD[0], 1, 1);
      if (i % 6 === 3) px(ctx, X + 1 + i, y + 3, WOOD[1], 1, 3);
    }
    px(ctx, X + 28, Y - 2, '#c8a070', 3, 7); // pale broken end
    px(ctx, X + 29, Y - 1, '#a07a4a', 1, 5);
    for (const [x0, y0, dx, n] of [[3, -8, 1, 11], [20, -10, -1, 12], [12, -9, 1, 9]]) { // crossed branches
      for (let k = 0; k < n; k++) px(ctx, X + x0 + dx * k, Y + y0 + k, WOOD[1], 2, 1);
    }
    for (let i = 2; i < 28; i += 2) if (hash2(i, 0, 2601) < 0.5) px(ctx, X + i, Y + 1 - Math.round(i * 0.12), season === 'winter' ? SNOW[2] : '#6a8a3a', 2, 1);
  }, { x: 16, y: 13, rx: 15, ry: 2 });
}

function bandstand(ruin, season, fest) {
  const F = FESTIVAL_COLORS[fest];
  return mk(4, 3, ruin ? 20 : 48, 1, (ctx, X, Y) => {
    stones(ctx, X + 1, Y + 34, 62, 12, 2701); // platform front face
    px(ctx, X + 1, Y + 34, STONE[4], 62, 1);
    planks(ctx, X + 2, Y + 8, 60, 26, ruin ? PALE : WOOD, 2703); // deck
    for (let k = 0; k < 3; k++) px(ctx, X + 24 - k * 2, Y + 38 + k * 3, STONE[3 - (k % 2)], 16 + k * 4, 3); // steps
    if (ruin) {
      post(ctx, X + 4, Y - 14, 22, PALE); // two posts standing, two snapped
      post(ctx, X + 58, Y + 14, 18, PALE);
      post(ctx, X + 58, Y - 6, 12, PALE);
      px(ctx, X + 4, Y + 24, PALE[1], 2, 5);
      for (let k = 0; k < 18; k++) px(ctx, X + 14 + k, Y + 14 + Math.floor(k / 4), WOOD[2], 1, 3); // fallen roof boards
      for (let k = 0; k < 12; k++) px(ctx, X + 34 + k, Y + 26 - Math.floor(k / 3), WOOD[1], 1, 3);
      px(ctx, X + 42, Y + 12, '#1e1814', 8, 5); // hole in the deck
      for (const [i, j] of [[10, 30], [30, 10], [50, 20], [22, 32]]) px(ctx, X + i, Y + j, season === 'winter' ? SNOW[2] : '#5a8a3a', 2, 3);
      if (season === 'winter') for (let i = 2; i < 62; i += 3) px(ctx, X + i, Y + 8 + (i % 4), SNOW[2], 2, 1);
      return;
    }
    for (const [i, j] of [[4, 4], [58, 4], [4, 30], [58, 30]]) post(ctx, X + i, Y + j - 30, 34, WOOD);
    for (let i = 4; i < 60; i++) if (i < 24 || i > 40) px(ctx, X + i, Y + 30, WOOD[3], 1, 1), px(ctx, X + i, Y + 31, WOOD[1], 1, 1); // front rail
    for (let y = 0; y < 18; y++) { // striped roof
      const inset = Math.round((18 - y) * 1.6);
      for (let x = inset; x < 64 - inset; x++) {
        const stripe = ((Math.floor((x - 32) / 6) % 2) + 2) % 2 === 0;
        let c = stripe ? F[0] : F[1];
        if (y === 17) c = shade(F[0], -0.4);
        else if (x === inset || x === 63 - inset) c = shade(c, -0.25);
        px(ctx, X + x, Y - 44 + y + 4, c);
      }
    }
    px(ctx, X + 30, Y - 45, WOOD[1], 4, 5); // finial
    px(ctx, X + 31, Y - 46, F[2], 2, 1);
    for (let i = 6; i < 58; i++) { // bunting swag along the front
      const sag = Math.round(Math.sin(((i - 6) / 52) * Math.PI) * 4);
      px(ctx, X + i, Y - 24 + sag, '#5a4a3a');
      if (i % 6 === 0) {
        const c = [F[0], F[2], F[1]][(i / 6) % 3];
        px(ctx, X + i, Y - 23 + sag, c, 3, 2);
        px(ctx, X + i + 1, Y - 21 + sag, c);
      }
    }
    if (season === 'winter') for (let x = 6; x < 58; x++) px(ctx, X + x, Y - 40 + Math.round(Math.abs(x - 32) * 0.4), SNOW[2], 1, 2);
  }, { x: 32, y: 46, rx: 31, ry: 2 });
}

function showPen(broken, season) {
  const R = broken ? PALE : WHITE;
  return mk(5, 3, 12, 1, (ctx, X, Y) => {
    for (let j = 6; j < 44; j++) for (let i = 4; i < 76; i++) if (hash2(i, j, 2801) < (broken ? 0.18 : 0.5)) px(ctx, X + i, Y + j, ['#c8a860', '#d8bc70', '#b09048'][Math.floor(hash2(i, j, 2803) * 3)]); // straw
    const postAt = (i, j, lean = 0) => {
      for (let k = 0; k < 14; k++) px(ctx, X + i + Math.round((lean * k) / 14), Y + j - 10 + k, k === 0 ? R[4] : R[1 + (k % 2)], 2, 1);
    };
    const rail = (x0, x1, j) => { px(ctx, X + x0, Y + j, R[3], x1 - x0, 1); px(ctx, X + x0, Y + j + 1, R[1], x1 - x0, 1); };
    for (const j of [-4, 0]) { // back rails
      if (broken) { rail(2, 30, j); rail(46, 78, j + (j === 0 ? 2 : 0)); } else rail(2, 78, j);
    }
    for (const i of [2, 76]) for (let j = -6; j < 42; j += 1) if (!broken || hash2(i, j >> 3, 2805) < 0.7) px(ctx, X + i, Y + j, j % 5 === 0 ? R[3] : R[1], 2, 1); // sides
    for (const j of [36, 40]) { // front rails with a gate gap
      if (broken) { rail(2, 18, j); rail(56, 78, j + 1); } else { rail(2, 32, j); rail(48, 78, j); }
    }
    [[2, 4], [26, 4], [52, 4], [76, 4], [2, 46], [32, 46], [48, 46], [76, 46]].forEach(([i, j], n) => postAt(i, j, broken && n % 3 === 1 ? 3 : 0));
    if (broken) {
      for (let k = 0; k < 16; k++) px(ctx, X + 20 + k, Y + 42 - Math.floor(k / 4), R[2], 1, 1); // a rail fallen in the grass
      px(ctx, X + 60, Y + 20, '#6a5a3a', 6, 3); // trampled straw heap
    } else {
      for (let k = 0; k < 10; k++) px(ctx, X + 33 + Math.floor(k / 2), Y + 36 + k, R[2], 1, 1); // gate swung open
      post(ctx, X + 70, Y + 22, 14, WOOD); // ribbon post
      px(ctx, X + 69, Y + 20, '#3f7ec4', 4, 4);
      px(ctx, X + 70, Y + 21, '#e8c050', 2, 2);
      px(ctx, X + 70, Y + 24, '#3f7ec4', 1, 3);
      px(ctx, X + 72, Y + 24, '#3f7ec4', 1, 3);
    }
    if (season === 'winter') for (let i = 2; i < 78; i += 2) px(ctx, X + i, Y - 5, SNOW[2], 2, 1);
  }, { x: 40, y: 46, rx: 38, ry: 2 });
}

function shelter(ruin, season) {
  return mk(3, 2, 22, 1, (ctx, X, Y) => {
    if (ruin) {
      stones(ctx, X + 2, Y - 4, 14, 22, 2901);
      stones(ctx, X + 16, Y + 4, 12, 14, 2903);
      stones(ctx, X + 34, Y + 8, 12, 10, 2905);
      for (const [i, j] of [[20, 22], [28, 26], [40, 24], [8, 26]]) px(ctx, X + i, Y + j, STONE[2], 4, 3), px(ctx, X + i, Y + j, STONE[4], 4, 1); // tumbled stones
      for (let k = 0; k < 26; k++) px(ctx, X + 12 + k, Y + 16 + Math.floor(k / 5), WOOD[1], 1, 2); // fallen ridge beam
      if (season === 'winter') px(ctx, X + 2, Y - 5, SNOW[2], 14, 1), px(ctx, X + 16, Y + 3, SNOW[2], 12, 1);
      else px(ctx, X + 6, Y + 18, '#5a8a3a', 3, 2);
      return;
    }
    stones(ctx, X + 2, Y - 4, 44, 26, 2907);
    px(ctx, X + 18, Y + 6, '#241a14', 12, 16); // doorway
    px(ctx, X + 17, Y + 5, WOOD[2], 14, 2);
    px(ctx, X + 17, Y + 5, WOOD[4], 14, 1);
    for (let y = 0; y < 16; y++) { // turf-and-timber roof
      const inset = Math.max(0, 8 - y);
      for (let x = inset; x < 48 - inset; x++) {
        const c = y < 2 ? WOOD[1] : season === 'winter' ? (y < 10 ? SNOW[2] : SNOW[1]) : (x + y) % 4 === 0 ? '#4a6a2e' : y < 9 ? '#6a8a3e' : '#5a7a34';
        px(ctx, X + x, Y - 22 + y, c);
      }
    }
    px(ctx, X, Y - 7, WOOD[1], 48, 2);
    px(ctx, X, Y - 7, WOOD[3], 48, 1);
    px(ctx, X + 34, Y + 16, WOOD[2], 10, 3); // bench by the door
    px(ctx, X + 34, Y + 16, WOOD[4], 10, 1);
  }, { x: 24, y: 31, rx: 23, ry: 2 });
}

function rockslide(season) {
  return mk(3, 2, 14, 1, (ctx, X, Y) => {
    for (const [cx, cy, rx, ry, s] of [[10, 16, 9, 8, 1], [26, 12, 11, 11, 2], [40, 18, 8, 7, 3], [18, 24, 8, 6, 4], [34, 26, 9, 5, 5], [24, -2, 6, 5, 6]]) blob(ctx, X + cx, Y + cy, rx, ry, STONE.slice(0, 4), 3000 + s);
    for (let i = 0; i < 46; i++) if (hash2(i, 0, 3011) < 0.45) px(ctx, X + 1 + i, Y + 28 + Math.floor(hash2(i, 1, 3013) * 3), STONE[1 + (i % 3)], 1, 1); // grit
    for (let k = 0; k < 9; k++) px(ctx, X + 6 + k, Y + 2 + k, WOOD[1]); // a snapped sapling caught in it
    if (season === 'winter') for (const [cx, cy, w] of [[26, 2, 12], [10, 9, 8], [40, 12, 7], [24, -6, 6]]) px(ctx, X + cx - w / 2, Y + cy, SNOW[2], w, 2);
  }, { x: 24, y: 31, rx: 23, ry: 2 });
}

function keepersGate(open, season) {
  return mk(3, 1, 32, 0, (ctx, X, Y) => {
    for (const x0 of [0, 38]) { // stone pillars with caps
      stones(ctx, X + x0, Y - 22, 10, 36, 3101 + x0);
      px(ctx, X + x0, Y - 26, STONE[3], 10, 4);
      px(ctx, X + x0, Y - 26, STONE[4], 10, 1);
      px(ctx, X + x0 + 3, Y - 30, IRON[1], 4, 4); // a little iron lantern cup on each pillar (always dark)
      px(ctx, X + x0 + 4, Y - 29, GLASS_DARK[1], 2, 2);
      if (season === 'winter') px(ctx, X + x0, Y - 27, SNOW[2], 10, 1);
    }
    if (open) { // leaves swung back against the pillars, seen edge-on
      for (const gx of [10, 36]) {
        px(ctx, X + gx, Y - 16, IRON[1], 2, 28);
        const ix = X + gx + (gx === 10 ? 2 : -2);
        px(ctx, ix, Y - 14, IRON[2], 2, 24);
        for (let j = -14; j < 10; j += 4) px(ctx, ix, Y + j, IRON[3], 2, 1);
      }
      return;
    }
    px(ctx, X + 10, Y - 14, IRON[1], 28, 2);
    px(ctx, X + 10, Y + 8, IRON[1], 28, 2);
    for (let i = 11; i < 38; i += 3) {
      const up = Math.abs(i - 24) < 4 ? -2 : 0;
      px(ctx, X + i, Y - 18 + up, IRON[1], 1, 28);
      px(ctx, X + i, Y - 19 + up, IRON[3], 1, 1); // spear tips
    }
    for (let a = 0; a < 24; a++) px(ctx, X + 24 + Math.round(Math.cos((a / 24) * Math.PI * 2) * 5), Y - 4 + Math.round(Math.sin((a / 24) * Math.PI * 2) * 5), IRON[3]); // emblem ring
    px(ctx, X + 22, Y - 7, IRON[3], 5, 1); // a lantern in the ring
    px(ctx, X + 22, Y - 6, IRON[2], 5, 5);
    px(ctx, X + 23, Y - 5, '#6a5a3a', 3, 3);
    px(ctx, X + 22, Y + 3, '#a8843a', 5, 4); // lock plate
    px(ctx, X + 24, Y + 4, '#2a1e10', 1, 2);
    for (let i = 16; i < 32; i += 2) px(ctx, X + i, Y + 1 + (i % 4 === 0 ? 1 : 0), '#7a7064', 2, 1); // chain
  }, { x: 24, y: 14, rx: 23, ry: 1 });
}

function roofHole(season) {
  // drawn over the lodge roof (MapRenderer sorts it after the building it overlaps)
  return mk(2, 1, 0, 0, (ctx, X, Y) => {
    for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) {
      const dx = (i - 16) / 15;
      const dy = (j - 8) / 8;
      const d = dx * dx + dy * dy + (valueNoise(i, j, 3, 3201) - 0.5) * 0.5;
      if (d > 1) continue;
      if (d > 0.6) px(ctx, X + i, Y + j, (i + j) % 3 ? '#4a4e5c' : '#3a3e4a'); // broken shingle edges
      else px(ctx, X + i, Y + j, j < 4 ? '#140e10' : '#1e1418');
    }
    for (const [i, j, w] of [[6, 5, 20], [8, 10, 16]]) px(ctx, X + i, Y + j, WOOD[2], w, 1); // battens across the gap
    px(ctx, X + 14, Y + 5, '#c8a070', 1, 2);
    if (season === 'winter') for (let i = 6; i < 26; i += 2) px(ctx, X + i, Y + 12 + (i % 3), SNOW[1], 2, 1);
  });
}

// ------------------------------------------------------------------ lodge interior props
function hearth() {
  return mk(2, 1, 22, 0, (ctx, X, Y) => {
    stones(ctx, X + 1, Y - 16, 30, 30, 3301);
    px(ctx, X, Y - 18, STONE[3], 32, 3); // mantel
    px(ctx, X, Y - 18, STONE[4], 32, 1);
    px(ctx, X + 7, Y - 8, '#1a1412', 18, 18); // cold firebox
    px(ctx, X + 6, Y - 9, STONE[0], 20, 1);
    px(ctx, X + 8, Y + 6, '#6a625e', 16, 3); // ash
    px(ctx, X + 10, Y + 4, WOOD[1], 12, 2); // last half-burnt log
    px(ctx, X + 11, Y + 4, '#2a2020', 3, 1);
    px(ctx, X + 15, Y - 8, IRON[2], 1, 6); // pot hook
    px(ctx, X + 14, Y - 2, IRON[2], 3, 1);
    px(ctx, X + 4, Y - 21, '#ece0c0', 2, 3); // candle stub
    px(ctx, X + 24, Y - 22, WOOD[3], 4, 4); // small carved lantern
    px(ctx, X + 25, Y - 21, '#6a5a3a', 2, 2);
  }, null);
}

function bunk() {
  return mk(2, 1, 6, 0, (ctx, X, Y) => {
    px(ctx, X + 1, Y - 4, WOOD[1], 30, 19); // frame
    px(ctx, X + 1, Y - 4, WOOD[3], 30, 1);
    px(ctx, X + 3, Y - 2, '#d8ccb0', 8, 6); // pillow
    px(ctx, X + 3, Y - 2, '#ece4d0', 8, 1);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 18; i++) px(ctx, X + 12 + i, Y + j - 2, (Math.floor(i / 3) + Math.floor(j / 3)) % 2 ? '#7a3a2e' : '#a85a3a'); // folded wool blanket
    for (let i = 12; i < 30; i += 3) px(ctx, X + i, Y + 4, '#e0c060', 1, 1);
    px(ctx, X + 1, Y + 13, WOOD[0], 30, 2);
  }, { x: 16, y: 15, rx: 15, ry: 1 });
}

function keepersDesk() {
  return mk(2, 1, 10, 0, (ctx, X, Y) => {
    px(ctx, X + 1, Y - 2, WOOD[2], 30, 6); // top
    px(ctx, X + 1, Y - 2, WOOD[4], 30, 1);
    px(ctx, X + 1, Y + 4, WOOD[1], 30, 8); // drawers
    px(ctx, X + 7, Y + 7, WOOD[4], 4, 1);
    px(ctx, X + 21, Y + 7, WOOD[4], 4, 1);
    px(ctx, X + 2, Y + 12, WOOD[0], 2, 3);
    px(ctx, X + 28, Y + 12, WOOD[0], 2, 3);
    px(ctx, X + 3, Y - 6, '#efe4c6', 10, 6); // papers
    px(ctx, X + 4, Y - 7, '#e6dab8', 8, 1);
    for (let r = 0; r < 2; r++) px(ctx, X + 4, Y - 5 + r * 2, '#8a7a68', 7, 1);
    px(ctx, X + 15, Y - 5, '#d8c89a', 8, 5); // a hand-drawn map of the valley
    px(ctx, X + 16, Y - 4, '#6a8a5a', 2, 1);
    px(ctx, X + 19, Y - 3, '#4a7ab0', 3, 1);
    px(ctx, X + 17, Y - 2, '#c8453c', 1, 1);
    px(ctx, X + 25, Y - 5, '#1e1a2a', 3, 3); // inkwell
    for (let k = 0; k < 5; k++) px(ctx, X + 26 + Math.floor(k / 2), Y - 10 + k, '#ece6dc'); // quill
    px(ctx, X + 10, Y - 9, '#a8843a', 3, 3); // brass hand compass
    px(ctx, X + 11, Y - 8, '#e8d8a0', 1, 1);
  }, { x: 16, y: 15, rx: 15, ry: 1 });
}

function wallHook(empty) {
  return mk(1, 1, 18, 0, (ctx, X, Y) => {
    px(ctx, X + 6, Y - 17, IRON[2], 4, 3); // iron hook plate high on the wall
    px(ctx, X + 6, Y - 17, IRON[3], 4, 1);
    px(ctx, X + 7, Y - 14, IRON[1], 2, 2);
    px(ctx, X + 8, Y - 12, IRON[1], 1, 1);
    if (empty) {
      px(ctx, X + 5, Y - 10, '#6a5a4a', 6, 10); // a paler patch where they hung
      px(ctx, X + 6, Y - 9, '#7a6a5a', 4, 8);
      return;
    }
    for (let k = 0; k < 18; k++) { // the lantern tongs: long arms, a grip loop, curled jaws
      px(ctx, X + 6 + (k > 13 ? 1 : 0), Y - 12 + k, IRON[k % 4 === 0 ? 3 : 2]);
      px(ctx, X + 9 - (k > 13 ? 1 : 0), Y - 12 + k, IRON[k % 4 === 2 ? 3 : 1]);
    }
    px(ctx, X + 6, Y - 13, IRON[3], 4, 1);
    px(ctx, X + 5, Y + 5, IRON[2], 2, 2);
    px(ctx, X + 9, Y + 5, IRON[2], 2, 2);
    px(ctx, X + 7, Y - 6, '#a8843a', 2, 1); // brass rivet
  }, null);
}

// ------------------------------------------------------------------ festival decor
function stallGoods(ctx, X, Y, fest) {
  const g = (i, j, c, w = 2, h = 2) => px(ctx, X + i, Y + j, c, w, h);
  switch (fest) {
    case 'blossom_fair':
      for (let i = 0; i < 6; i++) { g(4 + i * 7, 2, LEAF[2], 3, 4); g(4 + i * 7, 1, ['#ee8fa8', '#f3d35b', '#fbf6ea', '#b48ae0'][i % 4], 3, 2); }
      break;
    case 'wend_derby':
      for (let i = 0; i < 4; i++) { g(5 + i * 10, 3, '#9ab0c0', 7, 3); g(11 + i * 10, 3, '#6a8090', 1, 3); g(6 + i * 10, 3, '#203040', 1, 1); }
      break;
    case 'harvest_fair':
      for (let i = 0; i < 5; i++) { g(4 + i * 8, 1, i % 2 ? '#d8702a' : '#c8302a', 5, 4); g(6 + i * 8, 0, LEAF[1], 1, 1); }
      break;
    case 'frostfall':
      for (let i = 0; i < 5; i++) { g(5 + i * 8, 2, '#ece6dc', 4, 4); g(5 + i * 8, 2, '#6a3a2a', 4, 1); g(9 + i * 8, 3, '#ece6dc', 1, 2); }
      break;
    case 'lantern_night':
      for (let i = 0; i < 5; i++) { g(5 + i * 8, 0, IRON[2], 4, 1); g(5 + i * 8, 1, '#f2c860', 4, 4); g(6 + i * 8, 2, '#fff0b0', 1, 2); }
      break;
    default:
      for (let i = 0; i < 4; i++) { g(5 + i * 10, 1, WOOD[3], 7, 5); g(5 + i * 10, 1, WOOD[4], 7, 1); }
  }
}

function stall(fest, season) {
  const F = FESTIVAL_COLORS[fest];
  return mk(3, 2, 26, 1, (ctx, X, Y) => {
    px(ctx, X + 3, Y - 12, shade(F[1], -0.1), 42, 16); // back cloth
    for (const i of [2, 44]) post(ctx, X + i, Y - 18, 44, WOOD);
    planks(ctx, X + 1, Y + 10, 46, 18, WOOD, 3401); // counter
    px(ctx, X + 1, Y + 8, WOOD[4], 46, 3);
    px(ctx, X + 1, Y + 10, WOOD[1], 46, 1);
    stallGoods(ctx, X, Y + 3, fest);
    for (let i = 1; i < 47; i++) px(ctx, X + i, Y + 12, Math.floor(i / 6) % 2 ? F[0] : F[1], 1, 4 + (i % 6 === 3 ? 1 : 0)); // valance
    for (let i = 0; i < 48; i++) { // striped awning, scalloped
      const c = Math.floor(i / 6) % 2 ? F[1] : F[0];
      const edge = i % 6 === 0 || i % 6 === 5;
      px(ctx, X + i, Y - 25, shade(c, 0.15), 1, 1);
      px(ctx, X + i, Y - 24, c, 1, 8);
      px(ctx, X + i, Y - 16, c, 1, edge ? 1 : 3);
      px(ctx, X + i, Y - 16 + (edge ? 1 : 3), shade(c, -0.3), 1, 1);
    }
    if (season === 'winter') snowCap(ctx, X, Y - 26, 48);
  }, { x: 24, y: 31, rx: 23, ry: 2 });
}

function buntingPost(fest, season) {
  const F = FESTIVAL_COLORS[fest];
  return mk(1, 1, 31, 8, (ctx, X, Y) => {
    post(ctx, X + 7, Y - 28, 40, WOOD);
    px(ctx, X + 6, Y - 29, F[2], 4, 2); // knob
    for (const side of [-1, 1]) { // swags hanging off both sides
      for (let k = 0; k < 15; k++) {
        const x = X + 8 + side * (k + 1);
        const sag = Math.round(Math.sin((k / 15) * Math.PI * 0.5) * 5);
        px(ctx, x, Y - 26 + sag, '#5a4a3a');
        if (k % 5 === 2) {
          const c = [F[0], F[2], F[1]][Math.floor(k / 5) % 3];
          px(ctx, x - 1, Y - 25 + sag, c, 3, 2);
          px(ctx, x, Y - 23 + sag, c, 1, 1);
        }
      }
    }
    if (season === 'winter') px(ctx, X + 6, Y - 30, SNOW[2], 4, 1);
  }, { x: 8, y: 14, rx: 3, ry: 1 });
}

function clothTable(ctx, X, Y, F) {
  px(ctx, X + 1, Y - 4, F[1], 46, 6); // top cloth
  px(ctx, X + 1, Y - 4, shade(F[1], 0.1), 46, 1);
  for (let i = 1; i < 47; i++) px(ctx, X + i, Y + 2, i % 8 < 4 ? F[0] : shade(F[0], -0.12), 1, 10); // skirt
  px(ctx, X + 1, Y + 12, shade(F[0], -0.4), 46, 1);
  for (let i = 3; i < 47; i += 6) px(ctx, X + i, Y + 3, shade(F[0], 0.2), 1, 8);
}

function judgeTable(fest, season) {
  const F = FESTIVAL_COLORS[fest];
  return mk(3, 1, 15, 0, (ctx, X, Y) => {
    clothTable(ctx, X, Y, F);
    post(ctx, X + 34, Y - 14, 11, WOOD, 1); // ribbon stand with three rosettes
    px(ctx, X + 30, Y - 13, WOOD[2], 12, 1);
    [['#3f7ec4', 30], ['#c8453c', 34], ['#e8c050', 38]].forEach(([c, i]) => {
      px(ctx, X + i, Y - 12, c, 3, 3);
      px(ctx, X + i + 1, Y - 11, '#fbf6ea', 1, 1);
      px(ctx, X + i, Y - 9, c, 1, 2);
      px(ctx, X + i + 2, Y - 9, c, 1, 2);
    });
    px(ctx, X + 8, Y - 9, '#c8a040', 4, 4); // brass hand bell
    px(ctx, X + 9, Y - 11, WOOD[2], 2, 2);
    px(ctx, X + 16, Y - 6, '#efe4c6', 7, 3); // scorecard
    px(ctx, X + 17, Y - 5, '#8a7a68', 5, 1);
    if (season === 'winter') px(ctx, X + 1, Y - 5, SNOW[2], 28, 1);
  }, { x: 24, y: 15, rx: 23, ry: 1 });
}

function displayTable(fest, season) {
  const F = FESTIVAL_COLORS[fest];
  return mk(3, 1, 15, 0, (ctx, X, Y) => {
    clothTable(ctx, X, Y, F);
    for (let k = 0; k < 4; k++) {
      const x = X + 4 + k * 11;
      switch (fest) {
        case 'blossom_fair':
          px(ctx, x + 2, Y - 8, '#a0c8d8', 4, 5); // vase
          px(ctx, x + 3, Y - 8, '#d8eef4', 1, 4);
          for (let f = 0; f < 4; f++) px(ctx, x + f * 2, Y - 13 + (f % 2), flowerColors('spring')[(k + f) % 5], 2, 2);
          px(ctx, x + 1, Y - 11, LEAF[2], 6, 1);
          break;
        case 'wend_derby':
          px(ctx, x, Y - 6, '#d8e8f0', 9, 3); // ice tray
          px(ctx, x + 1, Y - 8, k % 2 ? '#8a9a6a' : '#9ab0c0', 7, 2);
          px(ctx, x + 1, Y - 8, '#203040', 1, 1);
          break;
        case 'harvest_fair':
          px(ctx, x, Y - 6, WOOD[2], 9, 3); // basket
          px(ctx, x + 1, Y - 9, ['#d8702a', '#c8302a', '#e8c050', '#6a3a8a'][k], 7, 3);
          px(ctx, x + 3, Y - 10, LEAF[1], 2, 1);
          break;
        case 'frostfall':
          px(ctx, x + 1, Y - 10, ['#c8453c', '#3a62a0', '#4a8a4a', '#e8c050'][k], 7, 6); // wrapped gifts
          px(ctx, x + 4, Y - 10, '#fbf6ea', 1, 6);
          px(ctx, x + 1, Y - 8, '#fbf6ea', 7, 1);
          break;
        case 'lantern_night':
          px(ctx, x + 2, Y - 11, IRON[2], 5, 1);
          px(ctx, x + 2, Y - 10, '#f2c860', 5, 6);
          px(ctx, x + 4, Y - 9, '#fff0b0', 1, 3);
          break;
        default:
          px(ctx, x + 2, Y - 10, '#c8b890', 5, 6); // jars
          px(ctx, x + 2, Y - 10, '#7a5232', 5, 1);
          px(ctx, x + 3, Y - 8, ['#c8453c', '#e8a03a', '#6a3a8a', '#5a8a3a'][k], 3, 3);
      }
    }
    if (season === 'winter' && fest !== 'frostfall') px(ctx, X + 1, Y - 5, SNOW[2], 2, 1);
  }, { x: 24, y: 15, rx: 23, ry: 1 });
}

function flowerTub(season) {
  return mk(1, 1, 8, 0, (ctx, X, Y) => {
    for (let j = 0; j < 10; j++) { // half barrel
      const w = j > 7 ? 10 : 12;
      for (let i = 0; i < w; i++) px(ctx, X + 2 + (12 - w) / 2 + i, Y + 4 + j, i % 3 === 0 ? WOOD[1] : WOOD[2 + (i % 2)]);
    }
    px(ctx, X + 2, Y + 6, IRON[2], 12, 1);
    px(ctx, X + 2, Y + 11, IRON[2], 12, 1);
    px(ctx, X + 2, Y + 4, WOOD[4], 12, 1);
    flowersOn(ctx, X + 2, Y - 4, 12, 8, season, 3701, 0.55);
    if (season === 'winter') px(ctx, X + 3, Y - 5, SNOW[2], 10, 1);
  }, { x: 8, y: 14, rx: 6, ry: 1 });
}

function petalArch(season) {
  return mk(3, 1, 42, 0, (ctx, X, Y) => {
    for (const i of [2, 44]) post(ctx, X + i, Y - 22, 36, WOOD);
    for (let i = 0; i < 48; i++) px(ctx, X + i, Y - 22 - Math.round(Math.sin((i / 47) * Math.PI) * 16), WOOD[1], 1, 2); // bent willow
    const cols = season === 'winter' ? ['#2e5a3a', '#3f6e48', SNOW[2], '#c8453c'] : flowerColors(season);
    for (let i = 0; i < 48; i++) {
      const y = Y - 24 - Math.round(Math.sin((i / 47) * Math.PI) * 16);
      for (let k = 0; k < 4; k++) if (hash2(i, k, 3801) < 0.7) px(ctx, X + i, y - 1 + k, hash2(i, k, 3803) < 0.35 ? LEAF[2] : cols[Math.floor(hash2(i, k, 3805) * cols.length)]);
    }
    for (const i of [2, 44]) for (let j = -18; j < 12; j += 3) px(ctx, X + i + (j % 2 ? -1 : 2), Y + j, cols[((j + 30) / 3) % cols.length], 2, 2); // garlands down the posts
  }, { x: 24, y: 15, rx: 4, ry: 1 });
}

function derbyBoard(season) {
  return mk(2, 2, 18, 0, (ctx, X, Y) => {
    for (const i of [3, 27]) post(ctx, X + i, Y - 10, 40, WOOD);
    planks(ctx, X + 1, Y - 12, 30, 24, WOOD, 3901);
    px(ctx, X + 3, Y - 10, '#2e3a34', 26, 20); // slate
    for (let r = 0; r < 4; r++) { // fish silhouettes with chalk tallies (no letters)
      const y = Y - 8 + r * 5;
      px(ctx, X + 5, y, '#d8e0e4', 4, 2);
      px(ctx, X + 9, y - 1, '#d8e0e4', 1, 1);
      px(ctx, X + 9, y + 2, '#d8e0e4', 1, 1);
      const n = [5, 3, 4, 1][r];
      for (let k = 0; k < Math.min(4, n); k++) px(ctx, X + 13 + k * 2, y - 1, '#ece6dc', 1, 3);
      if (n === 5) for (let k = 0; k < 9; k++) px(ctx, X + 12 + k, y + 1 - Math.floor(k / 4), '#ece6dc');
    }
    px(ctx, X + 1, Y - 13, WOOD[4], 30, 1);
    px(ctx, X + 12, Y - 17, '#3f7ec4', 8, 4); // pennant crest
    px(ctx, X + 15, Y - 16, '#e8c050', 2, 2);
    if (season === 'winter') px(ctx, X + 1, Y - 14, SNOW[2], 30, 1);
  }, { x: 16, y: 31, rx: 14, ry: 1 });
}

function pennant(fest, season) {
  const F = FESTIVAL_COLORS[fest];
  return mk(1, 1, 22, 0, (ctx, X, Y) => {
    post(ctx, X + 4, Y - 20, 32, WOOD, 1);
    for (let j = 0; j < 8; j++) px(ctx, X + 5, Y - 19 + j, F[0], Math.max(1, 9 - Math.abs(j - 3) * 2), 1);
    px(ctx, X + 6, Y - 17, F[1], 2, 2);
    if (season === 'winter') px(ctx, X + 4, Y - 21, SNOW[2], 2, 1);
  }, { x: 5, y: 14, rx: 2, ry: 1 });
}

function pumpkinPile(season) {
  return mk(2, 1, 10, 0, (ctx, X, Y) => {
    const pumpkin = (cx, cy, r, c) => {
      blob(ctx, cx, cy, r + 1, r, [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.3)], cx * 3 + cy);
      for (let k = -r + 1; k < r; k += 3) px(ctx, cx + k, cy - r + 2, shade(c, -0.35), 1, r * 2 - 3);
      px(ctx, cx, cy - r - 2, '#5a6a2a', 2, 3);
    };
    pumpkin(X + 16, Y + 1, 4, '#c8602a');
    pumpkin(X + 27, Y + 3, 3, '#e8c050');
    pumpkin(X + 8, Y + 8, 5, '#d8702a');
    pumpkin(X + 23, Y + 9, 5, '#e08a30');
    if (season === 'winter') px(ctx, X + 13, Y - 4, SNOW[2], 6, 1);
  }, { x: 16, y: 14, rx: 14, ry: 2 });
}

function tossStand(fest, season) {
  const F = FESTIVAL_COLORS[fest === 'none' ? 'harvest_fair' : fest];
  return mk(3, 2, 26, 1, (ctx, X, Y) => {
    for (const i of [1, 45]) post(ctx, X + i, Y - 22, 50, WOOD);
    planks(ctx, X + 4, Y - 16, 40, 30, PALE, 4001); // slanted peg board
    [[10, -8, '#3f7ec4'], [24, -10, '#c8453c'], [38, -8, '#3f7ec4'], [15, 2, '#e8c050'], [33, 2, '#e8c050'], [24, 10, '#5a8a4a']].forEach(([i, j, c]) => {
      for (let a = 0; a < 16; a++) px(ctx, X + i + Math.round(Math.cos((a / 16) * Math.PI * 2) * 4), Y + j + 2 + Math.round(Math.sin((a / 16) * Math.PI * 2) * 3), c); // painted target ring
      px(ctx, X + i, Y + j, WOOD[0], 2, 4); // peg
      px(ctx, X + i, Y + j, WOOD[4], 2, 1);
    });
    px(ctx, X + 11, Y - 3, '#c8453c', 6, 1); // a ring caught on a peg
    px(ctx, X + 11, Y - 1, '#c8453c', 6, 1);
    px(ctx, X + 2, Y + 18, WOOD[2], 44, 6); // counter
    px(ctx, X + 2, Y + 18, WOOD[4], 44, 1);
    for (let k = 0; k < 4; k++) px(ctx, X + 6, Y + 16 - k * 2, ['#c8453c', '#3f7ec4', '#e8c050', '#5a8a4a'][k], 7, 1); // stack of rings
    for (let i = 0; i < 48; i++) px(ctx, X + i, Y - 24, Math.floor(i / 6) % 2 ? F[1] : F[0], 1, 6); // striped header
    px(ctx, X, Y - 18, shade(F[0], -0.35), 48, 1);
    if (season === 'winter') snowCap(ctx, X, Y - 26, 48);
  }, { x: 24, y: 31, rx: 23, ry: 2 });
}

function snowman() {
  return mk(1, 1, 20, 5, (ctx, X, Y) => {
    const ball = (cx, cy, r) => blob(ctx, cx, cy, r, r, ['#9fb2c8', '#c9d6e4', '#e6eef4', '#ffffff'], cx + cy * 7);
    ball(X + 8, Y + 8, 6);
    ball(X + 8, Y - 2, 5);
    ball(X + 8, Y - 10, 4);
    px(ctx, X + 6, Y - 12, '#1e1a1e');
    px(ctx, X + 9, Y - 12, '#1e1a1e'); // coal eyes
    px(ctx, X + 8, Y - 10, '#e8802a', 3, 1); // carrot
    px(ctx, X + 4, Y - 7, '#c8453c', 9, 2); // scarf
    px(ctx, X + 10, Y - 5, '#c8453c', 2, 4);
    px(ctx, X + 5, Y - 18, '#2a2a34', 7, 4); // hat
    px(ctx, X + 4, Y - 14, '#2a2a34', 9, 1);
    for (let k = 0; k < 5; k++) { px(ctx, X + 2 - k, Y - 3 - k, WOOD[1]); px(ctx, X + 14 + k, Y - 3 - k, WOOD[1]); } // twig arms
    px(ctx, X + 8, Y - 1, '#1e1a1e');
    px(ctx, X + 8, Y + 2, '#1e1a1e');
  }, { x: 8, y: 14, rx: 6, ry: 2 });
}

function snowWall() {
  return mk(3, 1, 10, 0, (ctx, X, Y) => {
    for (let j = 0; j < 18; j++) {
      const row = Math.floor(j / 5);
      for (let i = 0; i < 48; i++) {
        const off = row % 2 ? 4 : 0;
        const li = (i + off) % 8;
        const lj = j % 5;
        let c = SNOW[1 + (hash2(Math.floor((i + off) / 8), row, 4101) < 0.5 ? 1 : 0)];
        if (lj === 4 || li === 7) c = SNOW[0];
        if (lj === 0) c = '#ffffff';
        px(ctx, X + i, Y - 6 + j, c);
      }
    }
    for (let i = 0; i < 48; i += 10) px(ctx, X + i, Y - 9, SNOW[2], 6, 3); // crenels
    px(ctx, X + 40, Y - 2, '#e8eef8', 4, 3); // a stacked snowball pile
  }, { x: 24, y: 15, rx: 23, ry: 1 });
}

function frostTree() {
  return mk(1, 1, 30, 4, (ctx, X, Y) => {
    px(ctx, X + 7, Y + 6, WOOD[1], 3, 8);
    for (let tier = 0; tier < 4; tier++) {
      const top = Y - 24 + tier * 7;
      for (let j = 0; j < 9; j++) {
        const w = Math.round(1 + j * (0.6 + tier * 0.2));
        for (let i = -w; i <= w; i++) px(ctx, X + 8 + i, top + j, j < 2 ? '#e6eef4' : (i + j) % 5 === 0 ? '#2a4a3a' : '#3a6450');
      }
    }
    for (const [i, j, c] of [[5, -12, '#c8453c'], [10, -8, '#e8c050'], [6, -2, '#3a62a0'], [11, 2, '#c8453c'], [3, 3, '#e8c050'], [8, -17, '#3a62a0']]) px(ctx, X + i, Y + j, c, 2, 2);
    px(ctx, X + 7, Y - 28, '#f2d270', 3, 3); // star
    px(ctx, X + 8, Y - 29, '#fff0b0');
  }, { x: 8, y: 14, rx: 6, ry: 2 });
}

function bonfire() {
  return mk(2, 2, 10, 0, (ctx, X, Y) => {
    for (let a = 0; a < 14; a++) { // ring of stones
      const ang = (a / 14) * Math.PI * 2;
      const x = X + 16 + Math.round(Math.cos(ang) * 12);
      const y = Y + 18 + Math.round(Math.sin(ang) * 9);
      px(ctx, x - 2, y - 1, STONE[1 + (a % 3)], 4, 3);
      px(ctx, x - 2, y - 1, STONE[4], 4, 1);
    }
    px(ctx, X + 8, Y + 14, '#2a201c', 16, 8); // ash bed
    for (let k = 0; k < 6; k++) { // stacked logs in a cone
      const a = -0.8 + k * 0.32;
      for (let s = 0; s < 14; s++) px(ctx, X + 16 + Math.round(Math.sin(a) * s * 0.9), Y + 20 - s, k % 2 ? WOOD[1] : WOOD[2], 2, 1);
    }
    px(ctx, X + 14, Y + 6, '#e8602a', 5, 8); // embers in the cone (flames are the overlay)
    px(ctx, X + 15, Y + 9, '#ffc860', 3, 4);
  }, { x: 16, y: 26, rx: 14, ry: 3 });
}

const RACK_LANTERNS = [[-3, 6], [5, 9], [13, 5]];
function lanternRack() {
  return mk(1, 1, 28, 6, (ctx, X, Y) => {
    post(ctx, X + 7, Y - 26, 38, WOOD);
    px(ctx, X - 4, Y - 26, WOOD[2], 24, 2); // crossbar
    px(ctx, X - 4, Y - 26, WOOD[4], 24, 1);
    for (const [i, h] of RACK_LANTERNS) { // small paper lanterns
      px(ctx, X + i + 2, Y - 24, '#5a4a3a', 1, h - 3);
      px(ctx, X + i, Y - 27 + h, '#8a3a2a', 5, 1);
      px(ctx, X + i, Y - 26 + h, '#f2a860', 5, 5);
      px(ctx, X + i + 1, Y - 25 + h, '#ffd890', 3, 3);
      px(ctx, X + i, Y - 21 + h, '#8a3a2a', 5, 1);
    }
    px(ctx, X + 4, Y + 10, WOOD[1], 8, 3); // foot
  }, { x: 8, y: 14, rx: 4, ry: 1 });
}

// ------------------------------------------------------------------ placeable keepsakes (1×1)
function easel(ctx, X, Y) {
  for (const i of [3, 12]) for (let k = 0; k < 10; k++) px(ctx, X + i + (i === 3 ? k * 0.2 : -k * 0.2), Y - 2 + k, WOOD[1]);
}
function ring(ctx, X, Y, colorAt) {
  for (let a = 0; a < 28; a++) {
    const x = X + 7 + Math.round(Math.cos((a / 28) * Math.PI * 2) * 5);
    const y = Y - 5 + Math.round(Math.sin((a / 28) * Math.PI * 2) * 5);
    px(ctx, x, y, colorAt(a), 2, 2);
  }
}
const RIBBON = { blue_ribbon: ['#2a5aa8', '#4a8ad8', '#9ac4f0'], red_ribbon: ['#a8302a', '#d8483c', '#f0a090'], yellow_ribbon: ['#b88a18', '#e8c040', '#fff0a0'] };
function rosette(ctx, cx, cy, r) {
  for (let a = 0; a < 16; a++) { // pleated outer ring
    const ang = (a / 16) * Math.PI * 2;
    px(ctx, cx + Math.round(Math.cos(ang) * 4) - 1, cy + Math.round(Math.sin(ang) * 4) - 1, a % 2 ? r[0] : r[1], 2, 2);
  }
  px(ctx, cx - 2, cy - 2, r[1], 4, 4);
  px(ctx, cx - 1, cy - 1, '#fbf6ea', 2, 2); // centre button
  px(ctx, cx - 1, cy - 1, r[2], 1, 1);
}

const DECOR = {
  blossom_wreath: [12, (ctx, X, Y) => {
    easel(ctx, X, Y);
    ring(ctx, X, Y, (a) => (a % 3 ? LEAF[2] : ['#ee8fa8', '#fbf6ea', '#f3d35b'][((a / 3) | 0) % 3]));
    px(ctx, X + 7, Y + 1, '#e27a9a', 3, 4);
  }],
  rose_trellis: [24, (ctx, X, Y, season) => {
    for (const i of [2, 13]) post(ctx, X + i, Y - 22, 34, PALE, 1);
    for (let j = -20; j < 10; j += 5) px(ctx, X + 2, Y + j, PALE[2], 12, 1);
    for (let i = 4; i < 13; i += 4) px(ctx, X + i, Y - 22, PALE[2], 1, 32);
    for (let k = 0; k < 40; k++) {
      const x = X + 3 + Math.floor(hash2(k, 0, 4301) * 10);
      const y = Y - 21 + Math.floor(hash2(k, 1, 4301) * 30);
      px(ctx, x, y, season === 'winter' ? '#4a3a30' : k % 4 === 0 ? (season === 'fall' ? '#a83a2a' : '#d8304a') : LEAF[1 + (k % 2)], 2, 2);
    }
    if (season === 'winter') px(ctx, X + 2, Y - 23, SNOW[2], 12, 1);
  }],
  trophy_fish: [12, (ctx, X, Y) => {
    post(ctx, X + 7, Y - 2, 14, WOOD);
    px(ctx, X + 1, Y - 11, WOOD[2], 14, 9); // plaque
    px(ctx, X + 1, Y - 11, WOOD[4], 14, 1);
    px(ctx, X + 3, Y - 8, '#e8c050', 8, 3); // golden fish
    px(ctx, X + 11, Y - 9, '#e8c050', 2, 1);
    px(ctx, X + 11, Y - 5, '#e8c050', 2, 1);
    px(ctx, X + 4, Y - 8, '#a87818');
    px(ctx, X + 6, Y - 7, '#fff0a0', 3, 1);
    px(ctx, X + 5, Y + 10, WOOD[1], 6, 2);
  }],
  derby_flag: [22, (ctx, X, Y) => {
    post(ctx, X + 3, Y - 20, 32, WOOD, 1);
    for (let j = 0; j < 9; j++) px(ctx, X + 4, Y - 19 + j, '#3f7ec4', Math.max(1, 11 - Math.abs(j - 4) * 2), 1);
    px(ctx, X + 6, Y - 16, '#f4ead6', 3, 2); // a white fish on the flag
    px(ctx, X + 9, Y - 17, '#f4ead6');
    px(ctx, X + 9, Y - 14, '#f4ead6');
    px(ctx, X + 2, Y + 11, WOOD[1], 4, 2);
  }],
  carved_pumpkin: [6, (ctx, X, Y) => {
    blob(ctx, X + 8, Y + 6, 7, 6, ['#7a3a12', '#b0561e', '#d8702a', '#f09a48'], 4401);
    for (const k of [-4, 0, 4]) px(ctx, X + 8 + k, Y + 1, '#a04a18', 1, 10);
    px(ctx, X + 8, Y - 2, '#5a6a2a', 2, 3);
    px(ctx, X + 4, Y + 3, '#ffc860', 2, 2); // glowing eyes
    px(ctx, X + 10, Y + 3, '#ffc860', 2, 2);
    px(ctx, X + 5, Y + 8, '#ffc860', 6, 1); // grin
    px(ctx, X + 6, Y + 9, '#ffe9a0', 4, 1);
  }],
  harvest_basket: [6, (ctx, X, Y) => {
    for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) px(ctx, X + 2 + i, Y + 4 + j, (i + j) % 2 ? '#a07a3a' : '#c89a50'); // wicker
    px(ctx, X + 2, Y + 4, '#d8b068', 12, 1);
    for (let k = 0; k < 10; k++) px(ctx, X + 3 + k, Y - 4 + Math.round(Math.abs(k - 4.5) * 0.6), '#a07a3a'); // handle
    px(ctx, X + 3, Y + 1, '#c8302a', 4, 3);
    px(ctx, X + 7, Y, '#e8c050', 3, 4);
    px(ctx, X + 10, Y + 1, '#d8702a', 3, 3);
    px(ctx, X + 6, Y + 2, '#6a3a8a', 2, 2);
  }],
  snow_globe: [8, (ctx, X, Y) => {
    px(ctx, X + 3, Y + 6, WOOD[1], 10, 5); // base
    px(ctx, X + 3, Y + 6, WOOD[3], 10, 1);
    for (let j = -6; j < 7; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j <= 30) px(ctx, X + 8 + i, Y + j, j > 3 ? '#ffffff' : '#bcd8ec');
    px(ctx, X + 6, Y + 1, '#c8453c', 4, 3); // a tiny house inside
    px(ctx, X + 5, Y, '#6a3a2a', 6, 1);
    px(ctx, X + 4, Y - 3, '#ffffff');
    px(ctx, X + 10, Y - 4, '#ffffff');
    px(ctx, X + 8, Y - 1, '#ffffff');
    px(ctx, X + 5, Y - 4, '#eaf6fc', 2, 1); // glass shine
  }],
  frost_wreath: [12, (ctx, X, Y) => {
    easel(ctx, X, Y);
    ring(ctx, X, Y, (a) => (a % 4 === 0 ? SNOW[2] : a % 5 === 0 ? '#c8453c' : '#2e5a3a'));
    px(ctx, X + 6, Y + 1, '#3a62a0', 5, 2); // blue bow
    px(ctx, X + 7, Y + 3, '#3a62a0', 1, 3);
    px(ctx, X + 9, Y + 3, '#3a62a0', 1, 3);
  }],
  keepers_lantern: [16, (ctx, X, Y) => {
    px(ctx, X + 4, Y + 6, STONE[2], 8, 6); // stone foot
    px(ctx, X + 4, Y + 6, STONE[4], 8, 1);
    px(ctx, X + 7, Y - 4, IRON[1], 2, 10);
    lanternHead(ctx, X + 5, Y - 14, true);
  }],
};
// prize ribbons: a rosette pinned to a little board on a stand
for (const [id, r] of Object.entries(RIBBON)) {
  DECOR[id] = [12, (ctx, X, Y) => {
    post(ctx, X + 7, Y - 2, 14, WOOD);
    px(ctx, X + 2, Y - 12, WOOD[2], 12, 11); // board
    px(ctx, X + 2, Y - 12, WOOD[4], 12, 1);
    px(ctx, X + 3, Y - 11, '#efe4c6', 10, 9); // card
    rosette(ctx, X + 8, Y - 7, r);
    px(ctx, X + 6, Y - 2, r[0], 1, 4); // tails
    px(ctx, X + 9, Y - 2, r[0], 1, 4);
    px(ctx, X + 5, Y + 10, WOOD[1], 6, 2);
  }];
}

export const DECOR_TYPES = Object.keys(DECOR);

function decor(type, season) {
  const [top, draw] = DECOR[type] || DECOR.harvest_basket;
  return mk(1, 1, top, 0, (ctx, X, Y) => draw(ctx, X, Y, season), { x: 8, y: 14, rx: 5, ry: 1 });
}

// ------------------------------------------------------------------ registry
const FESTIVE = new Set(['stall', 'bunting_post', 'judge_table', 'display_table', 'pennant', 'toss_stand', 'bandstand', 'bandstand_ruin']);
const LIT = new Set(['lantern_post', 'great_lantern']);
const SEASONAL = new Set([
  'lantern_post', 'great_lantern', 'restoration_ledger', 'flowerbed', 'flowerbed_bloom', 'jetty_broken', 'jetty', 'rowboat',
  'footbridge', 'brambles', 'deadfall', 'bandstand_ruin', 'bandstand', 'show_pen_broken', 'show_pen', 'shelter_ruin', 'shelter',
  'rockslide', 'keepers_gate', 'keepers_gate_open', 'roof_hole', 'stall', 'bunting_post', 'judge_table', 'display_table',
  'flower_tub', 'petal_arch', 'derby_board', 'pennant', 'pumpkin_pile', 'toss_stand', 'rose_trellis',
]);

/** Types this module draws. */
export const STORY_TYPES = new Set([
  'lantern_post', 'great_lantern', 'restoration_ledger', 'journal_page',
  'flowerbed', 'flowerbed_bloom', 'jetty_broken', 'jetty', 'rowboat', 'footbridge', 'brambles', 'deadfall',
  'bandstand_ruin', 'bandstand', 'show_pen_broken', 'show_pen', 'shelter_ruin', 'shelter', 'rockslide',
  'keepers_gate', 'keepers_gate_open', 'roof_hole', 'hearth', 'bunk', 'keepers_desk', 'wall_hook',
  'stall', 'bunting_post', 'judge_table', 'display_table', 'flower_tub', 'petal_arch', 'derby_board', 'pennant',
  'pumpkin_pile', 'toss_stand', 'snowman', 'snow_wall', 'frost_tree', 'bonfire', 'lantern_rack',
  ...DECOR_TYPES,
]);

/** Cache key part (beyond type) for an object. */
export function storyKey(obj, map, season = 'spring') {
  const s = SEASONAL.has(obj.type) ? season : '';
  if (LIT.has(obj.type)) return `${isLit(obj) ? 'lit' : 'dark'}:${s}`;
  if (obj.type === 'wall_hook') return flag(obj, 'empty') ? 'empty' : 'tongs';
  if (FESTIVE.has(obj.type)) return `${festOf(map)}:${s}`;
  return s;
}

export function storySprite(obj, map, season = 'spring') {
  const fest = festOf(map);
  switch (obj.type) {
    case 'lantern_post': return lanternPost(isLit(obj), season);
    case 'great_lantern': return greatLantern(isLit(obj), season);
    case 'restoration_ledger': return ledger(season);
    case 'journal_page': return journalPage();
    case 'flowerbed': return flowerbed(false, season);
    case 'flowerbed_bloom': return flowerbed(true, season);
    case 'jetty_broken': return jetty(true, season);
    case 'jetty': return jetty(false, season);
    case 'rowboat': return rowboat(season);
    case 'footbridge': return footbridge(season);
    case 'brambles': return brambles(season);
    case 'deadfall': return deadfall(season);
    case 'bandstand_ruin': return bandstand(true, season, fest);
    case 'bandstand': return bandstand(false, season, fest);
    case 'show_pen_broken': return showPen(true, season);
    case 'show_pen': return showPen(false, season);
    case 'shelter_ruin': return shelter(true, season);
    case 'shelter': return shelter(false, season);
    case 'rockslide': return rockslide(season);
    case 'keepers_gate': return keepersGate(false, season);
    case 'keepers_gate_open': return keepersGate(true, season);
    case 'roof_hole': return roofHole(season);
    case 'hearth': return hearth();
    case 'bunk': return bunk();
    case 'keepers_desk': return keepersDesk();
    case 'wall_hook': return wallHook(!!flag(obj, 'empty'));
    case 'stall': return stall(fest, season);
    case 'bunting_post': return buntingPost(fest, season);
    case 'judge_table': return judgeTable(fest, season);
    case 'display_table': return displayTable(fest, season);
    case 'flower_tub': return flowerTub(season);
    case 'petal_arch': return petalArch(season);
    case 'derby_board': return derbyBoard(season);
    case 'pennant': return pennant(fest, season);
    case 'pumpkin_pile': return pumpkinPile(season);
    case 'toss_stand': return tossStand(fest, season);
    case 'snowman': return snowman();
    case 'snow_wall': return snowWall();
    case 'frost_tree': return frostTree();
    case 'bonfire': return bonfire();
    case 'lantern_rack': return lanternRack();
    default: return decor(obj.type, season);
  }
}

// ------------------------------------------------------------------ per-frame overlays
export const STORY_OVERLAY_TYPES = new Set(['lantern_post', 'great_lantern', 'journal_page', 'bonfire', 'lantern_rack', 'carved_pumpkin', 'keepers_lantern']);

function flameAt(ctx, x, y, t, seed, size = 1) {
  const f = Math.sin(t * 13 + seed) * 0.5 + Math.sin(t * 7.3 + seed * 2) * 0.5;
  const h = Math.max(1, Math.round(size + f));
  px(ctx, x, y - h + 1, f > 0.3 ? FLAME[3] : FLAME[2], 1, h);
  if (size > 1) px(ctx, x + (f > 0 ? 1 : -1), y, FLAME[1], 1, 1);
}

/** x, y = screen pixel of the footprint top-left. Reads obj.lit live. */
export function drawStoryOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const t = Number.isFinite(time) ? time : 0;
  const ph = hash2(obj.tx | 0, obj.ty | 0, 4501) * 10;
  switch (obj.type) {
    case 'lantern_post': {
      if (!isLit(obj)) return;
      flameAt(ctx, x + 11, y - 17, t, ph, 2);
      if (Math.sin(t * 9 + ph) > 0.6) px(ctx, x + 9, y - 19, 'rgba(255,248,220,0.55)'); // glass flicker
      return;
    }
    case 'great_lantern': {
      if (!isLit(obj)) return;
      flameAt(ctx, x + 15, y - 9, t, ph, 4);
      flameAt(ctx, x + 17, y - 9, t + 0.3, ph + 2, 3);
      return;
    }
    case 'journal_page': {
      const k = Math.sin(t * 2.4 + ph);
      if (k > 0.2) px(ctx, x + 12, y + 5, '#f6eed6', 1, 2); // the corner lifts in the breeze
      if (k > 0.75) px(ctx, x + 13, y + 4, '#f6eed6');
      return;
    }
    case 'bonfire': {
      for (let i = 0; i < 7; i++) {
        const f = Math.sin(t * 9 + i * 1.9 + ph);
        const h = 4 + Math.round((f + 1) * 3) - Math.abs(i - 3);
        for (let k = 0; k < h; k++) px(ctx, x + 13 + i, y + 12 - k, k > h - 2 ? FLAME[3] : k > h - 4 ? FLAME[2] : FLAME[1]);
      }
      for (let s = 0; s < 3; s++) {
        const p = (t * 0.7 + s / 3 + ph) % 1;
        px(ctx, x + 16 + Math.round(Math.sin(p * 9 + s) * 4), y + 2 - Math.round(p * 20), `rgba(255,200,110,${(1 - p).toFixed(3)})`);
      }
      return;
    }
    case 'lantern_rack': {
      RACK_LANTERNS.forEach(([i, h], n) => {
        if (Math.sin(t * 5 + n * 2 + ph) > 0.4) px(ctx, x + i + 2, y - 25 + h, '#fff4c8', 1, 2);
      });
      return;
    }
    case 'carved_pumpkin': {
      if (Math.sin(t * 6 + ph) > 0) px(ctx, x + 6, y + 8, '#fff0b0', 4, 1);
      return;
    }
    case 'keepers_lantern': {
      flameAt(ctx, x + 8, y - 7, t, ph, 1);
      return;
    }
    default:
  }
}

/** Light-source positions (world px, relative to the footprint top-left) for atmosphere.js. */
export const STORY_LIGHTS = {
  lantern_post: { x: 11, y: -19, r: 92 },
  great_lantern: { x: 16, y: -12, r: 150 },
  bonfire: { x: 16, y: 10, r: 72 },
  lantern_rack: { x: 8, y: -18, r: 46 },
  keepers_lantern: { x: 8, y: -9, r: 40 },
  carved_pumpkin: { x: 8, y: 6, r: 26 },
};
