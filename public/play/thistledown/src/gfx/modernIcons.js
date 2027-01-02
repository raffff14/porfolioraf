// Phase 2 modern touches: item icons for the Sparrowcell cordless tools, the Brightline pocket phone, the modern snacks
// and the modern furniture (fitted from its sprite), plus the small battery gauge drawn on a hotbar slot.
// 16x16, same light (top-left) and outline pass as icons.js; the Sparrowcell tools share a warm orange body, charcoal
// grips and a battery pack with a green light, so they read as one family next to the wood-and-steel tools.
import { modernIconCanvas } from './modernSprites.js';
import { MODERN_FURNITURE } from '../data/modern.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

const BODY = ['#7a3e18', '#b8622a', '#e08a44', '#f4b880']; // Sparrowcell orange
const GRIP = ['#1e2026', '#2b2e36', '#3a3e48', '#50555f'];
const STEEL = ['#4e545e', '#7c848e', '#aeb6c0', '#e4e9ee'];
const LED = '#7ce08a';

/** The slide-on battery pack: charcoal block with a lit cell. */
function pack(ctx, x, y) {
  px(ctx, x, y, GRIP[1], 4, 3);
  px(ctx, x, y, GRIP[3], 4, 1);
  px(ctx, x + 3, y + 1, LED, 1, 1);
}

const TOOL_ICONS = {
  cordless_tiller(ctx) {
    px(ctx, 3, 1, GRIP[1], 10, 2); // handlebar
    px(ctx, 3, 1, GRIP[3], 10, 1);
    px(ctx, 7, 3, STEEL[1], 2, 5); // column
    px(ctx, 7, 3, STEEL[2], 1, 5);
    px(ctx, 4, 7, BODY[2], 8, 4); // motor housing
    px(ctx, 4, 7, BODY[3], 8, 1);
    px(ctx, 11, 8, BODY[1], 1, 3);
    pack(ctx, 9, 4);
    for (let i = 0; i < 4; i++) { // tines
      px(ctx, 3 + i * 3, 12, STEEL[2], 2, 2);
      px(ctx, 4 + i * 3, 14, STEEL[1], 1, 1);
    }
    px(ctx, 3, 11, STEEL[0], 11, 1);
  },
  pressure_sprayer(ctx) {
    px(ctx, 2, 4, BODY[2], 7, 10); // tank
    px(ctx, 2, 4, BODY[3], 7, 1);
    px(ctx, 2, 5, BODY[3], 2, 8);
    px(ctx, 8, 5, BODY[1], 1, 9);
    px(ctx, 3, 3, GRIP[2], 5, 1); // cap
    px(ctx, 4, 8, '#e8f4f8', 3, 3), px(ctx, 4, 9, '#79b8e8', 3, 2); // window with water
    pack(ctx, 3, 12);
    px(ctx, 9, 6, GRIP[1], 1, 6); // hose
    px(ctx, 10, 11, GRIP[1], 2, 1);
    for (let i = 0; i < 6; i++) px(ctx, 11 + Math.floor(i / 2), 10 - i, STEEL[2], 1, 1); // wand
    px(ctx, 13, 3, STEEL[3], 2, 2); // nozzle
    px(ctx, 15, 2, '#a8dcf6', 1, 1), px(ctx, 14, 1, '#cfeeff', 1, 1);
  },
  cordless_chainsaw(ctx) {
    px(ctx, 1, 6, BODY[2], 7, 6); // body
    px(ctx, 1, 6, BODY[3], 7, 1);
    px(ctx, 1, 11, BODY[0], 7, 1);
    px(ctx, 2, 4, GRIP[1], 5, 2), px(ctx, 2, 4, GRIP[3], 5, 1); // top handle
    px(ctx, 1, 8, GRIP[2], 2, 2);
    pack(ctx, 3, 8);
    px(ctx, 8, 7, STEEL[2], 7, 4); // bar
    px(ctx, 8, 7, STEEL[3], 7, 1);
    px(ctx, 14, 8, STEEL[1], 1, 2);
    for (let x = 8; x < 15; x += 2) px(ctx, x, 6, STEEL[1], 1, 1), px(ctx, x + 1, 11, STEEL[1], 1, 1); // chain teeth
  },
  hammer_drill(ctx) {
    px(ctx, 2, 3, BODY[2], 8, 5); // body
    px(ctx, 2, 3, BODY[3], 8, 1);
    px(ctx, 2, 7, BODY[0], 8, 1);
    px(ctx, 3, 8, GRIP[1], 3, 5), px(ctx, 3, 8, GRIP[3], 1, 5); // pistol grip
    pack(ctx, 2, 13);
    px(ctx, 10, 4, GRIP[2], 2, 3); // chuck
    px(ctx, 12, 5, STEEL[2], 4, 1); // bit
    px(ctx, 12, 4, STEEL[3], 1, 1), px(ctx, 14, 6, STEEL[1], 1, 1);
    px(ctx, 6, 8, GRIP[2], 1, 1); // trigger
    px(ctx, 4, 2, GRIP[2], 4, 1); // side handle mount
  },
  string_trimmer(ctx) {
    for (let i = 0; i < 11; i++) px(ctx, 12 - i, 1 + i, STEEL[1], 1, 1), px(ctx, 13 - i, 1 + i, STEEL[2], 1, 1); // shaft
    px(ctx, 10, 1, BODY[2], 4, 3), px(ctx, 10, 1, BODY[3], 4, 1); // motor
    pack(ctx, 11, 4);
    px(ctx, 6, 5, GRIP[1], 4, 1), px(ctx, 6, 4, GRIP[3], 1, 2); // D handle
    px(ctx, 0, 12, BODY[1], 5, 2), px(ctx, 0, 12, BODY[2], 5, 1); // guard
    px(ctx, 1, 14, GRIP[2], 3, 1); // spool
    px(ctx, 0, 15, '#e8e070', 2, 1), px(ctx, 4, 15, '#e8e070', 2, 1); // line
  },
};

