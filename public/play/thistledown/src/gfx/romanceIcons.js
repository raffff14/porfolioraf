// Phase 2 romance art (procedural, same cozy pixel style): the Ribbon Posy and the Twinewire Band item icons
// (16x16, outlined by icons.js), and the small Villagers-tab marks: a heart ring for marriage candidates
// (its look follows the stage) and a pale locked heart for hearts that open once you court them.
import { shade } from './palette.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const STEM = ['#2f5a2a', '#3f7a36', '#5a9a48'];
const RIBBON = ['#2a6a4a', '#3f8a62', '#6ab88a'];
const COPPER = ['#6a3418', '#a85a2a', '#d8844a', '#f4b47a'];
const IRON = ['#2a2e36', '#4a525c', '#7a848e', '#aab4bc'];

/** A five-petal bloom centred at (cx, cy). */
function bloom(ctx, cx, cy, petal, heart = '#f4d24a') {
  const light = shade(petal, 0.3);
  const dark = shade(petal, -0.3);
  px(ctx, cx - 1, cy - 2, petal, 3, 1);
  px(ctx, cx - 2, cy - 1, petal, 5, 3);
  px(ctx, cx - 1, cy + 2, dark, 3, 1);
  px(ctx, cx - 1, cy - 1, light, 1, 1);
  px(ctx, cx, cy, heart);
}

export const ROMANCE_ICONS = {
  ribbon_posy(ctx) {
    // stems gathered into a bunch
    for (const [x0, x1] of [[5, 7], [8, 8], [11, 9]]) {
      for (let y = 8; y <= 14; y++) {
        const t = (y - 8) / 6;
        px(ctx, Math.round(x0 + (x1 - x0) * t), y, STEM[y % 2 ? 1 : 0]);
      }
    }
    px(ctx, 7, 13, STEM[2], 2, 2);
    // leaves
    px(ctx, 3, 8, STEM[1], 2, 1);
    px(ctx, 4, 9, STEM[0], 1, 1);
    px(ctx, 12, 9, STEM[1], 2, 1);
    // three blooms: rose pink, cream, lavender
    bloom(ctx, 5, 5, '#e87a92');
    bloom(ctx, 11, 5, '#b89ae0');
    bloom(ctx, 8, 3, '#f4ecd8', '#e8b030');
    // the green silk ribbon, bow and tails
    px(ctx, 6, 10, RIBBON[1], 5, 2);
    px(ctx, 6, 10, RIBBON[2], 5, 1);
    px(ctx, 4, 9, RIBBON[1], 2, 2);
    px(ctx, 11, 9, RIBBON[1], 2, 2);
    px(ctx, 8, 10, RIBBON[0], 1, 2);
    px(ctx, 6, 12, RIBBON[0], 1, 2);
    px(ctx, 10, 12, RIBBON[0], 1, 3);
  },
  twinewire_band(ctx) {
    // a ring lying at a slant: thin at the back, thicker at the front, copper and iron strands alternating
    const cx = 8;
    const cy = 9.5;
    for (let a = 0; a < 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      const x = cx + Math.cos(t) * 6;
      const y = cy + Math.sin(t) * 3.6;
      const strand = Math.floor(a / 5) % 2 ? COPPER : IRON;
      const front = Math.sin(t) > 0;
      const lit = Math.cos(t) < -0.3 ? 3 : front ? 2 : 1;
      px(ctx, x, y, strand[lit]);
      if (front) px(ctx, x, y + 1, strand[Math.max(0, lit - 2)]);
    }
    // the twist where the strands meet, on top
    px(ctx, 7, 5, COPPER[3], 2, 1);
    px(ctx, 7, 6, IRON[3], 2, 1);
    px(ctx, 6, 5, IRON[2]);
    px(ctx, 9, 6, COPPER[2]);
    // a glint
    px(ctx, 3, 8, '#fff4dc');
  },
};

/** One icon drawer for an item id, or null (icons.js drawerFor). */
export function romanceIconDrawer(id) {
  return ROMANCE_ICONS[id] || null;
}

const RING_COLORS = {
  single: { band: '#8a6a48', heart: '#d8504a' }, // a candidate: plain band, red heart
  dating: { band: '#c8a03a', heart: '#e86a8a' },
  engaged: { band: '#d0a030', heart: '#f08aa8' },
  married: { band: '#b8862a', heart: '#d83a5a' },
};

/** 9x8 heart ring: a little band with a heart set in it (Villagers tab, beside a candidate's name). */
export function drawHeartRing(ctx, x, y, stage = 'single') {
  const c = RING_COLORS[stage] || RING_COLORS.single;
  const ink = '#3a2418';
  const band = ['..#####..', '.#.....#.', '#.......#', '#.......#', '.#.....#.', '..#####..'];
  band.forEach((r, j) => {
    for (let i = 0; i < 9; i++) if (r[i] === '#') px(ctx, x + i, y + 2 + j, c.band);
  });
  px(ctx, x + 2, y + 7, shade(c.band, -0.3), 5, 1);
  // the heart on top of the band
  const heart = ['##.##', '#####', '.###.', '..#..'];
  heart.forEach((r, j) => {
    for (let i = 0; i < 5; i++) if (r[i] === '#') px(ctx, x + 2 + i, y + j, c.heart);
  });
  px(ctx, x + 2, y, shade(c.heart, 0.4));
  if (stage === 'married') px(ctx, x + 4, y + 4, ink); // a tiny knot under the heart: it's for keeps
}

/** 7x6 locked heart: a heart a single candidate can't reach until you court them. */
export function drawLockedHeart(ctx, x, y) {
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') px(ctx, x + i, y + j, '#9a7a56');
  });
  px(ctx, x + 2, y + 2, '#f0e0c0', 3, 1); // a little ribbon tied across it
  px(ctx, x + 3, y + 3, '#f0e0c0', 1, 1);
}
