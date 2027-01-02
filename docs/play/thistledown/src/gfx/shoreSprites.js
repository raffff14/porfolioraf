// Wendmouth Strand and the Glimmer Dell object sprites (types in world/objects.js, behaviour in world/coastWorld.js).
// Same contract as sprites.js MAKERS: (variant, season) -> { canvas, ox, oy, shadow } relative to the footprint
// top-left, sel-out outlined. Variants that matter at runtime:
//   sea_rock 0-2 (shape) · marram 0-2 · driftwood 0-2 (washed-up shapes)
//   rock_pool 1 = stocked (anemone, starfish, urchin, a crab) / 0 = searched this tide (just weed)
//   ancient_stump 0 = heartwood burls on its flanks / 1 = felled (fresh cut scars, wood chips)
// drawShoreOverlay animates the glow-moth swarms (summer nights), a glint on rock-pool water (and bubbles when it
// is stocked) and a twinkle on the tide chime's glimmer scale. atmosphere.js gives the moths and the chime their light.
import { paint, selOutline, blob } from './pixel.js';
import { shade } from './palette.js';
import { valueNoise, hash2 } from './noise.js';
import { LEAVES } from './seasons.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** w x h drawing area with a 1-px margin for the outline. `after` draws on top of the outline (unoutlined bits). */
function make(w, h, ox, oy, shadow, fn, after = null) {
  const c = paint(w + 2, h + 2, (ctx) => {
    ctx.translate(1, 1);
    fn(ctx);
  });
  selOutline(c);
  if (after) {
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(1, 1);
    after(ctx);
    ctx.restore();
  }
  return { canvas: c, ox: ox - 1, oy: oy - 1, shadow };
}

const STONE = ['#37353c', '#4f4b53', '#69646a', '#878180', '#a8a19a']; // sea-worn rock, darker than inland stone
const BARN = ['#8c8474', '#cbc2ae', '#ebe5d5'];
const WRACK = ['#2c3014', '#454820', '#62652c', '#85823c'];
const SAND = ['#b89c66', '#d3ba7e', '#ead69c', '#f6e8bd'];
const DRIFT = ['#5c5650', '#7f776e', '#a39a8e', '#c6bcae', '#e4ddd0'];
const OLD = ['#33281e', '#4e3f30', '#6a5844', '#8a765c', '#a89276'];
const BARK = ['#3e2818', '#5e3d26', '#7a5236', '#94694a'];
const HEART = ['#2c110b', '#4a1c12', '#6a2a1a', '#8c3e26', '#ae5a36', '#d28058'];
const SNOW = ['#c9d6e4', '#e6eef4', '#f7fbfd'];
const MOSS = {
  spring: ['#2f5a2a', '#4a7e36', '#6aa046'],
  summer: ['#28502a', '#3f6e32', '#5e8e40'],
  fall: ['#4e5a26', '#6a742e', '#8a8c3c'],
  winter: ['#3e5446', '#526a56', '#6c8468'],
};

const hexRGB = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Snow on the topmost opaque pixel of each column (1-2 deep). Reads the canvas, so call it last in a draw fn. */
function snowTop(ctx, seed, chance = 0.85, x0 = 0, x1 = 1e9) {
  const c = ctx.canvas;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const cols = SNOW.map(hexRGB);
  for (let x = Math.max(0, x0); x < Math.min(c.width, x1); x++) {
    if (hash2(x, 0, seed) > chance) continue;
    for (let y = 0; y < c.height; y++) {
      const i = (y * c.width + x) * 4;
      if (d[i + 3] < 200) continue;
      const deep = hash2(x, 1, seed) < 0.55 ? 2 : 1;
      for (let k = 0; k < deep && y + k < c.height; k++) {
        const j = ((y + k) * c.width + x) * 4;
        if (d[j + 3] < 200) break;
        const [r, g, b] = cols[k === 0 ? 2 : 1];
        d[j] = r;
        d[j + 1] = g;
        d[j + 2] = b;
      }
      break;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** A barnacled sea stone: flat-bottomed, lit top-left, darker and wet below the tide line. */
function stone(ctx, cx, cy, rx, ry, seed, opts = {}) {
  const { barnacles = 0.09, wet = 0.3, snow = false, ramp = STONE } = opts;
  const inside = (x, y) => {
    const dx = (x + 0.5 - cx) / rx;
    const dy = (y + 0.5 - cy) / ry;
    const flat = dy > 0.5 ? (dy - 0.5) * 1.8 : 0;
    return dx * dx + dy * dy + flat <= 1 - (valueNoise(x, y, 2.6, seed) - 0.5) * 0.3;
  };
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (!inside(x, y)) continue;
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const h = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
      let v = h * 0.5 + (-dx * 0.35 - dy * 0.55) * 0.6 + 0.2 + (valueNoise(x, y, 2, seed + 4) - 0.5) * 0.3;
      if (dy > wet) v -= 0.24; // below the tide line: wet, darker rock
      let c = ramp[v < 0.05 ? 0 : v < 0.3 ? 1 : v < 0.55 ? 2 : v < 0.78 ? 3 : 4];
      if (snow && dy < -0.62 + (hash2(x, 0, seed) - 0.5) * 0.3 && hash2(x, y, seed + 1) < 0.85) c = SNOW[dx < 0 ? 2 : 1]; // a thin cap: spray keeps most of it off
      px(ctx, x, y, c);
    }
  }
  // barnacle crusts: pale dots with a shadow pixel, thickest around the middle band
  for (let y = Math.floor(cy - ry * 0.2); y <= cy + ry * 0.85; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (!inside(x, y) || hash2(x, y, seed + 7) > barnacles) continue;
      px(ctx, x, y, BARN[x < cx ? 2 : 1]);
      if (inside(x + 1, y + 1)) px(ctx, x + 1, y + 1, BARN[0]);
    }
  }
}

/** Bladderwrack plastered over the foot of a rock: olive strands lying up from the bottom row y0. */
function wrack(ctx, x0, x1, y0, seed, chance = 0.55) {
  for (let x = x0; x <= x1; x++) {
    if (hash2(x, 3, seed) > chance) continue;
    const len = 1 + Math.floor(hash2(x, 4, seed) * 3);
    for (let k = 0; k < len; k++) px(ctx, x, y0 - k, WRACK[k === 0 ? 0 : k === len - 1 ? 2 : 1]);
    if (len > 2 && hash2(x, 5, seed) < 0.4) px(ctx, x, y0 - 1, WRACK[3]); // a bladder catching the light
  }
}

