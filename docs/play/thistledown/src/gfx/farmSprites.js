// M4 farm-life object sprites: coop, barn (built and under construction), trough, nest box, forage.
// Same contract as sprites.js makers: → { canvas, ox, oy, shadow } relative to the footprint top-left.
// Dynamic bits (hay in the trough, eggs in a nest box, forage sparkle, building-site dust) are drawn by
// drawFarmOverlay(ctx, obj, x, y, time) each frame, so the cached sprites never need rebuilding for them.
import { paint, selOutline } from './pixel.js';
import { hash2, valueNoise } from './noise.js';
import { shade } from './palette.js';
import { miniIcon } from './icons.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const WOOD = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
const FRESH = ['#8a6030', '#b88a50', '#d6ac70', '#ecca92']; // new timber on a building site
const TRIM = '#f4efe2';
const TRIM_D = '#cfc6b2';
const SNOW = ['#c9d6e4', '#e6eef4', '#f7fbfd'];

/** Shingled roof seen from the front: rows of tiles, a lit ridge, a dark eave line. */
function shingles(ctx, x0, x1, top, bottom, color, seed, row = 4, inset = 3) {
  for (let y = top; y < bottom; y++) {
    const p = (y - top) / Math.max(1, bottom - top);
    const ins = Math.round((1 - p) * inset);
    const r = Math.floor((y - top) / row);
    const ly = (y - top) % row;
    for (let x = x0 + ins; x < x1 - ins; x++) {
      const off = r % 2 ? 3 : 0;
      const lx = (x - x0 + off) % 6;
      const tint = (hash2(Math.floor((x - x0 + off) / 6), r, seed) - 0.5) * 0.14;
      let c = shade(color, tint + (p < 0.4 ? 0.08 : -0.02));
      if (ly === row - 1) c = shade(color, -0.35);
      else if (ly === 0) c = shade(color, tint + 0.18);
      else if (lx === 0) c = shade(color, -0.25);
      px(ctx, x, y, c);
    }
  }
  px(ctx, x0, bottom, shade(color, -0.5), x1 - x0, 2);
}

function snowCap(ctx, x0, x1, top, bottom, seed) {
  for (let x = x0 + 1; x < x1 - 1; x++) {
    const depth = Math.floor((bottom - top) * 0.5 + (valueNoise(x, 0, 5, seed) - 0.5) * 8);
    for (let y = top; y < top + depth; y++) px(ctx, x, y, y > top + depth - 2 ? SNOW[0] : (x + y) % 9 === 0 ? SNOW[1] : SNOW[2]);
    if (hash2(x, 1, seed) < 0.15) px(ctx, x, bottom + 2, '#dff0fa', 1, 2 + Math.floor(hash2(x, 2, seed) * 3));
  }
}

/** Vertical board siding with battens. */
function boards(ctx, x0, x1, top, bottom, base, seed, pitch = 6) {
  for (let y = top; y < bottom; y++) {
    for (let x = x0; x < x1; x++) {
      const b = Math.floor((x - x0) / pitch);
      const lx = (x - x0) % pitch;
      const tint = (hash2(b, 0, seed) - 0.5) * 0.1 + (valueNoise(x, y, 3, seed) - 0.5) * 0.06;
      let c = shade(base, tint);
      if (lx === 0) c = shade(base, -0.3);
      else if (lx === 1) c = shade(base, tint + 0.14);
      px(ctx, x, y, c);
    }
  }
}

function smallWindow(ctx, x, y, w, h) {
  px(ctx, x - 1, y - 1, TRIM, w + 2, h + 2);
  for (let gy = 0; gy < h; gy++) for (let gx = 0; gx < w; gx++) {
    const d = gx + gy;
    px(ctx, x + gx, y + gy, d > 2 && d < 5 ? '#d8f1fb' : gy < h / 2 ? '#8ec8e6' : '#6aa8d2');
  }
  px(ctx, x + Math.floor(w / 2), y, TRIM, 1, h);
  px(ctx, x, y + Math.floor(h / 2), TRIM, w, 1);
  px(ctx, x - 2, y + h + 1, TRIM_D, w + 4, 1); // sill
}

