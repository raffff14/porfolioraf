// Phase 4 art: what a strange night leaves behind, and the evening sights. Behaviour is in world/nightWorld.js.
//   NIGHT_MAKERS        (variant, season) -> { canvas, ox, oy, shadow }, same contract as sprites.js MAKERS
//   drawNightOverlay    per-frame glints on those objects (screen pixels)
//   nightIconDrawer(id) 16x16 icons for the two new items and the Strange nights list
//   installNightLights  the fallen star's light (Atmosphere.lightsFor is wrapped, never replaced)
//   nightActors         dozing moths over the crops they slept on
//   drawNightSights     falling stars, winter ribbons, fireflies: screen space, after the night lighting. `calm` (Screen
//                       shake off, or the system asks for reduced motion) means fewer, slower, and nothing that blinks.
import { paint, selOutline, blob } from './pixel.js';
import { hash2 } from './noise.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
function make(w, h, ox, oy, shadow, fn, outline = true) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  if (outline) selOutline(c);
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}

const GLASS = ['#2c4a78', '#4a7ab0', '#86bce0', '#d0f0ff'];
const CLOTH = ['#5e4a30', '#8a6e46', '#b8986a', '#dcc496'];
const FROST = ['#5a86a8', '#8ab8d4', '#c0e0f0', '#f6fdff'];
const MUSH = [ // morel, chanterelle, porcini
  { cap: ['#4a3420', '#6e4e2e', '#94703f', '#bf9a60'], stem: '#e4d8b8', pits: true },
  { cap: ['#9a5a14', '#c87c1e', '#eaa234', '#ffd070'], stem: '#f0c060' },
  { cap: ['#4e2c18', '#743f20', '#98592e', '#c4854e'], stem: '#ecdfc4' },
];
const LEAFY = {
  spring: ['#2f6a34', '#4f9a44', '#8ccb63'], summer: ['#28602e', '#418a3e', '#6fb552'],
  fall: ['#8a3a22', '#c8642a', '#f0a83a'], winter: ['#6a5238', '#8f7450', '#b89a70'],
};

function mushroom(ctx, x, y, m, r) {
  px(ctx, x - 1, y, m.stem, 3, 5);
  px(ctx, x + 1, y, '#b8a888', 1, 5);
  blob(ctx, x, y - 1, r, r - 1, m.cap, x);
  if (m.pits) for (const [a, b] of [[-1, -2], [1, -1], [-2, 0], [0, 0], [2, 1]]) px(ctx, x + a, y - 1 + b, m.cap[0]);
}

/** A curled fern in ice: a spine with paired fronds. */
function fern(ctx, x, y, h, lean) {
  for (let i = 0; i < h; i++) {
    const sx = x + Math.round(lean * (i / h) ** 2 * 4);
    px(ctx, sx, y - i, FROST[1]);
    const w = Math.max(0, Math.round((h - i) * 0.42));
    if (i > 1 && i % 2 === 0) {
      px(ctx, sx - w, y - i - 1, FROST[2], w, 1), px(ctx, sx + 1, y - i - 1, FROST[2], w, 1);
      px(ctx, sx - w, y - i - 2, FROST[3]), px(ctx, sx + w, y - i - 2, FROST[3]);
    }
  }
}

// print shapes for "up"; the other three directions are turned from it
const PRINTS = {
  fox: [[1, 0], [3, 0], [0, 1], [4, 1], [1, 3], [2, 2], [3, 3], [2, 3], [1, 2], [3, 2]],
  hare: [[0, 0], [0, 1], [0, 2], [4, 0], [4, 1], [4, 2], [2, 4], [2, 5]],
  badger: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [1, 2], [2, 2], [3, 2], [1, 3], [2, 3], [3, 3]],
};
function night_print(variant, season) {
  const v = variant | 0;
  const shape = PRINTS[['fox', 'hare', 'badger'][(v >> 2) % 3]];
  const dir = v & 3;
  const snow = season === 'winter';
  return make(16, 16, 0, 0, null, (ctx) => {
    const turn = (x, y) => (dir === 0 ? [x, y] : dir === 1 ? [15 - y, x] : dir === 2 ? [15 - x, 15 - y] : [y, 15 - x]);
    for (const [ox, oy] of [[2, 9], [8, 2]]) {
      for (const [a, b] of shape) {
        const [x, y] = turn(ox + a, oy + b);
        px(ctx, x, y + 1, snow ? 'rgba(255,255,255,0.8)' : 'rgba(226,214,150,0.4)');
      }
      for (const [a, b] of shape) {
        const [x, y] = turn(ox + a, oy + b);
        px(ctx, x, y, snow ? 'rgba(84,112,150,0.85)' : 'rgba(58,42,24,0.72)');
      }
    }
  }, false);
}

