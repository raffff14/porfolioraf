// Inventory item icons: one hand-built 16x16 pixel icon per item id, drawn procedurally and cached.
// itemIcon(id, quality) → 16x16 canvas (quality > 0 bakes a star bottom-left)
// drawItemIcon(ctx, id, x, y, { quality, qty, scale }) → icon + stack count bottom-right
import { paint, selOutline } from './pixel.js';
import { P, shade } from './palette.js';
import { drawOutlinedText } from './font.js';
import { ITEMS, QUALITY } from '../data/items.js';
import { CROPS } from '../data/crops.js';
import { ARTISAN } from '../data/industry.js';
import { FARM_ICONS } from './farmIcons.js';
import { MINE_ICONS } from './mineIcons.js';
import { DEEP_ICONS } from './deepIcons.js'; // Phase 3 bombs, glow jar, glowcap, shell boots, rings, lamps
import { STORY_ICONS } from './storyIcons.js';
import { homeIconDrawer } from './homeIcons.js';
import { artisanIconDrawer } from './artisanIcons.js'; // Phase 1 artisan crafts and goods
import { SHORE_ICONS } from './shoreIcons.js'; // Wendmouth Strand + Glimmer Dell finds, keepsakes and sea fish
import { modernIconDrawer } from './modernIcons.js'; // Phase 2 cordless tools, the pocket phone, modern snacks and furniture
import { pastureIconDrawer } from './pastureSprites.js'; // Phase 3 incubator
import { ROMANCE_ICONS } from './romanceIcons.js'; // Phase 2 romance items
import { orchardIconDrawer } from './orchardIcons.js'; // Phase 3 tree fruit, saplings and crosses
import { nightIconDrawer } from './nightSprites.js'; // Phase 4 night events: skyglass, frost fern, the Strange nights list
import { FEST_ICONS } from './festSprites.js'; // Phase 4 festivals: kites, stall keepsakes, theme pieces
import { LEGEND_ICONS } from './legendIcons.js'; // Phase 4 the Old Ones, their mounts, river finds

const cache = new Map();

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** 4-tone ramp from one colour: [deep, dark, base, light]. */
const ramp4 = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];

/** Shaded ellipse lit from the top-left. */
function oval(ctx, cx, cy, rx, ry, r) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const v = Math.sqrt(1 - d) * 0.55 - dx * 0.35 - dy * 0.45;
      px(ctx, x, y, r[v < -0.1 ? 0 : v < 0.25 ? 1 : v < 0.6 ? 2 : 3]);
    }
  }
}

