// T3 farm robots and T4 drones (Tinkerfield Robotics): procedural pixel sprites drawn from the feet point like characters.
// drawRobot(ctx, robot, sx, sy, time) reads the robot entity each frame (see docs/T3_ROBOTS_CONTRACTS.md).
// Static bodies are cached per (type, view, upgrades, wheel phase); only small parts animate.
import { paint, selOutline, mirror } from './pixel.js';
import { ROBOTS } from '../data/robots.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

// ------------------------------------------------------------------ T7 wear marks (shared with sprites.js)
const RUST = ['#8a4a22', '#a65a2a', '#6e3a1c'];
const GRIME = ['rgba(156,98,48,0.85)', 'rgba(128,108,76,0.8)', 'rgba(52,38,26,0.8)']; // rust streak, dust, oil
const spotCache = new WeakMap();
function hashI(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function seedOf(str) {
  let h = 7;
  for (const ch of String(str ?? '')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h | 0;
}
/** Opaque pixels with four opaque neighbours (inside the outline), cached per canvas. Empty if pixels can't be read. */
function innerSpots(canvas) {
  let s = spotCache.get(canvas);
  if (s) return s;
  s = [];
  try {
    const W = canvas.width;
    const H = canvas.height;
    const d = canvas.getContext('2d').getImageData(0, 0, W, H).data;
    const op = (x, y) => d[(y * W + x) * 4 + 3] > 200;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (op(x, y) && op(x - 1, y) && op(x + 1, y) && op(x, y - 1) && op(x, y + 1)) s.push([x, y]);
  } catch {
    s = [];
  }
  spotCache.set(canvas, s);
  return s;
}
/** 0 at condition >= 0.5 (or unknown), rising to 1 at condition 0. */
export function wearLevel(cond) {
  return Number.isFinite(cond) && cond < 0.5 ? Math.min(1, (0.5 - Math.max(0, cond)) / 0.5) : 0;
}
/**
 * Rust / grime specks on a drawn canvas when cond < 0.5, plus a rare spark.
 * (dx, dy) = where the canvas was drawn. Specks pick pixels by a hash of their own coordinates,
 * so they stay put when the canvas swaps animation frames.
 */
export function drawWearMarks(ctx, canvas, dx, dy, cond, time = 0, seed = 0, { grime = false, spark = true } = {}) {
  if (!(Number.isFinite(cond) && cond < 0.5) || !canvas) return;
  const spots = innerSpots(canvas);
  if (!spots.length) return;
  const w = wearLevel(cond);
  const want = 3 + Math.round(w * (grime ? 10 : 6));
  const frac = Math.min(1, want / spots.length);
  const cols = grime ? GRIME : RUST;
  let best = null;
  let bestH = 2;
  for (const [x, y] of spots) {
    const h = hashI(x, y, seed);
    if (h < frac) px(ctx, dx + x, dy + y, cols[Math.floor(h * 1e4) % cols.length], h < frac * 0.45 ? 2 : 1, 1); // some specks are 2 px wide
    if (h < bestH) bestH = h, best = [x, y];
  }
  if (!spark || !best) return;
  const per = 4.3 + (Math.abs(seed) % 7) * 0.3;
  const ph = (time + (Math.abs(seed) % 97) * 0.37) % per;
  if (ph > 0.14) return;
  const [x, y] = best;
  px(ctx, dx + x, dy + y - 1, '#fff6c0');
  px(ctx, dx + x + 1, dy + y - 2, '#ffd24a');
  px(ctx, dx + x - 1, dy + y - 2, '#ffb030');
  if (ph < 0.07) px(ctx, dx + x, dy + y - 3, '#ffe890');
}

// ------------------------------------------------------------------ Tinkerfield palette
const SHELL = ['#8a8274', '#c6bead', '#ebe4d4', '#fbf8ef']; // deep, dark, base, light
const TEAL = ['#1f5c5e', '#2e8784', '#4cb3a6', '#90e0d0'];
const RUBBER = ['#1c1a20', '#2c2a32', '#43414b', '#5c5a66'];
const METAL = ['#3e444e', '#6c747e', '#a4acb6', '#dde3ea'];
const GLASS = '#26323e';
const EYE = '#7fe8f0';
const ORANGE = ['#b85a22', '#e8823a', '#f6ac6c'];
const BASKET = ['#5e3a1c', '#8a5a2e', '#b07a44', '#d4a464'];
const HOPPER = ['#3a5226', '#567a36', '#78a04a', '#9cc46a'];
const PACK = ['#2e323a', '#4a505a', '#6a727c'];
const WATER = ['#2a5a8a', '#4f94d0', '#8fcaf0', '#d0f0ff'];
const SEED = ['#8a6a3a', '#c8a868', '#e8d29a'];
const LIGHT = '#fff2c0';
const LED = { green: '#5ad06a', amber: '#f0b040', red: '#e0483a', cyan: '#6ae8f4', off: '#5a606a' };
const PRODUCE = ['#d0483a', '#e8b040', '#6ab04a', '#c06ad0', '#f08a3a', '#4a8ad0'];
const SOIL = ['#5a3a22', '#7a5232', '#9c7048'];
const LEAF = ['#3f7a34', '#62a84a', '#9ad06a'];

// ------------------------------------------------------------------ shared parts
/** Rounded-rect shell body lit from the top-left. */
function shellBox(ctx, x, y, w, h, r = SHELL) {
  px(ctx, x + 1, y, r[3], w - 2, 1);
  px(ctx, x, y + 1, r[2], w, h - 2);
  px(ctx, x + 1, y + h - 1, r[1], w - 2, 1);
  px(ctx, x, y + 1, r[3], 1, h - 2); // lit left edge
  px(ctx, x + 1, y + 1, r[3], w - 2, 1); // lit top band
  px(ctx, x + w - 1, y + 1, r[1], 1, h - 2); // shaded right edge
  px(ctx, x + 1, y + h - 2, r[1], w - 2, 1); // underside shade
}

/** Side-view wheel (circle) with hub; phase rotates the tread nubs. */
function wheel(ctx, cx, cy, rad, phase) {
  for (let y = -rad; y <= rad; y++) {
    const span = Math.round(Math.sqrt(Math.max(0, rad * rad - y * y + rad * 0.6)));
    px(ctx, cx - span, cy + y, y < -rad / 3 ? RUBBER[2] : y > rad / 3 ? RUBBER[0] : RUBBER[1], span * 2 + 1, 1);
  }
  // tread nubs on the rim (alternate with phase so rolling reads)
  const n = Math.max(4, Math.round(rad * 3));
  for (let k = 0; k < n; k++) {
    if ((k + phase) % 2) continue;
    const a = (k / n) * Math.PI * 2;
    px(ctx, cx + Math.round(Math.cos(a) * rad), cy + Math.round(Math.sin(a) * rad), RUBBER[3]);
  }
  const hub = Math.max(1, Math.round(rad / 2.5));
  px(ctx, cx - hub + 1, cy - hub + 1, METAL[2], hub * 2 - 1, hub * 2 - 1);
  px(ctx, cx - hub + 1, cy - hub + 1, METAL[3], 1, 1);
}

/** Front/back-view wheel: a tall rubber block with tread lines. */
function wheelFront(ctx, x, y, w, h, phase) {
  px(ctx, x, y + 1, RUBBER[1], w, h - 2);
  px(ctx, x + 1, y, RUBBER[1], w - 2, 1);
  px(ctx, x + 1, y + h - 1, RUBBER[0], w - 2, 1);
  px(ctx, x, y + 1, RUBBER[2], 1, h - 2);
  for (let j = (phase % 2); j < h - 1; j += 2) px(ctx, x + 1, y + 1 + j, RUBBER[3], w - 2, 1);
}

/** Caterpillar track, side view, rounded ends. */
function trackSide(ctx, x, y, w, h, phase) {
  px(ctx, x + 1, y, RUBBER[2], w - 2, 1);
  px(ctx, x, y + 1, RUBBER[1], w, h - 2);
  px(ctx, x + 1, y + h - 1, RUBBER[0], w - 2, 1);
  for (let i = phase % 2; i < w - 2; i += 2) px(ctx, x + 1 + i, y, RUBBER[3], 1, 1), px(ctx, x + 1 + i, y + h - 1, RUBBER[2], 1, 1);
  for (const cx of [x + 2, x + w - 3]) px(ctx, cx - 1, y + 1, METAL[1], 2, h - 2), px(ctx, cx - 1, y + 1, METAL[2], 1, 1);
  for (let cx = x + 5; cx < x + w - 4; cx += 3) px(ctx, cx, y + Math.floor(h / 2), METAL[0], 1, 1);
}

function antenna(ctx, x, y, len) {
  px(ctx, x, y + 1, METAL[1], 1, len);
  px(ctx, x, y, LED.red, 1, 1);
  px(ctx, x - 1, y + len, METAL[0], 3, 1);
}

function batteryPack(ctx, x, y, w, h) {
  px(ctx, x, y, PACK[1], w, h);
  px(ctx, x, y, PACK[2], w, 1);
  px(ctx, x + w - 1, y + 1, PACK[0], 1, h - 1);
  px(ctx, x + Math.floor(w / 2), y + 1, LED.green, 1, 1);
}

// ------------------------------------------------------------------ per-type geometry
// Each type: W×H design box, anchor (ax, ay) = the design pixel sitting on the feet point,
// draw(ctx, view, upg, phase) for the static body, and hotspot points for overlays per view.
const TYPES = {
  water_bot: {
    W: 16, H: 19, ax: 8, ay: 17,
    draw(ctx, view, upg, ph) {
      if (view === 'side') {
        shellBox(ctx, 2, 7, 12, 9);
        px(ctx, 3, 12, TEAL[2], 10, 2), px(ctx, 3, 13, TEAL[1], 10, 1);
        if (upg.motor) px(ctx, 3, 14, ORANGE[1], 10, 1);
        px(ctx, 2, 9, GLASS, 2, 2), px(ctx, 2, 9, EYE, 1, 1); // front sensor
        px(ctx, 0, 13, METAL[1], 3, 1), px(ctx, 0, 12, METAL[2], 2, 1); // nozzle
        tank(ctx, 5, 2);
        wheel(ctx, 4, 16, 2, ph);
        wheel(ctx, 11, 16, 2, ph + 1);
        if (upg.battery) batteryPack(ctx, 11, 4, 3, 3);
        if (upg.range) antenna(ctx, 12, 0, 6);
      } else {
        shellBox(ctx, 2, 7, 12, 9);
        px(ctx, 3, 12, TEAL[2], 10, 2), px(ctx, 3, 13, TEAL[1], 10, 1);
        if (upg.motor) px(ctx, 3, 14, ORANGE[1], 10, 1);
        if (view === 'front') {
          px(ctx, 5, 9, GLASS, 6, 2);
          px(ctx, 6, 9, EYE, 1, 1), px(ctx, 9, 9, EYE, 1, 1);
          px(ctx, 7, 16, METAL[1], 2, 1); // nozzle under the chin
        } else {
          px(ctx, 7, 9, PACK[1], 2, 2), px(ctx, 7, 9, METAL[2], 1, 1); // charge port
        }
        tank(ctx, 4, 2);
        wheelFront(ctx, 1, 12, 3, 6, ph);
        wheelFront(ctx, 12, 12, 3, 6, ph + 1);
        if (upg.battery) batteryPack(ctx, 13, 7, 2, 4);
        if (upg.range) antenna(ctx, 12, 0, 6);
      }
    },
    led: { front: [11, 8], back: [4, 8], side: [10, 9] },
    tank: { front: [5, 3, 6, 3], back: [5, 3, 6, 3], side: [6, 3, 6, 3] },
    nozzle: { front: [7, 17], back: [8, 6], side: [0, 13] },
  },
  harvest_bot: {
    W: 16, H: 20, ax: 8, ay: 18,
    draw(ctx, view, upg, ph) {
      if (view === 'side') {
        basket(ctx, 8, 3, 6, 5);
        shellBox(ctx, 4, 7, 9, 9);
        px(ctx, 5, 12, TEAL[2], 7, 1), px(ctx, 5, 13, TEAL[1], 7, 1);
        if (upg.motor) px(ctx, 5, 14, ORANGE[1], 7, 1);
        px(ctx, 3, 9, GLASS, 2, 2), px(ctx, 3, 9, EYE, 1, 1);
        trackSide(ctx, 1, 15, 14, 4, ph);
        if (upg.battery) batteryPack(ctx, 13, 9, 2, 4);
        if (upg.range) antenna(ctx, 9, 0, 3);
      } else {
        basket(ctx, 4, 2, 8, 6);
        shellBox(ctx, 3, 7, 10, 9);
        px(ctx, 4, 12, TEAL[2], 8, 1), px(ctx, 4, 13, TEAL[1], 8, 1);
        if (upg.motor) px(ctx, 4, 14, ORANGE[1], 8, 1);
        if (view === 'front') {
          px(ctx, 5, 9, GLASS, 6, 2);
          for (const x of [6, 8, 10]) px(ctx, x, 9, EYE, 1, 1);
        } else px(ctx, 6, 9, PACK[1], 4, 2);
        wheelFront(ctx, 1, 14, 4, 5, ph);
        wheelFront(ctx, 11, 14, 4, 5, ph + 1);
        if (upg.battery) batteryPack(ctx, 1, 8, 2, 4);
        if (upg.range) antenna(ctx, 4, 0, 3);
      }
    },
    led: { front: [11, 15], back: [4, 15], side: [11, 10] },
    basket: { front: [5, 3, 6, 2], back: [5, 3, 6, 2], side: [9, 4, 4, 2] },
    shoulder: { front: [12, 9], back: [3, 9], side: [5, 8] },
  },
  haul_bot: {
    W: 20, H: 15, ax: 10, ay: 13,
    draw(ctx, view, upg, ph) {
      if (view === 'side') {
        // flat bed + side panel
        px(ctx, 4, 6, SHELL[3], 15, 1); // deck
        px(ctx, 4, 7, SHELL[2], 15, 3);
        px(ctx, 4, 7, SHELL[3], 1, 3);
        px(ctx, 18, 7, SHELL[1], 1, 3);
        px(ctx, 5, 8, TEAL[2], 13, 1);
        if (upg.motor) px(ctx, 5, 9, ORANGE[1], 13, 1);
        px(ctx, 4, 10, SHELL[0], 15, 1);
        // cab / sensor post at the front
        shellBox(ctx, 1, 4, 4, 7);
        px(ctx, 1, 6, GLASS, 2, 2), px(ctx, 1, 6, EYE, 1, 1);
        px(ctx, 0, 9, METAL[1], 2, 2); // bumper
        px(ctx, 3, 1, METAL[1], 1, 3), px(ctx, 2, 0, GLASS, 3, 1); // sensor mast + dome
        for (const cx of [4, 10, 16]) wheel(ctx, cx, 12, 2, ph + cx);
        if (upg.battery) batteryPack(ctx, 7, 10, 5, 2);
        if (upg.range) antenna(ctx, 18, 1, 4);
      } else {
        px(ctx, 4, 4, SHELL[3], 12, 2); // deck seen end-on
        shellBox(ctx, 5, 5, 10, 6);
        px(ctx, 6, 8, TEAL[2], 8, 1);
        if (upg.motor) px(ctx, 6, 9, ORANGE[1], 8, 1);
        if (view === 'front') {
          px(ctx, 6, 7, LIGHT, 1, 1), px(ctx, 13, 7, LIGHT, 1, 1);
          px(ctx, 9, 0, GLASS, 2, 2), px(ctx, 9, 0, EYE, 1, 1); // mast dome
          px(ctx, 9, 2, METAL[1], 2, 3);
          px(ctx, 6, 10, METAL[1], 8, 1); // bumper
        } else {
          px(ctx, 6, 9, LED.red, 1, 1), px(ctx, 13, 9, LED.red, 1, 1);
          px(ctx, 7, 6, SHELL[1], 6, 1); // tailgate seam
        }
        wheelFront(ctx, 2, 8, 3, 6, ph);
        wheelFront(ctx, 15, 8, 3, 6, ph + 1);
        if (upg.battery) batteryPack(ctx, 8, 11, 4, 2);
        if (upg.range) antenna(ctx, 15, 0, 4);
      }
    },
    led: { front: [12, 6], back: [7, 6], side: [4, 5] },
    bed: { front: [5, 0, 10, 4], back: [5, 0, 10, 4], side: [6, 1, 12, 5] },
  },
  tractor_bot: {
    W: 26, H: 23, ax: 13, ay: 21,
    draw(ctx, view, upg, ph) {
      if (view === 'side') {
        // seed hopper on the rear deck
        hopper(ctx, 16, 5, 6, 5);
        // rear body + hood
        shellBox(ctx, 11, 8, 8, 9);
        shellBox(ctx, 2, 11, 11, 6);
        px(ctx, 3, 14, TEAL[2], 15, 1), px(ctx, 3, 15, TEAL[1], 15, 1);
        if (upg.motor) px(ctx, 3, 16, ORANGE[1], 14, 1);
        px(ctx, 1, 12, GLASS, 2, 4); // grille
        for (let y = 12; y < 16; y += 2) px(ctx, 1, y, METAL[1], 2, 1);
        px(ctx, 1, 12, LIGHT, 1, 1); // headlight
        // sensor dome on the rear body
        px(ctx, 12, 5, GLASS, 4, 3), px(ctx, 13, 4, GLASS, 2, 1), px(ctx, 13, 5, EYE, 1, 1);
        // plough / seeder tines behind
        px(ctx, 20, 17, METAL[1], 5, 1);
        for (const x of [21, 23, 25]) px(ctx, x, 18, METAL[2], 1, 3), px(ctx, x, 20, METAL[0], 1, 1);
        // fender + wheels
        wheel(ctx, 18, 17, 5, ph);
        px(ctx, 13, 11, SHELL[3], 10, 1), px(ctx, 13, 12, SHELL[1], 10, 1);
        wheel(ctx, 5, 19, 3, ph + 1);
        if (upg.battery) batteryPack(ctx, 5, 9, 5, 2);
        if (upg.range) antenna(ctx, 14, 0, 4);
      } else {
        hopper(ctx, 8, 5, 10, 4);
        shellBox(ctx, 6, 8, 14, 11);
        px(ctx, 7, 12, TEAL[2], 12, 1), px(ctx, 7, 13, TEAL[1], 12, 1);
        if (upg.motor) px(ctx, 7, 14, ORANGE[1], 12, 1);
        px(ctx, 11, 3, GLASS, 4, 3), px(ctx, 12, 2, GLASS, 2, 1), px(ctx, 12, 3, EYE, 1, 1);
        if (view === 'front') {
          px(ctx, 9, 15, GLASS, 8, 3); // grille
          for (let x = 10; x < 17; x += 2) px(ctx, x, 15, METAL[1], 1, 3);
          px(ctx, 8, 10, LIGHT, 2, 1), px(ctx, 16, 10, LIGHT, 2, 1);
        } else {
          px(ctx, 7, 19, METAL[1], 12, 1); // plough bar
          for (let x = 8; x < 19; x += 3) px(ctx, x, 20, METAL[2], 1, 2);
          px(ctx, 7, 10, LED.red, 1, 1), px(ctx, 18, 10, LED.red, 1, 1);
        }
        wheelFront(ctx, 1, 9, 5, 12, ph);
        wheelFront(ctx, 20, 9, 5, 12, ph + 1);
        if (upg.battery) batteryPack(ctx, 16, 6, 3, 2);
        if (upg.range) antenna(ctx, 18, 0, 4);
      }
    },
    led: { front: [18, 9], back: [8, 9], side: [11, 10] },
    hopper: { front: [9, 6, 8, 2], back: [9, 6, 8, 2], side: [17, 7, 4, 2] },
    plough: { front: [13, 21], back: [13, 21], side: [23, 21] },
  },
};

function tank(ctx, x, y) {
  // clear dome tank: metal frame + dark glass; the water level is drawn live
  px(ctx, x + 1, y, METAL[2], 6, 1);
  px(ctx, x, y + 1, METAL[2], 8, 4);
  px(ctx, x + 1, y + 1, '#2c4658', 6, 3);
  px(ctx, x + 1, y + 1, '#cfe8f4', 1, 1);
  px(ctx, x + 3, y - 1, METAL[1], 2, 1); // filler cap
  px(ctx, x, y + 4, METAL[1], 8, 1);
}

function basket(ctx, x, y, w, h) {
  px(ctx, x, y, BASKET[3], w, 1); // rim
  px(ctx, x, y + 1, BASKET[2], w, h - 1);
  for (let j = 2; j < h; j += 2) for (let i = (j / 2) % 2; i < w; i += 2) px(ctx, x + i, y + j, BASKET[1], 1, 1);
  px(ctx, x + 1, y + 1, BASKET[0], w - 2, 1); // inside shadow
  px(ctx, x + w - 1, y + 1, BASKET[1], 1, h - 1);
}

function hopper(ctx, x, y, w, h) {
  px(ctx, x, y, HOPPER[3], w, 1);
  px(ctx, x, y + 1, HOPPER[2], w, h - 1);
  px(ctx, x + w - 1, y + 1, HOPPER[1], 1, h - 1);
  px(ctx, x, y + h - 1, HOPPER[0], w, 1);
  px(ctx, x + 1, y + 2, '#2a2a20', w - 2, 2); // window (seed level drawn live)
}

// ------------------------------------------------------------------ cache
const cache = new Map();
const VIEW_OF = { down: 'front', up: 'back', left: 'side', right: 'side' };

function upgKey(u = {}) {
  return `${u.battery ? 'b' : ''}${u.motor ? 'm' : ''}${u.range ? 'r' : ''}`;
}

function bodyCanvas(type, dir, upg, phase) {
  const key = `${type}|${dir}|${upgKey(upg)}|${phase}`;
  let c = cache.get(key);
  if (c) return c;
  const T = TYPES[type];
  const view = VIEW_OF[dir] || 'front';
  if (dir === 'right') {
    c = mirror(bodyCanvas(type, 'left', upg, phase));
  } else {
    c = paint(T.W + 2, T.H + 2, (ctx) => {
      ctx.translate(1, 1);
      T.draw(ctx, view, upg || {}, phase);
    });
    selOutline(c);
  }
  cache.set(key, c);
  return c;
}

export function clearRobotCache() {
  cache.clear();
  droneCache?.clear();
}

/** Shadow size per robot type (for the renderer's actor ellipse). */
export const ROBOT_SHADOW = {
  water_bot: { rx: 6, ry: 2 },
  harvest_bot: { rx: 7, ry: 2 },
  haul_bot: { rx: 8, ry: 2 },
  tractor_bot: { rx: 11, ry: 3 },
};

// ------------------------------------------------------------------ live drawing
/**
 * Draw a robot at its feet point (sx, sy) on screen.
 * Reads robot.type, dir, moving, state, action {kind, t}, battery, capacity, carrying, water, upgrades.
 */
export function drawRobot(ctx, robot, sx, sy, time = 0) {
  if (DRONES[robot?.type]) {
    drawDroneShadow(ctx, robot, sx, sy);
    drawDroneOver(ctx, robot, sx, sy, time);
    return;
  }
  const T = TYPES[robot?.type];
  if (!T) return;
  sx = Math.round(sx);
  sy = Math.round(sy);
  const dir = VIEW_OF[robot.dir] ? robot.dir : 'down';
  const view = VIEW_OF[dir];
  const mir = dir === 'right';
  const upg = robot.upgrades || {};
  const phase = robot.moving ? ((time * 10) | 0) % 2 : 0;
  // tiny chassis bob while driving or bumping a load
  const act = robot.action;
  const bump = act && ['unload', 'load', 'ship'].includes(act.kind) ? (Math.sin(act.t * Math.PI * 4) > 0.5 ? 1 : 0) : 0;
  const bob = (robot.moving && robot.type !== 'tractor_bot' && ((time * 10) | 0) % 4 === 0 ? 1 : 0) + bump;
  const ax = mir ? T.W - 1 - T.ax : T.ax;
  const ox = sx - ax; // design (0,0) on screen
  const oy = sy - T.ay + bob;
  const P = (pt) => [ox + (mir ? T.W - 1 - pt[0] : pt[0]), oy + pt[1]];
  const R = (r) => { // rect [x, y, w, h] → screen, mirrored
    const x = mir ? T.W - r[0] - r[2] : r[0];
    return [ox + x, oy + r[1], r[2], r[3]];
  };

  // spray that falls behind the robot (facing away) is drawn first
  if (act?.kind === 'water' && view === 'back' && T.nozzle) drawWaterSpray(ctx, P(T.nozzle.back), 0, -1, act.t, time);

  const body = bodyCanvas(robot.type, dir, upg, phase);
  ctx.drawImage(body, ox - 1, oy - 1);
  drawWearMarks(ctx, body, ox - 1, oy - 1, robot.cond, time, seedOf(robot.id)); // T7: rust below 50% condition

  // ---- live parts
  const carrying = Math.max(0, robot.carrying | 0);
  if (robot.type === 'water_bot') {
    const [x, y, w, h] = R(T.tank[view]);
    const ratio = Math.max(0, Math.min(1, (robot.water ?? 0) / (ROBOTS.water_bot?.tank || 30)));
    const fill = Math.round(ratio * h);
    if (fill > 0) {
      px(ctx, x, y + h - fill, WATER[1], w, fill);
      px(ctx, x, y + h - fill, WATER[2], w, 1);
      if (act?.kind === 'water' && ((time * 8) | 0) % 2) px(ctx, x + 1, y + h - fill, WATER[3], 2, 1); // slosh
    }
  } else if (robot.type === 'harvest_bot') {
    if (carrying > 0) {
      const [x, y, w] = R(T.basket[view]);
      const n = Math.min(w, Math.ceil(carrying / 8));
      for (let i = 0; i < n; i++) px(ctx, x + i, y - (i % 2), PRODUCE[(i * 3 + (robot.id?.length || 0)) % PRODUCE.length], 1, 2);
    }
    drawArm(ctx, T, view, mir, P, act, time);
  } else if (robot.type === 'haul_bot') {
    if (carrying > 0) {
      const [x, y, w, h] = R(T.bed[view]);
      const n = carrying < 20 ? 1 : carrying < 40 ? 2 : 3;
      const cw = view === 'side' ? 4 : 5;
      for (let i = 0; i < n; i++) {
        const cx = view === 'side' ? x + w - (i + 1) * (cw + 0) - i : x + Math.round((w - cw) / 2) + (i - (n - 1) / 2) * 2;
        const cy = y + h - 4 - (view === 'side' ? 0 : i);
        miniCrate(ctx, Math.round(cx), cy, cw);
      }
    }
  } else if (robot.type === 'tractor_bot') {
    const [x, y, w, h] = R(T.hopper[view]);
    const ratio = Math.max(0, Math.min(1, carrying / (ROBOTS.tractor_bot?.hopper || 99)));
    const fill = Math.round(ratio * w);
    if (fill > 0) px(ctx, x, y, SEED[1], fill, h), px(ctx, x, y, SEED[2], fill, 1);
    // tines judder while tilling
    if (act && (act.kind === 'till' || act.kind === 'plant' || act.kind === 'clear') && ((time * 16) | 0) % 2) {
      const [px0, py0] = P(T.plough[view]);
      px(ctx, px0 - 1, py0, METAL[3], 3, 1);
    }
  }

  // ---- action effects
  if (act) {
    const t = Math.max(0, Math.min(1, act.t || 0));
    switch (act.kind) {
      case 'water':
        if (view !== 'back' && T.nozzle) {
          const d = view === 'front' ? [0, 1] : [mir ? 1 : -1, 0];
          drawWaterSpray(ctx, P(T.nozzle[view]), d[0], d[1], t, time);
        }
        break;
      case 'harvest':
        break; // drawn by the arm
      case 'unload':
      case 'load':
      case 'ship':
        drawLoadPip(ctx, sx, oy + Math.round(T.H * 0.45), view, mir, act.kind === 'load' ? -1 : 1, t, carrying);
        break;
      case 'till':
      case 'clear':
        drawPuffs(ctx, T, view, mir, P, t, time, act.kind === 'clear' ? LEAF : SOIL);
        break;
      case 'plant':
        drawSeeds(ctx, T, view, P, t, time);
        break;
      default:
        break;
    }
  }

  // ---- status LED
  const [lx, ly] = P(T.led[view]);
  const st = robot.state;
  let led = LED.green;
  if (st === 'paused') led = LED.off;
  else if (st === 'flat') led = ((time * 4) | 0) % 2 ? LED.red : '#5a2020';
  else if (st === 'returning') led = LED.amber;
  else if (st === 'charging') led = ((time * 1.5) | 0) % 2 ? LED.green : '#2f7a3a';
  else if (st === 'working' || act) led = Math.sin(time * 8) > 0 ? LED.cyan : '#3fa8b8';
  px(ctx, lx, ly, led, 1, 1);

  // ---- battery bar
  const cap = robot.capacity > 0 ? robot.capacity : 1;
  const ratio = Math.max(0, Math.min(1, (robot.battery ?? cap) / cap));
  if (ratio < 0.5 || st === 'charging' || st === 'flat') {
    const bw = 10;
    const bx = sx - 5;
    const by = oy - 4 - (upg.range ? 1 : 0);
    px(ctx, bx - 1, by - 1, '#14121a', bw + 2, 4);
    px(ctx, bx, by, '#3a3640', bw, 2);
    const col = ratio < 0.2 ? LED.red : ratio < 0.5 ? LED.amber : LED.green;
    const fill = Math.max(st === 'flat' ? 0 : 1, Math.round(ratio * bw));
    if (!(st === 'flat' && ((time * 4) | 0) % 2)) px(ctx, bx, by, col, fill, 2);
    if (st === 'flat' && ((time * 4) | 0) % 2) px(ctx, bx, by, LED.red, 1, 2);
    if (st === 'charging' && fill < bw && ((time * 3) | 0) % 2) px(ctx, bx + fill, by, '#d8ffe0', 1, 2);
    px(ctx, bx + bw, by, '#8a8494', 1, 2); // terminal nub
  }
}

// ------------------------------------------------------------------ effect helpers
function drawWaterSpray(ctx, [nx, ny], dx, dy, t, time) {
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * 0.85;
  for (let k = 0; k < 7; k++) {
    const u = (time * 2.2 + k / 7) % 1; // droplet travel 0..1
    const spread = ((k * 5) % 7) / 6 - 0.5;
    const dist = 2 + u * 9;
    const lift = Math.sin(Math.PI * u) * 3;
    let x;
    let y;
    if (dy !== 0) {
      x = nx + spread * 6 * u;
      y = ny + dy * dist - (dy > 0 ? lift * 0.3 : lift);
    } else {
      x = nx + dx * dist;
      y = ny - lift + spread * 3 * u;
    }
    px(ctx, x, y, WATER[u < 0.3 ? 3 : u < 0.7 ? 2 : 1], 1, 1);
  }
  // splash ring at the far end
  if (((time * 6) | 0) % 2) {
    const ex = nx + dx * 11;
    const ey = ny + (dy !== 0 ? dy * 11 : 3);
    px(ctx, ex - 1, ey, WATER[2], 1, 1);
    px(ctx, ex + 1, ey, WATER[2], 1, 1);
  }
  ctx.globalAlpha = prev;
  void t;
}

/** Harvest robot arm: rests raised, reaches forward-down while harvesting (reach = sin(pi*t)). */
function drawArm(ctx, T, view, mir, P, act, time) {
  const reach = act?.kind === 'harvest' ? Math.sin(Math.PI * Math.max(0, Math.min(1, act.t))) : 0;
  const [sx0, sy0] = P(T.shoulder[view]);
  let ex;
  let ey;
  let cx;
  let cy;
  if (view === 'side') {
    const f = mir ? 1 : -1; // forward
    ex = sx0 + f * (1 + Math.round(reach * 2));
    ey = sy0 - 5 + Math.round(reach * 4);
    cx = ex + f * (2 + Math.round(reach * 2));
    cy = ey + 2 + Math.round(reach * 6);
  } else if (view === 'front') {
    const s = mir ? -1 : 1;
    ex = sx0 + s * 2;
    ey = sy0 - 5 + Math.round(reach * 6);
    cx = ex - s * Math.round(reach * 3);
    cy = ey - 2 + Math.round(reach * 9);
  } else {
    const s = mir ? 1 : -1;
    ex = sx0 + s * 2;
    ey = sy0 - 5 + Math.round(reach * 2);
    cx = ex;
    cy = ey - 2 + Math.round(reach * 2);
  }
  line(ctx, sx0, sy0, ex, ey, METAL[2], METAL[0]);
  line(ctx, ex, ey, cx, cy, METAL[2], METAL[0]);
  px(ctx, sx0 - 1, sy0 - 1, METAL[1], 2, 2);
  px(ctx, sx0 - 1, sy0 - 1, METAL[3], 1, 1);
  px(ctx, ex, ey, METAL[1], 1, 1);
  // claw (opens/closes)
  const open = reach > 0.2 && reach < 0.9 && ((time * 6) | 0) % 2 ? 1 : 0;
  px(ctx, cx - 1 - open, cy, TEAL[1], 1, 2);
  px(ctx, cx + 1 + open, cy, TEAL[1], 1, 2);
  px(ctx, cx - 1, cy - 1, TEAL[2], 3, 1);
  if (reach > 0.6) {
    // a leaf puff and a picked crop at the claw
    for (let k = 0; k < 3; k++) {
      const a = time * 7 + k * 2.1;
      px(ctx, cx + Math.round(Math.cos(a) * 3), cy + 2 + Math.round(Math.sin(a) * 1.5), LEAF[k], 1, 1);
    }
    px(ctx, cx, cy + 1, PRODUCE[0], 1, 1);
  }
}

function line(ctx, x0, y0, x1, y1, col, edge) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    px(ctx, x0 + 1, y0 + 1, edge, 1, 1);
    px(ctx, x0, y0, col, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function miniCrate(ctx, x, y, w) {
  px(ctx, x, y, '#c9a26a', w, 4);
  px(ctx, x, y, '#e2c08a', w, 1);
  px(ctx, x, y + 2, TEAL[2], w, 1);
  px(ctx, x + w - 1, y + 1, '#8a6a3e', 1, 3);
  px(ctx, x, y + 3, '#7a5a32', w, 1);
}

/** An item pip arcing out of (dir = 1) or into (dir = -1) the robot. */
function drawLoadPip(ctx, sx, sy, view, mir, dir, t, carrying) {
  const out = view === 'side' ? (mir ? -1 : 1) : 0; // load/unload toward the back
  const u = dir > 0 ? t : 1 - t;
  const x = Math.round(sx + (view === 'side' ? out * (3 + u * 8) : (u - 0.5) * 6));
  const y = Math.round(sy - Math.sin(Math.PI * u) * 4 + (view === 'front' ? u * 6 : view === 'back' ? -u * 3 : u * 3));
  const c = PRODUCE[(carrying + ((t * 3) | 0)) % PRODUCE.length];
  px(ctx, x, y, c, 2, 2);
  px(ctx, x + 1, y + 1, 'rgba(0,0,0,0.33)', 1, 1);
  px(ctx, x, y, 'rgba(255,255,255,0.55)', 1, 1);
}

function drawPuffs(ctx, T, view, mir, P, t, time, ramp) {
  const [bx, by] = P(T.plough?.[view] || T.led[view]);
  const back = view === 'side' ? (mir ? -1 : 1) : 0;
  for (let k = 0; k < 6; k++) {
    const u = (time * 1.8 + k / 6) % 1;
    const x = bx + back * (1 + u * 5) + Math.round(Math.sin(k * 2.3 + time * 3) * 2);
    const y = by - u * 4 + (view === 'front' ? 1 : 0);
    px(ctx, x, y, ramp[(k + ((time * 4) | 0)) % ramp.length], u < 0.5 ? 2 : 1, 1);
  }
  void t;
}

function drawSeeds(ctx, T, view, P, t, time) {
  const [bx, by] = P(T.plough?.[view] || T.led[view]);
  for (let k = 0; k < 3; k++) {
    const u = (time * 2.5 + k / 3) % 1;
    px(ctx, bx - 2 + k * 2, by - 5 + u * 5, SEED[k % 3], 1, 1);
  }
  // a green sprout blinks where it lands
  if (t > 0.6) px(ctx, bx, by, LEAF[2], 1, 1), px(ctx, bx - 1, by - 1, LEAF[1], 1, 1);
}

/** Every robot type id drawRobot knows (for showcases and tests). */
export const ROBOT_TYPES = Object.keys(TYPES);

// =================================================================== T4 drones
// Drones are flying robots: x/y is the GROUND point under them (shadow), the body is drawn alt*16 px higher.
// drawRobot() draws shadow + body; the play scene can split them: drawDroneShadow() in the normal pass and
// drawDroneOver() after the map, so drones pass over trees and roofs.
const ROTOR = ['#eef2f6', '#d4dce4', '#b8c0ca', '#8c949e'];
const FERT = ['#a88a58', '#d8c8a0', '#f0e8d0'];
const NET = ['#3e4a32', '#5a6a4a', '#7a8a5e'];
const CAM = ['#1c1e24', '#2a2e36', '#4a505a'];

/** A metal arm from (x0, y0) to (x1, y1), one pixel thick with a darker underside. */
function arm(ctx, x0, y0, x1, y1) {
  line(ctx, x0, y0, x1, y1, METAL[1], METAL[0]);
}

/** Motor pod under a rotor hub (static part; the rotor itself is drawn live). */
function motorPod(ctx, x, y, motor) {
  px(ctx, x - 1, y, METAL[0], 3, 2);
  px(ctx, x - 1, y, METAL[1], 3, 1);
  if (motor) px(ctx, x - 1, y + 1, ORANGE[1], 3, 1);
}

function skids(ctx, x0, x1, y, legY) {
  px(ctx, x0 + 1, legY, METAL[1], 1, y - legY);
  px(ctx, x1 - 2, legY, METAL[1], 1, y - legY);
  px(ctx, x0, y, METAL[2], x1 - x0, 1);
  px(ctx, x0, y, METAL[3], 2, 1);
}

// Each drone: W×H design box, ay = design row that sits on the ground when landed (skid line),
// rotors[view] = hub points, led/belly/tank/... hotspots per view. view: front | back | side (right = mirrored side).
const DRONES = {
  crop_drone: {
    W: 24, H: 16, ay: 15, shadow: { rx: 9, ry: 3 },
    rotors: { front: [[3, 8, 4], [20, 8, 4], [5, 4, 3], [18, 4, 3]], back: [[3, 4, 3], [20, 4, 3], [5, 8, 4], [18, 8, 4]], side: [[3, 6, 4], [20, 6, 4]] },
    led: { front: [11, 7], back: [12, 6], side: [7, 7] },
    belly: { front: [12, 13], back: [12, 13], side: [11, 13] },
    tank: { front: [9, 2, 6, 3], back: [9, 2, 6, 3], side: [9, 2, 7, 3] },
    draw(ctx, view, upg) {
      const side = view === 'side';
      const rot = this.rotors[view];
      for (const [x, y] of rot) arm(ctx, 12, 7, x, y + 1);
      for (const [x, y] of rot) motorPod(ctx, x, y + 1, upg.motor);
      // tank (fill drawn live) + body
      px(ctx, 9, 1, METAL[2], side ? 7 : 6, 1);
      px(ctx, 8, 2, METAL[1], 1, 3), px(ctx, side ? 16 : 15, 2, METAL[1], 1, 3);
      px(ctx, 9, 2, '#2a2a24', side ? 7 : 6, 3);
      shellBox(ctx, side ? 6 : 7, 5, side ? 12 : 10, 6);
      px(ctx, side ? 7 : 8, 8, TEAL[2], side ? 10 : 8, 1), px(ctx, side ? 7 : 8, 9, TEAL[1], side ? 10 : 8, 1);
      if (view === 'front') px(ctx, 10, 6, GLASS, 4, 1), px(ctx, 10, 6, EYE, 1, 1);
      if (side) px(ctx, 6, 6, GLASS, 2, 2), px(ctx, 6, 6, EYE, 1, 1);
      // sprayer bar: full width facing us, end-on from the side
      if (side) {
        px(ctx, 10, 11, METAL[1], 1, 2), px(ctx, 14, 11, METAL[1], 1, 2);
        px(ctx, 9, 13, METAL[2], 7, 1);
        px(ctx, 10, 14, METAL[3], 1, 1), px(ctx, 14, 14, METAL[3], 1, 1);
      } else {
        px(ctx, 9, 11, METAL[1], 1, 2), px(ctx, 14, 11, METAL[1], 1, 2);
        px(ctx, 1, 13, METAL[1], 22, 1);
        px(ctx, 1, 13, METAL[2], 22, 1);
        for (let x = 2; x < 23; x += 4) px(ctx, x, 14, METAL[3], 1, 1);
      }
      skids(ctx, side ? 7 : 8, side ? 18 : 17, 15, 11);
      if (upg.battery) batteryPack(ctx, side ? 15 : 16, 6, 3, 3);
      if (upg.range) antenna(ctx, side ? 8 : 9, -3, 4);
    },
  },
  survey_drone: {
    W: 18, H: 14, ay: 13, shadow: { rx: 7, ry: 2 },
    rotors: { front: [[2, 7, 3], [15, 7, 3], [4, 3, 2], [13, 3, 2]], back: [[2, 3, 2], [15, 3, 2], [4, 7, 3], [13, 7, 3]], side: [[2, 5, 3], [15, 5, 3]] },
    led: { front: [8, 5], back: [9, 5], side: [6, 5] },
    cam: { front: [9, 11], back: [9, 10], side: [5, 11] },
    draw(ctx, view, upg) {
      const side = view === 'side';
      const rot = this.rotors[view];
      for (const [x, y] of rot) arm(ctx, 9, 6, x, y + 1);
      for (const [x, y] of rot) motorPod(ctx, x, y + 1, upg.motor);
      // slim fuselage
      shellBox(ctx, side ? 5 : 6, 4, side ? 9 : 6, 5);
      px(ctx, side ? 6 : 7, 7, TEAL[2], side ? 7 : 4, 1);
      if (side) px(ctx, 13, 5, TEAL[1], 2, 1); // tail fin
      // camera gimbal
      const [cx, cy] = this.cam[view];
      px(ctx, cx - 1, cy - 2, METAL[1], 2, 1);
      if (view === 'back') {
        px(ctx, cx - 2, cy - 1, CAM[1], 3, 2);
      } else {
        px(ctx, cx - 2, cy - 1, CAM[1], 3, 3);
        px(ctx, cx - 2, cy - 1, CAM[2], 3, 1);
        px(ctx, side ? cx - 2 : cx - 1, cy, EYE, 1, 1);
      }
      skids(ctx, side ? 5 : 5, side ? 14 : 14, 13, 9);
      if (upg.battery) batteryPack(ctx, side ? 9 : 11, 2, 3, 2);
      if (upg.range) antenna(ctx, side ? 12 : 8, -2, 4);
    },
  },
  delivery_drone: {
    W: 20, H: 18, ay: 13, shadow: { rx: 8, ry: 2 },
    rotors: { front: [[2, 7, 3], [17, 7, 3], [4, 3, 3], [15, 3, 3]], back: [[2, 3, 3], [17, 3, 3], [4, 7, 3], [15, 7, 3]], side: [[2, 5, 3], [17, 5, 3]] },
    led: { front: [9, 5], back: [10, 5], side: [6, 5] },
    clamp: { front: [10, 11], back: [10, 11], side: [10, 11] },
    draw(ctx, view, upg) {
      const side = view === 'side';
      const rot = this.rotors[view];
      for (const [x, y] of rot) arm(ctx, 10, 6, x, y + 1);
      for (const [x, y] of rot) motorPod(ctx, x, y + 1, upg.motor);
      shellBox(ctx, side ? 5 : 6, 3, side ? 11 : 8, 7);
      px(ctx, side ? 6 : 7, 6, TEAL[2], side ? 9 : 6, 2);
      px(ctx, side ? 6 : 7, 7, TEAL[1], side ? 9 : 6, 1);
      if (view === 'front') px(ctx, 8, 4, GLASS, 4, 1), px(ctx, 8, 4, EYE, 1, 1);
      if (side) px(ctx, 5, 4, GLASS, 2, 2), px(ctx, 5, 4, EYE, 1, 1);
      // parcel clamp jaws
      px(ctx, 7, 10, METAL[1], 1, 2), px(ctx, 12, 10, METAL[1], 1, 2);
      px(ctx, 7, 10, METAL[2], 6, 1);
      skids(ctx, side ? 5 : 5, side ? 16 : 16, 13, 10);
      if (upg.battery) batteryPack(ctx, side ? 13 : 14, 1, 3, 2);
      if (upg.range) antenna(ctx, side ? 7 : 10, -3, 4);
    },
  },
  explore_drone: {
    W: 28, H: 17, ay: 16, shadow: { rx: 11, ry: 3 },
    rotors: { front: [[3, 9, 5], [24, 9, 5], [6, 4, 4], [21, 4, 4]], back: [[3, 4, 4], [24, 4, 4], [6, 9, 5], [21, 9, 5]], side: [[3, 7, 5], [24, 7, 5]] },
    led: { front: [13, 7], back: [14, 7], side: [9, 7] },
    pod: { front: [14, 13], back: [14, 13], side: [14, 13] },
    draw(ctx, view, upg) {
      const side = view === 'side';
      const rot = this.rotors[view];
      for (const [x, y] of rot) arm(ctx, 14, 7, x, y + 1);
      for (const [x, y] of rot) {
        motorPod(ctx, x, y + 1, upg.motor);
        px(ctx, x, y + 3, METAL[0], 1, 1); // long-range arm strut
      }
      shellBox(ctx, side ? 7 : 9, 4, side ? 15 : 11, 8);
      // solar strip on the back + teal band
      px(ctx, side ? 9 : 11, 5, CELL_DRONE[1], side ? 10 : 7, 2);
      px(ctx, side ? 9 : 11, 5, CELL_DRONE[2], side ? 10 : 7, 1);
      px(ctx, side ? 8 : 10, 9, TEAL[1], side ? 13 : 9, 1);
      if (view === 'front') px(ctx, 12, 7, GLASS, 4, 1), px(ctx, 12, 7, EYE, 1, 1), px(ctx, 15, 7, EYE, 1, 1);
      if (side) px(ctx, 7, 6, GLASS, 2, 3), px(ctx, 7, 6, EYE, 1, 1);
      // tall antenna always (long range); the range upgrade adds a second
      antenna(ctx, side ? 19 : 17, -2, 6);
      if (upg.range) antenna(ctx, side ? 11 : 10, -1, 5);
      skids(ctx, side ? 8 : 9, side ? 22 : 20, 16, 12);
      if (upg.battery) batteryPack(ctx, side ? 18 : 20, 9, 3, 3);
    },
  },
};
const CELL_DRONE = ['#1c3060', '#2e4a86', '#3f5f9e'];

const droneCache = new Map();
function droneCanvas(type, dir, upg) {
  const key = `drone|${type}|${dir}|${upgKey(upg)}`;
  let c = droneCache.get(key);
  if (c) return c;
  const D = DRONES[type];
  if (dir === 'right') c = mirror(droneCanvas(type, 'left', upg));
  else {
    const view = VIEW_OF[dir] || 'front';
    // 4px headroom for antennas above the design box
    c = paint(D.W + 2, D.H + 6, (ctx) => {
      ctx.translate(1, 5);
      D.draw(ctx, view, upg || {});
    });
    selOutline(c);
  }
  droneCache.set(key, c);
  return c;
}


Object.assign(ROBOT_SHADOW, Object.fromEntries(Object.entries(DRONES).map(([k, d]) => [k, d.shadow])));

/** Every drone type id (for showcases and tests). */
export const DRONE_TYPES = Object.keys(DRONES);

export function isDroneType(type) {
  return !!DRONES[type];
}

/** Ground shadow under a drone: shrinks and fades with altitude. */
export function drawDroneShadow(ctx, robot, sx, sy) {
  const D = DRONES[robot?.type];
  if (!D || robot.away) return;
  const alt = Math.max(0, Math.min(1, robot.alt || 0));
  const rx = D.shadow.rx * (1 - 0.35 * alt);
  const ry = Math.max(1, D.shadow.ry * (1 - 0.3 * alt));
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * (0.24 * (1 - 0.45 * alt));
  ctx.fillStyle = '#140a1e';
  const cx = Math.round(sx);
  const cy = Math.round(sy);
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    if (w > 0) ctx.fillRect(cx - w, cy + y, w * 2, 1);
  }
  ctx.globalAlpha = prev;
}

/** One rotor: blurred disc while flying, slow two-blade turn when idling on the pad, still when off. */
function drawRotor(ctx, x, y, r, mode, time, seed) {
  if (mode === 'spin') {
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * 0.45;
    const ry = Math.max(1, Math.round(r * 0.45));
    for (let j = -ry; j <= ry; j++) {
      const w = Math.round(r * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.5))));
      px(ctx, x - w, y + j, j < 0 ? ROTOR[0] : ROTOR[1], w * 2 + 1, 1);
    }
    ctx.globalAlpha = prev * 0.8;
    const a = time * 37 + seed * 1.7;
    for (const s of [1, -1]) px(ctx, x + Math.round(Math.cos(a) * r * s), y + Math.round(Math.sin(a) * ry * s), ROTOR[3], 1, 1);
    ctx.globalAlpha = prev;
  } else {
    const a = mode === 'slow' ? time * 5 + seed : seed * 0.8;
    const ry = 0.45;
    for (let k = 1; k <= r; k++) {
      for (const s of [1, -1]) px(ctx, x + Math.round(Math.cos(a) * k * s), y + Math.round(Math.sin(a) * k * ry * s), k === r ? ROTOR[3] : ROTOR[2], 1, 1);
    }
  }
  px(ctx, x, y, METAL[2], 1, 1);
}

