// Minimap: a 1-px-per-tile picture of a map, cached on map.cache.minimap, plus a cropped HUD view.
import { makeCanvas } from '../gfx/pixel.js';
import { TILE_INFO } from '../world/tiles.js';
import { BUILDINGS } from '../world/objects.js';
import { P } from '../gfx/palette.js';
import { clamp } from '../core/util.js';
import { drawPanel } from './frame.js';

const OBJECT_COLOURS = {
  tree_oak: '#2d6a3a',
  tree_pine: '#235f43',
  tree_birch: '#3f7a34',
  bush: '#3b7d3c',
  rock: '#857e7c',
  boulder: '#6e6864',
  stump: '#7d5537',
  weeds: '#4e8a3e',
  log: '#7d5537',
  fence: '#8a5a34',
  fountain: '#7ab8e8',
  well: '#857e7c',
  lamp: '#3a3a46',
  sign: '#9c6b43',
  mailbox: '#4f74a8',
  noticeboard: '#9c6b43',
  bench: '#9c6b43',
  shippingbin: '#9c6b43',
};

/** 1 px per tile; buildings in their roof colour with the door highlighted. Cached per map. */
export function minimapCanvas(map) {
  if (map.cache?.minimap) return map.cache.minimap;
  const c = makeCanvas(map.w, map.h);
  const ctx = c.getContext('2d');
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      ctx.fillStyle = TILE_INFO[map.groundAt(tx, ty)]?.mini || P.void;
      ctx.fillRect(tx, ty, 1, 1);
    }
  }
  for (const o of map.objects) {
    let colour = null;
    if (o.type === 'building') colour = P[BUILDINGS[o.variant]?.roof] || P.roofRed;
    else if (OBJECT_COLOURS[o.type]) colour = OBJECT_COLOURS[o.type];
    else if (o.solid) colour = '#7a5a3a'; // furniture
    if (!colour) continue;
    ctx.fillStyle = colour;
    ctx.fillRect(o.tx, o.ty, o.fw, o.fh);
    if (o.type === 'building' && o.data?.door) {
      ctx.fillStyle = P.highlight;
      ctx.fillRect(o.data.door.x, o.data.door.y, 1, 1);
    }
  }
  if (map.cache) map.cache.minimap = c;
  return c;
}

/** Blinking player marker centred on (x, y). */
export function drawMarker(ctx, x, y, time) {
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = P.outline;
  ctx.fillRect(x - 2, y - 1, 5, 3);
  ctx.fillRect(x - 1, y - 2, 3, 5);
  ctx.fillStyle = Math.floor(time * 3) % 2 === 0 ? P.white : P.red;
  ctx.fillRect(x - 1, y, 3, 1);
  ctx.fillRect(x, y - 1, 1, 3);
}

/**
 * Draw the minimap in a w×h panel at (x, y), cropped around the player (whole map when it fits).
 */
export function drawMinimap(ctx, map, player, x, y, w, h, time) {
  const mm = minimapCanvas(map);
  drawPanel(ctx, x, y, w, h, 'dark');
  const iw = w - 4;
  const ih = h - 4;
  ctx.fillStyle = P.void;
  ctx.fillRect(x + 2, y + 2, iw, ih);
  const ptx = player.x / 16;
  const pty = player.y / 16;
  // M9: small maps (interiors) are drawn at a whole-number zoom so they fill the frame
  const k = Math.max(1, Math.min(4, Math.floor(Math.min(iw / map.w, ih / map.h))));
  const dw = Math.min(Math.floor(iw / k), map.w);
  const dh = Math.min(Math.floor(ih / k), map.h);
  const sx = clamp(Math.floor(ptx - dw / 2), 0, map.w - dw);
  const sy = clamp(Math.floor(pty - dh / 2), 0, map.h - dh);
  const dx = x + 2 + Math.floor((iw - dw * k) / 2);
  const dy = y + 2 + Math.floor((ih - dh * k) / 2);
  ctx.drawImage(mm, sx, sy, dw, dh, dx, dy, dw * k, dh * k);
  drawMarker(ctx, dx + (ptx - sx) * k, dy + (pty - sy) * k, time);
}
