// The Deepdelve (M5): one procedural mine floor. World builds a floor on demand with its own seeded rng (e.g. from
// the save seed, the floor and the day), so the same floor is the same all day and different tomorrow.
// Not registered in MAP_DEFS: the map id is always 'mine' and only the current floor exists.
//
//   normal floors   cellular-automaton cave (largest region kept), rocks, ore and gem nodes, crates, decoration;
//                   one rock hides the ladder down (data.ladder); map.monsterSpots for World to spawn monsters on
//   floor % 5       a quiet cavern with the lift and an open ladder down (no monsters)
//   floor % 10      ...and a treasure chest
//   floor 60        the bottom: a wide crystal hall with a chest and the lift, no way further down
import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { bandFor, ORE_ODDS, GEMS, MINE_FLOORS, LIFT_EVERY, TREASURE_EVERY } from '../../data/mines.js';

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1)); // integer in [a, b]

function pickWeighted(rng, odds) {
  let r = rng() * Object.values(odds).reduce((s, v) => s + v, 0);
  for (const [k, v] of Object.entries(odds)) {
    if (r < v) return k;
    r -= v;
  }
  return Object.keys(odds)[0];
}

function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Cellular-automaton cave in a w×h grid (1 = floor). Border is always wall. */
function caveGrid(rng, w, h, fill = 0.55, steps = 5) {
  let g = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) g[y * w + x] = rng() < fill ? 1 : 0;
  for (let s = 0; s < steps; s++) {
    const n = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        let walls = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !g[(y + dy) * w + x + dx]) walls++;
        n[y * w + x] = walls >= 5 ? 0 : walls <= 3 ? 1 : g[y * w + x];
      }
    }
    g = n;
  }
  return g;
}

/** Keep only the largest 4-connected floor region. Returns its size. */
function keepLargest(g, w, h) {
  const label = new Int32Array(w * h).fill(-1);
  let best = -1;
  let bestSize = 0;
  let id = 0;
  for (let i = 0; i < w * h; i++) {
    if (!g[i] || label[i] !== -1) continue;
    let size = 0;
    const q = [i];
    label[i] = id;
    while (q.length) {
      const k = q.pop();
      size++;
      const x = k % w;
      const y = (k - x) / w;
      for (const [dx, dy] of DIRS4) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nk = ny * w + nx;
        if (g[nk] && label[nk] === -1) {
          label[nk] = id;
          q.push(nk);
        }
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = id;
    }
    id++;
  }
  for (let i = 0; i < w * h; i++) if (label[i] !== best) g[i] = 0;
  return bestSize;
}

/**
 * Placement over a MapBuilder whose ground is CAVE_FLOOR / CAVE_WALL. Solid objects may only go where the open
 * floor stays one connected piece, so every object can be walked up to.
 */
class Placer {
  constructor(b, rng, spawn) {
    this.b = b;
    this.rng = rng;
    this.spawn = spawn;
  }

  floor(x, y) {
    return this.b.get(x, y) === T.CAVE_FLOOR;
  }

  open(x, y) {
    const b = this.b;
    return this.floor(x, y) && b.occ[y * b.w + x] === -1;
  }