/** Bresenham line. */
function line(ctx, x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    px(ctx, x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

const STEEL = ['#4e545e', '#7c848e', '#aeb6c0', '#e4e9ee'];
const COPPER = ['#6a3a22', '#a8602e', '#d8904c', '#f4c48a'];
const HANDLE = ['#553420', '#8a5a34', '#b07a4c'];
const LEAF = ['#215638', '#2d703d', '#3f9049', '#62b257'];

// M5: Marta's upgrades — tier 2 iron, tier 3 gold (tier 0 steel and tier 1 copper unchanged)
const IRON_T = ['#2e343e', '#5c6672', '#98a4b2', '#e2ecf4'];
const GOLD_T = ['#7a5410', '#c8961a', '#f0c840', '#fff4b0'];
function metalFor(id) {
  const tier = ITEMS[id]?.tier || 0;
  return tier >= 3 ? GOLD_T : tier >= 2 ? IRON_T : tier >= 1 ? COPPER : STEEL;
}

/** Diagonal wooden handle, bottom-left → top-right, 2px thick with a lit edge. */
function handle(ctx, x0, y0, x1, y1) {
  line(ctx, x0 + 1, y0, x1 + 1, y1, HANDLE[0]);
  line(ctx, x0, y0, x1, y1, HANDLE[1]);
  line(ctx, x0, y0 - 1, x1, y1 - 1, HANDLE[2]);
}

// ------------------------------------------------------------------ tools
const TOOLS = {
  hoe(ctx, id) {
    const m = metalFor(id);
    handle(ctx, 2, 14, 10, 5);
    px(ctx, 9, 2, m[1], 2, 5); // neck
    px(ctx, 9, 2, m[2], 1, 5);
    px(ctx, 10, 6, m[1], 4, 3); // blade
    px(ctx, 10, 6, m[3], 4, 1);
    px(ctx, 13, 7, m[0], 1, 2);
  },
  watering_can(ctx, id) {
    const m = (ITEMS[id]?.tier || 0) >= 1 ? metalFor(id) : ['#2f5a5a', '#3f7f7a', '#5aa39a', '#9ad6c8'];
    px(ctx, 3, 7, m[1], 8, 7); // body
    px(ctx, 3, 7, m[2], 7, 5);
    px(ctx, 4, 8, m[3], 2, 3);
    px(ctx, 3, 13, m[0], 8, 1);
    px(ctx, 3, 9, m[0], 8, 1); // band
    px(ctx, 3, 9, m[1], 1, 1);
    // spout
    line(ctx, 11, 11, 14, 5, m[1]);
    line(ctx, 11, 10, 13, 6, m[2]);
    px(ctx, 13, 4, m[3], 2, 2);
    // handle
    px(ctx, 4, 4, m[1], 6, 1);
    px(ctx, 3, 5, m[1], 1, 2);
    px(ctx, 10, 5, m[1], 1, 2);
    px(ctx, 5, 4, m[3], 3, 1);
  },
  axe(ctx, id) {
    const m = metalFor(id);
    handle(ctx, 3, 14, 10, 3);
    // head wedge on the right of the handle tip
    px(ctx, 10, 2, m[1], 3, 6);
    px(ctx, 13, 1, m[1], 1, 8);
    px(ctx, 14, 2, m[2], 1, 6);
    px(ctx, 10, 2, m[2], 3, 2);
    px(ctx, 11, 2, m[3], 2, 1);
    px(ctx, 10, 7, m[0], 4, 1);
    px(ctx, 8, 3, m[1], 2, 3); // back of head
  },
  pickaxe(ctx, id) {
    const m = metalFor(id);
    handle(ctx, 3, 14, 9, 5);
    // curved pick head across the handle top
    line(ctx, 2, 5, 5, 2, m[1]);
    line(ctx, 5, 2, 9, 1, m[2]);
    line(ctx, 9, 1, 12, 2, m[2]);
    line(ctx, 12, 2, 14, 6, m[1]);
    line(ctx, 3, 5, 6, 3, m[3]);
    line(ctx, 6, 2, 10, 2, m[3]);
    px(ctx, 8, 3, m[0], 3, 2); // socket
    px(ctx, 14, 7, m[0]);
    px(ctx, 2, 6, m[0]);
  },
  scythe(ctx, id) {
    const m = metalFor(id);
    handle(ctx, 4, 14, 9, 2);
    px(ctx, 6, 9, HANDLE[2], 2, 1); // grip peg
    // long curved blade sweeping left from the top
    line(ctx, 9, 2, 2, 2, m[2]);
    line(ctx, 9, 3, 3, 3, m[1]);
    line(ctx, 2, 3, 1, 5, m[1]);
    line(ctx, 8, 1, 3, 1, m[3]);
    px(ctx, 1, 5, m[0]);
    px(ctx, 9, 1, m[0], 2, 3);
  },
};

// ------------------------------------------------------------------ produce
function leafTop(ctx, x, y, c = LEAF) {
  px(ctx, x, y, c[2], 2, 2);
  px(ctx, x - 2, y - 1, c[1], 2, 2);
  px(ctx, x + 2, y - 1, c[2], 2, 2);
  px(ctx, x, y - 2, c[3], 2, 1);
}

const PRODUCE = {
  radish(ctx) {
    const r = ramp4('#d94a6a');
    oval(ctx, 8, 10, 4.5, 4, r);
    px(ctx, 8, 14, '#f4e6e0', 1, 2);
    px(ctx, 6, 8, '#fbe0e8');
    for (const [x, y, c] of [[6, 2, 2], [9, 1, 3], [11, 3, 2], [8, 4, 1]]) px(ctx, x, y, LEAF[c], 2, 3);
    px(ctx, 8, 5, LEAF[1], 1, 2);
  },
  potato(ctx) {
    const r = ramp4('#c8a060');
    oval(ctx, 8, 9, 6, 4.5, r);
    for (const [x, y] of [[5, 8], [9, 7], [11, 10], [7, 11]]) px(ctx, x, y, r[0]);
    px(ctx, 5, 6, r[3], 2, 1);
  },
  strawberry(ctx) {
    const r = ramp4('#e0384a');
    for (let y = 5; y < 15; y++) {
      const half = Math.max(0, Math.round(5 - Math.max(0, y - 8) * 0.75));
      for (let x = 8 - half; x < 8 + half; x++) {
        const v = (x < 7 ? 1 : 0) + (y < 9 ? 1 : 0) - (x > 10 ? 1 : 0);
        px(ctx, x, y, r[Math.max(0, Math.min(3, 1 + v))]);
      }
    }
    for (const [x, y] of [[5, 7], [8, 8], [10, 7], [6, 10], [9, 11], [7, 13], [11, 9]]) px(ctx, x, y, '#f7e08a');
    px(ctx, 4, 4, LEAF[2], 8, 2);
    px(ctx, 6, 3, LEAF[3], 4, 1);
    px(ctx, 7, 1, LEAF[1], 2, 2);
  },
  cabbage(ctx) {
    oval(ctx, 8, 9, 6.5, 5.5, ramp4('#6fae4a'));
    oval(ctx, 8, 8, 4.5, 4, ramp4('#a8d878'));
    line(ctx, 8, 5, 8, 12, '#d8f0b8');
    line(ctx, 8, 9, 5, 7, '#c8e8a0');
    line(ctx, 8, 10, 11, 8, '#c8e8a0');
  },
  green_bean(ctx) {
    const r = ramp4('#7cc257');
    for (let i = 0; i < 10; i++) {
      const x = 3 + i;
      const y = 4 + Math.round(Math.sin(i * 0.4) * 2 + i * 0.3);
      px(ctx, x, y, r[1], 1, 3);
      px(ctx, x, y, r[2], 1, 2);
      px(ctx, x, y, r[3]);
    }
    for (let i = 0; i < 9; i++) {
      const x = 4 + i;
      const y = 9 + Math.round(Math.sin(i * 0.5 + 1) * 1.5 + i * 0.25);
      px(ctx, x, y, r[1], 1, 3);
      px(ctx, x, y, r[2], 1, 2);
    }
    px(ctx, 2, 4, LEAF[1], 1, 2);
    px(ctx, 3, 9, LEAF[1], 1, 2);
  },
  tomato(ctx) {
    oval(ctx, 8, 9.5, 6, 5, ramp4('#e04a3a'));
    px(ctx, 5, 6, '#ffb0a0', 2, 1);
    px(ctx, 5, 7, '#ff8a78');
    // star calyx
    px(ctx, 6, 4, LEAF[2], 5, 1);
    px(ctx, 8, 3, LEAF[2], 1, 3);
    px(ctx, 7, 5, LEAF[1]);
    px(ctx, 9, 5, LEAF[1]);
    px(ctx, 8, 2, LEAF[3]);
  },
  corn(ctx) {
    // diagonal ear, kernels in a grid, husk leaves at the base
    for (let i = 0; i < 9; i++) {
      const x = 4 + i;
      const y = 11 - i;
      for (let k = -1; k <= 2; k++) {
        const kc = (i + k) % 2 === 0 ? '#f2d04a' : k > 0 ? '#c89a2a' : '#ffe68a';
        px(ctx, x + k, y + k, kc);
      }
    }
    line(ctx, 2, 14, 7, 9, LEAF[1]);
    line(ctx, 3, 14, 9, 11, LEAF[2]);
    line(ctx, 1, 12, 5, 8, LEAF[3]);
    px(ctx, 13, 1, '#e8c890', 2, 1);
  },
  melon(ctx) {
    const r = ramp4('#8ac85a');
    oval(ctx, 8, 9, 6.5, 5.5, r);
    for (const sx of [5, 8, 11]) {
      for (let y = 4; y < 15; y++) {
        const dy = (y - 9) / 5.5;
        if (dy * dy > 0.95) continue;
        const x = Math.round(8 + (sx - 8) * Math.sqrt(1 - dy * dy));
        px(ctx, x, y, '#3f7a2e');
      }
    }
    px(ctx, 4, 6, '#d8f0b0', 2, 1);
    px(ctx, 8, 2, '#6a5a30', 1, 2);
  },
  blueberry(ctx) {
    const r = ramp4('#4a6ad8');
    for (const [x, y] of [[5, 6], [10, 7], [7, 10], [11, 11], [4, 11]]) {
      oval(ctx, x, y, 2.6, 2.6, r);
      px(ctx, x - 1, y - 1, '#c8d8ff');
    }
    px(ctx, 6, 4, '#2a3a7a', 2, 1);
    px(ctx, 7, 2, LEAF[2], 3, 2);
  },
  hot_pepper(ctx) {
    const r = ramp4('#e8542a');
    for (let i = 0; i < 9; i++) {
      const x = 5 + i * 0.7;
      const y = 4 + i;
      const w = i < 6 ? 3 : i < 8 ? 2 : 1;
      px(ctx, x, y, r[1], w, 1);
      px(ctx, x, y, r[2], Math.max(1, w - 1), 1);
      if (i > 0 && i < 6) px(ctx, x, y, r[3]);
    }
    px(ctx, 4, 2, LEAF[1], 4, 2);
    px(ctx, 5, 1, LEAF[3], 1, 1);
  },
  sunflower(ctx) {
    const pet = ramp4('#f3c83a');
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const x = Math.round(8 + Math.cos(ang) * 5);
      const y = Math.round(8 + Math.sin(ang) * 5);
      px(ctx, x - 1, y - 1, pet[a % 3 === 0 ? 3 : 2], 2, 2);
    }
    oval(ctx, 8, 8, 3.2, 3.2, ['#3a2414', '#5a3a1c', '#7a5226', '#9a6a34']);
    px(ctx, 7, 7, '#c89a4a');
    px(ctx, 9, 9, '#2a180c');
  },
  pumpkin(ctx) {
    const r = ramp4('#e8862a');
    oval(ctx, 8, 9.5, 7, 5, r);
    for (const sx of [5, 8, 11]) {
      for (let y = 6; y < 15; y++) {
        const dy = (y - 9.5) / 5;
        if (dy * dy > 0.85) continue;
        px(ctx, Math.round(8 + (sx - 8) * Math.sqrt(1 - dy * dy)), y, r[0]);
      }
    }
    px(ctx, 4, 7, '#ffd09a', 2, 1);
    px(ctx, 7, 2, '#5a3a1c', 2, 3);
    px(ctx, 7, 2, '#7a5a2c');
    px(ctx, 9, 3, LEAF[2], 2, 1);
  },
  carrot(ctx) {
    const r = ramp4('#f08a2a');
    for (let i = 0; i < 10; i++) {
      const x = 4 + i;
      const y = 5 + i;
      const w = Math.max(1, 4 - Math.floor(i / 3));
      for (let k = 0; k < w; k++) px(ctx, x - k, y + k - 1, r[k === 0 ? 3 : k === w - 1 ? 1 : 2]);
    }
    px(ctx, 7, 9, r[0]);
    px(ctx, 10, 12, r[0]);
    line(ctx, 3, 4, 1, 1, LEAF[2]);
    line(ctx, 4, 3, 4, 0, LEAF[3]);
    line(ctx, 5, 4, 7, 1, LEAF[1]);
  },
  eggplant(ctx) {
    const r = ramp4('#6a3a8a');
    oval(ctx, 9, 10, 4.5, 5, r);
    oval(ctx, 7, 6, 3, 3, r);
    px(ctx, 6, 5, '#c8a8e0', 1, 2);
    px(ctx, 4, 2, LEAF[2], 5, 2);
    px(ctx, 5, 4, LEAF[1], 3, 1);
    px(ctx, 3, 1, LEAF[3], 2, 1);
  },
  cranberry(ctx) {
    const r = ramp4('#c8283a');
    for (const [x, y] of [[5, 7], [10, 6], [8, 11], [12, 11], [4, 12]]) {
      oval(ctx, x, y, 2.4, 2.2, r);
      px(ctx, x - 1, y - 1, '#ff9aa0');
    }
    line(ctx, 6, 3, 10, 2, '#5a3a24');
    px(ctx, 11, 1, LEAF[2], 2, 2);
  },
  beet(ctx) {
    const r = ramp4('#8a2a4a');
    oval(ctx, 8, 10, 4.5, 4, r);
    px(ctx, 8, 14, r[1], 1, 2);
    px(ctx, 6, 8, '#d87a9a');
    line(ctx, 7, 6, 5, 1, '#b03a5a');
    line(ctx, 9, 6, 11, 1, '#b03a5a');
    px(ctx, 3, 1, LEAF[2], 3, 3);
    px(ctx, 10, 0, LEAF[2], 3, 3);
    px(ctx, 4, 1, LEAF[3]);
  },
  frostpea(ctx) {
    const r = ramp4('#9ad8e8');
    for (let i = 0; i < 11; i++) {
      const x = 3 + i;
      const y = 10 - Math.round(Math.sin((i / 10) * Math.PI) * 4);
      px(ctx, x, y, r[1], 1, 4);
      px(ctx, x, y, r[2], 1, 3);
      px(ctx, x, y, r[3]);
    }
    for (const x of [5, 8, 11]) px(ctx, x, 8 - (x === 8 ? 1 : 0), '#e8fbff', 2, 2);
    px(ctx, 2, 10, LEAF[1], 1, 3);
    px(ctx, 1, 9, LEAF[2]);
  },
  winter_kale(ctx) {
    const r = ramp4('#6aa89a');
    for (const [x, y, rx, ry] of [[5, 9, 3.5, 5], [11, 9, 3.5, 5], [8, 7, 4, 6]]) oval(ctx, x, y, rx, ry, r);
    for (let y = 2; y < 14; y += 2) {
      px(ctx, 3 + (y % 4), y, r[3]);
      px(ctx, 12 - (y % 4), y + 1, r[3]);
    }
    line(ctx, 8, 3, 8, 14, '#c8ece4');
    px(ctx, 7, 14, '#4a6a5a', 3, 1);
    for (const [x, y] of [[4, 4], [12, 5], [8, 2]]) px(ctx, x, y, '#f4fbff');
  },
};

// ------------------------------------------------------------------ seeds
const MINI = {
  root: (ctx, c) => { px(ctx, 7, 8, c, 3, 3); px(ctx, 8, 11, c); px(ctx, 7, 6, LEAF[2], 3, 2); },
  bush: (ctx, c) => { px(ctx, 6, 6, LEAF[2], 5, 3); px(ctx, 6, 9, c); px(ctx, 9, 8, c); px(ctx, 8, 10, c); },
  vine: (ctx, c) => { px(ctx, 8, 6, HANDLE[1], 1, 6); px(ctx, 6, 7, c, 2, 2); px(ctx, 9, 9, c, 2, 2); },
  leafy: (ctx, c) => { px(ctx, 6, 7, shade(c, -0.25), 5, 4); px(ctx, 7, 7, c, 3, 3); },
  stalk: (ctx, c) => { px(ctx, 8, 5, LEAF[2], 1, 7); px(ctx, 9, 7, c, 2, 4); },
  flower: (ctx, c) => { px(ctx, 6, 6, c, 5, 5); px(ctx, 7, 7, '#5a3a1c', 3, 3); px(ctx, 8, 11, LEAF[2], 1, 2); },
  fruit: (ctx, c) => { px(ctx, 6, 7, c, 5, 4); px(ctx, 6, 7, shade(c, 0.3), 2, 1); px(ctx, 8, 6, '#5a3a1c'); },
};

function seedPacket(ctx, cropId) {
  const crop = CROPS[cropId];
  const band = crop?.color || '#9a8060';
  px(ctx, 3, 2, '#c9b07a', 10, 13); // paper, shaded right edge
  px(ctx, 3, 2, '#efdcae', 9, 13);
  px(ctx, 3, 2, '#fbefd0', 1, 13);
  px(ctx, 3, 2, shade(band, -0.15), 10, 3); // crimped top band
  for (let x = 3; x < 13; x += 2) px(ctx, x, 2, shade(band, 0.25));
  px(ctx, 3, 4, shade(band, -0.4), 10, 1);
  (MINI[crop?.shape] || MINI.fruit)(ctx, band);
  // seeds spilling at the foot
  px(ctx, 5, 13, '#8a6a3a', 1, 1);
  px(ctx, 9, 13, '#8a6a3a', 1, 1);
  px(ctx, 7, 13, '#6a4a24', 1, 1);
}

// ------------------------------------------------------------------ resources & materials
function log(ctx, x, y, w, bark, ring) {
  px(ctx, x, y, bark[1], w, 5);
  px(ctx, x, y, bark[2], w, 1);
  px(ctx, x, y + 4, bark[0], w, 1);
  for (let i = x + 2; i < x + w; i += 3) px(ctx, i, y + 2, bark[0]);
  px(ctx, x + w, y, ring[0], 3, 5);
  px(ctx, x + w + 1, y + 1, ring[1], 1, 3);
  px(ctx, x + w, y + 2, ring[2]);
}

const MATERIALS = {
  wood(ctx) {
    const bark = ['#4a2e1a', '#7a5236', '#94694a'];
    log(ctx, 2, 9, 9, bark, ['#d6a472', '#bd8858', '#8a5a34']);
    log(ctx, 4, 4, 8, bark, ['#d6a472', '#bd8858', '#8a5a34']);
  },
  hardwood(ctx) {
    const bark = ['#2e1a10', '#4e2e1c', '#6e4428'];
    px(ctx, 2, 5, bark[1], 10, 8);
    px(ctx, 2, 5, bark[2], 10, 2);
    px(ctx, 2, 12, bark[0], 10, 1);
    for (const x of [4, 7, 10]) px(ctx, x, 7, bark[0], 1, 4);
    oval(ctx, 12.5, 9, 2.5, 4, ['#7a4a2a', '#a8683c', '#c8885a', '#e0a878']);
    px(ctx, 12, 8, '#7a4a2a', 1, 2);
  },
  stone(ctx) {
    oval(ctx, 8, 9.5, 6, 4.5, ['#5e5854', '#7d7672', '#9c9590', '#cfc8c0']);
    px(ctx, 10, 8, '#5e5854', 2, 1);
    px(ctx, 6, 11, '#6e6864');
  },
  fiber(ctx) {
    const g = ['#5a7a2a', '#7a9a3a', '#a8c060', '#d0e08a'];
    for (let i = 0; i < 7; i++) {
      const x = 4 + i;
      line(ctx, x, 14, 3 + i * 1.5 | 0, 2, g[i % 4]);
    }
    px(ctx, 4, 9, '#b08850', 8, 2);
    px(ctx, 4, 9, '#d6b07a', 8, 1);
  },
  sap(ctx) {
    const r = ['#8a4a10', '#c07a1e', '#e8a83a', '#ffe09a'];
    for (let y = 3; y < 15; y++) {
      const half = y < 8 ? Math.floor((y - 3) * 0.7) + 1 : Math.round(Math.sqrt(Math.max(0, 1 - ((y - 10.5) / 4.5) ** 2)) * 4.5);
      for (let x = 8 - half; x < 8 + half; x++) px(ctx, x, y, r[x < 7 && y < 11 ? 2 : x > 9 || y > 12 ? 0 : 1]);
    }
    px(ctx, 6, 8, r[3], 1, 3);
    px(ctx, 7, 7, r[3]);
  },
  clay(ctx) {
    oval(ctx, 8, 10, 6, 4, ramp4('#b8643c'));
    oval(ctx, 7, 7, 3.5, 2.5, ramp4('#c87448'));
    px(ctx, 5, 6, '#f0b08a', 2, 1);
  },
  coal(ctx) {
    const r = ['#121018', '#22202c', '#3a3846', '#6a6c80'];
    oval(ctx, 6, 10, 4, 3.5, r);
    oval(ctx, 10, 8, 4, 4, r);
    px(ctx, 9, 6, '#9ab0d0');
    px(ctx, 4, 9, '#8aa0c0');
  },
  copper_ore(ctx) {
    oval(ctx, 8, 9.5, 6, 4.5, ['#4e4844', '#6d6662', '#8c8580', '#bfb8b0']);
    for (const [x, y] of [[5, 8], [9, 7], [11, 10], [7, 11], [6, 10]]) {
      px(ctx, x, y, '#d8804a');
      px(ctx, x + 1, y, '#f4b078');
    }
  },
  copper_bar(ctx) {
    const r = COPPER;
    px(ctx, 2, 8, r[1], 12, 5); // front face
    px(ctx, 3, 6, r[2], 10, 2); // top face
    px(ctx, 4, 6, r[3], 6, 1);
    px(ctx, 2, 12, r[0], 12, 1);
    px(ctx, 13, 8, r[0], 1, 5);
    px(ctx, 3, 9, r[2], 2, 1);
  },
};

// ------------------------------------------------------------------ craftables & fertilizer
const CRAFT = {
  chest(ctx) {
    const w = ['#553420', '#764d2e', '#9c6b43', '#bd8858'];
    px(ctx, 2, 4, w[2], 12, 10);
    px(ctx, 2, 4, w[3], 12, 3); // lid
    px(ctx, 3, 3, w[3], 10, 1);
    px(ctx, 2, 7, w[0], 12, 1);
    px(ctx, 2, 10, w[1], 12, 1);
    px(ctx, 2, 13, w[0], 12, 1);
    for (const x of [2, 13]) px(ctx, x, 4, '#5a5a66', 1, 10);
    px(ctx, 7, 6, P.gold, 2, 3);
    px(ctx, 7, 8, P.goldDark, 2, 1);
  },
  wood_fence(ctx) {
    const w = ['#553420', '#764d2e', '#9c6b43', '#bd8858'];
    for (const x of [3, 11]) {
      px(ctx, x, 3, w[2], 3, 11);
      px(ctx, x, 3, w[3], 1, 11);
      px(ctx, x + 1, 2, w[3], 1, 1);
    }
    for (const y of [6, 10]) {
      px(ctx, 2, y, w[2], 13, 2);
      px(ctx, 2, y, w[3], 13, 1);
    }
  },
  stone_path(ctx) {
    oval(ctx, 5.5, 6, 3.5, 2.5, ['#6e6864', '#8c8580', '#aaa39e', '#cfc8c0']);
    oval(ctx, 11, 7.5, 3.5, 2.5, ['#6e6864', '#8c8580', '#aaa39e', '#cfc8c0']);
    oval(ctx, 7.5, 11.5, 4, 2.5, ['#6e6864', '#8c8580', '#aaa39e', '#cfc8c0']);
  },
  torch(ctx) {
    px(ctx, 7, 7, '#5e3d26', 2, 8);
    px(ctx, 7, 7, '#94694a', 1, 8);
    px(ctx, 6, 6, '#5a5a66', 4, 2);
    px(ctx, 6, 3, P.fire, 4, 3);
    px(ctx, 7, 1, P.fire, 2, 2);
    px(ctx, 7, 3, P.fireLight, 2, 3);
    px(ctx, 7, 4, '#fff6d8', 1, 1);
  },
  scarecrow(ctx) {
    px(ctx, 7, 6, '#5e3d26', 2, 9); // pole
    px(ctx, 2, 7, '#a0523e', 12, 3); // shirt arms
    px(ctx, 5, 7, '#c9634f', 6, 5);
    px(ctx, 1, 8, '#e8c86a', 1, 2); // straw hands
    px(ctx, 14, 8, '#e8c86a', 1, 2);
    px(ctx, 6, 3, '#e6d2a0', 4, 4); // sack head
    px(ctx, 7, 4, P.ink);
    px(ctx, 9, 4, P.ink);
    px(ctx, 4, 2, '#c8a050', 8, 1); // hat brim
    px(ctx, 6, 0, '#b08840', 4, 2);
  },
  sprinkler(ctx) {
    oval(ctx, 8, 11, 5, 2.5, STEEL);
    px(ctx, 7, 5, STEEL[1], 2, 6);
    px(ctx, 7, 5, STEEL[3], 1, 6);
    px(ctx, 5, 5, COPPER[2], 6, 2);
    px(ctx, 5, 5, COPPER[3], 6, 1);
    for (const [x, y] of [[3, 3], [12, 3], [2, 6], [13, 6], [8, 2]]) px(ctx, x, y, '#79b8e8');
  },
};

function sack(ctx, body, band, mark) {
  px(ctx, 3, 5, body[1], 10, 10);
  px(ctx, 3, 5, body[2], 9, 9);
  px(ctx, 4, 6, body[3], 2, 6);
  px(ctx, 3, 14, body[0], 10, 1);
  px(ctx, 5, 2, body[2], 6, 3); // gathered neck
  px(ctx, 4, 1, body[3], 2, 2);
  px(ctx, 10, 1, body[1], 2, 2);
  px(ctx, 5, 4, band, 6, 1);
  mark(ctx);
}

const FERT = {
  basic_fertilizer(ctx) {
    sack(ctx, ['#5a4024', '#8a6a3a', '#b08a52', '#d6b47a'], '#6a4a24', (c) => {
      px(c, 7, 9, LEAF[2], 1, 4);
      px(c, 5, 8, LEAF[3], 2, 2);
      px(c, 8, 7, LEAF[2], 2, 2);
    });
  },
  quality_fertilizer(ctx) {
    sack(ctx, ['#3a3a5a', '#5a5a8a', '#7a7ab0', '#a8a8d8'], P.gold, (c) => {
      px(c, 7, 9, LEAF[3], 1, 4);
      px(c, 5, 8, LEAF[3], 2, 2);
      px(c, 8, 7, LEAF[3], 2, 2);
      px(c, 8, 6, P.gold);
    });
  },
};

// ------------------------------------------------------------------ energy equipment (T1)
const ENERGY = {
  solar_panel(ctx) {
    px(ctx, 1, 2, '#e4e9ee', 14, 1); // frame top
    px(ctx, 1, 2, '#aeb6c0', 1, 9);
    px(ctx, 14, 2, '#7c848e', 1, 9);
    for (let y = 3; y < 10; y++) {
      for (let x = 2; x < 14; x++) {
        const bus = x === 5 || x === 8 || x === 11 || y === 6;
        let c = bus ? '#7f90b0' : y < 4 ? '#3f5f9e' : y < 6 ? '#2e4a86' : y < 8 ? '#243c72' : '#1c3060';
        if (!bus && Math.round(x + (y - 3) * 1.3) === 8) c = '#6f8fd0';
        px(ctx, x, y, c);
      }
    }
    px(ctx, 1, 10, '#4e545e', 14, 2); // lip
    px(ctx, 3, 12, '#aeb6c0', 1, 3); // legs
    px(ctx, 12, 12, '#7c848e', 1, 3);
  },
  battery_bank(ctx) {
    px(ctx, 3, 1, '#f4f6f8', 10, 3);
    px(ctx, 3, 4, '#b8bec8', 10, 1);
    px(ctx, 3, 5, '#d8dce2', 10, 10);
    px(ctx, 3, 5, '#eef0f4', 1, 10);
    px(ctx, 12, 5, '#a8aeb8', 1, 10);
    px(ctx, 4, 6, '#2fa59a', 8, 1);
    px(ctx, 4, 8, '#1e2228', 8, 3);
    for (let i = 0; i < 4; i++) px(ctx, 5 + i * 2, 9, i < 3 ? '#5ad06a' : '#3a4048');
    px(ctx, 5, 12, '#9aa0aa', 6, 1);
    px(ctx, 3, 14, '#5a606a', 10, 1);
    px(ctx, 6, 0, '#7c848e', 1, 1); // terminals
    px(ctx, 9, 0, '#c9534f', 1, 1);
  },
  hybrid_inverter(ctx) {
    px(ctx, 2, 2, '#e8eaee', 12, 11);
    px(ctx, 2, 2, '#f8f9fb', 12, 1);
    px(ctx, 13, 2, '#b8bec8', 1, 11);
    px(ctx, 2, 12, '#a8aeb8', 12, 1);
    px(ctx, 4, 4, '#2a3a3a', 6, 3);
    px(ctx, 5, 5, '#5ad0c0', 4, 1);
    px(ctx, 11, 4, '#5ad06a');
    px(ctx, 3, 10, '#e8862a', 10, 1);
    px(ctx, 7, 13, '#5a606a', 2, 3); // conduit
  },
  grid_meter(ctx) {
    px(ctx, 3, 2, '#7c848e', 10, 12);
    px(ctx, 3, 2, '#aeb6c0', 10, 1);
    px(ctx, 3, 13, '#5a606a', 10, 1);
    oval(ctx, 8, 7, 3.5, 3.5, ['#7c9aa8', '#a8c4d0', '#cfe2ea', '#f4fbff']);
    px(ctx, 8, 7, '#22222a', 2, 1);
    px(ctx, 8, 6, '#22222a', 1, 1);
    px(ctx, 5, 11, '#3f9049', 6, 2);
    px(ctx, 11, 3, '#5ad06a');
    px(ctx, 7, 0, '#22222a', 1, 2); // service cable
  },
  energy_monitor(ctx) {
    px(ctx, 1, 1, '#2e323c', 14, 11);
    px(ctx, 1, 1, '#4e545e', 14, 1);
    px(ctx, 2, 2, '#16222e', 12, 9);
    for (const [x, h, c] of [[3, 3, '#f3c83a'], [5, 5, '#f3c83a'], [8, 4, '#5ad06a'], [10, 6, '#5ad06a'], [12, 2, '#79b8e8']]) px(ctx, x, 10 - h, c, 1, h);
    px(ctx, 2, 10, '#4a6a8a', 12, 1);
    px(ctx, 7, 12, '#4e545e', 2, 2);
    px(ctx, 4, 14, '#3e4450', 8, 1);
  },
  electric_lamp(ctx) {
    px(ctx, 4, 2, '#3e4450', 2, 13);
    px(ctx, 4, 2, '#7c848e', 1, 13);
    px(ctx, 4, 1, '#4e545e', 9, 2);
    px(ctx, 4, 1, '#7c848e', 9, 1);
    px(ctx, 7, 3, '#3e4450', 7, 2);
    px(ctx, 8, 5, '#eaf2ff', 5, 1);
    px(ctx, 9, 5, '#ffffff', 3, 1);
    px(ctx, 9, 6, '#b8d0f0', 3, 1);
    px(ctx, 3, 14, '#2e323a', 4, 1);
  },
  // ---- T2 smart home
  smart_hub(ctx) {
    px(ctx, 11, 0, '#e0483a');
    px(ctx, 11, 1, '#3e4450', 1, 3);
    px(ctx, 3, 3, '#f4f6f8', 10, 3);
    px(ctx, 3, 6, '#b8bec8', 10, 1);
    px(ctx, 3, 7, '#e2e6ec', 10, 8);
    px(ctx, 3, 7, '#f4f6f8', 1, 8);
    px(ctx, 12, 7, '#a8aeb8', 1, 8);
    for (const [dx, dy] of [[2, 0], [2, 1], [1, 2], [0, 2], [-1, 2], [-2, 1], [-2, 0], [-2, -1], [-1, -2], [0, -2], [1, -2], [2, -1]]) px(ctx, 8 + dx, 10 + dy, dx > 0 && dy >= 0 ? '#8fe4f4' : '#3fb0c8');
    px(ctx, 7, 9, '#2e323c', 2, 2);
    px(ctx, 3, 15, '#5a606a', 10, 1);
  },
  irrigation_pump(ctx) {
    px(ctx, 0, 13, '#c9c1b6', 16, 1);
    px(ctx, 0, 14, '#a39b92', 16, 2);
    px(ctx, 0, 7, '#3a6ab0', 2, 6);
    px(ctx, 0, 7, '#6a9ad8', 3, 1);
    px(ctx, 2, 4, '#62b257', 8, 2);
    px(ctx, 2, 6, '#3f9049', 8, 7);
    px(ctx, 2, 6, '#62b257', 1, 7);
    px(ctx, 9, 6, '#2d703d', 1, 7);
    px(ctx, 4, 9, '#f4e6c6', 3, 2);
    px(ctx, 10, 5, '#e4e9ee', 4, 1);
    px(ctx, 10, 6, '#aeb6c0', 4, 3);
    px(ctx, 10, 9, '#7c848e', 4, 2);
    px(ctx, 10, 11, '#4e545e', 4, 1);
    px(ctx, 14, 5, '#2e323c', 1, 7);
    px(ctx, 4, 1, '#4e545e', 4, 3);
    px(ctx, 5, 1, '#f4f6f8', 2, 2);
    px(ctx, 6, 2, '#e0483a');
    px(ctx, 8, 7, '#5ad06a');
  },
  smart_sprinkler(ctx) {
    for (const [x, y] of [[1, 3], [3, 1], [12, 1], [14, 3], [0, 7], [15, 7], [2, 5], [13, 5]]) px(ctx, x, y, '#79bfe8');
    for (const [x, y] of [[4, 2], [11, 2], [1, 5], [14, 5]]) px(ctx, x, y, '#cfeeff');
    px(ctx, 6, 4, '#e8c868', 4, 1);
    px(ctx, 5, 5, '#c9a040', 6, 2);
    px(ctx, 5, 7, '#a07a30', 6, 1);
    px(ctx, 7, 8, '#aeb6c0', 2, 4);
    px(ctx, 3, 12, '#3f9049', 10, 2);
    px(ctx, 4, 14, '#215638', 8, 1);
    px(ctx, 6, 12, '#1e2a22', 4, 1);
  },
  soil_sensor(ctx) {
    px(ctx, 4, 1, '#62b257', 8, 1);
    px(ctx, 4, 2, '#2d703d', 8, 1);
    px(ctx, 4, 3, '#e8eaee', 8, 5);
    px(ctx, 4, 3, '#f8f9fb', 1, 5);
    px(ctx, 11, 3, '#b8bec8', 1, 5);
    px(ctx, 5, 5, '#5ad06a');
    px(ctx, 7, 5, '#f0b040');
    px(ctx, 9, 5, '#e0483a');
    px(ctx, 7, 8, '#aeb6c0', 2, 6);
    px(ctx, 7, 8, '#e4e9ee', 1, 6);
    px(ctx, 5, 14, '#5e3d26', 6, 2);
  },
  light_sensor(ctx) {
    px(ctx, 5, 1, '#cfe2ea', 6, 1);
    px(ctx, 4, 2, '#cfe2ea', 8, 3);
    px(ctx, 5, 2, '#f4fbff', 2, 1);
    px(ctx, 7, 3, '#3a4a5a', 2, 2);
    px(ctx, 3, 5, '#7c848e', 10, 1);
    px(ctx, 3, 6, '#4e545e', 10, 1);
    px(ctx, 5, 7, '#5a606a', 6, 3);
    px(ctx, 9, 8, '#fff4b0');
    px(ctx, 7, 10, '#3e4450', 2, 5);
    px(ctx, 7, 10, '#7c848e', 1, 5);
    px(ctx, 6, 15, '#2e323a', 4, 1);
  },
  motion_sensor(ctx) {
    px(ctx, 4, 2, '#e8eaee', 8, 7);
    px(ctx, 3, 3, '#e8eaee', 10, 5);
    px(ctx, 4, 2, '#f8f9fb', 7, 1);
    px(ctx, 3, 3, '#f8f9fb', 1, 4);
    px(ctx, 12, 4, '#b8bec8', 1, 4);
    px(ctx, 5, 5, '#cfd6e0', 6, 3);
    px(ctx, 5, 5, '#e4e9f0', 2, 1);
    px(ctx, 7, 7, '#b0bac8', 2, 1);
    px(ctx, 11, 3, '#e0483a');
    px(ctx, 7, 9, '#4e545e', 2, 2);
    px(ctx, 7, 11, '#7a5236', 2, 5);
    px(ctx, 7, 11, '#94694a', 1, 5);
  },
  weather_station(ctx) {
    px(ctx, 7, 2, '#7c848e', 2, 13);
    px(ctx, 7, 2, '#aeb6c0', 1, 13);
    px(ctx, 2, 2, '#4e545e', 12, 1);
    for (const [x, y] of [[1, 1], [13, 1], [7, 0]]) px(ctx, x, y, '#3e4450', 2, 2);
    px(ctx, 3, 6, '#4e545e', 8, 1);
    px(ctx, 10, 5, '#c9534f', 2, 3);
    px(ctx, 2, 6, '#3e4450');
    px(ctx, 1, 9, '#f4f6f8', 5, 5);
    px(ctx, 1, 9, '#ffffff', 5, 1);
    px(ctx, 5, 9, '#c9ced6', 1, 5);
    px(ctx, 2, 11, '#c9ced6', 3, 1);
    px(ctx, 10, 10, '#e4e9ee', 3, 4);
    px(ctx, 12, 10, '#aeb6c0', 1, 4);
    px(ctx, 5, 15, '#4e545e', 6, 1);
  },
};

// M3 food
const FOOD = {
  herb_tea(ctx) {
    px(ctx, 3, 6, '#f2ece0', 9, 7);
    px(ctx, 3, 6, '#ffffff', 9, 1);
    px(ctx, 4, 7, '#8fae5a', 7, 2);
    px(ctx, 11, 12, '#d8cfbe', 1, 1);
    px(ctx, 12, 8, '#f2ece0', 2, 1);
    px(ctx, 13, 8, '#f2ece0', 1, 3);
    px(ctx, 12, 10, '#f2ece0', 2, 1);
    px(ctx, 4, 13, '#d8cfbe', 7, 1);
    px(ctx, 5, 2, '#e8e8e8', 1, 3);
    px(ctx, 8, 1, '#e8e8e8', 1, 3);
  },
  honey_cake(ctx) {
    px(ctx, 2, 7, '#d99a3a', 12, 6);
    px(ctx, 2, 7, '#f0b84e', 12, 2);
    px(ctx, 2, 12, '#a86a24', 12, 1);
    px(ctx, 4, 6, '#f6d36a', 8, 1);
    px(ctx, 5, 9, '#f6d36a', 2, 2);
    px(ctx, 10, 9, '#f6d36a', 1, 3);
  },
  mushroom_stew(ctx) {
    px(ctx, 2, 8, '#6a4a34', 12, 5);
    px(ctx, 3, 13, '#6a4a34', 10, 1);
    px(ctx, 2, 7, '#9a6a3a', 12, 2);
    px(ctx, 4, 7, '#c9a27a', 3, 1);
    px(ctx, 9, 7, '#e0d0b0', 2, 1);
    px(ctx, 6, 7, '#7a9a4a', 1, 1);
    px(ctx, 5, 3, '#e8e8e8', 1, 3);
    px(ctx, 10, 2, '#e8e8e8', 1, 3);
  },
  berry_tart(ctx) {
    px(ctx, 2, 8, '#d9a35c', 12, 5);
    px(ctx, 2, 12, '#a8743a', 12, 1);
    px(ctx, 3, 7, '#7a2a5a', 10, 2);
    for (const [x, y] of [[4, 6], [7, 6], [10, 6], [5, 8], [9, 8]]) px(ctx, x, y, '#c0306a', 2, 1);
    px(ctx, 6, 6, '#ffffff');
  },
  roast_corn(ctx) {
    px(ctx, 5, 2, '#f2c43a', 6, 11);
    px(ctx, 6, 3, '#f8dc6a', 1, 9);
    px(ctx, 9, 3, '#c98a1a', 1, 9);
    for (let y = 4; y < 12; y += 3) px(ctx, 7, y, '#6a4a24', 2, 1);
    px(ctx, 4, 11, '#7aa24a', 2, 4);
    px(ctx, 10, 11, '#7aa24a', 2, 4);
  },
  fish_pie(ctx) {
    px(ctx, 1, 7, '#c9cfd6', 14, 6);
    px(ctx, 2, 6, '#e0b06a', 12, 3);
    px(ctx, 2, 6, '#f4cf8a', 12, 1);
    px(ctx, 3, 9, '#e0b06a', 10, 2);
    px(ctx, 5, 7, '#a8743a', 1, 1);
    px(ctx, 9, 7, '#a8743a', 1, 1);
    px(ctx, 1, 12, '#8c949e', 14, 1);
  },
  energy_tonic(ctx) {
    px(ctx, 6, 1, '#8a6a4a', 4, 2);
    px(ctx, 6, 3, '#d8e8e8', 4, 2);
    px(ctx, 4, 5, '#d8e8e8', 8, 9);
    px(ctx, 5, 7, '#3fae6a', 6, 6);
    px(ctx, 5, 7, '#6fd88e', 6, 1);
    px(ctx, 5, 13, '#a8b8b8', 6, 1);
    px(ctx, 10, 6, '#ffffff', 1, 2);
  },
};

// ------------------------------------------------------------------ T3 robots (Tinkerfield)
const TF = { shell: ['#8a8274', '#c6bead', '#ebe4d4', '#fbf8ef'], teal: ['#1f5c5e', '#2e8784', '#4cb3a6', '#90e0d0'], rub: ['#1c1a20', '#2c2a32', '#43414b'], glass: '#26323e', eye: '#7fe8f0' };

function tfBody(ctx, x, y, w, h) {
  px(ctx, x + 1, y, TF.shell[3], w - 2, 1);
  px(ctx, x, y + 1, TF.shell[2], w, h - 2);
  px(ctx, x, y + 1, TF.shell[3], 1, h - 2);
  px(ctx, x + w - 1, y + 1, TF.shell[1], 1, h - 2);
  px(ctx, x + 1, y + h - 1, TF.shell[1], w - 2, 1);
}

const ROBOT = {
  water_bot(ctx) {
    px(ctx, 5, 1, '#a4acb6', 6, 1);
    px(ctx, 4, 2, '#a4acb6', 8, 4);
    px(ctx, 5, 3, '#4f94d0', 6, 2);
    px(ctx, 5, 3, '#8fcaf0', 6, 1);
    tfBody(ctx, 2, 6, 12, 7);
    px(ctx, 5, 8, TF.glass, 6, 2);
    px(ctx, 6, 8, TF.eye, 1, 1);
    px(ctx, 9, 8, TF.eye, 1, 1);
    px(ctx, 3, 11, TF.teal[2], 10, 1);
    px(ctx, 1, 10, TF.rub[1], 3, 5);
    px(ctx, 12, 10, TF.rub[1], 3, 5);
    px(ctx, 1, 10, TF.rub[2], 1, 5);
    px(ctx, 7, 13, '#6c747e', 2, 2);
  },
  harvest_bot(ctx) {
    px(ctx, 3, 2, '#d4a464', 7, 1);
    px(ctx, 3, 3, '#b07a44', 7, 3);
    px(ctx, 4, 3, '#d0483a', 1, 1);
    px(ctx, 6, 3, '#6ab04a', 1, 1);
    px(ctx, 8, 3, '#e8b040', 1, 1);
    tfBody(ctx, 2, 6, 9, 7);
    px(ctx, 4, 8, TF.glass, 5, 2);
    px(ctx, 5, 8, TF.eye, 1, 1);
    px(ctx, 7, 8, TF.eye, 1, 1);
    px(ctx, 3, 11, TF.teal[2], 7, 1);
    px(ctx, 11, 4, '#a4acb6', 1, 5); // arm
    px(ctx, 12, 3, '#a4acb6', 2, 1);
    px(ctx, 13, 4, TF.teal[1], 1, 2);
    px(ctx, 14, 4, TF.teal[1], 1, 2);
    px(ctx, 1, 13, TF.rub[1], 12, 3);
    px(ctx, 1, 13, TF.rub[2], 12, 1);
    for (let x = 2; x < 13; x += 2) px(ctx, x, 15, '#5c5a66', 1, 1);
  },
  haul_bot(ctx) {
    px(ctx, 6, 3, '#c9a26a', 4, 3);
    px(ctx, 10, 4, '#c9a26a', 4, 2);
    px(ctx, 6, 3, '#e2c08a', 4, 1);
    px(ctx, 6, 4, TF.teal[2], 4, 1);
    px(ctx, 1, 3, TF.glass, 3, 1);
    px(ctx, 2, 4, '#6c747e', 1, 3);
    tfBody(ctx, 1, 6, 4, 5);
    px(ctx, 1, 7, TF.eye, 1, 1);
    px(ctx, 5, 6, TF.shell[3], 10, 1);
    px(ctx, 5, 7, TF.shell[2], 10, 3);
    px(ctx, 5, 8, TF.teal[2], 10, 1);
    px(ctx, 14, 7, TF.shell[1], 1, 3);
    for (const x of [3, 8, 13]) {
      px(ctx, x - 1, 11, TF.rub[1], 3, 3);
      px(ctx, x, 12, '#a4acb6', 1, 1);
    }
  },
  tractor_bot(ctx) {
    px(ctx, 9, 3, '#78a04a', 5, 3);
    px(ctx, 9, 3, '#9cc46a', 5, 1);
    px(ctx, 6, 3, TF.glass, 3, 2);
    px(ctx, 7, 3, TF.eye, 1, 1);
    tfBody(ctx, 6, 5, 8, 6);
    tfBody(ctx, 1, 7, 7, 4);
    px(ctx, 1, 8, TF.glass, 1, 2);
    px(ctx, 2, 9, TF.teal[2], 11, 1);
    // big rear wheel, small front wheel
    for (let y = -4; y <= 4; y++) {
      const span = Math.round(Math.sqrt(16 - y * y + 2));
      px(ctx, 11 - span, 11 + y, y < -1 ? TF.rub[2] : TF.rub[1], span * 2 + 1, 1);
    }
    px(ctx, 10, 10, '#a4acb6', 3, 3);
    px(ctx, 2, 11, TF.rub[1], 4, 4);
    px(ctx, 3, 12, '#a4acb6', 2, 2);
  },
  charging_dock(ctx) {
    px(ctx, 2, 14, '#a39b92', 12, 2);
    px(ctx, 3, 2, TF.teal[3], 10, 1);
    px(ctx, 2, 3, TF.teal[2], 12, 2);
    tfBody(ctx, 3, 5, 10, 9);
    px(ctx, 5, 6, TF.glass, 6, 5);
    for (const [x, y] of [[8, 6], [7, 7], [8, 7], [6, 8], [7, 8], [8, 8], [9, 8], [7, 9], [8, 9], [6, 10], [7, 10]]) px(ctx, x, y, '#f8d850');
    px(ctx, 3, 12, TF.teal[2], 10, 1);
    px(ctx, 13, 9, '#2e323c', 1, 5);
    px(ctx, 13, 14, TF.teal[1], 2, 1);
  },
  robot_crate(ctx) {
    px(ctx, 1, 3, '#d4cfc0', 14, 2);
    px(ctx, 2, 3, '#fbf8ef', 12, 1);
    px(ctx, 2, 5, '#e4e0d4', 12, 9);
    px(ctx, 2, 5, '#f4f1e8', 1, 9);
    px(ctx, 13, 5, '#b8b2a4', 1, 9);
    px(ctx, 2, 8, TF.teal[2], 12, 2);
    px(ctx, 2, 9, TF.teal[1], 12, 1);
    px(ctx, 5, 6, '#3a3a40', 2, 1);
    px(ctx, 9, 6, '#3a3a40', 2, 1);
    for (const x of [4, 7, 10]) px(ctx, x, 11, '#c9c4b6', 1, 2);
    px(ctx, 2, 13, '#8a8274', 12, 1);
  },
  robot_battery(ctx) {
    px(ctx, 6, 2, '#6a727c', 4, 2);
    px(ctx, 3, 4, '#4a505a', 10, 11);
    px(ctx, 3, 4, '#6a727c', 10, 1);
    px(ctx, 3, 4, '#6a727c', 1, 11);
    px(ctx, 12, 5, '#2e323a', 1, 10);
    px(ctx, 5, 7, TF.teal[2], 6, 6);
    px(ctx, 5, 7, TF.teal[3], 6, 1);
    px(ctx, 7, 8, '#f8d850', 2, 1);
    px(ctx, 6, 9, '#f8d850', 3, 1);
    px(ctx, 7, 10, '#f8d850', 3, 1);
    px(ctx, 8, 11, '#f8d850', 1, 1);
  },
  robot_motor(ctx) {
    px(ctx, 2, 5, '#a4acb6', 9, 7);
    px(ctx, 2, 5, '#dde3ea', 9, 1);
    px(ctx, 2, 11, '#6c747e', 9, 1);
    for (let x = 3; x < 10; x += 2) px(ctx, x, 6, '#6c747e', 1, 5);
    px(ctx, 2, 8, '#e8823a', 9, 1);
    px(ctx, 11, 7, '#3e444e', 3, 3);
    px(ctx, 14, 8, '#dde3ea', 1, 1);
    px(ctx, 3, 12, '#3e444e', 2, 2);
    px(ctx, 8, 12, '#3e444e', 2, 2);
  },
  robot_range(ctx) {
    px(ctx, 7, 3, '#6c747e', 1, 10);
    px(ctx, 6, 2, '#e0483a', 3, 2);
    px(ctx, 7, 2, '#ff9a8a', 1, 1);
    px(ctx, 4, 13, '#3e444e', 7, 2);
    px(ctx, 4, 13, '#6c747e', 7, 1);
    // signal arcs
    px(ctx, 10, 4, TF.teal[2], 1, 3);
    px(ctx, 12, 3, TF.teal[3], 1, 5);
    px(ctx, 4, 4, TF.teal[2], 1, 3);
    px(ctx, 2, 3, TF.teal[3], 1, 5);
  },
  // ---- T4 drones: quad frame seen from above-front, rotors as pale discs
  crop_drone(ctx) {
    droneFrame(ctx);
    px(ctx, 5, 4, '#d8c8a0', 6, 3); // fertilizer tank
    px(ctx, 5, 4, '#f0e8d0', 6, 1);
    tfBody(ctx, 4, 6, 8, 5);
    px(ctx, 5, 8, TF.teal[2], 6, 1);
    px(ctx, 1, 12, '#6c747e', 14, 1); // sprayer bar
    for (const x of [2, 5, 10, 13]) px(ctx, x, 13, '#a4acb6', 1, 1);
  },
  survey_drone(ctx) {
    droneFrame(ctx);
    tfBody(ctx, 5, 5, 6, 5);
    px(ctx, 6, 7, TF.teal[2], 4, 1);
    px(ctx, 6, 10, '#2a2e36', 4, 3); // camera gimbal
    px(ctx, 7, 11, TF.eye, 2, 1);
    px(ctx, 7, 10, '#4a505a', 2, 1);
  },
  delivery_drone(ctx) {
    droneFrame(ctx);
    tfBody(ctx, 4, 4, 8, 5);
    px(ctx, 5, 6, TF.teal[2], 6, 1);
    px(ctx, 5, 9, '#6c747e', 1, 2); // clamp
    px(ctx, 10, 9, '#6c747e', 1, 2);
    px(ctx, 5, 10, '#c9a26a', 6, 5); // parcel
    px(ctx, 5, 10, '#e2c08a', 6, 1);
    px(ctx, 7, 10, '#8a6a3e', 1, 5);
    px(ctx, 5, 12, '#8a6a3e', 6, 1);
  },
  explore_drone(ctx) {
    px(ctx, 11, 0, '#6c747e', 1, 4); // antenna
    px(ctx, 11, 0, '#e0483a', 1, 1);
    for (const [x, y] of [[0, 3], [11, 3], [0, 9], [11, 9]]) {
      px(ctx, x, y + 1, '#d4dce4', 5, 1);
      px(ctx, x + 1, y, '#eef2f6', 3, 1);
      px(ctx, x + 2, y + 1, '#3e444e', 1, 1);
    }
    px(ctx, 3, 5, '#6c747e', 10, 1);
    px(ctx, 3, 10, '#6c747e', 10, 1);
    tfBody(ctx, 4, 4, 8, 7);
    px(ctx, 5, 5, '#2e4a86', 6, 2); // solar strip
    px(ctx, 5, 5, '#3f5f9e', 6, 1);
    px(ctx, 5, 8, TF.teal[1], 6, 1);
    px(ctx, 6, 11, '#5a6a4a', 4, 3); // cargo pod
    px(ctx, 6, 11, '#7a8a5e', 4, 1);
    px(ctx, 4, 12, '#3e444e', 1, 3);
    px(ctx, 11, 12, '#3e444e', 1, 3);
  },
  drone_pad(ctx) {
    px(ctx, 1, 3, '#4a4e56', 14, 11);
    px(ctx, 2, 2, '#4a4e56', 12, 13);
    px(ctx, 2, 2, '#6a707a', 12, 1);
    px(ctx, 4, 5, TF.teal[2], 8, 1);
    px(ctx, 4, 11, TF.teal[2], 8, 1);
    px(ctx, 3, 6, TF.teal[2], 1, 5);
    px(ctx, 12, 6, TF.teal[2], 1, 5);
    px(ctx, 6, 6, '#e8e8e8', 1, 5); // H
    px(ctx, 9, 6, '#e8e8e8', 1, 5);
    px(ctx, 7, 8, '#e8e8e8', 2, 1);
    for (const [x, y] of [[2, 3], [13, 3], [2, 13], [13, 13]]) px(ctx, x, y, '#5ad06a', 1, 1);
  },
};

/** Shared drone icon frame: 4 rotor discs on arms. */
function droneFrame(ctx) {
  for (const [x, y] of [[0, 1], [11, 1], [0, 8], [11, 8]]) {
    px(ctx, x, y + 1, '#d4dce4', 5, 1);
    px(ctx, x + 1, y, '#eef2f6', 3, 1);
    px(ctx, x + 1, y + 2, '#b8c0ca', 3, 1);
    px(ctx, x + 2, y + 1, '#3e444e', 1, 1);
  }
  px(ctx, 3, 3, '#6c747e', 10, 1);
  px(ctx, 3, 9, '#6c747e', 10, 1);
}

// ------------------------------------------------------------------ T5 industry (Ironwheel Industrial)
const IW = { gun: ['#2a2e34', '#3c424a', '#555d66', '#76808a', '#a2acb6'], yel: ['#8a6a10', '#c8961a', '#f0c030', '#ffe27a'], haz: '#24262c', rivet: '#c4ccd4', win: '#1e2228' };

function iwHazard(ctx, x, y, w, h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(ctx, x + i, y + j, ((i + j) >> 1) % 2 ? IW.haz : IW.yel[2]);
}
/** Belt segment seen from above-front, running right. */
function iwBelt(ctx, y0) {
  px(ctx, 0, y0, IW.gun[3], 16, 1);
  px(ctx, 13, y0, IW.yel[2], 3, 1);
  for (const x of [2, 7, 12]) px(ctx, x, y0, IW.rivet);
  px(ctx, 0, y0 + 1, '#2b2d32', 16, 5);
  for (let x = 1; x < 15; x += 4) {
    px(ctx, x, y0 + 1, '#5a606a', 1, 1);
    px(ctx, x + 1, y0 + 2, '#5a606a', 1, 1);
    px(ctx, x + 2, y0 + 3, '#6a707a', 1, 1);
    px(ctx, x + 1, y0 + 4, '#5a606a', 1, 1);
    px(ctx, x, y0 + 5, '#5a606a', 1, 1);
  }
  px(ctx, 0, y0 + 6, IW.gun[1], 16, 1);
  px(ctx, 0, y0 + 7, IW.gun[2], 16, 1);
}

const INDUSTRY_ICONS = {
  conveyor(ctx) {
    iwBelt(ctx, 4);
    px(ctx, 2, 12, IW.gun[1], 1, 3); // legs
    px(ctx, 13, 12, IW.gun[1], 1, 3);
    px(ctx, 1, 14, IW.gun[0], 3, 1);
    px(ctx, 12, 14, IW.gun[0], 3, 1);
  },
  sorter(ctx) {
    iwBelt(ctx, 6);
    px(ctx, 5, 6, '#2b2d32', 6, 1); // exit gap in the far rail
    px(ctx, 4, 6, IW.yel[2], 1, 1);
    px(ctx, 11, 6, IW.yel[2], 1, 1);
    px(ctx, 6, 3, '#3a3e46', 4, 3); // side exit lane
    px(ctx, 6, 4, '#5a606a', 4, 1);
    px(ctx, 7, 0, IW.yel[3], 2, 1); // arrow out
    px(ctx, 6, 1, IW.yel[2], 4, 1);
    px(ctx, 7, 2, IW.yel[1], 2, 1);
    for (const [x, y] of [[10, 7], [9, 8], [8, 9]]) px(ctx, x, y, IW.yel[2]); // flap
    px(ctx, 11, 7, IW.yel[0]);
    px(ctx, 1, 14, IW.gun[2], 6, 2); // control box with filter window
    px(ctx, 2, 14, IW.win, 3, 1);
    px(ctx, 3, 14, '#e04a3a', 1, 1);
    px(ctx, 5, 15, '#5ad06a', 1, 1);
  },
  robot_arm(ctx) {
    px(ctx, 2, 12, IW.gun[3], 12, 2);
    px(ctx, 3, 12, IW.gun[4], 10, 1);
    iwHazard(ctx, 2, 14, 12, 2);
    px(ctx, 6, 8, IW.yel[2], 4, 4); // turret
    px(ctx, 6, 8, IW.yel[3], 1, 4);
    px(ctx, 6, 10, IW.haz, 4, 1);
    line(ctx, 8, 7, 4, 3, IW.yel[2]); // upper arm
    line(ctx, 9, 7, 5, 3, IW.yel[1]);
    line(ctx, 4, 3, 11, 2, IW.yel[2]); // forearm
    line(ctx, 4, 4, 11, 3, IW.yel[1]);
    px(ctx, 3, 2, IW.gun[1], 3, 3); // elbow
    px(ctx, 4, 3, IW.rivet);
    px(ctx, 7, 6, IW.gun[1], 3, 2); // shoulder
    px(ctx, 12, 2, IW.gun[0], 2, 1); // gripper
    px(ctx, 13, 3, IW.gun[0], 1, 3);
    px(ctx, 11, 4, IW.gun[0], 1, 2);
    px(ctx, 11, 5, '#e04a3a', 2, 2); // a tomato in its grip
  },
  juice_press(ctx) {
    px(ctx, 1, 2, IW.yel[2], 14, 2); // crossbar
    px(ctx, 1, 2, IW.yel[3], 14, 1);
    px(ctx, 5, 0, IW.gun[2], 6, 2);
    for (const x of [1, 12]) px(ctx, x, 4, IW.gun[2], 3, 10), px(ctx, x, 4, IW.gun[3], 1, 10);
    px(ctx, 4, 4, IW.win, 8, 2);
    px(ctx, 7, 4, IW.rivet, 2, 2); // rod
    px(ctx, 4, 6, IW.gun[3], 8, 1); // head
    px(ctx, 4, 7, '#8a929c', 8, 3); // basket
    px(ctx, 4, 7, '#c4ccd4', 1, 3);
    px(ctx, 6, 10, '#9ccbd8', 4, 3); // bottle filling
    px(ctx, 6, 11, '#e8a03a', 4, 2);
    px(ctx, 7, 10, '#cfe6ec', 2, 1);
    px(ctx, 0, 13, IW.gun[2], 16, 1);
    iwHazard(ctx, 0, 14, 16, 2);
  },
  dehydrator(ctx) {
    px(ctx, 1, 1, IW.gun[3], 14, 2);
    px(ctx, 1, 3, IW.gun[2], 14, 11);
    px(ctx, 1, 3, IW.gun[3], 1, 11);
    px(ctx, 14, 3, IW.gun[1], 1, 11);
    px(ctx, 1, 3, IW.yel[2], 14, 1);
    px(ctx, 2, 5, IW.gun[1], 8, 8);
    px(ctx, 3, 6, '#c8501e', 6, 6); // glowing window
    for (const y of [7, 9, 11]) px(ctx, 3, y, '#ffb050', 6, 1);
    for (const y of [8, 10]) px(ctx, 3, y, '#76808a', 6, 1);
    px(ctx, 11, 5, IW.gun[0], 3, 3); // fan
    px(ctx, 12, 6, '#cfd6e0', 1, 1);
    px(ctx, 11, 10, '#d8dce2', 2, 2);
    px(ctx, 2, 14, IW.gun[0], 2, 2);
    px(ctx, 12, 14, IW.gun[0], 2, 2);
  },
  seed_mill(ctx) {
    for (let r = 0; r < 5; r++) px(ctx, 2 + r, r, IW.yel[2], 12 - 2 * r, 1); // hopper
    px(ctx, 3, 0, '#8a6a3a', 10, 1);
    px(ctx, 2, 5, IW.gun[2], 12, 9);
    px(ctx, 2, 5, IW.gun[3], 1, 9);
    oval(ctx, 7, 9, 3.6, 3.6, ['#5e5854', '#7d7672', '#9c9590', '#d6d0c8']);
    px(ctx, 7, 7, '#5e5854', 1, 5); // spokes
    px(ctx, 5, 9, '#5e5854', 5, 1);
    px(ctx, 7, 9, IW.gun[1], 1, 1);
    px(ctx, 11, 12, '#c8a46a', 5, 4); // seed sack
    px(ctx, 11, 12, '#e2c08a', 5, 1);
    px(ctx, 12, 13, '#8a6a3e', 3, 1);
    px(ctx, 1, 14, IW.gun[1], 10, 2);
  },
  arc_furnace(ctx) {
    for (const [x, top] of [[2, 1], [7, 0], [12, 1]]) {
      px(ctx, x, top, IW.gun[1], 2, 6 - top);
      px(ctx, x, top, IW.gun[3], 1, 6 - top);
      px(ctx, x, 3, IW.yel[2], 2, 1);
    }
    px(ctx, 4, 0, '#9ad0ff', 1, 1); // arcs
    px(ctx, 9, 0, '#ffffff', 1, 1);
    px(ctx, 2, 6, IW.gun[3], 12, 1); // lid
    px(ctx, 1, 7, IW.gun[2], 14, 1);
    px(ctx, 0, 8, IW.gun[2], 16, 3); // shell
    px(ctx, 0, 8, IW.gun[3], 1, 3);
    px(ctx, 5, 9, '#f07a2a', 6, 1);
    px(ctx, 6, 9, '#ffc860', 4, 1);
    px(ctx, 0, 11, '#8a3e2a', 16, 4); // brick
    px(ctx, 0, 11, '#a8543a', 16, 1);
    px(ctx, 0, 13, '#5a2a1e', 16, 1);
    px(ctx, 4, 12, '#5a2a1e', 1, 1);
    px(ctx, 11, 12, '#5a2a1e', 1, 1);
    px(ctx, 6, 11, IW.gun[1], 4, 2); // spout
    px(ctx, 7, 12, '#ffb050', 2, 1);
    px(ctx, 1, 15, IW.gun[0], 3, 1);
    px(ctx, 12, 15, IW.gun[0], 3, 1);
  },
};

/** Juice: a corked glass bottle tinted with the crop colour, cream label with a colour dot. */
function juiceIcon(ctx, color) {
  const [deep, dark, base, light] = ramp4(color);
  px(ctx, 7, 0, '#8a5a34', 2, 2); // cork
  px(ctx, 7, 0, '#b07a4c', 1, 1);
  px(ctx, 7, 2, '#cfe6ec', 2, 2); // neck
  px(ctx, 6, 4, '#cfe6ec', 4, 1); // shoulder
  px(ctx, 5, 5, light, 6, 1); // liquid line
  px(ctx, 5, 6, base, 6, 9);
  px(ctx, 10, 6, dark, 1, 9);
  px(ctx, 5, 14, deep, 6, 1);
  px(ctx, 5, 9, '#f4ead0', 6, 3); // label
  px(ctx, 5, 11, '#d8c8a0', 6, 1);
  px(ctx, 7, 10, color, 2, 1);
  px(ctx, 6, 6, '#ffffff', 1, 2); // glass glint
  px(ctx, 6, 13, light, 1, 1);
}

/** Dried goods: a squat glass jar with a brass lid, full of coloured slices, and a kraft tag. */
function driedIcon(ctx, color) {
  const dried = shade(color, -0.15);
  const [deep, dark, , light] = ramp4(dried);
  px(ctx, 4, 2, '#8a6a30', 8, 1); // lid
  px(ctx, 3, 3, '#d8b070', 10, 2);
  px(ctx, 3, 3, '#f0d898', 10, 1);
  px(ctx, 3, 5, '#dfeaee', 10, 10); // jar
  px(ctx, 3, 5, '#f4fafc', 1, 10);
  px(ctx, 12, 5, '#a8bcc4', 1, 10);
  px(ctx, 3, 14, '#a8bcc4', 10, 1);
  // packed with dried pieces up to a little headspace
  px(ctx, 4, 7, dark, 8, 7);
  px(ctx, 4, 7, dried, 8, 1);
  for (const [x, y] of [[5, 8], [9, 8], [7, 10], [4, 11], [10, 11], [6, 12]]) {
    px(ctx, x, y, light, 1, 1);
    px(ctx, x + 1, y, dried, 1, 1);
  }
  for (const [x, y] of [[7, 8], [5, 10], [9, 10], [8, 12]]) px(ctx, x, y, deep, 1, 1);
  px(ctx, 4, 5, '#ffffff', 1, 2); // glint
  px(ctx, 12, 3, '#c8a46a', 3, 3); // tag
  px(ctx, 12, 3, '#e2c08a', 3, 1);
  px(ctx, 13, 4, color, 1, 1);
}

function artisanDrawer(id) {
  const a = ARTISAN[id];
  return a.type === 'juice' ? (ctx) => juiceIcon(ctx, a.color) : (ctx) => driedIcon(ctx, a.color);
}

function unknown(ctx) {
  CRAFT.chest(ctx);
  px(ctx, 6, 6, '#bd8858', 4, 6);
  px(ctx, 7, 6, P.ink, 2, 1);
  px(ctx, 9, 7, P.ink, 1, 1);
  px(ctx, 8, 8, P.ink, 1, 1);
  px(ctx, 8, 10, P.ink, 1, 1);
}

// ------------------------------------------------------------------ T7 progression
const PROG_ICONS = {
  research_desk(ctx) {
    const W = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
    px(ctx, 1, 10, W[3], 14, 2); // top
    px(ctx, 1, 10, W[4], 14, 1);
    px(ctx, 1, 12, W[1], 14, 1);
    px(ctx, 2, 13, W[0], 2, 3);
    px(ctx, 12, 13, W[0], 2, 3);
    for (let y = 2; y < 10; y++) px(ctx, 2 + ((9 - y) >> 2), y, W[3], 9 - ((9 - y) >> 2) * 2, 1); // board
    for (let y = 3; y < 9; y++) px(ctx, 3 + ((9 - y) >> 2), y, y < 5 ? '#3a6aaa' : '#2a5592', 7 - ((9 - y) >> 2) * 2, 1);
    px(ctx, 5, 5, '#cfe0f4', 3, 1), px(ctx, 6, 4, '#cfe0f4', 1, 3); // a sketched cross-gear
    px(ctx, 2, 9, W[1], 9, 1);
    px(ctx, 13, 5, '#5a606a', 1, 5); // lamp
    px(ctx, 11, 3, '#c8a040', 3, 2);
    px(ctx, 11, 3, '#ead27a', 3, 1);
    px(ctx, 12, 9, '#3a3e46', 3, 1);
  },
  repair_kit(ctx) {
    const R = ['#7a2418', '#a8321f', '#c8402e', '#e0604a'];
    px(ctx, 2, 6, R[2], 12, 8); // tin
    px(ctx, 2, 6, R[3], 1, 8);
    px(ctx, 13, 6, R[0], 1, 8);
    px(ctx, 2, 13, R[1], 12, 1);
    px(ctx, 2, 9, '#8a929c', 12, 2); // grey band
    px(ctx, 2, 9, '#c4ccd4', 12, 1);
    px(ctx, 7, 9, '#e8ecf0', 2, 2); // latch
    px(ctx, 1, 4, '#9aa2ac', 14, 2); // lid
    px(ctx, 1, 4, '#d8dde2', 14, 1);
    px(ctx, 6, 2, '#5a606a', 4, 1), px(ctx, 5, 3, '#5a606a', 1, 1), px(ctx, 10, 3, '#5a606a', 1, 1); // handle
    // wrench lying across the front
    for (let i = 0; i < 7; i++) px(ctx, 4 + i, 12 - Math.round(i * 0.5), '#e4e8ec');
    px(ctx, 3, 12, '#c4ccd4', 2, 2), px(ctx, 3, 13, R[2]); // open jaw
    px(ctx, 11, 8, '#c4ccd4', 2, 2), px(ctx, 12, 8, '#e8ecf0');
  },
};

// ------------------------------------------------------------------ T6 space
/** A 3U CubeSat: a tall box with deployed solar wings, tinted per mission. */
function cubesat(ctx, tint) {
  const T = ramp4(tint);
  const CELL = ['#1c2a4a', '#2a3e6a', '#4a64a0'];
  // wings
  for (const x0 of [0, 11]) {
    px(ctx, x0, 5, CELL[1], 5, 6);
    for (let i = 0; i < 5; i += 2) px(ctx, x0 + i, 5, CELL[2], 1, 6);
    px(ctx, x0, 8, CELL[0], 5, 1);
    px(ctx, x0, 5, '#8a929c', 5, 1);
  }
  px(ctx, 5, 7, '#8a929c', 6, 1); // hinges
  // body
  px(ctx, 5, 1, '#aeb6c0', 6, 14);
  px(ctx, 5, 1, '#e4e9ee', 1, 14);
  px(ctx, 10, 1, '#7c848e', 1, 14);
  for (const y of [5, 10]) px(ctx, 5, y, '#5a626e', 6, 1); // unit seams
  px(ctx, 6, 2, T[2], 4, 2); // mission panel
  px(ctx, 6, 2, T[3], 4, 1);
  px(ctx, 6, 11, T[1], 4, 3);
  px(ctx, 7, 12, T[3], 2, 1);
  px(ctx, 8, 0, '#3a404a', 1, 1); // antenna whip
}
const SPACE_ICONS = {
  ground_station(ctx) {
    const S = ['#3a404a', '#5a626e', '#8a939e', '#bcc4cc', '#e8ecf0'];
    px(ctx, 7, 8, S[2], 2, 6); // mast
    px(ctx, 7, 8, S[3], 1, 6);
    px(ctx, 4, 14, '#7d7672', 8, 2);
    px(ctx, 4, 14, '#9c9590', 8, 1);
    px(ctx, 10, 11, '#d8dce2', 3, 3), px(ctx, 12, 11, '#a8aeb8', 1, 3), px(ctx, 11, 12, '#5ad06a', 1, 1); // cabinet
    // dish tilted up-right
    for (let y = 0; y < 10; y++) for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 7, dy = y + 0.5 - 6;
      const u = (dx + dy) / Math.SQRT2, v = (dx - dy) / Math.SQRT2; // facing up-right
      if (Math.abs(u) > 6) continue;
      const surf = 2.2 * (u / 6) ** 2 - 2.2;
      if (v >= surf - 1 && v < surf + 0.3) px(ctx, x, y, S[u < -2 ? 3 : u < 2 ? 2 : 1]);
      else if (v >= surf + 0.3 && v <= 0.3) px(ctx, x, y, u < 0 ? '#c4ccd4' : '#f2f5f8');
    }
    px(ctx, 9, 3, '#3a404a', 2, 2), px(ctx, 9, 3, '#c8961a', 1, 1); // feed horn
  },
  telescope(ctx) {
    for (let i = 0; i < 6; i++) px(ctx, 6 - Math.round(i * 0.6), 9 + i, '#5a504a'), px(ctx, 8 + Math.round(i * 0.6), 9 + i, '#3a3430');
    px(ctx, 7, 9, '#7a6e64', 1, 6);
    px(ctx, 6, 8, '#2e3238', 3, 2);
    for (let i = 0; i <= 11; i++) {
      const x = 2 + i, y = 9 - Math.round(i * 0.6);
      px(ctx, x, y, i > 8 ? '#2a2e34' : '#e8ecf0', 1, 3);
      px(ctx, x, y, i > 8 ? '#4a5058' : '#ffffff', 1, 1);
    }
    px(ctx, 1, 10, '#2a2e34', 2, 2);
    px(ctx, 7, 5, '#9c3a30', 1, 1);
  },
  weather_sat_kit(ctx) { cubesat(ctx, '#4aa8e0'); },
  imaging_sat_kit(ctx) { cubesat(ctx, '#5ab06a'); },
  comms_sat_kit(ctx) { cubesat(ctx, '#e0a040'); },
  farm_link(ctx) {
    px(ctx, 10, 0, '#3a404a', 1, 4), px(ctx, 10, 0, '#f0b040', 1, 1); // antenna
    px(ctx, 4, 3, '#2e3a2e', 8, 13); // rugged body
    px(ctx, 4, 3, '#4a5a48', 8, 1);
    px(ctx, 4, 3, '#3e4c3c', 1, 13);
    px(ctx, 11, 3, '#1e281e', 1, 13);
    px(ctx, 3, 5, '#c8961a', 1, 3), px(ctx, 12, 9, '#c8961a', 1, 3); // bumpers
    px(ctx, 5, 5, '#16302a', 6, 5); // screen
    px(ctx, 5, 5, '#2a6a58', 6, 1);
    px(ctx, 6, 7, '#7fe8c0', 1, 1), px(ctx, 7, 6, '#7fe8c0', 1, 1), px(ctx, 8, 8, '#7fe8c0', 1, 1), px(ctx, 9, 7, '#7fe8c0', 1, 1); // signal trace
    for (let y = 11; y < 15; y += 2) for (let x = 5; x < 11; x += 2) px(ctx, x, y, '#8a9a88', 1, 1); // keys
  },
};

