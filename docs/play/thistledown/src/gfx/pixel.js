// Low-level pixel-art helpers. Everything draws on integer pixels.
import { P, shade } from './palette.js';

export function makeCanvas(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' && !globalThis.document ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  c.width = w;
  c.height = h;
  // M8: small sprite canvases are read back once for their outline (getImageData); a CPU-backed context
  // builds them ~9x faster (a character sheet went from ~140 ms to a fraction). Big canvases (map ground)
  // stay GPU-backed, where per-pixel fills are faster.
  const ctx = w * h <= SMALL_CANVAS ? c.getContext('2d', { willReadFrequently: true }) : c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return c;
}
const SMALL_CANVAS = 256 * 256;

/** Make a canvas and hand its context to a draw function. */
export function paint(w, h, fn) {
  const c = makeCanvas(w, h);
  fn(c.getContext('2d'), c);
  return c;
}

export function px(ctx, x, y, w = 1, h = 1, color) {
  if (color) ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
}

/** Filled pixel circle / ellipse. */
export function ellipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let y = -ry; y <= ry; y++) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))));
    ctx.fillRect(Math.round(cx - span), Math.round(cy + y), span * 2 + 1, 1);
  }
}

/**
 * Shaded blob (foliage, rocks, bushes): light from top-left, with a darker rim at the bottom-right.
 * colors: [deep, dark, mid, light]
 */
export function blob(ctx, cx, cy, rx, ry, colors, noiseSeed = 0) {
  const [deep, dark, mid, light] = colors;
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      const lx = (x + rx * 0.45) / rx;
      const ly = (y + ry * 0.5) / ry;
      const lightDist = lx * lx + ly * ly;
      const n = hashN(x + cx * 7, y + cy * 13, noiseSeed);
      let c = mid;
      if (d > 0.78 && (x + y > 0 || y > ry * 0.4)) c = d > 0.9 ? deep : dark;
      else if (lightDist < 0.32 + n * 0.12) c = light;
      else if (lightDist > 1.25 + n * 0.3) c = dark;
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
}

function hashN(x, y, s) {
  let h = Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(s | 0, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Automatic 1-px outline around every opaque pixel (4-neighbour). Pixels with alpha < 200 are treated
 * as soft (shadows/glow) and do not get an outline.
 */
export function outline(canvas, color = P.outline) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] >= 200 ? 1 : 0;
  const n = parseInt(color.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) {
        d[i * 4] = r;
        d[i * 4 + 1] = g;
        d[i * 4 + 2] = b;
        d[i * 4 + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Selective outline ("sel-out"): each outline pixel takes a darkened version of the colour it borders,
 * so hair gets a dark-hair edge, skin a warm dark edge, etc. Softer and more readable than flat ink.
 */
export function selOutline(canvas, ink = P.outline, inkWeight = 0.62) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const src = new Uint8ClampedArray(d);
  const n = parseInt(ink.slice(1), 16);
  const ir = (n >> 16) & 255;
  const ig = (n >> 8) & 255;
  const ib = n & 255;
  const solidAt = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] >= 200;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solidAt(x, y)) continue;
      // prefer the pixel below/above (vertical neighbours read best), then sides
      const nb = [[x, y + 1], [x, y - 1], [x - 1, y], [x + 1, y]].find(([a, b]) => solidAt(a, b));
      if (!nb) continue;
      const j = (nb[1] * w + nb[0]) * 4;
      const i = (y * w + x) * 4;
      d[i] = src[j] * (1 - inkWeight) + ir * inkWeight;
      d[i + 1] = src[j + 1] * (1 - inkWeight) + ig * inkWeight;
      d[i + 2] = src[j + 2] * (1 - inkWeight) + ib * inkWeight;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Horizontally mirrored copy. */
export function mirror(canvas) {
  return paint(canvas.width, canvas.height, (ctx) => {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0);
  });
}

/** Furniture-style box: top face lighter, front face base, bottom edge dark. */
export function box(ctx, x, y, w, h, base, topH = 4) {
  px(ctx, x, y, w, h, base);
  px(ctx, x, y, w, topH, shade(base, 0.22));
  px(ctx, x, y + topH, w, 1, shade(base, -0.12));
  px(ctx, x, y + h - 1, w, 1, shade(base, -0.3));
}

/** Soft ground shadow for sprites (drawn under them, never outlined). */
export function shadow(ctx, cx, cy, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(20,10,30,${alpha})`;
  for (let y = -ry; y <= ry; y++) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))));
    ctx.fillRect(Math.round(cx - span), Math.round(cy + y), span * 2 + 1, 1);
  }
}