// ------------------------------------------------------------------ coop (6×4)
const COOP_TOP = 26; // px the coop sprite extends above its footprint
const COOP_WALL = '#e6cd8e';
const COOP_ROOF = '#5a7096';
const COOP_DOOR = '#3f8a8a';

export function coop(variant, season, building = false) {
  const FW = 96;
  const W = FW + 4;
  const bottom = COOP_TOP + 64;
  const c = paint(W, bottom + 1, (ctx) => {
    const x0 = 2;
    const x1 = 2 + FW;
    if (building) return site(ctx, x0, x1, COOP_TOP, bottom, 30, 31, 'coop');
    const floor = bottom - 5; // raised on short stilts
    const wallTop = floor - 30;
    // stilts + the dark gap under the floor
    for (const sx of [x0 + 3, x0 + 26, x0 + 66, x1 - 6]) px(ctx, sx, floor, WOOD[1], 3, 5), px(ctx, sx, floor, WOOD[3], 1, 5);
    px(ctx, x0 + 1, floor, 'rgba(30,20,24,0.45)', FW - 2, 2);
    // walls
    boards(ctx, x0 + 1, x1 - 1, wallTop, floor, COOP_WALL, 17);
    px(ctx, x0, wallTop, TRIM, 3, floor - wallTop); // corner trim
    px(ctx, x1 - 3, wallTop, TRIM_D, 3, floor - wallTop);
    px(ctx, x0, floor - 2, TRIM_D, FW, 2); // sill board
    px(ctx, x0, floor - 2, TRIM, FW, 1);
    ctx.fillStyle = 'rgba(30,15,20,0.28)';
    ctx.fillRect(x0 + 1, wallTop, FW - 2, 3); // eave shadow
    // people door at column 3, with two steps down to the ground
    const dx = x0 + 3 * 16 + 2;
    px(ctx, dx - 2, floor - 24, TRIM, 16, 24);
    px(ctx, dx, floor - 22, COOP_DOOR, 12, 22);
    for (let k = 3; k < 12; k += 3) px(ctx, dx + k, floor - 21, shade(COOP_DOOR, -0.2), 1, 21);
    px(ctx, dx, floor - 22, shade(COOP_DOOR, 0.22), 12, 1);
    // Z brace
    px(ctx, dx + 1, floor - 19, TRIM, 10, 1);
    px(ctx, dx + 1, floor - 5, TRIM, 10, 1);
    for (let i = 0; i < 13; i++) px(ctx, dx + 10 - Math.round(i * 0.75), floor - 18 + i, TRIM_D);
    px(ctx, dx + 9, floor - 12, '#e8c050', 2, 2); // latch
    px(ctx, dx - 3, floor, WOOD[3], 18, 2); // steps
    px(ctx, dx - 3, floor, WOOD[4], 18, 1);
    px(ctx, dx - 1, floor + 2, WOOD[2], 14, 3);
    px(ctx, dx - 1, floor + 2, WOOD[3], 14, 1);
    // pop-hole for the hens at column 1 with a cleated ramp to the ground
    const hx = x0 + 20;
    px(ctx, hx - 1, floor - 11, TRIM, 9, 10);
    px(ctx, hx, floor - 10, '#2a1c1c', 7, 8);
    px(ctx, hx, floor - 10, '#3e2a26', 7, 2);
    for (let i = 0; i < 12; i++) {
      const rx = hx + 1 - i;
      const ry = floor - 2 + Math.round(i * 0.55);
      px(ctx, rx, ry, WOOD[3], 6, 2);
      if (i % 3 === 1) px(ctx, rx, ry, WOOD[1], 6, 1);
    }
    // windows
    smallWindow(ctx, x0 + 8, wallTop + 7, 9, 8);
    smallWindow(ctx, x1 - 24, wallTop + 7, 12, 9);
    // a little sign with an egg on it
    px(ctx, x1 - 40, wallTop + 8, WOOD[1], 10, 8);
    px(ctx, x1 - 39, wallTop + 9, '#efe1c3', 8, 6);
    px(ctx, x1 - 36, wallTop + 10, '#c98a4a', 2, 4), px(ctx, x1 - 37, wallTop + 11, '#c98a4a', 4, 2);
    px(ctx, x1 - 36, wallTop + 10, '#e8b070', 1, 1);
    // roof + ridge cap + rooster weathervane
    shingles(ctx, 0, W, 6, wallTop - 1, COOP_ROOF, 23);
    px(ctx, 4, 6, shade(COOP_ROOF, -0.4), W - 8, 1);
    px(ctx, 4, 7, shade(COOP_ROOF, 0.3), W - 8, 2);
    if (season === 'winter') snowCap(ctx, 1, W - 1, 6, wallTop - 1, 23);
    const vx = Math.floor(W / 2);
    px(ctx, vx, 0, '#3a3440', 1, 7);
    px(ctx, vx - 3, 2, '#3a3440', 7, 1); // arrow
    px(ctx, vx + 3, 1, '#3a3440', 1, 3);
    px(ctx, vx - 2, 0, '#2a2430', 3, 2), px(ctx, vx - 3, 0, '#c83a2e', 1, 1); // little rooster
  });
  selOutline(c);
  return { canvas: c, ox: -2, oy: -COOP_TOP, shadow: { x: 48, y: 64, rx: 51, ry: 3 } };
}