/** A tapering limb (driftwood, roots) along a polyline, shaded across its width, lit from above. */
function limb(ctx, pts, r0, r1, ramp, seed, grain = 0.12) {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  let run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let nx = -(by - ay) / len;
    let ny = (bx - ax) / len;
    if (ny > 0 || (ny === 0 && nx > 0)) {
      nx = -nx;
      ny = -ny;
    } // normal points up (towards the light)
    const steps = Math.ceil(len * 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const r = r0 + (r1 - r0) * ((run + len * t) / total);
      const cx = ax + (bx - ax) * t;
      const cy = ay + (by - ay) * t;
      for (let o = -r; o <= r + 0.01; o += 0.5) {
        const k = o / r;
        let idx = k > 0.45 ? 3 : k > -0.1 ? 2 : k > -0.6 ? 1 : 0;
        idx = Math.min(idx, ramp.length - 1);
        const x = Math.round(cx + nx * o);
        const y = Math.round(cy + ny * o);
        if (hash2(Math.round(x + y * 0.3), Math.round(y - x * 0.15), seed) < grain) idx = Math.max(0, idx - 1);
        px(ctx, x, y, ramp[idx]);
      }
    }
    run += len;
  }
}

/** Cut end of a log: pale rings. */
function endGrain(ctx, cx, cy, rx, ry, rim, light, dark) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r > 1) continue;
      px(ctx, x, y, r > 0.78 ? rim : Math.floor(r * 3.2) % 2 ? dark : light);
    }
  }
}

// ------------------------------------------------------------------ the strand
/** Barnacled rock on the shelf and the flats (stands in the sea at high tide). */
function sea_rock(variant, season) {
  const v = (variant | 0) % 3;
  const seed = 4100 + v * 17;
  const snow = season === 'winter';
  return make(20, 18, -2, -2, { x: 8, y: 14, rx: 8, ry: 2 }, (ctx) => {
    if (v === 0) {
      stone(ctx, 10, 10, 8.2, 6.6, seed, { snow });
      wrack(ctx, 4, 16, 15, seed);
    } else if (v === 1) {
      stone(ctx, 14.5, 12.6, 4.6, 3.6, seed + 1, { snow });
      stone(ctx, 8.5, 9, 6.6, 7.6, seed, { snow });
      wrack(ctx, 4, 17, 15, seed);
    } else {
      stone(ctx, 6.5, 11, 6, 5, seed, { snow });
      stone(ctx, 13.5, 10, 5.5, 6.2, seed + 1, { snow });
      wrack(ctx, 3, 17, 15, seed, 0.7);
    }
    // a limpet or two
    px(ctx, 5 + v * 3, 10, '#c2b49a', 2, 1);
    px(ctx, 5 + v * 3, 9, '#e0d6c0', 1, 1);
  });
}

const MARRAM = {
  spring: ['#4e6c3e', '#6f8e52', '#97b26e', '#c8c08a'],
  summer: ['#5a6e3c', '#7e9450', '#a8bc74', '#d8c888'],
  fall: ['#6e5e32', '#947c44', '#bea462', '#e0c88a'],
  winter: ['#706c56', '#958e72', '#c4bc9e', '#e6e0c8'],
};

/** Marram (dune grass): tough blades that arch over in the sea wind; seed spikes in summer and fall. */
function marram(variant, season) {
  const pal = MARRAM[season] || MARRAM.summer;
  const v = (variant | 0) % 3;
  return make(16, 22, 0, -8, null, (ctx) => {
    const n = 7 + v;
    for (let i = 0; i < n; i++) {
      const bx = 3 + Math.floor(hash2(i * 7 + v * 13, 61, 4161) * 10);
      const h = 8 + Math.floor(hash2(i * 7 + v * 13, 62, 4162) * 11);
      const lean = (hash2(i * 7 + v * 13, 63, 4163) - 0.5) * 9 + (v - 1) * 1.5; // the wind combs them one way
      for (let k = 0; k < h; k++) {
        const t = k / h;
        px(ctx, bx + lean * t * t, 21 - k, pal[t > 0.7 ? 2 : t < 0.3 ? 0 : 1]);
      }
      const tipX = bx + lean;
      if ((season === 'summer' || season === 'fall') && h > 14 && i % 2 === 0) {
        px(ctx, tipX, 21 - h - 3, pal[3], 1, 4); // seed spike
        px(ctx, tipX, 21 - h - 3, shade(pal[3], 0.3), 1, 1);
      }
      if (season === 'winter' && i % 3 === 0) px(ctx, tipX, 21 - h, SNOW[2]);
    }
    px(ctx, 4, 21, pal[0], 9, 1);
    px(ctx, 5, 20, pal[0], 6, 1);
  });
}

/**
 * A rock pool on the shelf (2x1, only there at low tide). Variant 1 = stocked: you can see what lives in it;
 * variant 0 = searched this tide: weed and an empty shell.
 */