function drawerFor(id) {
  if (TOOLS[id]) return (ctx) => TOOLS[id](ctx, id);
  const modern = modernIconDrawer(id); // Phase 2: before the stock tool shapes and the furniture fitter (modernIcons.js)
  if (modern) return modern;
  if (ITEMS[id]?.category === 'tool' && TOOLS[ITEMS[id].tool]) return (ctx) => TOOLS[ITEMS[id].tool](ctx, id); // M5 upgraded tools
  if (MINE_ICONS[id]) return MINE_ICONS[id]; // M5 ores, bars, loot, gems, weapons, gear, salves, kiln
  if (DEEP_ICONS[id]) return DEEP_ICONS[id]; // Phase 3 mines (deepIcons.js)
  if (STORY_ICONS[id]) return STORY_ICONS[id]; // M6 story items, ribbons, festival foods, keepsakes
  if (FEST_ICONS[id]) return FEST_ICONS[id]; // Phase 4 festivals (festSprites.js)
  if (LEGEND_ICONS[id]) return LEGEND_ICONS[id]; // Phase 4 (legendIcons.js)
  if (SHORE_ICONS[id]) return SHORE_ICONS[id]; // coast + dell finds, keepsakes, sea fish (shoreIcons.js)
  if (ROMANCE_ICONS[id]) return ROMANCE_ICONS[id]; // Phase 2 romance: the Ribbon Posy and the Twinewire Band (romanceIcons.js)
  const pasture = pastureIconDrawer(id); // Phase 3 incubator (pastureSprites.js)
  if (pasture) return pasture;
  const orchard = orchardIconDrawer(id); // Phase 3 (orchardIcons.js)
  if (orchard) return orchard;
  const night = nightIconDrawer(id); // Phase 4 (nightSprites.js)
  if (night) return night;
  const craft = artisanIconDrawer(id); // Phase 1 artisan crafts and goods (artisanIcons.js)
  if (craft) return craft;
  const home = homeIconDrawer(id); // M7 furniture, wallpaper, floors, clothing, artifacts, minerals, build orders
  if (home) return home;
  if (PRODUCE[id]) return PRODUCE[id];
  if (MATERIALS[id]) return MATERIALS[id];
  if (CRAFT[id]) return CRAFT[id];
  if (FERT[id]) return FERT[id];
  if (ENERGY[id]) return ENERGY[id];
  if (FOOD[id]) return FOOD[id];
  if (ROBOT[id]) return ROBOT[id];
  if (INDUSTRY_ICONS[id]) return INDUSTRY_ICONS[id];
  if (PROG_ICONS[id]) return PROG_ICONS[id];
  if (SPACE_ICONS[id]) return SPACE_ICONS[id];
  if (FARM_ICONS[id]) return FARM_ICONS[id]; // M4 fish, forage, animal products, dishes, farm tools, crates
  if (ARTISAN[id]) return artisanDrawer(id);
  const it = ITEMS[id];
  if (it?.category === 'seed') return (ctx) => seedPacket(ctx, it.crop);
  if (it?.cropOf && PRODUCE[it.cropOf]) return PRODUCE[it.cropOf];
  return unknown;
}

