// M7 item icons (16×16, outlined by icons.js): every furniture piece (shrunk from its own sprite), wallpaper rolls and
// floor swatches in their real patterns, clothing (the garment itself, drawn from the character templates),
// artifacts, the new minerals, the prism shell and the greenhouse/shed build orders.
import { shade } from './palette.js';
import { FURNITURE, WALLPAPERS, FLOORS } from '../data/furniture.js';
import { homeIconCanvas } from './homeSprites.js';
import { wallPaper, floorColour } from './ground.js';
import { frameGrid, lookColours, DEFAULT_LOOK } from './characters.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
const ramp4 = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];
function disc(ctx, cx, cy, r, ramp, ry = r) {
  for (let y = -ry; y <= ry; y++) for (let x = -r; x <= r; x++) {
    const d = (x * x) / (r * r) + (y * y) / (ry * ry);
    if (d > 1) continue;
    const v = Math.sqrt(1 - d) * 0.5 - (x / r) * 0.35 - (y / ry) * 0.45;
    px(ctx, cx + x, cy + y, ramp[v < -0.1 ? 0 : v < 0.25 ? 1 : v < 0.6 ? 2 : 3]);
  }
}
const WOOD = ['#553420', '#764d2e', '#9c6b43', '#bd8858', '#d6a472'];
const BRASS = ['#6a4a14', '#a87818', '#d8a838', '#f4d878'];
const STONE = ['#5e5854', '#7d7672', '#9c9590', '#bcb5ae', '#d6d0c8'];

// ------------------------------------------------------------------ furniture: the sprite, shrunk to fit
function fitSprite(ctx, src) {
  const g = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width, y0 = src.height, x1 = -1, y1 = -1;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (g[(y * src.width + x) * 4 + 3] >= 200) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return;
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const s = Math.min(1, 14 / bw, 14 / bh);
  const dw = Math.max(1, Math.round(bw * s));
  const dh = Math.max(1, Math.round(bh * s));
  const ox = Math.floor((16 - dw) / 2);
  const oy = 15 - dh;
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
    const sx0 = x0 + Math.floor((i * bw) / dw);
    const sx1 = Math.max(sx0 + 1, x0 + Math.floor(((i + 1) * bw) / dw));
    const sy0 = y0 + Math.floor((j * bh) / dh);
    const sy1 = Math.max(sy0 + 1, y0 + Math.floor(((j + 1) * bh) / dh));
    const counts = new Map();
    let total = 0;
    let solid = 0;
    for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) {
      total++;
      const k = (y * src.width + x) * 4;
      if (g[k + 3] < 200) continue;
      solid++;
      const col = (g[k] << 16) | (g[k + 1] << 8) | g[k + 2];
      counts.set(col, (counts.get(col) || 0) + 1);
    }
    if (solid / total < 0.45) continue;
    let best = 0;
    let bestN = -1;
    for (const [col, n] of counts) if (n > bestN) (best = col), (bestN = n);
    px(ctx, ox + i, oy + j, `#${best.toString(16).padStart(6, '0')}`);
  }
}

// ------------------------------------------------------------------ wallpaper rolls and floor swatches
function wallRoll(ctx, ws) {
  // an upright roll with a sheet curling off the bottom, in the paper's own pattern
  for (let y = 1; y < 13; y++) for (let x = 4; x < 12; x++) {
    let c = wallPaper(ws, x * 2, y * 2 + 8);
    if (x === 4) c = shade(c, 0.18);
    else if (x >= 10) c = shade(c, -0.2);
    px(ctx, x, y, c);
  }
  px(ctx, 4, 0, shade(ws.paper, 0.25), 8, 2); // the roll's end
  px(ctx, 6, 0, shade(ws.paper, -0.35), 4, 1);
  px(ctx, 7, 1, shade(ws.paper, -0.5), 2, 1);
  for (let x = 2; x < 15; x++) px(ctx, x, 13 + (x > 11 ? 1 : 0), x < 4 ? shade(ws.stripe, -0.1) : wallPaper(ws, x * 2, 30));
  px(ctx, 12, 12, shade(ws.paper, -0.25), 3, 1);
  px(ctx, 2, 14, shade(ws.stripe, -0.3), 12, 1);
}
function floorSwatch(ctx, style) {
  const room = { x: 0, y: 0, w: 1, h: 1 };
  for (let y = 3; y < 14; y++) for (let x = 1; x < 15; x++) {
    const c = floorColour(style, x, y, room);
    px(ctx, x, y, `rgb(${c[0]},${c[1]},${c[2]})`);
  }
  px(ctx, 1, 13, 'rgba(0,0,0,0.25)', 14, 1);
  px(ctx, 2, 14, '#3a2a20', 13, 1);
}