function rock_pool(variant, season) {
  const stocked = variant === 1;
  const seed = 4300;
  const winter = season === 'winter';
  return make(36, 22, -2, -4, null, (ctx) => {
    const cx = 18;
    const cy = 12;
    for (let y = 1; y < 22; y++) {
      for (let x = 0; x < 36; x++) {
        const dx = (x + 0.5 - cx) / 17;
        const dy = (y + 0.5 - cy) / 9;
        const n = (valueNoise(x, y, 2.4, seed) - 0.5) * (dy > 0.3 ? 0.12 : 0.4); // ragged far rim, smooth foot
        if (dx * dx + dy * dy > 1 + n) continue;
        const wx = (x + 0.5 - cx) / 12.6;
        const wy = (y + 0.5 - cy + 0.8) / 5.3;
        const wd = wx * wx + wy * wy + (valueNoise(x, y, 3, seed + 3) - 0.5) * 0.22;
        if (wd < 1) {
          // water: shallow and sandy at the edge, deep teal in the middle, sky glint top-left
          let c = wd > 0.72 ? '#5aa6a2' : wd > 0.35 ? '#3c8a92' : '#2c6c7a';
          if (wy < -0.55 && wx < 0.1 && wd > 0.4) c = '#8fd0cc';
          if (wd > 0.3 && hash2(x, y, seed + 5) < 0.06) c = '#7aa892'; // pebbles on the bottom
          if (winter) c = wd > 0.72 ? '#b4d4dc' : hash2(x >> 1, y, 4) < 0.2 ? '#eef6fa' : '#92bccb'; // skinned with ice
          px(ctx, x, y, c);
          continue;
        }
        // rim stone: the far lip is lit, the near lip overhangs the water in shadow
        let v = 0.62 - dy * 0.35 + (valueNoise(x, y, 2, seed + 9) - 0.5) * 0.35;
        if (wd < 1.5 && wy > 0) v -= 0.3;
        if (wd < 1.4 && wy < -0.2) v += 0.12;
        if (dy > 0.55) v -= 0.18;
        let c = STONE[v < 0.05 ? 0 : v < 0.3 ? 1 : v < 0.55 ? 2 : v < 0.8 ? 3 : 4];
        if (wd > 1.4 && hash2(x, y, seed + 11) < 0.08) c = BARN[y < cy ? 2 : 1];
        if (wd > 1.5 && dy > 0.15 && valueNoise(x, y, 2.2, seed + 13) > 0.6) c = WRACK[dy > 0.6 ? 0 : hash2(x, y, 3) < 0.3 ? 3 : 1]; // weed on the foot
        if (winter && dy < -0.5 && hash2(x, y, seed + 2) < 0.7) c = SNOW[dx < 0 ? 2 : 1];
        px(ctx, x, y, c);
      }
    }
    if (winter) return;
    if (stocked) {
      // beadlet anemone
      px(ctx, 9, 12, '#8a1e2a', 4, 2);
      px(ctx, 10, 11, '#c83440', 2, 2);
      for (const [ax, ay] of [[9, 10], [12, 10], [8, 11], [13, 11], [10, 9]]) px(ctx, ax, ay, '#f07070');
      px(ctx, 10, 11, '#ffb0a8');
      // starfish
      const sx = 22;
      const sy = 10;
      px(ctx, sx, sy, '#e0702e', 2, 2);
      for (const [ax, ay] of [[0, -2], [2, -1], [2, 2], [-1, 2], [-2, 0]]) {
        px(ctx, sx + ax, sy + ay, '#e8803a');
        px(ctx, sx + Math.round(ax * 0.5) + (ax > 0 ? 1 : 0), sy + Math.round(ay * 0.5) + (ay > 0 ? 1 : 0), '#d0662a');
      }
      px(ctx, sx, sy, '#f8b070');
      // purple urchin
      px(ctx, 15, 13, '#4a2464', 3, 2);
      px(ctx, 16, 12, '#6a3a8a');
      for (const [ax, ay] of [[14, 12], [18, 12], [14, 15], [18, 15], [16, 11]]) px(ctx, ax, ay, '#9a6ac0');
      // a shore crab half under the lip
      px(ctx, 27, 13, '#4e6e24', 3, 2);
      px(ctx, 27, 13, '#6e8e34', 2, 1);
      px(ctx, 26, 12, '#3e5a1c');
      px(ctx, 30, 12, '#3e5a1c');
      px(ctx, 28, 12, '#1a1418');
    } else {
      // searched: a wisp of weed and an empty cockle
      for (let k = 0; k < 4; k++) px(ctx, 12 + (k % 2), 13 - k, '#4a8a5a');
      for (let k = 0; k < 3; k++) px(ctx, 24 - (k % 2), 13 - k, '#5a9a62');
      px(ctx, 18, 13, '#e8dcc8', 2, 1);
      px(ctx, 18, 12, '#cbb89a', 1, 1);
    }
  });
}

/** Silvered driftwood left by a storm (2x1): a long log, a forked branch, or a log with its root ball. */
function driftwood(variant, season) {
  const v = (variant | 0) % 3;
  const seed = 4500 + v * 7;
  return make(34, 16, -1, 0, { x: 16, y: 13, rx: 14, ry: 2 }, (ctx) => {
    if (v === 0) {
      limb(ctx, [[21, 8], [24, 3]], 1.3, 0.8, DRIFT, seed + 1);
      limb(ctx, [[3, 9], [16, 8.5], [30, 10]], 3.3, 2.2, DRIFT, seed);
      endGrain(ctx, 3, 9, 1.6, 3.2, DRIFT[2], DRIFT[4], DRIFT[3]);
      for (let k = 0; k < 5; k++) px(ctx, 12 + k, 6 + (k % 2), WRACK[k % 2 ? 1 : 2], 1, 2 + (k % 3)); // weed caught on it
    } else if (v === 1) {
      limb(ctx, [[9, 5], [19, 4]], 1.2, 0.8, DRIFT, seed + 1);
      limb(ctx, [[15, 4.5], [21, 1.5]], 0.9, 0.6, DRIFT, seed + 2);
      limb(ctx, [[4, 11], [18, 10], [29, 8]], 2.7, 1.7, DRIFT, seed);
      endGrain(ctx, 4, 11, 1.3, 2.6, DRIFT[2], DRIFT[4], DRIFT[3]);
    } else {
      limb(ctx, [[2, 10], [13, 9], [22, 9]], 3, 2.6, DRIFT, seed);
      for (const r of [[[22, 9], [27, 5], [30, 6]], [[22, 9], [28, 11], [31, 14]], [[22, 10], [25, 14]], [[23, 8], [25, 3], [28, 1]], [[22, 9], [30, 9]]]) {
        limb(ctx, r, 1.3, 0.6, DRIFT, seed + r[1][0]);
      }
      endGrain(ctx, 2, 10, 1.5, 3, DRIFT[2], DRIFT[4], DRIFT[3]);
    }
    if (season === 'winter') snowTop(ctx, seed, 0.75);
  });
}