// ------------------------------------------------------------------ quality star
const STAR = ['..#..', '.###.', '#####', '.###.', '.#.#.'];

function star(ctx, x, y, color) {
  const ink = P.ink;
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    STAR.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') px(ctx, x + i + ox, y + j + oy, ink); });
  }
  STAR.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') px(ctx, x + i, y + j, color); });
  px(ctx, x + 2, y + 1, shade(color, 0.5));
}

/** 16x16 icon canvas for an item id (cached). quality > 0 adds a coloured star bottom-left. */
export function itemIcon(id, quality = 0) {
  const q = QUALITY[quality] ? quality : 0;
  const key = `${id}:${q}`;
  let c = cache.get(key);
  if (c) return c;
  if (q > 0) {
    const base = itemIcon(id, 0);
    c = paint(16, 16, (ctx) => {
      ctx.drawImage(base, 0, 0);
      star(ctx, 1, 10, QUALITY[q].color);
    });
  } else {
    c = paint(16, 16, (ctx) => drawerFor(id)(ctx));
    selOutline(c);
  }
  cache.set(key, c);
  return c;
}

/**
 * Draw an item icon at (x, y) (top-left, internal pixels).
 * opts: { quality = 0, qty = 1, scale = 1 } — qty > 1 is drawn bottom-right in the pixel font.
 */
