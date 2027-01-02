// M6 item icons (16×16, outlined by icons.js): story items (the brass lantern key, the keepers' tongs, lantern oil
// and wicks, the bound journal), prize ribbons, festival foods and the placeable festival keepsakes.
import { shade } from './palette.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
const ramp4 = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];
const IRON = ['#1a1d22', '#2a2e36', '#40464f', '#5e6670', '#848c96'];
const WOOD = ['#3e2818', '#5a3a22', '#7a5232', '#9c6e44', '#b88a58'];
const BRASS = ['#6a4a14', '#a87818', '#d8a838', '#f4d878'];

function disc(ctx, cx, cy, r, ramp) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = (x * x + y * y) / (r * r);
    if (d > 1) continue;
    const v = Math.sqrt(1 - d) * 0.5 - (x / r) * 0.35 - (y / r) * 0.45;
    px(ctx, cx + x, cy + y, ramp[v < -0.1 ? 0 : v < 0.25 ? 1 : v < 0.6 ? 2 : 3]);
  }
}

function plate(ctx, rim = '#e8e0d0') {
  px(ctx, 1, 11, shade(rim, -0.35), 14, 2);
  px(ctx, 2, 10, rim, 12, 2);
  px(ctx, 3, 10, shade(rim, 0.1), 10, 1);
}

function mug(ctx, body, drink, foam) {
  px(ctx, 3, 5, body[1], 8, 9);
  px(ctx, 3, 5, body[3], 1, 9);
  px(ctx, 10, 5, body[0], 1, 9);
  px(ctx, 11, 7, body[1], 3, 1);
  px(ctx, 13, 7, body[1], 1, 4);
  px(ctx, 11, 10, body[1], 3, 1);
  px(ctx, 4, 5, drink, 6, 2);
  if (foam) px(ctx, 4, 4, foam, 6, 1);
}

function rosetteIcon(ctx, r) {
  for (let a = 0; a < 16; a++) {
    const ang = (a / 16) * Math.PI * 2;
    px(ctx, 7 + Math.round(Math.cos(ang) * 5) - 1, 6 + Math.round(Math.sin(ang) * 5) - 1, a % 2 ? r[0] : r[1], 2, 2);
  }
  disc(ctx, 7, 6, 3, [r[0], r[1], r[2], r[3]]);
  px(ctx, 6, 5, '#fbf6ea', 2, 2);
  // tails
  for (let k = 0; k < 5; k++) {
    px(ctx, 5 - Math.floor(k / 2), 11 + k, r[1], 2, 1);
    px(ctx, 9 + Math.floor(k / 2), 11 + k, r[1], 2, 1);
  }
  px(ctx, 4, 15, r[0], 2, 1);
  px(ctx, 11, 15, r[0], 2, 1);
}

