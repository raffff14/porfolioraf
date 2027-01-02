// Building exteriors, drawn procedurally: shingled roofs, material walls (planks / timber-framed plaster /
// stone), foundation, door, shuttered windows with flower boxes, trade signs, awnings and chimneys.
import { paint, selOutline } from './pixel.js';
import { hash2, valueNoise } from './noise.js';
import { BUILDINGS } from '../world/objects.js';
import { P, shade } from './palette.js';

export const ROOF_EXTRA = 24; // px the sprite extends above the footprint

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function roof(ctx, x0, x1, top, bottom, color, season, seed) {
  const ridge = 4;
  for (let y = top; y < bottom; y++) {
    const p = (y - top) / (bottom - top);
    const inset = Math.round((1 - p) * 4);
    const row = Math.floor((y - top - ridge) / 5);
    const ly = (y - top - ridge) % 5;
    for (let x = x0 + inset; x < x1 - inset; x++) {
      let c;
      if (y < top + ridge) {
        c = y === top ? shade(color, -0.35) : y === top + 1 ? shade(color, 0.28) : shade(color, 0.05);
      } else {
        const off = row % 2 ? 3 : 0;
        const lx = (x - x0 + off) % 7;
        const tint = (hash2(Math.floor((x - x0 + off) / 7), row, seed) - 0.5) * 0.16;
        c = shade(color, tint + (p < 0.5 ? 0.06 : -0.04));
        // Overlapping shingles: seams only on the lower half of each course, rounded lower corners
        if (ly === 4) c = shade(color, -0.38);
        else if (ly === 0) c = shade(color, tint + 0.2);
        else if (lx === 0 && ly >= 2) c = shade(color, -0.3);
        else if ((lx === 1 || lx === 6) && ly === 3) c = shade(color, tint - 0.14);
        // sparse weathering/moss specks, dithered so they never form solid blocks
        if (valueNoise(x, y, 5, seed) > 0.86 && ly > 0 && ly < 4 && (x + y) % 2 === 0) c = season === 'fall' ? '#a8823c' : shade('#6f8a4a', tint);
      }
      px(ctx, x, y, c);
    }
  }
  // fascia + eave shadow line
  px(ctx, x0, bottom, shade(color, -0.5), x1 - x0, 2);
  if (season === 'winter') {
    for (let x = x0 + 1; x < x1 - 1; x++) {
      const depth = Math.floor((bottom - top) * 0.55 + (valueNoise(x, 0, 5, seed + 3) - 0.5) * 8);
      for (let y = top; y < top + depth; y++) px(ctx, x, y, y > top + depth - 2 ? '#c9d6e4' : (x + y) % 9 === 0 ? '#e6eef4' : '#f7fbfd');
      if (hash2(x, 1, seed) < 0.18) px(ctx, x, bottom + 2, '#dff0fa', 1, 2 + Math.floor(hash2(x, 2, seed) * 3));
    }
  }
}

function wallTexture(ctx, kind, x0, x1, top, bottom, seed) {
  for (let y = top; y < bottom; y++) {
    for (let x = x0; x < x1; x++) {
      let c;
      if (kind === 'wood') {
        const plank = Math.floor((y - top) / 4);
        const ly = (y - top) % 4;
        const off = Math.floor(hash2(plank, 0, seed) * 20);
        const base = ['#a8744a', '#9c6b43', '#b07c50', '#946440'][Math.floor(hash2(Math.floor((x + off) / 20), plank, seed) * 4)];
        c = ly === 3 ? '#5e3d24' : ly === 0 ? shade(base, 0.12) : base;
        if ((x + off) % 20 === 0 && ly !== 3) c = '#6e4a2e';
        if (x - x0 < 3) c = '#6e4a2e';
        else if (x1 - x <= 3) c = '#553420';
      } else if (kind === 'stone') {
        const row = Math.floor((y - top) / 6);
        const ly = (y - top) % 6;
        const off = row % 2 ? 5 : 0;
        const bx = Math.floor((x - x0 + off) / 10);
        const lx = (x - x0 + off) % 10;
        const base = ['#a39b92', '#b3aba1', '#968e86', '#bcb4a8'][Math.floor(hash2(bx, row, seed) * 4)];
        c = ly === 5 || lx === 9 ? '#6e6660' : ly === 0 || lx === 0 ? shade(base, 0.14) : base;
      } else {
        // plaster with timber frame
        c = valueNoise(x, y, 4, seed) > 0.7 ? P.plasterDark : P.plaster;
        const beamX = (x - x0) % 24;
        const relY = y - top;
        const h = bottom - top;
        if (x - x0 < 3 || x1 - x <= 3 || beamX < 2 || relY < 3 || Math.abs(relY - Math.floor(h / 2)) < 1) c = beamX === 0 || x - x0 === 0 ? '#4a3020' : '#6e4a2e';
      }
      px(ctx, x, y, c);
    }
  }
}

