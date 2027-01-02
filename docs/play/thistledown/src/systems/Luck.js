// Daily luck (Phase 1): deterministic per save seed + day index, like the weather roll (systems/Weather.js),
// so it needs no save key and a reload gives the same luck. Pure logic; the bands and effects are data/luck.js.
import { mulberry32, hashString } from '../core/util.js';
import { LUCK_BANDS, LUCK_SIGNS, LUCK_ADVICE } from '../data/luck.js';
import { pickWeighted } from './Collections.js';

const TOTAL = LUCK_BANDS.reduce((n, b) => n + b.weight, 0);
const NEUTRAL = LUCK_BANDS.find((b) => b.score === 0) || LUCK_BANDS[0];

/** The day's band for a save seed and World.dayIndex(). */
export function luckBand(seed, dayIndex) {
  const rng = mulberry32(hashString(`luck|${seed}|${dayIndex}`));
  let r = rng() * TOTAL;
  for (const b of LUCK_BANDS) {
    if (r < b.weight) return b;
    r -= b.weight;
  }
  return NEUTRAL;
}

/** { id, name, score, color, fx, sign, advice } for the day. seasonKey picks the winter signs. */
export function luckFor(seed, dayIndex, seasonKey = 'spring') {
  const b = luckBand(seed, dayIndex);
  const signs = LUCK_SIGNS[b.id] || {};
  const list = (seasonKey === 'winter' && signs.winter?.length ? signs.winter : signs.any) || [];
  const sign = list.length ? list[hashString(`luck-sign|${seed}|${dayIndex}`) % list.length] : '';
  return { id: b.id, name: b.name, score: b.score, color: b.color, fx: { ...b.fx }, sign, advice: LUCK_ADVICE[b.id] || '' };
}

/** Neutral effects (for code paths without a world). */
export const NEUTRAL_FX = { ...NEUTRAL.fx };

/**
 * A weighted pick nudged by luck. `nudge` > 0: a dud result gets one re-pick with that chance;
 * `nudge` < 0: a non-dud result turns into the dud with that chance. Neutral luck = one plain pick.
 */
export function luckyPick(table, rng, nudge = 0, dud = table[0]?.[0]) {
  let id = pickWeighted(table, rng);
  if (nudge > 0 && id === dud && rng() < nudge) id = pickWeighted(table, rng);
  else if (nudge < 0 && id !== dud && rng() < -nudge) id = dud;
  return id;
}

/** Forage / dig-spot count for a map after luck (never below `min`). */
export const luckCount = (base, delta = 0, min = 1) => Math.max(min, base + (delta | 0));
