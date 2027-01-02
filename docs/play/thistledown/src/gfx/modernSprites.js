// Phase 2 modern touches: modern furniture and the village's modern pieces (bus shelter, Co-op charge kiosk, vending
// machine, bike rack), in the same cozy pixel style as furniture.js / townSprites.js: 3/4 top-down, 16px tiles, light
// from the top-left, top faces lighter than fronts, selective outline. Warm woods and soft muted colours keep them at
// home in the rustic valley. Signature matches sprites.js MAKERS: (variant, season) -> { canvas, ox, oy, shadow }.
// Also: per-frame overlays (lamp glow, kiosk screen, vending light) and the LED floor lamp's light (Atmosphere wrap).
import { paint, selOutline } from './pixel.js';
import { FURNITURE } from '../data/furniture.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
/** w,h = drawing area; ox,oy = its top-left relative to the footprint's top-left (1px outline margin added). */
function make(w, h, ox, oy, shadow, fn, outline = true) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  if (outline && !iconMode) selOutline(c);
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}
let iconMode = false;

/** A piece without the outline pass, for its item icon (modernIcons.js fits it into 16x16). */
export function modernIconCanvas(type) {
  const maker = MODERN_MAKERS[type];
  if (!maker) return null;
  iconMode = true;
  try {
    return maker(0, 'spring').canvas;
  } finally {
    iconMode = false;
  }
}

const OAK = ['#6e4a2e', '#8f6440', '#b2854f', '#cfa66a', '#e2c290'];
const WALNUT = ['#3e2818', '#553420', '#6e4a2e', '#8a5e3a', '#a8774a'];
const STEEL = ['#3a3f48', '#5a606a', '#868d98', '#b8bec8', '#e6eaee'];
const CHARCOAL = ['#1e2026', '#2b2e36', '#3a3e48', '#50555f'];
const CREAM = ['#b8ae9c', '#d4cbb8', '#ebe4d4', '#faf6ec'];
const TEAL = ['#2f5a5a', '#3f7270', '#56908a', '#78aca4', '#a0c8be'];
const MUSTARD = ['#8a6420', '#b08430', '#d2a444', '#e8c468', '#f4dc94'];
const CONCRETE = ['#6e6c68', '#8c8a84', '#a8a6a0', '#c4c2bc'];
const LEAF = ['#2a5e32', '#357a3c', '#4a9446', '#68ae56', '#8cc86a'];
const COOP = ['#2a5a3c', '#357048', '#4a8a5a', '#6aa874', '#9ac89a']; // Valley Co-op green
const WINE = ['#5a2228', '#7a2e34', '#9a3e40', '#bc5a52', '#d8806e'];
const GLASS = ['#7fa8b8', '#a6c8d2', '#cfe4ea', '#eef8fa'];
const SNOW = ['#c9d6e4', '#e6eef4', '#f7fbfd'];
const SCREEN = ['#16242c', '#22404a', '#3c6a70', '#7cc0b4'];

/** Box: lighter top face (topH rows), front face, dark base line. r = 5-step ramp (index 1..4 used). */
function box(ctx, x, y, w, h, topH, r) {
  px(ctx, x, y, r[3], w, topH);
  px(ctx, x, y, r[4], w, 1);
  px(ctx, x, y + topH, r[2], w, h - topH);
  px(ctx, x, y + h - 1, r[0], w, 1);
  px(ctx, x, y + topH, r[1], 1, h - topH - 1);
  px(ctx, x + w - 1, y + topH, r[1], 1, h - topH - 1);
}
function snowCap(ctx, x, y, w) {
  px(ctx, x, y - 1, SNOW[2], w, 2);
  px(ctx, x, y + 1, SNOW[0], w, 1);
}

