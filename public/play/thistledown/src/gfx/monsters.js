// M5 monsters of the Deepdelve, drawn procedurally. Original creatures: jellies (hop), moths (flutter),
// crabs that pass for rocks (ambush), horned beetles (charge) and ash wraiths (phase through walls).
//   drawMonster(ctx, m, sx, sy, time) — (sx, sy) = the monster's feet on screen.
//   m: { type, dir 'left'|'right'|'up'|'down', state 'idle'|'move'|'windup'|'dash'|'hop'|'disguised'|'wake'|'dead',
//        hurt (seconds of hit flash left), deadT (0..0.5 death puff), z (hop height px), variant?, id? }
//   MONSTER_SHADOW[type] = { rx, ry } for the actor shadow.
// A disguised crab draws the exact mine_rock canvas of its tier (and variant) at the same place a rock would
// sit, so put a disguised crab's feet at (tx*16 + 8, ty*16 + MONSTER_ROCK_FEET_Y).
// Frames are cached per (type, pose, dir, frame); hit flashes use a cached white silhouette.
import { paint, selOutline, makeCanvas } from './pixel.js';
import { hash2 } from './noise.js';
import { shade } from './palette.js';
import { MONSTERS } from '../data/mines.js';
import { mineRockSprite, ROCK_RAMPS } from './mineSprites.js';

export const MONSTER_ROCK_FEET_Y = 14;

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const CW = 32;
const CH = 34;
const FX = 16; // feet inside the frame canvas
const FY = 31;

const ramp = (c) => [shade(c, -0.5), shade(c, -0.22), c, shade(c, 0.4)];

/** Palettes per monster. */
const PAL = {
  moss_jelly: { body: ramp('#5a9e42'), core: '#a8e07a', fleck: '#2e5a24', eye: '#1a2414' },
  rime_jelly: { body: ramp('#5a9ad0'), core: '#d8f2ff', fleck: '#ffffff', eye: '#16243a' },
  cinder_jelly: { body: ramp('#c8461e'), core: '#ffc070', fleck: '#3a1410', eye: '#1e0a08' },
  dusk_moth: { wing: ramp('#76609a'), body: ramp('#5a4432'), spot: '#e8c86a', eye: '#f0e0a0' },
  frost_moth: { wing: ramp('#a8d0ec'), body: ramp('#6a7c94'), spot: '#ffffff', eye: '#1e3a5a' },
  ember_moth: { wing: ramp('#d8562a'), body: ramp('#4a2418'), spot: '#ffd060', eye: '#fff0a0' },
  pebble_crab: { tier: 0, leg: ramp('#8a6a52'), claw: '#a8826a', eye: '#141010' },
  crystal_crab: { tier: 1, leg: ramp('#6a86a6'), claw: '#9ac0e0', eye: '#101824', crystal: '#9ae4f8' },
  magma_crab: { tier: 2, leg: ramp('#6a3426'), claw: '#a84a2e', eye: '#ffd060', crack: '#f6a040' },
  burrow_beetle: { shell: ramp('#6a4a30'), horn: '#d8c49a', leg: '#2a1e14', eye: '#e8d0a0' },
  shiver_beetle: { shell: ramp('#4a6a8e'), horn: '#e0f0fa', leg: '#1a2432', eye: '#c8f0ff' },
  ash_wraith: { body: ramp('#7a7280'), edge: '#c8c0cc', eye: '#ff9a3a', core: '#2a2430' },
};
const FAMILY = (type) => (MONSTERS[type]?.behavior === 'hop' ? 'jelly' : MONSTERS[type]?.behavior === 'flutter' ? 'moth'
  : MONSTERS[type]?.behavior === 'ambush' ? 'crab' : MONSTERS[type]?.behavior === 'charge' ? 'beetle' : MONSTERS[type]?.behavior === 'phase' ? 'wraith' : 'jelly');

export const MONSTER_SHADOW = {};
for (const id of Object.keys(MONSTERS)) {
  const fam = FAMILY(id);
  MONSTER_SHADOW[id] = fam === 'crab' ? { rx: 7, ry: 2 } : fam === 'beetle' ? { rx: 7, ry: 2 } : fam === 'moth' ? { rx: 3, ry: 1 } : fam === 'wraith' ? { rx: 4, ry: 1 } : { rx: 5, ry: 2 };
}
export const MONSTER_TYPES = Object.keys(MONSTERS);

