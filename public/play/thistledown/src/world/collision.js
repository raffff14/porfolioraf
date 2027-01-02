import { TILE } from '../core/util.js';

/** Feet hitbox for characters: centred on x, bottom at y. */
export const BODY = { hw: 5, h: 6 };

export function bodyRect(x, y, body = BODY) {
  return { x: x - body.hw, y: y - body.h, w: body.hw * 2, h: body.h };
}

/** True if a pixel rect touches any solid tile (or leaves the map). */
export function rectHitsSolid(map, x, y, w, h) {
  const x0 = Math.floor(x / TILE);
  const y0 = Math.floor(y / TILE);
  const x1 = Math.floor((x + w - 0.001) / TILE);
  const y1 = Math.floor((y + h - 0.001) / TILE);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (map.isSolid(tx, ty)) return true;
  return false;
}

export function bodyHits(map, x, y, body = BODY) {
  return rectHitsSolid(map, x - body.hw, y - body.h, body.hw * 2, body.h);
}

const NUDGE = 7; // max px we slide sideways round a corner

/** Move along one axis with sub-pixel stepping. Returns the distance actually moved. */
function moveAxis(ent, map, delta, axis, body) {
  if (!delta) return 0;
  const tryPos = (v) => (axis === 'x' ? bodyHits(map, v, ent.y, body) : bodyHits(map, ent.x, v, body));
  const start = ent[axis];
  if (!tryPos(start + delta)) {
    ent[axis] = start + delta;
    return delta;
  }
  const step = Math.sign(delta) * 0.25;
  let moved = 0;
  while (Math.abs(moved + step) <= Math.abs(delta) && !tryPos(start + moved + step)) moved += step;
  ent[axis] = start + moved;
  return moved;
}

/**
 * Move an entity ({x,y}) by dx,dy against the map's solidity. Separate axes give wall sliding;
 * when a single-axis move is fully blocked, try to nudge round the corner.
 */
export function moveBody(ent, map, dx, dy, body = BODY) {
  const mx = moveAxis(ent, map, dx, 'x', body);
  const my = moveAxis(ent, map, dy, 'y', body);
  const speed = Math.max(Math.abs(dx), Math.abs(dy));
  if (dx && !dy && Math.abs(mx) < Math.abs(dx) * 0.5) nudge(ent, map, 'y', Math.sign(dx), 'x', speed, body);
  if (dy && !dx && Math.abs(my) < Math.abs(dy) * 0.5) nudge(ent, map, 'x', Math.sign(dy), 'y', speed, body);
  return { mx, my };
}

function nudge(ent, map, sideAxis, dirSign, mainAxis, speed, body) {
  for (let k = 1; k <= NUDGE; k++) {
    for (const s of [-1, 1]) {
      const side = ent[sideAxis] + s * k;
      const probe = { x: ent.x, y: ent.y };
      probe[sideAxis] = side;
      if (bodyHits(map, probe.x, probe.y, body)) continue;
      probe[mainAxis] += dirSign * 1;
      if (bodyHits(map, probe.x, probe.y, body)) continue;
      const step = { x: ent.x, y: ent.y };
      step[sideAxis] += s * Math.min(speed, k);
      if (bodyHits(map, step.x, step.y, body)) continue;
      ent[sideAxis] = step[sideAxis];
      return true;
    }
  }
  return false;
}