const ITEM_ICONS = {
  pocket_phone(ctx) {
    px(ctx, 4, 1, '#3a2c26', 8, 14); // walnut case
    px(ctx, 4, 1, '#6e4a2e', 8, 1);
    px(ctx, 4, 2, '#553420', 1, 12);
    px(ctx, 5, 2, '#16242c', 6, 11); // screen
    px(ctx, 5, 2, '#22404a', 6, 1);
    const APPS = ['#f0c24a', '#7cc46a', '#e0846a', '#8fb7e0'];
    for (let k = 0; k < 4; k++) px(ctx, 6 + (k % 2) * 3, 4 + Math.floor(k / 2) * 3, APPS[k], 2, 2); // weather, contacts, texts, link
    px(ctx, 7, 11, '#3c6a70', 2, 1);
    px(ctx, 7, 14, '#a8774a', 2, 1); // a little button
  },
  iced_coffee(ctx) {
    px(ctx, 4, 3, '#e8f0f2', 8, 1); // lid
    px(ctx, 4, 2, '#c8d4d8', 8, 1);
    px(ctx, 9, 0, '#d86a4a', 1, 3); // straw
    for (let y = 4; y < 15; y++) {
      const inset = y > 11 ? 1 : 0;
      px(ctx, 4 + inset, y, '#b8d0d6', 8 - inset * 2, 1);
      px(ctx, 5 + inset, y, y < 6 ? '#e8d8c0' : '#7a4a2a', 6 - inset * 2, 1); // milk on top, coffee below
    }
    px(ctx, 6, 7, '#e8f6fa', 2, 2), px(ctx, 8, 9, '#d8eef4', 2, 2); // ice
    px(ctx, 5, 4, '#ffffff', 1, 9); // glare
    px(ctx, 5, 10, '#f0c24a', 6, 2); // a paper sleeve
  },
  energy_bar(ctx) {
    for (let i = 0; i < 12; i++) px(ctx, 2 + i, 9 - Math.floor(i / 2), '#3f7270', 3, 4); // wrapper, at an angle
    for (let i = 0; i < 12; i++) px(ctx, 2 + i, 9 - Math.floor(i / 2), '#56908a', 3, 1);
    px(ctx, 7, 5, '#e8c468', 3, 4), px(ctx, 7, 5, '#f4dc94', 3, 1); // label band
    px(ctx, 1, 9, '#a0c8be', 1, 4), px(ctx, 15, 3, '#a0c8be', 1, 4); // crimped ends
  },
};

