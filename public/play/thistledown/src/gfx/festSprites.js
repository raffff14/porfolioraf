// Phase 4 festival art, all drawn in code: the keepsakes (one 16x16 drawing each, used as the icon and as the placed
// object), the village quilt on its rail, the sewing frame, the kite-making table, and the colours of the new festivals
// and yearly themes.
//   FEST_ICONS    id -> (ctx) 16x16 drawing, outlined by icons.js
//   FEST_MAKERS   object type -> (variant, season) => { canvas, ox, oy, shadow }, same contract as sprites.js MAKERS
//   quiltKey / quiltSprite   the two quilt objects (they show obj.quilt = [{ year, sq: { c, p, col } | null }])
//   themeKey / withThemeColors   repaint the shared festival props (storySprites.js) in a theme's colours
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';
import { hash2 } from './noise.js';
import { FESTIVAL_COLORS } from './storySprites.js';
import { THEMES, FEST_DECOR, QUILT_COLORS, QUILT_COLS, QUILT_ROWS } from '../data/festivalYears.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const WOOD = ['#5a3a22', '#7a5232', '#9c6e44', '#b88a58'];
const SNOW = '#f7fbfd';

// ---- festival colours ------------------------------------------------------------------------------------------
Object.assign(FESTIVAL_COLORS, {
  kite_day: ['#4a90c8', '#fbf6e4', '#e2603c'],
  glow_evening: ['#4a5a8a', '#dce8e0', '#a8d8a0'],
  quilting_day: ['#a83a4a', '#f6eedc', '#3f6fae'],
});
const themeColors = (map) => (THEMES[map?.festival] || []).find((t) => t.id === map.festTheme)?.colors || null;

/** Sprite-cache suffix for a themed map ('' without a theme). */
export const themeKey = (map) => (map?.festTheme && themeColors(map) ? `:${map.festTheme}` : '');

/** Draw a festival prop with the map theme's colours (the props read FESTIVAL_COLORS while they are painted). */
export function withThemeColors(map, make) {
  const colors = map?.festTheme && themeColors(map);
  if (!colors) return make();
  const keep = FESTIVAL_COLORS[map.festival];
  FESTIVAL_COLORS[map.festival] = colors;
  try {
    return make();
  } finally {
    FESTIVAL_COLORS[map.festival] = keep;
  }
}

// ---- keepsakes ---------------------------------------------------------------------------------------------------
function rows(ctx, x, y, art, colors) {
  art.forEach((line, j) => [...line].forEach((ch, i) => colors[ch] && px(ctx, x + i, y + j, colors[ch])));
}

function kiteDiamond(ctx, c = '#d8483c') {
  for (let j = 0; j < 11; j++) {
    const w = j < 5 ? j : Math.round((10 - j) * 0.82);
    for (let i = -w; i <= w; i++) px(ctx, 8 + i, 1 + j, i < 0 ? shade(c, 0.22) : j > 5 ? shade(c, -0.18) : c);
  }
  px(ctx, 8, 1, WOOD[1], 1, 11);
  px(ctx, 4, 5, WOOD[2], 9, 1);
  for (const [x, y] of [[7, 12], [6, 13], [7, 14]]) px(ctx, x, y, '#5a4a3a');
  px(ctx, 5, 13, '#ecc23e', 1, 2);
  px(ctx, 8, 14, '#ecc23e', 2, 1);
}

function kiteSwallow(ctx, c = '#3f7ec4') {
  // a bird seen from below: round head, long swept wings, a deep fork in the tail
  rows(ctx, 0, 1, [
    '.......hh.......', '......hhhh......', '......heeh......', '...lcccddddds...', '.lccccccdddddds.', 'lcccc.ccdd.dddds',
    'lcc....cd....dds', 'l......cd......s', '.......cd.......', '......cccd......', '.....cc..dd.....', '....cc....dd....', '...c........d...',
  ], { h: shade(c, -0.35), e: '#e8b03a', l: shade(c, 0.35), c, d: shade(c, -0.15), s: shade(c, -0.35) });
}

function kiteBox(ctx, c = '#5a9a4a') {
  for (const y of [2, 9]) {
    px(ctx, 3, y, shade(c, 0.25), 6, 4);
    px(ctx, 9, y - 1, shade(c, -0.2), 4, 4);
    px(ctx, 5, y, '#ecc23e', 2, 4);
  }
  for (const x of [3, 8]) px(ctx, x, 2, WOOD[1], 1, 11);
  px(ctx, 12, 1, WOOD[0], 1, 11);
  px(ctx, 8, 13, '#5a4a3a', 1, 2);
  px(ctx, 9, 14, '#d8483c', 2, 1);
}