/** The ribs of an old fishing boat half sunk in the sand (3x1), stern still planked, a gull on the post. */
function beached_boat(variant, season) {
  const seed = 4700;
  const gun = (x) => 14 - 6 * ((x - 27) / 22) ** 2 - Math.max(0, 10 - x) * 0.6; // sheer line rises to bow and stern
  const sand = (x) => 25 + Math.round(Math.sin(x * 0.31) * 1.2 + Math.sin(x * 0.13 + 1) * 0.8);
  // the stem leans forward over the sand: the bow is widest at the top, like a real hull
  const inHull = (x, y) => x <= 47 && y < 28 && y >= gun(x) && x >= 3 + ((Math.max(0, y - 3)) / 24) ** 1.6 * 9;
  return make(52, 34, -2, -18, { x: 24, y: 13, rx: 23, ry: 2 }, (ctx) => {
    for (let y = 0; y < 32; y++) {
      for (let x = 2; x < 49; x++) {
        if (!inHull(x, y)) continue;
        const depth = y - gun(x);
        const row = Math.floor(depth / 3);
        if (x >= 30) {
          // stern: planks running along the sheer, a band of faded teal paint, one plank stove in
          let c = OLD[2 + (row % 2)];
          if (Math.floor(depth) % 3 === 0) c = OLD[1];
          if (row === 0 && depth > 0.8) c = hash2(x >> 1, 1, seed) < 0.3 ? OLD[3] : '#4f7c84';
          if (row === 1 && hash2(x, y, seed) < 0.05) c = '#6e9aa0';
          if (row === 2 && x >= 34 && x <= 38) c = '#21180f';
          if (hash2(x, y, seed + 2) < 0.04) c = OLD[0];
          px(ctx, x, y, c);
        } else {
          // bow: bare frames with the dark hold behind
          const rib = (x - 4) % 5 < 2;
          const ribTop = gun(x) - (hash2(Math.floor((x - 4) / 5), 2, seed) < 0.5 ? 2 : 0);
          if (rib && y >= ribTop) px(ctx, x, y, (x - 4) % 5 === 0 ? OLD[3] : OLD[1]);
          else px(ctx, x, y, Math.floor(depth) % 4 === 0 ? '#2a2016' : '#3a2e22');
        }
      }
    }
    // the broken rib tops stick up above the sheer at the bow
    for (let x = 9; x < 30; x += 5) {
      let hullTop = 0;
      while (hullTop < 28 && !inHull(x, hullTop)) hullTop++;
      const top = hullTop - 1 - Math.floor(hash2(x, 3, seed) * 3);
      px(ctx, x, top, OLD[4], 1, hullTop - top);
      px(ctx, x + 1, top + 1, OLD[2], 1, hullTop - top - 1);
    }
    // gunwale rail along the stern, stern post
    for (let x = 30; x <= 47; x++) px(ctx, x, Math.round(gun(x)), OLD[4]);
    px(ctx, 46, Math.round(gun(46)) - 4, OLD[3], 2, 18);
    px(ctx, 47, Math.round(gun(46)) - 4, OLD[1], 1, 18);
    // a herring gull keeping lookout
    const gx = 44;
    const gy = Math.round(gun(46)) - 10;
    px(ctx, gx + 1, gy + 2, '#f4f4f0', 5, 3); // body
    px(ctx, gx + 3, gy + 2, '#9aa4ae', 4, 2); // grey wing
    px(ctx, gx + 6, gy + 3, '#2a2a2e', 1, 1); // black wingtip
    px(ctx, gx, gy, '#f4f4f0', 3, 3); // head
    px(ctx, gx + 1, gy + 1, '#1a1418');
    px(ctx, gx - 2, gy + 1, '#e8c040', 2, 1); // beak
    px(ctx, gx - 2, gy + 1, '#d84a3a', 1, 1);
    px(ctx, gx + 2, gy + 5, '#e0904a', 1, 1);
    px(ctx, gx + 4, gy + 5, '#e0904a', 1, 1);
    if (season === 'winter') snowTop(ctx, seed, 0.9, 4, 46);
  }, (ctx) => {
    // sand drifted against the hull (drawn over the outline, so it melts into the beach)
    for (let x = 0; x < 52; x++) {
      const top = sand(x) + (x < 4 || x > 48 ? 3 : 0);
      for (let y = top; y < 30; y++) {
        let c = y === top ? (season === 'winter' ? SNOW[2] : SAND[3]) : SAND[2];
        if (y > top && hash2(x, y, seed + 9) < 0.08) c = SAND[1];
        if (y === top + 1 && season === 'winter') c = SNOW[1];
        if (y >= 28 && (x < 3 + (y - 28) * 2 || x > 48 - (y - 28) * 2)) continue;
        px(ctx, x, y, c);
      }
    }
  });
}

/** The salt-crusted sea chest half buried at the far end of the sandbar (once only, at low tide). */
function sea_chest(variant, season) {
  const seed = 4900;
  const PL = ['#4a3a2a', '#6a543c', '#8a7254', '#ac9474']; // salt-bleached oak
  return make(20, 18, -2, -4, { x: 8, y: 13, rx: 8, ry: 2 }, (ctx) => {
    // body planks
    for (let y = 8; y < 17; y++) for (let x = 3; x < 17; x++) px(ctx, x, y, PL[(y - 8) % 3 === 0 ? 1 : x < 5 ? 3 : 2]);
    // domed lid
    for (let y = 3; y < 9; y++) {
      const inset = y === 3 ? 2 : y === 4 ? 1 : 0;
      for (let x = 3 + inset; x < 17 - inset; x++) px(ctx, x, y, y < 5 ? PL[3] : y === 8 ? PL[0] : PL[2]);
    }
    // rusted iron bands and the lock plate
    for (const bx of [5, 14]) {
      px(ctx, bx, 3, '#5a4434', 1, 14);
      px(ctx, bx, 4, '#9a5a2a', 1, 2);
      px(ctx, bx, 11, '#8a4e24', 1, 1);
    }
    px(ctx, 3, 8, '#4a3a2e', 14, 1);
    px(ctx, 8, 8, '#7a5a3a', 4, 4);
    px(ctx, 8, 8, '#b08040', 4, 1);
    px(ctx, 9, 10, '#1a1210', 2, 1);
    px(ctx, 10, 11, '#1a1210');
    // salt crust and barnacles
    for (let i = 0; i < 9; i++) {
      const x = 3 + Math.floor(hash2(i, 1, seed) * 14);
      const y = 3 + Math.floor(hash2(i, 2, seed) * 13);
      px(ctx, x, y, i % 3 ? '#e6ebe2' : BARN[1]);
    }
    px(ctx, 14, 4, BARN[2], 2, 1);
    px(ctx, 15, 5, BARN[0], 1, 1);
    // a ribbon of kelp over the lid
    for (let k = 0; k < 8; k++) px(ctx, 6 + k, 4 + Math.round(k * 0.6 + Math.sin(k) * 0.6), WRACK[k % 2 ? 2 : 1]);
    px(ctx, 13, 9, WRACK[1], 1, 3);
    if (season === 'winter') px(ctx, 5, 2, SNOW[2], 10, 1), px(ctx, 4, 3, SNOW[1], 12, 1);
  }, (ctx) => {
    for (let x = 0; x < 20; x++) {
      const top = 14 + Math.round(Math.sin(x * 0.7) * 0.8) + (x < 3 || x > 16 ? 1 : 0);
      for (let y = top; y < 17; y++) px(ctx, x, y, y === top ? SAND[3] : hash2(x, y, seed) < 0.15 ? SAND[1] : SAND[2]);
    }
  });
}

/** The tide board on the strand: a whitewashed board with a painted tide curve, the moon and hour marks. */
function tide_board(variant, season) {
  const W = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
  return make(20, 32, -2, -16, { x: 8, y: 14, rx: 4, ry: 1 }, (ctx) => {
    px(ctx, 9, 14, W[2], 2, 17); // post
    px(ctx, 9, 14, W[3], 1, 17);
    px(ctx, 8, 29, W[1], 4, 2);
    px(ctx, 1, 3, W[1], 18, 13); // frame
    px(ctx, 2, 4, '#e6e0cc', 16, 11); // whitewashed face
    for (let i = 0; i < 14; i++) px(ctx, 2 + Math.floor(hash2(i, 1, 5100) * 16), 4 + Math.floor(hash2(i, 2, 5100) * 11), '#cbc3aa');
    px(ctx, 2, 4, '#3a6a9a', 16, 2); // painted title band
    px(ctx, 3, 4, '#5a8ac0', 14, 1);
    for (let x = 3; x < 17; x++) {
      const y = 10 + Math.round(Math.sin((x - 3) * 0.55) * 2.2);
      px(ctx, x, y, '#3f7fc0');
      px(ctx, x, y - 1, '#9ac8ee');
    }
    for (let x = 3; x < 17; x += 2) px(ctx, x, 14, '#5a5040'); // hour marks
    px(ctx, 9, 12, '#c84a3a', 1, 3); // low-water marker
    px(ctx, 15, 7, '#e8c860', 2, 2); // the moon
    px(ctx, 16, 7, '#e6e0cc');
    px(ctx, 0, 1, W[0], 20, 2); // little roof cap
    px(ctx, 0, 1, W[2], 20, 1);
    if (season === 'winter') px(ctx, 0, 0, SNOW[2], 20, 1), px(ctx, 1, 1, SNOW[1], 18, 1);
  });
}

