// Phase 1 object sprites: the traditional artisan crafts (data/artisan.js) - Preserves Jar, Cheese Press,
// Whisking Crock, Spinning Wheel. Same contract as sprites.js makers: (variant, season) → { canvas, ox, oy, shadow }
// relative to the footprint top-left, with the sel-out outline, like the smelting kiln.
// The idle sprite is cached; the working and ready states are drawn per frame by drawArtisanOverlay(ctx, obj, x, y,
// time) from obj.working, obj.ready, obj.out and obj.progress (World.artisanRender sets them every frame):
//   jar    - the glass fills with the crop's colour, which deepens as it sets; a bubble now and then
//   press  - the handle turns, the plate sinks, whey drips into the tray
//   crock  - the paddle stirs and cream flecks the rim
//   wheel  - the spokes spin and yarn winds onto the bobbin
// Ready: the finished good bobs above it with a twinkle (the kiln's bar does the same).
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';
import { hash2 } from './noise.js';
import { miniIcon } from './icons.js';
import { ARTISAN_GOODS } from '../data/artisan.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const WOOD = ['#3e2818', '#5a3a22', '#7a5232', '#9c6e44', '#b88a58'];
const OAK = ['#4a3220', '#6e4a2c', '#8e6438', '#b08048', '#cc9e62'];
const IRON = ['#2a2e36', '#454b56', '#6a727e', '#9aa2ae'];
const GLASS = ['#7c949c', '#a8c0c8', '#cfe2e8', '#eef8fa'];
const GLAZE = ['#2e4656', '#43667a', '#5e8aa0', '#8ab4c6'];
const CREAM = ['#a89070', '#cbb48e', '#e6d4ac', '#f6ead0'];
const CLOTH = ['#b8463a', '#f2e6d2'];

const finish = (canvas, ox, oy, shadow) => {
  selOutline(canvas);
  return { canvas, ox, oy, shadow };
};

// ------------------------------------------------------------------ idle sprites
/** A tall glass jar with a gingham cloth cover, on a little plank stand. 18x24, sits 8px above the tile. */
export function preserves_jar() {
  const c = paint(18, 24, (ctx) => {
    // plank stand
    px(ctx, 2, 20, WOOD[2], 14, 3);
    px(ctx, 2, 20, WOOD[3], 14, 1);
    px(ctx, 2, 22, WOOD[1], 14, 1);
    px(ctx, 3, 23, WOOD[0], 2, 1), px(ctx, 13, 23, WOOD[0], 2, 1);
    // glass body (the inside is drawn here empty; the overlay fills it)
    px(ctx, 4, 8, GLASS[1], 10, 12);
    px(ctx, 3, 9, GLASS[1], 1, 10), px(ctx, 14, 9, GLASS[0], 1, 10);
    px(ctx, 5, 9, GLASS[2], 8, 10);
    px(ctx, 4, 19, GLASS[0], 10, 1);
    px(ctx, 5, 7, GLASS[1], 8, 1); // shoulder
    px(ctx, 6, 5, GLASS[2], 6, 2); // neck
    px(ctx, 6, 5, GLASS[3], 1, 2);
    // cloth cover tied with string
    px(ctx, 4, 2, CLOTH[1], 10, 3);
    for (let y = 2; y < 5; y++) for (let x = 4; x < 14; x++) if ((x + y) % 2 === 0) px(ctx, x, y, CLOTH[0]);
    px(ctx, 5, 1, CLOTH[1], 8, 1);
    px(ctx, 3, 4, CLOTH[0], 1, 2), px(ctx, 14, 4, CLOTH[0], 1, 2); // corners hanging down
    px(ctx, 5, 5, '#8a6a40', 8, 1); // string
    px(ctx, 12, 5, '#c8a46a', 2, 1), px(ctx, 13, 6, '#c8a46a', 1, 1); // bow end
    // glints
    px(ctx, 5, 10, GLASS[3], 1, 6);
    px(ctx, 6, 9, GLASS[3], 1, 1);
  });
  return finish(c, -1, -8, { x: 8, y: 15, rx: 7, ry: 2 });
}

