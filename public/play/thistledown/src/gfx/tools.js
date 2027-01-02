// Tool-use animation: the held tool swung around the player's hand.
// drawToolSwing(ctx, toolId, dir, progress 0..1, feetX, feetY) — screen-space feet position (same as the
// character's draw anchor). Draw it after the player so the tool reads in front.
import { paint, selOutline } from './pixel.js';
import { getItem } from '../data/items.js';
import { WEAPONS } from '../data/mines.js';
import { drawWeaponSwing } from './combat.js';

const cache = new Map();

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

const STEEL = ['#4e545e', '#7c848e', '#aeb6c0', '#e4e9ee'];
const COPPER = ['#6a3a22', '#a8602e', '#d8904c', '#f4c48a'];
const WOOD = ['#553420', '#8a5a34', '#b07a4c'];
// M5 upgraded tool heads (tier 2 iron, tier 3 gold; tier 1 stays COPPER, tier 0 STEEL)
const IRON = ['#2e343e', '#5c6672', '#98a4b2', '#e2ecf4'];
const GOLD = ['#7a5410', '#c8961a', '#f0c840', '#fff4b0'];

// Tool sprites point straight up; the hand grips at PIVOT (bottom-centre of the handle).
const W = 12;
const H = 18;
const PIVOT_X = 6;
const PIVOT_Y = 15;

function shaft(ctx, top) {
  px(ctx, 5, top, WOOD[1], 2, 17 - top);
  px(ctx, 5, top, WOOD[2], 1, 17 - top);
}

const SHAPES = {
  hoe(ctx, m) {
    shaft(ctx, 3);
    px(ctx, 5, 1, m[1], 2, 3);
    px(ctx, 7, 1, m[2], 4, 2); // blade faces forward (right)
    px(ctx, 7, 1, m[3], 4, 1);
    px(ctx, 10, 3, m[1], 1, 1);
  },
  axe(ctx, m) {
    shaft(ctx, 2);
    px(ctx, 6, 1, m[1], 3, 5);
    px(ctx, 9, 0, m[2], 2, 7);
    px(ctx, 10, 0, m[3], 1, 7);
    px(ctx, 3, 2, m[1], 2, 3);
  },
  pickaxe(ctx, m) {
    shaft(ctx, 3);
    px(ctx, 1, 3, m[1], 1, 2);
    px(ctx, 2, 2, m[1], 2, 1);
    px(ctx, 4, 1, m[2], 4, 2);
    px(ctx, 8, 2, m[2], 2, 1);
    px(ctx, 10, 3, m[1], 1, 2);
    px(ctx, 4, 1, m[3], 4, 1);
  },
  scythe(ctx, m) {
    shaft(ctx, 2);
    px(ctx, 6, 9, WOOD[2], 2, 1); // grip peg
    px(ctx, 6, 1, m[2], 5, 1); // long blade curling forward
    px(ctx, 6, 2, m[1], 5, 1);
    px(ctx, 10, 3, m[1], 1, 2);
    px(ctx, 11, 4, m[0], 1, 2);
    px(ctx, 6, 0, m[3], 4, 1);
  },
  watering_can(ctx, m) {
    px(ctx, 2, 8, m[1], 7, 7);
    px(ctx, 2, 8, m[2], 6, 5);
    px(ctx, 3, 9, m[3], 2, 2);
    px(ctx, 2, 14, m[0], 7, 1);
    px(ctx, 9, 11, m[1], 1, 2); // spout
    px(ctx, 10, 9, m[1], 1, 2);
    px(ctx, 11, 7, m[2], 1, 2);
    px(ctx, 3, 6, m[1], 5, 1); // handle
    px(ctx, 2, 7, m[1], 1, 1);
    px(ctx, 8, 7, m[1], 1, 1);
  },
};

/** M5: 'copper_pickaxe' etc. → 'pickaxe' (upgraded tools share the base tool's shape and arc). */
const baseTool = (toolId) => (SHAPES[toolId] ? toolId : getItem(toolId)?.tool || toolId);