function garland(ctx, flowers, leaf) {
  for (let a = 0; a < 26; a++) {
    const t = (a / 26) * Math.PI * 2;
    const x = Math.round(7 + Math.cos(t) * 5);
    const y = Math.round(6 + Math.sin(t) * 5);
    px(ctx, x, y, hash2(a, 1, 5101) < 0.5 ? leaf : shade(leaf, -0.2), 2, 2);
  }
  flowers.forEach((c, i) => {
    const t = (i / flowers.length) * Math.PI * 2 + 0.3;
    const x = Math.round(7 + Math.cos(t) * 5);
    const y = Math.round(6 + Math.sin(t) * 5);
    px(ctx, x, y, c, 2, 2);
    px(ctx, x, y, shade(c, 0.35));
  });
  px(ctx, 6, 12, flowers[0], 4, 1); // bow
  px(ctx, 5, 13, flowers[0], 2, 2);
  px(ctx, 9, 13, shade(flowers[0], -0.2), 2, 2);
}

function paintedFish(ctx, { back, side, belly, fin, stripes = null, big = false }) {
  const cy = big ? 6 : 7;
  const L = big ? 11 : 9;
  const x0 = big ? 1 : 2;
  for (let i = 0; i < L; i++) {
    const h = Math.max(1, Math.round((big ? 4 : 3) * Math.sin(((i + 1.2) / (L + 1.4)) * Math.PI)));
    for (let j = -h; j <= h; j++) px(ctx, x0 + i, cy + j, stripes && i > 2 && i % 2 === 0 && j < 2 ? stripes : j < -h * 0.3 ? back : j > h * 0.45 ? belly : side);
  }
  for (let k = 0; k < 3; k++) px(ctx, x0 + L + k, cy - 1 - k, fin, 1, 3 + k * 2); // tail
  px(ctx, x0 + 4, cy - (big ? 5 : 4), fin, 4, 1);
  px(ctx, x0 + 1, cy - 1, '#1a1a20');
  px(ctx, 7, cy + 4, WOOD[1], 2, 13 - cy - 4); // peg and stand
  px(ctx, 3, 13, WOOD[3], 10, 1);
  px(ctx, 3, 14, WOOD[1], 10, 1);
}

function glassBase(ctx) {
  px(ctx, 6, 13, '#8a7a9a', 4, 1);
  px(ctx, 5, 14, '#6a5a7a', 6, 1);
}