function windowAt(ctx, x, y, shutter, season, seed) {
  // shutters
  px(ctx, x - 4, y, shutter, 4, 13);
  px(ctx, x + 14, y, shutter, 4, 13);
  px(ctx, x - 4, y, shade(shutter, 0.25), 1, 13);
  px(ctx, x + 14, y, shade(shutter, 0.25), 1, 13);
  for (let ly = y + 2; ly < y + 12; ly += 3) {
    px(ctx, x - 3, ly, shade(shutter, -0.3), 2, 1);
    px(ctx, x + 15, ly, shade(shutter, -0.3), 2, 1);
  }
  // frame + glass
  px(ctx, x - 1, y - 1, '#f1e6cc', 16, 15);
  px(ctx, x, y, '#3a5a78', 14, 13);
  for (let gy = 0; gy < 13; gy++) {
    for (let gx = 0; gx < 14; gx++) {
      const diag = gx + gy;
      let c = gy < 6 ? '#8ec8e6' : '#6aa8d2';
      if (diag > 3 && diag < 6) c = '#d8f1fb';
      else if (diag > 7 && diag < 9) c = '#b8e2f4';
      px(ctx, x + gx, y + gy, c);
    }
  }
  px(ctx, x + 6, y, '#f1e6cc', 2, 13);
  px(ctx, x, y + 6, '#f1e6cc', 14, 1);
  // sill + flower box
  px(ctx, x - 2, y + 13, '#d8c8a8', 18, 2);
  px(ctx, x - 1, y + 15, '#7a4a2e', 16, 4);
  px(ctx, x - 1, y + 15, '#9c6040', 16, 1);
  if (season === 'winter') {
    px(ctx, x - 2, y + 12, '#f7fbfd', 18, 2);
    return;
  }
  const flowers = season === 'fall' ? ['#e0843a', '#c9533e', '#e8c050'] : ['#ee8fa8', '#f3d35b', '#fbf6ea', '#b48ae0'];
  for (let i = 0; i < 7; i++) {
    const fx = x + i * 2;
    px(ctx, fx, y + 13, '#3f8a46', 2, 2);
    if (hash2(i, x, seed) < 0.75) px(ctx, fx + (i % 2), y + 12 + (i % 2), flowers[(i + x) % flowers.length]);
  }
}

function door(ctx, x, y, w, h, color) {
  px(ctx, x - 2, y - 3, '#4a3020', w + 4, h + 3); // frame
  px(ctx, x - 1, y - 2, '#7a5236', w + 2, 2); // lintel
  px(ctx, x, y, color, w, h);
  for (let dx = 3; dx < w; dx += 3) px(ctx, x + dx, y + 1, shade(color, -0.22), 1, h - 1);
  px(ctx, x, y, shade(color, 0.2), w, 1);
  px(ctx, x + 2, y + 3, '#2a3a52', w - 4, 4); // little window
  px(ctx, x + 3, y + 3, '#8ec8e6', w - 6, 3);
  px(ctx, x + w - 3, y + Math.floor(h / 2) + 2, '#e8c050', 2, 2); // knob
  px(ctx, x - 3, y + h - 1, '#8a8278', w + 6, 2); // step
  px(ctx, x - 3, y + h - 1, '#b3aba1', w + 6, 1);
}