/** Fit a piece's sprite into the 16x16 cell, picking the most common colour per cell (no blended pixels). */
function fitSprite(ctx, src) {
  const g = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width;
  let y0 = src.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (g[(y * src.width + x) * 4 + 3] < 200) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return;
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const s = Math.min(1, 14 / bw, 14 / bh);
  const dw = Math.max(1, Math.round(bw * s));
  const dh = Math.max(1, Math.round(bh * s));
  const ox = Math.floor((16 - dw) / 2);
  const oy = 15 - dh;
  for (let j = 0; j < dh; j++) {
    for (let i = 0; i < dw; i++) {
      const sx0 = x0 + Math.floor((i * bw) / dw);
      const sx1 = Math.max(sx0 + 1, x0 + Math.floor(((i + 1) * bw) / dw));
      const sy0 = y0 + Math.floor((j * bh) / dh);
      const sy1 = Math.max(sy0 + 1, y0 + Math.floor(((j + 1) * bh) / dh));
      const counts = new Map();
      let solid = 0;
      let total = 0;
      for (let y = sy0; y < sy1; y++) {
        for (let x = sx0; x < sx1; x++) {
          total++;
          const k = (y * src.width + x) * 4;
          if (g[k + 3] < 200) continue;
          solid++;
          const col = (g[k] << 16) | (g[k + 1] << 8) | g[k + 2];
          counts.set(col, (counts.get(col) || 0) + 1);
        }
      }
      if (solid / total < 0.4) continue;
      let best = 0;
      let n = -1;
      for (const [col, c] of counts) if (c > n) (best = col), (n = c);
      px(ctx, ox + i, oy + j, `#${best.toString(16).padStart(6, '0')}`);
    }
  }
}

/** icons.js drawerFor: a drawer for modern ids (checked before the stock tool and furniture drawers), else null. */
export function modernIconDrawer(id) {
  if (TOOL_ICONS[id]) return TOOL_ICONS[id];
  if (ITEM_ICONS[id]) return ITEM_ICONS[id];
  if (MODERN_FURNITURE[id]) {
    return (ctx) => {
      const c = modernIconCanvas(id);
      if (c) fitSprite(ctx, c);
    };
  }
  return null;
}

/**
 * Battery gauge on a hotbar slot (HUD): a slim bar up the slot's right edge, green / amber / red, empty when flat.
 * frac null = no battery (draws nothing). x, y, size = the slot cell.
 */
export function drawBatteryPip(ctx, x, y, size, frac) {
  if (frac == null || !Number.isFinite(frac)) return;
  const f = Math.max(0, Math.min(1, frac));
  const h = size - 6;
  const bx = Math.round(x + size - 4);
  const by = Math.round(y + 3);
  ctx.fillStyle = '#1e2026';
  ctx.fillRect(bx - 1, by - 1, 3, h + 2);
  ctx.fillRect(bx, by - 2, 1, 1); // the battery's nub
  const fill = Math.round(h * f);
  ctx.fillStyle = f > 0.5 ? '#7ce08a' : f > 0.2 ? '#f0c24a' : '#e0604a';
  if (fill > 0) ctx.fillRect(bx, by + h - fill, 1, fill);
}
