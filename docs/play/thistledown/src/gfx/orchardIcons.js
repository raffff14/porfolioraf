// Phase 3 icons (16x16): tree fruit, saplings and crop crosses (data/orchard.js). icons.js asks orchardIconDrawer(id)
// and adds the sel-out outline and quality star itself.
import { shade } from './palette.js';
import { FRUIT_TREES, CROSSES, saplingId } from '../data/orchard.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
const ramp = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];
const STEM = '#5a3a24';
const LEAF = ['#2f6a34', '#4f9a44', '#7cc257'];

function ball(ctx, cx, cy, rx, ry, r) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const v = -dx * 0.5 - dy * 0.6;
      px(ctx, x, y, r[v < -0.45 ? 0 : v < 0 ? 1 : v < 0.5 ? 2 : 3]);
    }
  }
}
function leaf(ctx, x, y) {
  px(ctx, x, y, LEAF[1], 4, 2);
  px(ctx, x + 1, y - 1, LEAF[2], 2, 1);
  px(ctx, x + 1, y + 1, LEAF[0], 3, 1);
}

const FRUIT = {
  blush_cherry(ctx, c) {
    for (const [x0, x1] of [[8, 5], [9, 11]]) for (let i = 0; i < 6; i++) px(ctx, x0 + ((x1 - x0) * i) / 5, 2 + i, STEM);
    leaf(ctx, 9, 2);
    ball(ctx, 5, 11, 3.4, 3.4, ramp(c)), ball(ctx, 11, 11, 3.4, 3.4, ramp(c));
    px(ctx, 4, 9, '#ffe0e6'), px(ctx, 10, 9, '#ffe0e6');
  },
  honey_loquat(ctx, c) {
    px(ctx, 8, 1, STEM, 1, 5);
    leaf(ctx, 9, 3);
    ball(ctx, 5.5, 9, 3.2, 4, ramp(c)), ball(ctx, 11, 9.5, 3.2, 4, ramp(c)), ball(ctx, 8, 11.5, 3, 3.4, ramp(c));
    px(ctx, 8, 14, STEM);
  },
  dapple_plum(ctx, c) {
    px(ctx, 8, 1, STEM, 1, 3);
    leaf(ctx, 9, 2);
    ball(ctx, 8, 9, 4.8, 5.4, ramp(c));
    for (let y = 5; y < 13; y++) px(ctx, 9, y, shade(c, -0.3));
    for (const [x, y] of [[5, 8], [7, 11], [11, 7], [6, 6], [11, 11]]) px(ctx, x, y, '#f0cc6a');
  },
  sunset_nectarine(ctx, c) {
    px(ctx, 8, 1, STEM, 1, 3);
    leaf(ctx, 9, 2);
    ball(ctx, 8, 9, 5.4, 5.2, ramp(c));
    px(ctx, 4, 7, '#ffd05a', 2, 4), px(ctx, 5, 5, '#ffd05a', 3, 2), px(ctx, 6, 6, '#ffe89a', 1, 2);
    px(ctx, 11, 8, '#c83a3a', 2, 4), px(ctx, 9, 12, '#c83a3a', 2, 1);
  },
  russet_pear(ctx, c) {
    px(ctx, 8, 0, STEM, 1, 3);
    leaf(ctx, 9, 1);
    ball(ctx, 8, 6, 2.8, 3.6, ramp(c)), ball(ctx, 8, 10.5, 4.8, 4.2, ramp(c));
    for (const [x, y] of [[6, 10], [9, 12], [10, 9], [7, 7]]) px(ctx, x, y, shade(c, -0.35));
  },
  coppercoat_apple(ctx, c) {
    px(ctx, 8, 1, STEM, 1, 4);
    leaf(ctx, 9, 2);
    ball(ctx, 6, 9, 4, 5, ramp(c)), ball(ctx, 10, 9, 4, 5, ramp(c));
    px(ctx, 7, 5, shade(c, -0.45), 3, 1);
    px(ctx, 4, 7, '#ffd8b0', 1, 3), px(ctx, 11, 11, '#e8a84a', 2, 2);
  },
};

