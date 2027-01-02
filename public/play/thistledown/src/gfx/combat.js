// M5 combat effects: weapon swings (sword sweep, dagger stab, hammer smash), hit sparks and floating damage
// numbers. All screen-space; (feetX, feetY) is the character's feet, same anchor as gfx/tools.js.
//   drawWeaponSwing(ctx, weaponId, dir, progress 0..1, feetX, feetY)
//   drawHitSpark(ctx, sx, sy, t 0..1)
//   drawDamageNumber(ctx, sx, sy, n, t 0..1, crit = false, who = 'monster' | 'player')
// The player's swing is routed here from gfx/tools.js drawToolSwing when the "tool" id is a WEAPONS id, so
// player.swing(weaponId, WEAPON_TYPES[type].dur) is all the game code needs.
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';
import { drawText, drawOutlinedText, measure } from './font.js';
import { WEAPONS } from '../data/mines.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const GRIP = ['#3a2416', '#5e3a22', '#8a5a34'];
/** Per weapon: metal ramp [dark, mid, light, shine], guard colour, grip ramp, extra flags. */
export const WEAPON_ART = {
  rusty_blade: { metal: ['#4e3426', '#7c5a44', '#a48a76', '#c8b8a6'], guard: '#5e4434', rust: true },
  copper_dirk: { metal: ['#6a3a22', '#a8602e', '#d8904c', '#f4c48a'], guard: '#7a4a26' },
  copper_sword: { metal: ['#6a3a22', '#a8602e', '#d8904c', '#f4c48a'], guard: '#5e3a22' },
  oak_cudgel: { metal: ['#3e2818', '#6a4428', '#93643c', '#b8864e'], guard: null, club: true },
  iron_dirk: { metal: ['#3a4048', '#6a727e', '#a8b0bc', '#eef2f6'], guard: '#454b56' },
  iron_sword: { metal: ['#3a4048', '#6a727e', '#a8b0bc', '#eef2f6'], guard: '#2a2e36' },
  frost_maul: { metal: ['#2a4662', '#4f7ea8', '#90c4e6', '#e6f8ff'], guard: '#1e3248' },
  ridgeguard_saber: { metal: ['#454b56', '#8a929e', '#c4cad4', '#ffffff'], guard: '#d0a028', curve: true },
  ember_edge: { metal: ['#1e1416', '#3a2622', '#5a3a30', '#f6a040'], guard: '#8a2a1e', ember: true },
  deep_maul: { metal: ['#1c1624', '#3a2e4a', '#5e4c74', '#9a86c0'], guard: '#c8961a' },
};
const DEFAULT_ART = WEAPON_ART.iron_sword;

const typeOf = (id) => WEAPONS[id]?.type || 'sword';

// Sprite geometry (pointing straight up, hand at PIVOT).
const GEO = {
  sword: { w: 9, h: 22, px: 4, py: 19 },
  dagger: { w: 7, h: 14, px: 3, py: 11 },
  hammer: { w: 12, h: 22, px: 6, py: 19 },
};

function drawSword(ctx, a) {
  const m = a.metal;
  // blade
  for (let y = 1; y < 15; y++) {
    const bend = a.curve ? Math.round(((15 - y) / 14) ** 2 * 2) : 0;
    px(ctx, 3 + bend, y, m[1], 3, 1);
    px(ctx, 4 + bend, y, m[2], 1, 1); // fuller
    px(ctx, 5 + bend, y, m[0], 1, 1);
    if (a.ember && y % 3 === 0) px(ctx, 3 + bend, y, m[3]);
    if (a.rust && (y * 7) % 5 === 1) px(ctx, 3 + bend, y, '#8a4a2a');
  }
  px(ctx, a.curve ? 6 : 4, 0, m[3]); // tip
  px(ctx, 3, 2, m[3], 1, 4); // edge shine
  // guard, grip, pommel
  px(ctx, 1, 15, a.guard || m[0], 7, 2);
  px(ctx, 1, 15, shade(a.guard || m[0], 0.3), 7, 1);
  px(ctx, 3, 17, GRIP[1], 3, 4);
  px(ctx, 3, 17, GRIP[2], 1, 4);
  px(ctx, 3, 18, GRIP[0], 3, 1);
  px(ctx, 3, 21, a.guard || m[0], 3, 1);
}

function drawDagger(ctx, a) {
  const m = a.metal;
  for (let y = 2; y < 9; y++) {
    px(ctx, 2, y, m[1], 3, 1);
    px(ctx, 3, y, m[2], 1, 1);
  }
  px(ctx, 3, 1, m[3]);
  px(ctx, 2, 2, m[3], 1, 3);
  px(ctx, 0, 9, a.guard || m[0], 7, 1);
  px(ctx, 2, 10, GRIP[1], 3, 3);
  px(ctx, 2, 10, GRIP[2], 1, 3);
  px(ctx, 2, 13, a.guard || m[0], 3, 1);
}

