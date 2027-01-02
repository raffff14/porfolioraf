// M5 object sprites: Greystone Ridge mine entrance and everything inside the Deepdelve — rocks, ore and gem
// nodes, crates, ladders, the lift, treasure chests, stalagmites, glowing crystals — plus the smelting kiln.
// Same contract as sprites.js makers: → { canvas, ox, oy, shadow } relative to the footprint top-left.
// tier picks the palette (0 earth, 1 frost, 2 ember); outside the mines it is 0.
// Per-frame bits (kiln fire + smoke, crystal and gem glints, dust in the ladder light, a closed chest's shine)
// are drawn by drawMineOverlay(ctx, obj, x, y, time), so cached sprites never need rebuilding for them.
import { paint, selOutline } from './pixel.js';
import { hash2, valueNoise } from './noise.js';
import { shade } from './palette.js';
import { miniIcon } from './icons.js';
import { GEMS } from '../data/mines.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const finish = (canvas, ox, oy, shadow) => {
  selOutline(canvas);
  return { canvas, ox, oy, shadow };
};

/** Rock ramps per tier: [deep, dark, mid, light, highlight]. */
export const ROCK_RAMPS = [
  ['#3e342e', '#5a4c42', '#76675a', '#958676', '#b6a794'],
  ['#2e3846', '#465466', '#62728a', '#8698ae', '#b6c6d6'],
  ['#1c1414', '#2e2020', '#45302c', '#5e423a', '#7c5a4c'],
];
const FROST = ['#cfe4f2', '#eaf6fc'];
const EMBER = ['#c8501e', '#f6a040'];
const WOOD = ['#3e2818', '#5a3a22', '#7a5232', '#9c6e44', '#b88a58'];
const IRON = ['#2a2e36', '#454b56', '#6a727e', '#9aa2ae'];
const ORE_FLECK = {
  copper: ['#a8602e', '#e0904c', '#f8c48a'],
  iron: ['#7a5040', '#b8bcc4', '#eef0f4'],
  gold: ['#a87818', '#f0c030', '#fff0a0'],
};

function rockBlob(ctx, cx, cy, rx, ry, seed, ramp) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const flat = dy > 0.45 ? (dy - 0.45) * 1.6 : 0;
      const dd = dx * dx + dy * dy + flat;
      if (dd > 1 - (valueNoise(x, y, 3, seed) - 0.5) * 0.25) continue;
      const h = Math.sqrt(Math.max(0, 1 - dd));
      const v = h * 0.5 + (-dx * 0.35 - dy * 0.55) * 0.6 + 0.2 + (valueNoise(x, y, 2.5, seed + 4) - 0.5) * 0.25;
      px(ctx, x, y, ramp[v < 0.05 ? 0 : v < 0.3 ? 1 : v < 0.55 ? 2 : v < 0.78 ? 3 : 4]);
    }
  }
}

const tierOf = (t) => Math.max(0, Math.min(2, Number(t) | 0));

/** The body of a mine rock (used by mine_rock, ore/gem nodes and the disguised crab). */
function rockBody(ctx, variant, tier, seed) {
  const r = ROCK_RAMPS[tier];
  const v = ((variant | 0) % 4 + 4) % 4;
  if (v === 0) rockBlob(ctx, 8, 8, 6.5, 5.5, seed, r);
  else if (v === 1) {
    rockBlob(ctx, 6, 9, 5, 4.5, seed, r);
    rockBlob(ctx, 11, 10, 4, 3.5, seed + 1, r);
  } else if (v === 2) rockBlob(ctx, 8, 7, 5.5, 6.5, seed, r); // tall
  else rockBlob(ctx, 8, 9, 7, 4.5, seed, r); // flat
  // facets and grit
  px(ctx, 6 + (v % 3), 7, r[1], 1, 2);
  px(ctx, 7 + (v % 3), 9, r[1], 2, 1);
  if (tier === 1) for (let x = 4; x < 12; x++) if (hash2(x, v, seed) < 0.55) px(ctx, x, (v === 2 ? 2 : 4) + (x % 2), FROST[hash2(x, 3, seed) < 0.5 ? 0 : 1]);
  if (tier === 2) {
    px(ctx, 5, 10, EMBER[0], 2, 1);
    px(ctx, 7, 11, EMBER[0], 1, 1);
    px(ctx, 10, 8, EMBER[(v & 1)], 1, 2);
  }
}

