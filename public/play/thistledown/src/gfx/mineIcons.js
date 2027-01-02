// M5 item icons (16×16, outlined by icons.js): ores and bars, monster loot, gems, weapons, boots, rings,
// salves and the smelting kiln. Upgraded tool icons are the base tool icons recoloured (see icons.js metalFor).
import { shade } from './palette.js';
import { GEMS } from '../data/mines.js';
import { WEAPON_ART } from './combat.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
const ramp4 = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];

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

const ROCK = ['#4e4844', '#6d6662', '#8c8580', '#bfb8b0'];
const IRONR = ['#2e343e', '#5c6672', '#98a4b2', '#e2ecf4'];
const GOLDR = ['#7a5410', '#c8961a', '#f0c840', '#fff4b0'];
const GRIP = ['#3a2416', '#5e3a22', '#8a5a34'];

function oreLump(ctx, fleck) {
  oval(ctx, 8, 9.5, 6, 4.5, ROCK);
  for (const [x, y] of [[5, 8], [9, 7], [11, 10], [7, 11], [6, 10]]) {
    px(ctx, x, y, fleck[0]);
    px(ctx, x + 1, y, fleck[1]);
  }
}
function bar(ctx, r) {
  px(ctx, 2, 8, r[1], 12, 5);
  px(ctx, 3, 6, r[2], 10, 2);
  px(ctx, 4, 6, r[3], 6, 1);
  px(ctx, 2, 12, r[0], 12, 1);
  px(ctx, 13, 8, r[0], 1, 5);
  px(ctx, 3, 9, r[2], 2, 1);
}

const MATERIAL_ICONS = {
  iron_ore(ctx) { oreLump(ctx, ['#8a5a44', '#d8dce4']); },
  gold_ore(ctx) { oreLump(ctx, ['#c8961a', '#fff0a0']); },
  iron_bar(ctx) { bar(ctx, IRONR); },
  gold_bar(ctx) { bar(ctx, GOLDR); },
  cave_jelly(ctx) {
    oval(ctx, 8, 10, 6, 4.5, ramp4('#4aa88a'));
    oval(ctx, 7, 9.5, 3, 2, ['#4aa88a', '#4aa88a', '#8ae0c0', '#c8f8e8']);
    px(ctx, 4, 7, '#ffffff', 2, 1);
    px(ctx, 9, 13, '#2a6a56', 3, 1); // drip
    px(ctx, 10, 14, '#2a6a56');
  },
  moth_powder(ctx) {
    // a little paper twist of shimmering dust
    px(ctx, 4, 6, '#d8c8a8', 8, 8);
    px(ctx, 5, 5, '#e8dcc0', 6, 1);
    px(ctx, 4, 13, '#a8987a', 8, 1);
    px(ctx, 6, 3, '#c8b898', 4, 2); // twisted top
    px(ctx, 7, 2, '#a8987a', 2, 1);
    for (const [x, y, c] of [[6, 8, '#c0a8e0'], [8, 10, '#e8c86a'], [10, 7, '#c0a8e0'], [7, 11, '#ffffff'], [9, 9, '#e8c86a']]) px(ctx, x, y, c);
    px(ctx, 12, 4, '#ffffff'), px(ctx, 13, 3, '#e8c86a'), px(ctx, 2, 9, '#c0a8e0');
  },
  stone_shell(ctx) {
    oval(ctx, 8, 9, 6.5, 5, ['#4e4844', '#6d6662', '#958e88', '#c8c0b8']);
    for (let x = 3; x < 14; x += 3) line(ctx, 8, 5, x, 13, '#5a5450');
    px(ctx, 5, 6, '#e0d8d0', 2, 1);
  },
  beetle_horn(ctx) {
    const r = ['#8a7a5a', '#b8a47a', '#d8c49a', '#f4ead0'];
    for (let k = 0; k < 10; k++) {
      const x = 3 + k;
      const y = 13 - Math.round(Math.sqrt(k) * 3.4);
      const w = Math.max(1, 3 - Math.floor(k / 4));
      px(ctx, x, y, r[1], 1, w);
      px(ctx, x, y, r[2]);
      if (k < 5) px(ctx, x, y + w, r[0]);
    }
    px(ctx, 12, 2, r[3]);
    px(ctx, 2, 13, '#5a4a32', 3, 2); // broken base
  },
  ash_wisp(ctx) {
    const c = ['#4a4450', '#7a7280', '#aaa2b0', '#e0dae4'];
    for (let k = 0; k < 18; k++) {
      const a = k * 0.55;
      const r = 1 + k * 0.32;
      px(ctx, 8 + Math.cos(a) * r, 8 + Math.sin(a) * r, c[Math.min(3, 1 + Math.floor(k / 6))], k > 12 ? 1 : 2, k > 12 ? 1 : 2);
    }
    px(ctx, 7, 7, '#ff9a3a', 2, 2);
    px(ctx, 7, 7, '#fff0c0');
  },
};