// ------------------------------------------------------------------ barn (8×5)
const BARN_TOP = 32;
const BARN_RED = '#a83a2e';
const BARN_ROOF = '#5e5a66';

function xDoor(ctx, x, y, w, h) {
  px(ctx, x, y, BARN_RED, w, h);
  for (let k = 3; k < w; k += 4) px(ctx, x + k, y, shade(BARN_RED, -0.25), 1, h);
  px(ctx, x, y, TRIM, w, 2), px(ctx, x, y + h - 2, TRIM, w, 2);
  px(ctx, x, y, TRIM, 2, h), px(ctx, x + w - 2, y, TRIM, 2, h);
  for (let i = 0; i < h - 4; i++) {
    const u = i / (h - 5);
    px(ctx, x + 2 + Math.round(u * (w - 5)), y + 2 + i, TRIM, 1, 1);
    px(ctx, x + w - 3 - Math.round(u * (w - 5)), y + 2 + i, TRIM_D, 1, 1);
  }
}

export function barn(variant, season, building = false) {
  const FW = 128;
  const W = FW + 4;
  const bottom = BARN_TOP + 80;
  const c = paint(W, bottom + 1, (ctx) => {
    const x0 = 2;
    const x1 = 2 + FW;
    if (building) return site(ctx, x0, x1, BARN_TOP, bottom, 42, 49, 'barn');
    const found = bottom - 4;
    const wallTop = found - 42;
    // stone foundation
    for (let x = x0; x < x1; x++) for (let y = found; y < bottom; y++) {
      const b = (x + (y % 2) * 4) % 8;
      px(ctx, x, y, y === found ? '#c9c1b6' : b === 0 ? '#6e6660' : y === bottom - 1 ? '#7d7570' : '#a39b92');
    }
    boards(ctx, x0 + 1, x1 - 1, wallTop, found, BARN_RED, 41, 5);
    px(ctx, x0, wallTop, TRIM, 3, found - wallTop);
    px(ctx, x1 - 3, wallTop, TRIM_D, 3, found - wallTop);
    px(ctx, x0, wallTop, TRIM, FW, 2);
    ctx.fillStyle = 'rgba(30,15,20,0.3)';
    ctx.fillRect(x0 + 1, wallTop + 2, FW - 2, 3);
    // big double doors centred on column 4, under a sliding-door rail
    const cx = x0 + 4 * 16 + 8;
    px(ctx, cx - 18, found - 33, '#3a3440', 36, 2);
    for (const k of [-15, 13]) px(ctx, cx + k, found - 33, '#8a8a96', 2, 2);
    px(ctx, cx - 14, found - 31, '#2a1c1c', 28, 31); // dark gap where the doors part
    xDoor(ctx, cx - 14, found - 31, 13, 31);
    xDoor(ctx, cx + 1, found - 31, 13, 31);
    px(ctx, cx - 3, found - 16, '#3a3440', 2, 3), px(ctx, cx + 1, found - 16, '#3a3440', 2, 3); // handles
    // windows
    smallWindow(ctx, x0 + 14, wallTop + 12, 12, 10);
    smallWindow(ctx, x1 - 28, wallTop + 12, 12, 10);
    // lantern by the door
    px(ctx, cx + 20, found - 30, '#3a3440', 3, 1);
    px(ctx, cx + 20, found - 29, '#e8c050', 3, 3);
    px(ctx, cx + 21, found - 28, '#fff0b8', 1, 1);
    // gambrel roof: a shallow upper pitch and a steep lower pitch, with a lit break line
    const brk = 6 + Math.round((wallTop - 7) * 0.42);
    shingles(ctx, 0, W, 6, brk, shade(BARN_ROOF, 0.12), 47, 4, 5);
    shingles(ctx, 0, W, brk + 2, wallTop - 1, BARN_ROOF, 53, 5, 1);
    px(ctx, 1, brk, shade(BARN_ROOF, 0.35), W - 2, 1);
    px(ctx, 1, brk + 1, shade(BARN_ROOF, -0.4), W - 2, 1);
    if (season === 'winter') snowCap(ctx, 1, W - 1, 6, brk, 47);
    // hayloft gable poking through the lower pitch, hay showing in the loft door
    const gt = wallTop - 26;
    for (let y = gt; y < wallTop; y++) {
      const half = Math.min(14, Math.round((y - gt) * 1.3) + 1);
      for (let x = cx - half; x < cx + half; x++) {
        const lx = (x - cx + 20) % 5;
        px(ctx, x, y, lx === 0 ? shade(BARN_RED, -0.3) : lx === 1 ? shade(BARN_RED, 0.12) : BARN_RED);
      }
      px(ctx, cx - half - 1, y, TRIM, 2, 1);
      px(ctx, cx + half - 1, y, TRIM_D, 2, 1);
    }
    px(ctx, cx - 6, wallTop - 14, TRIM, 12, 13);
    px(ctx, cx - 5, wallTop - 13, '#2a1c1c', 10, 11);
    for (let i = 0; i < 10; i++) px(ctx, cx - 5 + i, wallTop - 5 - (i % 3), i % 2 ? '#e8c050' : '#c99a3a', 1, 3 + (i % 3)); // hay
    px(ctx, cx - 1, gt - 2, '#3a3440', 2, 5); // hay hoist beam
    px(ctx, cx, gt + 3, '#8a8a96', 1, 6);
    if (season === 'winter') px(ctx, cx - 3, gt - 1, SNOW[2], 6, 2);
    // cupola on the ridge
    px(ctx, cx - 6, 0, BARN_ROOF, 12, 3);
    px(ctx, cx - 7, 2, shade(BARN_ROOF, -0.3), 14, 1);
    px(ctx, cx - 5, 3, BARN_RED, 10, 5);
    for (let k = 0; k < 3; k++) px(ctx, cx - 4 + k * 3, 4, TRIM, 2, 3);
    if (season === 'winter') px(ctx, cx - 6, 0, SNOW[2], 12, 2);
  });
  selOutline(c);
  return { canvas: c, ox: -2, oy: -BARN_TOP, shadow: { x: 64, y: 80, rx: 67, ry: 3 } };
}