// ------------------------------------------------------------------ furniture (floor)
/** 2x1: a low walnut media console with a slim flat TV on a stand. */
function flat_tv() {
  return make(32, 28, 0, -12, { x: 16, y: 15, rx: 14, ry: 2 }, (ctx) => {
    box(ctx, 1, 18, 30, 10, 3, WALNUT);
    px(ctx, 4, 22, WALNUT[1], 11, 4), px(ctx, 17, 22, WALNUT[1], 11, 4); // two doors
    px(ctx, 5, 22, WALNUT[3], 9, 1), px(ctx, 18, 22, WALNUT[3], 9, 1);
    px(ctx, 14, 23, OAK[4], 1, 2), px(ctx, 17, 23, OAK[4], 1, 2); // pulls
    px(ctx, 13, 16, CHARCOAL[2], 6, 2); // stand
    px(ctx, 15, 14, CHARCOAL[1], 2, 2);
    px(ctx, 3, 0, CHARCOAL[0], 26, 15); // screen bezel
    px(ctx, 4, 1, SCREEN[1], 24, 12);
    px(ctx, 4, 1, SCREEN[2], 24, 2);
    px(ctx, 5, 3, SCREEN[2], 6, 1), px(ctx, 6, 4, SCREEN[3], 2, 1); // soft reflection
    px(ctx, 20, 9, '#3c4a50', 6, 3); // a sleepy test pattern glow
    px(ctx, 3, 0, CHARCOAL[3], 26, 1);
    px(ctx, 26, 13, '#d86a4a', 1, 1); // standby light
    px(ctx, 5, 16, OAK[3], 5, 2), px(ctx, 5, 16, OAK[4], 5, 1); // a stack of books on the console
    px(ctx, 24, 15, LEAF[2], 3, 3), px(ctx, 24, 17, CONCRETE[2], 3, 2); // tiny plant on the console
  });
}

/** 2x1: a light oak desk on slim black legs, an open laptop, a mug and a notebook. */
function laptop_desk() {
  return make(32, 22, 0, -6, { x: 16, y: 15, rx: 14, ry: 2 }, (ctx) => {
    px(ctx, 1, 9, OAK[3], 30, 4); // top
    px(ctx, 1, 9, OAK[4], 30, 1);
    px(ctx, 1, 13, OAK[1], 30, 2); // edge
    px(ctx, 2, 15, CHARCOAL[1], 2, 7), px(ctx, 28, 15, CHARCOAL[1], 2, 7); // legs
    px(ctx, 2, 15, CHARCOAL[3], 1, 7), px(ctx, 28, 15, CHARCOAL[3], 1, 7);
    px(ctx, 4, 18, CHARCOAL[1], 24, 1); // crossbar
    // laptop: screen leaning back, keyboard deck
    px(ctx, 9, 0, STEEL[1], 14, 9);
    px(ctx, 10, 1, SCREEN[1], 12, 7);
    px(ctx, 10, 1, SCREEN[2], 12, 1);
    px(ctx, 11, 3, SCREEN[3], 5, 1), px(ctx, 11, 5, '#9ad0c4', 8, 1); // a spreadsheet of crops
    px(ctx, 8, 9, STEEL[3], 16, 3);
    px(ctx, 8, 9, STEEL[4], 16, 1);
    for (let i = 0; i < 6; i++) px(ctx, 10 + i * 2, 10, STEEL[2], 1, 1);
    px(ctx, 14, 11, STEEL[2], 4, 1); // trackpad
    // mug and notebook
    px(ctx, 26, 6, CREAM[2], 3, 4), px(ctx, 26, 6, CREAM[3], 3, 1), px(ctx, 29, 7, CREAM[1], 1, 2);
    px(ctx, 27, 6, '#6a4028', 1, 1);
    px(ctx, 2, 8, MUSTARD[2], 5, 3), px(ctx, 2, 8, MUSTARD[4], 5, 1), px(ctx, 3, 9, MUSTARD[0], 1, 2);
  });
}

/** 1x1: a small oak cabinet with a chrome espresso machine and two cups. */
function espresso_machine() {
  return make(16, 26, 0, -10, { x: 8, y: 15, rx: 7, ry: 2 }, (ctx) => {
    box(ctx, 1, 14, 14, 12, 3, OAK);
    px(ctx, 3, 19, OAK[1], 10, 1), px(ctx, 7, 21, OAK[4], 2, 1); // drawer + pull
    // machine body
    px(ctx, 3, 2, STEEL[2], 10, 12);
    px(ctx, 3, 2, STEEL[4], 10, 1);
    px(ctx, 3, 3, STEEL[3], 2, 10);
    px(ctx, 12, 3, STEEL[1], 1, 11);
    px(ctx, 4, 0, CHARCOAL[2], 8, 2); // cup warmer tray
    px(ctx, 5, 4, CHARCOAL[1], 6, 2); // group head
    px(ctx, 6, 6, CHARCOAL[0], 4, 1);
    px(ctx, 7, 7, STEEL[0], 2, 1); // spout
    px(ctx, 6, 10, CREAM[3], 4, 3), px(ctx, 6, 10, '#6a4028', 4, 1); // cup with crema
    px(ctx, 10, 4, '#d86a4a', 1, 1); // power light
    px(ctx, 4, 8, CHARCOAL[2], 1, 4); // steam wand
    px(ctx, 5, 0, CREAM[2], 2, 1), px(ctx, 9, 0, CREAM[2], 2, 1); // cups on top
  });
}

