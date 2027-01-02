// Town dressing (village redesign): cottage vegetable patches, woodpiles, a hand cart, clipped hedges and a
// laundry line. Original pixel art in the same palette as the garden pieces; every piece changes with the season.
// Signature matches sprites.js MAKERS: (variant, season) -> { canvas, ox, oy, shadow }.
import { paint, selOutline } from './pixel.js';
import { hash2 } from './noise.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}
function make(w, h, ox, oy, shadow, fn) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  selOutline(c);
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}

const WOOD = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
const SOIL = ['#3a2618', '#4e3322', '#62432c', '#7a5638'];
const LEAF = ['#2d703d', '#3f9049', '#62b257', '#8ccb63', '#b4e07e'];
const HEDGE = {
  spring: ['#2a5e32', '#357a3c', '#4a9446', '#68ae56', '#8cc86a'],
  summer: ['#24562c', '#2f6e36', '#43873f', '#5ea04e', '#7eba60'],
  fall: ['#4a5a28', '#5e6e2e', '#7a8236', '#9c9440', '#c0a64c'],
  winter: ['#22402e', '#2c5038', '#3a6244', '#4e7652', '#62886a'],
};
const SNOW = ['#c9d6e4', '#e6eef4', '#f7fbfd'];

function snowCap(ctx, x, y, w) {
  px(ctx, x, y - 1, SNOW[2], w, 2);
  px(ctx, x, y + 1, SNOW[0], w, 1);
}

/** 2x2 raised bed: timber edging, dark furrowed soil, three rows of whatever the season grows. */
function veg_patch(variant, season) {
  return make(32, 34, 0, -2, { x: 16, y: 31, rx: 15, ry: 2 }, (ctx) => {
    // timber frame
    px(ctx, 0, 4, WOOD[1], 32, 30);
    px(ctx, 0, 4, WOOD[3], 32, 2);
    px(ctx, 0, 31, WOOD[0], 32, 3);
    // soil with furrows
    px(ctx, 2, 6, SOIL[1], 28, 25);
    for (let y = 8; y < 31; y += 7) {
      px(ctx, 2, y, SOIL[0], 28, 2);
      px(ctx, 2, y + 2, SOIL[2], 28, 1);
    }
    for (let i = 0; i < 18; i++) px(ctx, 3 + Math.floor(hash2(i, variant, 7) * 26), 7 + Math.floor(hash2(i, variant, 8) * 23), SOIL[3], 1, 1);
    if (season === 'winter') {
      for (let i = 0; i < 9; i++) px(ctx, 3 + Math.floor(hash2(i, 3, 9) * 24), 7 + Math.floor(hash2(i, 4, 9) * 22), SNOW[1], 3, 2);
      snowCap(ctx, 0, 4, 32);
      // a few leeks left standing
      for (const x of [8, 18]) {
        px(ctx, x, 9, '#e8e4cc', 2, 4);
        px(ctx, x, 5, LEAF[1], 2, 4);
      }
      return;
    }
    const rows = [10, 17, 24];
    rows.forEach((ry, r) => {
      for (let i = 0; i < 4; i++) {
        const x = 4 + i * 7;
        const kind = (r + variant) % 3;
        if (season === 'spring') {
          // fresh sprouts
          px(ctx, x + 2, ry - 2, LEAF[3], 1, 3);
          px(ctx, x + 1, ry - 3, LEAF[4], 1, 1);
          px(ctx, x + 3, ry - 3, LEAF[3], 2, 1);
          px(ctx, x + 2, ry + 1, LEAF[1], 1, 1);
        } else if (season === 'summer') {
          if (kind === 0) {
            // cabbage
            px(ctx, x, ry - 3, LEAF[1], 6, 5);
            px(ctx, x + 1, ry - 4, LEAF[2], 4, 5);
            px(ctx, x + 2, ry - 3, '#c8e8a0', 2, 3);
          } else if (kind === 1) {
            // carrot tops
            for (const dx of [1, 3, 5]) px(ctx, x + dx, ry - 4, LEAF[2], 1, 4);
            px(ctx, x + 2, ry, '#e8843a', 3, 1);
          } else {
            // tomato on a cane
            px(ctx, x + 3, ry - 8, WOOD[3], 1, 9);
            px(ctx, x + 1, ry - 6, LEAF[1], 5, 5);
            px(ctx, x + 1, ry - 4, '#d8443a', 2, 2);
            px(ctx, x + 4, ry - 2, '#e8583e', 2, 2);
          }
        } else {
          // fall: pumpkins and turning leaves
          if (kind === 0 && i % 2 === 0) {
            px(ctx, x, ry - 4, '#c8642a', 7, 5);
            px(ctx, x + 1, ry - 5, '#e0843a', 5, 6);
            px(ctx, x + 3, ry - 7, LEAF[0], 1, 2);
            px(ctx, x + 2, ry - 4, '#f0a050', 1, 3);
          } else {
            px(ctx, x + 1, ry - 3, '#9a8a3a', 4, 3);
            px(ctx, x + 2, ry - 4, '#c0a64c', 2, 1);
          }
        }
      }
    });
  });
}