// ------------------------------------------------------------------ gems
function gemIcon(id) {
  const col = GEMS[id].color;
  const g = [shade(col, -0.5), shade(col, -0.22), col, shade(col, 0.5)];
  const shapes = {
    quartz(ctx) {
      // a cluster of clear prisms
      for (const [x, h, w] of [[4, 8, 2], [7, 11, 3], [11, 7, 2]]) {
        px(ctx, x, 14 - h, g[1], w, h);
        px(ctx, x, 14 - h, g[3], 1, h);
        px(ctx, x + (w >> 1), 13 - h, g[3], 1, 1);
      }
      px(ctx, 3, 14, g[0], 11, 1);
    },
    amethyst(ctx) {
      for (const [x, h] of [[4, 7], [7, 10], [10, 8]]) {
        for (let k = 0; k < h; k++) px(ctx, x, 13 - k, k > h - 3 ? g[3] : g[k % 2 ? 1 : 2], k > h - 3 ? 1 : 2, 1);
      }
      px(ctx, 3, 14, '#6a6260', 10, 1);
    },
    topaz(ctx) { cutGem(ctx, g, 'oval'); },
    aquamarine(ctx) {
      // long hexagonal prism, tilted
      for (let k = 0; k < 9; k++) {
        px(ctx, 4 + k, 11 - k, g[1], 2, 3);
        px(ctx, 4 + k, 11 - k, g[3]);
      }
      px(ctx, 13, 2, g[3], 1, 2);
    },
    ruby(ctx) { cutGem(ctx, g, 'round'); },
    emerald(ctx) { cutGem(ctx, g, 'rect'); },
  };
  return shapes[id] || ((ctx) => cutGem(ctx, g, 'round'));
}

function cutGem(ctx, g, shape) {
  if (shape === 'rect') {
    px(ctx, 3, 4, g[1], 10, 9);
    px(ctx, 4, 3, g[1], 8, 1);
    px(ctx, 4, 13, g[0], 8, 1);
    px(ctx, 5, 5, g[2], 6, 5); // table
    px(ctx, 5, 5, g[3], 3, 1);
    px(ctx, 3, 4, g[3], 1, 4);
    px(ctx, 12, 6, g[0], 1, 6);
    return;
  }
  const rx = shape === 'oval' ? 6 : 5.5;
  const ry = shape === 'oval' ? 4.5 : 5.5;
  oval(ctx, 8, 8, rx, ry, g);
  // facets: crown star lines
  for (const [x0, y0] of [[8, 8 - ry], [8 - rx, 8], [8 + rx, 8], [8, 8 + ry]]) line(ctx, 8, 8, Math.round(x0), Math.round(y0), g[1]);
  px(ctx, 7, 7, g[3], 2, 2); // table glint
  px(ctx, 5, 5, '#ffffff');
}

