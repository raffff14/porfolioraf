// Game feel for the play scene: tool debris, harvest pops, quality sparkles, gift hearts, floating gold,
// level-up sparkles, hit-stop and a small decaying screen shake. Pure state + update/draw functions over one
// object, owned by PlayScene. Everything is code-drawn pixel art from the game palette.
//   const j = createJuice();                 // { parts, shake, stop, off }
//   burst(j, 'dirt' | 'water' | 'wood' | 'stone' | 'leaf', x, y, { n, delay })
//   harvestPop(j, itemId, quality, fromX, fromY, toX, toY, { n })
//   sparkles(j, x, y, color, { n, radius, delay }) / floatText(j, text, x, y, color) / hearts(j, x, y, taste)
//   impact(j, stopSeconds, shakePixels, shakeEnabled)
//   const simDt = tickHitStop(j, dt);        // 0 while frozen
//   updateJuice(j, simDt, { target: { x, y } }); drawJuice(ctx, j, cam, 'world' | 'over')
//   shakeOffset(j, enabled) -> { x, y } camera offset for this frame; clearJuice(j) on map change.
import { P } from './palette.js';
import { QUALITY } from '../data/items.js';
import { itemIcon } from './icons.js';
import { drawText, measure } from './font.js';

export const MAX_PARTS = 180;
export const SHAKE_MAX = 4;
export const SHAKE_DECAY = 14; // pixels of shake lost per second (linear, so it always reaches 0)
export const HIT_STOP = 0.05;
export const HIT_STOP_CRIT = 0.09;
const GRAVITY = 260;

/** Debris colour ramps (light, mid, dark) per burst kind. */
export const BURST = {
  dirt: { colors: [P.dirtLight, P.dirt, P.dirtDark], n: 6, speed: 34, up: 46, life: 0.45 },
  water: { colors: [P.foam, P.waterLight, P.water], n: 7, speed: 30, up: 52, life: 0.42 },
  wood: { colors: [P.woodLight, P.wood, P.trunkDark], n: 5, speed: 40, up: 50, life: 0.55 },
  stone: { colors: [P.stoneLight, P.stone, P.stoneDark], n: 5, speed: 42, up: 48, life: 0.5 },
  leaf: { colors: [P.grassLight, P.leafLight, P.grass], n: 6, speed: 30, up: 40, life: 0.6, float: true },
};

export function createJuice({ rng = Math.random } = {}) {
  return { parts: [], shake: 0, stop: 0, queued: [], off: { x: 0, y: 0 }, rng };
}

export function clearJuice(j) {
  j.parts.length = 0;
  j.shake = 0;
  j.stop = 0;
  j.queued = [];
  j.off = { x: 0, y: 0 };
}

function add(j, p) {
  j.parts.push({ age: 0, delay: 0, ...p });
  if (j.parts.length > MAX_PARTS) j.parts.splice(0, j.parts.length - MAX_PARTS);
}

/** Debris flecks thrown from a tile: they arc, bounce once and fade. */
export function burst(j, kind, x, y, { n, delay = 0 } = {}) {
  const b = BURST[kind];
  if (!b) return;
  const r = j.rng;
  const count = n ?? b.n;
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const sp = b.speed * (0.4 + r() * 0.7);
    add(j, {
      kind: 'bit', x: x + (r() - 0.5) * 6, y: y + (r() - 0.5) * 4, z: 2 + r() * 3,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.45, vz: b.up * (0.6 + r() * 0.6),
      color: b.colors[Math.floor(r() * b.colors.length)], size: r() < 0.5 ? 2 : 1,
      life: b.life * (0.8 + r() * 0.4), delay: delay + r() * 0.04, grav: b.float ? GRAVITY * 0.35 : GRAVITY,
      sway: b.float ? r() * 6 : 0,
    });
  }
}

/** The harvested item's icon pops out of the tile and arcs toward the player (who may keep walking). */
export function harvestPop(j, id, quality, fromX, fromY, toX, toY, { n = 1, delay = 0 } = {}) {
  const count = Math.max(1, Math.min(3, n | 0));
  for (let i = 0; i < count; i++) {
    add(j, { kind: 'icon', id, quality: quality | 0, x0: fromX + (i - (count - 1) / 2) * 3, y0: fromY, x1: toX, y1: toY, life: 0.55, delay: delay + i * 0.08, follow: true });
  }
  const q = QUALITY[quality | 0];
  if (quality > 0 && q?.color) sparkles(j, fromX, fromY - 4, q.color, { n: 2 + quality * 2, radius: 9, delay });
}

/** Twinkling four-point stars around a point (quality, level-up, achievement). */
export function sparkles(j, x, y, color, { n = 6, radius = 12, delay = 0, rise = 10, life = 0.6 } = {}) {
  const r = j.rng;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.6;
    const d = radius * (0.45 + r() * 0.55);
    add(j, { kind: 'spark', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, vy: -rise * (0.5 + r()), color, life: life * (0.8 + r() * 0.4), delay: delay + r() * 0.2 });
  }
}