// ------------------------------------------------------------------ building site (both buildings)
/** Packed-earth pad, stone footing, fresh timber frame going up, scaffold, a timber stack and a sawhorse. */
export function site(ctx, x0, x1, top, bottom, wallH, seed, kind) {
  const padTop = top + 4;
  for (let y = padTop; y < bottom; y++) for (let x = x0 + 1; x < x1 - 1; x++) {
    const n = valueNoise(x, y, 3, seed);
    px(ctx, x, y, n > 0.72 ? '#a87a4b' : n < 0.22 ? '#dcb67e' : '#c99c63');
  }
  // stone footing round the edge
  for (let x = x0; x < x1; x++) {
    px(ctx, x, bottom - 3, (x % 7) ? '#a39b92' : '#6e6660', 1, 3);
    px(ctx, x, padTop, (x % 7) ? '#b3aba1' : '#7d7570', 1, 2);
  }
  for (let y = padTop; y < bottom; y++) {
    px(ctx, x0, y, (y % 6) ? '#a39b92' : '#6e6660', 2, 1);
    px(ctx, x1 - 2, y, (y % 6) ? '#968e86' : '#6e6660', 2, 1);
  }
  const post = (x, yb, h) => {
    px(ctx, x, yb - h, FRESH[2], 3, h);
    px(ctx, x, yb - h, FRESH[3], 1, h);
    px(ctx, x + 2, yb - h, FRESH[1], 1, h);
  };
  const beam = (xa, xb, y) => {
    px(ctx, xa, y, FRESH[2], xb - xa, 3);
    px(ctx, xa, y, FRESH[3], xb - xa, 1);
    px(ctx, xa, y + 2, FRESH[0], xb - xa, 1);
  };
  // back wall frame (shorter: further away)
  const backBase = padTop + 2;
  const backH = Math.round(wallH * 0.75);
  for (let x = x0 + 2; x < x1 - 3; x += 16) post(x, backBase, backH);
  post(x1 - 5, backBase, backH);
  beam(x0 + 2, x1 - 2, backBase - backH);
  // side sills running back to front
  for (let y = backBase; y < bottom - 3; y += 4) px(ctx, x0 + 2, y, FRESH[1], 2, 2), px(ctx, x1 - 4, y, FRESH[1], 2, 2);
  // front wall: posts all along, top plate across only part of the way, braces at the corners
  const fb = bottom - 3;
  const studs = [];
  for (let x = x0 + 2; x < x1 - 3; x += 16) studs.push(x);
  studs.push(x1 - 5);
  studs.forEach((x, i) => post(x, fb, i < studs.length - 2 ? wallH : Math.round(wallH * 0.55)));
  beam(x0 + 2, x0 + 2 + (studs.length - 2) * 16, fb - wallH);
  for (let i = 0; i < 14; i++) px(ctx, x0 + 5 + i, fb - 3 - i, FRESH[1], 2, 1); // diagonal brace
  // the doorway gap is left open between two doubled studs
  const doorCol = Number.isFinite(kind) ? kind : kind === 'barn' ? 4 : 3; // M7: a number = the door column
  const dx = x0 + doorCol * 16;
  post(dx - 1, fb, wallH);
  post(dx + 14, fb, wallH);
  beam(dx - 1, dx + 17, fb - 22);
  // scaffold on the left: grey poles and a plank walkway
  const sx = x0 + 6;
  for (const k of [0, 22]) px(ctx, sx + k, fb - wallH - 6, '#8a929c', 2, wallH + 6), px(ctx, sx + k, fb - wallH - 6, '#c4ccd4', 1, wallH + 6);
  px(ctx, sx - 2, fb - Math.round(wallH * 0.55), WOOD[3], 28, 3);
  px(ctx, sx - 2, fb - Math.round(wallH * 0.55), WOOD[4], 28, 1);
  for (let i = 0; i < 20; i++) px(ctx, sx + 1 + i, fb - 4 - Math.round(i * 0.9), '#6c7480', 1, 1); // cross brace
  // timber stack (planks) on the right, and a few round logs
  const tx = x1 - 34;
  for (let r = 0; r < 4; r++) {
    px(ctx, tx + r, fb - 4 - r * 3, FRESH[r % 2 ? 1 : 2], 26 - r * 2, 3);
    px(ctx, tx + r, fb - 4 - r * 3, FRESH[3], 26 - r * 2, 1);
    px(ctx, tx + 24 - r, fb - 4 - r * 3, FRESH[0], 1, 3);
  }
  for (let i = 0; i < 3; i++) {
    const lx = tx - 12 + i * 5;
    px(ctx, lx, fb - 5, '#7a5236', 5, 5);
    px(ctx, lx + 1, fb - 4, '#d6a472', 3, 3);
    px(ctx, lx + 2, fb - 3, '#b07c50', 1, 1);
  }
  // sawhorse with a plank on it, middle front
  const hx = x0 + Math.round((x1 - x0) * 0.62);
  px(ctx, hx, fb - 9, FRESH[2], 14, 2);
  for (const [a, b] of [[1, 0], [12, 1]]) {
    for (let i = 0; i < 7; i++) px(ctx, hx + a - (i >> 1) * (b ? -1 : 1), fb - 7 + i, FRESH[1]);
  }
  px(ctx, hx - 3, fb - 11, FRESH[3], 20, 2);
  // a site sign with a hammer
  px(ctx, x0 + 36, fb - 16, WOOD[1], 1, 16);
  px(ctx, x0 + 30, fb - 22, WOOD[2], 13, 8);
  px(ctx, x0 + 31, fb - 21, '#efe1c3', 11, 6);
  px(ctx, x0 + 33, fb - 20, '#5a606a', 4, 2), px(ctx, x0 + 36, fb - 18, WOOD[1], 1, 3);
}

