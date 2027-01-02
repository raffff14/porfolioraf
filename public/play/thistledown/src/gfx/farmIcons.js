// M4 farm-life item icons (16×16, drawn procedurally, outlined by icons.js): fish, forage, animal products,
// dishes, the fishing rod / milk pail / shears / bait, building orders and animal crates.
import { shade } from './palette.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const ramp4 = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];

/** Shaded ellipse lit from the top-left. */
function oval(ctx, cx, cy, rx, ry, r) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const v = Math.sqrt(1 - d) * 0.55 - dx * 0.35 - dy * 0.45;
      px(ctx, x, y, r[v < -0.1 ? 0 : v < 0.25 ? 1 : v < 0.6 ? 2 : 3]);
    }
  }
}

function line(ctx, x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    px(ctx, x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

const hashI = (a, b) => {
  let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h >>> 0) % 1000) / 1000;
};

// ------------------------------------------------------------------ fish
// A side-on fish facing left. s: { x0, x1, cy, h, tail, back, side, belly, fin, pattern, … }
function fishBody(ctx, s) {
  const { x0 = 1, x1 = 15, cy = 8, h = 3.5, tail = 3 } = s;
  const xt = x1 - tail;
  const geo = [];
  for (let x = x0; x <= xt; x++) {
    const u = (x - x0) / Math.max(1, xt - x0);
    const prof = u < (s.headU ?? 0.32) ? 0.25 + 0.75 * Math.sqrt(u / (s.headU ?? 0.32)) : 1 - ((u - (s.headU ?? 0.32)) / (1 - (s.headU ?? 0.32))) * (1 - (s.stalk ?? 0.35));
    const hh = Math.max(0.6, h * prof);
    const top = Math.round(cy - hh * (s.hump ?? 1));
    const bot = Math.round(cy + hh);
    geo.push({ x, u, top, bot });
    for (let y = top; y <= bot; y++) {
      const v = (y - top) / Math.max(1, bot - top); // 0 top .. 1 bottom
      let c = v < 0.34 ? s.back : v > 0.7 ? s.belly : s.side;
      if (y === top) c = shade(s.back, -0.18);
      if (s.pattern) c = s.pattern(x, y, u, v, c) || c;
      px(ctx, x, y, c);
    }
  }
  return geo;
}

function fishFins(ctx, s, geo) {
  const { x1 = 15, cy = 8, tail = 3 } = s;
  const xt = x1 - tail;
  const fin = s.fin;
  // tail
  for (let x = xt + 1; x <= x1; x++) {
    const v = (x - xt) / tail;
    const spread = Math.round(1 + v * (s.tailH ?? 3));
    for (let y = cy - spread; y <= cy + spread; y++) {
      if (s.fork !== false && v > 0.5 && Math.abs(y - cy) < (v - 0.4) * (s.tailH ?? 3)) continue;
      if (s.tailTop && y > cy + Math.round(spread * 0.4)) continue; // heterocercal (sturgeon)
      px(ctx, x, y, Math.abs(y - cy) === spread ? shade(fin, -0.25) : fin);
    }
  }
  // dorsal fin
  const [d0, d1] = s.dorsal ?? [0.38, 0.66];
  for (const g of geo) {
    if (g.u < d0 || g.u > d1) continue;
    const k = (g.u - d0) / (d1 - d0);
    const hgt = Math.max(1, Math.round((s.dorsalH ?? 2) * (k < 0.3 ? 1 : 1 - (k - 0.3) * 0.8)));
    px(ctx, g.x, g.top - hgt, s.dorsalC ?? fin, 1, hgt);
  }
  // anal + pelvic fins
  for (const g of geo) {
    if ((g.u > 0.62 && g.u < 0.78) || (g.u > 0.38 && g.u < 0.46)) px(ctx, g.x, g.bot + 1, s.lowFin ?? fin);
  }
  // pectoral fin, gill line, eye, mouth
  const head = geo[Math.min(geo.length - 1, Math.round(geo.length * 0.26))];
  px(ctx, head.x + 1, cy + 1, s.pecC ?? fin, 2, 1);
  const gill = geo[Math.min(geo.length - 1, Math.round(geo.length * 0.2))];
  for (let y = gill.top + 1; y < gill.bot; y++) if (y !== cy + 1) px(ctx, gill.x, y, shade(s.side, -0.28));
  if (s.gillSpot) px(ctx, gill.x - 1, cy - 1, s.gillSpot, 2, 2);
  const ex = (s.x0 ?? 1) + (s.eyeX ?? 2);
  const ey = cy - 1 + (s.eyeY ?? 0);
  if (s.bigEye) {
    px(ctx, ex, ey, s.bigEye, 2, 2);
    px(ctx, ex + 1, ey + 1, '#1a1418');
    px(ctx, ex, ey, '#ffffff');
  } else {
    px(ctx, ex, ey, s.eyeC ?? '#1a1418');
    px(ctx, ex - 1, ey, s.eyeRing ?? shade(s.back, 0.4));
  }
  px(ctx, s.x0 ?? 1, cy + (s.mouthY ?? 1), shade(s.side, -0.45));
}

function fish(s) {
  return (ctx) => {
    const geo = fishBody(ctx, s);
    fishFins(ctx, s, geo);
    s.extra?.(ctx, geo);
  };
}