const ICONS = {
  // 9x7 icons drawn on hanging signs
  bag: ['..###....', '.#...#...', '#######..', '#.###.#..', '#.#.#.#..', '#.###.#..', '.#####...'],
  anvil: ['.........', '#######..', '.######..', '...##....', '..####...', '.######..', '.........'],
  saw: ['#........', '##.......', '#.#######', '#..#.#.#.', '.........', '.........', '.........'],
  heart: ['.##.##...', '#######..', '#######..', '.#####...', '..###....', '...#.....', '.........'],
  mug: ['.....#...', '#####.#..', '#...#..#.', '#...#..#.', '#...#.#..', '#####....', '.###.....'],
};
const ICON_COL = { bag: '#4f8c59', anvil: '#5a5f6e', saw: '#8a8a96', heart: '#d6453c', mug: '#b8742a', lantern: '#3a3a46' };
// M6: the keepers' lodge sign — a lantern in a ring, no lettering
ICONS.lantern = ['...#.....', '..###....', '.#...#...', '.#.#.#...', '.#...#...', '..###....', '.........'];

/**
 * M6: buildings whose BUILDINGS entry lives in world/objects.js (added by the maps); these defaults keep the art
 * drawable before then. Stone and timber, slate roof, one window, a chimney.
 */
const DEFAULT_DEFS = {
  lodge: { w: 6, h: 4, door: 2, roof: 'roofSlate', wall: 'stone', chimney: true, windows: 1, name: "Keepers' Lodge" },
};
const FALLBACK_DEF = { w: 5, h: 4, door: 2, roof: 'roofBrown', wall: 'wood', windows: 1, name: 'Building' };
export function buildingDef(variant) {
  return BUILDINGS[variant] || DEFAULT_DEFS[variant] || FALLBACK_DEF;
}

/** M6: the lodge's own touches — a timber gable band, a dark iron lantern bracket beside the door, a lantern sign. */
function lodgeDetails(ctx, b, x0, x1, wallTop, bottom, doorX) {
  // a timber band under the eaves
  px(ctx, x0 + 1, wallTop + 3, '#5a3a22', x1 - x0 - 2, 2);
  px(ctx, x0 + 1, wallTop + 3, '#7a5232', x1 - x0 - 2, 1);
  // iron bracket and an empty, dark lantern beside the door
  const bx = doorX - 9;
  const by = bottom - 30;
  px(ctx, bx, by, '#2a2e36', 6, 1);
  px(ctx, bx, by, '#2a2e36', 1, 4);
  px(ctx, bx + 3, by + 1, '#2a2e36', 5, 2);
  px(ctx, bx + 3, by + 3, '#2a2e36', 5, 6);
  px(ctx, bx + 4, by + 4, '#26323e', 3, 4);
  px(ctx, bx + 6, by + 4, '#5a7088', 1, 1);
  if (!b.sign) hangingSign(ctx, doorX + 16, wallTop + 7, 'lantern');
}

function hangingSign(ctx, x, y, icon) {
  px(ctx, x - 2, y - 4, '#3a3a46', 14, 2); // bracket
  px(ctx, x, y - 2, '#3a3a46', 1, 3);
  px(ctx, x + 10, y - 2, '#3a3a46', 1, 3);
  px(ctx, x - 2, y, '#6e4a2e', 15, 11);
  px(ctx, x - 1, y + 1, '#e8d4a8', 13, 9);
  const rows = ICONS[icon];
  if (!rows) return;
  rows.forEach((r, iy) => {
    for (let ix = 0; ix < r.length; ix++) if (r[ix] === '#') px(ctx, x + 1 + ix, y + 2 + iy, ICON_COL[icon]);
  });
}

function awning(ctx, x0, x1, y, colA, colB) {
  for (let x = x0; x < x1; x++) {
    const stripe = Math.floor((x - x0) / 4) % 2 ? colA : colB;
    px(ctx, x, y, shade(stripe, 0.15), 1, 1);
    px(ctx, x, y + 1, stripe, 1, 5);
    if ((x - x0) % 4 !== 3) px(ctx, x, y + 6, stripe, 1, 1);
    px(ctx, x, y + 6 + ((x - x0) % 4 === 1 || (x - x0) % 4 === 2 ? 1 : 0), shade(stripe, -0.25), 1, 1);
  }
}

function chimney(ctx, x, top, h, season) {
  for (let y = top; y < top + h; y++) {
    for (let cx = x; cx < x + 10; cx++) {
      const row = Math.floor((y - top) / 3);
      const brick = (cx - x + (row % 2 ? 2 : 0)) % 5;
      let c = (y - top) % 3 === 2 || brick === 4 ? '#6e3a2e' : cx < x + 3 ? '#c4664e' : '#a8503e';
      px(ctx, cx, y, c);
    }
  }
  px(ctx, x - 1, top, '#5a5a66', 12, 3);
  px(ctx, x - 1, top, '#8a8a96', 12, 1);
  if (season === 'winter') px(ctx, x - 1, top - 1, '#f7fbfd', 12, 2);
}