/** 2x1 stacked firewood under a little board roof. */
function woodpile(variant, season) {
  return make(32, 24, 0, -8, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    // roof board and posts
    px(ctx, 1, 2, WOOD[0], 2, 22);
    px(ctx, 29, 2, WOOD[0], 2, 22);
    px(ctx, 0, 0, WOOD[2], 32, 3);
    px(ctx, 0, 0, WOOD[4], 32, 1);
    // log ends, three rows
    px(ctx, 3, 5, '#4a3020', 26, 19); // shadowed gaps between the logs
    for (let r = 0; r < 3; r++) {
      const y = 18 - r * 6;
      const off = r % 2 ? 3 : 0;
      for (let i = 0; i < 5; i++) {
        const x = 3 + off + i * 5;
        if (x + 5 > 29) continue;
        // a round cut end: bark rim, pale wood, growth ring, heart
        px(ctx, x + 1, y, '#6e4a2e', 3, 5);
        px(ctx, x, y + 1, '#6e4a2e', 5, 3);
        px(ctx, x + 1, y + 1, '#d8ae74', 3, 3);
        px(ctx, x + 2, y + 2, hash2(i, r, variant + 3) < 0.5 ? '#b08050' : '#c49660', 1, 1);
        px(ctx, x + 1, y + 1, '#ecca92', 1, 1);
      }
    }
    if (season === 'winter') snowCap(ctx, 0, 0, 32);
  });
}

/** 2x1 hand cart with a load that follows the season; handles to the left. */
function cart(variant, season) {
  return make(34, 22, -2, -6, { x: 17, y: 15, rx: 14, ry: 2 }, (ctx) => {
    // handles
    px(ctx, 0, 11, WOOD[1], 9, 2);
    px(ctx, 0, 11, WOOD[3], 9, 1);
    // bed
    px(ctx, 6, 8, WOOD[1], 26, 8);
    px(ctx, 6, 8, WOOD[3], 26, 2);
    for (let x = 8; x < 32; x += 6) px(ctx, x, 10, WOOD[0], 1, 6);
    // load
    const load = {
      spring: ['#e8e4cc', '#8ccb63', '#f3d35b'],
      summer: ['#d8443a', '#62b257', '#e8c050'],
      fall: ['#e0843a', '#c8642a', '#b02e2e'],
      winter: ['#9c6b43', '#764d2e', '#bd8858'],
    }[season] || ['#d8443a', '#62b257', '#e8c050'];
    for (let i = 0; i < 9; i++) {
      const x = 8 + i * 2.6;
      const y = 4 + (i % 3 === 1 ? -1 : 1);
      px(ctx, Math.round(x), y, load[i % load.length], 4, 4);
      px(ctx, Math.round(x) + 1, y, '#ffffff33', 1, 1);
    }
    if (season === 'winter') snowCap(ctx, 7, 4, 24);
    // wheel
    const cx = 24;
    const cy = 16;
    px(ctx, cx - 5, cy - 2, '#3a2618', 10, 5);
    px(ctx, cx - 3, cy - 4, '#3a2618', 6, 9);
    px(ctx, cx - 2, cy - 1, WOOD[2], 4, 3);
    px(ctx, cx - 1, cy, '#2a1a10', 2, 1);
  });
}