/** 1x1: a small cream fridge with a chrome handle and a fridge magnet. */
function mini_fridge() {
  return make(16, 20, 0, -4, { x: 8, y: 15, rx: 7, ry: 2 }, (ctx) => {
    px(ctx, 2, 0, CREAM[3], 12, 3); // top
    px(ctx, 2, 3, CREAM[2], 12, 16);
    px(ctx, 2, 3, CREAM[3], 1, 16);
    px(ctx, 13, 3, CREAM[1], 1, 16);
    px(ctx, 2, 19, CREAM[0], 12, 1);
    px(ctx, 2, 8, CREAM[1], 12, 1); // freezer seam
    px(ctx, 11, 4, STEEL[3], 1, 3), px(ctx, 11, 10, STEEL[3], 1, 6); // handles
    px(ctx, 4, 11, '#d86a4a', 2, 2), px(ctx, 7, 13, MUSTARD[2], 2, 2); // magnets
    px(ctx, 4, 0, '#8a9aa6', 3, 1); // a little vent
  });
}

/** 1x1: a slim black LED floor lamp with a flat round base and a white panel head. */
function led_floor_lamp() {
  return make(16, 30, 0, -14, { x: 8, y: 15, rx: 4, ry: 1 }, (ctx) => {
    px(ctx, 4, 27, CHARCOAL[1], 8, 2); // base disc
    px(ctx, 4, 27, CHARCOAL[3], 8, 1);
    px(ctx, 7, 6, CHARCOAL[1], 2, 21); // pole
    px(ctx, 7, 6, CHARCOAL[3], 1, 21);
    px(ctx, 3, 0, CHARCOAL[2], 10, 6); // head housing
    px(ctx, 4, 1, CREAM[2], 8, 4); // diffuser (lit by the overlay)
    px(ctx, 4, 1, CREAM[3], 8, 1);
  });
}

/** 2x1: a low sofa in soft teal on thin oak legs, two cushions. */
function modern_sofa() {
  return make(32, 20, 0, -4, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    px(ctx, 1, 0, TEAL[2], 30, 8); // back
    px(ctx, 1, 0, TEAL[3], 30, 1);
    px(ctx, 0, 6, TEAL[1], 3, 10), px(ctx, 29, 6, TEAL[1], 3, 10); // arms
    px(ctx, 0, 6, TEAL[3], 3, 1), px(ctx, 29, 6, TEAL[3], 3, 1);
    px(ctx, 3, 8, TEAL[3], 26, 4); // seat
    px(ctx, 3, 8, TEAL[4], 26, 1);
    px(ctx, 15, 8, TEAL[2], 1, 4); // seam
    px(ctx, 3, 12, TEAL[1], 26, 4); // front
    px(ctx, 0, 15, TEAL[0], 32, 1);
    px(ctx, 2, 16, OAK[1], 2, 3), px(ctx, 28, 16, OAK[1], 2, 3); // legs
    px(ctx, 4, 3, MUSTARD[3], 6, 5), px(ctx, 4, 3, MUSTARD[4], 6, 1); // cushions
    px(ctx, 22, 3, CREAM[2], 6, 5), px(ctx, 22, 3, CREAM[3], 6, 1);
  });
}