const bars = (col, every = 3, from = 0.3, to = 0.85) => (x, y, u, v, c) => (u > from && u < to && x % every === 0 && v < 0.75 ? col : c);
const spots = (cols, density, seed, vMax = 0.8) => (x, y, u, v, c) => {
  if (v > vMax || u < 0.2) return c;
  const n = hashI(x * 3 + seed, y * 7 - seed);
  return n < density ? cols[Math.floor(n * 997) % cols.length] : c;
};
const chain = (...fs) => (x, y, u, v, c) => fs.reduce((acc, f) => f(x, y, u, v, acc) || acc, c);

const FISH_ICONS = {
  bluegill: fish({ h: 4.6, cy: 8, back: '#3a5a6a', side: '#5a8a8a', belly: '#e8a03a', fin: '#4a6a7a', tail: 3, tailH: 3, dorsalH: 2, gillSpot: '#1a2a3a', pattern: bars('#3a5a5a', 3) }),
  pumpkinseed: fish({ h: 4.4, back: '#4a7a5a', side: '#7aa86a', belly: '#f0902a', fin: '#5a8a6a', gillSpot: '#d83a2e', pattern: spots(['#4ab0c8', '#e88a3a'], 0.2, 3) }),
  yellow_perch: fish({ h: 3.4, back: '#6a7a2a', side: '#e0c84a', belly: '#f4ead0', fin: '#e8823a', dorsalC: '#7a6a3a', pattern: bars('#4a5a2a', 3, 0.25, 0.9) }),
  carp: fish({ h: 4, x0: 0, back: '#7a5a24', side: '#c0903a', belly: '#e8c878', fin: '#9a6a34', dorsal: [0.3, 0.8], hump: 1.2, pattern: (x, y, u, v, c) => ((x + y) % 3 === 0 && u > 0.25 && v < 0.75 ? shade(c, -0.15) : c),
    extra: (ctx) => px(ctx, 0, 10, '#7a5a24', 1, 2) }),
  chub: fish({ h: 3, back: '#4a5a6a', side: '#b8c4cc', belly: '#eef2f4', fin: '#c8a090', pattern: (x, y, u, v, c) => ((x + y) % 4 === 0 && v > 0.3 && v < 0.7 && u > 0.25 ? '#d8e0e6' : c) }),
  brook_trout: fish({ h: 3.2, back: '#3a5a3a', side: '#6a8a4a', belly: '#e8743a', fin: '#e8743a', lowFin: '#f4f4ee',
    pattern: chain(spots(['#e8e0a0'], 0.28, 7, 0.4), spots(['#e83a3a'], 0.1, 11, 0.7)) }),
  rainbow_trout: fish({ h: 3.2, back: '#4a6a5a', side: '#c8ccd0', belly: '#f4f4f0', fin: '#8a9a8a',
    pattern: chain((x, y, u, v) => (v > 0.36 && v < 0.62 && u > 0.12 ? '#e86a8a' : null), spots(['#2a2a2e'], 0.12, 5, 0.5)) }),
  smallmouth_bass: fish({ h: 3.8, back: '#5a4a2a', side: '#a8843a', belly: '#e8d4a0', fin: '#8a6a3a', eyeC: '#c83a2e', pattern: bars('#5a3a1a', 3, 0.2, 0.9) }),
  largemouth_bass: fish({ h: 3.8, back: '#3a5a2a', side: '#7aa04a', belly: '#e8e8c8', fin: '#5a7a3a', mouthY: 0,
    pattern: (x, y, u, v) => (v > 0.4 && v < 0.6 && u > 0.18 && (x % 3) !== 1 ? '#2a3a1a' : null),
    extra: (ctx) => px(ctx, 1, 8, '#2a3a1a', 2, 1) }),
  crappie: fish({ h: 4.4, back: '#5a6a5a', side: '#c8d4c4', belly: '#f2f4ec', fin: '#8a9a8a', dorsal: [0.4, 0.75], dorsalH: 3, pattern: spots(['#2a3a2a', '#4a5a4a'], 0.3, 9, 0.85) }),
  golden_tench: fish({ h: 3.8, back: '#c8782a', side: '#f0b030', belly: '#fadc7a', fin: '#d8882a', eyeC: '#c83a2e', fork: false, tailH: 3, stalk: 0.55, dorsal: [0.45, 0.62] }),
  catfish: fish({ h: 3.2, x0: 2, back: '#3a4a5a', side: '#6a7a8a', belly: '#d8dce0', fin: '#4a5a6a', headU: 0.2, hump: 0.85, eyeY: 0, dorsal: [0.3, 0.42], dorsalH: 3,
    pattern: spots(['#2a3440'], 0.08, 13, 0.6),
    extra: (ctx) => { line(ctx, 2, 9, 0, 12, '#2a3440'); line(ctx, 3, 9, 1, 13, '#2a3440'); line(ctx, 2, 7, 0, 5, '#2a3440'); } }),
  eel(ctx) {
    const B = ['#3a3a1a', '#5a5a2a', '#7a7a3a'];
    for (let x = 1; x <= 15; x++) {
      const y = Math.round(8 + Math.sin(x * 0.55 + 0.4) * 3.2);
      const th = x < 4 ? 2 : x > 12 ? 1 : 2;
      px(ctx, x, y - 1, B[0]); // fin ridge
      px(ctx, x, y, B[x < 3 ? 2 : 1], 1, th);
      px(ctx, x, y + th, '#d8c870');
    }
    px(ctx, 1, 6, '#1a1418');
    px(ctx, 2, 6, '#c8c0a0');
  },
  pike: fish({ h: 2.6, x0: 0, x1: 15, cy: 8, back: '#3a5a2a', side: '#6a8a3a', belly: '#e8e8c8', fin: '#8a7a3a', headU: 0.18, stalk: 0.55, dorsal: [0.7, 0.82],
    pattern: spots(['#d8e0a0'], 0.32, 21, 0.65), eyeX: 3,
    extra: (ctx) => px(ctx, 0, 9, '#5a6a3a', 2, 1) }),
  walleye: fish({ h: 3.1, back: '#5a5a2a', side: '#b8a04a', belly: '#ece6c8', fin: '#9a8a3a', bigEye: '#f0e8a0', dorsal: [0.3, 0.72],
    pattern: (x, y, u, v, c) => (v < 0.5 && (x + (y >> 1)) % 4 === 0 && u > 0.2 ? '#4a4a1a' : c),
    extra: (ctx) => px(ctx, 15, 10, '#ffffff', 1, 1) }),
  grayling: fish({ h: 3, back: '#5a5a6a', side: '#a8a8bc', belly: '#e8e4ec', fin: '#8a6a8a', dorsal: [0.2, 0.62], dorsalH: 5, dorsalC: '#8a4a7a',
    pattern: spots(['#2a2a34'], 0.08, 17, 0.55),
    extra: (ctx, geo) => { for (const g of geo) if (g.u > 0.24 && g.u < 0.6 && g.x % 2 === 0) px(ctx, g.x, g.top - 3, '#e86a8a'); } }),
  burbot: fish({ h: 3, back: '#5a4a2a', side: '#8a7a4a', belly: '#d8cca0', fin: '#6a5a3a', headU: 0.22, stalk: 0.2, fork: false, tailH: 2, dorsal: [0.45, 0.98], dorsalH: 1,
    pattern: (x, y, u, v, c) => (hashI(x >> 1, y >> 1) < 0.4 && v < 0.75 ? '#4a3a1a' : c),
    extra: (ctx) => px(ctx, 2, 11, '#4a3a1a', 1, 2) }),
  sturgeon: fish({ h: 2.6, x0: 1, x1: 15, back: '#4a525a', side: '#8a929a', belly: '#d8dcde', fin: '#5a626a', headU: 0.24, stalk: 0.4, tailTop: true, tailH: 3.5, dorsal: [0.75, 0.85], eyeX: 3,
    pattern: (x, y, u, v) => (u > 0.2 && x % 3 === 0 && (v < 0.1 || (v > 0.45 && v < 0.55)) ? '#e8ecee' : null),
    extra: (ctx) => { px(ctx, 0, 8, '#6a727a', 1, 1); px(ctx, 2, 10, '#3a424a', 1, 2); px(ctx, 3, 10, '#3a424a', 1, 2); } }),
  hollow_ghostfish: fish({ h: 3.6, back: '#a8d0e8', side: '#d0ecf8', belly: '#eef8ff', fin: '#b8e0f4', eyeC: '#2ab8d0', eyeRing: '#7fe8f0', dorsalC: '#c8ecfa',
    pattern: (x, y, u, v) => {
      if (u < 0.2 || u > 0.92) return null;
      if (v > 0.4 && v < 0.6) return '#8ab8d4'; // spine
      if (x % 2 === 0 && v > 0.15 && v < 0.85) return '#bcdcee'; // ribs
      return null;
    },
    extra: (ctx) => { px(ctx, 5, 5, '#ffffff'); px(ctx, 9, 4, '#e8fbff'); } }),
};