// ------------------------------------------------------------------ clothing
const GARMENT = new Set(['C', 'c', 'K', 'A', 'a', 'V', 'v', 'T', 'O', 'o', 'W', 'D', 'd', 'e', 'P', 'p']);
const HAT_LETTERS = new Set(['Y', 'Z', 'R', 'Q', 'q', 'X', 'x', 'w', 'z', 'e', 'W', 'r', 'y', 'b', 'l', 'k']);
const SHOW = { ...DEFAULT_LOOK, accent: '#4f74b0', shirt: '#e9e1cf', pants: '#465a8c' };
function garment(ctx, outfit) {
  const look = { ...SHOW, outfit, hairStyle: 'bald' };
  const grid = frameGrid(look, 'down', 0);
  const col = lookColours(look);
  const legsAccent = outfit === 'overalls';
  for (let y = 16; y < 30; y++) for (let x = 0; x < 16; x++) {
    const ch = grid[y][x];
    if (!GARMENT.has(ch)) continue;
    if ((ch === 'P' || ch === 'p') && !legsAccent) continue;
    if (y > 26 && outfit !== 'dress') continue;
    px(ctx, x, y - 14, col[ch]);
  }
}
function hatIcon(ctx, hat) {
  const look = { ...SHOW, hat, hairStyle: 'bald', capColor: '#c95a4a' };
  const grid = frameGrid(look, 'down', 0);
  const col = lookColours(look);
  let top = 32;
  let bot = -1;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (HAT_LETTERS.has(grid[y][x]) && !(grid[y][x] === 'e' && y > 9)) { top = Math.min(top, y); bot = Math.max(bot, y); }
  if (bot < 0) return;
  const dy = Math.round((16 - (bot - top + 1)) / 2) - top;
  for (let y = top; y <= bot; y++) for (let x = 0; x < 16; x++) {
    const ch = grid[y][x];
    if (!HAT_LETTERS.has(ch)) continue;
    px(ctx, x, y + dy, col[ch]);
  }
}
const ACC = {
  scarf(ctx) {
    const X = ramp4('#c9534f');
    for (let i = 0; i < 11; i++) px(ctx, 2 + i, 3 + Math.round(Math.sin(i / 2) * 1), i % 3 ? X[2] : X[1], 2, 4);
    px(ctx, 9, 6, X[2], 3, 7);
    px(ctx, 9, 6, X[3], 1, 7);
    for (let y = 8; y < 12; y += 2) px(ctx, 9, y, X[1], 3, 1);
    for (const x of [9, 10, 11]) px(ctx, x, 13, X[0], 1, 2);
  },
  earrings(ctx) {
    px(ctx, 2, 2, '#f4ecdc', 12, 11); // on a little card
    px(ctx, 2, 2, '#ffffff', 12, 1);
    for (const cx of [5, 10]) {
      px(ctx, cx, 4, BRASS[1], 1, 2);
      disc(ctx, cx, 8, 2, BRASS);
      px(ctx, cx, 8, '#f4ecdc');
      px(ctx, cx, 11, '#7a9ad0', 1, 1);
    }
  },
  flowerpin(ctx) {
    px(ctx, 9, 9, '#c4ccd4', 5, 1); // the pin
    px(ctx, 13, 8, '#80808e', 1, 3);
    for (const [dx, dy] of [[0, -3], [-3, 0], [3, 0], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]) disc(ctx, 7 + dx, 7 + dy, 2, ramp4('#ee8fa8'));
    disc(ctx, 7, 7, 1, ramp4('#f3d35b'));
    px(ctx, 2, 12, '#4f8c59', 3, 2);
    px(ctx, 4, 11, '#62b257', 2, 1);
  },
  satchelstrap(ctx) {
    for (let i = 0; i < 9; i++) px(ctx, 2 + i, 1 + Math.round(i * 0.6), '#8a5a32', 2, 1); // strap
    px(ctx, 3, 6, '#8a5a32', 11, 9); // bag
    px(ctx, 3, 6, '#a8744a', 11, 1);
    px(ctx, 3, 6, '#6e4428', 11, 4); // flap
    px(ctx, 3, 9, '#5e3a20', 11, 1);
    px(ctx, 8, 9, '#e8c050', 2, 2);
    px(ctx, 3, 14, '#5e3a20', 11, 1);
  },
};

