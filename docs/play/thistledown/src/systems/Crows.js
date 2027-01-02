// Phase 3: crows and scarecrows. Pure logic (data/orchard.js CROWS holds the numbers).
import { mulberry32, hashString } from '../core/util.js';
import { CROWS } from '../data/orchard.js';

/** Is a tile within reach of any scarecrow? The reach is a square: `CROWS.reach` tiles every way. */
export const isGuarded = (x, y, scarecrows) => scarecrows.some((s) => Math.abs(s.x - x) <= CROWS.reach && Math.abs(s.y - y) <= CROWS.reach);

/** The most crops crows can take in a night with this many living and unguarded crops. */
export const crowLimit = (living, unguarded) => (living > CROWS.minCrops ? Math.min(CROWS.maxPerNight, Math.floor(unguarded / CROWS.perCrops)) : 0);

/**
 * One night. soil: [{ x, y, soil }] of the farm; day: World.dayIndex() of the new morning; seasons: [last night's, today's];
 * warned: has this farm had its first warning? → { warn, eat: [{ x, y, id }], perch: [{ x, y }], unguarded }
 * The first visit only warns. A cross (a rare find) is never eaten.
 */
export function crowNight({ soil, scarecrows = [], seed, day, seasons = [], warned = false }) {
  const none = { warn: false, eat: [], perch: [], unguarded: 0 };
  if (day - 1 <= CROWS.graceDays || seasons.includes('winter')) return none;
  const living = soil.filter((e) => e.soil.crop && !e.soil.crop.dead);
  const open = living.filter((e) => !isGuarded(e.x, e.y, scarecrows)).sort((a, b) => a.y - b.y || a.x - b.x);
  const max = crowLimit(living.length, open.length);
  if (!max) return { ...none, unguarded: open.length };
  const rng = mulberry32(hashString(`crows|${seed}|${day}`));
  const pick = (pool) => pool.splice(Math.floor(rng() * pool.length), 1)[0];
  const at = ({ x, y }) => ({ x, y });
  if (!warned) {
    const pool = open.slice();
    return { warn: true, eat: [], perch: Array.from({ length: CROWS.visitors }, () => at(pick(pool))), unguarded: open.length };
  }
  const pool = open.filter((e) => !e.soil.crop.cross);
  const eat = [];
  for (let i = 0; i < max && pool.length; i++) {
    if (rng() >= CROWS.chance) continue;
    const e = pick(pool);
    eat.push({ ...at(e), id: e.soil.crop.id });
  }
  return { warn: false, eat, perch: eat.slice(0, CROWS.visitors).map(at), unguarded: open.length };
}