// ------------------------------------------------------------------ forage
const STEM = '#4a7a3a';
const FORAGE_ICONS = {
  wild_leek(ctx) {
    for (const [x, top, c] of [[5, 2, '#3f9049'], [7, 1, '#62b257'], [9, 3, '#3f9049'], [11, 4, '#2d703d']]) {
      px(ctx, x, top, c, 2, 9 - (top >> 1));
      px(ctx, x, top, shade(c, 0.3), 1, 3);
    }
    px(ctx, 6, 9, '#c8b4c8', 5, 2); // purple-flushed neck
    oval(ctx, 8.5, 12.5, 3, 2.2, ['#b8b0a0', '#e0dccc', '#f4f2ea', '#ffffff']); // bulb
    px(ctx, 7, 15, '#c8b89a', 3, 1); // roots
  },
  fiddlehead(ctx) {
    px(ctx, 9, 8, STEM, 2, 8);
    px(ctx, 9, 8, '#62b257', 1, 8);
    oval(ctx, 7.5, 6.5, 4.5, 4.5, ['#2d5a2a', '#3f7a3a', '#62a24a', '#8ac86a']);
    oval(ctx, 7, 6.5, 2.6, 2.6, ['#3f7a3a', '#62a24a', '#8ac86a', '#b4e08a']);
    px(ctx, 6, 6, '#2d5a2a', 2, 1);
    px(ctx, 7, 7, '#2d5a2a', 1, 1);
    for (const [x, y] of [[4, 3], [11, 4], [3, 8], [12, 9]]) px(ctx, x, y, '#a8865a'); // brown scales
  },
  morel(ctx) {
    px(ctx, 6, 11, '#efe6d2', 4, 4); // stem
    px(ctx, 6, 11, '#ffffff', 1, 4);
    px(ctx, 6, 15, '#c8bca0', 4, 1);
    for (let y = 1; y < 12; y++) {
      const half = Math.round(Math.min(4, 1 + (y - 1) * 0.55));
      for (let x = 8 - half; x < 8 + half; x++) {
        const cell = (Math.floor(x / 2) + Math.floor(y / 2)) % 2;
        px(ctx, x, y, cell ? '#a8804a' : (x + y) % 3 ? '#6a4a2a' : '#c89a5a');
      }
    }
  },
  wild_raspberry(ctx) {
    px(ctx, 2, 3, '#3f9049', 5, 3), px(ctx, 3, 2, '#62b257', 3, 1); // leaf
    px(ctx, 6, 5, STEM, 1, 2);
    for (const [cx, cy] of [[6, 10], [10, 8], [10, 12]]) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        px(ctx, cx + dx, cy + dy, (dx + dy) % 2 ? '#a81a3a' : '#e0405a');
      }
      px(ctx, cx - 1, cy - 1, '#ff8a9a');
    }
  },
  chanterelle(ctx) {
    for (let y = 3; y < 15; y++) {
      const half = y < 7 ? 6 - Math.abs(y - 5) * 0.5 : Math.max(1, 6 - (y - 6) * 0.6);
      for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) {
        px(ctx, x, y, y < 5 ? '#f8c84a' : y < 8 ? '#e8a830' : (x + y) % 3 === 0 ? '#c8861a' : '#e8a830');
      }
    }
    px(ctx, 3, 4, '#fadc7a', 10, 1);
    for (let x = 4; x < 12; x += 2) px(ctx, x, 6, '#b87a1a', 1, 1); // ridges
  },
  elderflower(ctx) {
    line(ctx, 8, 15, 8, 8, STEM);
    line(ctx, 8, 9, 4, 6, STEM);
    line(ctx, 8, 9, 12, 6, STEM);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI;
      const r = 3 + (i % 3) * 1.3;
      const x = 8 + Math.cos(a) * r * 1.4;
      const y = 6 - Math.sin(a) * r * 0.75;
      px(ctx, x, y, i % 4 === 0 ? '#e8d48a' : '#fbf6e0', 1, 1);
      if (i % 2) px(ctx, x + 1, y, '#f4ecc8');
    }
    px(ctx, 6, 5, '#fbf6e0', 5, 2);
  },
  hazelnut(ctx) {
    // leafy husk
    for (const [x, y] of [[3, 3], [4, 2], [11, 2], [12, 3], [5, 1], [10, 1]]) px(ctx, x, y, '#62b257', 1, 3);
    px(ctx, 4, 4, '#3f9049', 8, 3);
    px(ctx, 5, 4, '#8ac86a', 6, 1);
    oval(ctx, 8, 10, 4.5, 4.5, ['#4a2a14', '#7a4a24', '#a8743a', '#d4a060']);
    px(ctx, 5, 6, '#e0d0b0', 6, 2); // pale cap scar
    px(ctx, 6, 6, '#f2e8d0', 3, 1);
  },
  porcini(ctx) {
    oval(ctx, 8, 11.5, 3.2, 3.5, ['#b8a888', '#d8ccb0', '#efe6d2', '#ffffff']); // fat stem
    oval(ctx, 8, 6, 6.5, 4, ['#4a2a14', '#6a3a1a', '#8a5226', '#b87a40']); // cap
    px(ctx, 3, 8, '#e8d8a0', 10, 1); // pale pore edge
    px(ctx, 5, 3, '#c8925a', 3, 1);
  },
  crab_apple(ctx) {
    line(ctx, 8, 1, 6, 5, '#6a4a2a');
    line(ctx, 8, 1, 11, 6, '#6a4a2a');
    px(ctx, 9, 1, '#62b257', 3, 2);
    oval(ctx, 5.5, 9.5, 3.4, 3.4, ['#7a1a1a', '#b83a2a', '#e06a3a', '#f8c060']);
    oval(ctx, 11, 11, 3.4, 3.4, ['#7a1a1a', '#b83a2a', '#e0602a', '#f4d070']);
  },
  rosehip(ctx) {
    line(ctx, 3, 15, 10, 5, '#6a3a2a');
    px(ctx, 6, 12, '#3f7a3a', 2, 1);
    for (const [cx, cy] of [[5, 6], [11, 4], [11, 10]]) {
      oval(ctx, cx, cy, 2.2, 2.8, ['#6a1414', '#a8241a', '#e0402a', '#ff8a6a']);
      px(ctx, cx - 1, cy - 4 + 1, '#2a1a14', 3, 1); // dried sepals
    }
  },
  winter_cress(ctx) {
    for (const [cx, cy, r] of [[5, 10, 3], [11, 10, 3], [8, 7, 3.2], [8, 12, 2.8]]) {
      oval(ctx, cx, cy, r, r * 0.8, ['#1e4a2a', '#2d6a3a', '#3f8a4a', '#6ab060']);
    }
    px(ctx, 8, 2, STEM, 1, 4);
    for (const [x, y] of [[7, 1], [9, 2], [8, 0], [6, 3], [10, 3]]) px(ctx, x, y, '#f3d35b');
    px(ctx, 4, 13, '#fbfdff', 3, 1), px(ctx, 10, 6, '#fbfdff', 2, 1); // frost specks
  },
  pine_cone(ctx) {
    for (let y = 2; y < 15; y++) {
      const half = Math.round(y < 6 ? 1.5 + (y - 2) * 0.8 : 4.6 - (y - 6) * 0.3);
      for (let x = 8 - half; x < 8 + half; x++) {
        const row = Math.floor((y - 2) / 2);
        const lx = (x + (row % 2) * 2) % 4;
        px(ctx, x, y, (y - 2) % 2 === 1 ? '#3e2414' : lx === 0 ? '#5a3a1e' : lx === 1 ? '#c8925a' : '#8a5a2e');
      }
    }
    px(ctx, 7, 0, '#5a3a1e', 2, 2);
  },
};