/**
 * Draw a drone body (no ground shadow). sx, sy = the ground point on screen; the body floats alt*16 px above.
 * Reads type, dir, alt, away, state, action {kind, t}, battery, capacity, carrying, upgrades.
 */
export function drawDroneOver(ctx, robot, sx, sy, time = 0) {
  const D = DRONES[robot?.type];
  if (!D || robot.away) return;
  sx = Math.round(sx);
  sy = Math.round(sy);
  const dir = VIEW_OF[robot.dir] ? robot.dir : 'down';
  const view = VIEW_OF[dir];
  const mir = dir === 'right';
  const upg = robot.upgrades || {};
  const alt = Math.max(0, Math.min(1, robot.alt || 0));
  const lift = Math.round(alt * 16) + (alt > 0.5 && Math.sin(time * 3.1 + (robot.id?.length || 0)) > 0.4 ? 1 : 0);
  const ox = sx - Math.floor(D.W / 2);
  const oy = sy - D.ay - lift;
  const P = (pt) => [ox + (mir ? D.W - 1 - pt[0] : pt[0]), oy + pt[1]];
  const st = robot.state;
  const act = robot.action;
  const carrying = Math.max(0, robot.carrying | 0);

  // parcel / cargo hang below the body, drawn before it
  if (robot.type === 'delivery_drone' && carrying > 0) {
    const [cx, cy] = P(D.clamp[view]);
    const swing = alt > 0.2 ? Math.round(Math.sin(time * 2.4)) : 0;
    const bx = cx - 3 + swing;
    px(ctx, cx - 1, cy, METAL[0], 1, 2), px(ctx, cx + 1, cy, METAL[0], 1, 2);
    px(ctx, bx, cy + 2, '#c9a26a', 6, 5);
    px(ctx, bx, cy + 2, '#e2c08a', 6, 1);
    px(ctx, bx + 5, cy + 3, '#8a6a3e', 1, 4);
    px(ctx, bx + 2, cy + 2, '#8a6a3e', 1, 5); // tape
    px(ctx, bx, cy + 4, '#8a6a3e', 6, 1);
    px(ctx, bx, cy + 6, '#7a5a32', 6, 1);
  }
  if (robot.type === 'explore_drone' && carrying > 0) {
    const [cx, cy] = P(D.pod[view]);
    const n = Math.min(3, 1 + Math.floor(carrying / 14));
    px(ctx, cx - 3, cy, NET[1], 7, 2 + n);
    px(ctx, cx - 3, cy, NET[2], 7, 1);
    for (let i = 0; i < n * 2; i++) px(ctx, cx - 2 + ((i * 3) % 6), cy + 1 + (i % n), PRODUCE[(i + carrying) % PRODUCE.length], 1, 1);
    px(ctx, cx - 3, cy + 1 + n, NET[0], 7, 1);
  }

  const dcv = droneCanvas(robot.type, dir, upg);
  ctx.drawImage(dcv, ox - 1, oy - 5);
  drawWearMarks(ctx, dcv, ox - 1, oy - 5, robot.cond, time, seedOf(robot.id));

  // fertilizer tank level
  if (robot.type === 'crop_drone') {
    const t0 = D.tank[view];
    const x = mir ? D.W - t0[0] - t0[2] : t0[0];
    const ratio = Math.max(0, Math.min(1, carrying / (ROBOTS.crop_drone?.hopper || 99)));
    const fill = Math.round(ratio * t0[3]);
    if (fill > 0) {
      px(ctx, ox + x, oy + t0[1] + t0[3] - fill, FERT[1], t0[2], fill);
      px(ctx, ox + x, oy + t0[1] + t0[3] - fill, FERT[2], t0[2], 1);
      if (fill > 1) px(ctx, ox + x + 1, oy + t0[1] + t0[3] - 1, FERT[0], 1, 1);
    }
  }

  // rotors
  const mode = alt > 0.02 ? 'spin' : ['charging', 'working', 'moving', 'returning'].includes(st) ? 'slow' : 'still';
  D.rotors[view].forEach(([rx0, ry0, r], i) => {
    const [x, y] = P([rx0, ry0]);
    drawRotor(ctx, x, y, r, mode, time, i);
  });

  // ---- action effects
  if (act) {
    const t = Math.max(0, Math.min(1, act.t || 0));
    if (act.kind === 'spread' && D.belly) {
      const [bx, by] = P(D.belly[view]);
      const span = view === 'side' ? 3 : 10;
      for (let k = 0; k < 10; k++) {
        const u = (time * 2 + k / 10) % 1;
        const x = bx + Math.round(((k * 7) % 11) / 10 * span * 2 - span);
        const y = by + Math.round(u * Math.max(2, sy - by));
        px(ctx, x, y, FERT[k % 3], 1, 1);
      }
      if (((time * 6) | 0) % 2) px(ctx, sx - 2, sy - 1, FERT[2], 1, 1), px(ctx, sx + 2, sy, FERT[1], 1, 1);
    } else if (act.kind === 'scan' && D.cam) {
      const [cx, cy] = P(D.cam[view]);
      const prev = ctx.globalAlpha;
      const h = Math.max(3, sy - cy);
      const sweep = Math.round(Math.sin(time * 2) * 3);
      ctx.globalAlpha = prev * 0.16;
      for (let j = 1; j <= h; j++) {
        const w = Math.round(1 + (j / h) * 9);
        px(ctx, cx - w + Math.round((sweep * j) / h), cy + j, EYE, w * 2 + 1, 1);
      }
      ctx.globalAlpha = prev * 0.55;
      const sj = 1 + (((time * 1.6) % 1) * (h - 1)) | 0;
      const sw = Math.round(1 + (sj / h) * 9);
      px(ctx, cx - sw + Math.round((sweep * sj) / h), cy + sj, '#d0fcff', sw * 2 + 1, 1);
      ctx.globalAlpha = prev;
      // target ring on the ground
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + time;
        px(ctx, sx + sweep + Math.round(Math.cos(a) * 7), sy + Math.round(Math.sin(a) * 2), k % 2 ? EYE : '#3fa8b8', 1, 1);
      }
    } else if ((act.kind === 'land' || act.kind === 'takeoff') && alt < 0.6) {
      const n = 8;
      for (let k = 0; k < n; k++) {
        const u = (time * 1.4 + k / n) % 1;
        const a = (k / n) * Math.PI * 2;
        const rr = 3 + u * 8 * (1 - alt);
        px(ctx, sx + Math.round(Math.cos(a) * rr), sy + Math.round(Math.sin(a) * rr * 0.35), u < 0.5 ? '#d8cdb4' : '#b0a68c', 1, 1);
      }
    }
    void t;
  }

  // ---- status LED (same rules as robots)
  const [lx, ly] = P(D.led[view]);
  let led = LED.green;
  if (st === 'paused') led = LED.off;
  else if (st === 'flat') led = ((time * 4) | 0) % 2 ? LED.red : '#5a2020';
  else if (st === 'returning') led = LED.amber;
  else if (st === 'charging') led = ((time * 1.5) | 0) % 2 ? LED.green : '#2f7a3a';
  else if (st === 'working' || act) led = Math.sin(time * 8) > 0 ? LED.cyan : '#3fa8b8';
  px(ctx, lx, ly, led, 1, 1);
  // navigation lights blink while airborne (red left, green right)
  if (alt > 0.05 && ((time * 2) | 0) % 2) {
    const rot = D.rotors[view];
    const [ax0, ay0] = P([rot[0][0], rot[0][1]]);
    const [ax1, ay1] = P([rot[1][0], rot[1][1]]);
    px(ctx, ax0, ay0 + 2, mir ? '#5ad06a' : '#e0483a', 1, 1);
    px(ctx, ax1, ay1 + 2, mir ? '#e0483a' : '#5ad06a', 1, 1);
  }

  // ---- battery bar
  const cap = robot.capacity > 0 ? robot.capacity : 1;
  const ratio = Math.max(0, Math.min(1, (robot.battery ?? cap) / cap));
  if (ratio < 0.5 || st === 'charging' || st === 'flat') {
    const bw = 10;
    const bx = sx - 5;
    const by = oy - 4 - (upg.range || robot.type === 'explore_drone' ? 3 : 0);
    px(ctx, bx - 1, by - 1, '#14121a', bw + 2, 4);
    px(ctx, bx, by, '#3a3640', bw, 2);
    const col = ratio < 0.2 ? LED.red : ratio < 0.5 ? LED.amber : LED.green;
    const fill = Math.max(st === 'flat' ? 0 : 1, Math.round(ratio * bw));
    if (!(st === 'flat' && ((time * 4) | 0) % 2)) px(ctx, bx, by, col, fill, 2);
    if (st === 'flat' && ((time * 4) | 0) % 2) px(ctx, bx, by, LED.red, 1, 2);
    if (st === 'charging' && fill < bw && ((time * 3) | 0) % 2) px(ctx, bx + fill, by, '#d8ffe0', 1, 2);
    px(ctx, bx + bw, by, '#8a8494', 1, 2);
  }
}