// ------------------------------------------------------------------ Hearthwood / the Glimmer Dell
const THORN_LEAF = {
  spring: ['#2a4a26', '#3a6230', '#4e7c3a', '#6a9a48'],
  summer: ['#1e3c22', '#2c522e', '#3c6838', '#548448'],
  fall: ['#4a2618', '#7a3a1e', '#a6582a', '#c8823a'],
};

/** A thicket of old hawthorn across the deer track (2x1): an upgraded axe cuts it. */
function thorn_tangle(variant, season) {
  const seed = 5300;
  const leaves = THORN_LEAF[season];
  const stems = (n, s0, thick) => (ctx) => {
    for (let i = 0; i < n; i++) {
      const bx = 3 + hash2(i, 1, s0) * 34;
      const side = hash2(i, 2, s0) - 0.5;
      const p1 = [bx + side * 22, 2 + hash2(i, 3, s0) * 8];
      const p2 = [bx + side * 34, 9 + hash2(i, 4, s0) * 16];
      let prev = null;
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const x = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * p1[0] + t * t * p2[0];
        const y = (1 - t) * (1 - t) * 28 + 2 * (1 - t) * t * p1[1] + t * t * p2[1];
        if (x < 0 || x > 39) continue;
        px(ctx, x, y, '#3a2418', thick && t < 0.4 ? 2 : 1, 1);
        if (k % 2 === 0) px(ctx, x, y - 1, '#6a4a30');
        if (prev && k % 5 === 2) px(ctx, x + (prev[1] < y ? 1 : -1), y - 1, '#d4bc94'); // thorns
        prev = [x, y];
      }
    }
  };
  return make(40, 30, -4, -14, { x: 16, y: 14, rx: 17, ry: 3 }, (ctx) => {
    stems(14, seed, true)(ctx);
    if (leaves) {
      for (const [bx, by, r, k] of [[9, 18, 8, 0], [20, 13, 10, 1], [31, 18, 8, 2], [14, 23, 7, 3], [27, 23, 7, 4]]) {
        for (let y = Math.floor(by - r); y <= by + r; y++) {
          for (let x = Math.floor(bx - r); x <= bx + r; x++) {
            const dx = (x + 0.5 - bx) / r;
            const dy = (y + 0.5 - by) / (r * 0.85);
            const d = dx * dx + dy * dy;
            if (d > 1 || valueNoise(x, y, 2, seed + k) < 0.36) continue; // gappy: the stems show through
            const v = (1 - d) * 0.4 - dx * 0.25 - dy * 0.35 + 0.35 + (hash2(x, y, seed) - 0.5) * 0.3;
            px(ctx, x, y, leaves[v < 0.15 ? 0 : v < 0.4 ? 1 : v < 0.65 ? 2 : 3]);
          }
        }
      }
    }
    stems(9, seed + 50, false)(ctx);
    // may blossom in spring, red haws in fall (a few cling on in winter)
    const dots = season === 'spring' ? 22 : season === 'fall' ? 18 : season === 'winter' ? 7 : 0;
    for (let i = 0; i < dots; i++) {
      const x = 4 + Math.floor(hash2(i, 5, seed) * 32);
      const y = 6 + Math.floor(hash2(i, 6, seed) * 19);
      if (season === 'spring') {
        px(ctx, x, y, '#fbf6ea', 2, 1);
        px(ctx, x, y + 1, '#f0d4dc', 1, 1);
      } else {
        px(ctx, x, y, '#b02828');
        px(ctx, x + 1, y, '#7a1a1a');
        px(ctx, x, y - 1, '#e86a5a');
      }
    }
    if (season === 'winter') snowTop(ctx, seed, 0.8);
  });
}

/**
 * An ancient stump in the dell (2x2). Variant 0: heartwood burls bulge from its flanks (iron axe);
 * variant 1: felled, the burls cut away to pale scars, chips in the grass, until new burls grow a season later.
 */