/** 1x1: a slouchy mustard bean bag. */
function bean_bag() {
  return make(16, 14, 0, 2, { x: 8, y: 13, rx: 7, ry: 2 }, (ctx) => {
    const R = MUSTARD;
    px(ctx, 3, 2, R[2], 10, 2);
    px(ctx, 1, 4, R[2], 14, 6);
    px(ctx, 2, 10, R[1], 12, 3);
    px(ctx, 3, 13, R[0], 10, 1);
    px(ctx, 4, 2, R[3], 6, 1), px(ctx, 2, 4, R[3], 3, 2); // light from the top-left
    px(ctx, 5, 6, R[1], 6, 2), px(ctx, 6, 5, R[3], 4, 1); // the dent where you sit
    px(ctx, 12, 5, R[1], 2, 4);
  });
}

/** 2x1: a low walnut shelf of record sleeves with a turntable on top. */
function record_shelf() {
  return make(32, 22, 0, -6, { x: 16, y: 15, rx: 14, ry: 2 }, (ctx) => {
    box(ctx, 1, 6, 30, 16, 3, WALNUT);
    px(ctx, 3, 10, WALNUT[0], 26, 10); // the cubby
    const SLEEVES = ['#c8534a', '#e0b050', '#4f74b0', '#78ac8a', '#e8e0cc', '#9a72c8', '#d6865a', '#5a8a9a'];
    for (let i = 0; i < 12; i++) {
      const c = SLEEVES[(i * 5) % SLEEVES.length];
      px(ctx, 4 + i * 2, 11 + (i % 3 === 1 ? 1 : 0), c, 2, 9 - (i % 3 === 1 ? 1 : 0));
      px(ctx, 4 + i * 2, 11 + (i % 3 === 1 ? 1 : 0), '#f4ecdc', 1, 1);
    }
    px(ctx, 15, 10, WALNUT[2], 2, 10); // divider
    // turntable
    px(ctx, 4, 1, OAK[3], 16, 5), px(ctx, 4, 1, OAK[4], 16, 1), px(ctx, 4, 5, OAK[1], 16, 1);
    px(ctx, 6, 2, CHARCOAL[1], 9, 3), px(ctx, 7, 2, CHARCOAL[2], 7, 1); // record
    px(ctx, 10, 3, '#c8534a', 1, 1); // label
    px(ctx, 16, 1, STEEL[3], 1, 3), px(ctx, 14, 3, STEEL[3], 2, 1); // tone arm
    px(ctx, 23, 2, CHARCOAL[2], 5, 4), px(ctx, 24, 3, CHARCOAL[0], 3, 2); // a little speaker
  });
}

/** 1x1: a fiddle-leaf plant in a grey concrete cylinder. */
function concrete_planter() {
  return make(16, 26, 0, -10, { x: 8, y: 15, rx: 6, ry: 2 }, (ctx) => {
    px(ctx, 3, 16, CONCRETE[2], 10, 10);
    px(ctx, 3, 16, CONCRETE[3], 10, 2);
    px(ctx, 3, 18, CONCRETE[3], 2, 7);
    px(ctx, 12, 18, CONCRETE[0], 1, 7);
    px(ctx, 3, 25, CONCRETE[0], 10, 1);
    px(ctx, 6, 20, CONCRETE[1], 1, 1), px(ctx, 9, 23, CONCRETE[1], 1, 1); // little air pockets
    px(ctx, 4, 16, '#4e3322', 8, 1); // soil
    px(ctx, 7, 6, '#5a4028', 1, 10); // stem
    const leaf = (x, y, w, h, light) => {
      px(ctx, x, y, LEAF[1], w, h);
      px(ctx, x, y, light ? LEAF[3] : LEAF[2], w - 1, Math.max(1, h - 1));
    };
    leaf(2, 4, 5, 4, true), leaf(9, 2, 5, 4, true), leaf(3, 9, 4, 3, false), leaf(9, 8, 5, 4, false), leaf(6, 0, 4, 4, true);
    px(ctx, 10, 3, LEAF[4], 2, 1), px(ctx, 3, 5, LEAF[4], 2, 1);
  });
}