export const FEST_ICONS = {
  kite_diamond: (ctx) => kiteDiamond(ctx),
  kite_swallow: (ctx) => kiteSwallow(ctx),
  kite_box: (ctx) => kiteBox(ctx),
  garden_whirligig(ctx) {
    px(ctx, 7, 8, WOOD[1], 2, 7);
    px(ctx, 7, 8, WOOD[3], 1, 7);
    for (const [x, y, w, h, c] of [[4, 5, 7, 3, '#c8453c'], [3, 4, 3, 3, '#d8685a'], [10, 4, 3, 2, '#a8342e'], [1, 5, 2, 1, '#ecc23e']]) px(ctx, x, y, c, w, h); // a bird
    px(ctx, 4, 5, '#1a1a20');
    px(ctx, 7, 1, '#f2ece0', 2, 5); // spinning wings, caught mid-turn
    px(ctx, 5, 2, '#dcd4c4', 2, 1);
    px(ctx, 9, 2, '#dcd4c4', 2, 1);
    px(ctx, 5, 14, WOOD[0], 6, 1);
  },
  paper_moths(ctx) {
    px(ctx, 2, 2, WOOD[1], 12, 1);
    px(ctx, 3, 1, WOOD[2], 4, 1);
    px(ctx, 13, 3, WOOD[1], 1, 11);
    px(ctx, 11, 14, WOOD[0], 4, 1);
    for (const [x, y, c] of [[2, 6, '#e8f2d8'], [6, 9, '#d8e8f4'], [9, 5, '#f6ecc8']]) {
      px(ctx, x + 1, 3, '#a89a84', 1, y - 3);
      px(ctx, x - 1, y, c, 2, 3);
      px(ctx, x + 2, y, shade(c, -0.12), 2, 3);
      px(ctx, x + 1, y, '#7a6a5a', 1, 3);
      px(ctx, x - 1, y + 1, shade(c, -0.3));
      px(ctx, x + 3, y + 1, shade(c, -0.3));
    }
  },
  lap_quilt(ctx) {
    px(ctx, 1, 3, WOOD[2], 14, 1);
    for (const x of [1, 14]) px(ctx, x, 3, WOOD[1], 1, 12);
    const cols = Object.values(QUILT_COLORS).map((q) => q.color);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const c = cols[(i * 2 + j * 3 + (i > 1 ? 1 : 0)) % cols.length];
      px(ctx, 2 + i * 3, 3 + j * 3, c, 3, 3);
      px(ctx, 2 + i * 3, 3 + j * 3, shade(c, 0.25), 3, 1);
      px(ctx, 3 + i * 3, 4 + j * 3, shade(c, (i + j) % 2 ? 0.4 : -0.3));
    }
    for (let i = 0; i < 12; i += 2) px(ctx, 2 + i, 12, '#f2ece0');
  },
  garland_gold: (ctx) => garland(ctx, ['#f3cf4a', '#fbe89a', '#e8a83a', '#f3cf4a', '#fbe89a', '#f0b840'], '#5f9a48'),
  garland_wild: (ctx) => garland(ctx, ['#a87ad0', '#f0f0f8', '#e88aa0', '#7ab0e8', '#f3d35b', '#d0648a'], '#6a9a4a'),
  garland_green: (ctx) => garland(ctx, ['#8cc86a', '#c4e49a', '#6ab07a', '#f0a8bc', '#c4e49a', '#8cc86a'], '#3f7a3e'),
  painted_bluegill: (ctx) => paintedFish(ctx, { back: '#3a5a8a', side: '#5a8ab8', belly: '#f0a860', fin: '#2e4a70' }),
  painted_carp: (ctx) => paintedFish(ctx, { back: '#8a6a2e', side: '#c09a48', belly: '#ecd8a0', fin: '#a05a30', big: true }),
  painted_perch: (ctx) => paintedFish(ctx, { back: '#8a8a2e', side: '#e0c040', belly: '#f8ecb0', fin: '#e07a30', stripes: '#5a6a28' }),
  crow_doll(ctx) {
    px(ctx, 4, 6, '#2e2a34', 8, 6);
    px(ctx, 5, 2, '#3a3642', 6, 5);
    px(ctx, 5, 2, '#524c5e', 3, 1);
    px(ctx, 11, 4, '#e8b83a', 3, 1);
    px(ctx, 11, 5, '#c8902a', 2, 1);
    px(ctx, 9, 3, '#fbf6ea', 1, 1);
    px(ctx, 4, 7, '#e07a22', 8, 2); // scarf
    px(ctx, 10, 9, '#c8621a', 2, 3);
    for (const x of [3, 4, 11, 12]) px(ctx, x, 11 + (x % 2), '#e0c470', 1, 3); // straw poking out
    px(ctx, 6, 12, '#e0c470', 1, 3);
    px(ctx, 9, 12, '#c8a850', 1, 3);
  },
  corn_sheaf(ctx) {
    for (let i = 0; i < 7; i++) {
      const lean = Math.round((i - 3) * 0.9);
      px(ctx, 5 + i, 7, '#c8a850', 1, 7);
      px(ctx, 5 + i + Math.sign(lean) * (Math.abs(lean) > 1 ? 1 : 0), 2 + (i % 2), i % 2 ? '#f2d04a' : '#e0b43a', 2, 5);
    }
    px(ctx, 3, 5, '#b0582a', 2, 3);
    px(ctx, 11, 5, '#8a6a2a', 2, 3);
    px(ctx, 4, 9, '#b83a3a', 8, 2); // bow
    px(ctx, 6, 11, '#8e2a2a', 1, 2);
    px(ctx, 9, 11, '#8e2a2a', 1, 2);
    px(ctx, 4, 14, '#a08040', 8, 1);
  },
  pie_stand(ctx) {
    for (let j = 0; j < 5; j++) px(ctx, 4 - Math.min(2, j), 3 + j, '#d8ecf2', 8 + Math.min(2, j) * 2, 1); // glass dome
    px(ctx, 5, 3, SNOW, 1, 3);
    px(ctx, 7, 1, '#b8d0dc', 2, 2);
    px(ctx, 3, 8, '#e0b060', 10, 2);
    px(ctx, 4, 6, '#c8843a', 8, 2);
    for (const x of [5, 7, 9]) px(ctx, x, 6, '#a82e3e', 1, 1);
    px(ctx, 2, 10, '#f2ece0', 12, 1);
    px(ctx, 7, 11, '#d8cfc0', 2, 3);
    px(ctx, 5, 14, '#f2ece0', 6, 1);
  },
  glass_star(ctx) {
    rows(ctx, 2, 1, ['.....a.....', '.....a.....', '....aab....', 'aaaacabbbbb', '.aaacabbbb.', '..aacbbbb..', '..aabbbbb..', '.aabb.bbbb.', '.ab.....bb.'], { a: '#f8d880', b: '#e8a848', c: '#fffbe8' });
    px(ctx, 7, 10, '#c8b8d8', 1, 3);
    glassBase(ctx);
  },
  glass_fir(ctx) {
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) {
      const w = 1 + j + k;
      px(ctx, 8 - w, 1 + k * 3 + j, '#8ad0b8', w, 1);
      px(ctx, 8, 1 + k * 3 + j, '#4a9a86', w, 1);
    }
    for (const [x, y] of [[7, 2], [6, 6], [5, 9]]) px(ctx, x, y, SNOW);
    px(ctx, 9, 5, '#f2a85a');
    px(ctx, 10, 9, '#f2a85a');
    px(ctx, 7, 11, '#c8b8d8', 2, 2);
    glassBase(ctx);
  },
  glass_bell(ctx) {
    px(ctx, 7, 1, '#c8453c', 2, 1);
    px(ctx, 5, 2, '#c8453c', 2, 1);
    px(ctx, 9, 2, '#a8342e', 2, 1);
    for (let j = 0; j < 8; j++) {
      const w = j < 2 ? 2 + j : j < 6 ? 3 + Math.floor(j / 3) : 5;
      px(ctx, 8 - w, 3 + j, '#a8d4ec', w, 1);
      px(ctx, 8, 3 + j, '#6aa4cc', w, 1);
    }
    px(ctx, 5, 5, SNOW, 1, 4);
    px(ctx, 7, 11, '#e8c050', 2, 2);
    glassBase(ctx);
  },
};