// ------------------------------------------------------------------ artifacts, minerals, kits
const ART = {
  old_coin(ctx) {
    disc(ctx, 7, 8, 5, ramp4('#b8742a'));
    px(ctx, 7, 5, '#6e3e14', 1, 6); // a wheat sheaf
    for (const y of [5, 7, 9]) px(ctx, 6, y, '#6e3e14'), px(ctx, 8, y + 1, '#6e3e14');
    px(ctx, 4, 6, '#f0c088', 1, 2);
  },
  clay_pipe(ctx) {
    for (let i = 0; i < 9; i++) px(ctx, 2 + i, 5 + Math.round(i * 0.25), i % 4 ? '#ece6dc' : '#d8d0c4', 1, 2);
    px(ctx, 11, 6, '#ece6dc', 4, 6); // bowl
    px(ctx, 11, 6, '#fbf8f2', 1, 6);
    px(ctx, 12, 6, '#5a4a3a', 2, 1);
    px(ctx, 14, 7, '#c8c0b4', 1, 5);
    px(ctx, 1, 6, '#c8c0b4', 1, 1); // the snapped end
  },
  river_shard(ctx) {
    const G = ['#2e5a42', '#3f7a5a', '#5a9a72', '#9ccaa8'];
    for (let y = 3; y < 13; y++) {
      const a = 3 + Math.max(0, 6 - y) + (y > 10 ? y - 10 : 0);
      const b = 13 - (y > 8 ? (y - 8) * 2 : 0);
      if (b > a) px(ctx, a, y, y < 6 ? G[3] : y < 9 ? G[2] : G[1], b - a, 1);
    }
    px(ctx, 5, 6, '#c8a878', 3, 1); // the clay edge
    px(ctx, 6, 5, G[3], 4, 1);
  },
  bone_comb(ctx) {
    px(ctx, 2, 3, '#e8dcc0', 12, 5);
    px(ctx, 2, 3, '#f8f0dc', 12, 1);
    for (const x of [4, 7, 10]) px(ctx, x, 5, '#a89c7a', 2, 1); // carved leaves
    for (let x = 2; x < 14; x += 2) px(ctx, x, 8, '#e8dcc0', 1, 6);
    px(ctx, 2, 7, '#c8bca0', 12, 1);
  },
  carved_spoon(ctx) {
    disc(ctx, 7, 11, 3, ramp4('#bd8858'), 3);
    px(ctx, 6, 10, '#9c6b43', 3, 2);
    px(ctx, 6, 2, WOOD[3], 3, 7);
    px(ctx, 6, 2, WOOD[4], 1, 7);
    px(ctx, 5, 2, '#d6533e', 2, 2); // two hearts
    px(ctx, 8, 4, '#d6533e', 2, 2);
  },
  tin_soldier(ctx) {
    px(ctx, 6, 1, '#2e2e3a', 4, 3); // shako
    px(ctx, 7, 4, '#e0c0a0', 2, 2);
    px(ctx, 5, 6, '#a8423a', 6, 5); // worn red coat
    px(ctx, 5, 6, '#c8c0b4', 2, 2); // paint gone
    px(ctx, 9, 8, '#c8c0b4', 2, 2);
    px(ctx, 11, 3, '#80808e', 1, 8); // rifle
    px(ctx, 6, 11, '#3a3a5a', 4, 3);
    px(ctx, 4, 14, '#80808e', 8, 1); // base
  },
  weathered_map(ctx) {
    px(ctx, 2, 3, '#e8d4a8', 12, 10);
    px(ctx, 2, 3, '#f4e6c4', 12, 1);
    px(ctx, 2, 12, '#c4a878', 12, 1);
    for (let i = 0; i < 10; i++) px(ctx, 3 + i, 6 + Math.round(Math.sin(i / 1.6) * 2), '#4a7ab0'); // the river
    px(ctx, 5, 9, '#4f8c59', 2, 2);
    px(ctx, 10, 4, '#4f8c59', 2, 2);
    px(ctx, 11, 10, '#a8423a', 1, 1);
    px(ctx, 6, 3, '#b8986a', 1, 3); // fold
  },
  fossil_fern(ctx) {
    disc(ctx, 8, 8, 6, STONE.slice(1), 5);
    px(ctx, 8, 4, '#5e5854', 1, 9);
    for (let y = 5; y < 12; y += 2) {
      const w = 4 - Math.abs(y - 8) / 2;
      px(ctx, 8 - w, y, '#6e6660', w, 1);
      px(ctx, 9, y + 1, '#6e6660', w, 1);
    }
  },
  fossil_shell(ctx) {
    disc(ctx, 8, 8, 6, STONE.slice(1), 5);
    for (let a = 0; a < 26; a++) {
      const r = 0.6 + a * 0.18;
      const ang = a * 0.55;
      px(ctx, 8 + Math.round(Math.cos(ang) * r), 8 + Math.round(Math.sin(ang) * r * 0.85), '#5e5854');
    }
  },
  flint_scraper(ctx) {
    const F = ['#2e2a2e', '#4a4448', '#6a626a', '#9a929a'];
    for (let y = 3; y < 13; y++) {
      const half = Math.round(5 * Math.sin(((y - 2) / 11) * Math.PI));
      px(ctx, 8 - half, y, F[y < 6 ? 3 : y < 10 ? 2 : 1], half * 2, 1);
    }
    for (let x = 4; x < 12; x++) px(ctx, x, 12 + (x % 2), '#c8c0c8'); // the sharp edge
    px(ctx, 6, 5, F[0], 2, 1);
    px(ctx, 9, 8, F[0], 2, 1);
  },
  glass_bead(ctx) {
    disc(ctx, 8, 8, 5, ramp4('#3a6ab8'));
    px(ctx, 6, 6, '#ffffff', 3, 1); // a white swirl
    px(ctx, 9, 7, '#ffffff', 1, 2);
    px(ctx, 6, 9, '#ffffff', 3, 1);
    px(ctx, 7, 7, '#1e2e4a', 2, 2); // the hole
  },
  wax_seal(ctx) {
    px(ctx, 7, 1, WOOD[2], 3, 7); // handle
    px(ctx, 7, 1, WOOD[4], 1, 7);
    disc(ctx, 8, 1, 2, ramp4('#9c6b43'));
    px(ctx, 5, 8, BRASS[1], 7, 2);
    disc(ctx, 8, 12, 3, BRASS, 2);
    px(ctx, 8, 11, '#9a72c8', 1, 2); // thistle
    px(ctx, 7, 10, '#9a72c8', 3, 1);
  },
  toy_boat(ctx) {
    px(ctx, 2, 10, WOOD[2], 12, 3);
    px(ctx, 3, 13, WOOD[1], 10, 1);
    px(ctx, 2, 10, WOOD[4], 12, 1);
    px(ctx, 7, 2, WOOD[1], 1, 8); // mast, sail long gone
    px(ctx, 8, 3, '#e8dcc0', 1, 1);
    px(ctx, 4, 11, '#4f74b0', 8, 1); // a stripe of paint
  },
  broken_compass(ctx) {
    disc(ctx, 8, 8, 6, BRASS);
    disc(ctx, 8, 8, 4, ['#c8c0b4', '#e4dac4', '#f4ecdc', '#ffffff']);
    px(ctx, 8, 5, '#c9534f', 1, 3);
    px(ctx, 8, 8, '#3a3a46', 1, 3);
    px(ctx, 5, 6, '#9a929a', 1, 1); // crack
    px(ctx, 6, 7, '#9a929a', 1, 1);
    px(ctx, 7, 1, BRASS[2], 2, 2);
  },
  brass_thimble(ctx) {
    for (let y = 3; y < 14; y++) {
      const half = y < 5 ? 2 + (y - 3) : 4;
      px(ctx, 8 - half, y, y < 6 ? BRASS[3] : BRASS[2], half * 2, 1);
      px(ctx, 8 + half - 1, y, BRASS[1], 1, 1);
    }
    for (let y = 6; y < 12; y += 2) for (let x = 5; x < 11; x += 2) px(ctx, x + ((y >> 1) % 2), y, BRASS[1]);
    px(ctx, 4, 13, BRASS[0], 8, 1);
    px(ctx, 6, 4, BRASS[1], 2, 1); // the dent
  },
  painted_tile(ctx) {
    px(ctx, 2, 2, '#f4f4ee', 12, 12);
    px(ctx, 2, 2, '#3a5a9a', 12, 1);
    px(ctx, 2, 13, '#3a5a9a', 12, 1);
    px(ctx, 2, 2, '#3a5a9a', 1, 12);
    px(ctx, 13, 2, '#3a5a9a', 1, 12);
    // a leaping hare in blue
    px(ctx, 5, 8, '#3a5a9a', 5, 2);
    px(ctx, 9, 6, '#3a5a9a', 2, 2);
    px(ctx, 10, 4, '#3a5a9a', 1, 2);
    px(ctx, 11, 4, '#3a5a9a', 1, 2);
    px(ctx, 4, 10, '#3a5a9a', 2, 1);
    px(ctx, 9, 10, '#3a5a9a', 2, 1);
  },
  old_horseshoe(ctx) {
    const R = ['#4a2e22', '#7a4a32', '#a8643e', '#c88a5a'];
    for (let a = 0; a <= 20; a++) {
      const ang = Math.PI * (a / 20);
      px(ctx, 7 + Math.round(Math.cos(ang) * 5), 10 - Math.round(Math.sin(ang) * 6), R[a % 3 ? 2 : 1], 2, 2);
    }
    for (const x of [2, 12]) px(ctx, x, 10, R[1], 2, 4);
    for (const [x, y] of [[3, 7], [12, 7], [5, 4], [10, 4]]) px(ctx, x, y, R[0]);
    px(ctx, 6, 3, R[3], 2, 1);
  },
  school_slate(ctx) {
    px(ctx, 1, 2, WOOD[2], 14, 12);
    px(ctx, 1, 2, WOOD[4], 14, 1);
    px(ctx, 3, 4, '#3a4048', 10, 8);
    px(ctx, 4, 5, '#c8ccd0', 1, 2); // A
    px(ctx, 6, 5, '#c8ccd0', 1, 2);
    px(ctx, 5, 5, '#c8ccd0', 1, 1);
    px(ctx, 8, 5, '#c8ccd0', 1, 2); // B
    px(ctx, 9, 5, '#c8ccd0', 1, 1);
    px(ctx, 9, 7, '#c8ccd0', 1, 1);
    px(ctx, 5, 9, '#c8ccd0', 3, 2); // and a very good cat
    px(ctx, 5, 8, '#c8ccd0', 1, 1);
    px(ctx, 7, 8, '#c8ccd0', 1, 1);
    px(ctx, 8, 10, '#c8ccd0', 3, 1);
  },
  button_tin(ctx) {
    px(ctx, 2, 6, '#7a8a98', 12, 8);
    px(ctx, 2, 6, '#a8b8c4', 12, 1);
    px(ctx, 2, 13, '#4a5a68', 12, 1);
    px(ctx, 6, 9, '#5a6a78', 2, 1); // dent
    for (const [x, y, c] of [[3, 3, '#c9534f'], [6, 2, '#e8c050'], [9, 3, '#4f74b0'], [12, 4, '#f4ecdc'], [5, 5, '#4f8c59']]) {
      px(ctx, x, y, c, 2, 2);
      px(ctx, x, y, shade(c, 0.3), 1, 1);
    }
  },
  pewter_cup(ctx) {
    const P = ['#4a4e56', '#6e747e', '#9aa0a8', '#c4c8cc'];
    px(ctx, 4, 3, P[2], 7, 10);
    px(ctx, 4, 3, P[3], 2, 10);
    px(ctx, 9, 3, P[1], 2, 10);
    px(ctx, 4, 3, P[0], 7, 1);
    px(ctx, 11, 5, P[1], 2, 1);
    px(ctx, 12, 5, P[1], 1, 5);
    px(ctx, 11, 9, P[1], 2, 1);
    px(ctx, 3, 13, P[1], 9, 2);
  },
  // ---- minerals
  river_agate(ctx) {
    disc(ctx, 8, 8, 6, ['#6a3a2a', '#a8603e', '#d89a6a', '#f4d0a8'], 5);
    for (let r = 2; r < 6; r += 2) for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      px(ctx, 8 + Math.round(Math.cos(ang) * r), 8 + Math.round(Math.sin(ang) * r * 0.8), '#f4e6d4');
    }
  },
  frost_crystal(ctx) {
    const C = ['#5a8ab0', '#8ec0e0', '#c8e8f8', '#ffffff'];
    for (const [x, y, w, h] of [[7, 1, 3, 13], [3, 5, 3, 9], [11, 4, 3, 10]]) {
      px(ctx, x, y + 1, C[1], w, h - 1);
      px(ctx, x + 1, y, C[2], w - 1, 1);
      px(ctx, x, y + 1, C[2], 1, h - 1);
      px(ctx, x + w - 1, y + 2, C[0], 1, h - 2);
    }
    px(ctx, 8, 3, C[3], 1, 3);
    px(ctx, 2, 14, C[0], 13, 1);
  },
  geode(ctx) {
    disc(ctx, 8, 9, 6, ['#4e4844', '#6e6660', '#8e867e', '#aea69c'], 5);
    px(ctx, 7, 6, '#2e2a2a', 3, 5); // a crack with a glint
    px(ctx, 8, 7, '#b48ae0', 1, 3);
    px(ctx, 8, 7, '#f4e8ff', 1, 1);
  },
  star_quartz(ctx) {
    const C = ['#8a9aa8', '#c8d4dc', '#e8f0f4', '#ffffff'];
    for (let y = 1; y < 15; y++) {
      const half = y < 5 ? y : y > 11 ? 15 - y : 5;
      px(ctx, 8 - half, y, y < 6 ? C[2] : C[1], half * 2, 1);
      px(ctx, 8 + half - 1, y, C[0], 1, 1);
    }
    // the six-pointed star caught inside
    px(ctx, 8, 5, '#f3d35b', 1, 6);
    px(ctx, 6, 7, '#f3d35b', 5, 1);
    px(ctx, 6, 9, '#f3d35b', 5, 1);
    px(ctx, 7, 8, '#fff4c0', 3, 1);
  },
  ember_opal(ctx) {
    disc(ctx, 8, 8, 6, ['#6a1e14', '#b8401e', '#e8782a', '#ffc860'], 5);
    for (const [x, y, c] of [[6, 6, '#7ad0c8'], [9, 8, '#ffe08a'], [7, 10, '#e05a6a'], [10, 5, '#9a72c8']]) px(ctx, x, y, c, 2, 1);
  },
  prism_shell(ctx) {
    const C = ['#c8a0c8', '#e4c4e0', '#f4e4f4', '#ffffff'];
    for (let y = 3; y < 13; y++) {
      const half = Math.round(6 * Math.sin(((y - 2) / 11) * Math.PI));
      px(ctx, 8 - half, y, C[y < 6 ? 2 : 1], half * 2, 1);
    }
    for (let k = -4; k <= 4; k += 2) for (let i = 0; i < 8; i++) px(ctx, 8 + Math.round((k * i) / 7), 12 - i, C[0]);
    const rain = ['#e05a6a', '#f08a3c', '#f3d35b', '#62b257', '#4a8ab8', '#9a72c8'];
    rain.forEach((c, i) => px(ctx, 13, 2 + i, c, 2, 1)); // the rainbow it throws
    px(ctx, 6, 13, C[0], 4, 1);
  },
  // ---- thin furniture that would vanish if shrunk from its sprite
  flag_pole(ctx) {
    px(ctx, 3, 1, '#c4ccd4', 2, 13);
    px(ctx, 3, 1, '#ffffff', 1, 13);
    px(ctx, 2, 0, BRASS[2], 4, 1);
    px(ctx, 1, 14, STONE[2], 6, 2);
    for (let x = 0; x < 9; x++) {
      const dy = Math.round(Math.sin(x / 2) * 1);
      px(ctx, 5 + x, 2 + dy, x < 4 ? '#4f8c59' : '#3f7a4a', 1, 6);
      px(ctx, 5 + x, 2 + dy, '#f1e6cc', 1, 1);
    }
    px(ctx, 8, 4, '#9a72c8', 2, 2);
  },
  floor_lamp(ctx) {
    px(ctx, 4, 1, '#d8c8a4', 8, 3);
    px(ctx, 3, 4, '#c8b48c', 10, 3);
    px(ctx, 4, 1, '#f4ecd0', 2, 5);
    px(ctx, 7, 7, BRASS[1], 2, 7);
    px(ctx, 7, 7, BRASS[3], 1, 7);
    px(ctx, 4, 14, BRASS[1], 8, 2);
  },
  garden_lamp(ctx) {
    px(ctx, 5, 0, '#2e2e3a', 6, 1);
    px(ctx, 4, 1, '#2e2e3a', 8, 1);
    px(ctx, 5, 2, '#ffd884', 6, 5);
    px(ctx, 7, 3, '#fff8d8', 2, 3);
    px(ctx, 4, 2, '#2e2e3a', 1, 5);
    px(ctx, 11, 2, '#2e2e3a', 1, 5);
    px(ctx, 4, 7, '#44444f', 8, 1);
    px(ctx, 7, 8, '#44444f', 2, 6);
    px(ctx, 5, 14, '#2e2e3a', 6, 2);
  },
  // ---- build orders
  greenhouse_kit(ctx) {
    px(ctx, 1, 6, WOOD[2], 14, 9);
    px(ctx, 1, 6, WOOD[4], 14, 1);
    px(ctx, 1, 10, WOOD[1], 14, 1);
    for (let y = 0; y < 5; y++) px(ctx, 5 - y, 1 + y, '#a8d8d0', 6 + y * 2, 1); // a glass roof poking out
    px(ctx, 5, 1, '#f4f4ee', 6, 1);
    px(ctx, 8, 1, '#f4f4ee', 1, 5);
    px(ctx, 3, 12, '#f4ecdc', 5, 2); // order slip
  },
  shed_kit(ctx) {
    px(ctx, 1, 6, WOOD[2], 14, 9);
    px(ctx, 1, 6, WOOD[4], 14, 1);
    px(ctx, 1, 10, WOOD[1], 14, 1);
    for (let y = 0; y < 5; y++) px(ctx, 5 - y, 1 + y, y % 2 ? '#8d5c3d' : '#a8744a', 6 + y * 2, 1); // a little roof
    px(ctx, 7, 3, '#5e3d24', 2, 3);
    px(ctx, 3, 12, '#f4ecdc', 5, 2);
  },
};