// ------------------------------------------------------------------ animal products
const PRODUCT_ICONS = {
  egg(ctx) {
    oval(ctx, 8, 9, 4.4, 5.6, ['#8a4a24', '#b8743a', '#d89a5a', '#f4c890']);
    px(ctx, 6, 5, '#fbe0b8', 2, 2);
  },
  duck_egg(ctx) {
    oval(ctx, 8, 9, 4.8, 6, ['#6a8a80', '#a8c8bc', '#d4ece4', '#f6fffb']);
    px(ctx, 6, 5, '#ffffff', 2, 2);
  },
  milk(ctx) {
    // glass bottle, blue foil cap
    px(ctx, 6, 1, '#4f6fab', 4, 2);
    px(ctx, 6, 1, '#7a9ad0', 4, 1);
    px(ctx, 6, 3, '#e8f0f4', 4, 2); // neck
    for (let y = 5; y < 15; y++) {
      const half = y < 7 ? 2 + (y - 5) : 4;
      px(ctx, 8 - half, y, '#fbfbf6', half * 2, 1);
    }
    px(ctx, 4, 7, '#ffffff', 1, 7);
    px(ctx, 11, 7, '#d8dce0', 1, 7);
    px(ctx, 5, 9, '#4f6fab', 6, 3); // label
    px(ctx, 6, 10, '#ffffff', 4, 1);
    px(ctx, 4, 14, '#c8ccd0', 8, 1);
  },
  goat_milk(ctx) {
    // stoneware jug with a cork
    px(ctx, 7, 1, '#c8a070', 3, 2);
    oval(ctx, 8, 10, 5, 5, ['#8a7a64', '#b8a888', '#dcd0b4', '#f4ecd8']);
    px(ctx, 6, 3, '#dcd0b4', 5, 3);
    px(ctx, 6, 3, '#f4ecd8', 2, 3);
    px(ctx, 12, 6, '#b8a888', 2, 1), px(ctx, 13, 7, '#b8a888', 1, 4), px(ctx, 12, 10, '#b8a888', 1, 1); // handle
    px(ctx, 4, 9, '#9a6a34', 8, 2); // band
    px(ctx, 4, 9, '#c08a3a', 8, 1);
  },
  wool(ctx) {
    for (const [cx, cy, r] of [[5, 9, 3.4], [10, 8, 3.8], [7, 5.5, 3.2], [8, 11.5, 3.4], [12, 11.5, 2.6]]) {
      oval(ctx, cx, cy, r, r * 0.9, ['#a89e88', '#d0c6b0', '#ece4d0', '#fffaee']);
    }
    for (let i = 0; i < 6; i++) px(ctx, 4 + i * 2, 7 + (i % 2) * 3, '#d0c6b0'); // crimp
  },
  hay(ctx) {
    for (let y = 4; y < 14; y++) for (let x = 2; x < 14; x++) {
      const n = hashI(x, y);
      px(ctx, x, y + (x % 3 === 0 ? -1 : 0), y < 6 ? '#f0d27a' : n < 0.25 ? '#c49a44' : n < 0.6 ? '#e2bf62' : '#d4ae54');
    }
    px(ctx, 2, 8, '#8a5a2a', 12, 1); // twine
    px(ctx, 7, 3, '#8a5a2a', 1, 11);
    for (const x of [1, 14]) px(ctx, x, 6, '#e2bf62', 1, 4); // stray ends
  },
};