/** 3x2 flat rug: soft geometric triangles in teal, mustard and cream. */
function geo_rug() {
  return make(48, 32, 0, 0, null, (ctx) => {
    px(ctx, 1, 1, CREAM[2], 46, 30);
    px(ctx, 0, 2, CREAM[1], 1, 28), px(ctx, 47, 2, CREAM[1], 1, 28);
    px(ctx, 1, 1, CREAM[3], 46, 1);
    px(ctx, 1, 30, CREAM[0], 46, 1);
    // a row of triangles top and bottom, a band of diamonds through the middle
    for (let k = 0; k < 7; k++) {
      const x0 = 3 + k * 6;
      for (let r = 0; r < 4; r++) px(ctx, x0 + r, 4 + r, k % 2 ? TEAL[2] : MUSTARD[2], 6 - r * 2, 1);
      for (let r = 0; r < 4; r++) px(ctx, x0 + r, 27 - r, k % 2 ? MUSTARD[2] : TEAL[2], 6 - r * 2, 1);
    }
    for (let k = 0; k < 6; k++) {
      const cx = 7 + k * 7;
      for (let r = 0; r < 4; r++) {
        px(ctx, cx - r, 12 + r, TEAL[1], r * 2 + 1, 1);
        px(ctx, cx - r, 19 - r, TEAL[1], r * 2 + 1, 1);
      }
      px(ctx, cx, 15, MUSTARD[3], 1, 2);
    }
    // fringe
    for (let x = 2; x < 47; x += 2) px(ctx, x, 0, CREAM[1], 1, 1), px(ctx, x, 31, CREAM[1], 1, 1);
  }, false);
}

/** Wall: a small dark speaker with two cones, on a bracket. */
function wall_speaker() {
  return make(16, 14, 0, 1, null, (ctx) => {
    px(ctx, 3, 0, CHARCOAL[2], 10, 13);
    px(ctx, 3, 0, CHARCOAL[3], 10, 1);
    px(ctx, 12, 1, CHARCOAL[0], 1, 12);
    px(ctx, 6, 2, CHARCOAL[0], 4, 3), px(ctx, 7, 3, STEEL[1], 2, 1); // tweeter
    px(ctx, 5, 6, CHARCOAL[0], 6, 6), px(ctx, 6, 7, CHARCOAL[1], 4, 4), px(ctx, 7, 8, STEEL[1], 2, 2); // woofer
    px(ctx, 4, 1, '#7cc0b4', 1, 1); // power light
  });
}

/** Wall: a slim digital clock with warm amber digits. */
function digital_clock() {
  return make(16, 9, 0, 3, null, (ctx) => {
    px(ctx, 0, 0, WALNUT[2], 16, 9);
    px(ctx, 0, 0, WALNUT[4], 16, 1);
    px(ctx, 1, 1, CHARCOAL[0], 14, 7);
    const AMB = '#f0a840';
    // "8:30" in a 3x5 segment font
    const digit = (x, rows) => rows.forEach((r, j) => [...r].forEach((c, i) => c === '#' && px(ctx, x + i, 2 + j, AMB)));
    digit(2, ['###', '#.#', '###', '#.#', '###']); // 8
    px(ctx, 6, 3, AMB), px(ctx, 6, 5, AMB); // colon
    digit(8, ['###', '..#', '.##', '..#', '###']); // 3
    digit(12, ['##', '.#', '.#', '.#', '##']); // a narrow 0 keeps a gap after the 3
    px(ctx, 12, 3, AMB, 1, 3);
  });
}

/** 2x1 outdoor: a white-framed patio lounger with a teal cushion. */
function patio_lounger(variant, season) {
  return make(32, 14, 0, 2, { x: 16, y: 13, rx: 14, ry: 2 }, (ctx) => {
    px(ctx, 1, 8, CREAM[2], 30, 2); // frame
    px(ctx, 2, 10, CREAM[1], 2, 4), px(ctx, 27, 10, CREAM[1], 2, 4); // legs
    px(ctx, 4, 6, TEAL[3], 20, 3), px(ctx, 4, 6, TEAL[4], 20, 1); // flat cushion
    px(ctx, 23, 0, CREAM[2], 2, 8), px(ctx, 24, 1, TEAL[3], 6, 6), px(ctx, 24, 1, TEAL[4], 6, 1); // raised back
    px(ctx, 30, 1, CREAM[1], 1, 8);
    px(ctx, 6, 4, MUSTARD[3], 4, 2); // a folded towel
    if (season === 'winter') px(ctx, 4, 5, SNOW[2], 20, 1), px(ctx, 24, 0, SNOW[2], 6, 1);
  });
}