function drawHammer(ctx, a) {
  const m = a.metal;
  // shaft
  px(ctx, 5, 5, GRIP[1], 2, 17);
  px(ctx, 5, 5, GRIP[2], 1, 17);
  px(ctx, 5, 18, GRIP[0], 2, 1);
  if (a.club) {
    // knotted club: thick rounded top
    for (let y = 0; y < 10; y++) {
      const w = y < 2 ? 3 : y < 7 ? 4 : 3 - (y - 7);
      px(ctx, 6 - w, y, m[1], w * 2, 1);
      px(ctx, 6 - w, y, m[2], 2, 1);
    }
    px(ctx, 4, 3, m[0], 1, 1);
    px(ctx, 8, 6, m[0], 1, 1);
    px(ctx, 5, 1, m[3], 2, 1);
    return;
  }
  // block head
  px(ctx, 0, 1, m[1], 12, 6);
  px(ctx, 0, 1, m[2], 12, 2);
  px(ctx, 1, 1, m[3], 4, 1);
  px(ctx, 0, 6, m[0], 12, 1);
  px(ctx, 0, 1, m[0], 1, 6);
  px(ctx, 11, 1, m[0], 1, 6);
  px(ctx, 5, 0, a.guard || m[0], 2, 8); // collar
}

const cache = new Map();
/** Upright weapon sprite canvas (cached). */
export function weaponSprite(id) {
  let c = cache.get(id);
  if (c) return c;
  const type = typeOf(id);
  const g = GEO[type];
  const art = WEAPON_ART[id] || DEFAULT_ART;
  c = paint(g.w, g.h, (ctx) => (type === 'dagger' ? drawDagger : type === 'hammer' ? drawHammer : drawSword)(ctx, art));
  selOutline(c);
  cache.set(id, c);
  return c;
}

const DEG = Math.PI / 180;
const quant = (a) => Math.round(a / 15) * 15;
const HAND = { down: [4, -12], up: [-4, -15], left: [-4, -12], right: [4, -12] };
const FWD = { right: 90, left: -90, down: 180, up: 0 };
// Sword: a wide sweep across the front. Hammer: raised behind, brought down in front.
const SWEEP = { right: [-20, 160], left: [20, -160], down: [80, 280], up: [-80, 80] };
const SMASH = { right: [-70, 120], left: [70, -120], down: [-30, 180], up: [30, -10] };

function blit(ctx, sprite, x, y, deg, flip, alpha, pivot) {
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(quant(deg) * DEG);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sprite, -pivot[0], -pivot[1]);
  ctx.restore();
}

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/** Draw a weapon mid-swing. dir 'down' | 'up' | 'left' | 'right'; progress 0..1. */
export function drawWeaponSwing(ctx, weaponId, dir, progress, feetX, feetY) {
  if (!ctx || !Number.isFinite(feetX) || !Number.isFinite(feetY)) return;
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  const type = typeOf(weaponId);
  const g = GEO[type];
  const sprite = weaponSprite(weaponId);
  const d = FWD[dir] !== undefined ? dir : 'down';
  const [hx, hy] = HAND[d];
  const flip = d === 'left';
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const x = feetX + hx;
  const y = feetY + hy;
  if (type === 'dagger') {
    // quick stab: out to full reach by 40%, hold, then back
    const ext = p < 0.4 ? easeOut(p / 0.4) : p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;
    const a = FWD[d] * DEG;
    const reach = 2 + ext * 8;
    const sx = x + Math.sin(a) * reach;
    const sy = y - Math.cos(a) * reach;
    if (ext > 0.6) {
      // speed lines behind the point
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let k = 1; k <= 3; k++) ctx.fillRect(Math.round(sx - Math.sin(a) * (k * 3 + 2) + Math.cos(a) * (k - 2) * 2), Math.round(sy + Math.cos(a) * (k * 3 + 2) + Math.sin(a) * (k - 2) * 2), 1, 1);
    }
    blit(ctx, sprite, sx, sy, FWD[d], flip, 1, [g.px, g.py]);
    ctx.imageSmoothingEnabled = prev;
    return;
  }
  const arcs = type === 'hammer' ? SMASH : SWEEP;
  const [a0, a1] = arcs[d];
  const e = type === 'hammer'
    ? (p < 0.35 ? -0.1 * Math.sin((p / 0.35) * Math.PI) : easeOut((p - 0.35) / 0.65))
    : (p < 0.15 ? 0 : easeOut((p - 0.15) / 0.85));
  const ang = a0 + (a1 - a0) * e;
  // swoosh: a pale crescent trailing the blade
  if (p > 0.2 && p < 0.8) {
    const trail = type === 'hammer' ? 50 : 70;
    const r0 = type === 'hammer' ? 14 : 13;
    const steps = 9;
    for (let k = 0; k < steps; k++) {
      const aa = (ang - Math.sign(a1 - a0) * (trail * k) / steps) * DEG;
      const fade = 1 - k / steps;
      ctx.fillStyle = `rgba(255,255,255,${(0.5 * fade).toFixed(3)})`;
      for (const r of [r0, r0 + 3, r0 + 5]) ctx.fillRect(Math.round(x + Math.sin(aa) * r), Math.round(y - Math.cos(aa) * r), 1, 1);
    }
  }
  blit(ctx, sprite, x, y, ang, flip, 1, [g.px, g.py]);
  // hammer: ground impact dust as it lands
  if (type === 'hammer' && p > 0.7) {
    const t = (p - 0.7) / 0.3;
    const a = FWD[d] * DEG;
    const ix = feetX + Math.sin(a) * 14;
    const iy = feetY - Math.cos(a) * 10 - 2;
    ctx.fillStyle = `rgba(214,200,180,${(0.8 * (1 - t)).toFixed(3)})`;
    for (let k = -2; k <= 2; k++) {
      const r = 2 + t * 7;
      ctx.fillRect(Math.round(ix + k * r * 0.6), Math.round(iy - Math.abs(k) * t * 2 - t * 3), 2, 1);
    }
  }
  ctx.imageSmoothingEnabled = prev;
}

