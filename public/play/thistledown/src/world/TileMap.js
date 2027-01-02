import { TILE } from '../core/util.js';
import { TILE_INFO, T } from './tiles.js';

/**
 * A built map: ground grid, solidity grid, objects, warps and spawns. Pure data (no canvas);
 * renderers cache their own canvases on `map.cache`.
 */
export class TileMap {
  constructor(spec) {
    Object.assign(this, spec);
    // spec: id, name, w, h, ground(Uint8Array), objects[], warps[], spawns{}, decals[], indoor, worldPos, parent, region
    this.cache = {};
    this.computeSolidity();
  }

  get pixelW() {
    return this.w * TILE;
  }

  get pixelH() {
    return this.h * TILE;
  }

  inBounds(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h;
  }

  groundAt(tx, ty) {
    return this.inBounds(tx, ty) ? this.ground[ty * this.w + tx] : T.VOID;
  }

  computeSolidity() {
    this.solid = new Uint8Array(this.w * this.h);
    for (let i = 0; i < this.w * this.h; i++) this.solid[i] = TILE_INFO[this.ground[i]]?.solid ? 1 : 0;
    // Bridges override water underneath.
    for (const o of this.objects) {
      if (!o.solid) continue;
      for (let y = 0; y < o.fh; y++) {
        for (let x = 0; x < o.fw; x++) {
          const tx = o.tx + x;
          const ty = o.ty + y;
          if (!this.inBounds(tx, ty)) continue;
          if (o.openings?.some((p) => p.x === tx && p.y === ty)) continue;
          this.solid[ty * this.w + tx] = 1;
        }
      }
    }
  }

  isSolid(tx, ty) {
    if (!this.inBounds(tx, ty)) return true;
    return this.solid[ty * this.w + tx] === 1;
  }

  spawn(name) {
    return this.spawns[name] || null;
  }

  /** Warp whose rect (in tiles) contains the pixel point. */
  warpAt(px, py) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    return this.warps.find((w) => tx >= w.x && tx < w.x + w.w && ty >= w.y && ty < w.y + w.h) || null;
  }
}