function oval(ctx, cx, cy, rx, ry, r, opts = {}) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      if (opts.flatBottom && dy > opts.flatBottom) continue;
      const v = Math.sqrt(1 - d) * 0.55 - dx * 0.35 - dy * 0.45;
      px(ctx, x, y, r[v < -0.1 ? 0 : v < 0.25 ? 1 : v < 0.6 ? 2 : 3]);
    }
  }
}

function eyes(ctx, cx, cy, dir, gap, col, glint = '#ffffff') {
  if (dir === 'up') return;
  const shift = dir === 'left' ? -2 : dir === 'right' ? 2 : 0;
  const pts = dir === 'left' || dir === 'right' ? [cx + shift - 1, cx + shift + gap - 1] : [cx - Math.ceil(gap / 2), cx + Math.floor(gap / 2)];
  for (const x of pts) {
    px(ctx, x, cy, col, 1, 2);
    if (glint) px(ctx, x, cy, glint);
  }
}

// ------------------------------------------------------------------ jelly (hop)
function drawJelly(ctx, type, pose, dir, f) {
  const p = PAL[type];
  const breathe = [0, 0.05, 0.08, 0.05][f];
  let sx = 1 + breathe;
  let sy = 1 - breathe;
  if (pose === 'hop' || pose === 'move') (sx = 0.82), (sy = 1.22);
  if (pose === 'windup') (sx = 1.25), (sy = 0.72);
  const rx = 6.5 * sx;
  const ry = 5.5 * sy;
  const cy = FY - ry;
  oval(ctx, FX, cy, rx, ry, p.body, { flatBottom: 0.75 });
  // translucent core and rim
  oval(ctx, FX - 1, cy - 0.5, rx * 0.45, ry * 0.4, [p.body[2], p.body[2], p.core, p.core]);
  px(ctx, FX - Math.round(rx * 0.55), Math.round(cy - ry * 0.55), '#ffffff', 2, 1); // shine
  px(ctx, FX - Math.round(rx * 0.55), Math.round(cy - ry * 0.55) + 1, shade(p.core, 0.3));
  // flecks on top (moss / frost / crust)
  for (let k = 0; k < 4; k++) {
    const x = FX - 4 + Math.round(hash2(k, 1, type.length) * 8);
    const y = Math.round(cy - ry * 0.4 + hash2(k, 2, type.length) * ry * 0.8);
    px(ctx, x, y, p.fleck);
  }
  if (type === 'moss_jelly') {
    px(ctx, FX + 1, Math.round(cy - ry) - 1, '#3e7a30', 2, 2); // a moss sprig on top
    px(ctx, FX + 2, Math.round(cy - ry) - 2, '#74b85a');
  }
  eyes(ctx, FX, Math.round(cy - 0.5), dir, 5, p.eye);
  if (dir === 'down' && pose !== 'windup') px(ctx, FX - 1, Math.round(cy + 2), shade(p.body[0], -0.2), 2, 1); // mouth
}

// ------------------------------------------------------------------ moth (flutter)
function drawMoth(ctx, type, pose, dir, f) {
  const p = PAL[type];
  const by = FY - 13 + [0, -1, -2, -1][f]; // body centre, airborne
  const flap = [0, 1, 2, 1][f]; // 0 wings up, 2 wings down
  const wingY = by - 3 + flap * 2;
  for (const side of [-1, 1]) {
    // forewing and hindwing as two shaded ovals, swept by the flap
    const wx = FX + side * 5;
    oval(ctx, wx, wingY, 4.5, 3 + (flap === 1 ? 0.5 : 0), p.wing);
    oval(ctx, FX + side * 4, by + 2, 3, 2.2, [p.wing[0], p.wing[1], p.wing[1], p.wing[2]]);
    px(ctx, wx + side, Math.round(wingY), p.spot, 1, 1); // eye spot
    px(ctx, wx + side * 3, Math.round(wingY) + 1, p.wing[0]);
  }
  if (type === 'ember_moth') for (const side of [-1, 1]) px(ctx, FX + side * 9, Math.round(wingY), '#ffd060');
  // fuzzy body
  oval(ctx, FX, by + 0.5, 1.8, 4, p.body);
  px(ctx, FX, by - 4, p.body[3]);
  // antennae
  px(ctx, FX - 2, by - 6, p.body[1], 1, 2);
  px(ctx, FX + 1, by - 6, p.body[1], 1, 2);
  px(ctx, FX - 3, by - 7, p.body[2]);
  px(ctx, FX + 2, by - 7, p.body[2]);
  if (dir !== 'up') {
    const s = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    px(ctx, FX - 1 + s, by - 3, p.eye);
    px(ctx, FX + 1 + s, by - 3, p.eye);
  }
}