function toolSprite(toolId) {
  const tier = getItem(toolId)?.tier || 0;
  const key = `${toolId}:${tier}`;
  let c = cache.get(key);
  if (c) return c;
  const base = baseTool(toolId);
  const m = base === 'watering_can' && tier < 1 ? ['#2f5a5a', '#3f7f7a', '#5aa39a', '#9ad6c8'] : tier >= 3 ? GOLD : tier >= 2 ? IRON : tier >= 1 ? COPPER : STEEL;
  c = paint(W, H, (ctx) => (SHAPES[base] || SHAPES.hoe)(ctx, m));
  selOutline(c);
  cache.set(key, c);
  return c;
}

// Hand position relative to the feet, per facing.
const HAND = { down: [4, -12], up: [-4, -15], left: [-4, -12], right: [4, -12] };

// Arcs in degrees (0 = tool pointing up, clockwise positive). Chop: raise behind, strike forward.
const CHOP = { right: [-60, 110], left: [60, -110], down: [-20, 170], up: [20, -15] };
const SWEEP = { right: [-30, 160], left: [30, -160], down: [-80, -280], up: [80, -80] };

const DEG = Math.PI / 180;
const ease = (t) => (t < 0.3 ? -0.12 * Math.sin((t / 0.3) * Math.PI) : 1 - Math.pow(1 - (t - 0.3) / 0.7, 3)); // tiny wind-up, fast strike
const quant = (a) => Math.round(a / 15) * 15; // 15° steps keep the pixels from shimmering

function blit(ctx, sprite, x, y, deg, flip, alpha) {
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(quant(deg) * DEG);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sprite, -PIVOT_X, -PIVOT_Y);
  ctx.restore();
}

// ------------------------------------------------------------------ M4 farm tools
// Fishing rod: progress 0..0.6 is the cast (wind back over the shoulder, flick forward, overshoot), 0.6..1
// settles into the hold pose; progress 1 is the steady hold (keep it there while the line is out).
// opts.bend 0..1 curves the rod tip toward the line while a fish pulls.
const ROD_LEN = 22;
const ROD_HOLD = { right: 55, left: -55, down: 160, up: 8 };
const ROD_BACK = { right: -75, left: 75, down: -15, up: 150 };
const ROD_SIGN = { right: 1, left: -1, down: 1, up: -1 };

function rodAngle(dir, p) {
  const hold = ROD_HOLD[dir] ?? ROD_HOLD.down;
  const back = ROD_BACK[dir] ?? ROD_BACK.down;
  const over = hold + (hold - back) * 0.18;
  if (p < 0.3) return hold * 0.3 + (back - hold * 0.3) * Math.sin((p / 0.3) * Math.PI * 0.5);
  if (p < 0.55) return back + (over - back) * (1 - Math.pow(1 - (p - 0.3) / 0.25, 3));
  if (p < 0.8) return over + (hold - over) * ((p - 0.55) / 0.25);
  return hold;
}

function rodPoints(dir, p, feetX, feetY, bend = 0) {
  const [hx, hy] = HAND[dir] || HAND.down;
  const a0 = quant(rodAngle(dir, p));
  const sign = ROD_SIGN[dir] ?? 1;
  const b = Math.max(0, Math.min(1, Number(bend) || 0));
  const pts = [];
  let x = feetX + hx;
  let y = feetY + hy + 2;
  for (let i = 0; i <= ROD_LEN; i++) {
    pts.push([Math.round(x), Math.round(y)]);
    const a = (a0 + sign * b * 50 * Math.pow(i / ROD_LEN, 2)) * DEG;
    x += Math.sin(a);
    y -= Math.cos(a);
  }
  return pts;
}

/** Screen position of the rod tip (where the line starts) for the same arguments as drawToolSwing. */
export function rodTip(dir, progress, feetX, feetY, bend = 0) {
  const pts = rodPoints(dir, Math.max(0, Math.min(1, progress)), feetX, feetY, bend);
  const [x, y] = pts[pts.length - 1];
  return { x, y };
}

const CORK = ['#a8804a', '#c8a070', '#e8c890'];
const BLANK = ['#3a1e1a', '#5a2e2a', '#8a4a3a'];