function ancient_stump(variant, season) {
  const felled = variant === 1;
  const seed = 5500;
  const moss = MOSS[season] || MOSS.summer;
  const winter = season === 'winter';
  const BURL = ['#4a2214', '#6e3420', '#8e4a2a', '#b06a3e'];
  const SPOTS = [[14, 24, 4.2], [30, 26, 3.6], [22, 31, 3]];
  return make(44, 40, -6, -8, { x: 16, y: 29, rx: 16, ry: 3 }, (ctx) => {
    // roots gripping the ground
    for (const r of [[[13, 29], [7, 34], [2, 37]], [[31, 29], [37, 34], [42, 37]], [[17, 32], [14, 38]], [[27, 32], [30, 38]], [[22, 33], [22, 38]]]) {
      limb(ctx, r, 3, 1.4, BARK, seed + r[1][0], 0.18);
    }
    // the trunk: fluted and fissured
    for (let y = 15; y <= 35; y++) {
      const hw = 11 + (y > 27 ? (y - 27) * 0.8 : 0);
      for (let x = Math.round(22 - hw); x <= Math.round(22 + hw); x++) {
        const rel = (x - (22 - hw)) / (2 * hw);
        let idx = rel < 0.28 ? 3 : rel < 0.58 ? 2 : rel < 0.84 ? 1 : 0;
        if (hash2(x, Math.floor(y / 4), seed) < 0.16 || (x * 3 + Math.floor(y / 6)) % 7 === 0) idx = Math.max(0, idx - 1);
        let c = BARK[idx];
        if (!winter && rel < 0.45 && valueNoise(x, y, 3, seed + 3) > 0.58) c = moss[rel < 0.2 ? 2 : 1];
        px(ctx, x, y, c);
      }
    }
    // weathered top: grey rings, radial cracks, a rotten hollow in the middle
    for (let y = 10; y <= 21; y++) {
      for (let x = 10; x <= 34; x++) {
        const dx = (x + 0.5 - 22) / 11.5;
        const dy = (y + 0.5 - 15.5) / 4.8;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r > 1) continue;
        const ang = Math.atan2(dy, dx);
        let c = r > 0.86 ? BARK[3] : Math.floor(r * 6) % 2 ? '#8a7a64' : '#a4937a';
        if (r < 0.86 && r > 0.3 && Math.abs(Math.sin(ang * 3 + 0.5)) < 0.09) c = '#4e3e2e';
        if (r < 0.26) c = r < 0.16 ? '#1e1610' : '#3a2c1e';
        if (winter && r > 0.26 && hash2(x, y, seed) < 0.85) c = SNOW[dx < 0.2 ? 2 : 1];
        else if (!winter && r > 0.75 && dx < 0 && valueNoise(x, y, 2, seed + 8) > 0.5) c = moss[2];
        px(ctx, x, y, c);
      }
    }
    if (!felled) {
      // heartwood burls: knobbly, red-brown, swirled grain
      for (const [bx, by, r] of SPOTS) {
        blob(ctx, bx, by, Math.round(r), Math.round(r * 0.85), BURL, seed + bx);
        for (let k = 0; k < 4; k++) px(ctx, bx - 1 + Math.round(Math.cos(k * 1.7) * r * 0.5), by + Math.round(Math.sin(k * 1.7) * r * 0.4), '#3a180e');
        px(ctx, bx - 1, by - 1, '#d0905a');
      }
      // shelf fungus
      px(ctx, 31, 19, '#e0c898', 5, 1);
      px(ctx, 31, 20, '#b89a60', 5, 1);
      px(ctx, 32, 22, '#e0c898', 3, 1);
      px(ctx, 32, 23, '#b89a60', 3, 1);
    } else {
      // fresh flat cuts where the burls were: pale sapwood ring, red heartwood core
      for (const [bx, by, r] of SPOTS) {
        endGrain(ctx, bx, by, Math.round(r * 0.9), Math.round(r * 0.75), '#c4925a', '#e4c48e', '#d6ae76');
        px(ctx, bx, by, HEART[3], 2, 1);
        px(ctx, bx, by + 1, HEART[2], 1, 1);
      }
    }
  }, felled ? (ctx) => {
    for (let i = 0; i < 16; i++) {
      const x = 2 + Math.floor(hash2(i, 1, seed + 1) * 40);
      const y = 34 + Math.floor(hash2(i, 2, seed + 1) * 5);
      if (x > 8 && x < 36 && y < 37) continue;
      px(ctx, x, y, i % 3 ? '#e0c08a' : '#a8703e', 2 - (i % 2), 1);
    }
  } : null);
}

/** Leafy crown from overlapping blobs (same look as the valley's oaks), lit from the top-left. */
function crown(ctx, blobs, ramp, seed) {
  let minY = 1e9;
  let maxY = -1e9;
  for (const b of blobs) {
    minY = Math.min(minY, b.y - b.r);
    maxY = Math.max(maxY, b.y + b.r);
  }
  const cyAll = (minY + maxY) / 2;
  const minX = Math.min(...blobs.map((b) => b.x - b.r));
  const maxX = Math.max(...blobs.map((b) => b.x + b.r));
  for (let y = Math.floor(minY); y <= maxY; y++) {
    for (let x = Math.floor(minX); x <= maxX; x++) {
      let best = null;
      for (let k = 0; k < blobs.length; k++) {
        const b = blobs[k];
        const dx = (x + 0.5 - b.x) / b.r;
        const dy = (y + 0.5 - b.y) / b.r;
        const dd = dx * dx + dy * dy;
        if (dd > 1 - (valueNoise(x, y, 2, seed + k) - 0.5) * 0.35) continue;
        const h = Math.sqrt(Math.max(0, 1 - dd));
        const score = h * 0.6 + k * 0.08;
        if (!best || score > best.score) best = { score, dx, dy, h };
      }
      if (!best) continue;
      let v = best.h * 0.45 + (-best.dx * 0.3 - best.dy * 0.5) * 0.55 + 0.25;
      v += (valueNoise(x, y, 2.6, seed + 50) - 0.5) * 0.5;
      v -= Math.max(0, (y - cyAll) / (maxY - minY)) * 0.35;
      px(ctx, x, y, ramp[v < 0 ? 0 : v < 0.24 ? 1 : v < 0.48 ? 2 : v < 0.72 ? 3 : 4]);
    }
  }
}

function bough(ctx, x, y, angle, len, width, depth, seed) {
  const ex = x + Math.cos(angle) * len;
  const ey = y + Math.sin(angle) * len;
  const steps = Math.ceil(len * 2);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const bx = x + (ex - x) * t;
    const by = y + (ey - y) * t;
    const w = Math.max(1, Math.round(width * (1 - t * 0.5)));
    px(ctx, bx - w / 2, by, BARK[1], w, 1);
    if (w > 1) px(ctx, bx - w / 2, by, BARK[2], 1, 1);
    if (depth <= 3 && hash2(Math.round(bx), Math.round(by), seed) < 0.45) px(ctx, bx - w / 2, by - 1, SNOW[2], w, 1);
  }
  if (depth <= 0) return;
  const spread = 0.4 + hash2(depth, seed, 3) * 0.3;
  bough(ctx, ex, ey, angle - spread, len * 0.74, width * 0.66, depth - 1, seed + 1);
  bough(ctx, ex, ey, angle + spread * 0.9, len * 0.7, width * 0.66, depth - 1, seed + 2);
}

