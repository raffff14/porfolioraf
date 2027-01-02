// T5 industry art helpers that are not placed-object sprites (those live in gfx/sprites.js).
import { miniIcon } from './icons.js';

/** Inner size of a belt item (the canvas is 2 px larger for its outline). */
export const BELT_ITEM_SIZE = 9;

/**
 * An item riding a belt: a crisp ~10 px mini of its icon centred at (sx, sy), lifted 1 px over a 1 px shadow.
 * sx, sy = screen pixel of the item's centre (tile centre while it moves along the belt). Cached per item.
 */
export function drawBeltItem(ctx, itemId, sx, sy) {
  const c = miniIcon(itemId, BELT_ITEM_SIZE);
  const half = c.width >> 1;
  const x = Math.round(sx) - half;
  const y = Math.round(sy) - half - 1;
  ctx.fillStyle = 'rgba(16,12,24,0.38)';
  ctx.fillRect(x + 2, y + c.height, c.width - 4, 1);
  ctx.drawImage(c, x, y);
}
