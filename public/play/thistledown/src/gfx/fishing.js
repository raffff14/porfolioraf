// M4 fishing visuals: bobber, line and splash. All draw in screen space, pixel-snapped.
// drawBobber(ctx, sx, sy, state, time) — sx/sy = the waterline point under the bobber.
//   state: 'float' (slow bob + faint rings) | 'nibble' (twitches) | 'bite' (yanked under, '!' flash) | 'reel' (skims, wake)
// drawLine(ctx, x0, y0, x1, y1, tension) — rod tip → bobber. tension 0 sags, 1 is straight, pale and taut.
// drawSplash(ctx, sx, sy, t) — t 0..1 through a ~0.6 s splash (droplets + ring). Nothing drawn outside 0..1.

const RED = '#d8382e';
const RED_D = '#9a2420';
const CAP = '#fbf6ea';
const CAP_D = '#c9c0ae';
const STEM = '#3a2a24';
const FOAM = '#e0f3ff';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** Expanding flat ring on the water (pixel ellipse outline). */
function ring(ctx, cx, cy, r, alpha) {
  if (r < 1 || alpha <= 0) return;
  ctx.fillStyle = `rgba(224,243,255,${Math.min(1, alpha).toFixed(3)})`;
  const ry = Math.max(1, r * 0.35);
  const steps = Math.max(8, Math.round(r * 4));
  let last = '';
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + Math.sin(a) * ry);
    const k = `${x},${y}`;
    if (k === last) continue;
    last = k;
    ctx.fillRect(x, y, 1, 1);
  }
}

/** The bobber body: red bottom half, white cap, little stem. top = y of the stem tip. */
function bobberBody(ctx, x, top, sunk) {
  px(ctx, x, top, STEM, 1, 2); // antenna
  if (sunk < 3) {
    px(ctx, x - 1, top + 2, CAP, 3, 1);
    px(ctx, x - 2, top + 3, CAP, 5, 1);
    px(ctx, x - 2, top + 3, CAP_D, 1, 1);
    px(ctx, x - 1, top + 2, '#ffffff', 1, 1);
  }
  if (sunk < 2) {
    px(ctx, x - 2, top + 4, RED, 5, 1);
    px(ctx, x - 1, top + 5, RED, 3, 1);
    px(ctx, x + 2, top + 4, RED_D, 1, 1);
    px(ctx, x + 1, top + 5, RED_D, 1, 1);
  }
}

export function drawBobber(ctx, sx, sy, state = 'float', time = 0) {
  const x = Math.round(fin(sx));
  const y = Math.round(fin(sy));
  const t = fin(time);
  let dy = 0; // vertical offset of the body
  let dx = 0;
  let sunk = 0; // rows hidden under the water (0 floating, 3 fully under)
  switch (state) {
    case 'nibble': {
      const k = (t * 5) % 1;
      dy = k < 0.25 ? 1 : 0;
      dx = (Math.floor(t * 5) % 2) * (k < 0.25 ? 1 : 0);
      ring(ctx, x, y, 2 + k * 4, (1 - k) * 0.7);
      break;
    }
    case 'bite': {
      sunk = 3;
      dy = 2;
      const k = (t * 3) % 1;
      ring(ctx, x, y, 2 + k * 6, (1 - k) * 0.9);
      ring(ctx, x, y, 1 + ((k + 0.5) % 1) * 6, (1 - ((k + 0.5) % 1)) * 0.6);
      // splash flecks + a "!" flash above
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI + 0.3;
        px(ctx, x + Math.cos(a) * 3, y - 1 - Math.sin(a) * 2 - ((t * 8 + i) % 2), FOAM);
      }
      if (Math.floor(t * 6) % 2 === 0) {
        px(ctx, x - 1, y - 14, '#2a1f33', 3, 7);
        px(ctx, x, y - 13, '#ffd36b', 1, 3);
        px(ctx, x, y - 9, '#ffd36b', 1, 1);
      }
      break;
    }
    case 'reel': {
      dx = Math.round(Math.sin(t * 9));
      // V-shaped wake trailing behind
      for (let i = 1; i <= 4; i++) {
        const a = Math.max(0, 0.7 - i * 0.15);
        ctx.fillStyle = `rgba(224,243,255,${a.toFixed(3)})`;
        ctx.fillRect(x + dx - i * 2 - 1, y + Math.ceil(i / 2), 1, 1);
        ctx.fillRect(x + dx + i * 2 + 1, y + Math.ceil(i / 2), 1, 1);
      }
      sunk = 1;
      dy = 1;
      break;
    }
    default: {
      // float: a slow two-pixel bob and a lazy ring every couple of seconds
      dy = Math.sin(t * 2.2) > 0.3 ? 1 : 0;
      const k = (t * 0.45) % 1;
      ring(ctx, x, y + 1, 2 + k * 6, (1 - k) * 0.45);
    }
  }
  bobberBody(ctx, x + dx, y - 6 + dy, sunk);
  // waterline: a short highlight where the float breaks the surface
  if (sunk < 3) px(ctx, x + dx - 2, y, 'rgba(224,243,255,0.85)', 5, 1);
}