// ------------------------------------------------------------------ dishes
const PLATE = ['#9aa4b0', '#c9d2dc', '#eef2f6', '#ffffff'];
function plate(ctx) {
  oval(ctx, 8, 11.5, 7.4, 3.4, PLATE);
  px(ctx, 3, 12, '#dde3ea', 10, 1);
  px(ctx, 4, 15, '#8a949e', 8, 1);
}
function bowl(ctx, glaze, soup) {
  const G = ramp4(glaze);
  for (let y = 8; y < 15; y++) {
    const half = Math.round(7 - (y - 8) * 0.55);
    for (let x = 8 - half; x < 8 + half; x++) px(ctx, x, y, x < 8 - half + 2 ? G[3] : x > 8 + half - 3 ? G[1] : G[2]);
  }
  px(ctx, 4, 15, G[0], 8, 1);
  oval(ctx, 8, 8, 6.5, 1.8, ramp4(soup)); // surface
  px(ctx, 1, 9, G[3], 14, 1); // rim
}
function steam(ctx, xs) {
  for (const x of xs) px(ctx, x, 2, '#e8e8f0', 1, 2), px(ctx, x + 1, 0, '#e8e8f0', 1, 2);
}

const DISH_ICONS = {
  fried_egg(ctx) {
    plate(ctx);
    oval(ctx, 7.5, 10.5, 4.5, 2.3, ['#d8d8d0', '#ecece4', '#fbfbf6', '#ffffff']);
    oval(ctx, 7.5, 10, 1.8, 1.4, ['#c8861a', '#e8a828', '#f8c83a', '#ffe88a']);
  },
  grilled_fish(ctx) {
    plate(ctx);
    fishBody(ctx, { x0: 2, x1: 14, cy: 10, h: 2.2, tail: 2, back: '#a8783a', side: '#d0a060', belly: '#e8c890', fin: '#8a5a2a' });
    for (let x = 4; x < 12; x += 3) line(ctx, x, 8, x + 2, 12, '#5a3418'); // grill marks
    px(ctx, 3, 9, '#2a1a14');
    px(ctx, 12, 9, '#e8c050', 2, 2); // lemon
    px(ctx, 13, 9, '#62b257');
  },
  baked_pumpkin(ctx) {
    plate(ctx);
    oval(ctx, 8, 9, 5.2, 4, ['#a8501a', '#d8741a', '#f09a2a', '#f8c060']);
    oval(ctx, 8, 8.5, 3, 2, ['#e88a2a', '#f8b84a', '#fad070', '#fff0a8']); // roasted flesh
    px(ctx, 7, 4, '#6a8a3a', 2, 2);
    px(ctx, 6, 8, '#b85a1a', 1, 1), px(ctx, 9, 9, '#b85a1a', 1, 1);
  },
  rosehip_tea(ctx) {
    px(ctx, 3, 6, '#f2ece0', 9, 7);
    px(ctx, 3, 6, '#ffffff', 9, 1);
    px(ctx, 4, 7, '#c83a3a', 7, 2);
    px(ctx, 4, 7, '#e86a5a', 4, 1);
    px(ctx, 12, 8, '#f2ece0', 2, 1), px(ctx, 13, 8, '#f2ece0', 1, 3), px(ctx, 12, 10, '#f2ece0', 2, 1);
    px(ctx, 4, 13, '#d8cfbe', 7, 1);
    px(ctx, 2, 14, '#c9c0ae', 11, 1); // saucer
    px(ctx, 9, 5, '#a8241a', 2, 2); // a floating hip
    steam(ctx, [5, 8]);
  },
  omelette(ctx) {
    plate(ctx);
    for (let y = 7; y < 13; y++) {
      const half = Math.round(5.5 - Math.abs(y - 9.5) * 0.9);
      px(ctx, 8 - half, y, y < 9 ? '#f8d84a' : '#e8b830', half * 2, 1);
    }
    px(ctx, 4, 9, '#fae890', 8, 1); // fold
    px(ctx, 6, 7, '#62b257'), px(ctx, 10, 8, '#62b257'); // chives
  },
  forest_soup(ctx) {
    bowl(ctx, '#7a5a8a', '#8a6a3a');
    px(ctx, 4, 7, '#c8a070', 2, 1), px(ctx, 9, 8, '#e8d8b0', 2, 1), px(ctx, 7, 7, '#62b257'); // mushroom slices + leek
    steam(ctx, [5, 10]);
  },
  berry_crumble(ctx) {
    px(ctx, 2, 8, '#e8e4dc', 12, 6); // white baking dish
    px(ctx, 2, 13, '#b8b4ac', 12, 1);
    px(ctx, 1, 8, '#ffffff', 14, 1);
    for (let x = 3; x < 13; x++) px(ctx, x, 7 + (x % 2), x % 3 === 0 ? '#d4a060' : '#e8c080', 1, 2); // crumble
    for (const x of [4, 8, 11]) px(ctx, x, 9, '#a81a3a', 2, 1); // bubbling berries
    px(ctx, 6, 6, '#c08a50', 3, 1);
  },
  leek_potato_soup(ctx) {
    bowl(ctx, '#4f6fab', '#e8e4c0');
    px(ctx, 5, 7, '#62b257', 2, 1), px(ctx, 9, 8, '#3f9049', 2, 1);
    steam(ctx, [6, 10]);
  },
  corn_chowder(ctx) {
    bowl(ctx, '#c08a3a', '#f0dc8a');
    for (const [x, y] of [[4, 7], [7, 8], [10, 7], [6, 7]]) px(ctx, x, y, '#f8c83a');
    steam(ctx, [5, 9]);
  },
  herb_trout(ctx) {
    plate(ctx);
    fishBody(ctx, { x0: 2, x1: 14, cy: 10, h: 2.3, tail: 2, back: '#7a8a6a', side: '#e0b090', belly: '#f0d0b8', fin: '#8a7a5a',
      pattern: (x, y, u, v) => (hashI(x, y) < 0.18 && v < 0.6 ? '#c83a3a' : null) });
    px(ctx, 3, 9, '#2a1a14');
    for (const [x, y] of [[5, 7], [8, 7], [11, 8], [6, 12]]) px(ctx, x, y, '#3f9049', 2, 1); // herbs
  },
  fish_stew(ctx) {
    bowl(ctx, '#3f8a8a', '#d0582a');
    px(ctx, 4, 7, '#f4ead6', 2, 1), px(ctx, 9, 7, '#f4ead6', 2, 1), px(ctx, 7, 8, '#e8c878', 1, 1); // fish + potato
    steam(ctx, [6, 9]);
  },
  hazelnut_cake(ctx) {
    // a wedge of cake
    for (let y = 6; y < 14; y++) px(ctx, 2 + Math.round((y - 6) * 0.2), y, y < 8 ? '#f4ead6' : y === 10 ? '#7a4a24' : '#c8925a', 12 - Math.round((y - 6) * 0.2), 1);
    px(ctx, 2, 6, '#ffffff', 12, 1);
    for (const x of [4, 8, 11]) px(ctx, x, 5, '#8a5226', 2, 2), px(ctx, x, 5, '#c8925a'); // hazelnuts on top
    px(ctx, 2, 14, '#c9d2dc', 13, 1);
  },
  kale_salad(ctx) {
    bowl(ctx, '#e8e4dc', '#3f8a4a');
    for (const [x, y] of [[3, 5], [6, 4], [9, 5], [11, 6], [5, 6]]) px(ctx, x, y, '#2d6a3a', 2, 3), px(ctx, x, y, '#62b257'); // curly leaves
    px(ctx, 7, 7, '#e0402a', 2, 1), px(ctx, 10, 8, '#f0c040', 1, 1); // crab apple bits
  },
  elderflower_cordial(ctx) {
    px(ctx, 6, 0, '#a8743a', 4, 2); // cork
    px(ctx, 6, 2, '#e8f0e8', 4, 3);
    for (let y = 5; y < 15; y++) {
      const half = y < 7 ? 2 + (y - 5) : 4;
      px(ctx, 8 - half, y, y < 7 ? '#e8f0e8' : '#f4e88a', half * 2, 1);
    }
    px(ctx, 4, 7, '#fffbd0', 1, 7);
    px(ctx, 11, 7, '#c8b850', 1, 7);
    px(ctx, 4, 14, '#c8b850', 8, 1);
    for (const [x, y] of [[6, 10], [8, 9], [9, 11], [7, 12]]) px(ctx, x, y, '#ffffff'); // flowers on the label
    px(ctx, 5, 9, '#62b257', 1, 1);
  },
};