// ------------------------------------------------------------------ trough (2×1) and nest box
export function trough(variant, season) {
  const c = paint(32, 20, (ctx) => {
    // legs
    for (const x of [3, 26]) px(ctx, x, 13, WOOD[1], 3, 7), px(ctx, x, 13, WOOD[2], 1, 7);
    // front face (two planks) and rim
    px(ctx, 1, 9, WOOD[2], 30, 6);
    px(ctx, 1, 11, WOOD[1], 30, 1);
    px(ctx, 1, 14, WOOD[0], 30, 1);
    px(ctx, 1, 4, WOOD[3], 30, 2); // back rim
    px(ctx, 1, 4, WOOD[4], 30, 1);
    px(ctx, 2, 6, '#3e2818', 28, 3); // empty hollow
    px(ctx, 2, 6, '#2a1a10', 28, 1);
    px(ctx, 1, 8, WOOD[4], 30, 1); // front rim edge
    px(ctx, 0, 4, WOOD[1], 2, 11), px(ctx, 30, 4, WOOD[1], 2, 11); // end boards
    px(ctx, 0, 4, WOOD[3], 1, 11);
    for (const x of [6, 16, 25]) px(ctx, x, 10, '#5a5a66', 1, 1), px(ctx, x, 13, '#5a5a66', 1, 1); // nails
    if (season === 'winter' && variant === 'outdoor') px(ctx, 1, 3, SNOW[2], 30, 1);
  });
  selOutline(c);
  return { canvas: c, ox: 0, oy: -4, shadow: { x: 16, y: 15, rx: 15, ry: 2 } };
}