/** An oak frame with an iron screw, a pressing plate, a banded mould and a whey tray. 18x26. */
export function cheese_press() {
  const c = paint(18, 26, (ctx) => {
    // base board and whey tray
    px(ctx, 1, 22, OAK[1], 16, 3);
    px(ctx, 1, 22, OAK[2], 16, 1);
    px(ctx, 13, 20, IRON[2], 4, 2); // tray lip
    px(ctx, 13, 20, IRON[3], 4, 1);
    // posts
    px(ctx, 2, 3, OAK[2], 2, 19);
    px(ctx, 2, 3, OAK[3], 1, 19);
    px(ctx, 12, 3, OAK[2], 2, 19);
    px(ctx, 13, 3, OAK[1], 1, 19);
    // crossbeam
    px(ctx, 1, 3, OAK[3], 14, 3);
    px(ctx, 1, 3, OAK[4], 14, 1);
    px(ctx, 1, 5, OAK[1], 14, 1);
    // the mould: a little banded tub
    px(ctx, 4, 15, OAK[2], 8, 6);
    px(ctx, 4, 15, OAK[3], 1, 6);
    px(ctx, 11, 15, OAK[1], 1, 6);
    px(ctx, 4, 16, IRON[1], 8, 1), px(ctx, 4, 19, IRON[1], 8, 1); // hoops
    px(ctx, 4, 21, OAK[0], 8, 1);
    px(ctx, 11, 20, '#e8e2cc', 2, 1); // spout
    // screw through the beam (its lower part and the plate are overlay: they sink while pressing)
    px(ctx, 7, 1, IRON[2], 2, 5);
    px(ctx, 7, 1, IRON[3], 1, 5);
    px(ctx, 6, 0, IRON[1], 4, 1);
  });
  return finish(c, -1, -10, { x: 8, y: 15, rx: 7, ry: 2 });
}

/** A glazed stoneware crock with a cream band and a wooden paddle (the paddle is overlay). 18x22. */
export function whisking_crock() {
  const c = paint(18, 22, (ctx) => {
    // body: slightly bellied
    for (let y = 8; y < 21; y++) {
      const belly = y > 10 && y < 18 ? 1 : 0;
      const x0 = 3 - belly;
      const w = 12 + belly * 2;
      for (let x = x0; x < x0 + w; x++) {
        const t = (x - x0) / (w - 1);
        let col = t < 0.15 ? GLAZE[3] : t < 0.55 ? GLAZE[2] : t < 0.85 ? GLAZE[1] : GLAZE[0];
        if (y >= 12 && y <= 14) col = t < 0.15 ? CREAM[3] : t < 0.6 ? CREAM[2] : t < 0.85 ? CREAM[1] : CREAM[0]; // cream band
        px(ctx, x, y, col);
      }
    }
    px(ctx, 5, 13, GLAZE[1], 1, 1), px(ctx, 8, 13, GLAZE[1], 1, 1), px(ctx, 11, 13, GLAZE[1], 1, 1); // dots on the band
    px(ctx, 3, 20, GLAZE[0], 12, 1);
    // rim and dark mouth
    px(ctx, 2, 6, GLAZE[2], 14, 2);
    px(ctx, 2, 6, GLAZE[3], 14, 1);
    px(ctx, 4, 6, '#1c2a32', 10, 1);
    // ear handles
    px(ctx, 1, 9, GLAZE[1], 1, 3), px(ctx, 16, 9, GLAZE[0], 1, 3);
    px(ctx, 4, 9, '#cfe8f2', 1, 2); // glaze shine
  });
  return finish(c, -1, -6, { x: 8, y: 15, rx: 7, ry: 2 });
}

/** A treadle spinning wheel: rim and hub (the spokes turn in the overlay), legs, a bobbin and a tuft of fleece. 18x26. */
export function spinning_wheel() {
  const c = paint(18, 26, (ctx) => {
    // bench (slanted) and legs
    for (let x = 1; x < 17; x++) px(ctx, x, 18 + Math.floor((16 - x) / 8), WOOD[2], 1, 2);
    px(ctx, 1, 18, WOOD[3], 16, 1);
    px(ctx, 2, 20, WOOD[1], 2, 5), px(ctx, 14, 19, WOOD[1], 2, 6), px(ctx, 8, 20, WOOD[1], 2, 5);
    px(ctx, 3, 24, WOOD[0], 12, 1); // treadle bar
    // wheel upright
    px(ctx, 6, 10, WOOD[2], 2, 9);
    px(ctx, 6, 10, WOOD[3], 1, 9);
    // wheel rim: a ring around (7, 8), radius 6
    for (let a = 0; a < 64; a++) {
      const t = (a / 64) * Math.PI * 2;
      const x = Math.round(7 + Math.cos(t) * 6);
      const y = Math.round(8 + Math.sin(t) * 6);
      px(ctx, x, y, Math.sin(t) < -0.3 ? WOOD[4] : Math.cos(t) > 0.5 ? WOOD[2] : WOOD[3]);
    }
    px(ctx, 6, 7, WOOD[1], 3, 3); // hub
    px(ctx, 7, 8, WOOD[4], 1, 1);
    // maiden posts and the bobbin on the right
    px(ctx, 13, 10, WOOD[2], 1, 8), px(ctx, 16, 10, WOOD[1], 1, 8);
    px(ctx, 13, 12, CREAM[1], 4, 3); // bobbin core
    px(ctx, 13, 12, CREAM[2], 4, 1);
    // drive band from the wheel to the bobbin
    px(ctx, 12, 9, '#d8c8a8', 1, 1), px(ctx, 13, 11, '#d8c8a8', 1, 1);
    // a tuft of fleece on the distaff
    px(ctx, 14, 5, CREAM[3], 3, 3);
    px(ctx, 15, 4, CREAM[3], 2, 1);
    px(ctx, 14, 7, CREAM[2], 3, 1);
    px(ctx, 15, 8, WOOD[2], 1, 2);
  });
  return finish(c, -1, -10, { x: 8, y: 15, rx: 7, ry: 2 });
}