/** Shared by drawMonster: the exact canvas a mine rock of this variant/tier uses. */
const rockCache = new Map();
export function mineRockSprite(variant = 0, tier = 0) {
  const v = ((variant | 0) % 4 + 4) % 4;
  const t = tierOf(tier);
  const key = `${v}:${t}`;
  let s = rockCache.get(key);
  if (!s) {
    const c = paint(16, 14, (ctx) => rockBody(ctx, v, t, 900 + v * 7 + t * 31));
    s = finish(c, 0, 2, { x: 8, y: 14, rx: 7, ry: 2 });
    rockCache.set(key, s);
  }
  return s;
}

function oreNode(ore, tier) {
  const f = ORE_FLECK[ore] || ORE_FLECK.copper;
  const t = tierOf(tier);
  const c = paint(16, 15, (ctx) => {
    rockBlob(ctx, 8, 9, 7, 5.5, 950 + t, ROCK_RAMPS[t]);
    const spots = [[4, 7], [8, 5], [11, 8], [6, 10], [10, 11], [9, 8]];
    spots.forEach(([x, y], i) => {
      px(ctx, x, y, f[0], 2, 2);
      px(ctx, x, y, f[1], 1 + (i % 2), 1);
      if (i % 2 === 0) px(ctx, x, y, f[2]);
    });
  });
  return finish(c, 0, 1, { x: 8, y: 14, rx: 7, ry: 2 });
}

function gemNode(gem, tier) {
  const col = GEMS[gem]?.color || '#e8eef2';
  const g = [shade(col, -0.45), shade(col, -0.15), col, shade(col, 0.5)];
  const t = tierOf(tier);
  const c = paint(16, 16, (ctx) => {
    rockBlob(ctx, 8, 11, 7, 4.5, 970 + t, ROCK_RAMPS[t]);
    // crystal points
    const pts = [[5, 9, 5], [8, 10, 8], [11, 9, 5], [7, 11, 3]];
    for (const [x, base, h] of pts) {
      for (let k = 0; k < h; k++) {
        const w = k < h - 2 ? 2 : 1;
        px(ctx, x, base - k, k < h - 1 ? g[1] : g[3], w, 1);
        if (w === 2) px(ctx, x, base - k, g[2]);
      }
      px(ctx, x + 1, base, g[0]);
    }
    px(ctx, 8, 3, g[3]);
  });
  return finish(c, 0, 0, { x: 8, y: 15, rx: 7, ry: 2 });
}

function mineCrate(variant) {
  const c = paint(16, 16, (ctx) => {
    px(ctx, 2, 3, WOOD[2], 12, 12);
    for (let x = 2; x < 14; x += 3) px(ctx, x, 3, WOOD[1], 1, 12); // planks
    px(ctx, 2, 3, WOOD[3], 12, 1);
    px(ctx, 2, 14, WOOD[0], 12, 1);
    px(ctx, 2, 6, IRON[1], 12, 1); // iron bands
    px(ctx, 2, 11, IRON[1], 12, 1);
    for (const x of [3, 12]) {
      px(ctx, x, 6, IRON[3]);
      px(ctx, x, 11, IRON[3]);
    }
    if (variant % 2) {
      px(ctx, 5, 8, WOOD[0], 6, 1); // a stencilled mark
      px(ctx, 7, 7, WOOD[0], 2, 3);
    }
  });
  return finish(c, 0, 0, { x: 8, y: 15, rx: 7, ry: 2 });
}