  /** Open floor reachable from the spawn (objects that aren't solid count as open). */
  reach() {
    const b = this.b;
    const seen = new Uint8Array(b.w * b.h);
    const pass = (x, y) => {
      if (!this.floor(x, y)) return false;
      const o = b.occ[y * b.w + x];
      return o === -1 || !b.objects[o].solid;
    };
    const q = [[this.spawn.x, this.spawn.y]];
    seen[this.spawn.y * b.w + this.spawn.x] = 1;
    let n = 1;
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of DIRS4) {
        const nx = x + dx;
        const ny = y + dy;
        if (!b.inBounds(nx, ny) || seen[ny * b.w + nx] || !pass(nx, ny)) continue;
        seen[ny * b.w + nx] = 1;
        n++;
        q.push([nx, ny]);
      }
    }
    return { seen, n };
  }

  passableCount() {
    const b = this.b;
    let n = 0;
    for (let y = 0; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        if (!this.floor(x, y)) continue;
        const o = b.occ[y * b.w + x];
        if (o === -1 || !b.objects[o].solid) n++;
      }
    }
    return n;
  }

  /** Place a solid 1×1 object at (x, y) only if the open floor stays connected; otherwise undo. */
  trySolid(type, x, y, opts) {
    const b = this.b;
    if (!this.open(x, y) || b.reserved[y * b.w + x]) return null;
    // every solid object needs an open neighbour to be reachable
    if (!DIRS4.some(([dx, dy]) => this.open(x + dx, y + dy))) return null;
    const o = b.add(type, x, y, opts);
    // ...and must not take the last open neighbour of an object already there
    const boxesIn = DIRS4.some(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      if (!b.inBounds(nx, ny)) return false;
      const k = b.occ[ny * b.w + nx];
      if (k === -1 || k === b.objects.length - 1 || !b.objects[k].solid) return false;
      return !DIRS4.some(([ex, ey]) => this.open(nx + ex, ny + ey));
    });
    if (boxesIn || this.reach().n !== this.passableCount()) {
      b.objects.pop();
      b.occ[y * b.w + x] = -1;
      return null;
    }
    return o;
  }

  /** A random open, unreserved floor tile (optionally at least `minD` tiles from the spawn). */
  randomTile(minD = 0, near = null) {
    const b = this.b;
    for (let tries = 0; tries < 200; tries++) {
      let x;
      let y;
      if (near && this.rng() < 0.6) {
        const [dx, dy] = DIRS4[Math.floor(this.rng() * 4)];
        x = near.tx + dx;
        y = near.ty + dy;
      } else {
        x = ri(this.rng, 1, b.w - 2);
        y = ri(this.rng, 1, b.h - 2);
      }
      if (!this.open(x, y) || b.reserved[y * b.w + x]) continue;
      if (minD && Math.hypot(x - this.spawn.x, y - this.spawn.y) < minD) continue;
      return { x, y };
    }
    return null;
  }

  /** Place `count` solid objects; `cluster` (0..1) chance to grow next to the previous one. */
  scatter(type, count, make = () => ({}), { minD = 2, cluster = 0 } = {}) {
    const out = [];
    let last = null;
    for (let i = 0, tries = 0; i < count && tries < count * 25; tries++) {
      const t = this.randomTile(minD, cluster && last && this.rng() < cluster ? last : null);
      if (!t) continue;
      const o = this.trySolid(type, t.x, t.y, make(t));
      if (!o) continue;
      out.push(o);
      last = o;
      i++;
    }
    return out;
  }
}

function finish(b, floor, tier, extra = {}) {
  const map = b.build();
  map.mine = { floor, tier };
  map.dark = 0.82;
  map.breakAll = true;
  map.monsterSpots = extra.monsterSpots || [];
  return map;
}

/** Ladder up one tile above the spawn; the spawn stands just below it. */
function placeLadderUp(b, spawn) {
  b.add('ladder_up', spawn.x, spawn.y - 1, { interact: { kind: 'ladder_up', label: 'Climb up' } });
}

function opts(floor) {
  return { name: `Floor ${floor}`, region: 'Mines', indoor: true, floorStyle: null };
}

