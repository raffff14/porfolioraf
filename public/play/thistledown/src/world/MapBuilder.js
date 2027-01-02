import { TileMap } from './TileMap.js';
import { T } from './tiles.js';
import { OBJECT_TYPES, BUILDINGS } from './objects.js';
import { mulberry32, hashString, tileNoise } from '../core/util.js';



/**
 * Fluent helper for composing maps in code. Produces a TileMap (pure data).
 * All coordinates are in tiles.
 */
export class MapBuilder {
  constructor(id, w, h, fill = T.GRASS, opts = {}) {
    this.id = id;
    this.w = w;
    this.h = h;
    this.ground = new Uint8Array(w * h).fill(fill);
    this.objects = [];
    this.warps = [];
    this.spawns = {};
    this.decals = [];
    this.reserved = new Uint8Array(w * h);
    this.occ = new Int32Array(w * h).fill(-1); // object index occupying each tile
    this.opts = opts;
    this.rng = mulberry32(opts.seed ?? hashString(id));
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  set(x, y, t) {
    if (this.inBounds(x, y)) this.ground[y * this.w + x] = t;
    return this;
  }

  get(x, y) {
    return this.inBounds(x, y) ? this.ground[y * this.w + x] : T.VOID;
  }

  rect(x, y, w, h, t) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, t);
    return this;
  }

  ellipse(cx, cy, rx, ry, t) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, t);
      }
    }
    return this;
  }

  /** Axis-aligned path through points, `width` tiles wide (extends right/down from the line). */
  path(points, width, t) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const minX = Math.min(x0, x1);
      const minY = Math.min(y0, y1);
      this.rect(minX, minY, Math.abs(x1 - x0) + width, Math.abs(y1 - y0) + width, t);
    }
    return this;
  }

  /**
   * Road redesign: bend one straight leg of an existing `path` into a gentle curve. Call it after every object is
   * placed: it only repaints ground (never moves, adds or removes objects, never touches this.rng), so object ids and
   * older saves are unaffected. The leg stays put at both ends, at every `pins` coordinate (along the leg) and wherever
   * the curve would run into an object; `links` ([x, y, dir]) are side paths re-laid until they meet the new road.
   * opts: { amp (tiles), waves, phase (radians), ease (tiles to straighten near a pin), pins, links, swell, t, grass,
   *   clear: object types the trail may clear out of its way (plain scatter only: no interaction, no story flag),
   *   curve: [[s, offset], ...] hand-drawn shape instead of the sine (s = coordinate along the leg; eased between
   *   points, still straightened at pins and wherever it would hit something) }
   */
  bend(from, to, width, opts = {}) {
    const { amp = 1.5, waves = 1, phase = 0, ease = 3, swell = 0, t = T.DIRT } = opts;
    const GREEN = [T.GRASS, T.DEEP_GRASS];
    const horiz = from[1] === to[1];
    const s0 = horiz ? Math.min(from[0], to[0]) : Math.min(from[1], to[1]);
    const s1 = (horiz ? Math.max(from[0], to[0]) : Math.max(from[1], to[1])) + width - 1;
    const c0 = horiz ? from[1] : from[0];
    const at = (s, c) => (horiz ? [s, c] : [c, s]);
    const k = (x, y) => y * this.w + x;
    const clearable = (i) => {
      const o = this.objects[this.occ[i]];
      return !!(o && opts.clear?.includes(o.type) && !o.interact && !o.flagOn && !o.flagOff);
    };
    const free = (x, y) => this.inBounds(x, y) && (this.occ[k(x, y)] === -1 || clearable(k(x, y))) && (this.get(x, y) === t || GREEN.includes(this.get(x, y)));
    const seed = hashString(`${this.id}:${s0},${c0}`);
    const wobble = (s) => Math.sin(s * 0.9 + seed * 1e-3) * 0.5 + Math.sin(s * 0.37 + seed * 7e-4) * 0.5; // smooth, no rng
    const pins = [s0, s1, ...(opts.pins || [])];
    const smooth = (u) => u * u * (3 - 2 * u);
    const pts = opts.curve ? [...opts.curve].sort((a, b) => a[0] - b[0]) : null;
    const shape = (s) => {
      if (!pts) return amp * Math.sin((2 * Math.PI * waves * (s - s0)) / Math.max(1, s1 - s0) + phase);
      if (s <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) {
        const [sa, va] = pts[i - 1];
        const [sb, vb] = pts[i];
        if (s <= sb) return va + (vb - va) * smooth((s - sa) / Math.max(1, sb - sa));
      }
      return pts[pts.length - 1][1];
    };
    const offsets = () => {
      const out = new Map();
      for (let s = s0; s <= s1; s++) {
        let env = 1;
        for (const p of pins) env = Math.min(env, smooth(Math.min(1, Math.abs(s - p) / ease)));
        out.set(s, Math.round(env * shape(s)));
      }
      return out;
    };
    let off = offsets();
    let road = new Set();
    for (let tries = 0; tries < 12; tries++) {
      road = new Set();
      const blocked = [];
      for (let s = s0; s <= s1; s++) {
        const o = off.get(s);
        let ok = true;
        const band = [];
        for (let c = c0 + o; c < c0 + o + width; c++) band.push(at(s, c));
        // width-1 roads keep a side-by-side step where the curve shifts, so they stay walkable
        const prev = off.get(s - 1);
        if (width === 1 && prev != null && prev !== o) band.push(at(s, c0 + prev));
        // a step wider than the road (steep hand-drawn curves) is filled in, so it never breaks in two
        if (prev != null && Math.abs(o - prev) > Math.max(1, width - 1)) {
          for (let c = c0 + Math.min(o, prev) + width - 1; c <= c0 + Math.max(o, prev); c++) band.push(at(s, c));
        }
        for (const [x, y] of band) if (!free(x, y)) ok = false;
        if (!ok) blocked.push(s);
        for (const [x, y] of band) road.add(k(x, y));
      }
      if (!blocked.length) break;
      pins.push(...blocked);
      off = offsets();
    }
    // side paths: walk from their end until they meet the new road (a blocked side path pins the road there)
    const linkTiles = new Set();
    for (const [lx, ly, dir] of opts.links || []) {
      const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
      let x = lx;
      let y = ly;
      for (let n = 0; n < 8 && !road.has(k(x, y)); n++, x += dx, y += dy) if (free(x, y)) linkTiles.add(k(x, y));
    }
    // a little irregular width on one side
    if (swell) {
      for (let s = s0 + 1; s < s1; s++) {
        if (wobble(s) < 1 - swell) continue;
        const o = off.get(s);
        const side = wobble(s + 40) > 0 ? c0 + o + width : c0 + o - 1;
        const [x, y] = at(s, side);
        if (free(x, y) && !this.reserved[k(x, y)]) road.add(k(x, y));
      }
    }
    // the old straight band gives way to grass wherever the new road and its side paths don't cover it. Reserved
    // tiles keep their road, unless opts.loose: then only warps, spawns and door fronts do (a "keep the trail
    // clear" reservation would otherwise leave the old straight band lying beside the new curve).
    const anchored = new Set();
    if (opts.loose) {
      for (const w of this.warps) for (let y = w.y; y < w.y + w.h; y++) for (let x = w.x; x < w.x + w.w; x++) anchored.add(k(x, y));
      for (const sp of Object.values(this.spawns)) anchored.add(k(sp.x, sp.y));
      for (const o of this.objects) if (o.data?.door) for (let dx = -1; dx <= 1; dx++) for (let dy = 1; dy <= 2; dy++) anchored.add(k(o.data.door.x + dx, o.data.door.y + dy));
    }
    const keepsRoad = (i) => (opts.loose ? anchored.has(i) : this.reserved[i]);
    for (let s = s0; s <= s1; s++) {
      for (let c = c0; c < c0 + width; c++) {
        const [x, y] = at(s, c);
        const i = k(x, y);
        if (!this.inBounds(x, y) || road.has(i) || linkTiles.has(i) || keepsRoad(i) || this.get(x, y) !== t) continue;
        // grass of whichever shade grows beside the old band (forest floor stays dark, a clearing light)
        let deep = 0;
        let light = 0;
        for (let ds = -1; ds <= 1; ds++) {
          for (const cc of [c0 - 2, c0 - 1, c0 + width, c0 + width + 1]) {
            const g = this.get(...at(s + ds, cc));
            if (g === T.DEEP_GRASS) deep++;
            else if (g === T.GRASS) light++;
          }
        }
        this.ground[i] = opts.grass ?? (deep > light ? T.DEEP_GRASS : T.GRASS);
      }
    }
    // trees and scrub the trail now runs through are cleared (by footprint; nothing else moves)
    const gone = new Set();
    for (const i of [...road, ...linkTiles]) if (this.occ[i] !== -1 && clearable(i)) gone.add(this.objects[this.occ[i]]);
    if (gone.size) {
      this.objects = this.objects.filter((o) => !gone.has(o));
      this.occ.fill(-1);
      this.objects.forEach((o, idx) => {
        for (let j = o.ty; j < o.ty + o.fh; j++) for (let i = o.tx; i < o.tx + o.fw; i++) if (this.inBounds(i, j)) this.occ[j * this.w + i] = idx;
      });
    }
    for (const i of [...road, ...linkTiles]) if (GREEN.includes(this.ground[i]) && this.occ[i] === -1) this.ground[i] = t;
    this.clearDecalsOn(t);
    return this;
  }

  /** Road redesign: round off a corner or a junction with a small disc of road on free grass (ground only). */
  flare(cx, cy, r = 1.6, t = T.DIRT) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (!this.inBounds(x, y) || (x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        const i = y * this.w + x;
        if (this.occ[i] === -1 && [T.GRASS, T.DEEP_GRASS].includes(this.ground[i])) this.ground[i] = t;
      }
    }
    this.clearDecalsOn(t);
    return this;
  }

  /** No flowers or clover left painted on a road. */
  clearDecalsOn(t) {
    this.decals = this.decals.filter((d) => this.get(d.x, d.y) !== t || d.kind === 'pebbles');
  }

  /** Natural look: smooth deterministic noise in [0,1) over tile coords (no rng), `scale` tiles per cell. */
  noise(x, y, scale = 4, salt = 0) {
    const fx = x / scale;
    const fy = y / scale;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const u = fx - ix;
    const v = fy - iy;
    const s = (hashString(this.id) ^ salt) | 0;
    const h = (a, b) => tileNoise(a, b, s);
    const su = u * u * (3 - 2 * u);
    const sv = v * v * (3 - 2 * v);
    const top = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * su;
    const bot = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * su;
    return top + (bot - top) * sv;
  }

  /**
   * Natural look: the border between ground `t` and `into` wanders instead of running along a ruler line. Each pass
   * moves border tiles one step either way, in smooth noise-driven clumps. Ground only, run last, no rng. Tiles
   * under objects change only when opts.underObjects (fine for grass shades); reserved tiles and spawns never change.
   * opts: { area {x,y,w,h}, passes, grow (0-1, how far t spreads), shrink (0-1, how far it recedes), scale, salt,
   *   underObjects, keep(x, y) => true to leave a tile alone, tidy (default true) }
   * Controlled, not random: the per-tile jitter is small, and a last tidy pass folds back one-tile spurs and fills
   * one-tile notches (a tile with three or four sides on the other ground), so the border reads as gentle bays and
   * headlands rather than a saw edge.
   */
  roughen(t, into, opts = {}) {
    const { passes = 2, grow = 0.45, shrink = 0.35, scale = 3, salt = 0, underObjects = false, tidy = true } = opts;
    const a = opts.area || { x: 0, y: 0, w: this.w, h: this.h };
    const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const movable = (x, y, i) => !this.reserved[i] && (underObjects || this.occ[i] === -1) && !opts.keep?.(x, y);
    for (let p = 0; p < passes; p++) {
      const flips = [];
      for (let y = a.y; y < a.y + a.h; y++) {
        for (let x = a.x; x < a.x + a.w; x++) {
          if (!this.inBounds(x, y)) continue;
          const i = y * this.w + x;
          const g = this.ground[i];
          if (g !== t && g !== into) continue;
          const other = g === t ? into : t;
          if (!N4.some(([dx, dy]) => this.get(x + dx, y + dy) === other)) continue;
          if (!movable(x, y, i)) continue;
          const n = this.noise(x, y, scale, salt + p * 7919);
          const jitter = tileNoise(x, y, salt + 131 + p) * 0.06;
          if (g === into && n + jitter > 1.03 - grow) flips.push([i, t]);
          else if (g === t && n - jitter < shrink - 0.03) flips.push([i, into]);
        }
      }
      for (const [i, v] of flips) this.ground[i] = v;
    }
    if (tidy) {
      const flips = [];
      for (let y = a.y; y < a.y + a.h; y++) {
        for (let x = a.x; x < a.x + a.w; x++) {
          if (!this.inBounds(x, y)) continue;
          const i = y * this.w + x;
          const g = this.ground[i];
          if (g !== t && g !== into) continue;
          const other = g === t ? into : t;
          if (N4.filter(([dx, dy]) => this.get(x + dx, y + dy) === other).length >= 3 && movable(x, y, i)) flips.push([i, other]);
        }
      }
      for (const [i, v] of flips) this.ground[i] = v;
    }
    // flowers, clover and mushrooms only stay where there is still grass
    const GROWS = ['flower', 'clover', 'mushrooms'];
    this.decals = this.decals.filter((d) => !GROWS.includes(d.kind) || [T.GRASS, T.DEEP_GRASS].includes(this.get(d.x, d.y)));
    return this;
  }

  /**
   * Natural look: a ragged forest edge. Soft, optional trees and bushes stand at noise-driven depths just inside the
   * map's edge band (`from`..`from + reach` tiles from the edge), so the tree line stops reading as a ruler line.
   * Fixed positions from noise (no rng), added last; 'soft' so an older save's own things win. Never on paths,
   * reserved tiles, within `margin` of a spawn, warp or door, or where opts.keep(x, y) says so; never boxes a
   * tile in (every new tree keeps its four neighbours free of other trees).
   * opts: { from, reach, density, mix: { type: weight }, sides: ['n','s','w','e'], salt, margin, keep }
   */
  fringe(opts = {}) {
    const { from = 3, reach = 3, density = 0.5, salt = 0, margin = 3 } = opts;
    const sides = opts.sides || ['n', 's', 'w', 'e'];
    const mix = Object.entries(opts.mix || { tree_oak: 0.4, tree_pine: 0.3, tree_birch: 0.15, bush: 0.15 });
    const GREEN = [T.GRASS, T.DEEP_GRASS];
    const near = new Set();
    const mark = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) near.add(`${x},${y}`); };
    for (const s of Object.values(this.spawns)) mark(s.x - margin, s.y - margin, s.x + margin, s.y + margin);
    for (const w of this.warps) mark(w.x - margin, w.y - margin, w.x + w.w - 1 + margin, w.y + w.h - 1 + margin);
    for (const o of this.objects) if (o.data?.door) mark(o.data.door.x - margin, o.data.door.y - 1, o.data.door.x + margin, o.data.door.y + margin);
    const blocks = (x, y) => this.inBounds(x, y) && this.occ[y * this.w + x] !== -1 && this.objects[this.occ[y * this.w + x]].solid;
    const added = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const d = { n: y, s: this.h - 1 - y, w: x, e: this.w - 1 - x };
        const side = sides.filter((k) => d[k] >= from && d[k] < from + reach).sort((p, q) => d[p] - d[q])[0];
        if (!side) continue;
        if (sides.some((k) => d[k] < from)) continue; // corners already belong to another side's band
        const depth = (d[side] - from) / reach; // 0 at the band, 1 at the inner limit
        const n = this.noise(x, y, 3.5, salt + 17);
        if (n * (1 - depth * 0.8) < 1 - density || tileNoise(x, y, salt + 29) < 0.35) continue;
        const i = y * this.w + x;
        if (this.occ[i] !== -1 || this.reserved[i] || !GREEN.includes(this.ground[i]) || near.has(`${x},${y}`) || opts.keep?.(x, y)) continue;
        if (blocks(x - 1, y) + blocks(x + 1, y) + blocks(x, y - 1) + blocks(x, y + 1) > 1) continue; // never box a tile in
        if (added.some((o) => Math.abs(o.tx - x) + Math.abs(o.ty - y) === 1)) continue;
        let r = tileNoise(x, y, salt + 43);
        let type = mix[0][0];
        for (const [k, wt] of mix) {
          if (r < wt) { type = k; break; }
          r -= wt;
        }
        const obj = this.add(type, x, y, { variant: Math.floor(tileNoise(x, y, salt + 59) * 6) % (type === 'bush' ? 3 : 6), soft: true, optional: true });
        if (obj) added.push(obj);
      }
    }
    return added;
  }

  reserve(x, y, w = 1, h = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.inBounds(i, j)) this.reserved[j * this.w + i] = 1;
    return this;
  }

  isFree(x, y, w = 1, h = 1) {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (!this.inBounds(i, j)) return false;
        if (this.occ[j * this.w + i] !== -1) return false;
      }
    }
    return true;
  }

  /** M6: true when every occupied tile in the rect holds an object that never coexists with this one (opposite flags). */
  flagSwap(x, y, w, h, opts) {
    const f = opts.flagOn || opts.flagOff;
    if (!f) return false;
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (!this.inBounds(i, j)) return false;
        const k = this.occ[j * this.w + i];
        if (k === -1) continue;
        const o = this.objects[k];
        const opposite = (opts.flagOn && o.flagOff === opts.flagOn) || (opts.flagOff && o.flagOn === opts.flagOff);
        if (!opposite) return false;
      }
    }
    return true;
  }

  /** Place an object. opts: { variant, interact, fw, fh, solid, name, data, flagOn, flagOff, soft, optional } */
  add(type, x, y, opts = {}) {
    const def = OBJECT_TYPES[type];
    if (!def) throw new Error(`Unknown object type "${type}"`);
    const fw = opts.fw ?? def.fw;
    const fh = opts.fh ?? def.fh;
    if (!this.isFree(x, y, fw, fh) && !this.flagSwap(x, y, fw, fh, opts)) {
      if (opts.optional) return null;
      throw new Error(`${this.id}: ${type} at ${x},${y} overlaps another object or the map edge`);
    }
    const obj = {
      id: `${this.id}:${type}:${x},${y}`, // stable across loads (used for per-object save state)
      type,
      tx: x,
      ty: y,
      fw,
      fh,
      solid: opts.solid ?? def.solid,
      variant: opts.variant ?? 0,
      interact: opts.interact || null,
      name: opts.name || null,
      data: opts.data || {},
      openings: opts.openings || null,
      fadeBehind: def.fadeBehind || false,
      interactArea: opts.interactArea || null,
    };
    // M6: objects that exist only while a world flag is set (flagOn) or until it is set (flagOff)
    if (opts.flagOn) obj.flagOn = opts.flagOn;
    if (opts.flagOff) obj.flagOff = opts.flagOff;
    // Village redesign: dressing added to an existing map gives way to whatever a save already has there
    // (placed objects, tilled soil): MapState.apply / World.getMap drop it instead of hiding the player's things.
    if (opts.soft) obj.soft = true;
    const idx = this.objects.length;
    this.objects.push(obj);
    for (let j = y; j < y + fh; j++) for (let i = x; i < x + fw; i++) this.occ[j * this.w + i] = idx;
    return obj;
  }

  /**
   * Remove every object whose footprint touches the rect (no RNG use, so later placement is unaffected).
   * Used to open new exits in existing maps without reshuffling their scatter.
   */
  removeIn(x, y, w, h) {
    const hit = (o) => o.tx < x + w && o.tx + o.fw > x && o.ty < y + h && o.ty + o.fh > y;
    const keep = this.objects.filter((o) => !hit(o));
    if (keep.length === this.objects.length) return this;
    this.objects = keep;
    this.occ.fill(-1);
    keep.forEach((o, idx) => {
      for (let j = o.ty; j < o.ty + o.fh; j++) for (let i = o.tx; i < o.tx + o.fw; i++) if (this.inBounds(i, j)) this.occ[j * this.w + i] = idx;
    });
    return this;
  }

  /**
   * Place a building. opts: { to: mapId, spawn: 'entrance', locked: text[], key: spawn-name suffix }
   * Creates the door warp (enter by walking up into the door) and a spawn just outside the door.
   */
  building(variant, x, y, opts = {}) {
    const b = BUILDINGS[variant];
    if (!b) throw new Error(`Unknown building "${variant}"`);
    const doorX = x + b.door;
    const doorY = y + b.h - 1;
    const key = opts.key || variant;
    const enterable = !!opts.to;
    const obj = this.add('building', x, y, {
      fw: b.w,
      fh: b.h,
      variant,
      name: opts.name || b.name,
      openings: enterable ? [{ x: doorX, y: doorY }] : null,
      interactArea: { x: doorX, y: doorY, w: 1, h: 1 },
      interact: enterable
        ? { kind: 'enter', to: opts.to, spawn: opts.spawn || 'entrance', label: 'Enter' }
        : { kind: 'text', label: 'Knock', lines: opts.locked || ['The door is locked.'] },
      data: { door: { x: doorX, y: doorY } },
    });
    if (enterable) this.warp(doorX, doorY, 1, 1, opts.to, opts.spawn || 'entrance', 'up');
    this.spawn(`door_${key}`, doorX, doorY + 1, 'down');
    this.reserve(doorX - 1, doorY + 1, 3, 2);
    return obj;
  }

  warp(x, y, w, h, to, spawn, dir = null) {
    this.warps.push({ x, y, w, h, to, spawn, dir });
    this.reserve(x, y, w, h);
    return this;
  }

  spawn(name, x, y, dir = 'down') {
    this.spawns[name] = { x, y, dir };
    this.reserve(x, y);
    return this;
  }

  decal(kind, x, y, opts = {}) {
    this.decals.push({ kind, x, y, ...opts });
    return this;
  }

  /** Fence line between two points (axis-aligned). gaps: array of [x,y] left open. */
  fence(x0, y0, x1, y1, gaps = []) {
    const dx = Math.sign(x1 - x0);
    const dy = Math.sign(y1 - y0);
    let x = x0;
    let y = y0;
    for (;;) {
      if (!gaps.some(([gx, gy]) => gx === x && gy === y)) this.add('fence', x, y, { optional: true });
      if (x === x1 && y === y1) break;
      x += dx;
      y += dy;
    }
    return this;
  }

  /**
   * Random placement of `type` on allowed ground, avoiding objects, reserved tiles and a margin.
   * opts: { on: [tile types], variants: n, clearance: tiles of free space around, interact }
   */
  scatter(type, count, area, opts = {}) {
    const on = opts.on || [T.GRASS];
    const def = OBJECT_TYPES[type];
    const fw = def.fw;
    const fh = def.fh;
    const clear = opts.clearance ?? 0;
    let placed = 0;
    for (let tries = 0; tries < count * 40 && placed < count; tries++) {
      const x = area.x + Math.floor(this.rng() * (area.w - fw + 1));
      const y = area.y + Math.floor(this.rng() * (area.h - fh + 1));
      if (!this.canPlaceAt(x - clear, y - clear, fw + clear * 2, fh + clear * 2, on, true)) continue;
      if (!this.canPlaceAt(x, y, fw, fh, on, false)) continue;
      this.add(type, x, y, { variant: opts.variants ? Math.floor(this.rng() * opts.variants) : 0, interact: opts.interact });
      placed++;
    }
    return placed;
  }

  canPlaceAt(x, y, w, h, on, lenientEdges) {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (!this.inBounds(i, j)) {
          if (lenientEdges) continue;
          return false;
        }
        const k = j * this.w + i;
        if (this.occ[k] !== -1 || this.reserved[k]) return false;
        if (!on.includes(this.ground[k])) return false;
      }
    }
    return true;
  }

  /** Decorative flowers/tufts on grass (non-solid, baked into the ground layer). */
  sprinkle(kind, count, area, on = [T.GRASS]) {
    for (let i = 0; i < count; i++) {
      const x = area.x + Math.floor(this.rng() * area.w);
      const y = area.y + Math.floor(this.rng() * area.h);
      if (!on.includes(this.get(x, y)) || this.occ[y * this.w + x] !== -1) continue;
      this.decal(kind, x, y, { variant: Math.floor(this.rng() * 4) });
    }
    return this;
  }

  build() {
    const o = this.opts;
    return new TileMap({
      id: this.id,
      name: o.name || this.id,
      w: this.w,
      h: this.h,
      ground: this.ground,
      objects: this.objects,
      warps: this.warps,
      spawns: this.spawns,
      decals: this.decals,
      indoor: !!o.indoor,
      worldPos: o.worldPos || null,
      parent: o.parent || null,
      region: o.region || o.name || this.id,
      floorStyle: o.floorStyle || null,
      wallStyle: o.wallStyle || null,
      farmArea: o.farmArea || null, // tiles where the hoe works and debris can be cleared
      // M4: what you fish in ('pond' | 'river' | 'lake'), per-area overrides, where animals roam and forage grows
      waterKind: o.waterKind || 'pond',
      waterZones: o.waterZones || [],
      animalArea: o.animalArea || null,
      forageAreas: o.forageAreas || [],
    });
  }
}