function ladderDown(tier) {
  const r = ROCK_RAMPS[tierOf(tier)];
  const c = paint(16, 16, (ctx) => {
    // rim of the hole
    for (let y = 2; y < 15; y++) {
      for (let x = 1; x < 15; x++) {
        const dx = (x + 0.5 - 8) / 7;
        const dy = (y + 0.5 - 8.5) / 6.2;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        if (d > 0.62) px(ctx, x, y, dy < 0 ? r[3] : r[1]);
        else px(ctx, x, y, d > 0.4 ? '#140e12' : '#08060a');
      }
    }
    // ladder top: two rails and rungs disappearing into the dark
    px(ctx, 5, 1, WOOD[3], 1, 11);
    px(ctx, 10, 1, WOOD[3], 1, 11);
    px(ctx, 5, 1, WOOD[4], 1, 2);
    px(ctx, 10, 1, WOOD[4], 1, 2);
    for (const [y, c] of [[4, WOOD[3]], [7, WOOD[2]], [10, WOOD[1]]]) px(ctx, 6, y, c, 4, 1);
  });
  return finish(c, 0, 0, null);
}

function ladderUp() {
  const c = paint(16, 34, (ctx) => {
    for (const x of [4, 11]) {
      px(ctx, x, 0, WOOD[2], 1, 33);
      px(ctx, x, 0, WOOD[3], 1, 1);
      px(ctx, x + 1, 2, WOOD[1], 1, 31);
    }
    for (let y = 3; y < 33; y += 5) {
      px(ctx, 5, y, WOOD[3], 6, 1);
      px(ctx, 5, y + 1, WOOD[1], 6, 1);
    }
    px(ctx, 3, 32, WOOD[0], 3, 2); // feet set in the floor
    px(ctx, 10, 32, WOOD[0], 3, 2);
  });
  return finish(c, 0, -18, { x: 8, y: 16, rx: 6, ry: 1 });
}

function lift() {
  const c = paint(18, 30, (ctx) => {
    px(ctx, 8, 0, '#6a727e', 1, 6); // cable
    px(ctx, 9, 0, '#2a2e36', 1, 6);
    px(ctx, 2, 6, IRON[1], 14, 2); // cage top
    px(ctx, 2, 6, IRON[3], 14, 1);
    px(ctx, 2, 26, IRON[0], 14, 2); // floor plate
    px(ctx, 2, 26, IRON[2], 14, 1);
    for (const x of [2, 15]) px(ctx, x, 8, IRON[2], 1, 18);
    for (let x = 5; x < 15; x += 3) px(ctx, x, 8, IRON[1], 1, 18); // bars
    px(ctx, 3, 8, '#1a1418', 12, 18); // dark inside, behind the bars
    for (let x = 5; x < 15; x += 3) px(ctx, x, 8, IRON[2], 1, 18);
    px(ctx, 3, 16, IRON[1], 12, 1); // cross bar
    // lever box on the side post
    px(ctx, 0, 16, WOOD[1], 3, 5);
    px(ctx, 0, 16, WOOD[3], 3, 1);
    px(ctx, 1, 12, IRON[3], 1, 4); // lever
    px(ctx, 0, 11, '#c84a3a', 3, 2); // knob
    px(ctx, 0, 11, '#f08a6a');
  });
  return finish(c, -1, -12, { x: 9, y: 16, rx: 8, ry: 2 });
}

