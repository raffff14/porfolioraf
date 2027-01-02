// A* on a map's walkability grid (4-way), plus routes across maps through warps. Pure logic:
// a "map" here is anything with { id, w, h, isSolid(tx, ty), warps[], spawns{} } (TileMap fits).

/** Binary min-heap keyed by f. */
class Heap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(node, f) {
    const a = this.a;
    a.push({ node, f });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top.node;
  }
}

/** Tiles an NPC may stand on: not solid, or a warp tile (doors). */
export function walkable(map, x, y) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  if (!map.isSolid(x, y)) return true;
  return map.warps.some((w) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h);
}

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * Shortest 4-way path from `from` to `to` (tile coords). Returns [{x, y}, …] including both ends,
 * or null. Ties prefer going straight (fewer turns look more natural).
 */
export function findPath(map, from, to, { maxNodes = 20000 } = {}) {
  if (!walkable(map, to.x, to.y) || !walkable(map, from.x, from.y)) return null;
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const W = map.w;
  const key = (x, y) => y * W + x;
  const g = new Map();
  const came = new Map();
  const dirOf = new Map();
  const open = new Heap();
  const h = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);
  const start = key(from.x, from.y);
  g.set(start, 0);
  open.push(start, h(from.x, from.y));
  let seen = 0;
  const closed = new Set();
  while (open.size) {
    const cur = open.pop();
    if (closed.has(cur)) continue;
    closed.add(cur);
    if (++seen > maxNodes) return null;
    const cx = cur % W;
    const cy = (cur - cx) / W;
    if (cx === to.x && cy === to.y) {
      const out = [];
      let k = cur;
      while (k !== undefined) {
        const x = k % W;
        out.push({ x, y: (k - x) / W });
        k = came.get(k);
      }
      return out.reverse();
    }
    const gc = g.get(cur);
    const dPrev = dirOf.get(cur);
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (!walkable(map, nx, ny)) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      const turn = dPrev !== undefined && dPrev !== d ? 0.001 : 0;
      const ng = gc + 1 + turn;
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        came.set(nk, cur);
        dirOf.set(nk, d);
        open.push(nk, ng + h(nx, ny));
      }
    }
  }
  return null;
}

/** Map-to-map hops: BFS over warps. Returns [{ from: mapId, warp }] or null. */
export function mapHops(getMap, fromId, toId, mapIds) {
  if (fromId === toId) return [];
  const prev = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length) {
    const id = queue.shift();
    const map = getMap(id);
    for (const w of map.warps) {
      if (prev.has(w.to) || (mapIds && !mapIds.includes(w.to))) continue;
      prev.set(w.to, { from: id, warp: w });
      if (w.to === toId) {
        const hops = [];
        let k = toId;
        while (prev.get(k)) {
          hops.unshift(prev.get(k));
          k = prev.get(k).from;
        }
        return hops;
      }
      queue.push(w.to);
    }
  }
  return null;
}

/**
 * Route between tiles on possibly different maps. Returns a flat list of steps
 * [{ map, x, y }, …] (a map change is two consecutive steps on different maps), or null.
 */
export function route(getMap, from, to, opts = {}) {
  const hops = mapHops(getMap, from.map, to.map, opts.mapIds);
  if (!hops) return null;
  const steps = [];
  let cur = { map: from.map, x: from.x, y: from.y };
  for (const hop of hops) {
    const map = getMap(cur.map);
    const w = hop.warp;
    // nearest walkable tile of the warp rect
    let best = null;
    for (let y = w.y; y < w.y + w.h; y++) {
      for (let x = w.x; x < w.x + w.w; x++) {
        if (!walkable(map, x, y)) continue;
        const d = Math.abs(x - cur.x) + Math.abs(y - cur.y);
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    if (!best) return null;
    const p = findPath(map, cur, best);
    if (!p) return null;
    for (const s of p) steps.push({ map: cur.map, x: s.x, y: s.y });
    const next = getMap(w.to);
    const sp = next.spawns[w.spawn] || Object.values(next.spawns)[0];
    if (!sp) return null;
    cur = { map: w.to, x: sp.x, y: sp.y };
  }
  const p = findPath(getMap(cur.map), cur, to);
  if (!p) return null;
  for (const s of p) steps.push({ map: cur.map, x: s.x, y: s.y });
  return steps;
}