/** A short word rising from a point (e.g. "+250g"). */
export function floatText(j, text, x, y, color = P.gold, { delay = 0 } = {}) {
  if (!text) return;
  add(j, { kind: 'text', text: String(text), x, y, color, life: 1.2, delay });
}

/** Gift reaction over a villager's head: hearts for gifts they like, a small grey cloud for ones they don't. */
export const TASTE_HEARTS = { loved: 4, liked: 2, neutral: 1, disliked: 0, hated: 0 };
export function hearts(j, x, y, taste) {
  const n = TASTE_HEARTS[taste];
  if (n == null) return;
  if (n === 0) {
    add(j, { kind: 'cloud', x, y, dark: taste === 'hated', life: 1.4 });
    return;
  }
  for (let i = 0; i < n; i++) {
    add(j, { kind: 'heart', x: x + (i - (n - 1) / 2) * 9, y, small: taste === 'neutral', phase: i * 1.7, life: 1.3, delay: i * 0.12 });
  }
}

/**
 * Hit-stop and a camera shake together. The shake respects the player's setting.
 * delay (real seconds) lets the freeze land on a swing's down-stroke instead of its start.
 */
export function impact(j, stop = HIT_STOP, shake = 2, shakeEnabled = true, { delay = 0 } = {}) {
  if (delay > 0) {
    (j.queued ||= []).push({ at: delay, stop, shake: shakeEnabled ? shake : 0 });
    return;
  }
  if (stop > 0) j.stop = Math.max(j.stop, stop);
  if (shakeEnabled && shake > 0) j.shake = Math.min(SHAKE_MAX, Math.max(j.shake, shake));
}

/** Count the hit-stop down in real time. Returns the dt the world should simulate (0 while frozen). */
export function tickHitStop(j, dt) {
  if (j.queued?.length) {
    for (const q of j.queued) q.at -= dt;
    for (const q of j.queued.filter((e) => e.at <= 0)) impact(j, q.stop, q.shake, q.shake > 0);
    j.queued = j.queued.filter((e) => e.at > 0);
  }
  if (j.stop > 0) {
    j.stop -= dt;
    if (j.stop < 0.001) j.stop = 0; // float crumbs must not freeze an extra frame
    return 0;
  }
  return dt;
}

/** Age, move and expire every effect; decay the shake. */
export function updateJuice(j, dt, { target } = {}) {
  if (!(dt > 0)) return;
  for (const p of j.parts) {
    if (p.delay > 0) {
      p.delay -= dt;
      if (p.delay > 0) continue;
      p.delay = 0;
    }
    p.age += dt;
    if (p.kind === 'bit') {
      p.x += p.vx * dt + (p.sway ? Math.sin(p.age * 12) * p.sway * dt : 0);
      p.y += p.vy * dt;
      p.vz -= p.grav * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = Math.abs(p.vz) > 20 ? -p.vz * 0.3 : 0;
        p.vx *= 0.5;
        p.vy *= 0.5;
      }
    } else if (p.kind === 'spark') p.y += p.vy * dt;
    else if (p.kind === 'icon' && p.follow && target) {
      p.x1 = target.x;
      p.y1 = target.y;
    }
  }
  j.parts = j.parts.filter((p) => p.age < p.life);
  j.shake = Math.max(0, j.shake - SHAKE_DECAY * dt);
  if (j.shake > 0) {
    const s = j.shake;
    j.off = { x: Math.round((j.rng() * 2 - 1) * s), y: Math.round((j.rng() * 2 - 1) * s) };
  } else j.off = { x: 0, y: 0 };
}

export function shakeOffset(j, enabled = true) {
  return enabled && j.shake > 0 ? j.off : { x: 0, y: 0 };
}

// ---- drawing ------------------------------------------------------------------------------------------
const LAYER = { bit: 'world', icon: 'over', spark: 'over', text: 'over', heart: 'over', cloud: 'over' };

/** layer 'world' draws ground debris (under weather and night light); 'over' draws pops, sparkles and words. */
export function drawJuice(ctx, j, cam, layer = 'over') {
  for (const p of j.parts) {
    if (p.delay > 0 || LAYER[p.kind] !== layer) continue;
    const t = Math.min(1, p.age / p.life);
    if (p.kind === 'bit') drawBit(ctx, p, t, cam);
    else if (p.kind === 'icon') drawIcon(ctx, p, t, cam);
    else if (p.kind === 'spark') drawSpark(ctx, Math.round(p.x - cam.x), Math.round(p.y - cam.y), p.color, t);
    else if (p.kind === 'text') drawFloat(ctx, p, t, cam);
    else if (p.kind === 'heart') drawHeartFx(ctx, p, t, cam);
    else if (p.kind === 'cloud') drawCloud(ctx, p, t, cam);
  }
}

function fade(t, from = 0.7) {
  return t < from ? 1 : Math.max(0, 1 - (t - from) / (1 - from));
}

function drawBit(ctx, p, t, cam) {
  ctx.globalAlpha = fade(t, 0.6);
  ctx.fillStyle = p.color;
  ctx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - p.z - cam.y), p.size, p.size);
  ctx.globalAlpha = 1;
}