function drawRod(ctx, dir, p, fx, fy, opts) {
  const pts = rodPoints(dir, p, fx, fy, opts.bend);
  const ghost = p > 0.32 && p < 0.6;
  if (ghost) {
    const back = rodPoints(dir, Math.max(0, p - 0.08), fx, fy, opts.bend);
    ctx.fillStyle = 'rgba(90,46,42,0.3)';
    for (let i = 6; i < back.length; i++) ctx.fillRect(back[i][0], back[i][1], 1, 1);
  }
  pts.forEach(([x, y], i) => {
    if (i < 4) {
      px(ctx, x, y, CORK[1], 2, 1);
      px(ctx, x, y, CORK[i % 2 ? 2 : 0], 1, 1);
    } else if (i === 4) {
      px(ctx, x - 1, y - 1, STEEL[1], 3, 3); // reel
      px(ctx, x - 1, y - 1, STEEL[3], 1, 1);
      px(ctx, x, y, STEEL[0], 1, 1);
    } else if (i === pts.length - 1) {
      px(ctx, x, y, '#e8e8e8');
    } else {
      if (i < 11) px(ctx, x + 1, y, BLANK[0]);
      px(ctx, x, y, i % 5 === 0 ? BLANK[2] : BLANK[1]); // wraps at the guides
    }
  });
}