export function drawItemIcon(ctx, id, x, y, opts = {}) {
  const { quality = 0, qty = 1, scale = 1 } = opts;
  const s = 16 * scale;
  ctx.drawImage(itemIcon(id, quality), Math.round(x), Math.round(y), s, s);
  if (qty > 1) {
    const ts = scale >= 3 ? 2 : 1;
    drawOutlinedText(ctx, String(qty), Math.round(x + s), Math.round(y + s - 7 * ts), { color: P.white, scale: ts, align: 'right' });
  }
}

/**
 * Crisp mini version of an item icon (for belts, arm grippers, sorter windows): the raw 16x16 drawing
 * is downsampled to size x size by picking the most common colour in each cell (no blended colours),
 * then gets its own sel-out outline. Returns a (size + 2) square canvas, cached.
 */
const miniCache = new Map();
export function miniIcon(id, size = 9) {
  const key = `${id}:${size}`;
  let c = miniCache.get(key);
  if (c) return c;
  const src = paint(16, 16, (ctx) => drawerFor(id)(ctx));
  const d = src.getContext('2d').getImageData(0, 0, 16, 16).data;
  c = paint(size + 2, size + 2, (ctx) => {
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const x0 = Math.floor((i * 16) / size);
        const x1 = Math.max(x0 + 1, Math.floor(((i + 1) * 16) / size));
        const y0 = Math.floor((j * 16) / size);
        const y1 = Math.max(y0 + 1, Math.floor(((j + 1) * 16) / size));
        const counts = new Map();
        let total = 0;
        let solid = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            total++;
            const k = (y * 16 + x) * 4;
            if (d[k + 3] < 200) continue;
            solid++;
            const col = (d[k] << 16) | (d[k + 1] << 8) | d[k + 2];
            counts.set(col, (counts.get(col) || 0) + 1);
          }
        }
        if (solid / total < 0.45) continue;
        let best = 0;
        let bestN = -1;
        for (const [col, n] of counts) if (n > bestN) (best = col), (bestN = n);
        px(ctx, i + 1, j + 1, `#${best.toString(16).padStart(6, '0')}`);
      }
    }
  });
  selOutline(c);
  miniCache.set(key, c);
  return c;
}

export function clearIconCache() {
  cache.clear();
  miniCache.clear();
}
