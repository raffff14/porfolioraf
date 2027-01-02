// T6 night sky art: the telescope's sky panel and eyepiece close-ups. Original procedural pixel art.
// drawSkyView(ctx, x, y, w, h, { season, minutes, day, seed, objects, selected, time })
// drawSkyObject(ctx, id, cx, cy, r, time)
// skyPosition(id, w, h, time = 0) -> { x, y }   (own_satellite moves, so pass the same time you drew with)
import { makeCanvas } from './pixel.js';

const SEASON_IX = { spring: 0, summer: 1, fall: 2, winter: 3 };
const TREE_FRAC = 0.12; // bottom share of the panel taken by the tree line

/** While set, px() only paints pixels for which CLIP(x, y) is true (sky panel bounds, eyepiece circle). */
let CLIP = null;
function px(ctx, x, y, c, w = 1, h = 1) {
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = c;
  if (!CLIP) {
    ctx.fillRect(x, y, w, h);
    return;
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (CLIP(x + i, y + j)) ctx.fillRect(x + i, y + j, 1, 1);
}
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const a = p(c1), b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], clamp(t, 0, 1)))).join(',')})`;
}

// ---- where things sit in the sky panel --------------------------------------------------
// Fractions of the panel width and of the sky height (above the tree line).
const SPOTS = {
  moon: [0.8, 0.3],
  evening_star: [0.13, 0.66],
  red_wanderer: [0.58, 0.42],
  ringed_wanderer: [0.4, 0.3],
  banded_giant: [0.68, 0.56],
  the_heron: [0.24, 0.24],
  the_shepherd: [0.3, 0.5],
  milky_river: [0.5, 0.38],
  emberfall: [0.62, 0.2],
  autumn_comet: [0.2, 0.42],
  twin_clusters: [0.48, 0.14],
  the_veil: [0.88, 0.12],
  whirl_galaxy: [0.09, 0.16],
  jewel_box: [0.9, 0.52],
};
const isMoon = (id) => String(id).startsWith('moon_');

/** Where drawSkyView draws an object (panel-relative pixels), for hit-testing. */
export function skyPosition(id, w, h, time = 0) {
  const skyH = h * (1 - TREE_FRAC);
  if (id === 'own_satellite') {
    const t = ((time / 14) % 1 + 1) % 1; // crosses the sky every 14 s
    return { x: Math.round(lerp(w * 0.04, w * 0.96, t)), y: Math.round(skyH * (0.7 - Math.sin(t * Math.PI) * 0.5)) };
  }
  const spot = SPOTS[isMoon(id) ? 'moon' : id];
  if (spot) return { x: Math.round(clamp(spot[0] * w, 6, w - 6)), y: Math.round(clamp(spot[1] * skyH, 6, skyH - 4)) };
  const hsh = hashStr(id);
  return { x: Math.round(w * (0.1 + (hsh % 80) / 100)), y: Math.round(skyH * (0.1 + ((hsh >>> 8) % 60) / 100)) };
}

/** Lit share boundary for a moon of a given day: t = 1 new (dark) .. -1 full; waxing lights the right side. */
function moonPhase(day) {
  const a = (2 * Math.PI * (clamp(day || 15, 1, 28) - 1)) / 28;
  return { t: Math.cos(a), waxing: a <= Math.PI };
}
const MOON_FOR_ID = { moon_crescent: 5, moon_half: 8, moon_gibbous: 11, moon_full: 15 };

/** Paint a moon disc of radius R centred at (cx, cy), phase t / waxing, with seeded maria. */
function paintMoon(ctx, cx, cy, R, t, waxing, detail) {
  const r2 = R * R;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) {
    for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy > r2) continue;
      const half = Math.sqrt(r2 - dy * dy);
      const sx = waxing ? dx : -dx; // lit side to the right when waxing
      const lit = sx >= t * half;
      if (!lit) {
        if (detail) px(ctx, x, y, '#14182a'); // earthshine
        continue;
      }
      // maria: soft darker patches; craters near the terminator
      const m = Math.sin(dx * 0.35 + 1.3) * Math.cos(dy * 0.3 - 0.4) + Math.sin((dx + dy) * 0.18);
      const edge = sx - t * half;
      let c = m > 0.9 ? '#b8b4a8' : m > 0.3 ? '#d4d0c4' : '#ebe8de';
      if (detail && edge < 2.2 && ((x * 7 + y * 13) % 11) < 2) c = '#8a877e';
      if (detail && Math.hypot(dx, dy) > R - 1.2) c = c === '#ebe8de' ? '#d8d5ca' : c; // soft limb
      px(ctx, x, y, c);
    }
  }
}

// ---- background (cached per size/seed/season/twilight/moonlight) -------------------------
const bgCache = new Map();
function background(w, h, seed, season, twilight, moonGlow) {
  const key = `${w}x${h}:${seed}:${season}:${twilight}:${moonGlow}`;
  let c = bgCache.get(key);
  if (c) return c;
  if (bgCache.size > 40) bgCache.clear();
  c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const skyH = Math.round(h * (1 - TREE_FRAC));
  const tw = twilight / 4; // 0 deep night .. 1 just after sunset
  for (let y = 0; y < h; y++) {
    const k = y / skyH;
    const top = mix('#04061a', '#1a2350', tw);
    const low = mix(mix('#141c3e', '#5a3e6a', tw), '#c06a4a', tw * tw * 0.8);
    px(ctx, 0, y, mix(top, low, Math.pow(k, 1.6)), w, 1);
  }
  // stars: fewer faint ones in twilight and moonlight
  const r = rng(seed * 7 + SEASON_IX[season] * 9973 + 1);
  const n = Math.round((w * h) / 70);
  const faintCut = 0.35 + tw * 0.45 + moonGlow * 0.12;
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * w);
    const y = Math.floor(r() * skyH * 0.98);
    const b = r();
    if (b < faintCut) continue;
    const col = b > 0.97 ? '#ffffff' : b > 0.9 ? (r() < 0.3 ? '#ffe8c8' : '#dfe8ff') : b > 0.7 ? '#9aa6c8' : '#5a6488';
    px(ctx, x, y, col);
    if (b > 0.985) {
      px(ctx, x - 1, y, 'rgba(200,215,255,0.35)');
      px(ctx, x + 1, y, 'rgba(200,215,255,0.35)');
      px(ctx, x, y - 1, 'rgba(200,215,255,0.35)');
      px(ctx, x, y + 1, 'rgba(200,215,255,0.35)');
    }
  }
  // tree line + a hint of the farm roof
  const tr = rng(seed + 31);
  let tx = 0;
  while (tx < w) {
    const tw2 = 4 + Math.floor(tr() * 7);
    const th = Math.round(h * TREE_FRAC * (0.55 + tr() * 0.9));
    const pine = tr() < 0.5;
    for (let i = 0; i < tw2; i++) {
      const d = Math.abs(i - tw2 / 2) / (tw2 / 2);
      const hh = Math.round(th * (pine ? 1 - d : Math.sqrt(1 - d * d)));
      px(ctx, tx + i, h - hh - 1, '#060a10', 1, hh + 1);
    }
    tx += tw2 - 1;
  }
  px(ctx, 0, h - 2, '#04070c', w, 2);
  bgCache.set(key, c);
  return c;
}

// ---- small sky-view glyphs -----------------------------------------------------------
const CONSTELLATIONS = {
  // star offsets (px) and the lines joining them
  the_heron: { stars: [[0, 0], [3, 4], [5, 9], [9, 11], [14, 10], [11, 15], [16, 16]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [4, 6]] },
  the_shepherd: { stars: [[0, 0], [3, 1], [6, 2], [-4, -7], [10, -6], [-3, 8], [9, 9], [12, -10]], lines: [[0, 1], [1, 2], [3, 0], [2, 4], [0, 5], [2, 6], [4, 7]] },
};
function line(ctx, x0, y0, x1, y1, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0;
  for (let i = 0; i <= n; i++) px(ctx, Math.round(lerp(x0, x1, i / (n || 1))), Math.round(lerp(y0, y1, i / (n || 1))), c);
}
function drawConstellation(ctx, id, ax, ay, scale = 1, faint = 'rgba(140,170,230,0.32)', star = '#e8eeff') {
  const k = CONSTELLATIONS[id];
  const pts = k.stars.map(([dx, dy]) => [ax + dx * scale - 8 * scale, ay + dy * scale - 8 * scale]);
  for (const [a, b] of k.lines) line(ctx, pts[a][0], pts[a][1], pts[b][0], pts[b][1], faint);
  for (const [x, y] of pts) {
    px(ctx, x, y, star);
    if (scale > 1.5) {
      px(ctx, x - 1, y, 'rgba(220,230,255,0.5)');
      px(ctx, x + 1, y, 'rgba(220,230,255,0.5)');
      px(ctx, x, y - 1, 'rgba(220,230,255,0.5)');
      px(ctx, x, y + 1, 'rgba(220,230,255,0.5)');
    }
  }
}
function smudge(ctx, x, y, r, col) {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const d = Math.hypot(i, j) / r;
    if (d > 1) continue;
    px(ctx, x + i, y + j, col.replace('A', (0.45 * (1 - d)).toFixed(3)));
  }
}
function glyph(ctx, id, x, y, opts) {
  const { time = 0, day = 15, w, h } = opts;
  if (isMoon(id)) {
    const ph = moonPhase(day);
    smudge(ctx, x, y, 9, 'rgba(230,230,210,A)');
    paintMoon(ctx, x, y, 5, ph.t, ph.waxing, false);
    return 6;
  }
  switch (id) {
    case 'evening_star':
      smudge(ctx, x, y, 4, 'rgba(255,250,220,A)');
      px(ctx, x - 1, y, '#ffffff', 3, 1), px(ctx, x, y - 1, '#ffffff', 1, 3);
      return 3;
    case 'red_wanderer':
      smudge(ctx, x, y, 3, 'rgba(255,140,90,A)');
      px(ctx, x, y, '#ff9a6a', 2, 2), px(ctx, x, y, '#ffd0b0');
      return 3;
    case 'ringed_wanderer':
      smudge(ctx, x, y, 3, 'rgba(255,230,160,A)');
      px(ctx, x, y, '#f0d890', 2, 2), px(ctx, x - 1, y + 1, '#c8b070'), px(ctx, x + 2, y, '#c8b070');
      return 3;
    case 'banded_giant':
      smudge(ctx, x, y, 3, 'rgba(255,240,210,A)');
      px(ctx, x, y, '#f8ecd8', 2, 2);
      for (const d of [-6, -4, 4, 7]) px(ctx, x + d, y + 1, '#b8c0d8');
      return 3;
    case 'the_heron':
    case 'the_shepherd':
      drawConstellation(ctx, id, x, y, 1);
      return 10;
    case 'milky_river':
      return 8; // drawn as a band behind everything
    case 'emberfall': {
      for (let k = 0; k < 3; k++) {
        const ph = ((time * 0.45 + k * 0.37) % 1 + 1) % 1;
        if (ph > 0.35) continue;
        const ang = 0.6 + k * 1.9 + Math.floor(time * 0.45 + k * 0.37) * 2.3;
        const len = 10 + k * 4;
        const t = ph / 0.35;
        const sx = x + Math.cos(ang) * (4 + t * 12), sy = y + Math.sin(ang) * (4 + t * 12);
        for (let i = 0; i < len; i++) {
          const a = ((1 - i / len) * (1 - t) * 0.9).toFixed(3);
          px(ctx, sx - Math.cos(ang) * i * 0.8, sy - Math.sin(ang) * i * 0.8, `rgba(255,${200 - i * 4},${150 - i * 6},${a})`);
        }
      }
      px(ctx, x, y, 'rgba(255,200,150,0.25)');
      return 6;
    }
    case 'autumn_comet':
      for (let i = 1; i < 16; i++) {
        const a = (0.4 * (1 - i / 16)).toFixed(3);
        px(ctx, x + i, y - Math.round(i * 0.45), `rgba(180,220,255,${a})`, 1, 2);
      }
      smudge(ctx, x, y, 3, 'rgba(200,240,255,A)');
      px(ctx, x, y, '#f0fbff');
      return 4;
    case 'twin_clusters':
      smudge(ctx, x - 3, y, 2, 'rgba(200,215,255,A)');
      smudge(ctx, x + 3, y + 1, 2, 'rgba(200,215,255,A)');
      return 5;
    case 'the_veil':
      smudge(ctx, x, y, 4, 'rgba(120,220,210,A)');
      return 5;
    case 'whirl_galaxy':
      smudge(ctx, x, y, 3, 'rgba(230,225,255,A)');
      px(ctx, x, y, 'rgba(255,255,255,0.6)');
      return 4;
    case 'jewel_box':
      smudge(ctx, x, y, 2, 'rgba(190,210,255,A)');
      px(ctx, x + 1, y, '#ff8a70');
      return 4;
    case 'own_satellite':
      px(ctx, x, y, '#ffffff');
      px(ctx, x - 1, y, 'rgba(255,255,255,0.3)');
      return 3;
    default:
      px(ctx, x, y, '#ffffff');
      return 3;
  }
}

function milkyBand(ctx, x, y, w, h, seed) {
  const skyH = h * (1 - TREE_FRAC);
  const r = rng(seed + 77);
  for (let i = 0; i < w; i += 1) {
    const cy = skyH * 0.95 - (i / w) * skyH * 0.9; // rises from bottom-left to top-right
    const width = skyH * 0.12;
    for (let k = 0; k < 6; k++) {
      const yy = cy + (r() - 0.5) * width * 2;
      if (yy < 0 || yy >= skyH) continue;
      const dust = Math.abs(yy - cy) < width * 0.12 && r() < 0.6;
      px(ctx, x + i, y + yy, dust ? 'rgba(10,10,25,0.35)' : `rgba(200,210,255,${(0.08 + r() * 0.12).toFixed(3)})`);
    }
  }
}

/** The night-sky panel. Cheap: the background is cached; objects are a handful of pixels each. */
export function drawSkyView(ctx, x, y, w, h, opts = {}) {
  x = Math.round(x);
  y = Math.round(y);
  w = Math.max(8, Math.round(w));
  h = Math.max(8, Math.round(h));
  const { season = 'spring', minutes = 22 * 60, day = 15, seed = 1, objects = [], selected = null, time = 0 } = opts;
  const twilight = clamp(Math.round(((21 * 60 + 30 - minutes) / 90) * 4), 0, 4);
  const ph = moonPhase(day);
  const moonUp = objects.some(isMoon);
  const moonGlow = moonUp ? clamp(Math.round((1 - ph.t) * 1.5), 0, 3) : 0;
  ctx.drawImage(background(w, h, seed | 0, SEASON_IX[season] != null ? season : 'spring', twilight, moonGlow), x, y);
  const cx0 = x, cy0 = y, cx1 = x + w, cy1 = y + h;
  CLIP = (a, b) => a >= cx0 && b >= cy0 && a < cx1 && b < cy1;
  try {
    drawSkyContents(ctx, x, y, w, h, { season, minutes, day, seed, objects, selected, time });
  } finally {
    CLIP = null;
  }
}

function drawSkyContents(ctx, x, y, w, h, { day, seed, objects, selected, time }) {
  // a few stars twinkle
  const tr = rng((seed | 0) + 5);
  const skyH = h * (1 - TREE_FRAC);
  for (let i = 0; i < 6; i++) {
    const sx = Math.floor(tr() * w), sy = Math.floor(tr() * skyH * 0.9);
    if (Math.sin(time * (1.5 + i * 0.7) + i * 2) > 0.6) px(ctx, x + sx, y + sy, '#ffffff');
  }
  if (objects.includes('milky_river')) milkyBand(ctx, x, y, w, h, seed | 0);
  for (const id of objects) {
    const p = skyPosition(id, w, h, time);
    const r = glyph(ctx, id, x + p.x, y + p.y, { time, day, w, h });
    if (id === selected) {
      const rr = r + 3;
      for (let a = 0; a < 40; a++) {
        if (a % 5 === 4) continue; // dashed ring
        const ang = (a / 40) * Math.PI * 2;
        px(ctx, x + p.x + Math.cos(ang) * rr, y + p.y + Math.sin(ang) * rr, '#f0d070');
      }
    }
  }
}

// ---- eyepiece close-ups ------------------------------------------------------------------
const eyeCache = new Map();

function eyepieceStatic(id, r) {
  const key = `${id}:${r}`;
  let c = eyeCache.get(key);
  if (c) return c;
  if (eyeCache.size > 60) eyeCache.clear();
  const S = r * 2 + 1;
  c = makeCanvas(S, S);
  const ctx = c.getContext('2d');
  const cx = r + 0.5, cy = r + 0.5;
  const inside = (x, y, m = 0) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r - m;
  // black field + seeded background stars
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (inside(x, y)) px(ctx, x, y, '#020309');
  const sr = rng(hashStr(id) + r);
  for (let i = 0; i < r * 1.5; i++) {
    const x = Math.floor(sr() * S), y = Math.floor(sr() * S);
    if (inside(x, y, 2)) px(ctx, x, y, sr() < 0.2 ? '#c8d0f0' : '#4a5478');
  }
  const put = (x, y, col) => { if (inside(Math.floor(x), Math.floor(y), 1)) px(ctx, x, y, col); };
  CLIP = (a, b) => inside(a, b, 1);
  try {
    eyepieceBody(ctx, id, r, S, cx, cy, put);
  } finally {
    CLIP = null;
  }
  // eyepiece rim vignette
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d <= r && d > r - 2.2) px(ctx, x, y, `rgba(0,0,0,${(0.55 * (1 - (r - d) / 2.2)).toFixed(3)})`);
  }
  eyeCache.set(key, c);
  return c;
}

function eyepieceBody(ctx, id, r, S, cx, cy, put) {
  const R = r * 0.62;
  const kind = id.startsWith('moon_') ? 'moon' : id;
  switch (kind) {
    case 'moon': {
      const d = MOON_FOR_ID[id] ?? 15;
      const ph = moonPhase(d);
      paintMoon(ctx, cx, cy, Math.round(R * 1.15), ph.t, ph.waxing, true);
      break;
    }
    case 'evening_star': {
      // a small brilliant disc showing a half phase
      paintMoon(ctx, cx, cy, Math.max(3, Math.round(R * 0.35)), 0.1, false, false);
      for (let a = 0; a < 16; a++) { const ang = (a / 16) * Math.PI * 2; put(cx + Math.cos(ang) * R * 0.48, cy + Math.sin(ang) * R * 0.48, 'rgba(255,250,220,0.18)'); }
      break;
    }
    case 'red_wanderer': {
      const Rr = R * 0.6;
      for (let y = -Rr; y <= Rr; y++) for (let x = -Rr; x <= Rr; x++) {
        const d = Math.hypot(x, y) / Rr;
        if (d > 1) continue;
        const mark = Math.sin(x * 0.6 + y * 0.3) + Math.cos(y * 0.5 - x * 0.2) > 1.1;
        let col = mark ? '#8a3a22' : d > 0.8 ? '#b04a2a' : '#d8683a';
        if (y < -Rr * 0.72 && Math.abs(x) < Rr * 0.4) col = '#f4f0ea'; // polar cap
        if (x + y < -Rr * 0.6 && !mark) col = '#e88a5a';
        put(cx + x, cy + y, col);
      }
      break;
    }
    case 'ringed_wanderer': {
      const Rb = R * 0.55;
      const ring = (front) => {
        for (let a = 0; a < 220; a++) {
          const ang = (a / 220) * Math.PI * 2;
          const isFront = Math.sin(ang) > 0;
          if (isFront !== front) continue;
          for (const k of [1.55, 1.7, 1.85, 2.0]) {
            const xx = cx + Math.cos(ang) * Rb * k, yy = cy + Math.sin(ang) * Rb * k * 0.32 + Math.cos(ang) * Rb * 0.18;
            put(xx, yy, k === 1.7 ? '#6a5a3a' : '#d8c896');
          }
        }
      };
      ring(false);
      for (let y = -Rb; y <= Rb; y++) for (let x = -Rb; x <= Rb; x++) {
        const d = Math.hypot(x, y) / Rb;
        if (d > 1) continue;
        const band = Math.floor((y / Rb + 1) * 4) % 2;
        put(cx + x, cy + y, d > 0.85 ? '#a8905a' : band ? '#e8d49a' : '#d4bc7c');
      }
      ring(true);
      break;
    }
    case 'banded_giant': {
      const Rb = R * 0.6;
      for (let y = -Rb; y <= Rb; y++) for (let x = -Rb; x <= Rb; x++) {
        const d = Math.hypot(x, y) / Rb;
        if (d > 1) continue;
        const yy = y / Rb;
        let col = '#f0e4cc';
        if ((yy > -0.42 && yy < -0.22) || (yy > 0.12 && yy < 0.32)) col = '#a8785a';
        if (d > 0.86) col = '#c8b89c';
        if (Math.abs(x - Rb * 0.3) < 2 && Math.abs(yy - 0.2) < 0.08) col = '#c8604a'; // the great spot
        put(cx + x, cy + y, col);
      }
      for (const k of [-1.85, -1.4, 1.35, 1.75]) {
        const mx = cx + k * Rb, my = cy + k * 0.05 * Rb;
        put(mx, my, '#f4f6ff');
        put(mx + 1, my, '#c8cee8');
        put(mx, my + 1, '#c8cee8');
        put(mx + 1, my + 1, '#9aa2c4');
      }
      break;
    }
    case 'the_heron':
    case 'the_shepherd':
      drawConstellation(ctx, id, cx, cy, Math.max(1, r / 11), 'rgba(140,170,230,0.45)', '#f4f8ff');
      break;
    case 'milky_river': {
      const mr = rng(91);
      for (let i = 0; i < r * r * 2.2; i++) {
        const t = mr() * 2 - 1;
        const off = (mr() + mr() + mr() + mr() - 2) * r * 0.32;
        const x = cx + t * r, y = cy - t * r * 0.55 + off;
        const lane = Math.sin(t * 5) * r * 0.06 + r * 0.04;
        const dust = Math.abs(off - lane) < r * 0.045 && Math.sin(t * 13) > -0.6;
        put(x, y, dust ? '#06070e' : mr() < 0.15 ? '#e8ecff' : mr() < 0.5 ? '#7a84b0' : '#3a4270');
      }
      break;
    }
    case 'autumn_comet': {
      for (let i = 1; i < r * 1.4; i++) {
        for (let j = -3; j <= 3; j++) {
          const spread = i * 0.22;
          const yy = cy - i * 0.5 + j * (1 + spread * 0.25);
          const a = (0.5 * (1 - i / (r * 1.4)) * (1 - Math.abs(j) / 4)).toFixed(3);
          put(cx + i, yy, `rgba(170,215,255,${a})`);
        }
      }
      for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
        const d = Math.hypot(x, y) / 5;
        if (d <= 1) put(cx + x, cy + y, `rgba(210,245,255,${(0.9 * (1 - d)).toFixed(3)})`);
      }
      put(cx, cy, '#ffffff');
      break;
    }
    case 'twin_clusters': {
      const cr = rng(17);
      for (const [ox, oy] of [[-r * 0.32, -r * 0.05], [r * 0.3, r * 0.08]]) {
        for (let i = 0; i < 26; i++) {
          const a = cr() * Math.PI * 2, d = Math.sqrt(cr()) * r * 0.24;
          put(cx + ox + Math.cos(a) * d, cy + oy + Math.sin(a) * d, cr() < 0.2 ? '#ffffff' : cr() < 0.6 ? '#c8d4ff' : '#8a98d8');
        }
      }
      break;
    }
    case 'the_veil': {
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x - cx) / r, v = (y - cy) / r;
        const f1 = Math.abs(Math.sin(u * 5 + Math.sin(v * 7) * 0.8) - v * 1.4);
        const f2 = Math.abs(Math.sin(v * 6 + 1 + Math.cos(u * 4)) * 0.6 - u * 1.2 - 0.2);
        const gap = Math.sin(x * 0.9 + y * 0.4) * Math.cos(y * 0.7 - x * 0.2) > 0.45; // filaments break up
        if (gap) continue;
        if (f1 < 0.075) put(x, y, f1 < 0.03 ? 'rgba(140,230,215,0.85)' : 'rgba(70,150,145,0.55)');
        else if (f2 < 0.06) put(x, y, f2 < 0.025 ? 'rgba(240,130,115,0.8)' : 'rgba(130,60,75,0.5)');
      }
      break;
    }
    case 'whirl_galaxy': {
      const gr = rng(23);
      for (let i = 0; i < r * r * 1.4; i++) {
        const arm = gr() < 0.5 ? 0 : Math.PI;
        const t = gr() * 3.2;
        const rad = 2 + t * r * 0.22;
        const ang = arm + t * 1.7 + (gr() - 0.5) * 0.55;
        const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad * 0.7;
        put(x, y, rad < r * 0.15 ? '#fff6e8' : gr() < 0.25 ? '#b8c8ff' : '#5a6498');
      }
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) < 3.2) put(cx + x, cy + y, 'rgba(255,245,225,0.75)');
      break;
    }
    case 'jewel_box': {
      const jr = rng(37);
      for (let i = 0; i < 30; i++) {
        const a = jr() * Math.PI * 2, d = Math.sqrt(jr()) * r * 0.32;
        put(cx + Math.cos(a) * d, cy + Math.sin(a) * d, jr() < 0.3 ? '#ffffff' : '#a8c4ff');
      }
      put(cx + 2, cy - 1, '#ff6a50');
      put(cx + 3, cy - 1, '#c8402e');
      put(cx + 2, cy, '#c8402e');
      break;
    }
    default:
      break; // own_satellite and meteors are animated (drawn live)
  }
}

/** Eyepiece view: a black circle of radius r at (cx, cy) with the object large inside. */
export function drawSkyObject(ctx, id, cx, cy, r, time = 0) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  r = Math.max(6, Math.round(r));
  ctx.drawImage(eyepieceStatic(String(id), r), cx - r, cy - r);
  const inside = (x, y) => Math.hypot(x - cx, y - cy) <= r - 2;
  if (id === 'emberfall') {
    for (let k = 0; k < 4; k++) {
      const ph = ((time * 0.6 + k * 0.29) % 1 + 1) % 1;
      if (ph > 0.4) continue;
      const cyc = Math.floor(time * 0.6 + k * 0.29);
      const ang = -2.4 + ((cyc * 1.37 + k) % 1.6);
      const t = ph / 0.4;
      const hx = cx + Math.cos(ang) * (r * 0.9 - t * r * 1.5), hy = cy + Math.sin(ang) * (r * 0.9 - t * r * 1.5);
      const len = r * 0.5;
      for (let i = 0; i < len; i++) {
        const x = hx + Math.cos(ang) * i, y = hy + Math.sin(ang) * i;
        if (!inside(x, y)) continue;
        const a = ((1 - i / len) * (1 - t * 0.6)).toFixed(3);
        px(ctx, x, y, i < 2 ? `rgba(255,250,230,${a})` : `rgba(255,${170 + ((i * 3) % 60)},90,${a})`);
      }
    }
  } else if (id === 'own_satellite') {
    const t = ((time / 6) % 1 + 1) % 1; // glides across the field every 6 s
    const sx = lerp(cx - r * 0.85, cx + r * 0.85, t), sy = cy + r * 0.25 - t * r * 0.5;
    const glint = Math.sin(time * 5) > 0.7;
    const parts = [[-4, 0, '#2a3e6a', 3, 2], [2, 0, '#2a3e6a', 3, 2], [-1, -1, '#c4ccd4', 3, 3], [0, -1, '#ffffff', 1, 1]];
    for (const [dx, dy, col, w, h] of parts) if (inside(sx + dx, sy + dy)) px(ctx, sx + dx, sy + dy, col, w, h);
    if (glint && inside(sx, sy)) px(ctx, sx - 1, sy - 2, '#ffffff', 3, 1);
  }
}
