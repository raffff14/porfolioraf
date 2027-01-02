// Phase 3 mines art: the glowcap, the two placeable lamps, and everything a bomb needs on screen (fuse, blinking
// reach, flash), glow jars and goods a blast left behind. Behaviour is in world/deepWorld.js.
//   DEEP_MAKERS       (variant) -> { canvas, ox, oy, shadow }, same contract as sprites.js MAKERS
//   drawDeepUnder     ground layer: the warning area under a lit bomb
//   deepActors        y-sorted actors (bombs, jars, dropped goods); drawBlasts goes on top of them
//   deepLights        extra lights for Atmosphere.drawLighting; installDeepLights adds the placed objects' lights
import { paint, selOutline, blob } from './pixel.js';
import { itemIcon } from './icons.js';
import { BOMBS, FUSE_SECONDS, JAR_LIGHT } from '../data/deep.js';
import { blastTiles, blinkOn } from '../systems/Blast.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function make(w, h, ox, oy, shadow, fn) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  selOutline(c);
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}

const CAP = ['#1e5a6a', '#2f8a9c', '#4ab8c8', '#a0f0ec'];
function shroom(ctx, x, y, r) {
  px(ctx, x - 1, y, '#d8e8e0', 2, 5);
  px(ctx, x, y, '#9ab8b0', 1, 5);
  blob(ctx, x, y - 1, r, Math.max(2, r - 1), CAP, x * 3 + y);
  px(ctx, x - 1, y - 2, '#e0fff8');
  if (r > 3) px(ctx, x + 2, y - 1, '#e0fff8');
}

export const DEEP_MAKERS = {
  glowcap(variant) {
    const sets = [[[8, 9, 4], [3, 11, 2]], [[5, 9, 3], [11, 10, 3]], [[8, 10, 3], [13, 11, 2], [3, 10, 2]]];
    return make(16, 16, 0, 0, { x: 8, y: 14, rx: 6, ry: 2 }, (ctx) => {
      for (const [x, y, r] of sets[(variant | 0) % 3]) shroom(ctx, x, y, r);
    });
  },
  moth_lamp() {
    return make(14, 24, 1, -9, { x: 8, y: 15, rx: 5, ry: 2 }, (ctx) => {
      px(ctx, 6, 0, '#6a3a22', 2, 2);
      px(ctx, 3, 2, '#a8602e', 8, 2);
      px(ctx, 2, 4, '#d8904c', 10, 1);
      px(ctx, 3, 5, '#ffe9b0', 8, 11);
      px(ctx, 3, 5, '#fff8dc', 3, 10);
      px(ctx, 2, 5, '#a8602e', 1, 11);
      px(ctx, 11, 5, '#6a3a22', 1, 11);
      px(ctx, 4, 8, '#c0a8e0', 2, 4);
      px(ctx, 8, 8, '#c0a8e0', 2, 4);
      px(ctx, 4, 8, '#e8dcff', 1, 2);
      px(ctx, 6, 7, '#8a70b0', 2, 6);
      px(ctx, 1, 16, '#d8904c', 12, 2);
      px(ctx, 1, 18, '#a8602e', 12, 3);
      px(ctx, 2, 21, '#6a3a22', 10, 2);
    });
  },
  wisp_bowl() {
    return make(16, 20, 0, -5, { x: 8, y: 15, rx: 7, ry: 2 }, (ctx) => {
      blob(ctx, 8, 12, 7, 6, ['#5e3626', '#84503a', '#a86a4a', '#d89a72'], 5);
      ctx.clearRect(-1, -1, 18, 11);
      px(ctx, 1, 9, '#e0a880', 14, 1);
      px(ctx, 2, 10, '#3a201a', 12, 2);
      px(ctx, 4, 10, '#7a7280', 8, 1);
      px(ctx, 6, 10, '#f6a040', 4, 2);
      px(ctx, 7, 10, '#fff0c0', 2, 1);
      for (const [x, y] of [[7, 8], [8, 7], [9, 6], [8, 5], [7, 4], [7, 3], [5, 7], [4, 6], [11, 7], [11, 5]]) px(ctx, x, y, y > 5 ? '#c8c0cc' : '#8f8796');
      px(ctx, 4, 18, '#5e3626', 8, 1);
    });
  },
};

// atmosphere.js light kinds: 0 LAMP (on after dusk), 5 CRYSTAL (cool, always on)
const LIGHTS = { glowcap: [8, 8, 26, 5], moth_lamp: [8, 0, 52, 0], wisp_bowl: [8, 2, 40, 0] };
/** Wrapped, never replaced (same way as installModernLights). PlayScene calls it once at load. */
export function installDeepLights(Atmosphere) {
  const proto = Atmosphere?.prototype;
  if (!proto?.lightsFor || proto.lightsFor.deep) return;
  const base = proto.lightsFor;
  const lightsFor = function lightsFor(map) {
    const e = base.call(this, map);
    if (e && !e.deepLights) {
      e.deepLights = true;
      for (const o of map.objects || []) {
        const L = LIGHTS[o.type];
        if (L) e.lights.push({ x: o.tx * 16 + L[0], y: o.ty * 16 + L[1], r: L[2], kind: L[3], seed: o.tx * 7 + o.ty * 5, obj: o });
      }
    }
    return e;
  };
  lightsFor.deep = true;
  proto.lightsFor = lightsFor;
}