function mineChest(opened) {
  const c = paint(16, 18, (ctx) => {
    const w = ['#3a1e14', '#5c2e1e', '#7e4028', '#a05634'];
    const g = ['#7a5a18', '#c8961a', '#f0c040', '#fff0a0'];
    // body
    px(ctx, 1, 8, w[2], 14, 9);
    px(ctx, 1, 16, w[0], 14, 1);
    px(ctx, 1, 8, w[1], 1, 9);
    px(ctx, 14, 8, w[1], 1, 9);
    for (const x of [1, 7, 14]) px(ctx, x, 8, g[1], x === 7 ? 2 : 1, 9); // gold bands
    if (opened) {
      px(ctx, 1, 1, w[1], 14, 4); // lid standing open, seen from inside
      px(ctx, 2, 2, w[0], 12, 2);
      px(ctx, 1, 1, g[1], 14, 1);
      px(ctx, 2, 5, '#140c0a', 12, 3); // dark empty inside
      px(ctx, 1, 7, g[2], 14, 1);
    } else {
      px(ctx, 1, 4, w[3], 14, 4); // domed lid
      px(ctx, 2, 3, w[3], 12, 1);
      px(ctx, 3, 3, shade(w[3], 0.2), 6, 1);
      px(ctx, 1, 7, g[1], 14, 1);
      px(ctx, 1, 4, g[1], 1, 4);
      px(ctx, 14, 4, g[1], 1, 4);
      px(ctx, 7, 3, g[2], 2, 5);
      px(ctx, 7, 9, g[2], 2, 3); // lock plate
      px(ctx, 7, 10, '#2a1a08', 2, 1);
      px(ctx, 7, 9, g[3]);
    }
  });
  return finish(c, 0, -2, { x: 8, y: 16, rx: 7, ry: 2 });
}

function stalagmite(variant, tier) {
  const r = ROCK_RAMPS[tierOf(tier)];
  const tall = 12 + ((variant | 0) % 3) * 4;
  const c = paint(16, 24, (ctx) => {
    const base = 22;
    for (let k = 0; k < tall; k++) {
      const w = Math.max(1, Math.round(6 * (1 - k / tall) + 0.5));
      const y = base - k;
      for (let i = -w; i <= w; i++) {
        const v = -i / Math.max(1, w);
        px(ctx, 8 + i, y, r[v > 0.45 ? 3 : v > -0.2 ? 2 : v > -0.7 ? 1 : 0]);
      }
      if (k % 4 === 1) px(ctx, 8 - w + 1, y, r[1], w, 1); // growth rings
    }
    if ((variant | 0) % 2) {
      // a small sister spike
      for (let k = 0; k < 6; k++) px(ctx, 12, base - k, r[k > 3 ? 3 : 2], Math.max(1, 3 - (k >> 1)), 1);
    }
    if (tierOf(tier) === 1) px(ctx, 8, base - tall + 1, FROST[1], 1, 2);
    if (tierOf(tier) === 2) px(ctx, 7, base - 4, EMBER[0], 1, 2);
  });
  return finish(c, 0, -8, { x: 8, y: 15, rx: 6, ry: 2 });
}

const CRYSTAL_COL = ['#a070e0', '#70d8f0', '#f08a40'];
function caveCrystal(variant, tier) {
  const col = CRYSTAL_COL[tierOf(tier)];
  const g = [shade(col, -0.5), shade(col, -0.2), col, shade(col, 0.55)];
  const r = ROCK_RAMPS[tierOf(tier)];
  const c = paint(16, 24, (ctx) => {
    rockBlob(ctx, 8, 19, 6, 3, 990 + (variant | 0), r);
    const shards = [[7, 18, 13, -1], [9, 18, 9, 1], [4, 19, 7, -1], [12, 19, 6, 1]];
    shards.forEach(([x, base, h, lean], i) => {
      if (i === 3 && (variant | 0) % 2) return;
      for (let k = 0; k < h; k++) {
        const xx = x + Math.round((lean * k) / 6);
        const w = k < h - 3 ? 2 : 1;
        px(ctx, xx, base - k, g[1], w, 1);
        px(ctx, xx, base - k, g[2]);
        if (k > h - 3) px(ctx, xx, base - k, g[3]);
      }
      px(ctx, x + 1, base, g[0]);
    });
  });
  return finish(c, 0, -8, { x: 8, y: 15, rx: 6, ry: 2 });
}