// ------------------------------------------------------------------ crab (ambush)
function drawCrab(ctx, type, pose, dir, f) {
  const p = PAL[type];
  const shell = ROCK_RAMPS[p.tier];
  const waking = pose === 'wake';
  const step = pose === 'move' || pose === 'dash' ? f : 0;
  // legs: three a side, alternating
  if (!waking || f > 1) {
    for (let k = 0; k < 3; k++) {
      const lift = (k + step) % 2 ? 1 : 0;
      for (const side of [-1, 1]) {
        const x0 = FX + side * (5 + k);
        px(ctx, x0, FY - 4 - lift, p.leg[2], 1, 2);
        px(ctx, x0 + side, FY - 2 - lift, p.leg[1], 1, 2 + lift);
      }
    }
  }
  // claws held forward
  if (!waking) {
    const cl = dir === 'up' ? -1 : 1;
    for (const side of [-1, 1]) {
      const x = FX + side * 6 - (side < 0 ? 2 : 0);
      const y = dir === 'up' ? FY - 12 : FY - 6;
      px(ctx, x, y, p.claw, 3, 2);
      px(ctx, x + (side < 0 ? 0 : 2), y - cl, p.claw, 1, 1);
      px(ctx, x, y + 1, shade(p.claw, -0.3), 3, 1);
    }
  }
  // the rock-like shell
  oval(ctx, FX, FY - 7, 6.5, 4.6, [shell[0], shell[1], shell[2], shell[3]], { flatBottom: 0.7 });
  px(ctx, FX - 3, FY - 10, shell[4], 2, 1);
  px(ctx, FX - 1 + (f % 2), FY - 7, shell[1], 1, 2);
  if (p.crystal) {
    px(ctx, FX - 1, FY - 13, p.crystal, 1, 2);
    px(ctx, FX + 2, FY - 12, p.crystal, 1, 1);
    px(ctx, FX - 1, FY - 13, '#ffffff');
  }
  if (p.crack) {
    px(ctx, FX - 3, FY - 6, p.crack, 2, 1);
    px(ctx, FX + 2, FY - 8, p.crack, 1, 2);
  }
  // eye stalks pop up
  if (dir !== 'up') {
    const h = waking ? 1 + (f % 2) : 3;
    for (const x of [FX - 2, FX + 2]) {
      px(ctx, x, FY - 11 - h + 1, shade(shell[2], -0.1), 1, h);
      px(ctx, x, FY - 12 - h + 1, p.eye);
    }
  }
}

// ------------------------------------------------------------------ beetle (charge)
function drawBeetle(ctx, type, pose, dir, f) {
  const p = PAL[type];
  const step = pose === 'move' || pose === 'dash' ? f : 0;
  const crouch = pose === 'windup' ? 1 : 0;
  if (dir === 'left' || dir === 'right') {
    const s = dir === 'left' ? -1 : 1;
    // legs (three visible)
    for (let k = 0; k < 3; k++) {
      const lift = (k + step) % 2;
      const x = FX - 4 + k * 4;
      px(ctx, x, FY - 3 - lift, p.leg, 1, 3);
      px(ctx, x + s, FY - 1 - lift, p.leg, 1, 1 + lift);
    }
    // carapace
    oval(ctx, FX - s, FY - 7 + crouch, 7, 4.5, p.shell, { flatBottom: 0.75 });
    px(ctx, FX - s * 6, FY - 9 + crouch, p.shell[3], 4, 1); // shine
    px(ctx, FX - 1 - s, FY - 11 + crouch, p.shell[0], 1, 7); // wing seam
    // head + horn pointing forward
    const hx = FX + s * 7;
    oval(ctx, hx, FY - 6 + crouch, 2.5, 2.5, [p.shell[0], p.shell[0], p.shell[1], p.shell[2]]);
    const hornUp = pose === 'windup' ? 2 : 0;
    for (let k = 0; k < 4; k++) px(ctx, hx + s * (2 + k), FY - 7 - Math.floor(k / 2) - hornUp + crouch, p.horn);
    px(ctx, hx + s * 5, FY - 9 - hornUp + crouch, shade(p.horn, 0.3));
    px(ctx, hx + s, FY - 7 + crouch, p.eye);
    return;
  }
  // front / back
  for (let k = 0; k < 3; k++) {
    const lift = (k + step) % 2;
    for (const side of [-1, 1]) px(ctx, FX + side * (6 + (k === 1 ? 1 : 0)), FY - 6 + k * 2 - lift, p.leg, 2, 1);
  }
  oval(ctx, FX, FY - 7 + crouch, 6.5, 5.2, p.shell, { flatBottom: 0.8 });
  if (dir === 'up') {
    px(ctx, FX, FY - 12 + crouch, p.shell[0], 1, 9); // wing seam
    px(ctx, FX - 4, FY - 10 + crouch, p.shell[3], 2, 1);
  } else {
    oval(ctx, FX, FY - 4 + crouch, 3, 2.2, [p.shell[0], p.shell[0], p.shell[1], p.shell[2]]);
    const hornUp = pose === 'windup' ? 2 : 0;
    // a single horn rising off the head, broad at the root and curling back at the tip
    px(ctx, FX - 1, FY - 6 - hornUp + crouch, p.horn, 2, 3);
    px(ctx, FX, FY - 9 - hornUp + crouch, p.horn, 1, 3 + hornUp);
    px(ctx, FX - 1, FY - 10 - hornUp + crouch, shade(p.horn, 0.3), 1, 1);
    px(ctx, FX - 1, FY - 6 - hornUp + crouch, shade(p.horn, -0.25), 1, 3);
    px(ctx, FX - 2, FY - 4 + crouch, p.eye);
    px(ctx, FX + 2, FY - 4 + crouch, p.eye);
    px(ctx, FX - 4, FY - 10 + crouch, p.shell[3], 2, 1);
  }
}