/** A normal floor: cave, rocks, ores, gems, crates, decoration, a hidden ladder, monster spots. */
function normalFloor(floor, rng, tier, luck = null) {
  let w;
  let h;
  let g;
  for (let attempt = 0; ; attempt++) {
    w = ri(rng, 36, 44);
    h = ri(rng, 28, 34);
    g = caveGrid(rng, w, h);
    const size = keepLargest(g, w, h);
    if (size >= w * h * 0.38 || attempt >= 12) break;
  }
  const b = new MapBuilder('mine', w, h, T.CAVE_WALL, opts(floor));
  for (let i = 0; i < w * h; i++) if (g[i]) b.ground[i] = T.CAVE_FLOOR;

  // spawn near the west or east end: a floor tile with floor above it (for the ladder up)
  const fromWest = rng() < 0.5;
  let spawn = null;
  const cols = [...Array(w).keys()];
  if (!fromWest) cols.reverse();
  for (const x of cols) {
    const ys = shuffle(rng, [...Array(h).keys()]);
    for (const y of ys) if (y >= 3 && y <= h - 3 && g[y * w + x] && g[(y - 1) * w + x]) { spawn = { x, y }; break; }
    if (spawn) break;
  }
  // open a small landing around the spawn (it touches the kept region, so everything stays connected)
  for (let y = spawn.y - 2; y <= spawn.y + 2; y++) for (let x = spawn.x - 2; x <= spawn.x + 2; x++) if (x >= 1 && y >= 1 && x < w - 1 && y < h - 1) b.set(x, y, T.CAVE_FLOOR);
  b.spawn('top', spawn.x, spawn.y, 'down');
  placeLadderUp(b, spawn);
  b.reserve(spawn.x - 2, spawn.y - 2, 5, 5);

  const p = new Placer(b, rng, spawn);
  // decoration first (unbreakable, so connectivity matters most for these)
  p.scatter('stalagmite', ri(rng, 3, 8), () => ({ variant: ri(rng, 0, 2) }), { minD: 4 });
  p.scatter('cave_crystal', ri(rng, 2, 5), () => ({ variant: ri(rng, 0, 2) }), { minD: 4 });
  // rocks in loose clusters
  const rocks = p.scatter('mine_rock', ri(rng, 25, 45), () => ({ variant: ri(rng, 0, 3) }), { minD: 3, cluster: 0.55 });
  p.scatter('ore_node', ri(rng, 4, 9), () => ({ data: { ore: pickWeighted(rng, ORE_ODDS[tier]) } }), { minD: 4, cluster: 0.3 });
  const gems = Object.keys(GEMS).filter((id) => GEMS[id].tiers.includes(tier));
  const gemNodes = p.scatter('gem_node', ri(rng, 0, 2), () => ({ data: { gem: gems[Math.floor(rng() * gems.length)] } }), { minD: 6 });
  p.scatter('mine_crate', ri(rng, 0, 3), () => ({ variant: ri(rng, 0, 1) }), { minD: 4 });

  // one rock hides the way down: ≥ 10 tiles from the spawn when possible, else the farthest
  const far = rocks.filter((o) => Math.hypot(o.tx - spawn.x, o.ty - spawn.y) >= 10);
  const hide = far.length
    ? far[Math.floor(rng() * far.length)]
    : rocks.reduce((a, o) => (!a || Math.hypot(o.tx - spawn.x, o.ty - spawn.y) > Math.hypot(a.tx - spawn.x, a.ty - spawn.y) ? o : a), null);
  if (hide) hide.data = { ...hide.data, ladder: true };

  // where monsters may appear: open, reachable floor ≥ 6 tiles from the spawn
  const { seen } = p.reach();
  const spots = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (seen[y * w + x] && p.open(x, y) && Math.hypot(x - spawn.x, y - spawn.y) >= 6) spots.push({ x, y });
    }
  }
  const monsterSpots = shuffle(rng, spots).slice(0, 24);
  // Phase 1 daily luck: rolled after everything else, so a neutral day builds exactly the same floor
  if (luck?.gemDull > 0 && gemNodes.length && rng() < luck.gemDull) {
    const o = gemNodes[Math.floor(rng() * gemNodes.length)];
    o.data = { ...o.data, gem: 'quartz' };
  }
  if (luck?.gemExtra > 0 && gems.length && rng() < luck.gemExtra) {
    p.scatter('gem_node', 1, () => ({ data: { gem: gems[Math.floor(rng() * gems.length)] } }), { minD: 6 });
  }
  return finish(b, floor, tier, { monsterSpots: monsterSpots.filter((t) => p.open(t.x, t.y)) });
}

