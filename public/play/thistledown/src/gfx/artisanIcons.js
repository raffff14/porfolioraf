// Phase 1 icons (16x16): the four traditional artisan crafts and their goods (data/artisan.js). Per-crop goods are
// tinted by the crop's colour, like the juice and dried-goods icons in icons.js. icons.js asks artisanIconDrawer(id)
// and adds the sel-out outline and quality star itself.
import { shade } from './palette.js';
import { ARTISAN_GOODS, CRAFTS } from '../data/artisan.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
const ramp4 = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];
const WOOD = ['#3e2818', '#5a3a22', '#7a5232', '#9c6e44', '#b88a58'];
const IRON = ['#454b56', '#6a727e', '#9aa2ae'];
const GLASS = ['#a8bcc4', '#dfeaee', '#f4fafc'];
const GLAZE = ['#2e4656', '#43667a', '#5e8aa0', '#8ab4c6'];
const CREAM = ['#a89070', '#cbb48e', '#e6d4ac', '#f6ead0'];

/** Gingham cloth cap tied over a jar mouth, x0..x0+w-1 at row y. */
function gingham(ctx, x0, y, w, h, red = '#b8463a') {
  px(ctx, x0, y, '#f2e6d2', w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 2 === 0) px(ctx, x0 + i, y + j, red);
}

/** Preserves: a squat jar of deep fruit colour under a gingham cap, a cream label with a fruit dot. */
function preservesIcon(ctx, color) {
  const [deep, dark, base, light] = ramp4(shade(color, -0.12));
  gingham(ctx, 3, 2, 10, 3);
  px(ctx, 2, 4, '#b8463a', 1, 2), px(ctx, 13, 4, '#b8463a', 1, 2);
  px(ctx, 4, 5, '#8a6a40', 8, 1); // string
  px(ctx, 3, 6, base, 10, 9);
  px(ctx, 3, 6, light, 10, 1);
  px(ctx, 12, 6, dark, 1, 9);
  px(ctx, 3, 14, deep, 10, 1);
  px(ctx, 4, 7, '#ffffff', 1, 3); // glint
  px(ctx, 5, 10, '#f4ead0', 6, 3); // label
  px(ctx, 5, 12, '#d8c8a0', 6, 1);
  px(ctx, 7, 10, color, 2, 2);
  px(ctx, 7, 10, shade(color, 0.3), 1, 1);
}

/** Pickles: a tall clip-top jar of yellow-green brine with chunks of the crop and a sprig of dill. */
function picklesIcon(ctx, color) {
  const [deep, dark, base, light] = ramp4(color);
  px(ctx, 4, 1, IRON[1], 8, 2); // clip lid
  px(ctx, 4, 1, IRON[2], 8, 1);
  px(ctx, 12, 2, IRON[0], 1, 3);
  px(ctx, 3, 3, GLASS[0], 10, 12); // glass
  px(ctx, 4, 4, '#d6d08a', 8, 10); // brine
  px(ctx, 4, 4, '#ece6a8', 8, 1);
  for (const [x, y] of [[5, 6], [8, 7], [6, 9], [9, 10], [5, 12], [8, 12]]) {
    px(ctx, x, y, base, 2, 2);
    px(ctx, x, y, light, 1, 1);
    px(ctx, x + 1, y + 1, dark, 1, 1);
  }
  px(ctx, 10, 5, '#4f9a44', 1, 4), px(ctx, 11, 6, '#62b257', 1, 1), px(ctx, 9, 7, '#62b257', 1, 1); // dill
  px(ctx, 3, 14, deep, 10, 1);
  px(ctx, 4, 4, GLASS[2], 1, 6); // glint
}

/** Farmhouse cheese: a waxed yellow wheel with a wedge cut out. Goat cheese: a small white round with herbs. */
function cheeseIcon(ctx, goat) {
  if (goat) {
    const w = ['#c8c0a8', '#e2dccb', '#f4f0e2', '#ffffff'];
    px(ctx, 3, 7, w[2], 10, 6);
    px(ctx, 2, 8, w[2], 12, 4);
    px(ctx, 3, 7, w[3], 10, 1);
    px(ctx, 2, 11, w[1], 12, 1);
    px(ctx, 3, 12, w[0], 10, 1);
    for (const [x, y] of [[4, 8], [7, 9], [10, 8], [5, 10], [11, 10]]) px(ctx, x, y, '#5a8a44', 1, 1); // herbs
    px(ctx, 3, 13, '#8a6a40', 10, 1); // little board
    px(ctx, 2, 14, '#6a4a2c', 12, 1);
    return;
  }
  const y0 = ['#a8781c', '#d8a42a', '#f2c84a', '#fbe08a'];
  px(ctx, 2, 5, y0[2], 12, 8); // wheel
  px(ctx, 3, 4, y0[3], 10, 1);
  px(ctx, 2, 5, y0[3], 12, 1);
  px(ctx, 2, 11, y0[1], 12, 2);
  px(ctx, 3, 13, y0[0], 10, 1);
  px(ctx, 2, 9, '#c8402a', 12, 1); // wax band
  // wedge cut from the front right
  px(ctx, 9, 6, '#fff0b0', 5, 5);
  px(ctx, 10, 6, '#ffe48a', 4, 1);
  px(ctx, 10, 8, y0[1], 1, 1), px(ctx, 12, 9, y0[1], 1, 1); // holes
  px(ctx, 5, 7, y0[1], 1, 1);
}