// ------------------------------------------------------------------ wraith (phase)
function drawWraith(ctx, type, pose, dir, f) {
  const p = PAL[type];
  const by = FY - 12 + [0, -1, -1, 0][f];
  // tapering wisp tail
  for (let k = 0; k < 9; k++) {
    const w = Math.max(1, 5 - Math.floor(k / 2));
    const sway = Math.round(Math.sin((f + k * 0.8) * 1.4) * (k / 4));
    px(ctx, FX - w + sway, by + 3 + k, k > 6 ? p.body[1] : p.body[2], w * 2, 1);
    if (k % 3 === f % 3) px(ctx, FX - w + sway, by + 3 + k, p.edge, 1, 1);
  }
  // hooded head
  oval(ctx, FX, by, 6, 6, p.body);
  oval(ctx, FX, by + 1.5, 4, 3.6, [p.core, p.core, p.core, shade(p.core, 0.15)]);
  // flickering ragged edge
  for (let k = -6; k <= 6; k += 2) if ((k + f) % 4 === 0) px(ctx, FX + k, by - 6 + Math.abs(k) / 2, p.edge);
  if (dir !== 'up') {
    const s = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    px(ctx, FX - 2 + s, by + 1, p.eye, 2, 1);
    px(ctx, FX + 1 + s, by + 1, p.eye, 2, 1);
    px(ctx, FX - 2 + s, by + 1, '#fff0c0');
  }
}

const DRAWERS = { jelly: drawJelly, moth: drawMoth, crab: drawCrab, beetle: drawBeetle, wraith: drawWraith };

const frameCache = new Map();
const flashCache = new Map();

function poseOf(state) {
  return ['idle', 'move', 'windup', 'dash', 'hop', 'wake'].includes(state) ? state : 'idle';
}

/** Cached frame canvas for (type, pose, dir, frame). */
export function monsterFrame(type, pose, dir, f) {
  const t = MONSTERS[type] ? type : 'moss_jelly';
  const d = ['left', 'right', 'up', 'down'].includes(dir) ? dir : 'down';
  const key = `${t}:${pose}:${d}:${f}`;
  let c = frameCache.get(key);
  if (!c) {
    c = paint(CW, CH, (ctx) => DRAWERS[FAMILY(t)](ctx, t, pose, d, f));
    selOutline(c);
    frameCache.set(key, c);
  }
  return c;
}

function flashOf(key, canvas) {
  let c = flashCache.get(key);
  if (!c) {
    c = makeCanvas(canvas.width, canvas.height);
    const x = c.getContext('2d');
    x.drawImage(canvas, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, c.width, c.height);
    flashCache.set(key, c);
  }
  return c;
}

const RATE = { jelly: 5, moth: 12, crab: 8, beetle: 9, wraith: 6 };