const STORY = {
  lantern_key(ctx) {
    // a brass key whose bow is a little lantern
    px(ctx, 3, 1, BRASS[1], 6, 1);
    px(ctx, 2, 2, BRASS[1], 8, 7);
    px(ctx, 3, 3, BRASS[2], 6, 5);
    px(ctx, 4, 3, '#3a2a10', 4, 4); // lantern window cut through the bow
    px(ctx, 5, 4, BRASS[3], 2, 2);
    px(ctx, 5, 0, BRASS[2], 2, 1);
    px(ctx, 5, 9, BRASS[1], 2, 6); // shaft
    px(ctx, 5, 9, BRASS[3], 1, 6);
    px(ctx, 7, 12, BRASS[1], 3, 1); // bit
    px(ctx, 7, 14, BRASS[1], 4, 1);
    px(ctx, 9, 13, BRASS[1], 1, 1);
  },
  keepers_tongs(ctx) {
    // two long iron arms riveted near the grip, opening into curled jaws (a V from bottom-left to top-right)
    for (let k = 0; k < 11; k++) {
      px(ctx, 3 + k, 12 - k, IRON[k % 3 === 0 ? 4 : 3]); // upper arm
      px(ctx, 4 + k, 13 - Math.round(k * 0.6), IRON[2]); // lower arm, opening wider
    }
    px(ctx, 13, 1, IRON[3], 2, 1); // upper jaw curl
    px(ctx, 14, 2, IRON[3], 1, 2);
    px(ctx, 14, 6, IRON[2], 1, 2); // lower jaw curl
    px(ctx, 15, 7, IRON[2], 1, 1);
    px(ctx, 1, 13, IRON[3], 3, 1); // grip loop
    px(ctx, 1, 14, IRON[3], 1, 2);
    px(ctx, 1, 15, IRON[3], 3, 1);
    px(ctx, 3, 14, IRON[3], 1, 1);
    px(ctx, 5, 11, BRASS[2], 2, 2); // brass rivet
  },
  lantern_oil(ctx) {
    // a squat stoppered flask of golden oil
    px(ctx, 6, 1, WOOD[2], 4, 3); // cork
    px(ctx, 6, 1, WOOD[4], 4, 1);
    px(ctx, 5, 4, '#c8d8d8', 6, 2); // neck
    disc(ctx, 8, 10, 5, ['#8a5a14', '#c8902a', '#e8b840', '#fff0a0']);
    px(ctx, 5, 8, '#fff8d8', 1, 2); // glass shine
    px(ctx, 6, 12, '#7a5232', 5, 2); // label band
    px(ctx, 7, 12, '#e8a03a', 1, 1);
  },
  lantern_wick(ctx) {
    // a coil of braided cotton wick
    for (let a = 0; a < 40; a++) {
      const r = 2 + a * 0.13;
      const ang = a * 0.55;
      px(ctx, 8 + Math.round(Math.cos(ang) * r), 8 + Math.round(Math.sin(ang) * r), a % 3 ? '#ece0c0' : '#c8b890');
    }
    px(ctx, 12, 3, '#ece0c0', 1, 3);
    px(ctx, 12, 2, '#3a3030', 1, 1); // a burnt tip
  },
  journal(ctx) {
    px(ctx, 2, 2, '#5a3a22', 12, 13); // leather cover
    px(ctx, 2, 2, '#7a5232', 12, 1);
    px(ctx, 2, 2, '#3e2818', 2, 13); // spine
    px(ctx, 13, 3, '#efe4c6', 1, 11); // page edges
    px(ctx, 6, 5, BRASS[2], 5, 1); // tooled lantern on the cover
    px(ctx, 7, 6, BRASS[2], 3, 4);
    px(ctx, 8, 7, '#3e2818', 1, 2);
    px(ctx, 7, 10, BRASS[2], 3, 1);
    px(ctx, 10, 12, '#c8453c', 1, 4); // ribbon bookmark
  },
  blue_ribbon(ctx) { rosetteIcon(ctx, ramp4('#3a72c4')); },
  red_ribbon(ctx) { rosetteIcon(ctx, ramp4('#c8402e')); },
  yellow_ribbon(ctx) { rosetteIcon(ctx, ramp4('#e0b030')); },
  bloom_tea(ctx) {
    plate(ctx, '#f2e6f0');
    px(ctx, 4, 5, '#f2e6f0', 8, 6); // teacup
    px(ctx, 4, 5, '#ffffff', 1, 6);
    px(ctx, 12, 6, '#f2e6f0', 2, 1);
    px(ctx, 13, 6, '#f2e6f0', 1, 3);
    px(ctx, 5, 5, '#e88aa8', 6, 2); // pink tea
    px(ctx, 7, 4, '#fbf6ea', 2, 1); // floating petal
    px(ctx, 6, 1, '#e8eef4', 1, 2); // steam
    px(ctx, 9, 0, '#e8eef4', 1, 2);
  },
  derby_pie(ctx) {
    plate(ctx);
    for (let x = 2; x < 14; x++) {
      const h = 6 - Math.round(Math.abs(x - 7.5) * 0.3);
      px(ctx, x, 10 - h, '#d89a50', 1, h);
      px(ctx, x, 10 - h, '#f0c070', 1, 1);
    }
    px(ctx, 4, 6, '#a86a2a', 3, 1); // crust slashes
    px(ctx, 9, 6, '#a86a2a', 3, 1);
    px(ctx, 6, 4, '#9ab0c0', 3, 2); // a little fish tail poking out (it's a fish pie)
    px(ctx, 5, 3, '#9ab0c0', 1, 1);
  },
  cider_cake(ctx) {
    plate(ctx);
    px(ctx, 3, 4, '#b87a3a', 10, 6); // spiced sponge
    px(ctx, 3, 4, '#d8a060', 10, 1);
    px(ctx, 3, 7, '#f0d8a8', 10, 1); // cream layer
    px(ctx, 3, 3, '#f4e8c8', 10, 1); // glaze
    px(ctx, 5, 2, '#c8302a', 2, 2); // apple slice
    px(ctx, 9, 2, '#e8c050', 2, 2);
  },
  spiced_cocoa(ctx) {
    mug(ctx, ramp4('#c8453c'), '#6a3a2a', '#f4e8d8');
    px(ctx, 5, 3, '#8a5a3a', 1, 1); // cinnamon stick
    px(ctx, 6, 2, '#8a5a3a', 1, 1);
    px(ctx, 6, 7, '#fbf6ea', 3, 1); // a stripe on the mug
  },
  blossom_wreath(ctx) {
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      px(ctx, 7 + Math.round(Math.cos(ang) * 5), 7 + Math.round(Math.sin(ang) * 5), a % 3 ? '#4f9a44' : ['#ee8fa8', '#fbf6ea', '#f3d35b'][(a / 3) % 3 | 0], 2, 2);
    }
    px(ctx, 6, 12, '#e27a9a', 4, 2);
    px(ctx, 6, 14, '#e27a9a', 1, 2);
    px(ctx, 9, 14, '#e27a9a', 1, 2);
  },
  rose_trellis(ctx) {
    for (const x of [2, 13]) px(ctx, x, 1, '#b09670', 1, 15);
    for (let y = 2; y < 15; y += 4) px(ctx, 2, y, '#b09670', 12, 1);
    for (const x of [6, 10]) px(ctx, x, 1, '#b09670', 1, 15);
    for (const [x, y] of [[4, 3], [9, 5], [11, 9], [5, 10], [7, 13], [3, 7]]) {
      px(ctx, x, y, '#d8304a', 2, 2);
      px(ctx, x, y, '#f07088', 1, 1);
      px(ctx, x + 1, y + 2, '#3f7a38', 2, 1);
    }
  },
  trophy_fish(ctx) {
    px(ctx, 1, 3, WOOD[2], 14, 10); // plaque
    px(ctx, 1, 3, WOOD[4], 14, 1);
    px(ctx, 1, 12, WOOD[0], 14, 1);
    disc(ctx, 7, 8, 3, BRASS);
    px(ctx, 4, 7, BRASS[2], 6, 3);
    px(ctx, 10, 6, BRASS[2], 2, 1); // tail
    px(ctx, 10, 10, BRASS[2], 2, 1);
    px(ctx, 11, 7, BRASS[1], 1, 3);
    px(ctx, 5, 7, '#2a1e10', 1, 1); // eye
  },
  derby_flag(ctx) {
    px(ctx, 3, 1, WOOD[1], 1, 15);
    px(ctx, 3, 1, WOOD[3], 1, 1);
    for (let j = 0; j < 9; j++) px(ctx, 4, 2 + j, '#3f7ec4', Math.max(1, 11 - Math.abs(j - 4) * 2), 1);
    px(ctx, 5, 5, '#f4ead6', 3, 2); // white fish
    px(ctx, 8, 4, '#f4ead6', 1, 1);
    px(ctx, 8, 7, '#f4ead6', 1, 1);
  },
  carved_pumpkin(ctx) {
    disc(ctx, 8, 9, 6, ['#7a3a12', '#b0561e', '#d8702a', '#f09a48']);
    for (const k of [-3, 0, 3]) px(ctx, 8 + k, 4, '#a04a18', 1, 10);
    px(ctx, 7, 1, '#5a6a2a', 2, 3);
    px(ctx, 5, 7, '#ffc860', 2, 2); // eyes
    px(ctx, 10, 7, '#ffc860', 2, 2);
    px(ctx, 5, 11, '#ffc860', 7, 1); // grin
    px(ctx, 6, 12, '#ffe9a0', 5, 1);
  },
  harvest_basket(ctx) {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) px(ctx, 2 + i, 8 + j, (i + j) % 2 ? '#a07a3a' : '#c89a50');
    px(ctx, 2, 8, '#d8b068', 12, 1);
    for (let k = 0; k < 10; k++) px(ctx, 3 + k, 1 + Math.round(Math.abs(k - 4.5) * 0.7), '#a07a3a');
    px(ctx, 3, 5, '#c8302a', 3, 3);
    px(ctx, 6, 4, '#e8c050', 3, 4);
    px(ctx, 9, 5, '#d8702a', 3, 3);
    px(ctx, 11, 6, '#6a3a8a', 2, 2);
  },
  snow_globe(ctx) {
    px(ctx, 3, 12, WOOD[1], 10, 3);
    px(ctx, 3, 12, WOOD[3], 10, 1);
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j <= 26) px(ctx, 8 + i, 6 + j, j > 2 ? '#ffffff' : '#bcd8ec');
    px(ctx, 6, 6, '#c8453c', 4, 3);
    px(ctx, 5, 5, '#6a3a2a', 6, 1);
    px(ctx, 4, 3, '#ffffff', 1, 1);
    px(ctx, 11, 2, '#ffffff', 1, 1);
    px(ctx, 5, 2, '#eaf6fc', 2, 1);
  },
  frost_wreath(ctx) {
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      px(ctx, 7 + Math.round(Math.cos(ang) * 5), 7 + Math.round(Math.sin(ang) * 5), a % 4 === 0 ? '#f7fbfd' : a % 5 === 0 ? '#c8453c' : '#2e5a3a', 2, 2);
    }
    px(ctx, 6, 12, '#3a62a0', 4, 2);
    px(ctx, 6, 14, '#3a62a0', 1, 2);
    px(ctx, 9, 14, '#3a62a0', 1, 2);
  },
  keepers_lantern(ctx) {
    px(ctx, 7, 0, IRON[2], 2, 1); // ring
    px(ctx, 5, 1, IRON[2], 6, 1);
    px(ctx, 4, 2, IRON[1], 8, 2);
    px(ctx, 4, 4, IRON[1], 8, 9); // frame
    px(ctx, 5, 4, '#ffd36b', 6, 8); // lit glass
    px(ctx, 5, 4, '#ffe9a0', 1, 8);
    px(ctx, 7, 7, '#fff8d8', 2, 3); // flame
    px(ctx, 6, 10, '#e8a03a', 4, 2);
    px(ctx, 4, 13, IRON[2], 8, 2);
    px(ctx, 3, 15, IRON[1], 10, 1);
  },
};

export const STORY_ICONS = STORY;
export const STORY_ICON_GROUPS = {
  story: ['lantern_key', 'keepers_tongs', 'lantern_oil', 'lantern_wick', 'journal'],
  ribbons: ['blue_ribbon', 'red_ribbon', 'yellow_ribbon'],
  food: ['bloom_tea', 'derby_pie', 'cider_cake', 'spiced_cocoa'],
  decor: ['blossom_wreath', 'rose_trellis', 'trophy_fish', 'derby_flag', 'carved_pumpkin', 'harvest_basket', 'snow_globe', 'frost_wreath', 'keepers_lantern'],
};
