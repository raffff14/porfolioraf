// M7 collections: pure helpers for the journal, the Valley Archive and achievements (Node-tested).
import { ARTIFACTS, RARE_ITEMS, MINERAL_IDS, MUSEUM_REWARDS } from '../data/collections.js';
import { ACHIEVEMENTS, ACHIEVEMENT_ORDER } from '../data/achievements.js';

/** Weighted pick from [[id, weight], ...] with rng() in 0..1. */
export function pickWeighted(list, rng) {
  const total = list.reduce((n, [, w]) => n + w, 0);
  let r = rng() * total;
  for (const [id, w] of list) if ((r -= w) < 0) return id;
  return list[list.length - 1][0];
}

/** Every item the archive accepts, in case order (artifacts, rare finds, minerals). */
export const MUSEUM_ITEMS = [...Object.keys(ARTIFACTS), ...Object.keys(RARE_ITEMS), ...MINERAL_IDS];
export const museumSlotOf = (id) => MUSEUM_ITEMS.indexOf(id);
export const museumKind = (id) => (MINERAL_IDS.includes(id) ? 'mineral' : 'artifact');

/** Milestone rewards newly reached: (donated count, rewards already paid) -> list. */
export function museumRewardsDue(donated, paid) {
  return MUSEUM_REWARDS.slice(paid).filter((r) => donated >= r.at);
}
export function nextMuseumReward(donated) {
  return MUSEUM_REWARDS.find((r) => donated < r.at) || null;
}

/** A page's done/total. */
export function pageTotals(entries) {
  return { done: entries.filter((e) => e.got).length, total: entries.length };
}

/** Overall completion 0..100: every page (and achievements) weighs the same. */
export function completionOf(pages) {
  const parts = pages.filter((p) => p.total > 0);
  if (!parts.length) return 0;
  return Math.round((parts.reduce((n, p) => n + p.done / p.total, 0) / parts.length) * 1000) / 10;
}

/** Achievements earned now: stat(name) -> number; earned = { id: day }. */
export function newAchievements(stat, earned) {
  return ACHIEVEMENT_ORDER.filter((id) => !earned[id] && stat(ACHIEVEMENTS[id].stat) >= ACHIEVEMENTS[id].n);
}
