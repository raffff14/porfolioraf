// Draws a TileMap: baked ground, animated water, soft shadows, y-sorted objects + actors,
// see-through canopies when the player walks behind a tree, chimney smoke. Debug overlay on F3.
import { renderGround } from './ground.js';
import { getSprite, drawPowerOverlay, POWER_OVERLAY_TYPES } from './sprites.js';
import { TILE } from '../core/util.js';
import { P } from './palette.js';
import { OBJECT_TYPES } from '../world/objects.js';
import { giantCropSprite } from './crops.js';
import { HOME_FLAT } from './homeSprites.js';

/** M6: walk-over pieces drawn on the ground under actors, whatever objects.js says. */
const FLAT_ART = new Set(['footbridge', 'journal_page']);

const GROUND_CACHE = new Map(); // key -> painted ground (least recently used first)
const GROUND_CACHE_MAX = 6;

/** Everything renderGround reads: the tile grid, season, wall/floor styles, rooms, decals, cave tier. */
export function groundKey(map, season) {
  let h = 2166136261;
  const g = map.ground;
  for (let i = 0; i < g.length; i++) h = Math.imul(h ^ g[i], 16777619);
  const rooms = Array.isArray(map.rooms) ? map.rooms.map((r) => [r.x, r.y, r.w, r.h, r.wall ?? null, r.floor ?? null]) : null;
  const extra = JSON.stringify([map.w, map.h, map.wallStyle ?? null, map.floorStyle ?? null, rooms, map.decals ?? null, map.mine?.tier ?? null, !!map.growAnySeason]);
  return `${map.id}|${season}|${h >>> 0}|${extra}`;
}

export class MapRenderer {
  constructor() {
    this.season = 'spring';
  }

  ground(map) {
    const key = `ground:${this.season}`;
    if (!map.cache[key]) {
      // M8: a rebuilt map (story flags, festival days, loading a save) usually has the same ground, which
      // takes ~300 ms to paint; reuse the last few paintings when everything the painter reads is identical.
      const gk = groundKey(map, this.season);
      let g = GROUND_CACHE.get(gk);
      if (g) GROUND_CACHE.delete(gk);
      else g = renderGround(map, this.season);
      GROUND_CACHE.set(gk, g);
      while (GROUND_CACHE.size > GROUND_CACHE_MAX) GROUND_CACHE.delete(GROUND_CACHE.keys().next().value);
      map.cache[key] = g;
    }
    return map.cache[key];
  }

  /** Per-map, per-season list of object draw entries (sprite + world-space placement). */
  entries(map) {
    const key = `objs:${this.season}`;
    if (map.cache[key]) return map.cache[key];
    const list = map.objects.map((obj) => {
      const sprite = obj.type === 'giant_crop' ? giantCropSprite(obj.data.crop) : getSprite(obj, map, this.season);
      const bx = obj.tx * TILE;
      const by = obj.ty * TILE;
      return {
        obj,
        sprite,
        x: bx + sprite.ox,
        y: by + sprite.oy,
        w: sprite.canvas.width,
        h: sprite.canvas.height,
        sortY: (obj.ty + obj.fh) * TILE - 0.5,
        flat: FLAT_ART.has(obj.type) || HOME_FLAT.has(obj.type) || (!!OBJECT_TYPES[obj.type]?.flat && obj.type !== 'roof_hole'),
        shadow: sprite.shadow ? { x: bx + sprite.shadow.x, y: by + sprite.shadow.y, rx: sprite.shadow.rx, ry: sprite.shadow.ry } : null,
        chimney: sprite.chimney ? { x: bx + sprite.ox + sprite.chimney.x + 2, y: by + sprite.oy } : null,
      };
    });
    // M6: a roof_hole is painted over the roof of the building it overlaps, so it sorts just after that building
    for (const e of list) {
      if (e.obj.type !== 'roof_hole') continue;
      const b = list.find((q) => q.obj.type === 'building' && e.x < q.x + q.w && e.x + e.w > q.x && e.y < q.y + q.h && e.y + e.h > q.y);
      if (b) e.sortY = b.sortY + 0.25;
    }
    map.cache[key] = list;
    return list;
  }

  /** Warm caches for a map (call during a fade so the first frame doesn't hitch). */
  prepare(map) {
    this.ground(map);
    this.entries(map);
  }