/** A drawing of a kite for the minigame and the sky: shape, paper colour. */
export function drawKite(ctx, x, y, shape, color) {
  ctx.save?.();
  ctx.translate?.(Math.round(x) - 8, Math.round(y) - 6);
  (shape === 'swallow' ? kiteSwallow : shape === 'box' ? kiteBox : kiteDiamond)(ctx, color);
  ctx.restore?.();
}

// ---- placed objects ------------------------------------------------------------------------------------------------
function keepsake(id) {
  return () => {
    const c = paint(18, 18, (ctx) => {
      ctx.translate(1, 1);
      FEST_ICONS[id](ctx);
    });
    selOutline(c);
    return { canvas: c, ox: -1, oy: -3, shadow: { x: 8, y: 13, rx: 6, ry: 2 } };
  };
}

export const FEST_MAKERS = {
  ...Object.fromEntries(Object.keys(FEST_DECOR).map((id) => [id, keepsake(id)])),
  /** Tobin's table: split willow, paper, string and one half-built kite. */
  kite_table(variant, season) {
    const c = paint(52, 36, (ctx) => {
      ctx.translate(2, 18);
      for (const x of [2, 43]) px(ctx, x, 4, WOOD[0], 3, 11);
      px(ctx, 0, 0, WOOD[3], 48, 2);
      px(ctx, 0, 2, WOOD[2], 48, 3);
      px(ctx, 0, 5, WOOD[0], 48, 1);
      [['#d8483c', 3], ['#3f7ec4', 6], ['#ecc23e', 9], ['#5a9a4a', 12]].forEach(([col, x], i) => px(ctx, x, -3 - (i % 2), col, 6, 3 + (i % 2))); // paper
      px(ctx, 21, -4, '#e6d8b8', 4, 4); // string
      px(ctx, 21, -3, '#c8b48a', 4, 1);
      ctx.save();
      ctx.translate(28, -15);
      kiteDiamond(ctx, '#ecc23e');
      ctx.restore();
      for (let k = 0; k < 3; k++) px(ctx, 41 + k * 2, -6 - k * 2, WOOD[2 + (k % 2)], 1, 6 + k * 2);
      if (season === 'winter') px(ctx, 0, -1, SNOW, 20, 1);
    });
    selOutline(c);
    return { canvas: c, ox: -2, oy: -18, shadow: { x: 24, y: 14, rx: 22, ry: 1 } };
  },
};

