// Deterministic noise for procedural art. Pure functions, no DOM.

/** Integer hash → [0,1). */
export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Smooth value noise in [0,1). `scale` = feature size in pixels. */
export function valueNoise(x, y, scale, seed = 0) {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = smooth(fx - x0);
  const ty = smooth(fy - y0);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Two-octave fractal noise in [0,1). */
export function fbm(x, y, scale, seed = 0) {
  return valueNoise(x, y, scale, seed) * 0.65 + valueNoise(x, y, scale / 2.3, seed + 17) * 0.35;
}

/** Hex colour → [r,g,b]. Cached. */
const rgbCache = new Map();
export function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}

/** Pick from a colour ramp by t in [0,1). */
export function ramp(colors, t) {
  return colors[Math.max(0, Math.min(colors.length - 1, Math.floor(t * colors.length)))];
}