/** Makers keyed by object type, spread into sprites.js MAKERS. */
export const ARTISAN_MAKERS = { preserves_jar, cheese_press, whisking_crock, spinning_wheel };

// ------------------------------------------------------------------ per-frame overlays
export const ARTISAN_OVERLAY_TYPES = new Set(Object.keys(ARTISAN_MAKERS));

const flag = (obj, k) => obj?.[k] ?? obj?.data?.[k];

function twinkle(ctx, x, y, k) {
  const s = k < 0.5 ? k * 2 : (1 - k) * 2;
  const r = s > 0.66 ? 2 : s > 0.25 ? 1 : 0;
  ctx.fillStyle = `rgba(255,250,220,${(0.35 + s * 0.65).toFixed(3)})`;
  ctx.fillRect(x, y, 1, 1);
  if (r > 0) {
    ctx.fillRect(x - r, y, r, 1);
    ctx.fillRect(x + 1, y, r, 1);
    ctx.fillRect(x, y - r, 1, r);
    ctx.fillRect(x, y + 1, 1, r);
  }
}

/** The finished good bobbing above the sprite top, with a twinkle. */
function readyBadge(ctx, obj, x, top, t, ph) {
  const out = flag(obj, 'out');
  if (!out) return;
  const bob = Math.round(Math.sin(t * 3 + ph * 6));
  ctx.drawImage(miniIcon(out, 7), x + 4, top - 7 + bob);
  const k = (t * 0.6 + ph) % 1;
  if (k < 0.4) twinkle(ctx, x + 12, top - 5 + bob, k / 0.4);
}