export function nest_box(variant, season) {
  const c = paint(16, 22, (ctx) => {
    px(ctx, 1, 9, WOOD[2], 14, 12); // box
    px(ctx, 1, 9, WOOD[3], 1, 12);
    px(ctx, 14, 9, WOOD[1], 1, 12);
    px(ctx, 0, 6, WOOD[3], 16, 3); // slanted lid
    px(ctx, 0, 6, WOOD[4], 16, 1);
    px(ctx, 0, 8, WOOD[0], 16, 1);
    px(ctx, 3, 10, '#2a1c14', 10, 7); // opening
    px(ctx, 3, 10, '#1e140e', 10, 2);
    for (let x = 2; x < 14; x++) px(ctx, x, 15 + (x % 3 === 0 ? -1 : 0), (x * 7) % 3 ? '#e8c050' : '#c99a3a', 1, 2 + (x % 2)); // straw lip
    px(ctx, 1, 19, WOOD[1], 14, 2); // base board
    px(ctx, 1, 19, WOOD[2], 14, 1);
    px(ctx, 13, 12, '#c99a3a', 2, 1), px(ctx, 14, 13, '#e8c050', 1, 2); // a stray straw
  });
  selOutline(c);
  return { canvas: c, ox: 0, oy: -6, shadow: { x: 8, y: 15, rx: 7, ry: 1 } };
}

/** Forage: the item, small, lying on the ground (cached per item; the sparkle is an overlay). */
export function forage(item) {
  const icon = miniIcon(item || 'unknown', 9);
  const c = paint(16, 16, (ctx) => {
    ctx.fillStyle = 'rgba(20,10,30,0.18)';
    ctx.fillRect(4, 13, 8, 2);
    ctx.fillRect(3, 14, 10, 1);
    ctx.drawImage(icon, 2, 4);
  });
  return { canvas: c, ox: 0, oy: 0, shadow: null };
}

// ------------------------------------------------------------------ per-frame overlays
export const FARM_OVERLAY_TYPES = new Set(['trough', 'nest_box', 'forage', 'coop', 'barn']);