export const NIGHT_MAKERS = {
  night_star() {
    return make(18, 17, -1, -2, { x: 8, y: 14, rx: 8, ry: 2 }, (ctx) => {
      px(ctx, 0, 13, '#4a3a2c', 18, 3), px(ctx, 2, 12, '#6a543e', 14, 1), px(ctx, 2, 16, '#33281e', 13, 1); // pushed-up earth
      blob(ctx, 9, 8, 6, 6, GLASS, 4);
      px(ctx, 6, 4, GLASS[3], 3, 2), px(ctx, 5, 6, GLASS[3], 1, 3);
      for (const [x, y] of [[9, 4], [10, 5], [10, 6], [11, 7], [10, 8], [9, 9], [9, 10], [8, 11], [12, 8], [13, 9]]) px(ctx, x, y, '#f4fcff'); // the seam
      px(ctx, 1, 12, GLASS[2], 2, 2), px(ctx, 15, 11, GLASS[2], 2, 3), px(ctx, 15, 11, GLASS[3]); // splinters
    });
  },
  night_mushroom(variant) {
    const m = MUSH[(variant | 0) % 3];
    return make(16, 16, 0, 0, { x: 8, y: 14, rx: 6, ry: 2 }, (ctx) => {
      mushroom(ctx, 8, 9, m, 5);
      mushroom(ctx, 3, 12, m, 2);
      mushroom(ctx, 13, 12, m, 2);
    });
  },
  night_fern(variant) {
    return make(16, 18, 0, -3, { x: 8, y: 14, rx: 6, ry: 2 }, (ctx) => {
      const k = variant & 1 ? -1 : 1;
      fern(ctx, 8 - k * 4, 16, 9, -k);
      fern(ctx, 8 + k * 4, 16, 10, k);
      fern(ctx, 8, 17, 15, k * 0.6);
    });
  },
  night_parcel() {
    return make(16, 14, 0, 1, { x: 8, y: 13, rx: 7, ry: 2 }, (ctx) => {
      px(ctx, 1, 4, CLOTH[2], 14, 9), px(ctx, 1, 4, CLOTH[3], 14, 2), px(ctx, 1, 11, CLOTH[1], 14, 2), px(ctx, 13, 5, CLOTH[1], 2, 7);
      px(ctx, 7, 3, '#c04a3a', 2, 10), px(ctx, 1, 8, '#c04a3a', 14, 1), px(ctx, 7, 3, '#e87a62', 1, 10); // red string
      px(ctx, 4, 1, '#c04a3a', 3, 2), px(ctx, 9, 1, '#c04a3a', 3, 2), px(ctx, 5, 2, CLOTH[3]), px(ctx, 10, 2, CLOTH[3]);
      px(ctx, 9, 5, '#fbf4e0', 5, 3), px(ctx, 10, 6, '#8a7a60', 3, 1); // the note
      px(ctx, 0, 12, '#3f7a4a', 4, 1), px(ctx, 11, 13, '#3f7a4a', 5, 1); // river weed
    });
  },
  night_windfall(variant, season) {
    const L = LEAFY[season] || LEAFY.spring;
    const v = (variant | 0) % 3;
    return make(16, 13, 0, 3, { x: 8, y: 13, rx: 7, ry: 2 }, (ctx) => {
      px(ctx, 1, 8, '#4a301e', 14, 3), px(ctx, 1, 8, '#7a5236', 14, 1), px(ctx, 14, 8, '#d8b080', 1, 3); // a branch
      for (let i = 0; i < 6; i++) px(ctx, 3 + i + v, 7 - i, '#5e3d26', 1, 2);
      for (let i = 0; i < 5; i++) px(ctx, 10 - v, 11 - i, '#6a4a30', 1, 1);
      for (let i = 0; i < 11; i++) {
        const x = 1 + hash2(i, v, 71) * 12;
        const y = 1 + hash2(i, v, 72) * 9;
        px(ctx, x, y, L[1], 3, 2), px(ctx, x, y, L[2], 2, 1), px(ctx, x + 2, y + 1, L[0]);
      }
      px(ctx, 5 + v * 2, 9, '#e8a83a', 2, 2), px(ctx, 5 + v * 2, 9, '#ffe08a'); // a bead of sap
    });
  },
  night_print,
  night_hollow(variant, season) {
    const L = LEAFY[season] || LEAFY.spring;
    return make(20, 14, -2, 2, { x: 8, y: 13, rx: 9, ry: 2 }, (ctx) => {
      blob(ctx, 10, 7, 9, 6, ['#33281e', '#5a432c', '#7a5c3c', '#9a7a52'], 9 + variant);
      px(ctx, 5, 6, '#1c1410', 10, 5), px(ctx, 6, 5, '#1c1410', 8, 1), px(ctx, 6, 11, '#1c1410', 8, 1);
      px(ctx, 7, 9, '#e8b84a', 2, 2), px(ctx, 10, 10, '#8ab8d4', 2, 1), px(ctx, 12, 8, '#c8504a', 1, 2), px(ctx, 7, 9, '#fff0b0');
      for (let i = 0; i < 12; i++) {
        const a = Math.PI + (i / 11) * Math.PI;
        px(ctx, 9 + Math.cos(a) * 8, 7 + Math.sin(a) * 5.4, L[i % 3], 3, 2);
      }
    });
  },
};

