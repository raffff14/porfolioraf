// M4 farm animals: chicken, duck, cow, goat, sheep (adult and baby), drawn procedurally and cached.
// drawAnimal(ctx, animal, sx, sy, time): sx/sy = screen pixel of the animal's feet (bottom-centre).
// Reads animal.type, .baby, .dir ('down'|'up'|'left'|'right'), .moving, .mood ('happy'|'eat'|'sleep'|…),
// .ready (sheep: false = freshly shorn, short coat), .id (stable per-animal shimmer offsets).
import { paint, selOutline, mirror } from './pixel.js';
import { valueNoise, hash2 } from './noise.js';

const cache = new Map();

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** Shaded ellipse lit from the top-left. r = [deep, dark, base, light]. */
function oval(ctx, cx, cy, rx, ry, r, mask) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const v = Math.sqrt(1 - d) * 0.55 - dx * 0.3 - dy * 0.5;
      const c = r[v < -0.12 ? 0 : v < 0.22 ? 1 : v < 0.58 ? 2 : 3];
      px(ctx, x, y, mask ? mask(x, y, c) : c);
    }
  }
}

// ------------------------------------------------------------------ palettes
const RUSSET = ['#5e2c14', '#8a4824', '#b86a38', '#dc9458'];
const TAILBLK = ['#1c1814', '#2e2a26', '#4a3a2e', '#6a5440'];
const CHICK = ['#9a7414', '#d0a82a', '#f0d24a', '#fff29a'];
const DUCKW = ['#8e8c80', '#c2c0b2', '#e8e6dc', '#ffffff'];
const DUCKLING = ['#7a6418', '#b8962a', '#e0c24a', '#f8e488'];
const COWW = ['#948e84', '#c8c2b6', '#ece8de', '#ffffff'];
const COWP = ['#4a200e', '#6e3418', '#944a26', '#b4663a'];
const GOAT = ['#5a3c24', '#86603c', '#b48a5c', '#dcb886'];
const GOATD = ['#2e2018', '#4a3426', '#6a4c36', '#8a6a4c'];
const FLEECE = ['#a89e88', '#d0c6b0', '#ece4d0', '#fffaee'];
const SHORN = ['#a8907c', '#cbb49c', '#e4d0b8', '#f4e6d2'];
const FACE = ['#1e1a1c', '#2e2a2c', '#4a4446', '#6a6264'];
const ORANGE = '#e89a2a';
const ORANGE_D = '#b86e14';
const RED = '#d8382e';
const PINK = '#eea4a8';
const PINK_D = '#c87880';
const HORN = '#e4d6b4';
const HOOF = '#2a2024';
const EYE = '#16101a';