/**
 * Fishing line from the rod tip (x0, y0) to the bobber (x1, y1). tension 0..1: slack lines hang in a
 * shallow catenary-like sag, tight ones are straight; colour goes from a soft grey-white to bright and pale.
 */
export function drawLine(ctx, x0, y0, x1, y1, tension = 0) {
  x0 = fin(x0); y0 = fin(y0); x1 = fin(x1); y1 = fin(y1);
  const k = Math.max(0, Math.min(1, fin(tension)));
  const len = Math.hypot(x1 - x0, y1 - y0);
  const sag = (1 - k) * Math.min(18, len * 0.22);
  const n = Math.max(2, Math.ceil(len));
  const alpha = (0.55 + k * 0.4).toFixed(3);
  ctx.fillStyle = k > 0.85 ? `rgba(255,250,240,${alpha})` : `rgba(226,232,240,${alpha})`;
  let lx = null;
  let ly = null;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = Math.round(x0 + (x1 - x0) * u);
    const y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
    if (x === lx && y === ly) continue;
    ctx.fillRect(x, y, 1, 1);
    lx = x;
    ly = y;
  }
  // a taut line vibrates: a faint second pixel along the middle third
  if (k > 0.85) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    const mx = Math.round((x0 + x1) / 2);
    const my = Math.round((y0 + y1) / 2) + (Math.floor(performanceNow() * 20) % 2 ? 1 : -1);
    ctx.fillRect(mx, my, 1, 1);
  }
}

function performanceNow() {
  return typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
}

/** Splash at (sx, sy) on the water: droplets arc up and fall, a ring spreads. t in 0..1. */
export function drawSplash(ctx, sx, sy, t = 0) {
  const p = fin(t, -1);
  if (p < 0 || p > 1) return;
  const x = Math.round(fin(sx));
  const y = Math.round(fin(sy));
  ring(ctx, x, y, 2 + p * 9, (1 - p) * 0.9);
  if (p > 0.25) ring(ctx, x, y, 1 + (p - 0.25) * 7, (1 - p) * 0.6);
  const drops = [[-1, 1.0], [1, 1.1], [-0.6, 1.6], [0.6, 1.5], [0, 1.9], [-1.4, 0.7], [1.4, 0.8]];
  for (const [vx, vy] of drops) {
    const dx = vx * 6 * p;
    const dyp = -vy * 10 * p + 14 * p * p; // up then down
    if (dyp > 0.5) continue; // back in the water
    const a = (1 - p * 0.6).toFixed(3);
    ctx.fillStyle = `rgba(224,243,255,${a})`;
    ctx.fillRect(Math.round(x + dx), Math.round(y + dyp), 1, p < 0.3 ? 2 : 1);
  }
  // central plume on the first frames
  if (p < 0.35) {
    const h = Math.round((1 - p / 0.35) * 5);
    px(ctx, x - 1, y - h, FOAM, 3, h);
    px(ctx, x, y - h - 1, '#ffffff', 1, 1);
  }
}