const GEM_ICONS = {};
for (const id of Object.keys(GEMS)) GEM_ICONS[id] = gemIcon(id);

// ------------------------------------------------------------------ weapons (drawn diagonally, tip top-right)
function swordIcon(a, { short = false } = {}) {
  return (ctx) => {
    const m = a.metal;
    const s = short ? 4 : 0;
    // blade
    line(ctx, 5 + s, 10 - s, 13, 2, m[1]);
    line(ctx, 5 + s, 9 - s, 12, 2, m[2]);
    line(ctx, 6 + s, 10 - s, 13, 3, m[0]);
    px(ctx, 13, 2, m[3]);
    if (a.ember) for (let k = 0; k < 7 - s; k += 2) px(ctx, 6 + s + k, 8 - s - k, m[3]);
    if (a.rust) px(ctx, 8 + s, 7 - s, '#8a4a2a'), px(ctx, 10, 5, '#8a4a2a');
    if (a.curve) px(ctx, 12, 4, m[2]), px(ctx, 13, 4, m[1]);
    // guard across the blade
    line(ctx, 2 + s, 9 - s, 6 + s, 13 - s, a.guard || m[0]);
    px(ctx, 3 + s, 10 - s, shade(a.guard || m[0], 0.35));
    // grip + pommel
    line(ctx, 2 + s, 13 - s, 4 + s, 11 - s, GRIP[1]);
    px(ctx, 1 + s, 14 - s, a.guard || m[0], 2, 2);
  };
}

function hammerIcon(a) {
  return (ctx) => {
    const m = a.metal;
    line(ctx, 2, 14, 10, 6, GRIP[1]);
    line(ctx, 2, 13, 9, 6, GRIP[2]);
    if (a.club) {
      oval(ctx, 11, 5, 3.6, 3.6, m);
      px(ctx, 12, 6, m[0]);
      px(ctx, 9, 3, m[0]);
      return;
    }
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const u = x - 11 + (y - 5); // along the head (perpendicular to the shaft)
        const v = x - 11 - (y - 5); // across the head
        if (Math.abs(u) > 6 || Math.abs(v) > 2) continue;
        px(ctx, x, y, v < -1 ? m[3] : v < 1 ? m[2] : m[1]);
        if (Math.abs(u) >= 6) px(ctx, x, y, m[0]);
      }
    }
    px(ctx, 10, 6, a.guard || m[0], 2, 1);
  };
}

const WEAPON_ICONS = {};
for (const [id, a] of Object.entries(WEAPON_ART)) {
  const type = id.includes('dirk') ? 'dagger' : id.includes('maul') || id.includes('cudgel') ? 'hammer' : 'sword';
  WEAPON_ICONS[id] = type === 'hammer' ? hammerIcon(a) : swordIcon(a, { short: type === 'dagger' });
}

// ------------------------------------------------------------------ boots and rings
function bootIcon(c, trim, extra) {
  const r = ramp4(c);
  return (ctx) => {
    // shaft
    px(ctx, 4, 2, r[2], 6, 8);
    px(ctx, 4, 2, r[3], 1, 8);
    px(ctx, 9, 2, r[1], 1, 8);
    px(ctx, 4, 2, trim, 6, 2); // cuff
    // foot
    px(ctx, 4, 10, r[2], 9, 3);
    px(ctx, 11, 10, r[2], 2, 2);
    px(ctx, 12, 11, r[3], 1, 1);
    px(ctx, 4, 13, '#2a1e18', 10, 2); // sole
    px(ctx, 4, 13, '#4a3a2a', 10, 1);
    for (let y = 5; y < 10; y += 2) px(ctx, 6, y, shade(r[0], -0.1), 2, 1); // laces
    extra?.(ctx, r);
  };
}