// ------------------------------------------------------------------ species
// Each painter draws one pose into a fixed canvas. side = facing right. f: 0 idle, 1/2 walk steps.
// o: { pose: 'stand'|'eat'|'sleep', sheared }
const SPECIES = {
  chicken: {
    size: { side: [16, 14], front: [12, 14] },
    side(ctx, f, o) {
      const sleep = o.pose === 'sleep';
      const d = sleep ? 2 : 0;
      oval(ctx, 3.5, 5.5 + d, 2.2, 2.6, TAILBLK); // tail fan
      px(ctx, 2, 3 + d, TAILBLK[3]);
      oval(ctx, 7.5, 8.5 + d, 4.6, 3.4, RUSSET); // body
      oval(ctx, 7, 9 + d, 2.8, 1.6, [RUSSET[0], RUSSET[0], RUSSET[1], RUSSET[2]]); // wing
      if (o.pose === 'eat') {
        oval(ctx, 11.5, 9.5, 2.2, 2.2, RUSSET);
        px(ctx, 11, 7, RED, 2, 1);
        px(ctx, 14, 10, ORANGE, 1, 2);
        px(ctx, 12, 9, EYE);
      } else {
        oval(ctx, 10.5, 4.5 + d, 2.3, 2.5, RUSSET); // head
        px(ctx, 10, 1 + d, RED, 2, 1), px(ctx, 9, 2 + d, RED, 3, 1); // comb
        px(ctx, 13, 4 + d, ORANGE, 2, 1), px(ctx, 13, 5 + d, ORANGE_D); // beak
        px(ctx, 12, 6 + d, RED, 1, 2); // wattle
        px(ctx, 11, 4 + d, sleep ? RUSSET[0] : EYE);
      }
      if (!sleep) legs(ctx, [[6, 11], [8, 11]], f, ORANGE, 2, 'toes');
    },
    front(ctx, f, o, back) {
      const d = o.pose === 'sleep' ? 2 : 0;
      if (back) oval(ctx, 6, 5 + d, 3, 2.6, TAILBLK);
      oval(ctx, 6, 8.5 + d, 4.4, 3.6, RUSSET);
      if (!back) {
        oval(ctx, 6, 4.5 + d, 2.4, 2.4, RUSSET);
        px(ctx, 5, 1 + d, RED, 2, 2);
        px(ctx, 5, 5 + d, ORANGE, 2, 1);
        px(ctx, 6, 6 + d, RED, 1, 2);
        const e = o.pose === 'sleep' ? RUSSET[0] : EYE;
        px(ctx, 4, 4 + d, e), px(ctx, 7, 4 + d, e);
      } else px(ctx, 5, 2 + d, RED, 2, 1);
      if (!d) legs(ctx, [[4, 11], [7, 11]], f, ORANGE, 2, 'toes');
    },
  },
  chick: {
    size: { side: [10, 9], front: [9, 9] },
    side(ctx, f, o) {
      const d = o.pose === 'sleep' ? 1 : 0;
      oval(ctx, 4.5, 5.5 + d, 3.4, 2.6, CHICK);
      oval(ctx, 6.8, 3 + d + (o.pose === 'eat' ? 2 : 0), 1.9, 1.9, CHICK);
      const hy = 3 + d + (o.pose === 'eat' ? 2 : 0);
      px(ctx, 8, hy, ORANGE, 2, 1);
      px(ctx, 7, hy - 1, o.pose === 'sleep' ? CHICK[0] : EYE);
      px(ctx, 2, 4 + d, CHICK[1]); // wing stub
      if (!d) legs(ctx, [[3, 7], [5, 7]], f, ORANGE, 1);
    },
    front(ctx, f, o, back) {
      const d = o.pose === 'sleep' ? 1 : 0;
      oval(ctx, 4.5, 5.5 + d, 3.4, 2.6, CHICK);
      oval(ctx, 4.5, 3 + d, 2, 1.9, CHICK);
      if (!back) {
        px(ctx, 4, 4 + d, ORANGE, 1, 1);
        const e = d ? CHICK[0] : EYE;
        px(ctx, 3, 3 + d, e), px(ctx, 5, 3 + d, e);
      }
      if (!d) legs(ctx, [[3, 7], [5, 7]], f, ORANGE, 1);
    },
  },
  duck: {
    size: { side: [17, 14], front: [12, 14] },
    side(ctx, f, o) {
      const d = o.pose === 'sleep' ? 2 : 0;
      oval(ctx, 7.5, 9 + d, 5.6, 3.3, DUCKW); // boat-shaped body
      px(ctx, 1, 6 + d, DUCKW[2], 2, 2), px(ctx, 0, 5 + d, DUCKW[3], 2, 1); // upturned tail
      oval(ctx, 7, 9 + d, 3.2, 1.6, [DUCKW[0], DUCKW[1], DUCKW[1], DUCKW[2]]); // wing
      if (o.pose === 'eat') {
        oval(ctx, 13, 10, 2, 1.8, DUCKW);
        px(ctx, 14, 11, '#f0b030', 3, 1), px(ctx, 14, 12, '#c88a1a', 3, 1);
        px(ctx, 13, 9, EYE);
      } else if (o.pose === 'sleep') {
        oval(ctx, 11, 7, 2.2, 2, DUCKW); // head tucked back
        px(ctx, 9, 7, '#f0b030', 2, 1);
      } else {
        oval(ctx, 11.5, 6.5, 1.6, 2.6, DUCKW); // neck
        oval(ctx, 12, 3.8, 2.3, 2.1, DUCKW); // head
        px(ctx, 14, 4, '#f0b030', 3, 1), px(ctx, 14, 5, '#c88a1a', 3, 1); // bill
        px(ctx, 12, 3, EYE);
      }
      if (!d) legs(ctx, [[6, 12], [9, 12]], f, ORANGE, 1, 'web');
    },
    front(ctx, f, o, back) {
      const d = o.pose === 'sleep' ? 2 : 0;
      oval(ctx, 6, 9 + d, 4.8, 3.4, DUCKW);
      if (back) px(ctx, 5, 5 + d, DUCKW[3], 2, 2);
      oval(ctx, 6, 4 + d, 2.4, 2.3, DUCKW);
      if (!back) {
        px(ctx, 5, 5 + d, '#f0b030', 2, 2), px(ctx, 5, 6 + d, '#c88a1a', 2, 1);
        const e = d ? DUCKW[1] : EYE;
        px(ctx, 4, 3 + d, e), px(ctx, 7, 3 + d, e);
      }
      if (!d) legs(ctx, [[4, 12], [7, 12]], f, ORANGE, 1, 'web');
    },
  },
  duckling: {
    size: { side: [10, 9], front: [9, 9] },
    side(ctx, f, o) {
      const d = o.pose === 'sleep' ? 1 : 0;
      oval(ctx, 4.5, 5.5 + d, 3.5, 2.5, DUCKLING);
      const hy = 3 + d + (o.pose === 'eat' ? 2 : 0);
      oval(ctx, 6.8, hy, 1.9, 1.8, DUCKLING);
      px(ctx, 6, hy - 2, DUCKLING[0], 2, 1); // darker crown
      px(ctx, 8, hy, '#e0a030', 2, 1);
      px(ctx, 7, hy - 1, d ? DUCKLING[0] : EYE);
      if (!d) legs(ctx, [[3, 7], [5, 7]], f, ORANGE, 1);
    },
    front(ctx, f, o, back) {
      const d = o.pose === 'sleep' ? 1 : 0;
      oval(ctx, 4.5, 5.5 + d, 3.4, 2.5, DUCKLING);
      oval(ctx, 4.5, 3 + d, 2, 1.8, DUCKLING);
      px(ctx, 4, 1 + d, DUCKLING[0], 2, 1);
      if (!back) {
        px(ctx, 4, 4 + d, '#e0a030', 1, 1);
        const e = d ? DUCKLING[0] : EYE;
        px(ctx, 3, 3 + d, e), px(ctx, 5, 3 + d, e);
      }
      if (!d) legs(ctx, [[3, 7], [5, 7]], f, ORANGE, 1);
    },
  },
  cow: {
    size: { side: [30, 22], front: [20, 22] },
    side(ctx, f, o) { quadSide(ctx, f, o, COW); },
    front(ctx, f, o, back) { quadFront(ctx, f, o, COW, back); },
  },
  calf: {
    size: { side: [21, 16], front: [15, 16] },
    side(ctx, f, o) { quadSide(ctx, f, o, CALF); },
    front(ctx, f, o, back) { quadFront(ctx, f, o, CALF, back); },
  },
  goat: {
    size: { side: [23, 20], front: [16, 20] },
    side(ctx, f, o) { quadSide(ctx, f, o, GOATS); },
    front(ctx, f, o, back) { quadFront(ctx, f, o, GOATS, back); },
  },
  kid: {
    size: { side: [17, 15], front: [13, 15] },
    side(ctx, f, o) { quadSide(ctx, f, o, KID); },
    front(ctx, f, o, back) { quadFront(ctx, f, o, KID, back); },
  },
  sheep: {
    size: { side: [23, 18], front: [17, 18] },
    side(ctx, f, o) { quadSide(ctx, f, o, o.sheared ? SHEEP_SHORN : SHEEP); },
    front(ctx, f, o, back) { quadFront(ctx, f, o, o.sheared ? SHEEP_SHORN : SHEEP, back); },
  },
  lamb: {
    size: { side: [17, 14], front: [13, 14] },
    side(ctx, f, o) { quadSide(ctx, f, o, LAMB); },
    front(ctx, f, o, back) { quadFront(ctx, f, o, LAMB, back); },
  },
};