/** Egg mayo: a short glass jar of pale cream with a checked lid (duck egg: a green-blue lid). */
function mayoIcon(ctx, duck) {
  const cream = duck ? ['#c8d0a0', '#e4ecc0', '#f4f8dc'] : ['#d8c070', '#f6e6a0', '#fff6d0'];
  gingham(ctx, 4, 3, 8, 2, duck ? '#3e8a7a' : '#d0902a');
  px(ctx, 4, 5, '#8a6a40', 8, 1);
  px(ctx, 3, 6, GLASS[0], 10, 9);
  px(ctx, 4, 7, cream[1], 8, 7);
  px(ctx, 4, 7, cream[2], 8, 1);
  px(ctx, 11, 7, cream[0], 1, 7);
  px(ctx, 5, 10, '#f4ead0', 6, 2); // label
  px(ctx, 7, 10, duck ? '#8ac0b4' : '#f0c040', 2, 1);
  px(ctx, 4, 8, GLASS[2], 1, 3);
  px(ctx, 3, 14, '#7c949c', 10, 1);
}

/** Yarn: a wound skein with a loose end. */
function yarnIcon(ctx) {
  const y = ['#b8a890', '#d8ccb6', '#f0e8dc', '#fffaf0'];
  for (let j = 3; j < 14; j++) {
    for (let i = 3; i < 14; i++) {
      const dx = i + 0.5 - 8.5;
      const dy = j + 0.5 - 8.5;
      if (dx * dx + dy * dy > 30) continue;
      const v = -dx * 0.3 - dy * 0.4 + ((i + j * 2) % 4 === 0 ? -1.2 : 0);
      px(ctx, i, j, y[v < -1.5 ? 0 : v < 0 ? 1 : v < 1.5 ? 2 : 3]);
    }
  }
  for (let k = 0; k < 4; k++) px(ctx, 5 + k * 2, 12 - k * 2, y[1], 1, 1); // wraps
  px(ctx, 12, 13, y[2], 1, 1), px(ctx, 13, 14, y[2], 2, 1); // loose end
}

// ------------------------------------------------------------------ the crafts themselves
const CRAFT_ICONS = {
  preserves_jar(ctx) {
    px(ctx, 2, 13, WOOD[2], 12, 2);
    px(ctx, 2, 13, WOOD[3], 12, 1);
    px(ctx, 3, 5, GLASS[0], 10, 8);
    px(ctx, 4, 6, GLASS[1], 8, 7);
    px(ctx, 4, 6, GLASS[2], 1, 5);
    gingham(ctx, 3, 1, 10, 3);
    px(ctx, 4, 4, '#8a6a40', 8, 1);
  },
  cheese_press(ctx) {
    px(ctx, 1, 13, WOOD[1], 14, 2);
    px(ctx, 2, 2, WOOD[2], 2, 11), px(ctx, 12, 2, WOOD[2], 2, 11);
    px(ctx, 1, 2, WOOD[3], 14, 2);
    px(ctx, 1, 2, WOOD[4], 14, 1);
    px(ctx, 7, 0, IRON[1], 2, 8);
    px(ctx, 7, 0, IRON[2], 1, 8);
    px(ctx, 4, 1, IRON[0], 8, 1);
    px(ctx, 4, 8, IRON[0], 8, 1);
    px(ctx, 4, 9, WOOD[3], 8, 4);
    px(ctx, 4, 10, IRON[0], 8, 1);
  },
  whisking_crock(ctx) {
    px(ctx, 3, 6, GLAZE[2], 10, 9);
    px(ctx, 3, 6, GLAZE[3], 2, 9);
    px(ctx, 11, 6, GLAZE[0], 2, 9);
    px(ctx, 3, 9, CREAM[2], 10, 2);
    px(ctx, 2, 5, GLAZE[3], 12, 1);
    px(ctx, 4, 5, '#1c2a32', 8, 1);
    px(ctx, 3, 14, GLAZE[0], 10, 1);
    for (let k = 0; k < 5; k++) px(ctx, 10 - Math.floor(k / 2), k, WOOD[3], 1, 1); // paddle
    px(ctx, 10, 0, WOOD[4], 2, 1);
  },
  spinning_wheel(ctx) {
    for (let a = 0; a < 48; a++) {
      const t = (a / 48) * Math.PI * 2;
      px(ctx, Math.round(6 + Math.cos(t) * 5), Math.round(6 + Math.sin(t) * 5), Math.sin(t) < 0 ? WOOD[4] : WOOD[2]);
    }
    for (let r = 1; r <= 4; r++) for (const [cx, cy] of [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]]) {
      px(ctx, Math.round(6 + cx * r), Math.round(6 + cy * r), WOOD[3]);
      px(ctx, Math.round(6 - cx * r), Math.round(6 - cy * r), WOOD[3]);
    }
    px(ctx, 5, 12, WOOD[2], 2, 3);
    px(ctx, 1, 13, WOOD[1], 14, 2);
    px(ctx, 12, 6, WOOD[2], 1, 7);
    px(ctx, 11, 8, CREAM[3], 4, 3);
    px(ctx, 12, 3, CREAM[3], 3, 3);
  },
};

/** Drawer for a Phase 1 item id, or null. */
export function artisanIconDrawer(id) {
  if (CRAFT_ICONS[id]) return CRAFT_ICONS[id];
  const g = ARTISAN_GOODS[id];
  if (!g) return null;
  switch (g.kind) {
    case 'preserves': return (ctx) => preservesIcon(ctx, g.color);
    case 'pickles': return (ctx) => picklesIcon(ctx, g.color);
    case 'cheese': return (ctx) => cheeseIcon(ctx, g.from === 'goat_milk');
    case 'mayo': return (ctx) => mayoIcon(ctx, g.from === 'duck_egg');
    case 'yarn': return yarnIcon;
    default: return null;
  }
}

export const ARTISAN_ICON_IDS = [...Object.keys(CRAFTS), ...Object.keys(ARTISAN_GOODS)];