function smeltingKiln() {
  const s = ['#4a4448', '#6a6268', '#8c8488', '#aea6a8'];
  const c = paint(18, 28, (ctx) => {
    // chimney
    px(ctx, 9, 0, s[1], 5, 8);
    px(ctx, 9, 0, s[2], 5, 1);
    px(ctx, 13, 1, s[0], 1, 7);
    // domed body of fieldstones
    for (let y = 7; y < 26; y++) {
      const w = y < 11 ? 4 + (y - 7) * 1.5 : 8;
      for (let x = Math.round(9 - w); x <= Math.round(8 + w); x++) {
        const cell = hash2(Math.floor((x + (Math.floor(y / 3) % 2) * 2) / 4), Math.floor(y / 3), 1201);
        let c = s[1 + Math.floor(cell * 3)];
        if (y % 3 === 0 || (x + (Math.floor(y / 3) % 2) * 2) % 4 === 0) c = s[0];
        if (x > 13) c = shade(c, -0.15);
        px(ctx, x, y, c);
      }
    }
    // fire mouth
    px(ctx, 5, 17, '#1a0e0c', 8, 7);
    px(ctx, 6, 16, '#1a0e0c', 6, 1);
    px(ctx, 4, 24, '#2e1c18', 10, 1);
    px(ctx, 5, 23, '#3a2418', 8, 1); // ash
    // clay crucible lip on top
    px(ctx, 4, 7, '#a8643c', 6, 2);
    px(ctx, 4, 7, '#d08850', 6, 1);
    px(ctx, 1, 25, s[0], 16, 1);
  });
  return finish(c, -1, -12, { x: 9, y: 16, rx: 8, ry: 2 });
}

function mineEntrance(season) {
  const W = 56;
  const H = 54;
  // a buttress of ridge rock, cut in the same strata as the cliff faces, with a timbered shaft mouth
  const r = ['#4a4450', '#5a5260', '#6a6270', '#7a7280', '#8e8794'];
  const top = (x) => Math.round(5 + Math.abs(x - W / 2) * 0.18 + (valueNoise(x, 0, 6, 1301) - 0.5) * 6);
  const c = paint(W, H, (ctx) => {
    for (let x = 1; x < W - 1; x++) {
      const t = top(x);
      for (let y = t; y < H; y++) {
        const strata = Math.floor((y + Math.round((valueNoise(x, 0, 11, 1303) - 0.5) * 6)) / 4);
        let col = r[1 + Math.floor(hash2(strata, Math.floor(x / 7), 1305) * 3)];
        if ((y + Math.round(valueNoise(x, 0, 9, 1307) * 4)) % 4 === 0) col = shade(col, -0.16);
        if (hash2(Math.floor(x / 5), strata, 1309) < 0.08 && x % 5 === 0) col = shade(col, -0.28);
        if (x < 5 || x > W - 6) col = shade(col, -0.12 - (x < 5 ? (5 - x) : (x - (W - 6))) * 0.04); // rounded flanks
        if (y - t < 2) col = r[4]; // lit lip
        else if (y - t < 4 && season !== 'winter' && valueNoise(x, y, 4, 1311) > 0.45) col = hash2(x, y, 1313) < 0.5 ? '#4e7a3e' : '#62924a'; // grass over the top
        if (season === 'winter' && y - t < 3) col = y - t < 2 ? '#f2f7fb' : '#d6e2ee';
        px(ctx, x, y, col);
      }
    }
    // the dark mouth (arched)
    const top0 = 22;
    for (let y = top0; y < H; y++) {
      for (let x = 17; x < 39; x++) {
        const ax = (x + 0.5 - 28) / 11;
        const ay = (y - (top0 + 9)) / 9;
        if (y < top0 + 9 && ax * ax + ay * ay > 1) continue;
        const depth = Math.min(1, (y - top0) / 26);
        px(ctx, x, y, depth < 0.25 ? '#0c080c' : depth < 0.6 ? '#16101a' : '#1e1620');
      }
    }
    // timber frame
    px(ctx, 15, 28, WOOD[2], 3, H - 28);
    px(ctx, 15, 28, WOOD[3], 1, H - 28);
    px(ctx, 38, 28, WOOD[2], 3, H - 28);
    px(ctx, 38, 28, WOOD[3], 1, H - 28);
    px(ctx, 13, 26, WOOD[1], 30, 3);
    px(ctx, 13, 26, WOOD[3], 30, 1);
    px(ctx, 13, 28, WOOD[0], 30, 1);
    for (let k = 0; k < 5; k++) {
      px(ctx, 18 + k, 29 + k, WOOD[1], 1, 1);
      px(ctx, 37 - k, 29 + k, WOOD[1], 1, 1);
    }
    // a sign board hanging from the lintel: a pick-and-shovel pictogram, no text
    px(ctx, 24, 29, WOOD[3], 9, 6);
    px(ctx, 24, 34, WOOD[1], 9, 1);
    px(ctx, 25, 28, '#2a2018', 1, 1);
    px(ctx, 31, 28, '#2a2018', 1, 1);
    for (let k = 0; k < 4; k++) px(ctx, 26 + k, 30 + k, '#3a3436');
    px(ctx, 26, 30, '#6a7280', 2, 1);
    for (let k = 0; k < 4; k++) px(ctx, 30 - k, 30 + k, '#5a3a22');
    // rails coming out of the dark onto the path
    for (let y = 40; y < H; y++) {
      const spread = Math.round((y - 40) * 0.35);
      px(ctx, 24 - spread, y, '#8a8c94');
      px(ctx, 32 + spread, y, '#8a8c94');
      if (y % 4 === 1) px(ctx, 23 - spread, y, WOOD[1], 11 + spread * 2, 1);
    }
    // foot of the rock: a dark line where it meets the ground
    for (let x = 1; x < W - 1; x++) if (x < 15 || x > 40) px(ctx, x, H - 1, r[0]);
  });
  // footprint 3×2 tiles (48×32); the sprite rises 22 px above it
  return finish(c, -4, -22, { x: 24, y: 32, rx: 24, ry: 3 });
}