/** Draw a monster with its feet at (sx, sy). */
export function drawMonster(ctx, m, sx, sy, time = 0) {
  if (!ctx || !m || !Number.isFinite(sx) || !Number.isFinite(sy)) return;
  const type = MONSTERS[m.type] ? m.type : 'moss_jelly';
  const fam = FAMILY(type);
  const t = Number.isFinite(time) ? time : 0;
  const seed = hash2(String(m.id ?? '').length * 7 + (m.variant | 0), type.length, 1501);
  const x = Math.round(sx);
  const y = Math.round(sy);
  const deadT = Number(m.deadT) || 0;
  const dying = m.state === 'dead' || deadT > 0;
  if (dying && deadT >= 0.5) return;

  // a crab pretending to be a rock
  if (fam === 'crab' && m.state === 'disguised' && !dying) {
    const s = mineRockSprite(m.variant | 0, PAL[type].tier);
    ctx.drawImage(s.canvas, x - 8 + s.ox, y - MONSTER_ROCK_FEET_Y + s.oy);
    if ((Number(m.hurt) || 0) > 0) {
      const key = `rock:${m.variant | 0}:${PAL[type].tier}`;
      const fl = flashOf(key, s.canvas);
      ctx.globalAlpha = 0.75;
      ctx.drawImage(fl, x - 8 + s.ox, y - MONSTER_ROCK_FEET_Y + s.oy);
      ctx.globalAlpha = 1;
    }
    return;
  }

  const pose = dying ? 'idle' : poseOf(m.state);
  const f = Math.floor(t * (RATE[fam] * (pose === 'dash' ? 1.8 : pose === 'idle' ? 0.6 : 1)) + seed * 4) % 4;
  const dir = m.dir || 'down';
  const frame = monsterFrame(type, pose, dir, f);
  const z = Math.max(0, Number(m.z) || 0);
  let ox = 0;
  if (pose === 'windup') ox = Math.round(Math.sin(t * 60) * 1); // trembling before the rush
  const dx = x - FX + ox;
  const dy = y - FY - Math.round(z);

  const prevA = ctx.globalAlpha;
  if (fam === 'wraith') ctx.globalAlpha = prevA * (0.78 + 0.12 * Math.sin(t * 3 + seed * 6));
  if (dying) ctx.globalAlpha = prevA * Math.max(0, 1 - deadT / 0.2);
  if (ctx.globalAlpha > 0.01) ctx.drawImage(frame, dx, dy);
  ctx.globalAlpha = prevA;

  // hit flash: white silhouette blinking
  const hurt = Number(m.hurt) || 0;
  if (hurt > 0 && !dying && Math.floor(hurt * 24) % 2 === 0) {
    ctx.globalAlpha = prevA * 0.85;
    ctx.drawImage(flashOf(`${type}:${pose}:${dir}:${f}`, frame), dx, dy);
    ctx.globalAlpha = prevA;
  }

  // rushing beetle: speed lines behind it
  if (pose === 'dash' && !dying) {
    const back = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] }[dir] || [0, -1];
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let k = 0; k < 3; k++) {
      const off = (k - 1) * 3;
      const len = 3 + ((Math.floor(t * 20) + k) % 3);
      for (let i = 0; i < len; i++) {
        const lx = x + back[0] * (9 + i) + (back[1] ? off : 0);
        const ly = y - 6 + back[1] * (6 + i) + (back[0] ? off : 0);
        ctx.fillRect(lx, ly, 1, 1);
      }
    }
  }

  // death: a puff of the creature's colour
  if (dying) {
    const k = Math.min(1, deadT / 0.5);
    const col = fam === 'jelly' ? PAL[type].body[2] : fam === 'moth' ? PAL[type].wing[2] : fam === 'crab' ? ROCK_RAMPS[PAL[type].tier][3] : fam === 'beetle' ? PAL[type].shell[2] : PAL[type].edge;
    const cy = y - (fam === 'moth' || fam === 'wraith' ? 13 : 6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + seed;
      const r = 3 + k * 9;
      const s = k < 0.45 ? 2 : 1;
      ctx.fillStyle = i % 2 ? `rgba(235,230,240,${(1 - k).toFixed(3)})` : col;
      if (i % 2 === 0) ctx.globalAlpha = prevA * (1 - k);
      ctx.fillRect(Math.round(x + Math.cos(a) * r) - (s >> 1), Math.round(cy + Math.sin(a) * r * 0.7 - k * 4) - (s >> 1), s, s);
      ctx.globalAlpha = prevA;
    }
  }
}