function ringIcon(band, gem, glow = false) {
  const b = ramp4(band);
  const g = ramp4(gem);
  return (ctx) => {
    // band seen at an angle
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const x = 8 + Math.cos(a) * 5;
      const y = 10 + Math.sin(a) * 3.4;
      px(ctx, x, y, Math.sin(a) > 0.2 ? b[1] : Math.cos(a) < -0.3 ? b[3] : b[2], 1, 2);
    }
    // setting + stone on top
    px(ctx, 6, 5, b[1], 5, 2);
    oval(ctx, 8.5, 4.5, 2.6, 2.6, g);
    px(ctx, 7, 3, '#ffffff');
    if (glow) {
      px(ctx, 3, 2, '#fff8c8');
      px(ctx, 13, 3, '#fff8c8');
      px(ctx, 8, 0, '#fff8c8');
    }
  };
}

const GEAR_ICONS = {
  leather_boots: bootIcon('#8a5a34', '#5e3a22'),
  ridge_boots: bootIcon('#5e6a52', '#8a8e7a'),
  frost_boots: bootIcon('#7a96b8', '#f4faff', (ctx) => { px(ctx, 4, 2, '#ffffff', 6, 1); px(ctx, 5, 3, '#d8ecf8', 1, 1); }),
  ember_boots: bootIcon('#a83a24', '#e8b040', (ctx) => { px(ctx, 11, 10, '#f6a040', 1, 1); px(ctx, 5, 9, '#f6a040', 1, 1); }),
  glow_ring: ringIcon('#c8c8d0', '#fff2a0', true),
  vigor_ring: ringIcon('#e0b040', '#d83850'),
  guard_ring: ringIcon('#8a929e', '#4a7ad8'),
  striker_ring: ringIcon('#e0b040', '#f08a2a'),
  mender_ring: ringIcon('#c8c8d0', '#3cb46a'),
  prospector_ring: ringIcon('#d8904c', '#9a6ad0'),
};

// ------------------------------------------------------------------ salves and the kiln
function tin(lid, salve) {
  return (ctx) => {
    px(ctx, 3, 8, '#8a929e', 10, 5); // tin body
    px(ctx, 3, 8, '#c4cad4', 10, 1);
    px(ctx, 3, 12, '#5c6672', 10, 1);
    px(ctx, 2, 6, lid[1], 12, 2); // lid tilted open behind
    px(ctx, 3, 4, lid[2], 10, 2);
    px(ctx, 4, 4, lid[3], 4, 1);
    px(ctx, 4, 8, salve[2], 8, 2); // salve surface
    px(ctx, 5, 8, salve[3], 3, 1);
    px(ctx, 7, 10, '#e8eef4', 2, 1); // a little label mark
  };
}

const MISC_ICONS = {
  herbal_salve: tin(ramp4('#4e8a3a'), ramp4('#8ac860')),
  iron_salve: tin(ramp4('#5c6672'), ramp4('#c84a3a')),
  smelting_kiln(ctx) {
    const s = ['#4a4448', '#6a6268', '#8c8488', '#aea6a8'];
    px(ctx, 9, 1, s[1], 3, 4); // chimney
    px(ctx, 9, 1, s[3], 3, 1);
    oval(ctx, 8, 10, 6, 5, s);
    px(ctx, 2, 14, s[0], 12, 1);
    px(ctx, 6, 10, '#1a0e0c', 5, 4); // mouth
    px(ctx, 7, 12, '#f6a040', 3, 2); // fire
    px(ctx, 8, 12, '#fff0a0');
    px(ctx, 4, 5, '#d08850', 4, 1); // crucible lip
  },
};

export const MINE_ICONS = { ...MATERIAL_ICONS, ...GEM_ICONS, ...WEAPON_ICONS, ...GEAR_ICONS, ...MISC_ICONS };
export const MINE_ICON_GROUPS = {
  materials: Object.keys(MATERIAL_ICONS),
  gems: Object.keys(GEM_ICONS),
  weapons: Object.keys(WEAPON_ICONS),
  gear: Object.keys(GEAR_ICONS),
  misc: Object.keys(MISC_ICONS),
};