/** Types this module draws. */
export const MINE_TYPES = new Set([
  'mine_entrance', 'mine_rock', 'ore_node', 'gem_node', 'mine_crate', 'ladder_down', 'ladder_up', 'lift',
  'mine_chest', 'stalagmite', 'cave_crystal', 'smelting_kiln',
]);

const flag = (obj, k) => obj?.[k] ?? obj?.data?.[k];

/** Cache key part (beyond type, tier, season) for an object. */
export function mineKey(obj) {
  switch (obj.type) {
    case 'ore_node': return String(flag(obj, 'ore') || 'copper');
    case 'gem_node': return String(flag(obj, 'gem') || 'quartz');
    case 'mine_chest': return flag(obj, 'opened') ? 'open' : 'shut';
    default: return String(obj.variant | 0);
  }
}

export function mineSprite(obj, tier = 0, season = 'spring') {
  const v = obj.variant | 0;
  switch (obj.type) {
    case 'mine_entrance': return mineEntrance(season);
    case 'mine_rock': return mineRockSprite(v, tier);
    case 'ore_node': return oreNode(flag(obj, 'ore'), tier);
    case 'gem_node': return gemNode(flag(obj, 'gem'), tier);
    case 'mine_crate': return mineCrate(v);
    case 'ladder_down': return ladderDown(tier);
    case 'ladder_up': return ladderUp();
    case 'lift': return lift();
    case 'mine_chest': return mineChest(!!flag(obj, 'opened'));
    case 'stalagmite': return stalagmite(v, tier);
    case 'cave_crystal': return caveCrystal(v, tier);
    case 'smelting_kiln': return smeltingKiln();
    default: return mineRockSprite(v, tier);
  }
}