// ------------------------------------------------------------------ M7
/** Farmhouse tiers 1-3: a porch, then a side wing roofline and a second chimney, then a dormer and flower baskets. */
function farmhouseTier(ctx, tier, b, x0, x1, wallTop, bottom, doorX, roofColor, season, seed) {
  // 1. porch: shingled lean-to roof on posts, plank deck, a bench
  const px0 = doorX - 14;
  const px1 = doorX + 20;
  const deckY = bottom - 4;
  px(ctx, px0, deckY - 1, '#8a5e3a', px1 - px0, 2);
  px(ctx, px0, deckY - 1, '#b07c50', px1 - px0, 1);
  for (const x of [px0, px1 - 3]) {
    px(ctx, x, wallTop + 6, '#f1e6cc', 3, deckY - wallTop - 6);
    px(ctx, x + 2, wallTop + 6, '#c8bca4', 1, deckY - wallTop - 6);
  }
  for (let y = 0; y < 6; y++) {
    const c = y === 0 ? shade(roofColor, 0.25) : y === 5 ? shade(roofColor, -0.4) : (y % 2 ? shade(roofColor, -0.1) : roofColor);
    px(ctx, px0 - 2 + y, wallTop + y, c, px1 - px0 + 4 - y * 2, 1);
  }
  if (season === 'winter') px(ctx, px0 - 2, wallTop - 1, '#f7fbfd', px1 - px0 + 4, 2);
  if (tier < 2) return;
  // 2. side wing: a cross gable over the right of the roof, and a second chimney on the left
  const gx = x1 - 30;
  const gTop = 8;
  for (let y = gTop; y < wallTop; y++) {
    const half = Math.round(((y - gTop) / (wallTop - gTop)) * 20);
    for (let x = gx - half; x < gx + half; x++) {
      const edge = Math.abs(x + 0.5 - gx) > half - 3;
      px(ctx, x, y, edge ? (x < gx ? shade(roofColor, 0.12) : shade(roofColor, -0.25)) : (y % 4 === 0 ? '#94643e' : '#a8744a'));
    }
  }
  px(ctx, gx - 4, wallTop - 14, '#f1e6cc', 8, 8); // round-topped gable window
  px(ctx, gx - 3, wallTop - 13, '#6aa8d2', 6, 6);
  px(ctx, gx - 3, wallTop - 13, '#b8e2f4', 2, 2);
  px(ctx, gx - 1, wallTop - 13, '#f1e6cc', 1, 6);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 10; x++) {
    const c = (x + (y % 2) * 2) % 5 === 4 || y === 2 ? '#6e3a2e' : x < 3 ? '#c4664e' : '#a8503e';
    px(ctx, x0 + 10 + x, 2 + y, c);
  }
  px(ctx, x0 + 9, 1, '#5a5a66', 12, 2);
  if (season === 'winter') px(ctx, gx - 20, wallTop - 2, '#f7fbfd', 40, 2);
  if (tier < 3) return;
  // 3. a dormer on the roof, hanging baskets on the porch and a weathervane
  const dx = x0 + Math.round((x1 - x0) * 0.33);
  const dy = Math.round(wallTop * 0.42);
  px(ctx, dx - 9, dy - 3, shade(roofColor, -0.3), 18, 2);
  for (let y = 0; y < 5; y++) px(ctx, dx - 8 + y, dy - 8 + y, shade(roofColor, 0.15), 16 - y * 2, 1);
  px(ctx, dx - 6, dy - 3, '#f1e6cc', 12, 10);
  px(ctx, dx - 5, dy - 2, '#6aa8d2', 10, 8);
  px(ctx, dx - 5, dy - 2, '#b8e2f4', 3, 3);
  px(ctx, dx - 1, dy - 2, '#f1e6cc', 2, 8);
  px(ctx, dx - 7, dy + 7, '#7a4a2e', 14, 3);
  for (let i = 0; i < 6; i++) px(ctx, dx - 6 + i * 2, dy + 6 + (i % 2), season === 'winter' ? '#f7fbfd' : ['#ee8fa8', '#f3d35b', '#b48ae0'][i % 3], 2, 1);
  for (const bx of [px0 + 4, px1 - 8]) {
    px(ctx, bx + 2, wallTop + 6, '#3a3a46', 1, 3);
    px(ctx, bx, wallTop + 9, '#8a5e3a', 5, 3);
    if (season !== 'winter') for (let i = 0; i < 5; i++) px(ctx, bx + i, wallTop + 8 + (i % 2), i % 2 ? '#3f8a46' : '#ee8fa8');
  }
  const vx = x0 + Math.round((x1 - x0) / 2);
  px(ctx, vx, 0, '#3a3a46', 1, 5);
  px(ctx, vx - 4, 1, '#3a3a46', 9, 1);
  px(ctx, vx + 3, 0, '#3a3a46', 2, 1);
}