function drawIcon(ctx, p, t, cam) {
  const e = 1 - (1 - t) ** 2;
  const x = p.x0 + (p.x1 - p.x0) * e;
  const y = p.y0 + (p.y1 - p.y0) * e - Math.sin(t * Math.PI) * 18;
  ctx.globalAlpha = fade(t, 0.75);
  ctx.drawImage(itemIcon(p.id, p.quality), Math.round(x - 8 - cam.x), Math.round(y - 8 - cam.y));
  ctx.globalAlpha = 1;
}

/** Four-point star that grows then shrinks, white heart, coloured arms. */
export function drawSpark(ctx, x, y, color, t) {
  if (!(t >= 0 && t <= 1)) return;
  const arm = Math.round(Math.sin(t * Math.PI) * 2.4);
  ctx.globalAlpha = fade(t, 0.75);
  ctx.fillStyle = color;
  for (let k = 1; k <= arm; k++) {
    ctx.fillRect(x + k, y, 1, 1);
    ctx.fillRect(x - k, y, 1, 1);
    ctx.fillRect(x, y + k, 1, 1);
    ctx.fillRect(x, y - k, 1, 1);
  }
  ctx.fillStyle = arm >= 2 ? '#ffffff' : color;
  ctx.fillRect(x, y, 1, 1);
  ctx.globalAlpha = 1;
}

function drawFloat(ctx, p, t, cam) {
  const rise = (1 - (1 - Math.min(1, t / 0.5)) ** 3) * 12 + Math.max(0, t - 0.5) * 6;
  const w = measure(p.text);
  const x = Math.round(p.x - cam.x - w / 2);
  const y = Math.round(p.y - cam.y - rise - 7);
  ctx.globalAlpha = fade(t, 0.7);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawText(ctx, p.text, x + dx, y + dy, { color: P.ink, shadow: false });
  drawText(ctx, p.text, x, y, { color: p.color, shadow: false });
  ctx.globalAlpha = 1;
}

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const HEART_SMALL = ['##.##', '#####', '.###.', '..#..'];
/** A row-string sprite with a 1px dark outline so it reads on any ground. colorAt(rx, ry) picks each fill. */
function drawRows(ctx, rows, x0, y0, outline, colorAt) {
  const on = (rx, ry) => rows[ry]?.[rx] === '#';
  ctx.fillStyle = outline;
  rows.forEach((row, ry) => {
    for (let rx = -1; rx <= row.length; rx++) {
      if (on(rx, ry)) continue;
      if (on(rx - 1, ry) || on(rx + 1, ry) || on(rx, ry - 1) || on(rx, ry + 1)) ctx.fillRect(x0 + rx, y0 + ry, 1, 1);
    }
  });
  for (let rx = 0; rx < rows[0].length; rx++) if (on(rx, 0)) ctx.fillRect(x0 + rx, y0 - 1, 1, 1);
  const last = rows.length - 1;
  for (let rx = 0; rx < rows[last].length; rx++) if (on(rx, last)) ctx.fillRect(x0 + rx, y0 + last + 1, 1, 1);
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (!on(rx, ry)) continue;
      ctx.fillStyle = colorAt(rx, ry);
      ctx.fillRect(x0 + rx, y0 + ry, 1, 1);
    }
  });
}

function drawHeartFx(ctx, p, t, cam) {
  const rows = p.small ? HEART_SMALL : HEART;
  const pop = t < 0.15 ? t / 0.15 : 1;
  const x0 = Math.round(p.x - cam.x - rows[0].length / 2 + Math.sin(p.age * 5 + p.phase) * 1.5);
  const y0 = Math.round(p.y - cam.y - t * 14 + (1 - pop) * 4);
  ctx.globalAlpha = fade(t, 0.65) * pop;
  drawRows(ctx, rows, x0, y0, '#5a1e30', (rx, ry) => (ry === 1 && rx === 1 ? '#ffd0d8' : ry >= rows.length - 2 ? '#b83a52' : '#e8566e'));
  ctx.globalAlpha = 1;
}

const CLOUD = ['..###....', '.#####.#.', '#########', '.#######.'];
function drawCloud(ctx, p, t, cam) {
  const x0 = Math.round(p.x - cam.x - 4);
  const y0 = Math.round(p.y - cam.y - t * 6);
  const body = p.dark ? '#6f6a7c' : '#a7a3b2';
  const top = p.dark ? '#8d889a' : '#dcd8e4';
  ctx.globalAlpha = fade(t, 0.6);
  drawRows(ctx, CLOUD, x0, y0, P.ink, (rx, ry) => (ry === 0 || (ry === 1 && rx < 4) ? top : body));
  // a couple of drips fall from a hated gift's cloud
  if (p.dark) {
    ctx.fillStyle = P.waterLight;
    const d = Math.floor(p.age * 10) % 4;
    ctx.fillRect(x0 + 2, y0 + 5 + d, 1, 1);
    ctx.fillRect(x0 + 6, y0 + 5 + ((d + 2) % 4), 1, 1);
  }
  ctx.globalAlpha = 1;
}