// ------------------------------------------------------------------ per-frame overlays
export const MINE_OVERLAY_TYPES = new Set(['smelting_kiln', 'cave_crystal', 'ladder_up', 'gem_node', 'mine_chest']);

function glint(ctx, x, y, k, col = '255,250,220') {
  const s = k < 0.5 ? k * 2 : (1 - k) * 2;
  const r = s > 0.66 ? 2 : s > 0.25 ? 1 : 0;
  ctx.fillStyle = `rgba(${col},${(0.35 + s * 0.65).toFixed(3)})`;
  ctx.fillRect(x, y, 1, 1);
  if (r > 0) {
    ctx.fillRect(x - r, y, r, 1);
    ctx.fillRect(x + 1, y, r, 1);
    ctx.fillRect(x, y - r, 1, r);
    ctx.fillRect(x, y + 1, 1, r);
  }
}

/** x, y = screen pixel of the footprint top-left. Reads obj.working, obj.ready, obj.bar, obj.opened live. */
export function drawMineOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const t = Number.isFinite(time) ? time : 0;
  const ph = hash2(obj.tx | 0, obj.ty | 0, 1401);
  switch (obj.type) {
    case 'smelting_kiln': {
      const oy = y - 12; // sprite top (ox -1)
      if (flag(obj, 'working')) {
        // flames in the mouth
        for (let i = 0; i < 6; i++) {
          const f = Math.sin(t * 11 + i * 1.7 + ph * 6);
          const h = 2 + Math.round((f + 1) * 1.5);
          px(ctx, x + 4 + i, oy + 24 - h, i % 2 ? '#f6a040' : '#e8602a', 1, h);
          if (f > 0.4) px(ctx, x + 4 + i, oy + 24 - h - 1, '#fff0a0');
        }
        px(ctx, x + 4, oy + 23, '#ffd070', 6, 1);
        // smoke from the chimney
        for (let k = 0; k < 4; k++) {
          const p = (t * 0.35 + k / 4 + ph) % 1;
          const r = 1 + Math.round(p * 2.5);
          ctx.fillStyle = `rgba(200,196,206,${((1 - p) * 0.5).toFixed(3)})`;
          ctx.fillRect(Math.round(x + 10 + Math.sin(p * 5 + k) * 2 + p * 4) - r, Math.round(oy - p * 18) - r, r * 2, r * 2);
        }
      }
      if (flag(obj, 'ready')) {
        const bar = flag(obj, 'bar') || 'copper_bar';
        const bob = Math.round(Math.sin(t * 3 + ph * 6));
        ctx.drawImage(miniIcon(bar, 7), x + 4, oy - 6 + bob);
      }
      return;
    }
    case 'cave_crystal': {
      const k = (t * 0.4 + ph) % 1;
      if (k < 0.35) glint(ctx, x + 6 + Math.round(ph * 4), y - 2, k / 0.35, '240,248,255');
      return;
    }
    case 'gem_node': {
      const k = (t * 0.3 + ph) % 1;
      if (k < 0.25) glint(ctx, x + 8, y + 4, k / 0.25);
      return;
    }
    case 'mine_chest': {
      if (flag(obj, 'opened')) return;
      const k = (t * 0.5 + ph) % 1;
      if (k < 0.3) glint(ctx, x + 11, y + 2, k / 0.3, '255,240,160');
      return;
    }
    case 'ladder_up': {
      // dust motes drifting down through the light from above
      for (let i = 0; i < 4; i++) {
        const p = (t * 0.12 + i / 4 + ph) % 1;
        ctx.fillStyle = `rgba(255,248,220,${(Math.sin(p * Math.PI) * 0.7).toFixed(3)})`;
        ctx.fillRect(x + 3 + Math.round(hash2(i, 1, ph * 100) * 10 + Math.sin(t + i) * 1.5), y - 18 + Math.round(p * 30), 1, 1);
      }
      return;
    }
  }
}