/**
 * Interiors pass: the farmhouse at every tier. Log corner ends, a ridge cap, a lantern by the door, a climbing rose
 * up the left corner (seasonal), flower pots at the step, and on the starter cottage a little canopy over the door.
 */
function farmhouseCharm(ctx, tier, x0, x1, wallTop, bottom, doorX, roofColor, season) {
  // log ends stacked at both corners
  for (let y = wallTop + 2; y < bottom - 5; y += 4) {
    for (const x of [x0, x1 - 4]) {
      px(ctx, x, y, '#5a3a22', 4, 4);
      px(ctx, x + 1, y, '#c89a62', 2, 3);
      px(ctx, x, y + 1, '#c89a62', 4, 1);
      px(ctx, x + 1, y + 1, '#8a6038', 1, 1);
    }
  }
  // ridge cap along the top of the roof
  px(ctx, 6, 3, shade(roofColor, -0.45), x1 - x0 - 8, 2);
  px(ctx, 6, 3, shade(roofColor, 0.2), x1 - x0 - 8, 1);
  // lantern on the wall beside the door
  const lx = doorX - 8;
  const ly = wallTop + 9;
  px(ctx, lx + 1, ly - 2, '#2e2e3a', 3, 1);
  px(ctx, lx + 2, ly - 3, '#2e2e3a', 1, 1);
  px(ctx, lx, ly - 1, '#2e2e3a', 5, 7);
  px(ctx, lx + 1, ly, '#f6dc86', 3, 5);
  px(ctx, lx + 1, ly, '#fff4c0', 1, 2);
  // climbing rose up the left corner
  const vine = season === 'winter' ? '#6e5a44' : season === 'fall' ? '#a8583a' : '#3f8a46';
  for (let y = bottom - 6; y > wallTop + 2; y--) {
    const x = x0 + 5 + Math.round(Math.sin(y * 0.45) * 2);
    px(ctx, x, y, vine);
    if (y % 3 === 0) px(ctx, x + (y % 2 ? 1 : -1), y, season === 'winter' ? '#8a7a64' : season === 'fall' ? '#e0843a' : '#62b257', 2, 1);
    if (season !== 'winter' && y % 5 === 0) px(ctx, x + 1, y - 1, season === 'fall' ? '#c9533e' : season === 'summer' ? '#e05a6a' : '#ee8fa8', 2, 2);
  }
  // flower pots either side of the step
  for (const x of [doorX - 6, doorX + 15]) {
    px(ctx, x, bottom - 9, '#b05a3a', 5, 5);
    px(ctx, x - 1, bottom - 9, '#c8704a', 7, 1);
    if (season === 'winter') px(ctx, x, bottom - 10, '#f7fbfd', 5, 1);
    else {
      px(ctx, x + 1, bottom - 13, '#3f8a46', 3, 4);
      px(ctx, x, bottom - 14, season === 'fall' ? '#e0843a' : '#f3d35b', 2, 2);
      px(ctx, x + 3, bottom - 13, season === 'fall' ? '#c9533e' : '#ee8fa8', 2, 2);
    }
  }
  if (tier < 3) {
    // a little gabled attic window (tier 3 builds a full dormer here)
    const ax = x0 + Math.round((x1 - x0) * 0.33);
    const ay = Math.round(wallTop * 0.45);
    for (let y = 0; y < 5; y++) px(ctx, ax - 7 + y, ay - 6 + y, y === 0 ? shade(roofColor, 0.3) : shade(roofColor, 0.08), 14 - y * 2, 1);
    px(ctx, ax - 6, ay - 1, '#f1e6cc', 12, 8);
    px(ctx, ax - 5, ay, '#5a7a98', 10, 6);
    px(ctx, ax - 5, ay, '#9cc8e4', 3, 2);
    px(ctx, ax - 1, ay, '#f1e6cc', 2, 6);
    px(ctx, ax - 7, ay + 7, shade(roofColor, -0.45), 14, 2);
    if (season === 'winter') px(ctx, ax - 7, ay - 7, '#f7fbfd', 14, 2);
  }
  if (tier > 0) return; // tiers 1+ have the porch
  // a small shingled canopy on brackets over the door
  const cx0 = doorX - 5;
  const cx1 = doorX + 17;
  for (let y = 0; y < 4; y++) {
    const c = y === 0 ? shade(roofColor, 0.25) : y === 3 ? shade(roofColor, -0.4) : y % 2 ? shade(roofColor, -0.1) : roofColor;
    px(ctx, cx0 + y, wallTop + 2 + y, c, cx1 - cx0 - y * 2, 1);
  }
  for (const x of [cx0 + 2, cx1 - 4]) px(ctx, x, wallTop + 6, '#5a3a22', 2, 4);
  if (season === 'winter') px(ctx, cx0, wallTop + 1, '#f7fbfd', cx1 - cx0, 2);
}