/** Legs: [[x, top]] per leg; the walk steps lift alternate legs. */
function legs(ctx, list, f, color, w = 1, feet = null, bottom = null) {
  list.forEach(([x, top], i) => {
    const lift = f && (i % 2 === (f === 1 ? 0 : 1)) ? 1 : 0;
    const step = f ? (i % 2 === (f === 1 ? 0 : 1) ? 1 : -1) : 0;
    const len = (bottom ?? top + 2) - top - lift;
    px(ctx, x + (feet ? 0 : 0), top, color, w, Math.max(1, len));
    const fy = top + Math.max(1, len);
    if (feet === 'toes') px(ctx, x - 1 + step, fy, color, 3, 1);
    else if (feet === 'web') px(ctx, x - 1 + step, fy, color, 3, 1);
  });
}

// ------------------------------------------------------------------ four-legged species (shared rig)
// spec: canvas-relative geometry for the side view; the front view is derived.
const COW = {
  body: [13, 10, 9.6, 5.2], ramp: COWW, patch: COWP, patchSeed: 3,
  legsX: [5, 8, 17, 20], legTop: 14, legBottom: 20, legW: 2, legC: COWW[1], hoof: HOOF,
  head: [24.5, 8, 3.2, 3.4], headRamp: COWW, muzzle: [26.6, 10.4, 2, 1.6, PINK, PINK_D], eye: [25, 7], ear: [21, 6, COWP[2]],
  horns: [[24, 3], [26, 4]], tail: [[3, 6], [2, 13], COWP[1]], udder: [10, 15, 3, 2], forelock: COWP[2],
  front: { body: [10, 12, 7, 6], head: [10, 8.5, 3.6, 4], legsX: [6, 12], legTop: 16, legBottom: 20, ears: [5, 15, 7] },
};
const CALF = {
  body: [9, 8, 6.4, 3.8], ramp: COWW, patch: COWP, patchSeed: 9,
  legsX: [4, 6, 11, 13], legTop: 10, legBottom: 15, legW: 1, legC: COWW[1], hoof: HOOF,
  head: [16.5, 5.5, 2.8, 2.8], headRamp: COWW, muzzle: [18.4, 7.2, 1.6, 1.2, PINK, PINK_D], eye: [17, 5], ear: [14, 4, COWP[2]],
  horns: [], tail: [[3, 5], [2, 9], COWP[1]], forelock: COWP[2],
  front: { body: [7, 9, 5, 4.4], head: [7, 6, 3, 3.2], legsX: [4, 9], legTop: 11, legBottom: 15, ears: [3, 11, 5] },
};
const GOATS = {
  body: [10.5, 9, 7, 3.8], ramp: GOAT, patch: null, saddle: GOATD,
  legsX: [5, 7, 14, 16], legTop: 12, legBottom: 18, legW: 1, legC: GOATD[2], hoof: HOOF,
  head: [19, 4.8, 2.4, 2.3], headRamp: GOAT, neck: [16.5, 7, 1.8, 3], muzzle: [21, 5.8, 1.4, 1.1, GOAT[1], GOATD[1]], eye: [19, 4], ear: [16, 5, GOAT[1]],
  hornArc: [[17, 2], [16, 1], [15, 1], [14, 2]], beard: [20, 7, 2], tail: [[3, 6], [3, 4], GOATD[2]],
  front: { body: [8, 10.5, 5.6, 4.4], head: [8, 6.5, 3.3, 3.5], legsX: [5, 10], legTop: 14, legBottom: 18, ears: [3, 12, 5] },
};
const KID = {
  body: [7.5, 7, 4.8, 2.8], ramp: GOAT, patch: null, saddle: GOATD,
  legsX: [4, 5, 10, 11], legTop: 9, legBottom: 14, legW: 1, legC: GOATD[2], hoof: HOOF,
  head: [13.5, 4, 2.2, 2.1], headRamp: GOAT, muzzle: [15.2, 4.9, 1.2, 1, GOAT[1], GOATD[1]], eye: [14, 3], ear: [11, 4, GOAT[1]],
  hornArc: [], tail: [[3, 5], [3, 4], GOATD[2]],
  front: { body: [6.5, 8.5, 4.2, 3.4], head: [6.5, 5.5, 2.8, 2.9], legsX: [4, 8], legTop: 11, legBottom: 14, ears: [2, 10, 4] },
};
const SHEEP = {
  body: [10.5, 8.5, 7.4, 4.8], ramp: FLEECE, fluffy: true,
  legsX: [5, 7, 13, 15], legTop: 12, legBottom: 16, legW: 1, legC: FACE[1], hoof: HOOF,
  head: [18.5, 7, 2.3, 2.7], headRamp: FACE, muzzle: null, eye: [19, 6], eyeC: '#e8e0c8', ear: [16, 5, FACE[0]], cap: [17, 4, 3],
  front: { body: [8.5, 9, 6.6, 5], head: [8.5, 8.5, 2.6, 3], legsX: [5, 11], legTop: 13, legBottom: 16, ears: [4, 13, 7], dark: true },
};
const SHEEP_SHORN = { ...SHEEP, body: [10.5, 9.5, 6.2, 3.4], ramp: SHORN, fluffy: false, cap: null, front: { ...SHEEP.front, body: [8.5, 10, 5.2, 3.8] } };
const LAMB = {
  body: [7.5, 7.5, 5.2, 3.4], ramp: FLEECE, fluffy: true,
  legsX: [4, 5, 10, 11], legTop: 10, legBottom: 13, legW: 1, legC: FACE[1], hoof: HOOF,
  head: [13.5, 5.6, 2, 2.3], headRamp: FACE, muzzle: null, eye: [14, 5], eyeC: '#e8e0c8', ear: [11, 4, FACE[0]], cap: [12, 3, 2],
  front: { body: [6.5, 8, 4.6, 3.6], head: [6.5, 6.6, 2.2, 2.5], legsX: [4, 8], legTop: 11, legBottom: 13, ears: [3, 10, 5], dark: true },
};