export const NIGHT_OVERLAY_TYPES = new Set(['night_star', 'night_fern', 'night_parcel', 'night_hollow']);
const GLINT = { night_star: [8, 3, '190,235,255'], night_fern: [8, 2, '235,250,255'], night_parcel: [11, 4, '255,246,214'], night_hollow: [7, 10, '255,232,150'] };
export function drawNightOverlay(ctx, obj, x, y, time = 0) {
  const g = GLINT[obj.type];
  if (!g) return;
  const k = (time * 0.42 + hash2(obj.tx | 0, obj.ty | 0, 7301)) % 1;
  if (k > 0.5) return;
  const s = 1 - Math.abs(k * 4 - 1);
  const gx = Math.round(x + g[0]);
  const gy = Math.round(y + g[1]);
  ctx.fillStyle = `rgba(${g[2]},${(0.3 + s * 0.7).toFixed(3)})`;
  const r = s > 0.6 ? 2 : s > 0.2 ? 1 : 0;
  ctx.fillRect(gx - r, gy, r * 2 + 1, 1);
  ctx.fillRect(gx, gy - r, 1, r * 2 + 1);
}

/** The star keeps a cool glow until it is opened (atmosphere.js light kind 5: always on). */
export function installNightLights(Atmosphere) {
  const proto = Atmosphere?.prototype;
  if (!proto?.lightsFor || proto.lightsFor.nights) return;
  const base = proto.lightsFor;
  const lightsFor = function lightsFor(map) {
    const e = base.call(this, map);
    if (e && !e.nightLights) {
      e.nightLights = true;
      for (const o of map.objects || []) if (o.type === 'night_star') e.lights.push({ x: o.tx * 16 + 8, y: o.ty * 16 + 6, r: 34, kind: 5, seed: o.tx * 5 + o.ty, obj: o });
    }
    return e;
  };
  lightsFor.nights = true;
  proto.lightsFor = lightsFor;
}