/** A whip in a sackcloth ball, a tag in the fruit's colour. */
function sapling(ctx, t) {
  px(ctx, 7, 3, STEM, 2, 8);
  px(ctx, 7, 3, '#8a5a34', 1, 8);
  for (const [x, y] of [[3, 4], [10, 3], [4, 7], [9, 6], [6, 1]]) px(ctx, x, y, t.leaf[2], 3, 2), px(ctx, x, y, t.leaf[4], 2, 1);
  px(ctx, 4, 10, '#a8854e', 8, 5), px(ctx, 5, 15, '#8a6a3a', 6, 1);
  px(ctx, 4, 10, '#cba86a', 8, 1), px(ctx, 5, 12, '#8a6a3a', 1, 2), px(ctx, 9, 13, '#8a6a3a');
  px(ctx, 11, 8, '#f4ead0', 4, 4), px(ctx, 12, 9, t.color, 2, 2);
}

function glint(ctx) {
  px(ctx, 13, 1, '#fff6c8', 1, 3), px(ctx, 12, 2, '#fff6c8', 3, 1), px(ctx, 13, 2, '#ffffff');
}

const CROSS = {
  blushroot(ctx, c) {
    ball(ctx, 8, 10, 5.5, 4.2, ramp(c));
    for (const [x, y] of [[5, 10], [9, 8], [10, 12]]) px(ctx, x, y, '#b8506e');
    px(ctx, 7, 4, LEAF[1], 1, 3), px(ctx, 5, 2, LEAF[2], 2, 3), px(ctx, 9, 2, LEAF[1], 2, 4);
  },
  emberfruit(ctx, c) {
    ball(ctx, 8, 9, 5, 4.4, ramp(c));
    px(ctx, 7, 13, '#d8401e', 3, 1), px(ctx, 8, 14, '#d8401e', 1, 2); // pepper tip
    px(ctx, 5, 4, LEAF[1], 7, 1), px(ctx, 8, 2, LEAF[0], 1, 3), px(ctx, 5, 7, '#ffe2a0', 1, 2);
  },
  duskmelon(ctx, c) {
    ball(ctx, 8, 9, 6.4, 5.6, ramp(c));
    for (const x of [4, 8, 11]) for (let y = 5; y < 14; y++) if ((y + x) % 4) px(ctx, x, y, '#352a78');
    px(ctx, 5, 6, '#c8c0ff', 2, 1), px(ctx, 8, 1, STEM, 1, 3);
  },
  suncob(ctx, c) {
    for (let y = 2; y < 13; y++) for (let x = 6; x < 11; x++) px(ctx, x, y, (x + y) % 2 ? c : shade(c, 0.35));
    for (const [x, y] of [[4, 2], [12, 3], [3, 5], [13, 6], [7, 0], [10, 0]]) px(ctx, x, y, '#ffd84a', 2, 2); // petals
    px(ctx, 4, 8, LEAF[1], 2, 6), px(ctx, 11, 8, LEAF[0], 2, 6), px(ctx, 6, 13, LEAF[1], 5, 2);
  },
  velvet_gourd(ctx, c) {
    const r = ramp(c);
    ball(ctx, 4.8, 10, 3.4, 4.6, r), ball(ctx, 11.2, 10, 3.4, 4.6, r), ball(ctx, 8, 10, 3.6, 5, r);
    px(ctx, 7, 2, LEAF[0], 2, 4), px(ctx, 9, 2, LEAF[1], 3, 2), px(ctx, 7, 7, '#e0b0ec', 1, 3);
  },
  frostlace_kale(ctx, c) {
    const r = ramp(c);
    ball(ctx, 5, 8, 3.6, 5, r), ball(ctx, 11, 8, 3.6, 5, r), ball(ctx, 8, 7, 3.6, 6, r);
    for (let y = 2; y < 13; y += 2) px(ctx, 2 + (y % 4), y, '#ffffff'), px(ctx, 13 - (y % 4), y + 1, '#ffffff');
    px(ctx, 8, 4, '#5a90b8', 1, 10), px(ctx, 7, 13, '#4a7a8a', 3, 2);
  },
};

const DRAW = {};
for (const [id, t] of Object.entries(FRUIT_TREES)) {
  DRAW[id] = (ctx) => FRUIT[id](ctx, t.color);
  DRAW[saplingId(id)] = (ctx) => sapling(ctx, t);
}
for (const [id, c] of Object.entries(CROSSES)) DRAW[id] = (ctx) => { CROSS[id](ctx, c.art.color); glint(ctx); };

export const ORCHARD_ICON_IDS = Object.keys(DRAW);
/** Drawer for a Phase 3 crops item id, or null. */
export const orchardIconDrawer = (id) => (Object.hasOwn(DRAW, id) ? DRAW[id] : null);