function fleeceMask(seed) {
  return (x, y, c) => (valueNoise(x, y, 2, seed) > 0.62 ? FLEECE[3] : c);
}

/** Scalloped fleece edge: a ring of small puffs around the body ellipse. */
function puffs(ctx, cx, cy, rx, ry, ramp) {
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 7) {
    const x = cx + Math.cos(a) * rx * 0.86;
    const y = cy + Math.sin(a) * ry * 0.82;
    oval(ctx, x, y, 1.7, 1.5, ramp);
  }
}

function bodyPaint(ctx, s, cx, cy, rx, ry, seed) {
  if (s.fluffy) {
    puffs(ctx, cx, cy, rx, ry, s.ramp);
    oval(ctx, cx, cy, rx * 0.9, ry * 0.86, s.ramp, fleeceMask(seed));
    return;
  }
  const patch = s.patch;
  oval(ctx, cx, cy, rx, ry, s.ramp, patch ? (x, y, c) => {
    if (valueNoise(x, y, 4, s.patchSeed) <= 0.56) return c;
    const i = s.ramp.indexOf(c);
    return patch[Math.max(0, Math.min(3, i))];
  } : null);
  if (s.saddle) {
    // darker dorsal stripe along the back
    for (let x = Math.ceil(cx - rx * 0.7); x <= cx + rx * 0.7; x++) px(ctx, x, Math.round(cy - ry + 1), s.saddle[1]);
  }
}

