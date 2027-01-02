// Market day dressing for the two village stalls (drawn over the stall sprite, so the stall art is untouched):
// bunting across the awning, a chalk slate, and the goods on the counter - your displayed items on your stall,
// this week's stock on Bram's river cart. Reads obj.market = { role, open, items } (World.marketRender).
// x, y = screen pixel of the stall's footprint top-left (the stall is 3x2 tiles: 48 x 32).
import { miniIcon } from './icons.js';

export const MARKET_OVERLAY_TYPES = new Set(['stall']);

const FLAGS = ['#d8503a', '#f2c860', '#4f8fc0', '#6aa84f', '#e27a9a'];

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

/** Bunting strung between the awning poles, flags swaying a little. */
function bunting(ctx, x, y, time, seed) {
  for (let i = 0; i <= 46; i++) {
    const sag = Math.round(Math.sin((i / 46) * Math.PI) * 3);
    px(ctx, x + 1 + i, y - 30 + sag, '#5a4a3a');
  }
  for (let k = 0; k < 7; k++) {
    const i = 3 + k * 7;
    const sag = Math.round(Math.sin((i / 46) * Math.PI) * 3);
    const sway = Math.sin(time * 2.2 + k * 1.3 + seed) > 0.6 ? 1 : 0;
    const c = FLAGS[(k + seed) % FLAGS.length];
    const fx = x + 1 + i;
    const fy = y - 29 + sag;
    px(ctx, fx - 1, fy, c, 4, 1);
    px(ctx, fx - 1 + sway, fy + 1, c, 3, 1);
    px(ctx, fx + sway, fy + 2, c, 2, 1);
    px(ctx, fx + sway, fy + 3, c, 1, 1);
  }
}

/** A chalk slate hung on the counter front: price squiggles once buyers are about, blank before eight. */
function slate(ctx, x, y, open) {
  px(ctx, x + 23, y + 12, '#3e2818', 1, 3); // string
  px(ctx, x + 18, y + 15, '#3e2818', 12, 9);
  px(ctx, x + 19, y + 16, '#2c3a34', 10, 7);
  if (open) {
    px(ctx, x + 20, y + 17, '#e8efe6', 6, 1);
    px(ctx, x + 20, y + 19, '#e8efe6', 4, 1);
    px(ctx, x + 25, y + 19, '#f2c860', 3, 1);
    px(ctx, x + 20, y + 21, '#e8efe6', 7, 1);
  }
}

/** Goods on the counter: two staggered rows of three mini icons. */
function goods(ctx, x, y, items) {
  const spots = [[4, -4], [18, -4], [32, -4], [10, 0], [24, 0], [37, 0]];
  items.slice(0, 6).forEach((id, i) => {
    const [ox, oy] = spots[i];
    ctx.drawImage(miniIcon(id, 9), x + ox - 1, y + oy);
  });
}

export function drawMarketOverlay(ctx, obj, x, y, time = 0) {
  const m = obj.market;
  if (!m) return;
  bunting(ctx, x, y, time, m.role === 'trader' ? 2 : 0);
  if (m.items?.length) goods(ctx, x, y, m.items);
  slate(ctx, x, y, !!m.open);
}