/** The Elder Oak (2x2): the valley's oldest tree, roots over the hillside, a ring of mossy stones at its feet. */
function elder_oak(variant, season) {
  const leaves = LEAVES[season]?.oak;
  const moss = MOSS[season] || MOSS.summer;
  const seed = 5700;
  return make(80, 100, -24, -66, { x: 16, y: 28, rx: 22, ry: 5 }, (ctx) => {
    // roots
    for (const r of [[[33, 88], [24, 93], [14, 96]], [[47, 88], [56, 93], [66, 96]], [[37, 90], [33, 97]], [[44, 90], [48, 97]], [[30, 84], [22, 88], [17, 92]], [[50, 84], [59, 87], [63, 91]]]) {
      limb(ctx, r, 3.4, 1.4, BARK, seed + r[1][0], 0.2);
    }
    // the great trunk: fluted, fissured, a knot hole, moss creeping up from the roots
    for (let y = 46; y <= 94; y++) {
      const flare = y > 80 ? (y - 80) * 0.75 : 0;
      const hw = 10 + flare + Math.sin(y * 0.3) * 0.8;
      for (let x = Math.round(40 - hw); x <= Math.round(40 + hw); x++) {
        const rel = (x - (40 - hw)) / (2 * hw);
        let idx = rel < 0.3 ? 3 : rel < 0.6 ? 2 : rel < 0.85 ? 1 : 0;
        if ((x + Math.floor(Math.sin(y * 0.2) * 1.5)) % 4 === 0 || hash2(x, y >> 2, seed) < 0.12) idx = Math.max(0, idx - 1);
        let c = BARK[idx];
        if (season !== 'winter' && y > 74 && rel < 0.55 && valueNoise(x, y, 3, seed + 3) > 0.5) c = moss[rel < 0.25 ? 2 : 1];
        if (hash2(x, y, seed + 4) < 0.025) c = '#a2b292'; // lichen
        px(ctx, x, y, c);
      }
    }
    for (let y = 68; y < 74; y++) for (let x = 33; x < 38; x++) {
      const dx = (x + 0.5 - 35.5) / 2.5;
      const dy = (y + 0.5 - 71) / 3;
      const d = dx * dx + dy * dy;
      if (d <= 1) px(ctx, x, y, d > 0.5 ? BARK[3] : d > 0.2 ? '#2a1c12' : '#140c08'); // an old knot hole
    }
    // two great limbs forking up into the crown
    limb(ctx, [[37, 62], [30, 54], [22, 47]], 4, 2.5, BARK, seed + 21, 0.15);
    limb(ctx, [[43, 62], [51, 54], [59, 47]], 4, 2.5, BARK, seed + 23, 0.15);
    // crown (bare boughs in winter)
    if (!leaves) {
      bough(ctx, 40, 54, -Math.PI / 2, 15, 6, 5, seed);
      bough(ctx, 38, 58, -Math.PI / 2 - 0.85, 14, 4, 4, seed + 5);
      bough(ctx, 42, 57, -Math.PI / 2 + 0.85, 14, 4, 4, seed + 7);
      bough(ctx, 36, 62, Math.PI + 0.25, 12, 3, 3, seed + 9);
      bough(ctx, 44, 62, -0.25, 12, 3, 3, seed + 11);
    } else {
      crown(ctx, [
        { x: 40, y: 32, r: 24 },
        { x: 18, y: 42, r: 14 },
        { x: 62, y: 42, r: 14 },
        { x: 24, y: 20, r: 15 },
        { x: 56, y: 20, r: 15 },
        { x: 40, y: 13, r: 13 },
        { x: 27, y: 46, r: 12 },
        { x: 54, y: 46, r: 12 },
      ], leaves, seed);
      // old man's beard hanging from the lower boughs
      const c = ctx.canvas;
      const img = ctx.getImageData(0, 0, c.width, c.height).data;
      for (let x = 6; x < 76; x += 1) {
        if (Math.abs(x - 40) < 12 || hash2(x, 7, seed) > 0.14) continue;
        let low = -1;
        for (let y = 72; y > 20; y--) if (img[((y + 1) * c.width + x + 1) * 4 + 3] >= 200) { low = y; break; }
        if (low < 0) continue;
        const n = 2 + Math.floor(hash2(x, 8, seed) * 4);
        for (let k = 1; k <= n; k++) px(ctx, x, low + k, k === n ? '#a6b47e' : '#7e8e5a'); // moss hanging in strands
      }
    }
    // ring of mossy stones set at its feet
    for (const [sx, sy, r] of [[17, 93, 3], [63, 93, 3], [26, 96, 2.5], [55, 96, 2.5]]) {
      stone(ctx, sx, sy, r + 0.6, r, seed + sx, { barnacles: 0, wet: 2, ramp: ['#4a4a4a', '#626060', '#7e7a76', '#9a958e', '#b6b0a8'] });
      if (season === 'winter') px(ctx, sx - 2, sy - r, SNOW[2], 4, 1);
      else for (let k = -2; k <= 1; k++) px(ctx, sx + k, sy - Math.round(r) + (k === -2 || k === 1 ? 1 : 0), moss[k < 0 ? 2 : 1]);
    }
  });
}

/** Glow-moths: the sprite is empty, drawShoreOverlay draws the drifting motes. */
function glow_moths() {
  return { canvas: paint(1, 1, () => {}), ox: 0, oy: 0, shadow: null };
}

/** Heartwood Bench (2x1 keepsake): dark heartwood oiled to a shine, scrolled arms, a carved wave along the back. */
function heartwood_bench(variant, season) {
  return make(34, 24, -1, -7, { x: 16, y: 14, rx: 14, ry: 2 }, (ctx) => {
    for (const lx of [4, 27]) {
      px(ctx, lx, 13, HEART[2], 3, 10);
      px(ctx, lx, 13, HEART[4], 1, 10);
      px(ctx, lx + 2, 13, HEART[0], 1, 10);
    }
    // backrest frame and carved panel
    px(ctx, 3, 2, HEART[3], 28, 3);
    px(ctx, 3, 2, HEART[5], 28, 1);
    px(ctx, 4, 5, HEART[1], 26, 6);
    for (let x = 5; x < 29; x++) {
      const y = 7 + Math.round(Math.sin(x * 0.62) * 1.4);
      px(ctx, x, y, HEART[4]);
      px(ctx, x, y + 1, HEART[2]);
    }
    for (const sx of [3, 30]) px(ctx, sx, 2, HEART[2], 1, 10);
    px(ctx, 4, 10, HEART[3], 26, 1);
    // scrolled arms
    for (const [ax, dir] of [[1, 1], [32, -1]]) {
      px(ctx, ax + (dir < 0 ? -2 : 0), 9, HEART[3], 3, 2);
      px(ctx, ax + (dir < 0 ? -2 : 0), 9, HEART[5], 3, 1);
      px(ctx, ax, 11, HEART[2], 1, 3);
      px(ctx, ax + dir, 11, HEART[4], 1, 1);
    }
    // seat, with the oiled sheen
    px(ctx, 2, 12, HEART[3], 30, 4);
    px(ctx, 2, 12, HEART[5], 30, 1);
    px(ctx, 2, 15, HEART[1], 30, 1);
    for (const sx of [7, 16, 24]) px(ctx, sx, 13, '#f2b48c', 2, 1);
    if (season === 'winter') px(ctx, 2, 11, SNOW[2], 30, 1), px(ctx, 3, 1, SNOW[2], 28, 1);
  });
}

const GLASS = [['#5ab08a', '#9ae0b8'], ['#5cb4c8', '#a8e4ee'], ['#cfdfe2', '#f4fafa'], ['#c8903e', '#f0c878'], ['#4a7ac8', '#9ac0f0']];
const CHIME_HANG = [[8, 11, 0, 3], [11, 9, -1, 0], [14, 13, 1, 2], [17, 10, 2, 3]]; // [x, glass top y, glass colour (-1 = scale), size]