// ------------------------------------------------------------------ the village's modern touches
/** 2x1: Wend Valley Shuttle shelter: green frame, glass back, flat roof, a bench, the round stop sign. */
function bus_shelter(variant, season) {
  return make(32, 38, 0, -22, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    // roof
    px(ctx, 0, 0, COOP[1], 32, 3);
    px(ctx, 0, 0, COOP[3], 32, 1);
    px(ctx, 0, 3, COOP[0], 32, 1);
    // posts
    px(ctx, 1, 4, COOP[1], 2, 34), px(ctx, 29, 4, COOP[1], 2, 34);
    px(ctx, 1, 4, COOP[3], 1, 34), px(ctx, 29, 4, COOP[3], 1, 34);
    // glass back panels
    for (const x0 of [3, 16]) {
      px(ctx, x0, 5, GLASS[1], 13, 20);
      px(ctx, x0, 5, GLASS[2], 13, 2);
      for (let i = 0; i < 4; i++) px(ctx, x0 + 2 + i, 9 + i * 2, GLASS[3], 1, 2); // glint
      px(ctx, x0 + 12, 5, COOP[2], 1, 20);
    }
    px(ctx, 3, 25, COOP[0], 26, 1);
    // timetable poster on the right pane
    px(ctx, 19, 8, CREAM[3], 7, 9), px(ctx, 19, 8, COOP[2], 7, 2);
    for (let i = 0; i < 3; i++) px(ctx, 20, 11 + i * 2, CREAM[0], 5 - (i % 2), 1);
    // bench
    px(ctx, 4, 27, OAK[3], 24, 3), px(ctx, 4, 27, OAK[4], 24, 1), px(ctx, 4, 30, OAK[1], 24, 1);
    px(ctx, 6, 31, CHARCOAL[2], 1, 6), px(ctx, 25, 31, CHARCOAL[2], 1, 6);
    // the round stop sign, fixed to the left post
    px(ctx, 1, 5, COOP[0], 5, 1), px(ctx, 0, 6, COOP[0], 7, 5), px(ctx, 1, 11, COOP[0], 5, 1);
    px(ctx, 1, 6, CREAM[3], 5, 5), px(ctx, 1, 6, '#ffffff', 2, 1);
    px(ctx, 2, 8, COOP[2], 3, 1), px(ctx, 2, 9, CHARCOAL[2], 1, 1), px(ctx, 4, 9, CHARCOAL[2], 1, 1); // a tiny bus
    if (season === 'winter') snowCap(ctx, 0, 0, 32);
  });
}

/** 1x1: Valley Co-op charge & call kiosk: a green column with a screen, a handset and a charging cable. */
function charge_kiosk(variant, season) {
  return make(16, 32, 0, -16, { x: 8, y: 15, rx: 6, ry: 2 }, (ctx) => {
    px(ctx, 2, 30, CONCRETE[1], 12, 2); // plinth
    px(ctx, 2, 30, CONCRETE[3], 12, 1);
    px(ctx, 3, 2, COOP[2], 10, 28); // column
    px(ctx, 3, 2, COOP[3], 2, 28);
    px(ctx, 12, 2, COOP[0], 1, 28);
    px(ctx, 2, 0, COOP[1], 12, 3), px(ctx, 2, 0, COOP[4], 12, 1); // cap
    px(ctx, 5, 5, CHARCOAL[0], 6, 6), px(ctx, 6, 6, SCREEN[1], 4, 4), px(ctx, 6, 6, SCREEN[2], 4, 1); // screen
    // the bolt badge
    px(ctx, 7, 13, MUSTARD[3], 2, 1), px(ctx, 6, 14, MUSTARD[3], 2, 1), px(ctx, 7, 15, MUSTARD[3], 2, 1), px(ctx, 8, 16, MUSTARD[3], 1, 1);
    // handset hanging on the side, coiled cord
    px(ctx, 13, 8, CHARCOAL[1], 2, 6), px(ctx, 13, 8, CHARCOAL[3], 1, 1), px(ctx, 13, 13, CHARCOAL[3], 1, 1);
    for (let i = 0; i < 4; i++) px(ctx, 14, 15 + i * 2, CHARCOAL[2], 1, 1);
    // charging cable and plug
    px(ctx, 1, 18, CHARCOAL[1], 2, 1), px(ctx, 1, 19, CHARCOAL[1], 1, 7), px(ctx, 0, 25, CHARCOAL[2], 3, 2);
    px(ctx, 5, 20, COOP[0], 6, 1), px(ctx, 5, 24, COOP[0], 6, 1); // panel seams
    if (season === 'winter') snowCap(ctx, 2, 0, 12);
  });
}

