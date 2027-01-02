// Phase 3 special mine floors. mineFloor() builds the ordinary floor first; this only swaps some of its rocks for
// something better (same tile, same footprint) and drops walk-over mushrooms on open floor, so everything that was
// reachable still is, and the rock that hides the way down is never touched. Ordinary floors never get here.
import { mulberry32, hashString } from '../../core/util.js';
import { GEMS, LIFT_EVERY, MINE_FLOORS } from '../../data/mines.js';
import { SPECIALS, SPECIAL_CHANCE, SPECIAL_FROM, DARK_ORE_ODDS } from '../../data/deep.js';

const KINDS = Object.keys(SPECIALS);
const between = (rng, [a, b]) => a + Math.floor(rng() * (b - a + 1));

export const specialRng = (seed, floor, day, salt = '') => mulberry32(hashString(`deep|${seed}|${floor}|${day}${salt}`));

/** Which special floor (if any) this is today: 'grove' | 'seam' | 'nest' | 'dark' | null. */
export function specialFor(seed, floor, day) {
  if (floor < SPECIAL_FROM || floor >= MINE_FLOORS || floor % LIFT_EVERY === 0) return null;
  const rng = specialRng(seed, floor, day);
  return rng() < SPECIAL_CHANCE ? KINDS[Math.floor(rng() * KINDS.length)] : null;
}

function take(rng, list, n) {
  const pool = [...list];
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

function pick(rng, odds) {
  let r = rng();
  for (const [k, v] of Object.entries(odds)) if ((r -= v) < 0) return k;
  return Object.keys(odds)[0];
}

function turnInto(map, o, type, data) {
  o.type = type;
  o.id = `${map.id}:${type}:${o.tx},${o.ty}`;
  o.data = data;
}

/**
 * Dress an ordinary floor as `kind`. `taken` is a Set of "x,y" bonuses already gathered here today: those tiles stay
 * ordinary, so walking out and back in never refills them. Returns false (floor untouched) if it can't be special.
 */
export function applySpecial(map, kind, rng, taken = new Set()) {
  const spec = SPECIALS[kind];
  const rocks = map.objects.filter((o) => o.type === 'mine_rock' && !o.data?.ladder);
  if (!spec || rocks.length < 12 || !map.objects.some((o) => o.data?.ladder)) return false;
  const { floor, tier } = map.mine;
  const fresh = (o) => !taken.has(`${o.tx},${o.ty}`);
  if (kind === 'grove') {
    for (const t of take(rng, map.monsterSpots, between(rng, spec.caps))) {
      const variant = Math.floor(rng() * 3);
      if (taken.has(`${t.x},${t.y}`)) continue;
      map.objects.push({
        id: `${map.id}:glowcap:${t.x},${t.y}`, type: 'glowcap', tx: t.x, ty: t.y, fw: 1, fh: 1, solid: false, variant,
        interact: { kind: 'forage', label: 'Pick' }, name: null, data: { item: 'glowcap', bonus: true }, openings: null, fadeBehind: false, interactArea: null,
      });
    }
  } else if (kind === 'seam') {
    const gems = Object.keys(GEMS).filter((id) => GEMS[id].tiers.includes(tier));
    for (const o of take(rng, rocks, between(rng, spec.gems))) {
      const gem = gems[Math.floor(rng() * gems.length)];
      if (fresh(o)) turnInto(map, o, 'gem_node', { gem, bonus: true });
    }
  } else if (kind === 'dark') {
    map.dark = spec.dark;
    map.lightR = spec.light;
    const veins = map.objects.filter((o) => o.type === 'ore_node');
    for (const o of [...veins, ...take(rng, rocks, between(rng, spec.ores))]) {
      const ore = pick(rng, DARK_ORE_ODDS[tier]);
      if (fresh(o)) turnInto(map, o, 'ore_node', { ore, bonus: true });
    }
  } else if (kind === 'nest') {
    const s = map.spawns.top;
    const far = rocks.filter((o) => Math.hypot(o.tx - s.x, o.ty - s.y) >= 8);
    const [o] = take(rng, far.length ? far : rocks, 1);
    turnInto(map, o, 'mine_chest', { nest: true });
    o.name = 'Nest Chest';
    o.interact = { kind: 'mine_chest', label: 'Open' };
  }
  map.special = { kind, ...spec };
  map.name = `Floor ${floor}: ${spec.name}`;
  map.computeSolidity();
  return true;
}