// ------------------------------------------------------------------ icons
const star4 = (ctx, x, y, c, core = '#ffffff') => {
  px(ctx, x - 2, y, c, 5, 1), px(ctx, x, y - 2, c, 1, 5), px(ctx, x, y, core);
};
const ICONS = {
  skyglass(ctx) {
    for (let i = 0; i < 12; i++) px(ctx, 8 - Math.min(4, Math.floor(i * 0.7)), 2 + i, GLASS[2], Math.min(4, Math.floor(i * 0.7)) + Math.min(4, Math.floor((12 - i) * 0.8)), 1);
    px(ctx, 7, 4, GLASS[3], 1, 7), px(ctx, 6, 7, GLASS[3], 1, 5), px(ctx, 10, 6, GLASS[1], 2, 5), px(ctx, 8, 13, GLASS[1], 3, 1);
    px(ctx, 3, 10, GLASS[2], 2, 4), px(ctx, 3, 10, GLASS[3], 1, 2), px(ctx, 12, 11, GLASS[1], 2, 3);
    px(ctx, 9, 8, '#ffffff'), px(ctx, 8, 10, '#ffffff');
  },
  frost_fern(ctx) {
    fern(ctx, 6, 15, 14, 1);
    px(ctx, 5, 14, FROST[0], 3, 1);
  },
  night_parcel(ctx) {
    const s = NIGHT_MAKERS.night_parcel();
    ctx.drawImage(s.canvas, -1, 0);
  },
  night_tracks(ctx) {
    for (const [ox, oy] of [[1, 9], [6, 4], [10, 0]]) for (const [a, b] of PRINTS.fox) px(ctx, ox + a, oy + b + 1, '#6a4e30');
  },
  night_stars(ctx) {
    px(ctx, 0, 0, '#1e2450', 16, 16), px(ctx, 0, 11, '#2e3a70', 16, 5);
    for (const [x, y, n] of [[13, 1, 7], [8, 6, 6]]) for (let i = 0; i < n; i++) px(ctx, x - i, y + i, i > n - 3 ? '#ffffff' : i > n - 5 ? '#ffe8a0' : '#8a90c8', 1, 1);
    star4(ctx, 4, 4, '#c8d0ff'), px(ctx, 12, 11, '#c8d0ff'), px(ctx, 10, 2, '#c8d0ff');
  },
  night_ribbons(ctx) {
    px(ctx, 0, 0, '#141c40', 16, 16);
    for (let x = 0; x < 16; x++) {
      const y = 3 + Math.round(Math.sin(x * 0.6) * 2);
      px(ctx, x, y, '#2f8a70', 1, 6), px(ctx, x, y + 3, '#5ad0a0', 1, 3), px(ctx, x, y + 6, '#c8ffe0');
      if (x % 2) px(ctx, x, y, '#a05a90', 1, 2);
    }
    px(ctx, 0, 14, '#dfeaf4', 16, 2);
  },
  night_fireflies(ctx) {
    px(ctx, 0, 0, '#1c2c3c', 16, 16), px(ctx, 0, 11, '#2c5278', 16, 5);
    for (const [x, y] of [[4, 4], [11, 3], [8, 8], [13, 9], [2, 10]]) star4(ctx, x, y, '#9ab83a', '#f8ffb0');
    px(ctx, 4, 13, '#c8d870', 2, 1), px(ctx, 11, 14, '#c8d870', 2, 1);
  },
};
export const nightIconDrawer = (id) => (Object.hasOwn(ICONS, id) ? ICONS[id] : null);

// ------------------------------------------------------------------ moths on the crops
function moth(ctx, x, y, open, alpha) {
  ctx.globalAlpha = alpha * 0.28;
  px(ctx, x - 3, y - 3, '#beff96', 7, 6);
  ctx.globalAlpha = alpha;
  const w = open ? 3 : 1;
  px(ctx, x - w, y - 1, '#e6ffc8', w, 2), px(ctx, x + 1, y - 1, '#e6ffc8', w, 2);
  px(ctx, x - w, y, '#a8d87a', 1, 1), px(ctx, x + w, y, '#a8d87a', 1, 1);
  px(ctx, x, y - 1, '#6a7a4a', 1, 3);
  ctx.globalAlpha = 1;
}
export function nightActors(world, time = 0) {
  return world.mothsOnCrops(world.map.id, time).map((m) => ({
    x: m.x, y: m.y + 9, noShadow: true, // just in front of its crop
    draw: (ctx, cx, cy) => {
      const x = Math.round(m.x - cx);
      const y = Math.round(m.y - cy);
      const k = (time * 0.5 + (m.seed % 17) / 17) % 1; // dust left on the leaves, all day
      if (k < 0.4) px(ctx, x - 5 + (m.seed % 11), y + 5 - Math.round(k * 6), '#e8ffb8');
      if (m.fly == null) moth(ctx, x, y - 1, Math.sin(time * 1.6 + m.seed) > 0.55, 1);
      else if (m.fly < 1) moth(ctx, x + Math.round(Math.sin(m.fly * 9 + m.seed) * 9), y - Math.round(m.fly * 46), Math.sin(time * 26 + m.seed) > 0, 1 - m.fly);
    },
  }));
}