function quadSide(ctx, f, o, s) {
  const sleep = o.pose === 'sleep';
  const eat = o.pose === 'eat';
  const d = sleep ? Math.round((s.legBottom - s.legTop) * 0.7) : 0; // lying down
  const [bx, by, brx, bry] = s.body;
  // tail first (behind)
  if (s.tail) {
    const [[x0, y0], [x1, y1], c] = s.tail;
    const n = Math.max(Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) px(ctx, x0 + Math.round(((x1 - x0) * i) / n), y0 + d + Math.round(((y1 - y0) * i) / n), c);
    if (y1 > y0 + 3) px(ctx, x1 - 1, y1 + d, s.patch ? s.patch[0] : c, 2, 2);
  }
  // far legs (darker), then body, then near legs
  if (!sleep) {
    const far = [s.legsX[0] + 1, s.legsX[2] + 1].map((x) => [x, s.legTop]);
    legs(ctx, far, f ? 3 - f : 0, shadeFor(s.legC), s.legW, null, s.legBottom);
    for (const [x] of far) px(ctx, x, s.legBottom, s.hoof, s.legW, 1);
  }
  bodyPaint(ctx, s, bx, by + d, brx, bry, 11);
  if (s.udder && !sleep) px(ctx, s.udder[0], s.udder[1], PINK, s.udder[2], s.udder[3]), px(ctx, s.udder[0], s.udder[1] + s.udder[3], PINK_D, 1, 1), px(ctx, s.udder[0] + s.udder[2] - 1, s.udder[1] + s.udder[3], PINK_D, 1, 1);
  if (!sleep) {
    const near = [s.legsX[1], s.legsX[3]].map((x) => [x, s.legTop]);
    legs(ctx, near, f, s.legC, s.legW, null, s.legBottom);
    near.forEach(([x], i) => {
      const lift = f && (i % 2 === (f === 1 ? 0 : 1)) ? 1 : 0;
      px(ctx, x, s.legBottom - lift, s.hoof, s.legW, 1);
    });
  } else {
    // folded legs peeking under the body
    px(ctx, s.legsX[1] - 1, s.legBottom - 1, s.legC, 3, 1);
    px(ctx, s.legsX[3] - 1, s.legBottom - 1, s.legC, 3, 1);
  }
  // head
  let [hx, hy, hrx, hry] = s.head;
  if (eat) {
    hy = s.legBottom - hry - 0.5;
    hx += 0.5;
  }
  hy += sleep ? d : 0;
  if (s.neck && !eat) oval(ctx, s.neck[0], s.neck[1] + (sleep ? d : 0), s.neck[2], s.neck[3], s.ramp);
  if (eat) for (let y = Math.round(by - 1); y < hy; y++) px(ctx, Math.round(hx - hrx + 0.5), y, s.headRamp[1], 2, 1); // neck reaching down
  if (s.ear) px(ctx, s.ear[0], s.ear[1] + (hy - s.head[1]), s.ear[2], 2, 1);
  if (s.hornArc) for (const [x, y] of s.hornArc) px(ctx, x, y + (hy - s.head[1]), '#9a9488');
  for (const [x, y] of s.horns || []) px(ctx, x, y + (hy - s.head[1]), HORN);
  oval(ctx, hx, hy, hrx, hry, s.headRamp);
  if (s.cap) px(ctx, s.cap[0], s.cap[1] + (hy - s.head[1]), FLEECE[2], s.cap[2], 1);
  if (s.forelock) px(ctx, Math.round(hx - 1), Math.round(hy - hry + 0.5), s.forelock, 2, 1);
  if (s.muzzle) {
    const [mx, my, mrx, mry, mc, md] = s.muzzle;
    oval(ctx, mx + (eat ? 0.5 : 0), my + (hy - s.head[1]), mrx, mry, [md, md, mc, mc]);
    px(ctx, Math.round(mx + mrx - 1 + (eat ? 0.5 : 0)), Math.round(my + (hy - s.head[1])), md);
  }
  if (s.beard && !eat) px(ctx, s.beard[0], s.beard[1] + (hy - s.head[1]), '#f4ead6', 1, s.beard[2]);
  const ey = s.eye[1] + Math.round(hy - s.head[1]);
  if (sleep) px(ctx, s.eye[0], ey, s.headRamp[0], 2, 1);
  else px(ctx, s.eye[0], ey, s.eyeC || EYE);
}