// ------------------------------------------------------------------ tools + supplies
const STEEL = ['#4e545e', '#7c848e', '#aeb6c0', '#e4e9ee'];
const TOOL_ICONS = {
  fishing_rod(ctx) {
    line(ctx, 2, 14, 14, 1, '#5a2e2a'); // rod blank
    line(ctx, 3, 14, 14, 2, '#8a4a3a');
    px(ctx, 1, 13, '#c8a070', 3, 3); // cork grip
    px(ctx, 2, 13, '#e8c890', 1, 2);
    px(ctx, 5, 12, STEEL[1], 3, 3); // reel
    px(ctx, 5, 12, STEEL[3], 1, 1);
    px(ctx, 6, 13, STEEL[0], 1, 1);
    px(ctx, 14, 1, '#e8e8e8'); // tip
    line(ctx, 14, 2, 14, 9, '#d8e0e8'); // line
    px(ctx, 13, 10, '#fbf6ea', 3, 1); // bobber
    px(ctx, 13, 11, '#d8382e', 3, 2);
    px(ctx, 14, 9, '#3a2a24');
  },
  milk_pail(ctx) {
    for (let y = 5; y < 15; y++) {
      const half = Math.round(5 - (y - 5) * 0.2);
      for (let x = 8 - half; x < 8 + half; x++) px(ctx, x, y, x < 8 - half + 2 ? STEEL[3] : x > 8 + half - 3 ? STEEL[1] : STEEL[2]);
    }
    px(ctx, 3, 5, '#fbfbf6', 10, 2); // milk
    px(ctx, 4, 5, '#ffffff', 4, 1);
    px(ctx, 3, 9, STEEL[1], 10, 1); // hoops
    px(ctx, 4, 13, STEEL[1], 8, 1);
    px(ctx, 4, 14, STEEL[0], 8, 1);
    line(ctx, 2, 5, 4, 1, STEEL[0]); // bail handle
    line(ctx, 4, 1, 11, 1, STEEL[0]);
    line(ctx, 11, 1, 13, 5, STEEL[0]);
    px(ctx, 6, 1, '#8a5a34', 4, 1); // wooden grip
  },
  shears(ctx) {
    // hand shears: a spring bow at the bottom, two long blades
    px(ctx, 5, 12, STEEL[1], 6, 1);
    px(ctx, 4, 13, STEEL[1], 1, 2), px(ctx, 11, 13, STEEL[1], 1, 2);
    px(ctx, 5, 15, STEEL[0], 6, 1);
    px(ctx, 5, 14, STEEL[3], 1, 1);
    px(ctx, 4, 8, '#8a5a34', 3, 4), px(ctx, 9, 8, '#8a5a34', 3, 4); // grips
    px(ctx, 4, 8, '#b07a4c', 1, 4), px(ctx, 9, 8, '#b07a4c', 1, 4);
    line(ctx, 5, 7, 6, 1, STEEL[2]); // blades
    line(ctx, 6, 7, 7, 1, STEEL[3]);
    line(ctx, 10, 7, 9, 1, STEEL[1]);
    line(ctx, 11, 7, 10, 2, STEEL[2]);
    px(ctx, 7, 7, STEEL[0], 3, 1);
  },
  bait(ctx) {
    px(ctx, 3, 7, '#8a929c', 10, 8); // tin
    px(ctx, 3, 7, '#c4ccd4', 2, 8);
    px(ctx, 11, 7, '#6c7480', 2, 8);
    px(ctx, 3, 10, '#3f8a46', 10, 3); // label
    px(ctx, 6, 11, '#f3d35b', 4, 1);
    px(ctx, 3, 6, '#5a3a2a', 10, 2); // soil
    px(ctx, 2, 4, '#c4ccd4', 4, 2), px(ctx, 1, 3, '#e4e9ee', 3, 1); // lifted lid
    // a worm curling out
    px(ctx, 8, 3, '#e88a8a', 1, 3), px(ctx, 9, 2, '#e88a8a', 2, 1), px(ctx, 11, 3, '#e88a8a', 1, 2), px(ctx, 10, 5, '#d86a7a', 1, 1);
  },
  coop_kit(ctx) {
    px(ctx, 2, 8, '#e6cd8e', 12, 6); // butter walls
    for (let x = 3; x < 14; x += 3) px(ctx, x, 8, '#c9ae6e', 1, 6);
    px(ctx, 7, 10, '#3f8a8a', 3, 4); // door
    px(ctx, 3, 11, '#2a1c1c', 2, 2); // pop-hole
    for (let y = 2; y < 8; y++) px(ctx, 1 + (7 - y), y, y % 2 ? '#5a7096' : '#7a90b4', 14 - (7 - y) * 2, 1); // roof
    px(ctx, 2, 14, '#764d2e', 1, 2), px(ctx, 12, 14, '#764d2e', 1, 2); // stilts
    px(ctx, 7, 0, '#3a3440', 1, 3);
  },
  barn_kit(ctx) {
    px(ctx, 1, 8, '#a83a2e', 14, 7);
    for (let x = 2; x < 15; x += 3) px(ctx, x, 8, '#7a281e', 1, 7);
    px(ctx, 5, 9, '#f4efe2', 6, 6); // door frame + X
    px(ctx, 6, 10, '#a83a2e', 4, 5);
    line(ctx, 6, 10, 9, 14, '#f4efe2');
    line(ctx, 9, 10, 6, 14, '#f4efe2');
    // gambrel roof
    px(ctx, 0, 6, '#5e5a66', 16, 2);
    px(ctx, 2, 4, '#78747e', 12, 2);
    px(ctx, 4, 2, '#8a8690', 8, 2);
    px(ctx, 7, 0, '#a83a2e', 2, 2); // cupola
  },
};