/** 1x1: a wine-red vending machine with a glass front of cans and bottles. */
function vending_machine(variant, season) {
  return make(16, 31, 0, -15, { x: 8, y: 15, rx: 7, ry: 2 }, (ctx) => {
    px(ctx, 1, 0, WINE[2], 14, 31);
    px(ctx, 1, 0, WINE[4], 14, 1);
    px(ctx, 1, 1, WINE[3], 2, 29);
    px(ctx, 14, 1, WINE[0], 1, 30);
    px(ctx, 1, 30, WINE[0], 14, 1);
    px(ctx, 3, 3, GLASS[0], 8, 18); // window
    const GOODS = ['#e8c468', '#8a5a34', '#d86a4a', '#78ac8a', '#f0e8d8', '#4f74b0'];
    for (let r = 0; r < 4; r++) {
      px(ctx, 3, 7 + r * 4, STEEL[1], 8, 1); // shelf
      for (let k = 0; k < 4; k++) px(ctx, 4 + k * 2, 4 + r * 4, GOODS[(r * 3 + k) % GOODS.length], 1, 3);
    }
    px(ctx, 3, 3, GLASS[3], 1, 18), px(ctx, 4, 3, GLASS[2], 1, 6); // glare
    px(ctx, 12, 5, CHARCOAL[1], 2, 6), px(ctx, 12, 6, '#7cc0b4', 2, 1); // keypad + display
    for (let k = 0; k < 3; k++) px(ctx, 12, 8 + k, STEEL[3], 1, 1);
    px(ctx, 12, 13, STEEL[3], 2, 1); // coin slot
    px(ctx, 3, 23, CHARCOAL[0], 10, 4), px(ctx, 3, 23, CHARCOAL[2], 10, 1); // pick-up flap
    px(ctx, 4, 1, '#ffe8c0', 9, 1); // name strip
    if (season === 'winter') snowCap(ctx, 1, 0, 14);
  });
}

/** 2x1: a hoop bike rack with two bicycles (one with a basket of turnips). */
function bike_rack(variant, season) {
  return make(32, 16, 0, 0, { x: 16, y: 15, rx: 15, ry: 2 }, (ctx) => {
    // a low steel rail behind the bikes, on two feet
    px(ctx, 1, 7, STEEL[2], 30, 1), px(ctx, 1, 6, STEEL[3], 30, 1);
    px(ctx, 1, 8, STEEL[1], 1, 7), px(ctx, 30, 8, STEEL[1], 1, 7);
    // thin spoked wheels (3px radius rims, a light hub)
    const wheel = (cx, cy) => {
      px(ctx, cx - 1, cy - 3, CHARCOAL[2], 3, 1), px(ctx, cx - 1, cy + 3, CHARCOAL[2], 3, 1);
      px(ctx, cx - 3, cy - 1, CHARCOAL[2], 1, 3), px(ctx, cx + 3, cy - 1, CHARCOAL[2], 1, 3);
      px(ctx, cx - 2, cy - 2, CHARCOAL[2], 1, 1), px(ctx, cx + 2, cy - 2, CHARCOAL[2], 1, 1), px(ctx, cx - 2, cy + 2, CHARCOAL[2], 1, 1), px(ctx, cx + 2, cy + 2, CHARCOAL[2], 1, 1);
      px(ctx, cx, cy, STEEL[3], 1, 1);
    };
    const bike = (x, frame, basket) => {
      wheel(x + 3, 11);
      wheel(x + 11, 11);
      for (let i = 0; i < 4; i++) px(ctx, x + 4 + i, 10 - i, frame, 1, 1); // down tube
      px(ctx, x + 6, 7, frame, 5, 1); // top tube
      px(ctx, x + 6, 7, frame, 1, 4); // seat tube
      px(ctx, x + 3, 11, frame, 4, 1); // chain stay
      px(ctx, x + 10, 7, frame, 1, 4); // fork
      px(ctx, x + 5, 5, CHARCOAL[1], 3, 1), px(ctx, x + 6, 6, CHARCOAL[2], 1, 1); // saddle
      px(ctx, x + 10, 5, STEEL[3], 3, 1), px(ctx, x + 10, 6, STEEL[2], 1, 1); // bars
      if (basket) {
        px(ctx, x + 11, 2, OAK[2], 4, 3), px(ctx, x + 11, 2, OAK[3], 4, 1);
        px(ctx, x + 12, 1, '#e8e0f0', 2, 1), px(ctx, x + 12, 0, LEAF[2], 1, 1); // a turnip
      }
    };
    bike(1, TEAL[2], false);
    bike(16, WINE[3], true);
    if (season === 'winter') px(ctx, 1, 5, SNOW[2], 30, 1);
  });
}