function shadeFor(c) {
  return c === COWW[1] ? COWW[0] : c === GOATD[2] ? GOATD[1] : c === FACE[1] ? FACE[0] : c;
}

function quadFront(ctx, f, o, s, back) {
  const F = s.front;
  const sleep = o.pose === 'sleep';
  const d = sleep ? Math.round((F.legBottom - F.legTop) * 0.7) : 0;
  if (!sleep) {
    F.legsX.forEach((x, i) => {
      const lift = f && (i % 2 === (f === 1 ? 0 : 1)) ? 1 : 0;
      px(ctx, x, F.legTop, s.legC, s.legW + (s.legW > 1 ? 0 : 1), F.legBottom - F.legTop - lift);
      px(ctx, x, F.legBottom - lift, s.hoof, s.legW + (s.legW > 1 ? 0 : 1), 1);
    });
  }
  const [bx, by, brx, bry] = F.body;
  // facing the camera the chest sits in the head's shadow: paint the body one tone darker so the head pops
  const bodySpec = !back && !s.fluffy ? { ...s, ramp: [s.ramp[0], s.ramp[0], s.ramp[1], s.ramp[2]], patch: s.patch ? [s.patch[0], s.patch[0], s.patch[1], s.patch[2]] : null } : s;
  bodyPaint(ctx, bodySpec, bx, by + d, brx, bry, 5);
  if (back) {
    if (s.tail) px(ctx, Math.round(bx), Math.round(by - bry + 2 + d), s.tail[2], 1, Math.round(bry * 1.2));
    // the top of the head shows over the back
    const [hx, hy, hrx] = F.head;
    oval(ctx, hx, hy - 2 + d, hrx * 0.9, 1.8, s.headRamp);
    if (s.horns?.length) px(ctx, Math.round(hx - 2), Math.round(hy - 4 + d), HORN), px(ctx, Math.round(hx + 1), Math.round(hy - 4 + d), HORN);
    return;
  }
  const [hx, hy, hrx, hry] = F.head;
  const ey = hy + d;
  const [el, er, eyY] = F.ears;
  px(ctx, el, eyY + d, s.ear ? s.ear[2] : s.headRamp[1], 2, 1);
  px(ctx, er, eyY + d, s.ear ? s.ear[2] : s.headRamp[1], 2, 1);
  if (s.horns?.length) px(ctx, Math.round(hx - 2.5), Math.round(hy - hry - 0.5 + d), HORN, 1, 2), px(ctx, Math.round(hx + 1.5), Math.round(hy - hry - 0.5 + d), HORN, 1, 2);
  if (s.hornArc?.length) px(ctx, Math.round(hx - 2.5), Math.round(hy - hry + d), '#9a9488', 1, 2), px(ctx, Math.round(hx + 1.5), Math.round(hy - hry + d), '#9a9488', 1, 2);
  oval(ctx, hx, ey, hrx, hry, s.headRamp);
  if (s.cap) px(ctx, Math.round(hx - 1), Math.round(ey - hry + 0.5), FLEECE[2], 3, 1);
  if (s.forelock) px(ctx, Math.round(hx - 1), Math.round(ey - hry + 0.5), s.forelock, 2, 1);
  if (s.muzzle) {
    const [, , mrx, mry, mc, md] = s.muzzle;
    oval(ctx, hx, ey + hry * 0.55, Math.max(1.4, mrx), mry, [md, md, mc, mc]);
    px(ctx, Math.round(hx - 1), Math.round(ey + hry * 0.55), md), px(ctx, Math.round(hx + 1), Math.round(ey + hry * 0.55), md);
  }
  if (s.beard) px(ctx, Math.round(hx), Math.round(ey + hry), '#f4ead6', 1, s.beard[2]);
  const ec = sleep ? s.headRamp[0] : s.eyeC || EYE;
  px(ctx, Math.round(hx - hrx * 0.5), Math.round(ey - 1), ec);
  px(ctx, Math.round(hx + hrx * 0.5 - 1), Math.round(ey - 1), ec);
}