// ------------------------------------------------------------------ animal crates
function crate(ctx) {
  px(ctx, 1, 8, '#9c6b43', 14, 8);
  for (const y of [10, 13]) px(ctx, 1, y, '#764d2e', 14, 1);
  px(ctx, 1, 8, '#bd8858', 14, 1);
  for (const x of [1, 14]) px(ctx, x, 8, '#553420', 1, 8);
  px(ctx, 4, 11, '#553420', 8, 1); // air slot
  px(ctx, 2, 9, '#d6a472', 1, 1), px(ctx, 13, 9, '#d6a472', 1, 1);
}
const eyes = (ctx, y, a = 6, b = 9) => { px(ctx, a, y, '#16101a'); px(ctx, b, y, '#16101a'); };
const CRATE_ICONS = {
  chicken_crate(ctx) {
    oval(ctx, 7.5, 5.5, 3, 3, ['#5e2c14', '#8a4824', '#b86a38', '#dc9458']);
    px(ctx, 6, 1, '#d8382e', 3, 2);
    px(ctx, 7, 7, '#e89a2a', 2, 1);
    px(ctx, 7, 8, '#d8382e', 1, 1);
    eyes(ctx, 5, 6, 9);
    crate(ctx);
  },
  duck_crate(ctx) {
    oval(ctx, 7.5, 5, 3, 3, ['#8e8c80', '#c2c0b2', '#e8e6dc', '#ffffff']);
    px(ctx, 6, 7, '#f0b030', 4, 2);
    px(ctx, 6, 8, '#c88a1a', 4, 1);
    eyes(ctx, 4, 6, 9);
    crate(ctx);
  },
  cow_crate(ctx) {
    px(ctx, 2, 3, '#944a26', 3, 2), px(ctx, 11, 3, '#ece8de', 3, 2); // ears
    px(ctx, 4, 1, '#e4d6b4', 1, 2), px(ctx, 11, 1, '#e4d6b4', 1, 2); // horns
    oval(ctx, 8, 5, 3.8, 3.6, ['#948e84', '#c8c2b6', '#ece8de', '#ffffff']);
    px(ctx, 5, 2, '#944a26', 3, 3); // patch
    oval(ctx, 8, 7.5, 2.8, 1.4, ['#c87880', '#c87880', '#eea4a8', '#f8c8c8']);
    px(ctx, 7, 7, '#c87880'), px(ctx, 9, 7, '#c87880');
    eyes(ctx, 4, 6, 10);
    crate(ctx);
  },
  goat_crate(ctx) {
    px(ctx, 5, 0, '#9a9488', 1, 3), px(ctx, 10, 0, '#9a9488', 1, 3); // horns
    px(ctx, 2, 4, '#86603c', 3, 1), px(ctx, 11, 4, '#86603c', 3, 1); // ears out sideways
    oval(ctx, 8, 5, 3, 3.6, ['#5a3c24', '#86603c', '#b48a5c', '#dcb886']);
    px(ctx, 7, 2, '#f4ead6', 2, 1); // blaze
    px(ctx, 7, 8, '#86603c', 2, 1);
    px(ctx, 8, 8, '#f4ead6', 1, 1); // beard tip over the crate
    eyes(ctx, 4, 6, 9);
    crate(ctx);
  },
  sheep_crate(ctx) {
    for (const [x, y] of [[4, 3], [8, 1], [12, 3], [6, 2], [10, 2]]) oval(ctx, x, y + 1, 2, 1.8, ['#a89e88', '#d0c6b0', '#ece4d0', '#fffaee']); // wool cap
    px(ctx, 2, 5, '#2e2a2c', 3, 1), px(ctx, 11, 5, '#2e2a2c', 3, 1); // ears
    oval(ctx, 8, 6, 2.6, 2.8, ['#1e1a1c', '#2e2a2c', '#4a4446', '#6a6264']);
    px(ctx, 6, 5, '#e8e0c8'), px(ctx, 9, 5, '#e8e0c8');
    crate(ctx);
  },
};

export const FARM_ICONS = { ...FISH_ICONS, ...FORAGE_ICONS, ...PRODUCT_ICONS, ...DISH_ICONS, ...TOOL_ICONS, ...CRATE_ICONS };
export const FARM_ICON_GROUPS = {
  fish: Object.keys(FISH_ICONS),
  forage: Object.keys(FORAGE_ICONS),
  products: Object.keys(PRODUCT_ICONS),
  dishes: Object.keys(DISH_ICONS),
  tools: Object.keys(TOOL_ICONS),
  crates: Object.keys(CRATE_ICONS),
};