/** x, y = screen pixel of the footprint top-left. */
export function drawArtisanOverlay(ctx, obj, x, y, time = 0) {
  x = Math.round(x);
  y = Math.round(y);
  const t = Number.isFinite(time) ? time : 0;
  const ph = hash2(obj.tx | 0, obj.ty | 0, 1601);
  const working = !!flag(obj, 'working');
  const ready = !!flag(obj, 'ready');
  const p = Math.max(0, Math.min(1, +flag(obj, 'progress') || 0));
  const good = ARTISAN_GOODS[flag(obj, 'out')];
  switch (obj.type) {
    case 'preserves_jar': {
      const sx = x - 1; // sprite left
      const top = y - 8;
      if (working || ready) {
        // fresh colour that deepens as it sets; pickles sit in a yellow-green brine with the crop in it
        const base = good?.color || '#c84a3a';
        const k = ready ? 1 : p;
        const pickle = good?.kind === 'pickles';
        const body = pickle ? shade('#c8c070', -0.1 * k) : shade(base, -0.12 - 0.22 * k);
        const lo = pickle ? '#9a9450' : shade(base, -0.35 - 0.2 * k);
        px(ctx, sx + 5, top + 10, body, 8, 9);
        px(ctx, sx + 4, top + 11, body, 1, 8);
        px(ctx, sx + 13, top + 11, lo, 1, 8);
        px(ctx, sx + 5, top + 17, lo, 8, 2);
        px(ctx, sx + 5, top + 10, shade(body, 0.25), 8, 1); // surface
        if (pickle) for (const [a, b] of [[6, 12], [9, 14], [7, 16], [11, 12], [10, 17]]) px(ctx, sx + a, top + b, shade(base, -0.1), 2, 1);
        else for (const [a, b] of [[7, 13], [10, 15], [6, 16]]) px(ctx, sx + a, top + b, shade(base, 0.15 - 0.2 * k), 1, 1);
        px(ctx, sx + 5, top + 11, 'rgba(255,255,255,0.55)', 1, 5); // the glint stays on the glass
        if (working) {
          const b = (t * 0.5 + ph) % 1; // a slow bubble rising
          if (b < 0.6) px(ctx, sx + 7 + Math.round(ph * 4), top + 17 - Math.round(b * 10), 'rgba(255,255,255,0.7)', 1, 1);
        }
      }
      if (ready) readyBadge(ctx, obj, x, top - 2, t, ph);
      return;
    }
    case 'cheese_press': {
      const sx = x - 1;
      const top = y - 10;
      // the screw comes down and the plate sinks into the mould as it presses
      const sink = working ? Math.round(p * 3) : ready ? 3 : 0;
      px(ctx, sx + 7, top + 6, IRON[2], 2, 6 + sink);
      px(ctx, sx + 7, top + 6, IRON[3], 1, 6 + sink);
      for (let k = 0; k < 6 + sink; k += 2) px(ctx, sx + 8, top + 7 + k, IRON[1], 1, 1); // thread
      px(ctx, sx + 4, top + 12 + sink, IRON[1], 8, 1); // plate
      px(ctx, sx + 4, top + 13 + sink, OAK[3], 8, 1);
      if ((working || ready) && sink < 3) px(ctx, sx + 5, top + 14 + sink, CREAM[3], 6, 1); // curd peeks out under the plate
      // handle: a bar through the top of the screw, turning while it works
      const ang = working ? t * 1.6 + ph * 6 : 0.4;
      const reach = Math.round(Math.cos(ang) * 5);
      const near = Math.sin(ang) > 0;
      px(ctx, sx + 8 + Math.min(0, reach), top - 1, near ? IRON[3] : IRON[1], Math.abs(reach) + 1, 1);
      px(ctx, sx + 8 + reach, top - 2, WOOD[3], 1, 2); // knob
      if (working) {
        const d = (t * 0.8 + ph) % 1; // whey drips into the tray
        px(ctx, sx + 13, top + 21 + Math.round(d * 1), '#f2f0e0', 1, 1);
        px(ctx, sx + 14, top + 21, 'rgba(240,236,210,0.8)', 2, 1);
      }
      if (ready) readyBadge(ctx, obj, x, top - 3, t, ph);
      return;
    }
    case 'whisking_crock': {
      const sx = x - 1;
      const top = y - 6;
      // the paddle: leaning still, or stirring round
      const a = working ? t * 4 + ph * 6 : 0;
      const lean = working ? Math.round(Math.sin(a) * 2) : 2;
      const depth = working && Math.cos(a) > 0 ? 0 : 1;
      for (let k = 0; k < 6; k++) px(ctx, sx + 9 + Math.round((lean * (6 - k)) / 6), top + k + depth, k < 2 ? WOOD[4] : WOOD[3], 1, 1);
      px(ctx, sx + 9 + lean, top - 1 + depth, WOOD[2], 2, 1); // handle end
      if (working || ready) {
        px(ctx, sx + 4, top + 6, CREAM[3], 10, 1); // cream at the mouth
        if (working && Math.sin(a * 0.5) > 0.2) px(ctx, sx + 4 + Math.round((Math.sin(a) + 1) * 4), top + 5, CREAM[3], 1, 1); // a fleck
      }
      if (ready) readyBadge(ctx, obj, x, top - 2, t, ph);
      return;
    }
    case 'spinning_wheel': {
      const sx = x - 1;
      const top = y - 10;
      const cx = sx + 7;
      const cy = top + 8;
      const a0 = working ? t * 3 + ph : 0.3;
      for (let s = 0; s < 4; s++) {
        const a = a0 + (s * Math.PI) / 4;
        for (let r = 2; r <= 5; r++) {
          px(ctx, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), WOOD[3]);
          px(ctx, Math.round(cx - Math.cos(a) * r), Math.round(cy - Math.sin(a) * r), WOOD[2]);
        }
      }
      // yarn winding onto the bobbin, thicker as it goes
      if (working || ready) {
        const wound = ready ? 3 : 1 + Math.round(p * 2);
        px(ctx, sx + 13, top + 15 - wound, CREAM[3], 4, wound);
        px(ctx, sx + 13, top + 15 - wound, '#fffaf0', 4, 1);
      }
      if (working) {
        const k = (t * 2 + ph) % 1;
        px(ctx, sx + 13 + Math.round(k * 3), top + 10, '#fffaf0', 1, 1); // the strand feeding on
      }
      if (ready) readyBadge(ctx, obj, x, top, t, ph);
      return;
    }
  }
}
