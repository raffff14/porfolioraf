// Phase 3 crops: fruit tree growth and crop crosses. Pure logic (data/orchard.js holds the numbers).
import { mulberry32, hashString } from '../core/util.js';
import { FRUIT_TREES, TREE_SIZES, TREE_DAYS, TREE_MAX_FRUIT, CROSSES, CROSS_CHANCE, CROSS_LUCK } from '../data/orchard.js';

const whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);

/** Safe tree data from anything (an old, odd or empty save entry). An unknown kind becomes an apple tree. */
export function cleanTree(d) {
  const src = d && typeof d === 'object' ? d : {};
  const age = whole(src.age, 1e6);
  return { ...src, kind: Object.hasOwn(FRUIT_TREES, src.kind) ? src.kind : 'coppercoat_apple', age, fruit: age >= TREE_DAYS ? whole(src.fruit, TREE_MAX_FRUIT) : 0 };
}

/** 0..3: which of the 4 visible sizes a tree of this age has. */
export function treeSize(age) {
  let s = 0;
  while (s < TREE_SIZES.length - 1 && age >= TREE_SIZES[s + 1]) s++;
  return s;
}
export const isGrown = (d) => d.age >= TREE_DAYS;

/** One night: a day older; a grown tree in its season hangs one more fruit. → true if the look changed. */
export function growTree(d, seasonKey) {
  const size = treeSize(d.age);
  const fruit = d.fruit;
  d.age += 1;
  if (isGrown(d) && FRUIT_TREES[d.kind].season === seasonKey) d.fruit = Math.min(TREE_MAX_FRUIT, d.fruit + 1);
  return treeSize(d.age) !== size || d.fruit !== fruit;
}

const PAIRS = new Map();
for (const [id, c] of Object.entries(CROSSES)) {
  PAIRS.set(c.parents.join('+'), id);
  PAIRS.set(c.parents.slice().reverse().join('+'), id);
}
/** The cross two crops make, or null. */
export const crossOf = (a, b) => PAIRS.get(`${a}+${b}`) || null;

/** Chance per pair and night, nudged by the day's luck score (-2..2). */
export const crossChance = (luckScore = 0) => CROSS_CHANCE * (1 + CROSS_LUCK * luckScore);

/**
 * Overnight crosses among one map's soil list ([{ x, y, soil }]). Mutates the crop that turned.
 * A plant pairs with one neighbour a night, so a packed field never rolls more than once per two plants: leaving
 * ripe crops standing in hope of a cross always earns less than picking and planting again.
 * → [{ id, x, y }]
 */
export function rollCrosses(list, { seed, day, mapId = 'farm', luck = 0 }) {
  const rng = mulberry32(hashString(`crosses|${seed}|${day}|${mapId}`));
  const chance = crossChance(luck);
  const ripe = new Map();
  for (const e of list) {
    const c = e.soil.crop;
    if (c?.ready && !c.dead && !c.cross) ripe.set(`${e.x},${e.y}`, e);
  }
  const used = new Set();
  const out = [];
  for (const a of [...ripe.values()].sort((p, q) => p.y - q.y || p.x - q.x)) {
    if (used.has(a)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const b = ripe.get(`${a.x + dx},${a.y + dy}`);
      const id = b && !used.has(b) && crossOf(a.soil.crop.id, b.soil.crop.id);
      if (!id) continue;
      used.add(a).add(b);
      const hit = rng() < chance;
      const t = rng() < 0.5 ? a : b;
      if (hit) {
        t.soil.crop.cross = id;
        out.push({ id, x: t.x, y: t.y });
      }
      break;
    }
  }
  return out;
}