/** Greenhouse: a brick knee wall, glass walls and a glazed roof showing green inside; the sheen follows the season. */
function greenhouseSprite(b, season) {
  const W = b.w * 16 + 4;
  const bottom = ROOF_EXTRA + b.h * 16;
  const wallTop = bottom - 36;
  const sheen = { spring: '#e8fff0', summer: '#ffffff', fall: '#fff0d8', winter: '#f0f8ff' }[season] || '#ffffff';
  const glass = season === 'winter' ? ['#b8d4e4', '#cfe2ec'] : ['#a8d8d0', '#c4e8e0'];
  const plants = season === 'winter' ? ['#3f7a4a', '#5a9a5a', '#e05a6a'] : ['#3f8a46', '#62b257', '#f3d35b'];
  const c = paint(W, bottom + 1, (ctx) => {
    const x0 = 2;
    const x1 = 2 + b.w * 16;
    // glass wall with plants seen through it
    for (let y = wallTop; y < bottom - 8; y++) for (let x = x0; x < x1; x++) {
      let col = (x + y) % 11 < 2 ? glass[1] : glass[0];
      const ph = Math.sin(x / 3) * 2 + Math.sin(x / 7) * 3;
      if (y > bottom - 22 + ph) col = hash2(x, y, 7) < 0.15 ? plants[2] : (x + y) % 3 ? plants[0] : plants[1];
      if ((x - x0 + y - wallTop) % 19 < 2) col = sheen;
      px(ctx, x, y, col);
    }
    for (let x = x0; x < x1; x += 12) px(ctx, x, wallTop, '#f4f4ee', 2, bottom - 8 - wallTop); // mullions
    px(ctx, x0, wallTop + 12, '#f4f4ee', x1 - x0, 1);
    px(ctx, x0, wallTop, '#f4f4ee', x1 - x0, 2);
    // brick knee wall
    for (let y = bottom - 8; y < bottom; y++) for (let x = x0; x < x1; x++) {
      const row = y - (bottom - 8);
      const brick = (x + (Math.floor(row / 2) % 2) * 3) % 6;
      px(ctx, x, y, row === 0 ? '#d8c8a8' : row % 2 === 1 || brick === 0 ? '#7a3e30' : '#b0604a');
    }
    // glass door
    const doorX = x0 + b.door * 16 + 2;
    px(ctx, doorX - 1, bottom - 24, '#f4f4ee', 14, 24);
    px(ctx, doorX + 1, bottom - 22, glass[0], 10, 21);
    px(ctx, doorX + 1, bottom - 22, sheen, 2, 8);
    px(ctx, doorX + 6, bottom - 22, '#f4f4ee', 1, 21);
    px(ctx, doorX + 8, bottom - 12, '#c8a040', 2, 2);
    px(ctx, doorX - 3, bottom - 1, '#b3aba1', 18, 1);
    // glazed roof: glass panes between white bars, a ridge cap
    for (let y = 4; y < wallTop; y++) {
      const p = (y - 4) / (wallTop - 4);
      const inset = Math.round((1 - p) * 4);
      for (let x = inset; x < W - inset; x++) {
        let col = (x + y * 2) % 13 < 3 ? sheen : (y % 2 ? glass[0] : glass[1]);
        if ((x - inset) % 10 === 0) col = '#f4f4ee';
        if (season === 'winter' && y > wallTop - 7 && hash2(x, 0, 23) < 0.8) col = y > wallTop - 3 ? '#c9d6e4' : '#f7fbfd';
        px(ctx, x, y, col);
      }
    }
    px(ctx, 4, 4, '#e8e8e0', W - 8, 2);
    px(ctx, 4, 4, '#ffffff', W - 8, 1);
    px(ctx, 0, wallTop - 1, '#b8bcbc', W, 2);
  });
  selOutline(c);
  return { canvas: c, ox: -2, oy: -ROOF_EXTRA, shadow: { x: b.w * 8, y: b.h * 16, rx: b.w * 8 + 3, ry: 3 }, chimney: null };
}