/** 1x1 clipped hedge: fills its tile edge to edge (no side outline) so a row reads as one hedge. */
function hedge(variant, season) {
  const H = HEDGE[season] || HEDGE.spring;
  const c = paint(16, 21, (ctx) => {
    ctx.translate(0, 1);
    px(ctx, 0, -1, '#1a2a1c', 16, 1); // top and bottom edge lines only
    px(ctx, 0, 19, '#1a2a1c', 16, 1);
    px(ctx, 0, 3, H[1], 16, 17);
    px(ctx, 0, 15, H[0], 16, 5);
    px(ctx, 0, 2, H[2], 16, 4);
    for (let i = 0; i < 4; i++) px(ctx, 1 + i * 4, 1, H[3], 3, 2);
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(hash2(i, variant, 21) * 15);
      const y = 4 + Math.floor(hash2(i, variant, 22) * 11);
      px(ctx, x, y, hash2(i, 9, variant) < 0.5 ? H[3] : H[2], 2, 1);
      px(ctx, x + 1, y + 2, H[0], 1, 1);
    }
    px(ctx, 0, 1, H[4], 16, 1);
    if (season === 'spring') for (let i = 0; i < 3; i++) px(ctx, 2 + i * 5, 5 + (i % 2) * 5, '#fbf6ea', 1, 1);
    if (season === 'winter') snowCap(ctx, 0, 2, 16);
  });
  return { canvas: c, ox: 0, oy: -5, shadow: { x: 8, y: 15, rx: 8, ry: 2 } };
}

/** 3x1 laundry line between two posts; washing in spring to fall, a bare frosted line in winter. */
function laundry_line(variant, season) {
  return make(48, 30, 0, -16, { x: 24, y: 15, rx: 20, ry: 1 }, (ctx) => {
    for (const x of [2, 44]) {
      px(ctx, x, 2, WOOD[1], 2, 28);
      px(ctx, x, 2, WOOD[3], 1, 28);
      px(ctx, x - 2, 2, WOOD[2], 6, 2);
    }
    // sagging line
    const lineY = (x) => 4 + Math.round(Math.sin(((x - 4) / 40) * Math.PI) * 3);
    for (let x = 4; x < 44; x++) px(ctx, x, lineY(x), '#e4dac4', 1, 1);
    if (season === 'winter') {
      for (let x = 6; x < 44; x += 5) px(ctx, x, lineY(x) - 1, SNOW[2], 2, 1);
      return;
    }
    const washing = [
      ['#e4eef8', 9, 11], // sheet
      ['#d8443a', 7, 8], // red shirt
      ['#4f74b0', 6, 10], // blue trousers
      ['#f3d35b', 6, 6], // yellow cloth
      ['#fbf6ea', 7, 9],
    ];
    let x = 6 + (variant % 2) * 2;
    for (let i = 0; i < washing.length && x < 40; i++) {
      const [c, w, h] = washing[(i + variant) % washing.length];
      if (x + w > 42) break;
      const y = lineY(x + Math.floor(w / 2)) + 1;
      px(ctx, x, y, c, w, h);
      px(ctx, x, y, '#ffffff55', w, 1);
      px(ctx, x, y + h - 1, '#00000022', w, 1);
      px(ctx, x + 1, y - 1, '#c8bca4', 1, 2); // pegs
      px(ctx, x + w - 2, y - 1, '#c8bca4', 1, 2);
      x += w + 2;
    }
  });
}

export const TOWN_MAKERS = { veg_patch, woodpile, cart, hedge, laundry_line };
