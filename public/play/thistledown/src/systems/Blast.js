// Phase 3 bombs: fuses, reach and who gets hurt. Pure logic, no world and no drawing.
import { BOMBS, FUSE_SECONDS } from '../data/deep.js';

const TILE = 16;

/** Tiles within a bomb's reach: r 1 = 3x3, r 2 = 21 tiles, r 3 = 37 tiles (a rounded square). */
export function blastTiles(tx, ty, r) {
  const out = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1) out.push({ x: tx + dx, y: ty + dy });
  return out;
}

/** Is a point (feet, px) with body radius `pad` inside the blast? */
export function inBlast(bomb, x, y, pad = 0) {
  const r = (BOMBS[bomb.type].r + 0.5) * TILE;
  return Math.hypot(x - (bomb.tx * TILE + 8), y - 4 - (bomb.ty * TILE + 8)) <= r + pad;
}

export const newBomb = (type, tx, ty) => ({ type, tx, ty, t: FUSE_SECONDS });

/** Burn every fuse by dt. Returns { live, blown }. */
export function burnFuses(bombs, dt) {
  const live = [];
  const blown = [];
  for (const b of bombs) {
    b.t -= dt;
    (b.t <= 0 ? blown : live).push(b);
  }
  return { live, blown };
}

/** The warning blink: slow at first, frantic at the end. t = seconds of fuse left. */
export function blinkOn(t) {
  const burnt = Math.max(0, FUSE_SECONDS - t);
  return Math.floor(burnt * (2.5 + burnt * 3)) % 2 === 0;
}

/** Can this bomb crack an ore whose vein needs `minTier`? */
export const cracks = (type, minTier = 0) => BOMBS[type].ore >= minTier;