/** The reach of every lit bomb, blinking faster as the fuse runs down. */
export function drawDeepUnder(ctx, world, cx, cy) {
  const map = world.map;
  for (const b of world.deepLive?.bombs || []) {
    const on = blinkOn(b.t);
    const late = 1 - b.t / FUSE_SECONDS;
    ctx.fillStyle = on ? `rgba(255,120,70,${(0.26 + late * 0.24).toFixed(3)})` : 'rgba(255,190,120,0.10)';
    for (const t of blastTiles(b.tx, b.ty, BOMBS[b.type].r)) if (map.inBounds(t.x, t.y)) ctx.fillRect(t.x * 16 - cx + 1, t.y * 16 - cy + 1, 14, 14);
  }
}

export function deepActors(world, time = 0) {
  const live = world.deepLive;
  if (!world.map?.mine || !live) return [];
  const out = [];
  for (const j of live.jars) out.push({ x: j.tx * 16 + 8, y: j.ty * 16 + 14, shadow: { rx: 5, ry: 2 }, draw: (c, cx, cy) => c.drawImage(itemIcon('glow_jar'), Math.round(j.tx * 16 - cx), Math.round(j.ty * 16 - 1 - cy)) });
  live.piles.forEach((q, i) => {
    const x = q.x - 8 + ((i % 3) - 1) * 7;
    const y = q.y - 6 + (Math.floor(i / 3) % 3) * 4;
    out.push({ x: x + 8, y: y + 13, shadow: { rx: 4, ry: 1 }, draw: (c, cx, cy) => c.drawImage(itemIcon(q.id, q.quality), Math.round(x - cx), Math.round(y - cy + Math.sin(time * 3 + i) * 1)) });
  });
  for (const b of live.bombs) {
    out.push({
      x: b.tx * 16 + 8, y: b.ty * 16 + 14, shadow: { rx: 5, ry: 2 },
      draw: (c, cx, cy) => {
        const x = Math.round(b.tx * 16 - cx);
        const y = Math.round(b.ty * 16 - 1 - cy);
        c.drawImage(itemIcon(b.type), x, y);
        const k = Math.floor(time * 18) % 3; // the fuse spits
        px(c, x + 10 + k, y - k, k ? '#ffd070' : '#ffffff', 2, 2);
        px(c, x + 12 - k, y + 1 - k, '#f6a040');
        if (blinkOn(b.t)) {
          c.globalAlpha = 0.45;
          px(c, x + 5, y + 6, '#ff5a3a', 6, 6);
          c.globalAlpha = 1;
        }
      },
    });
  }
  return out;
}

/** The flash and the ring of dust, screen space. */
export function drawBlasts(ctx, world, cam) {
  for (const b of world.deepLive?.blasts || []) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    const R = (b.r + 0.5) * 16;
    const e = 1 - (1 - b.t) ** 2;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - b.t * 1.2);
    for (const [k, col] of [[1, '#e8602a'], [0.75, '#f6a040'], [0.45, '#fff0c0']]) {
      const r = R * e * k;
      ctx.fillStyle = col;
      for (let i = -Math.round(r); i <= r; i += 2) {
        const s = Math.round(Math.sqrt(Math.max(0, r * r - i * i)));
        if (b.t < 0.45 || k === 1) ctx.fillRect(Math.round(x) - s, Math.round(y) + i, b.t < 0.45 ? s * 2 : 3, 2);
        if (b.t >= 0.45 && k === 1) ctx.fillRect(Math.round(x) + s - 3, Math.round(y) + i, 3, 2);
      }
    }
    ctx.fillStyle = '#8c8580';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + b.r;
      const s = 4 - Math.floor(b.t * 3);
      ctx.fillRect(Math.round(x + Math.cos(a) * R * e - s / 2), Math.round(y + Math.sin(a) * R * e * 0.8 - s / 2 - b.t * 6), s, s);
    }
    ctx.restore();
  }
}

export function deepLights(world) {
  const live = world.deepLive;
  if (!world.map?.mine || !live) return [];
  return [
    ...live.jars.map((j) => ({ x: j.tx * 16 + 8, y: j.ty * 16 + 6, r: JAR_LIGHT, seed: j.tx })),
    ...live.bombs.map((b) => ({ x: b.tx * 16 + 8, y: b.ty * 16 + 4, r: blinkOn(b.t) ? 44 : 26, seed: b.tx })),
    ...live.blasts.map((b) => ({ x: b.x, y: b.y, r: (b.r + 2.5) * 16, a: 1 - b.t })),
  ];
}