/** Tide Chime (1x1 keepsake): sea glass and a glimmer scale hung from a heartwood arm on a stone. */
function tide_chime(variant, season) {
  return make(20, 36, -2, -20, { x: 8, y: 14, rx: 5, ry: 1 }, (ctx) => {
    stone(ctx, 7, 33, 6, 2.6, 5900, { barnacles: 0.05, wet: 2 });
    // post, arm and brace
    px(ctx, 4, 3, HEART[2], 2, 29);
    px(ctx, 4, 3, HEART[4], 1, 29);
    px(ctx, 3, 3, HEART[3], 16, 2);
    px(ctx, 3, 3, HEART[5], 16, 1);
    px(ctx, 18, 3, HEART[2], 1, 2);
    for (let k = 0; k < 5; k++) px(ctx, 6 + k, 9 - k, HEART[3]);
    px(ctx, 3, 1, HEART[4], 4, 2); // finial
    // strings and glass
    for (const [x, gy, col, size] of CHIME_HANG) {
      px(ctx, x, 5, '#d8cfbc', 1, gy - 5);
      if (col < 0) {
        // the glimmer scale: a pale iridescent teardrop
        px(ctx, x - 1, gy, '#f6f2c8', 3, 3);
        px(ctx, x, gy + 3, '#c8ecd8', 1, 2);
        px(ctx, x - 1, gy + 1, '#cfeee0', 1, 2);
        px(ctx, x + 1, gy + 1, '#e0d8f4', 1, 2);
        px(ctx, x, gy, '#ffffff');
        // a little sea glass below it
        px(ctx, x, gy + 6, '#d8cfbc', 1, 2);
        px(ctx, x - 1, gy + 8, GLASS[4][0], 2, 2);
        px(ctx, x - 1, gy + 8, GLASS[4][1], 1, 1);
      } else {
        const [d, l] = GLASS[col];
        px(ctx, x - 1, gy, d, 2, size);
        px(ctx, x - 1, gy, l, 1, 1);
      }
    }
    if (season === 'winter') px(ctx, 3, 2, SNOW[2], 16, 1);
  });
}

export const SHORE_MAKERS = {
  sea_rock, marram, rock_pool, driftwood, beached_boat, sea_chest, tide_board,
  thorn_tangle, ancient_stump, elder_oak, glow_moths, heartwood_bench, tide_chime,
};

// ------------------------------------------------------------------ per-frame overlays
export const SHORE_OVERLAY_TYPES = new Set(['glow_moths', 'rock_pool', 'tide_chime']);

function twinkle(ctx, x, y, k, rgb = '255,250,220') {
  const s = k < 0.5 ? k * 2 : (1 - k) * 2;
  const r = s > 0.66 ? 2 : s > 0.25 ? 1 : 0;
  ctx.fillStyle = `rgba(${rgb},${(0.35 + s * 0.65).toFixed(3)})`;
  ctx.fillRect(x, y, 1, 1);
  if (r > 0) {
    ctx.fillRect(x - r, y, r, 1);
    ctx.fillRect(x + 1, y, r, 1);
    ctx.fillRect(x, y - r, 1, r);
    ctx.fillRect(x, y + 1, 1, r);
  }
}

/**
 * x, y = screen pixel of the object's footprint top-left. Reads obj.variant (rock pools) and obj.tx/ty (phase).
 */
export function drawShoreOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const t = Number.isFinite(time) ? time : 0;
  const ph = hash2(obj.tx | 0, obj.ty | 0, 6101);
  switch (obj.type) {
    case 'glow_moths': {
      // a loose swarm of soft lights wheeling over the meadow
      for (let i = 0; i < 9; i++) {
        const a = hash2(obj.tx | 0, (obj.ty | 0) * 31 + i, 909) * Math.PI * 2;
        const sp = 0.45 + hash2(i, obj.tx | 0, 910) * 0.55;
        const rx = 6 + hash2(i, 2, 911) * 9;
        const ry = 3 + hash2(i, 3, 912) * 6;
        const mx = Math.round(x + 8 + Math.sin(t * sp + a) * rx + Math.sin(t * sp * 2.7 + a * 1.3) * 2);
        const my = Math.round(y + 2 + Math.cos(t * sp * 0.8 + a) * ry + Math.sin(t * 3.1 + a) * 1.5 - 6);
        const f = 0.6 + 0.4 * Math.sin(t * (3 + i * 0.7) + a);
        ctx.fillStyle = `rgba(190,255,150,${(0.18 * f).toFixed(3)})`;
        ctx.fillRect(mx - 2, my - 1, 5, 3);
        ctx.fillRect(mx - 1, my - 2, 3, 5);
        ctx.fillStyle = `rgba(220,255,170,${(0.5 * f).toFixed(3)})`;
        ctx.fillRect(mx - 1, my, 3, 1);
        ctx.fillRect(mx, my - 1, 1, 3);
        ctx.fillStyle = `rgba(252,255,216,${(0.7 + 0.3 * f).toFixed(3)})`;
        ctx.fillRect(mx, my, 1, 1);
        if (Math.sin(t * 16 + a * 3) > 0.2) {
          // wings catching the light
          ctx.fillStyle = 'rgba(255,255,235,0.45)';
          ctx.fillRect(mx - 1, my - 1, 1, 1);
          ctx.fillRect(mx + 1, my - 1, 1, 1);
        }
      }
      break;
    }
    case 'rock_pool': {
      // a glint sliding over the water now and then
      const k = (t * 0.3 + ph) % 1;
      if (k < 0.3) {
        const gx = x + 6 + Math.floor((k / 0.3) * 18);
        ctx.fillStyle = `rgba(255,255,255,${(0.85 * (1 - k / 0.3)).toFixed(3)})`;
        ctx.fillRect(gx, y + 5, 2, 1);
      }
      if (obj.variant === 1) {
        // something down there is breathing
        for (const [bx, off] of [[11, 0], [24, 0.45]]) {
          const p = (t * 0.7 + ph + off) % 1;
          if (p > 0.6) continue;
          ctx.fillStyle = `rgba(225,250,255,${(0.8 * (1 - p / 0.6)).toFixed(3)})`;
          ctx.fillRect(x + bx, y + 9 - Math.floor(p * 6), 1, 1);
        }
      }
      break;
    }
    case 'tide_chime': {
      // the glimmer scale (fn 11,9..13 -> footprint 9,-11..-7) twinkles; a glass piece catches the light
      const k = (t * 0.45 + ph) % 1;
      if (k < 0.35) twinkle(ctx, x + 9, y - 10, k / 0.35, '240,255,220');
      const g = (t * 0.3 + ph + 0.5) % 1;
      if (g < 0.15) {
        const [gx, gy] = [[5, -9], [11, -7], [14, -10]][Math.floor(t * 0.3 + ph + 0.5) % 3];
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillRect(x + gx, y + gy, 1, 1);
      }
      break;
    }
    default:
      break;
  }
}