export const MODERN_MAKERS = {
  flat_tv, laptop_desk, espresso_machine, mini_fridge, led_floor_lamp, modern_sofa, bean_bag, record_shelf, concrete_planter,
  geo_rug, wall_speaker, digital_clock, patio_lounger,
  bus_shelter, charge_kiosk, vending_machine, bike_rack,
};
/** Walk-over pieces drawn on the ground under actors. */
export const MODERN_FLAT = new Set(['geo_rug']);

// ------------------------------------------------------------------ per-frame overlays
export const MODERN_OVERLAY_TYPES = new Set(['led_floor_lamp', 'charge_kiosk', 'vending_machine', 'flat_tv']);
const isOn = (obj) => (obj?.on ?? obj?.data?.on) !== false;

/** x, y = screen pixel of the object's footprint top-left. */
export function drawModernOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const t = Number.isFinite(time) ? time : 0;
  const f = (c, a, b, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  switch (obj.type) {
    case 'led_floor_lamp':
      if (!isOn(obj)) return;
      f('#fffbe8', 4, -13, 8, 4);
      f('#ffffff', 5, -13, 6, 1);
      f('rgba(255,244,214,0.35)', 2, -9, 12, 2);
      break;
    case 'charge_kiosk': {
      const k = Math.floor(t * 1.2) % 3;
      f('#7cc0b4', 6, -10 + k, 4, 1); // the screen's scrolling line
      if (Math.floor(t * 2) % 2) f('#a8f0c8', 10, -13, 1, 1); // ready light
      break;
    }
    case 'vending_machine': {
      const a = (0.18 + Math.sin(t * 3 + (obj.tx || 0)) * 0.05).toFixed(3);
      f(`rgba(255,240,200,${a})`, 3, -12, 8, 18); // the window's soft light
      break;
    }
    case 'flat_tv': {
      if (obj.watching !== true) return; // set while you watch (interactions), never saved
      const c = ['#5a8ab0', '#8ac0a0', '#d0a060'][Math.floor(t * 0.8) % 3];
      f(c, 4, -11, 24, 12);
      break;
    }
    default:
      break;
  }
}

// ------------------------------------------------------------------ the LED floor lamp's light
// atmosphere.js lists its light sources by object type; the LED floor lamp joins as a home lamp (light kind 8 =
// HOME_LAMP there: warm, only while obj.on !== false, lights rooms indoors). Wrapped, never replaced. PlayScene calls
// this once at load (not done here at import time: atmosphere.js and the icon modules import each other in a cycle).
const HOME_LAMP_KIND = 8;
export function installModernLights(Atmosphere) {
  const proto = Atmosphere?.prototype;
  if (!proto?.lightsFor || proto.lightsFor.modern) return;
  const base = proto.lightsFor;
  const lightsFor = function lightsFor(map) {
    const e = base.call(this, map);
    if (e && !e.modernLights) {
      e.modernLights = true;
      for (const o of map.objects || []) {
        if (o.type !== 'led_floor_lamp') continue;
        e.lights.push({ x: o.tx * 16 + 8, y: o.ty * 16 - 11, r: FURNITURE.led_floor_lamp?.light || 60, kind: HOME_LAMP_KIND, seed: o.tx * 17 + o.ty * 5, obj: o });
      }
    }
    return e;
  };
  lightsFor.modern = true;
  proto.lightsFor = lightsFor;
}