  /**
   * actors: [{ x, y, draw(ctx, camX, camY), shadow?: {rx, ry}, isPlayer? }]
   * cam: {x, y} world pixel of the view's top-left (may be negative when the map is smaller than the view)
   */
  draw(ctx, map, cam, viewW, viewH, time, actors = [], opts = {}) {
    const cx = Math.round(cam.x);
    const cy = Math.round(cam.y);
    ctx.fillStyle = map.mine ? '#0c080c' : map.indoor ? P.void : '#2d5a32'; // M5 mines: cave dark beyond the walls
    ctx.fillRect(0, 0, viewW, viewH);

    const g = this.ground(map);
    const sx = Math.max(0, cx);
    const sy = Math.max(0, cy);
    const sw = Math.min(map.pixelW - sx, viewW - (sx - cx));
    const sh = Math.min(map.pixelH - sy, viewH - (sy - cy));
    if (sw > 0 && sh > 0) {
      ctx.drawImage(g.canvas, sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);
      if (g.waterFrames) {
        const n = g.waterFrames.length;
        const f = ((Math.floor(Math.max(0, time) * 3.5) % n) + n) % n;
        ctx.drawImage(g.waterFrames[f], sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);
      }
    }

    opts.drawUnder?.(ctx, cx, cy); // tilled soil etc.

    // Collect visible drawables; flat ones (path stones) go straight onto the ground
    const inView = (x, y, w, h) => x + w > cx && y + h > cy && x < cx + viewW && y < cy + viewH;
    const all = this.entries(map).filter((e) => inView(e.x, e.y, e.w, e.h + 4));
    for (const e of all) {
      if (!e.flat) continue;
      ctx.drawImage(e.sprite.canvas, Math.round(e.x - cx), Math.round(e.y - cy));
      if (e.obj && POWER_OVERLAY_TYPES.has(e.obj.type)) drawPowerOverlay(ctx, e.obj, e.obj.tx * TILE - cx, e.obj.ty * TILE - cy, time); // e.g. drone pad lights
    }
    opts.drawFlat?.(ctx, cx, cy); // things riding on flat objects (items on conveyors)
    const visible = all.filter((e) => !e.flat);

    // Shadows first, under everything
    ctx.fillStyle = 'rgba(20,10,30,0.2)';
    for (const e of visible) if (e.shadow) ellipse(ctx, e.shadow.x - cx, e.shadow.y - cy, e.shadow.rx, e.shadow.ry);
    for (const a of actors) if (!a.noShadow) ellipse(ctx, a.x - cx, a.y - cy, a.shadow?.rx ?? 5, a.shadow?.ry ?? 2);

    const player = actors.find((a) => a.isPlayer);
    const list = [...visible.map((e) => ({ kind: 'obj', e, sortY: e.sortY })), ...actors.map((a) => ({ kind: 'actor', a, sortY: a.y }))];
    list.sort((p, q) => p.sortY - q.sortY);

    for (const item of list) {
      if (item.kind === 'actor') {
        item.a.draw(ctx, cx, cy);
        continue;
      }
      const e = item.e;
      let alpha = 1;
      // Player hidden behind a canopy → make the tree see-through
      if (player && e.obj.fadeBehind && player.y < e.sortY && player.y > e.y + 8 && player.x > e.x + 3 && player.x < e.x + e.w - 3) alpha = 0.5;
      if (alpha < 1) ctx.globalAlpha = alpha;
      ctx.drawImage(e.sprite.canvas, Math.round(e.x - cx), Math.round(e.y - cy));
      if (POWER_OVERLAY_TYPES.has(e.obj.type)) drawPowerOverlay(ctx, e.obj, e.obj.tx * TILE - cx, e.obj.ty * TILE - cy, time);
      if (alpha < 1) ctx.globalAlpha = 1;
    }

    // Chimney smoke
    for (const e of visible) {
      if (!e.chimney) continue;
      for (let k = 0; k < 5; k++) {
        const p = (time * 0.3 + k / 5) % 1;
        const r = 1.5 + p * 3.5;
        ctx.fillStyle = `rgba(235,232,240,${(1 - p) * 0.55})`;
        ellipse(ctx, e.chimney.x + Math.sin(p * 5 + k) * 2 + p * 8 - cx, e.chimney.y - p * 30 - cy, r, r);
      }
    }

    if (opts.debug) this.drawDebug(ctx, map, cx, cy, viewW, viewH, actors);
  }

  drawDebug(ctx, map, cx, cy, viewW, viewH, actors) {
    const tx0 = Math.max(0, Math.floor(cx / TILE));
    const ty0 = Math.max(0, Math.floor(cy / TILE));
    const tx1 = Math.min(map.w - 1, Math.floor((cx + viewW) / TILE));
    const ty1 = Math.min(map.h - 1, Math.floor((cy + viewH) / TILE));
    ctx.fillStyle = 'rgba(255,40,60,0.28)';
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (map.isSolid(tx, ty)) ctx.fillRect(tx * TILE - cx, ty * TILE - cy, TILE, TILE);
    ctx.fillStyle = 'rgba(60,140,255,0.4)';
    for (const w of map.warps) ctx.fillRect(w.x * TILE - cx, w.y * TILE - cy, w.w * TILE, w.h * TILE);
    ctx.strokeStyle = '#ffff00';
    for (const a of actors) ctx.strokeRect(Math.round(a.x - 5 - cx) + 0.5, Math.round(a.y - 6 - cy) + 0.5, 10, 6);
  }
}

function ellipse(ctx, cx, cy, rx, ry) {
  for (let y = -ry; y <= ry; y++) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))));
    ctx.fillRect(Math.round(cx - span), Math.round(cy + y), span * 2 + 1, 1);
  }
}