// ------------------------------------------------------------------ cache + draw
const BABY = { chicken: 'chick', duck: 'duckling', cow: 'calf', goat: 'kid', sheep: 'lamb' };

function spriteFor(type, baby, dir, frame, pose, sheared) {
  const key = `${type}:${baby ? 1 : 0}:${dir}:${frame}:${pose}:${sheared ? 1 : 0}`;
  let c = cache.get(key);
  if (c) return c;
  const sp = SPECIES[baby ? BABY[type] : type] || SPECIES.chicken;
  const o = { pose, sheared };
  if (dir === 'left' || dir === 'right') {
    const [w, h] = sp.size.side;
    c = paint(w, h, (ctx) => sp.side(ctx, frame, o));
    selOutline(c);
    if (dir === 'left') c = mirror(c);
  } else {
    const [w, h] = sp.size.front;
    c = paint(w, h, (ctx) => sp.front(ctx, frame, o, dir === 'up'));
    selOutline(c);
  }
  cache.set(key, c);
  return c;
}

/** Ground shadow ellipse per adult type (babies: animalShadow scales it). */
export const ANIMAL_SHADOW = {
  chicken: { rx: 5, ry: 1.5 },
  duck: { rx: 6, ry: 1.5 },
  cow: { rx: 12, ry: 2.5 },
  goat: { rx: 8, ry: 2 },
  sheep: { rx: 9, ry: 2.5 },
};
export function animalShadow(animal) {
  const s = ANIMAL_SHADOW[animal?.type] || ANIMAL_SHADOW.chicken;
  return animal?.baby ? { rx: Math.max(3, Math.round(s.rx * 0.65)), ry: Math.max(1, s.ry - 0.5) } : s;
}