/** Drawer for an M7 item id, or null. */
export function homeIconDrawer(id) {
  if (ART[id]) return ART[id];
  if (FURNITURE[id]) return (ctx) => fitSprite(ctx, homeIconCanvas(id));
  if (id.startsWith('wall_') && WALLPAPERS[id.slice(5)]) return (ctx) => wallRoll(ctx, WALLPAPERS[id.slice(5)]);
  if (id.startsWith('floor_') && FLOORS[id.slice(6)]) return (ctx) => floorSwatch(ctx, FLOORS[id.slice(6)].style);
  const m = /^cloth_(hat|outfit|accessory)_(.+)$/.exec(id);
  if (m) {
    if (m[1] === 'outfit') return (ctx) => garment(ctx, m[2]);
    if (m[1] === 'hat') return (ctx) => hatIcon(ctx, m[2]);
    if (ACC[m[2]]) return ACC[m[2]];
  }
  return null;
}

export const HOME_ICON_GROUPS = {
  artifacts: ['old_coin', 'clay_pipe', 'river_shard', 'bone_comb', 'carved_spoon', 'tin_soldier', 'weathered_map', 'fossil_fern', 'fossil_shell', 'flint_scraper', 'glass_bead', 'wax_seal', 'toy_boat', 'broken_compass', 'brass_thimble', 'painted_tile', 'old_horseshoe', 'school_slate', 'button_tin', 'pewter_cup'],
  minerals: ['river_agate', 'frost_crystal', 'geode', 'star_quartz', 'ember_opal', 'prism_shell'],
  kits: ['greenhouse_kit', 'shed_kit'],
  furniture: Object.keys(FURNITURE),
  wallpaper: Object.keys(WALLPAPERS).map((k) => `wall_${k}`),
  floors: Object.keys(FLOORS).map((k) => `floor_${k}`),
  clothing: ['outfit_jumper', 'outfit_tunic', 'outfit_jacket', 'outfit_smock', 'hat_sunhat', 'hat_beret', 'hat_woolcap', 'hat_flowercrown', 'hat_bandana', 'accessory_earrings', 'accessory_flowerpin', 'accessory_satchelstrap', 'accessory_scarf'].map((k) => `cloth_${k}`),
};