/** Shed: plank double door, a tool rack, a rain barrel. */
function shedDetails(ctx, b, x0, x1, wallTop, bottom, doorX) {
  px(ctx, doorX - 1, bottom - 22, '#5e3d24', 14, 21); // wider double door
  for (const dx of [0, 7]) {
    px(ctx, doorX + dx, bottom - 21, '#8a5a36', 6, 19);
    px(ctx, doorX + dx, bottom - 21, '#a8744a', 6, 1);
    for (let i = 0; i < 6; i++) px(ctx, doorX + dx + i, bottom - 19 + i * 3, '#6e4a2e', 1, 2); // Z brace
  }
  px(ctx, doorX + 5, bottom - 12, '#c8a040', 3, 1);
  // tools hung on the wall to the right
  const tx = doorX + 18;
  px(ctx, tx, wallTop + 8, '#5e3d24', 20, 2);
  px(ctx, tx + 3, wallTop + 10, '#8a5a36', 1, 16);
  px(ctx, tx + 1, wallTop + 24, '#80808e', 5, 2); // spade
  px(ctx, tx + 10, wallTop + 10, '#8a5a36', 1, 14);
  for (let i = 0; i < 4; i++) px(ctx, tx + 8 + i * 2, wallTop + 23, '#80808e', 1, 3); // rake
  // a rain barrel at the left corner
  px(ctx, x0 + 3, bottom - 14, '#6e4a2e', 9, 13);
  px(ctx, x0 + 3, bottom - 14, '#4a8ab8', 9, 2);
  for (const y of [bottom - 10, bottom - 4]) px(ctx, x0 + 3, y, '#44444f', 9, 1);
}

/** Archive: two stone columns and a pediment over the door, and a blank brass plaque (no lettering). */
function archiveDetails(ctx, b, x0, x1, wallTop, bottom, doorX) {
  for (const cx of [doorX - 10, doorX + 17]) {
    px(ctx, cx - 1, wallTop + 4, '#d6d0c8', 7, 2); // capital
    px(ctx, cx, wallTop + 6, '#c8c0b4', 5, bottom - wallTop - 10);
    px(ctx, cx, wallTop + 6, '#ece6dc', 1, bottom - wallTop - 10);
    px(ctx, cx + 4, wallTop + 6, '#9c9590', 1, bottom - wallTop - 10);
    px(ctx, cx + 2, wallTop + 6, '#b3aba1', 1, bottom - wallTop - 10);
    px(ctx, cx - 1, bottom - 5, '#bcb5ae', 7, 2); // base
  }
  // pediment over both columns
  const pl = doorX - 13;
  const pr = doorX + 25;
  for (let y = 0; y < 8; y++) {
    const half = Math.round((y / 8) * ((pr - pl) / 2));
    const mid = (pl + pr) / 2;
    px(ctx, Math.round(mid - half), wallTop - 4 + y, y === 7 ? '#9c9590' : '#d6d0c8', half * 2, 1);
  }
  px(ctx, pl - 1, wallTop + 3, '#bcb5ae', pr - pl + 2, 2);
  // blank plaque
  px(ctx, doorX - 2, wallTop - 1, '#8a6a20', 16, 4);
  px(ctx, doorX - 1, wallTop, '#e8c050', 14, 2);
  px(ctx, doorX - 1, wallTop, '#f6dc86', 14, 1);
  // steps
  px(ctx, doorX - 8, bottom - 2, '#bcb5ae', 28, 2);
  px(ctx, doorX - 8, bottom - 2, '#d6d0c8', 28, 1);
}