/** A buried cache marked by the inspection drone: dirt mound, stake with a fluttering flag, glint. sx, sy = tile centre. */
export function drawCacheMarker(ctx, sx, sy, time = 0) {
  sx = Math.round(sx);
  sy = Math.round(sy);
  // dug-up mound
  px(ctx, sx - 3, sy + 2, SOIL[1], 7, 2);
  px(ctx, sx - 2, sy + 1, SOIL[2], 5, 1);
  px(ctx, sx - 3, sy + 3, SOIL[0], 7, 1);
  px(ctx, sx + 2, sy + 1, SOIL[0], 1, 1);
  // stake
  px(ctx, sx, sy - 7, '#b08458', 1, 9);
  px(ctx, sx + 1, sy - 7, '#7a5636', 1, 9);
  // flag (teal with an orange stripe), flutters
  const f = ((time * 5) | 0) % 3;
  const rows = [[4, 0], [5, f === 1 ? 1 : 0], [4, f === 2 ? 1 : 0]];
  rows.forEach(([w, off], j) => {
    px(ctx, sx + 2, sy - 7 + j, j === 1 ? ORANGE[1] : TEAL[2], w - off, 1);
  });
  px(ctx, sx + 2, sy - 7, TEAL[3], 2, 1);
  // sparkle cycles above the mound
  const k = ((time * 3) | 0) % 4;
  if (k < 2) {
    const gx = sx - 3 + (k ? 1 : 0);
    const gy = sy - 2 - k;
    px(ctx, gx, gy - 1, '#ffffff', 1, 3);
    px(ctx, gx - 1, gy, '#ffffff', 3, 1);
    px(ctx, gx, gy, LIGHT, 1, 1);
  } else if (k === 2) px(ctx, sx - 2, sy - 3, LIGHT, 1, 1);
}