const flag = (obj, k) => obj[k] ?? obj.data?.[k];

function sparkle(ctx, x, y, k) {
  // 4-point twinkle: grows, peaks, shrinks over k 0..1
  const s = k < 0.5 ? k * 2 : (1 - k) * 2;
  const r = s > 0.66 ? 2 : s > 0.25 ? 1 : 0;
  const a = (0.35 + s * 0.65).toFixed(3);
  ctx.fillStyle = `rgba(255,250,210,${a})`;
  ctx.fillRect(x, y, 1, 1);
  if (r > 0) {
    ctx.fillRect(x - r, y, r, 1), ctx.fillRect(x + 1, y, r, 1);
    ctx.fillRect(x, y - r, 1, r), ctx.fillRect(x, y + 1, 1, r);
  }
}

/** x, y = screen pixel of the footprint top-left. */
export function drawFarmOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const t = Number.isFinite(time) ? time : 0;
  switch (obj.type) {
    case 'trough': {
      const hay = Math.max(0, Number(flag(obj, 'hay')) || 0);
      if (!hay) return;
      const cap = Math.max(1, Number(flag(obj, 'hayMax') ?? flag(obj, 'capacity')) || 6);
      const w = Math.max(6, Math.round(28 * Math.min(1, hay / cap)));
      const oy = y - 4; // sprite top
      for (let i = 0; i < w; i++) {
        const xx = x + 2 + i;
        const h = 2 + Math.floor(hash2(i, obj.tx | 0, 31) * 2);
        px(ctx, xx, oy + 8 - h + 1, i % 3 === 0 ? '#c99a3a' : '#e8c050', 1, h);
        if (hash2(i, obj.ty | 0, 37) < 0.25) px(ctx, xx, oy + 8 - h, '#f6e08a', 1, 1);
      }
      if (w > 10) px(ctx, x + 2 + (w >> 1), y - 4 + 4, '#f0d27a', 2, 1); // a tuft over the rim
      return;
    }
    case 'nest_box': {
      const eggs = Math.max(0, Math.floor(Number(flag(obj, 'eggs')) || 0));
      if (!eggs) return;
      const oy = y - 6;
      const kinds = flag(obj, 'eggKinds') || [];
      for (let i = 0; i < Math.min(3, eggs); i++) {
        const ex = x + 4 + i * 3;
        const duck = kinds[i] === 'duck_egg';
        const base = duck ? '#cfe6dc' : '#d89a5a';
        const lite = duck ? '#f2fbf6' : '#f0c088';
        px(ctx, ex, oy + 13, base, 3, 3);
        px(ctx, ex + 1, oy + 12, base, 1, 1);
        px(ctx, ex, oy + 13, lite, 1, 1);
        px(ctx, ex, oy + 15, shade(base, -0.25), 3, 1);
      }
      return;
    }
    case 'forage': {
      const ph = hash2(obj.tx | 0, obj.ty | 0, 59);
      const k = (t * 0.55 + ph) % 1;
      if (k < 0.45) sparkle(ctx, x + 11 + Math.round(ph * 2), y + 4, k / 0.45);
      const k2 = (t * 0.55 + ph + 0.5) % 1;
      if (k2 < 0.3) sparkle(ctx, x + 3, y + 8, k2 / 0.3);
      return;
    }
    case 'coop':
    case 'barn': {
      if (!flag(obj, 'building')) return;
      // a hammer glint on the frame and a puff of sawdust now and then
      const W = obj.type === 'barn' ? 128 : 96;
      const ph = (t * 0.8) % 2;
      if (ph < 0.18) sparkle(ctx, x + Math.round(W * 0.62) + 6, y + (obj.type === 'barn' ? 80 : 64) - 14, ph / 0.18);
      const d = (t * 0.5) % 1;
      ctx.fillStyle = `rgba(236,202,146,${((1 - d) * 0.6).toFixed(3)})`;
      ctx.fillRect(x + Math.round(W * 0.62) + Math.round(d * 6), y + (obj.type === 'barn' ? 80 : 64) - 12 - Math.round(d * 8), 2, 1);
      return;
    }
  }
}
