// M6 festival judging: pure scoring for displays, the Harvest Table, cooking, the animal show and the derby,
// plus placings against villager rivals. All formulas are Thistledown's own.
import { ITEMS } from '../data/items.js';
import { CROPS } from '../data/crops.js';
import { FORAGE } from '../data/animals.js';
import { FISH } from '../data/fish.js';
import { DISHES } from '../data/cooking.js';
import { ARTISAN_GOODS } from '../data/artisan.js';

const QUALITY_PTS = [0, 6, 14, 24];

/** Seasons an item "belongs" to (crops, forage, fish; artisan goods follow their crop). */
export function seasonsOf(id) {
  const it = ITEMS[id];
  if (!it) return [];
  if (it.cropOf) return CROPS[it.cropOf]?.seasons || [];
  if (FORAGE[id]) return FORAGE[id].seasons || [];
  if (FISH[id]) return FISH[id].seasons || [];
  if (it.artisan) return seasonsOf(id.replace(/^(juice|dried)_/, ''));
  return [];
}

/** Can this item go in a contest at all? (no tools, weapons, gear, machines, story items, decor) */
export function entrable(id) {
  const it = ITEMS[id];
  return !!it && ['crop', 'forage', 'fish', 'animal', 'food', 'artisan'].includes(it.category);
}

/** Points for one entered item. */
export function itemPoints(id, quality = 0, season = null) {
  const it = ITEMS[id];
  if (!it) return 0;
  const base = Math.min(40, Math.round((it.price || 0) / 12));
  const inSeason = season && seasonsOf(id).includes(season) ? 10 : 0;
  return base + (QUALITY_PTS[quality] || 0) + inSeason;
}

/** Spring Display (3 items) / any small display: items + 12 per extra category. */
export function scoreDisplay(entries, season) {
  const notes = [];
  let score = 0;
  for (const e of entries) score += itemPoints(e.id, e.quality, season);
  const cats = new Set(entries.map((e) => ITEMS[e.id]?.category).filter(Boolean));
  if (cats.size > 1) {
    score += (cats.size - 1) * 12;
    notes.push(`Variety: ${cats.size} kinds`);
  }
  if (entries.some((e) => e.quality >= 2)) notes.push('Prime quality');
  return { score, notes };
}

/** Harvest Table (9 items): display score, bonus for a full table and each distinct category. */
export function scoreTable(entries, season = 'fall') {
  const r = scoreDisplay(entries, season);
  if (entries.length >= 9) {
    r.score += 20;
    r.notes.push('Full table');
  }
  return r;
}

/** Cooking contest: a dish's worth, lifted by quality. */
export function scoreDish(id, quality = 0) {
  const d = DISHES[id];
  const price = d?.price ?? ITEMS[id]?.price ?? 0;
  if (ITEMS[id]?.category !== 'food') return 0;
  return Math.round(price * (1 + quality * 0.25) * (d ? 1 : 0.6));
}

/** Animal show: friendship (0..1000) counts most, then time on the farm and being petted today. */
export function scoreAnimal(a) {
  if (!a) return 0;
  return Math.round((a.friendship || 0) / 10) + Math.min(20, a.age || 0) + (a.pettedToday ? 10 : 0);
}

/** Derby: one point a fish, plus the biggest fish's size in cm / 10. A themed year adds bonus points and may count
 * the size `mult` times. */
export function derbyScore({ count = 0, biggest = 0, bonus = 0 } = {}, mult = 1) {
  return count + bonus + Math.round(biggest / 10) * mult;
}

/** Rivals get a little better each year. */
export function rivalScore(base, year = 1) {
  return Math.round(base * (1 + 0.2 * Math.max(0, year - 1)));
}

/** Sort entries [{ name, score, you }] into placings (ties: the player wins). */
export function placings(rows) {
  return [...rows]
    .sort((a, b) => b.score - a.score || (b.you ? 1 : 0) - (a.you ? 1 : 0))
    .map((r, i) => ({ ...r, place: i + 1 }));
}

// ---- Phase 4: the yearly twists (data/festivalYears.js) ----------------------------------------------------------
/** What an item was made from (juice, dried, jam, pickles, cheese...), or the item itself. */
function sourceOf(id) {
  return ARTISAN_GOODS[id]?.from || (ITEMS[id]?.artisan ? id.replace(/^(juice|dried)_/, '') : id);
}

/** Does an item fit a twist's wish? twist: { ids?, cats? }; anything made from a listed item counts too. */
export function fitsTwist(id, twist) {
  const it = ITEMS[id];
  if (!it || !twist) return false;
  return !!(twist.cats?.includes(it.category) || twist.ids?.includes(id) || twist.ids?.includes(sourceOf(id)));
}

/** Extra points for the entries that fit: { score, hits }. */
export function scoreTwist(entries, twist) {
  const hits = twist?.bonus ? entries.filter((e) => fitsTwist(e.id, twist)).length : 0;
  return { score: hits * (twist?.bonus || 0), hits };
}

/** Derby: extra points for one landed fish. */
export function fishTwist(id, size, twist) {
  if (twist?.kind === 'small') return size > 0 && size < twist.under ? 1 : 0;
  if (twist?.kind === 'species') return id === twist.id ? twist.extra : 0;
  return 0;
}