export const ANIMAL_TYPES = Object.keys(ANIMAL_SHADOW);

const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'];

function poseOf(animal) {
  const m = animal?.mood;
  if (m === 'sleep' || m === 'sleeping') return 'sleep';
  if (!animal?.moving && (m === 'eat' || m === 'eating')) return 'eat';
  return 'stand';
}

/**
 * Draw an animal with its feet at (sx, sy). Unknown types draw a chicken. Safe for any input.
 */
export function drawAnimal(ctx, animal, sx, sy, time = 0) {
  const type = ANIMAL_SHADOW[animal?.type] ? animal.type : 'chicken';
  const baby = !!animal?.baby;
  const dir = ['down', 'up', 'left', 'right'].includes(animal?.dir) ? animal.dir : 'down';
  const pose = poseOf(animal);
  const t = Number.isFinite(time) ? time : 0;
  const seed = hash2(String(animal?.id ?? '').length, (animal?.id ?? '').toString().charCodeAt(0) || 0, 7);
  const frame = animal?.moving && pose === 'stand' ? 1 + (Math.floor(t * 6 + seed * 6) % 2) : 0;
  const sheared = type === 'sheep' && !baby && animal?.ready === false;
  const c = spriteFor(type, baby, dir, frame, pose, sheared);
  const x = Math.round((Number.isFinite(sx) ? sx : 0) - c.width / 2);
  const y = Math.round((Number.isFinite(sy) ? sy : 0) - c.height + 1);
  // idle chewing/breathing: a 1px dip now and then while standing still
  const dip = !animal?.moving && pose === 'stand' && ((t * 0.7 + seed) % 1) < 0.12 ? 1 : 0;
  ctx.drawImage(c, x, y + dip);
  if (pose === 'sleep') {
    const k = (t * 0.6 + seed) % 1;
    ctx.fillStyle = `rgba(240,240,255,${(1 - k).toFixed(3)})`;
    const zx = x + c.width - 3 + Math.round(k * 3);
    const zy = y - 1 - Math.round(k * 6);
    ctx.fillRect(zx, zy, 3, 1), ctx.fillRect(zx + 1, zy + 1, 1, 1), ctx.fillRect(zx, zy + 2, 3, 1);
  }
  if (animal?.mood === 'happy') {
    const k = (t * 0.9 + seed) % 1;
    const hx = x + Math.round(c.width / 2) - 2;
    const hy = y - 4 - Math.round(k * 5);
    const a = (k < 0.7 ? 1 : (1 - k) / 0.3).toFixed(3);
    HEART.forEach((row, j) => {
      for (let i = 0; i < 5; i++) {
        if (row[i] !== '#') continue;
        ctx.fillStyle = j === 0 || (j === 1 && i === 1) ? `rgba(255,170,180,${a})` : `rgba(226,58,74,${a})`;
        ctx.fillRect(hx + i, hy + j, 1, 1);
      }
    });
  }
}

/** Size of an animal's sprite (for hit-testing). */
export function animalSize(animal) {
  const type = ANIMAL_SHADOW[animal?.type] ? animal.type : 'chicken';
  const sp = SPECIES[animal?.baby ? BABY[type] : type];
  const side = animal?.dir === 'left' || animal?.dir === 'right';
  const [w, h] = side ? sp.size.side : sp.size.front;
  return { w, h };
}

export function clearAnimalCache() {
  cache.clear();
}