// Milk pail: set down under the animal; three squirts fill it.
const PAIL_AT = { right: [9, 0], left: [-9, 0], down: [2, 5], up: [0, -8] };
function drawPail(ctx, dir, p, fx, fy) {
  const [ox, oy] = PAIL_AT[dir] || PAIL_AT.down;
  const bx = Math.round(fx + ox - 4);
  const by = Math.round(fy + oy);
  const top = by - 7;
  for (let y = 0; y < 7; y++) {
    const w = 8 - (y > 4 ? 1 : 0);
    const x0 = bx + (y > 4 ? 0 : 0);
    px(ctx, x0, top + y, STEEL[2], w, 1);
    px(ctx, x0, top + y, STEEL[3], 1, 1);
    px(ctx, x0 + w - 1, top + y, STEEL[1], 1, 1);
  }
  px(ctx, bx, top + 3, STEEL[1], 8, 1); // hoop
  px(ctx, bx, by - 1, STEEL[0], 8, 1);
  const level = Math.min(3, Math.floor(p * 4));
  px(ctx, bx + 1, top, level > 0 ? '#fbfbf6' : STEEL[0], 6, 1); // milk surface
  px(ctx, bx - 1, top - 3, STEEL[0], 1, 3), px(ctx, bx + 8, top - 3, STEEL[0], 1, 3), px(ctx, bx, top - 4, STEEL[0], 8, 1); // bail
  if (p > 0.1 && p < 0.95) {
    const k = (p * 3) % 1;
    const dx = bx + 3 + (Math.floor(p * 3) % 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(dx, Math.round(top - 10 + k * 9), 1, 2);
    if (k > 0.85) ctx.fillRect(dx - 1, top - 1, 3, 1); // splash
  }
}

// Shears: held forward, blades open and close three times, tufts of fleece fly off the tips.
const SHEAR_AT = { right: [7, -10, 1, 0], left: [-7, -10, -1, 0], down: [3, -6, 0, 1], up: [-3, -16, 0, -1] };
function drawShears(ctx, dir, p, fx, fy) {
  const [ox, oy, ux, uy] = SHEAR_AT[dir] || SHEAR_AT.down;
  const x = Math.round(fx + ox);
  const y = Math.round(fy + oy);
  const ph = (p * 3) % 1;
  const open = ph < 0.5 ? 1 : 0;
  const vx = -uy; // perpendicular
  const vy = ux;
  // handles (wood) behind the pivot, spring bow
  for (let i = 1; i <= 3; i++) {
    px(ctx, x - ux * i + vx, y - uy * i + vy, '#8a5a34');
    px(ctx, x - ux * i - vx, y - uy * i - vy, '#b07a4c');
  }
  px(ctx, x - ux * 4, y - uy * 4, STEEL[1]);
  px(ctx, x, y, STEEL[0]); // pivot
  for (let i = 1; i <= 6; i++) {
    const spread = open ? Math.round(i * 0.35) : 0;
    px(ctx, x + ux * i + vx * spread, y + uy * i + vy * spread, STEEL[3]);
    px(ctx, x + ux * i - vx * spread, y + uy * i - vy * spread, STEEL[2]);
  }
  if (ph > 0.5 && ph < 0.9) {
    const k = (ph - 0.5) / 0.4;
    ctx.fillStyle = `rgba(255,250,238,${(1 - k).toFixed(3)})`;
    const tx = x + ux * 7;
    const ty = y + uy * 7;
    ctx.fillRect(Math.round(tx + ux * k * 3 - 1), Math.round(ty - k * 4), 2, 2);
    ctx.fillRect(Math.round(tx + vx * 2 + ux * k * 2), Math.round(ty + vy * 2 - k * 6), 1, 1);
  }
}

const FARM_TOOLS = {
  fishing_rod: drawRod,
  milk_pail: drawPail,
  shears: drawShears,
};

/**
 * Draw the tool mid-use. dir: 'down' | 'up' | 'left' | 'right'. progress 0..1 through the animation.
 * Unknown tools draw a hoe-shaped swing.
 */
export function drawToolSwing(ctx, toolId, dir, progress, feetX, feetY, opts = {}) {
  if (WEAPONS[toolId]) return drawWeaponSwing(ctx, toolId, dir, progress, feetX, feetY); // M5 weapons
  const p = Math.max(0, Math.min(1, progress));
  if (FARM_TOOLS[toolId]) {
    // M4: fishing rod (cast, then hold), milk pail, shears — drawn procedurally, no rotation of sprites
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    FARM_TOOLS[toolId](ctx, dir, p, feetX, feetY, opts);
    ctx.imageSmoothingEnabled = prev;
    return;
  }
  const sprite = toolSprite(toolId);
  const [hx, hy] = HAND[dir] || HAND.down;
  const flip = dir === 'left';
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  if (baseTool(toolId) === 'watering_can') {
    // hold the can out front and tip it; water falls from the spout once tilted
    const tilt = Math.min(1, p / 0.35) * 55;
    const side = flip ? -1 : 1;
    const x = feetX + (dir === 'left' ? -7 : dir === 'right' ? 7 : dir === 'up' ? 0 : 3);
    const y = feetY + (dir === 'up' ? -16 : dir === 'down' ? -4 : -6);
    blit(ctx, sprite, x, y, tilt * side, flip, 1);
    if (p > 0.3) {
      const sx = x + side * 8;
      const sy = y - 4;
      const t = (p - 0.3) / 0.7;
      ctx.fillStyle = '#79b8e8';
      for (let i = 0; i < 6; i++) {
        const k = (t * 3 + i / 6) % 1;
        ctx.fillRect(Math.round(sx + side * (i % 3)), Math.round(sy + k * 12), 1, 2);
      }
      ctx.fillStyle = '#e0f3ff';
      ctx.fillRect(Math.round(sx + side * 2 - 2), Math.round(sy + 12), 4, 1); // splash
    }
    ctx.imageSmoothingEnabled = prevSmooth;
    return;
  }

  const arcs = baseTool(toolId) === 'scythe' ? SWEEP : CHOP;
  const [a0, a1] = arcs[dir] || arcs.down;
  const e = ease(p);
  const ang = a0 + (a1 - a0) * e;
  const x = feetX + hx;
  const y = feetY + hy + (dir === 'up' ? -Math.max(0, e) * 3 : 0);
  // motion ghosts while the tool moves fast
  if (p > 0.32 && p < 0.85) {
    const back = (a1 - a0) * 0.12;
    blit(ctx, sprite, x, y, ang - back * 2, flip, 0.18);
    blit(ctx, sprite, x, y, ang - back, flip, 0.35);
  }
  blit(ctx, sprite, x, y, ang, flip, 1);
  ctx.imageSmoothingEnabled = prevSmooth;
}