export function buildingSprite(variant, season = 'spring', tier = 0) {
  const b = buildingDef(variant);
  if (variant === 'greenhouse') return greenhouseSprite(b, season); // M7
  const seed = 1000 + variant.length * 31 + b.w * 7;
  const W = b.w * 16 + 4;
  const footTop = ROOF_EXTRA;
  const bottom = ROOF_EXTRA + b.h * 16; // footprint bottom (exclusive)
  const wallTop = bottom - 36;
  const roofColor = P[b.roof] || P.roofRed;
  const c = paint(W, bottom + 1, (ctx) => {
    const x0 = 2;
    const x1 = 2 + b.w * 16;
    // walls
    wallTexture(ctx, b.wall, x0 + 1, x1 - 1, wallTop, bottom - 4, seed);
    // foundation
    for (let x = x0; x < x1; x++) {
      for (let y = bottom - 4; y < bottom; y++) {
        const brick = (x + (y % 2) * 3) % 7;
        px(ctx, x, y, y === bottom - 4 ? '#c9c1b6' : brick === 0 ? '#6e6660' : y === bottom - 1 ? '#7d7570' : '#a39b92');
      }
    }
    // eave shadow on wall
    ctx.fillStyle = 'rgba(30,15,20,0.28)';
    ctx.fillRect(x0 + 1, wallTop, x1 - x0 - 2, 3);
    // door
    const doorX = x0 + b.door * 16 + 2;
    door(ctx, doorX, bottom - 22, 12, 21, b.wall === 'wood' ? '#7a4a2e' : '#8a3e30');
    // windows on either side of the door
    const shutter = shade(roofColor, -0.1);
    const slots = [];
    const leftSpace = doorX - 6 - x0;
    const rightStart = doorX + 18;
    const rightSpace = x1 - 6 - rightStart;
    const want = b.windows || 1;
    const perSide = Math.max(1, Math.ceil(want / 2));
    for (let i = 0; i < perSide; i++) {
      if (leftSpace >= 28) slots.push(x0 + 8 + i * Math.max(26, (leftSpace - 22) / perSide));
      if (rightSpace >= 28 && slots.length < want + 1) slots.push(rightStart + 6 + i * Math.max(26, (rightSpace - 22) / perSide));
    }
    const drawn = slots.slice(0, Math.max(want, 1)).filter((wx) => wx + 18 < x1).map((wx) => Math.round(wx));
    for (const wx of drawn) windowAt(ctx, wx, wallTop + 8, shutter, season, seed);
    if (b.awning) awning(ctx, x0 + 4, x1 - 4, wallTop + 1, '#d6533e', '#f4ead6');
    if (b.sign) {
      // M9: the sign hangs right of the door unless a window (with its shutters) is there; then it goes left
      const clear = (sx) => !drawn.some((wx) => wx - 4 < sx + 13 && wx + 18 > sx - 2);
      const sx = clear(doorX + 16) || !clear(doorX - 16) ? doorX + 16 : doorX - 16;
      hangingSign(ctx, sx, wallTop + 6, b.sign);
    }
    if (variant === 'lodge') lodgeDetails(ctx, b, x0, x1, wallTop, bottom, doorX);
    if (variant === 'shed') shedDetails(ctx, b, x0, x1, wallTop, bottom, doorX); // M7
    if (variant === 'archive') archiveDetails(ctx, b, x0, x1, wallTop, bottom, doorX);
    // roof
    roof(ctx, 0, W, 4, wallTop - 1, roofColor, season, seed);
    if (b.chimney) chimney(ctx, W - 22, 0, 16, season);
    if (variant === 'farmhouse' && tier > 0) farmhouseTier(ctx, Math.min(3, tier | 0), b, x0, x1, wallTop, bottom, doorX, roofColor, season, seed); // M7
    if (variant === 'farmhouse') farmhouseCharm(ctx, Math.min(3, tier | 0), x0, x1, wallTop, bottom, doorX, roofColor, season); // interiors pass
  });
  selOutline(c);
  return {
    canvas: c,
    ox: -2,
    oy: -ROOF_EXTRA,
    shadow: { x: b.w * 8, y: b.h * 16, rx: b.w * 8 + 3, ry: 3 },
    chimney: b.chimney ? { x: W - 22 + 5 - 2, y: -ROOF_EXTRA } : null,
  };
}