/** A burst where a blow lands. t 0..1 over its life (≈0.25 s). */
export function drawHitSpark(ctx, sx, sy, t) {
  if (!ctx || !(t >= 0 && t <= 1) || !Number.isFinite(sx) || !Number.isFinite(sy)) return;
  const x = Math.round(sx);
  const y = Math.round(sy);
  const len = Math.round(2 + t * 6);
  const a = (1 - t).toFixed(3);
  // centre flash
  if (t < 0.35) {
    ctx.fillStyle = `rgba(255,255,255,${(1 - t / 0.35).toFixed(3)})`;
    ctx.fillRect(x - 2, y - 2, 5, 5);
  }
  ctx.fillStyle = `rgba(255,236,150,${a})`;
  for (let k = Math.max(1, Math.round(t * 4)); k <= len; k++) {
    ctx.fillRect(x + k, y, 1, 1);
    ctx.fillRect(x - k, y, 1, 1);
    ctx.fillRect(x, y + k, 1, 1);
    ctx.fillRect(x, y - k, 1, 1);
  }
  ctx.fillStyle = `rgba(255,180,90,${a})`;
  const dl = Math.round(len * 0.7);
  for (let k = Math.max(1, Math.round(t * 3)); k <= dl; k++) {
    ctx.fillRect(x + k, y + k, 1, 1);
    ctx.fillRect(x - k, y + k, 1, 1);
    ctx.fillRect(x + k, y - k, 1, 1);
    ctx.fillRect(x - k, y - k, 1, 1);
  }
}

/**
 * A number floating up from (sx, sy) and fading. t 0..1 over its life (≈0.8 s).
 * crit: bigger and gold. who 'player': red (damage you took). n may also be a short string ("Miss").
 */
export function drawDamageNumber(ctx, sx, sy, n, t, crit = false, who = 'monster') {
  if (!ctx || !(t >= 0 && t <= 1) || !Number.isFinite(sx) || !Number.isFinite(sy)) return;
  const text = typeof n === 'number' ? String(Math.max(0, Math.round(n))) : String(n ?? '');
  if (!text) return;
  const scale = crit ? 2 : 1;
  const rise = easeOut(Math.min(1, t / 0.6)) * 14 + (t > 0.6 ? (t - 0.6) * 6 : 0);
  const hop = crit && t < 0.2 ? Math.round(Math.sin((t / 0.2) * Math.PI) * 3) : 0;
  const color = who === 'player' ? '#ff5a4e' : crit ? '#ffd84a' : '#ffffff';
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * (t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3));
  const w = measure(text, scale);
  const tx = Math.round(sx - w / 2);
  const ty = Math.round(sy - rise - hop - 7 * scale);
  if (scale === 1) drawOutlinedText(ctx, text, tx, ty, { color, scale });
  else {
    // big crit digits keep a crisp 1px outline (the font's own outline scales with the text)
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) drawText(ctx, text, tx + dx, ty + dy, { color: '#2a1f33', scale, shadow: false });
    drawText(ctx, text, tx, ty + 1, { color: '#b8801a', scale, shadow: false });
    drawText(ctx, text, tx, ty, { color, scale, shadow: false });
  }
  ctx.globalAlpha = prev;
}