// ------------------------------------------------------------------ evening sights
let RIBBON = null;
function ribbonStrips() {
  if (RIBBON) return RIBBON;
  RIBBON = [['90,240,180', '200,120,220'], ['110,220,240', '120,240,170']].map(([low, high]) => paint(1, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, `rgba(${high},0)`), g.addColorStop(0.45, `rgba(${high},0.35)`), g.addColorStop(0.85, `rgba(${low},0.9)`), g.addColorStop(1, `rgba(${low},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 64);
  }));
  return RIBBON;
}

function drawStars(ctx, w, h, t, a, strong, calm) {
  const n = calm ? 4 : strong ? 18 : 11;
  for (let i = 0; i < n; i++) {
    const period = (calm ? 7 : 2.6) + hash2(i, 1, 811) * 3.4;
    const u = t / period + hash2(i, 2, 811);
    const k = Math.floor(u);
    const life = calm ? 1.8 : 0.9 + hash2(i, k, 812) * 0.6; // seconds
    const p = ((u - k) * period) / life;
    if (p >= 1) continue;
    const len = 90 + hash2(i, k, 813) * 80;
    const hx = hash2(i, k, 814) * (w + 80) - len * 0.86 * p;
    const hy = hash2(i, k, 815) * h * 0.55 - 10 + len * 0.5 * p;
    const fade = Math.sin(Math.PI * Math.min(1, p + 0.08)) * a * (calm ? 0.6 : 1);
    ctx.fillStyle = `rgba(200,216,255,${(fade * 0.22).toFixed(3)})`; // a small halo round the head
    ctx.fillRect(Math.round(hx) - 2, Math.round(hy) - 1, 6, 4), ctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 2, 4, 6);
    for (let s = 15; s >= 0; s--) { // the tail first, the head last
      ctx.fillStyle = `rgba(${s < 3 ? '255,250,226' : '176,200,255'},${(fade * (1 - s / 16) ** 0.8).toFixed(3)})`;
      ctx.fillRect(Math.round(hx + s * 2.6), Math.round(hy - s * 1.5), s < 2 ? 2 : 3, s < 2 ? 2 : 1);
    }
  }
}

function drawRibbons(ctx, w, h, t, a, calm) {
  const strips = ribbonStrips();
  const s = calm ? t * 0.05 : t * 0.22;
  for (let b = 0; b < 2; b++) {
    const base = h * (0.06 + b * 0.17);
    for (let x = 0; x < w; x += 4) {
      const y = base + Math.sin(x * 0.011 + s + b * 2.1) * 16 + Math.sin(x * 0.031 - s * 1.7 + b) * 6;
      const tall = 44 + Math.sin(x * 0.02 + s * 0.8 + b * 4) * 18;
      ctx.globalAlpha = a * (0.15 + 0.11 * Math.sin(x * 0.045 + s * 2.3 + b * 3));
      ctx.drawImage(strips[b], x, Math.round(y), 4, Math.round(tall));
    }
  }
  ctx.globalAlpha = 1;
}

const shores = new WeakMap(); // map -> [[x, y]] every other water tile, in pixels
function waterOf(map) {
  let list = shores.get(map);
  if (!list) {
    list = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) if ((x + y) % 2 && map.groundAt(x, y) === 4) list.push([x * 16, y * 16]);
    shores.set(map, list);
  }
  return list;
}
function drawFireflies(ctx, map, cam, w, h, t, a, calm) {
  for (const [wx, wy] of waterOf(map)) {
    if (wx < cam.x - 40 || wy < cam.y - 40 || wx > cam.x + w + 40 || wy > cam.y + h + 40) continue;
    const q = hash2(wx, wy, 821);
    if (q < 0.25) continue;
    const ph = q * 40;
    const sp = calm ? 0.12 : 0.35 + q * 0.3;
    const x = Math.round(wx + 8 + Math.sin(t * sp + ph) * 18 + Math.sin(t * sp * 2.3 + ph * 2) * 5 - cam.x);
    const y = Math.round(wy + Math.cos(t * sp * 0.8 + ph) * 11 - 6 - cam.y);
    const f = a * (calm ? 0.55 : Math.max(0, Math.sin(t * (0.9 + q) + ph * 3)) ** 1.5);
    if (f < 0.05) continue;
    ctx.fillStyle = `rgba(206,240,90,${(f * 0.2).toFixed(3)})`;
    ctx.fillRect(x - 2, y - 1, 5, 3), ctx.fillRect(x - 1, y - 2, 3, 5);
    ctx.fillStyle = `rgba(250,255,176,${f.toFixed(3)})`;
    ctx.fillRect(x, y, 1, 1);
    ctx.fillStyle = `rgba(206,240,90,${(f * 0.16).toFixed(3)})`;
    ctx.fillRect(x - 1, y + 13, 3, 1); // its light on the water
  }
}

const softMotion = () => {
  try {
    return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  } catch {
    return false;
  }
};
/** cam in world pixels; w, h the view. Fades in and out over the first and last 20 minutes. */
export function drawNightSights(ctx, world, cam, w, h, time = 0, { calm = false } = {}) {
  const s = world.sightNow?.();
  if (!s) return;
  const m = world.clock.minutes;
  const a = Math.max(0, Math.min(1, (m - s.from) / 20, (s.to - m) / 20));
  if (a <= 0) return;
  calm ||= softMotion();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (s.id === 'starshower') drawStars(ctx, w, h, time, a, s.strong, calm);
  else if (s.id === 'ribbons') drawRibbons(ctx, w, h, time, a, calm);
  else drawFireflies(ctx, world.map, cam, w, h, time, a, calm);
  ctx.restore();
}