// ---- the village quilt ----------------------------------------------------------------------------------------------
const PATCH = 5;
const PATTERNS = {
  star: ['..#..', '.###.', '#####', '.###.', '#...#'],
  leaf: ['...##', '..###', '.###.', '###..', '#....'],
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  check: ['#.#.#', '.#.#.', '#.#.#', '.#.#.', '#.#.#'],
};
const PATTERN_IDS = Object.keys(PATTERNS);
const COLOR_IDS = Object.keys(QUILT_COLORS);

function patch(ctx, x, y, colorId, patternId, mine) {
  const base = (QUILT_COLORS[colorId] || QUILT_COLORS.berry).color;
  const light = colorId === 'snow';
  const ink = light ? '#b8a890' : mine ? '#fff8e4' : shade(base, 0.38);
  px(ctx, x, y, base, PATCH, PATCH);
  (PATTERNS[patternId] || PATTERNS.star).forEach((line, j) => [...line].forEach((ch, i) => ch === '#' && px(ctx, x + i, y + j, ink)));
}

/** One woven row: the village's squares (fixed by the year), with yours in its place. */
function quiltRow(ctx, x, y, row) {
  for (let i = 0; i < QUILT_COLS; i++) {
    const mine = row.sq && row.sq.col === i;
    const c = mine ? row.sq.c : COLOR_IDS[Math.floor(hash2(i, row.year, 5201) * COLOR_IDS.length)];
    const p = mine ? row.sq.p : PATTERN_IDS[Math.floor(hash2(i, row.year, 5203) * PATTERN_IDS.length)];
    patch(ctx, x + i * PATCH, y, c, p, mine);
  }
}

export const QUILT_TYPES = new Set(['village_quilt', 'quilt_frame']);

export function quiltKey(obj, season) {
  const q = (obj.quilt || []).map((r) => `${r.year}${r.sq ? `${r.sq.c}${r.sq.p}${r.sq.col}` : ''}`).join('|');
  return `${obj.type}:${season === 'winter' ? 'w' : ''}:${q}`;
}

export function quiltSprite(obj, season) {
  const list = (obj.quilt || []).slice(-QUILT_ROWS);
  const frame = obj.type === 'quilt_frame';
  const W = QUILT_COLS * PATCH;
  const c = paint(72, 56, (ctx) => {
    ctx.translate(4, 38);
    if (frame) { // a low sewing frame with this year's row stretched on it
      for (const x of [1, 60]) px(ctx, x, -12, WOOD[1], 3, 26);
      px(ctx, 0, -13, WOOD[3], 64, 2);
      px(ctx, 0, 1, WOOD[2], 64, 2);
      px(ctx, 2, -11, '#efe4cc', W, 12);
      const row = list[list.length - 1];
      if (row) quiltRow(ctx, 2, -9, row);
      for (let i = 0; i < W; i += 3) px(ctx, 2 + i, -2, '#c8b48a'); // loose stitches along the next row
      px(ctx, 24, 5, WOOD[2], 12, 7); // a basket of wool
      [['#b83a4a', 25], ['#3f6fae', 29], ['#e0a83a', 33]].forEach(([col, x]) => px(ctx, x, 3, col, 3, 3));
      return;
    }
    const h = Math.max(1, list.length) * PATCH + 3;
    for (const x of [-1, 62]) {
      px(ctx, x, -36, WOOD[1], 3, 50);
      px(ctx, x, -36, WOOD[3], 1, 50);
    }
    px(ctx, -2, -37, WOOD[3], 68, 2);
    px(ctx, -2, -35, WOOD[0], 68, 1);
    px(ctx, 1, -36, '#8a3a44', W + 2, h + 3); // binding
    list.forEach((r, i) => quiltRow(ctx, 2, -34 + i * PATCH, r));
    for (let i = 0; i < W; i += 4) px(ctx, 3 + i, -34 + h - 3, '#efe4cc', 2, 1); // the hem
    if (season === 'winter') px(ctx, -2, -38, SNOW, 68, 1);
  });
  selOutline(c);
  return { canvas: c, ox: -4, oy: -38, shadow: { x: 32, y: 14, rx: 31, ry: 1 } };
}
