// Phase 3: the incubator's object sprite, its overlay (the egg, the warm glow) and its bag icon.
// Same contracts as artisanSprites.js / artisanIcons.js.
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';
import { hash2 } from './noise.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
const WOOD = ['#3e2818', '#5a3a22', '#7a5232', '#9c6e44', '#b88a58'];
const COPPER = ['#8a4a2a', '#c07040', '#e8a070'];
const STRAW = ['#c99a3a', '#e8c050', '#f6e08a'];
const EGGS = { egg: '#d89a5a', duck_egg: '#cfe6dc' };

/** A wooden box on short legs with a glass front, straw inside and a copper lamp cap on the lid. 16x22, 6px above the tile. */
function incubator() {
  const c = paint(16, 22, (ctx) => {
    px(ctx, 2, 19, WOOD[0], 2, 3), px(ctx, 12, 19, WOOD[0], 2, 3); // legs
    px(ctx, 1, 6, WOOD[2], 14, 14); // box
    px(ctx, 1, 6, WOOD[3], 1, 14), px(ctx, 14, 6, WOOD[1], 1, 14);
    px(ctx, 1, 19, WOOD[1], 14, 1);
    px(ctx, 0, 4, WOOD[3], 16, 2), px(ctx, 0, 4, WOOD[4], 16, 1); // lid
    px(ctx, 6, 1, COPPER[1], 4, 3), px(ctx, 6, 1, COPPER[2], 1, 3), px(ctx, 5, 3, COPPER[0], 6, 1); // lamp cap
    px(ctx, 3, 8, '#4a3020', 10, 9); // window
    px(ctx, 3, 8, '#6a4628', 10, 3);
    for (let x = 3; x < 13; x++) px(ctx, x, 14 + (x % 3 === 0 ? 1 : 0), STRAW[x % 2], 1, 3 - (x % 3 === 0 ? 1 : 0)); // straw
    px(ctx, 4, 9, 'rgba(238,248,250,0.7)', 1, 3), px(ctx, 5, 8, 'rgba(238,248,250,0.7)', 1, 1); // glass glint
    px(ctx, 13, 12, COPPER[1], 1, 2); // latch
  });
  selOutline(c);
  return { canvas: c, ox: 0, oy: -6, shadow: { x: 8, y: 15, rx: 7, ry: 2 } };
}

export const PASTURE_MAKERS = { incubator };
export const PASTURE_OVERLAY_TYPES = new Set(['incubator']);

function egg(ctx, x, y, id) {
  const base = EGGS[id] || EGGS.egg;
  px(ctx, x + 1, y, base, 2, 1);
  px(ctx, x, y + 1, base, 4, 3);
  px(ctx, x + 1, y + 1, shade(base, 0.35), 1, 1);
  px(ctx, x, y + 4, shade(base, -0.25), 4, 1);
}

/** x, y = screen pixel of the footprint top-left. Reads obj.egg and obj.due (World.farmLifeRender). */
export function drawPastureOverlay(ctx, obj, x, y, time = 0) {
  if (!obj.egg) return;
  const t = Number.isFinite(time) ? time : 0;
  const ph = hash2(obj.tx | 0, obj.ty | 0, 83);
  const a = (0.2 + Math.sin(t * 1.6 + ph * 6) * 0.06).toFixed(3);
  px(ctx, x + 3, y + 2, `rgba(255,190,90,${a})`, 10, 9); // lamplight
  const rock = obj.due && (t * 0.5 + ph) % 1 < 0.25 ? Math.round(Math.sin(t * 18)) : 0; // nearly time: it wobbles
  egg(ctx, x + 6 + rock, y + 5, obj.egg);
}

const ICONS = {
  incubator(ctx) {
    px(ctx, 3, 13, WOOD[0], 2, 2), px(ctx, 11, 13, WOOD[0], 2, 2);
    px(ctx, 2, 5, WOOD[2], 12, 9);
    px(ctx, 2, 5, WOOD[3], 1, 9), px(ctx, 13, 5, WOOD[1], 1, 9);
    px(ctx, 1, 3, WOOD[3], 14, 2), px(ctx, 1, 3, WOOD[4], 14, 1);
    px(ctx, 6, 1, COPPER[1], 4, 2), px(ctx, 6, 1, COPPER[2], 1, 2);
    px(ctx, 4, 6, '#6a4628', 8, 6);
    px(ctx, 4, 10, STRAW[0], 8, 2), px(ctx, 5, 10, STRAW[2], 2, 1), px(ctx, 9, 10, STRAW[1], 2, 1);
    egg(ctx, 6, 6, 'egg');
  },
};

export function pastureIconDrawer(id) {
  return Object.hasOwn(ICONS, id) ? ICONS[id] : null;
}