/** A rest cavern: the lift, an open ladder down, a chest on every 10th floor; floor 60 is the crystal hall. */
function restFloor(floor, rng, tier) {
  const bottom = floor >= MINE_FLOORS;
  const w = bottom ? 48 : ri(rng, 24, 28);
  const h = bottom ? 30 : ri(rng, 18, 20);
  const b = new MapBuilder('mine', w, h, T.CAVE_WALL, opts(floor));
  // a rounded hall with ragged edges
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  b.ellipse(cx, cy, w / 2 - 2.2, h / 2 - 2.2, T.CAVE_FLOOR);
  for (let i = 0; i < w * 2; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.86 + rng() * 0.12;
    b.ellipse(cx + Math.cos(a) * (w / 2 - 2.2) * r, cy + Math.sin(a) * (h / 2 - 2.2) * r, 1.2, 1.2, T.CAVE_FLOOR);
  }
  for (let x = 0; x < w; x++) b.set(x, 0, T.CAVE_WALL).set(x, h - 1, T.CAVE_WALL);
  for (let y = 0; y < h; y++) b.set(0, y, T.CAVE_WALL).set(w - 1, y, T.CAVE_WALL);

  const spawn = { x: Math.round(cx) - (bottom ? 14 : 6), y: Math.round(cy) };
  b.rect(spawn.x - 1, spawn.y - 2, 3, 5, T.CAVE_FLOOR);
  b.spawn('top', spawn.x, spawn.y, 'down');
  placeLadderUp(b, spawn);
  b.add('lift', spawn.x + 2, spawn.y - 1, { interact: { kind: 'lift', label: 'Lift' } });
  b.reserve(spawn.x - 1, spawn.y - 1, 5, 3);

  if (floor % TREASURE_EVERY === 0) {
    const chest = { x: Math.round(cx), y: Math.round(cy) - 2 };
    b.add('mine_chest', chest.x, chest.y, { name: 'Old Chest', interact: { kind: 'mine_chest', label: 'Open' } });
    b.reserve(chest.x - 1, chest.y + 1, 3, 2);
  }
  if (!bottom) {
    const down = { x: Math.round(cx) + 6, y: Math.round(cy) + 1 };
    b.add('ladder_down', down.x, down.y, { interact: { kind: 'ladder_down', label: 'Go down' } });
    b.reserve(down.x - 1, down.y - 1, 3, 3);
  }

  const p = new Placer(b, rng, spawn);
  p.scatter('cave_crystal', bottom ? ri(rng, 14, 20) : ri(rng, 3, 6), () => ({ variant: ri(rng, 0, 2) }), { minD: 3 });
  p.scatter('stalagmite', bottom ? ri(rng, 4, 8) : ri(rng, 2, 5), () => ({ variant: ri(rng, 0, 2) }), { minD: 3 });
  return finish(b, floor, tier);
}

/**
 * Build floor `floor` (1..MINE_FLOORS) using only `rng` (a () => [0, 1) function).
 * `luck` (optional, Phase 1): the day's luck effects (data/luck.js fx: gemExtra, gemDull); null = unchanged.
 * Returns a TileMap with id 'mine', spawn 'top', plus map.mine { floor, tier }, map.dark, map.breakAll,
 * map.monsterSpots ([{ x, y }] tiles; empty on lift floors).
 */
export function mineFloor(floor, rng, luck = null) {
  const f = Math.max(1, Math.min(MINE_FLOORS, Math.floor(floor)));
  const tier = bandFor(f).tier;
  return f % LIFT_EVERY === 0 ? restFloor(f, rng, tier) : normalFloor(f, rng, tier, luck);
}
