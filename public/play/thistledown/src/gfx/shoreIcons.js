// Wendmouth Strand and Glimmer Dell item icons (16x16, drawn procedurally, outlined by icons.js): the shore finds,
// the dell's rare forage, heartwood and glimmer scales, the two keepsakes (data/shore.js SHORE_ITEMS) and the eight
// sea fish appended to data/fish.js. The fish use the same side-on, facing-left build as the river fish in
// farmIcons.js (fishBody/fishFins below mirror its helpers, which that file does not export).
import { shade } from './palette.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const hashI = (a, b) => {
  let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h >>> 0) % 1000) / 1000;
};

/** Shaded ellipse lit from the top-left. r: [deep, dark, base, light] */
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
  [x0, y0, x1, y1] = [x0, y0, x1, y1].map(Math.round); // Bresenham needs whole pixels or it never ends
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

// ------------------------------------------------------------------ sea fish
function fishBody(ctx, s) {
  const { x0 = 1, x1 = 15, cy = 8, h = 3.5, tail = 3 } = s;
  const xt = x1 - tail;
  const headU = s.headU ?? 0.32;
  const geo = [];
  for (let x = x0; x <= xt; x++) {
    const u = (x - x0) / Math.max(1, xt - x0);
    const prof = u < headU ? 0.25 + 0.75 * Math.sqrt(u / headU) : 1 - ((u - headU) / (1 - headU)) * (1 - (s.stalk ?? 0.35));
    const hh = Math.max(0.6, h * prof);
    const top = Math.round(cy - hh * (s.hump ?? 1));
    const bot = Math.round(cy + hh);
    geo.push({ x, u, top, bot });
    for (let y = top; y <= bot; y++) {
      const v = (y - top) / Math.max(1, bot - top);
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
  for (let x = xt + 1; x <= x1; x++) {
    const v = (x - xt) / tail;
    const spread = Math.round(1 + v * (s.tailH ?? 3));
    for (let y = cy - spread; y <= cy + spread; y++) {
      if (s.fork !== false && v > 0.5 && Math.abs(y - cy) < (v - 0.4) * (s.tailH ?? 3)) continue;
      px(ctx, x, y, Math.abs(y - cy) === spread ? shade(fin, -0.25) : fin);
    }
  }
  const dorsals = s.dorsals ?? [s.dorsal ?? [0.38, 0.66]];
  for (const [d0, d1] of dorsals) {
    for (const g of geo) {
      if (g.u < d0 || g.u > d1) continue;
      const k = (g.u - d0) / (d1 - d0);
      const hgt = Math.max(1, Math.round((s.dorsalH ?? 2) * (k < 0.3 ? 1 : 1 - (k - 0.3) * 0.8)));
      px(ctx, g.x, g.top - hgt, s.dorsalC ?? fin, 1, hgt);
      if (s.spines && g.x % 2 === 0) px(ctx, g.x, g.top - hgt, shade(s.dorsalC ?? fin, -0.35));
    }
  }
  for (const g of geo) {
    if ((g.u > 0.62 && g.u < 0.78) || (g.u > 0.38 && g.u < 0.46)) px(ctx, g.x, g.bot + 1, s.lowFin ?? fin);
  }
  const head = geo[Math.min(geo.length - 1, Math.round(geo.length * 0.26))];
  px(ctx, head.x + 1, cy + 1, s.pecC ?? fin, 2, 1);
  const gill = geo[Math.min(geo.length - 1, Math.round(geo.length * 0.2))];
  for (let y = gill.top + 1; y < gill.bot; y++) if (y !== cy + 1) px(ctx, gill.x, y, shade(s.side, -0.28));
  const ex = (s.x0 ?? 1) + (s.eyeX ?? 2);
  const ey = cy - 1 + (s.eyeY ?? 0);
  px(ctx, ex, ey, s.eyeC ?? '#1a1418');
  px(ctx, ex - 1, ey, s.eyeRing ?? shade(s.back, 0.4));
  px(ctx, s.x0 ?? 1, cy + (s.mouthY ?? 1), shade(s.side, -0.45));
}

function fish(s) {
  return (ctx) => {
    const geo = fishBody(ctx, s);
    fishFins(ctx, s, geo);
    s.extra?.(ctx, geo);
  };
}

const SEA_FISH = {
  /** A flatfish seen from above: speckled sandy disc, fin fringe all round, both eyes on top. */
  sand_dab(ctx) {
    const B = ['#5a4a30', '#7a6a48', '#9a8a62', '#bcae84'];
    for (let y = 2; y <= 14; y++) {
      for (let x = 1; x <= 12; x++) {
        const dx = (x + 0.5 - 6.5) / 6;
        const dy = (y + 0.5 - 8) / 6.2;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        if (d > 0.72) {
          px(ctx, x, y, (x + y) % 2 ? '#a89670' : '#8a7a56'); // fin fringe
          continue;
        }
        let c = B[d < 0.2 && dx < 0 ? 3 : dx + dy < -0.3 ? 2 : 1];
        const n = hashI(x * 5 + 3, y * 3 + 1);
        if (n < 0.14) c = '#e0a050';
        else if (n < 0.26) c = B[0];
        px(ctx, x, y, c);
      }
    }
    for (let y = 6; y <= 10; y++) px(ctx, 13, y, '#8a7a56'); // tail stalk
    for (let y = 5; y <= 11; y++) px(ctx, 14 + (Math.abs(y - 8) > 2 ? 1 : 0), y, '#a89670');
    px(ctx, 15, 8, '#7a6a48');
    px(ctx, 3, 6, '#f0e8c8'), px(ctx, 4, 6, '#1a1418'); // eyes, both on the upper side
    px(ctx, 4, 8, '#f0e8c8'), px(ctx, 5, 8, '#1a1418');
    px(ctx, 1, 9, '#5a4a30');
  },
  sea_herring: fish({ h: 2.7, back: '#2a5a7e', side: '#b8cad8', belly: '#f0f6fa', fin: '#8aa2b4', stalk: 0.3, tailH: 3.4, dorsal: [0.42, 0.58],
    pattern: (x, y, u, v) => (v > 0.3 && v < 0.42 && u > 0.15 ? '#6a9ac0' : null),
    extra: (ctx) => { px(ctx, 6, 7, '#ffffff'); px(ctx, 10, 7, '#e8f4fc'); } }),
  red_mullet: fish({ h: 3.2, back: '#b83a44', side: '#e2706a', belly: '#f8dccc', fin: '#e8a07a', dorsal: [0.3, 0.48], dorsalH: 3,
    pattern: (x, y, u, v) => (v > 0.42 && v < 0.56 && u > 0.18 ? '#f0c040' : null),
    extra: (ctx) => { px(ctx, 2, 10, '#f4e0b0', 1, 2); px(ctx, 3, 10, '#f4e0b0', 1, 2); } }), // chin barbels
  mackerel: fish({ h: 2.9, back: '#2a6a5c', side: '#c4d8d8', belly: '#f4f8f8', fin: '#5a7a7a', stalk: 0.25, tailH: 3.4, dorsals: [[0.3, 0.42], [0.58, 0.66]],
    pattern: (x, y, u, v, c) => (v < 0.4 && u > 0.18 && (x + Math.round(Math.sin(y * 1.7) * 1.2)) % 3 === 0 ? '#12302a' : v > 0.38 && v < 0.48 && u > 0.2 ? '#7ab0b8' : c),
    extra: (ctx, geo) => { for (const g of geo) if (g.u > 0.72 && g.x % 2 === 0) px(ctx, g.x, g.top - 1, '#e8d050'); } }), // finlets
  sea_bass: fish({ h: 3.6, back: '#465664', side: '#a6b2bc', belly: '#e8eef2', fin: '#66788a', dorsals: [[0.28, 0.48], [0.54, 0.7]], dorsalH: 3, spines: true,
    pattern: (x, y, u, v) => (Math.abs(v - 0.4) < 0.07 && u > 0.2 ? '#7a8a98' : null),
    extra: (ctx) => px(ctx, 3, 6, '#5a6a78', 1, 1) }),
  winter_cod: fish({ h: 3.6, headU: 0.28, back: '#56663a', side: '#a6a46a', belly: '#ece8d0', fin: '#76784a', fork: false, tailH: 3, stalk: 0.45,
    dorsals: [[0.3, 0.42], [0.48, 0.62], [0.68, 0.8]], dorsalH: 2,
    pattern: (x, y, u, v, c) => (v > 0.45 && v < 0.55 && u > 0.2 ? '#e0dcc0' : v < 0.7 && hashI(x, y) < 0.22 ? shade(c, -0.25) : c),
    extra: (ctx) => px(ctx, 2, 11, '#a6a46a', 1, 2) }), // chin barbel
  /** Conger: a heavy grey-blue eel with a long fin ridge and a big head. */
  conger(ctx) {
    const B = ['#24303c', '#3e4e5e', '#5e6e80'];
    for (let x = 1; x <= 15; x++) {
      const y = Math.round(8 + Math.sin(x * 0.5 + 1.1) * 3);
      const th = x < 5 ? 3 : x > 12 ? 1 : 2;
      px(ctx, x, y - 1, x > 3 ? '#6a7a8a' : B[0]); // fin ridge
      px(ctx, x, y, B[x < 4 ? 2 : 1], 1, th);
      px(ctx, x, y + th, '#c8d0d8');
    }
    px(ctx, 2, 6, '#1a1418');
    px(ctx, 3, 6, '#d8dce0');
    px(ctx, 1, 9, '#1a2028', 2, 1); // the mouth
  },
  /** Moonlit Ray: a dusky disc with pale moon spots and a whip tail. */
  moonray(ctx) {
    const R = ['#1e2650', '#2e3a72', '#44569a', '#6a7cc0'];
    for (let y = 1; y <= 12; y++) {
      for (let x = 0; x <= 13; x++) {
        const dx = (x + 0.5 - 7) / 7;
        const dy = (y + 0.5 - 6.5) / 5.6;
        if (Math.abs(dx) ** 1.4 + Math.abs(dy) ** 1.6 > 1) continue;
        const v = -dx * 0.3 - dy * 0.5 + (1 - Math.abs(dx)) * 0.3;
        px(ctx, x, y, R[v < -0.15 ? 0 : v < 0.1 ? 1 : v < 0.35 ? 2 : 3]);
      }
    }
    for (const [x, y] of [[4, 5], [9, 4], [7, 8], [10, 8], [3, 8], [6, 3]]) {
      px(ctx, x, y, '#cfe6ff');
      px(ctx, x + 1, y, '#8fb4e8');
    }
    for (let k = 0; k < 6; k++) px(ctx, 9 + k, 11 + Math.round(k * 0.6), k > 3 ? '#4a5aa0' : '#2e3a72'); // tail
    px(ctx, 15, 14, '#e8f4ff');
    px(ctx, 5, 2, '#1a1418'), px(ctx, 8, 2, '#1a1418'); // eyes on top
  },
};

// ------------------------------------------------------------------ shore finds
const SHORE = {
  cockle(ctx) {
    const R = ['#7a4a30', '#b47a52', '#e0b48a', '#f6dcc0'];
    for (let y = 2; y <= 14; y++) {
      for (let x = 1; x <= 14; x++) {
        const dx = (x + 0.5 - 8) / 6.6;
        const dy = (y + 0.5 - 8.5) / 6;
        const top = dy < 0 ? dx * dx + dy * dy : dx * dx / Math.max(0.05, 1 - dy * 0.9) ** 2 + dy * dy * 0.5;
        if (top > 1 || y > 14) continue;
        const ang = Math.atan2(y + 0.5 - 14, x + 0.5 - 8); // ribs fan out from the hinge
        const rib = Math.floor((ang + Math.PI) * 4.2) % 2;
        const v = -dx * 0.3 - dy * 0.35 + 0.25;
        let c = R[Math.max(0, Math.min(3, (v < 0 ? 1 : v < 0.3 ? 2 : 3) - rib))];
        if (y === 6 || y === 9) c = shade(c, -0.15); // growth bands
        px(ctx, x, y, c);
      }
    }
    px(ctx, 6, 14, '#5a3420', 4, 1);
    px(ctx, 7, 13, '#e8a8a0', 2, 1);
  },
  dulse(ctx) {
    const R = ['#5a1420', '#8a2232', '#b83a48', '#e0646a'];
    const frond = (pts, w) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        for (let k = 0; k <= 6; k++) {
          const x = x0 + ((x1 - x0) * k) / 6;
          const y = y0 + ((y1 - y0) * k) / 6;
          const ww = Math.max(1, Math.round(w * (0.6 + (i + k / 6) * 0.25)));
          px(ctx, x - ww / 2, y, R[1], ww, 1);
          px(ctx, x - ww / 2, y, R[2], 1, 1);
        }
      }
    };
    frond([[8, 15], [6, 10], [3, 6], [2, 2]], 2.2);
    frond([[8, 15], [9, 9], [11, 4], [10, 1]], 2.6);
    frond([[8, 15], [11, 11], [14, 8], [14, 5]], 2);
    for (const [x, y] of [[3, 3], [10, 2], [14, 6], [6, 8], [10, 7]]) px(ctx, x, y, R[3]);
    px(ctx, 7, 14, R[0], 3, 2); // holdfast
  },
  sea_glass(ctx) {
    oval(ctx, 6, 7, 5, 4, ['#3a7a5a', '#5aa882', '#86d0a8', '#c4f0d8']);
    oval(ctx, 11.5, 11.5, 3.5, 2.8, ['#3e7e92', '#5cb2c6', '#94dce8', '#d4f6fa']);
    oval(ctx, 4, 12.5, 2.5, 2, ['#a8b8bc', '#cad8da', '#e6f0f0', '#ffffff']);
    for (const [x, y] of [[4, 5], [8, 8], [11, 10], [3, 12]]) px(ctx, x, y, 'rgba(255,255,255,0.85)'); // frosted glints
  },
  shore_crab(ctx) {
    const G = ['#2e4416', '#4a6a22', '#6a8a34', '#8eac4a'];
    // open pincers raised either side (a U opening upwards), on arms reaching out from the shell
    const CLAW = ['#...#', '##.##', '#####', '.###.', '..#..'];
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const kx = 8 + s * (6 + (k === 1 ? 1 : 0));
        line(ctx, 8 + s * 5, 10 + k, kx, 10 + k * 2, G[0]); // walking legs, bent at the knee
        line(ctx, kx, 10 + k * 2, kx, 11 + k * 2, G[0]);
      }
      line(ctx, 8 + s * 3, 8, 8 + s * 5, 6, G[1]);
      const x0 = s < 0 ? 0 : 11;
      CLAW.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') px(ctx, x0 + i, 1 + j, j < 2 ? G[3] : i < 2 ? G[2] : G[1]); });
    }
    oval(ctx, 8, 10, 5.6, 3.2, G);
    for (let x = 4; x <= 12; x += 2) px(ctx, x, 7, G[1]); // the serrated front edge
    px(ctx, 6, 7, '#1a1418'), px(ctx, 10, 7, '#1a1418'); // eyes on short stalks
    px(ctx, 4, 11, '#9a7a2a', 1, 1), px(ctx, 12, 11, '#9a7a2a', 1, 1); // the shell's darker mottling
    px(ctx, 6, 9, G[3], 3, 1);
  },
  sea_urchin(ctx) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = Math.round(8 + Math.cos(a) * 7);
      const y = Math.round(9 + Math.sin(a) * 5.5);
      line(ctx, Math.round(8 + Math.cos(a) * 4), Math.round(9 + Math.sin(a) * 3.5), x, y, '#3a1e52');
      px(ctx, x, y, '#a878d0');
    }
    oval(ctx, 8, 9, 4.6, 4, ['#2e1640', '#4a2464', '#6a3a8a', '#9a6ac0']);
    for (const [x, y] of [[6, 7], [9, 6], [7, 10], [10, 9]]) px(ctx, x, y, '#c8a0e8');
  },
  moon_snail(ctx) {
    oval(ctx, 8, 8.5, 6.4, 6, ['#8a7258', '#b89c7c', '#dcc6a6', '#f6ead6']);
    // the spiral, winding in to the apex top-left
    let prev = null;
    for (let k = 0; k <= 40; k++) {
      const a = k * 0.32;
      const r = 5.4 * Math.exp(-a * 0.16);
      const x = Math.round(7.5 + Math.cos(a + 0.6) * r);
      const y = Math.round(8 + Math.sin(a + 0.6) * r * 0.92);
      if (!prev || prev[0] !== x || prev[1] !== y) px(ctx, x, y, '#7a4e2e');
      prev = [x, y];
    }
    px(ctx, 9, 11, '#4a3020', 3, 2); // aperture
    px(ctx, 10, 11, '#2a1a12', 2, 1);
    px(ctx, 5, 5, '#ffffff', 2, 1); // polish
    px(ctx, 4, 6, '#ffffff');
  },
  // the Glimmer Dell
  starbell(ctx) {
    const B = ['#4a6ab0', '#7a9ae0', '#aac8f8', '#e4f0ff'];
    line(ctx, 8, 15, 8, 5, '#4a7a3a');
    line(ctx, 8, 6, 4, 3, '#4a7a3a');
    line(ctx, 8, 7, 12, 4, '#4a7a3a');
    px(ctx, 6, 12, '#5a9a4a', 2, 1), px(ctx, 9, 10, '#5a9a4a', 2, 1);
    const bell = (cx, top) => {
      px(ctx, cx - 1, top, B[2], 3, 1);
      px(ctx, cx - 2, top + 1, B[1], 5, 2);
      px(ctx, cx - 1, top + 1, B[3], 1, 2);
      px(ctx, cx - 3, top + 3, B[1], 1, 1), px(ctx, cx - 1, top + 3, B[0], 3, 1), px(ctx, cx + 3, top + 3, B[1], 1, 1); // star-points of the mouth
      px(ctx, cx, top + 4, '#f8e870'); // stamen
    };
    bell(4, 4);
    bell(12, 5);
    bell(8, 7);
  },
  sunberry(ctx) {
    px(ctx, 9, 1, '#4a7a3a', 1, 3);
    for (const [x, y, w] of [[3, 3, 5], [10, 2, 4]]) {
      px(ctx, x, y, '#3f9049', w, 2);
      px(ctx, x + 1, y, '#62b257', w - 2, 1);
    }
    for (const [x, y] of [[8, 6], [5, 8], [11, 8], [8, 10], [4, 12], [11, 12], [8, 13]]) {
      oval(ctx, x, y, 2.1, 2.1, ['#a8661a', '#e09a24', '#f6c840', '#fff0a0']);
      px(ctx, x - 1, y - 1, '#fffad8');
    }
  },
  amber_cap(ctx) {
    px(ctx, 6, 9, '#e8dcc0', 4, 6); // stem
    px(ctx, 6, 9, '#fbf4e4', 1, 6);
    px(ctx, 9, 9, '#c8b890', 1, 6);
    px(ctx, 5, 14, '#c8b890', 6, 1);
    oval(ctx, 8, 6.5, 7, 4.6, ['#7a4a14', '#b87a24', '#e0a840', '#f6d488']);
    px(ctx, 2, 9, '#8a5a1e', 12, 1); // gills
    for (let x = 3; x < 13; x += 2) px(ctx, x, 10, '#d8c094');
    for (const [x, y] of [[5, 4], [9, 3], [11, 6]]) px(ctx, x, y, '#fff0b8'); // a honey sheen
  },
  frost_lichen(ctx) {
    // a curl of old bark, the lichen frilled over it
    for (let x = 1; x < 15; x++) {
      const y = 10 + Math.round(Math.sin(x * 0.35) * 1.2);
      px(ctx, x, y, '#5e3d26', 1, 4);
      px(ctx, x, y, '#94694a', 1, 1);
    }
    const L = ['#5e7a6c', '#8aa89a', '#b8d2c6', '#e2f2ec'];
    for (const [cx, cy, r] of [[4, 8, 3], [9, 6, 3.6], [13, 8, 2.6], [7, 10, 2.2]]) {
      for (let y = Math.floor(cy - r); y <= cy + r; y++) {
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const d = ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) / (r * r);
          if (d > 1 || hashI(x * 3, y * 5) < 0.12) continue;
          px(ctx, x, y, L[d > 0.7 ? 0 : (x + y) % 3 === 0 ? 3 : d > 0.35 ? 1 : 2]);
        }
      }
    }
    for (const [x, y] of [[3, 6], [9, 3], [14, 7], [6, 9]]) px(ctx, x, y, '#ffffff'); // frost
  },
  heartwood(ctx) {
    const H = ['#2c110b', '#4a1c12', '#6a2a1a', '#8c3e26', '#ae5a36', '#d28058'];
    // a split billet lying on its side, the end grain towards us
    for (let y = 5; y <= 13; y++) for (let x = 5; x <= 15; x++) {
      const v = y < 7 ? 4 : y < 10 ? 3 : y < 12 ? 2 : 1;
      px(ctx, x, y, H[hashI(x >> 1, y) < 0.15 ? v - 1 : v]);
    }
    px(ctx, 6, 5, H[5], 9, 1);
    for (let y = 4; y <= 14; y++) for (let x = 0; x <= 9; x++) {
      const dx = (x + 0.5 - 5) / 4.6;
      const dy = (y + 0.5 - 9) / 5.2;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r > 1) continue;
      px(ctx, x, y, r > 0.82 ? '#c8945a' : r < 0.18 ? H[1] : Math.floor(r * 4.5) % 2 ? H[3] : H[4]);
    }
    px(ctx, 3, 6, '#f0b08a', 2, 1);
  },
  glimmer_scale(ctx) {
    // soft glow first (unoutlined: below the outline's opacity cut)
    for (let y = 1; y < 16; y++) for (let x = 2; x < 14; x++) {
      const d = ((x + 0.5 - 8) / 6) ** 2 + ((y + 0.5 - 8) / 7) ** 2;
      if (d < 1 && d > 0.45) px(ctx, x, y, `rgba(220,255,180,${(0.35 * (1 - d)).toFixed(3)})`);
    }
    // a teardrop wing scale, iridescent from gold to mint to lilac
    for (let y = 3; y <= 13; y++) {
      const t = (y - 3) / 10;
      const hw = Math.round(Math.sin(Math.min(1, t * 1.25) * Math.PI) * 3.4);
      for (let x = 8 - hw; x <= 8 + hw; x++) {
        const k = (x - 8) / Math.max(1, hw);
        px(ctx, x, y, t < 0.35 ? (k < 0 ? '#fff6c8' : '#f0e4a0') : t < 0.7 ? (k < 0 ? '#d8f6e0' : '#b4e4cc') : k < 0 ? '#e8dcf8' : '#c8b8ec');
      }
    }
    for (let y = 5; y <= 12; y++) px(ctx, 8, y, '#a8c8a8'); // the rib
    px(ctx, 6, 5, '#ffffff', 1, 2);
    px(ctx, 13, 3, '#ffffff'), px(ctx, 2, 11, '#f8ffe0');
  },
  heartwood_bench(ctx) {
    const H = ['#2c110b', '#4a1c12', '#6a2a1a', '#8c3e26', '#ae5a36', '#d28058'];
    px(ctx, 2, 3, H[3], 12, 2);
    px(ctx, 2, 3, H[5], 12, 1);
    px(ctx, 3, 5, H[1], 10, 3);
    for (let x = 3; x < 13; x++) px(ctx, x, 6 + Math.round(Math.sin(x * 0.9) * 0.8), H[4]);
    px(ctx, 1, 8, H[3], 14, 3);
    px(ctx, 1, 8, H[5], 14, 1);
    px(ctx, 1, 10, H[1], 14, 1);
    px(ctx, 6, 9, '#f2b48c', 2, 1);
    for (const x of [2, 12]) px(ctx, x, 11, H[2], 2, 4);
    px(ctx, 0, 7, H[4], 2, 1), px(ctx, 14, 7, H[4], 2, 1);
  },
  tide_chime(ctx) {
    const H = ['#2c110b', '#4a1c12', '#6a2a1a', '#8c3e26', '#ae5a36', '#d28058'];
    px(ctx, 1, 1, H[3], 14, 2);
    px(ctx, 1, 1, H[5], 14, 1);
    px(ctx, 0, 1, H[2], 1, 2), px(ctx, 15, 1, H[2], 1, 2);
    for (const [x, y, d, l, h] of [[3, 7, '#5ab08a', '#9ae0b8', 3], [6, 10, '#5cb4c8', '#a8e4ee', 3], [11, 8, '#cfdfe2', '#f4fafa', 3], [13, 6, '#c8903e', '#f0c878', 3]]) {
      px(ctx, x, 3, '#d8cfbc', 1, y - 3);
      px(ctx, x - 1, y, d, 2, h);
      px(ctx, x - 1, y, l, 1, 1);
    }
    // the glimmer scale in the middle
    px(ctx, 8, 3, '#d8cfbc', 1, 2);
    px(ctx, 7, 5, '#f6f2c8', 3, 3);
    px(ctx, 8, 8, '#c8ecd8', 1, 2);
    px(ctx, 7, 5, '#ffffff');
  },
};

export const SHORE_ICONS = { ...SEA_FISH, ...SHORE };
export const SHORE_ICON_GROUPS = { fish: Object.keys(SEA_FISH), shore: Object.keys(SHORE) };
