// Phase 4: when a night event or an evening sight happens. Pure logic (numbers in data/nights.js). Everything is
// chosen by its own seeded stream from (seed, day), so nothing else in the game moves.
import { mulberry32, hashString } from '../core/util.js';
import { NIGHTS, NIGHT_EVENTS, NIGHT_ORDER, NIGHT_SIGHTS, SIGHT_ORDER } from '../data/nights.js';
import { SKY, CLEAR_WEATHER } from '../data/space.js';

/**
 * May anything happen in the night that ends on the morning of `day` (World.dayIndex numbering)?
 * last: the day of the last event (or null). special(day): is it a festival or the player's wedding day?
 */
export function nightAllowed({ day, last = null, special = () => false }) {
  if (day - 1 <= NIGHTS.quietDays) return false;
  if (Number.isFinite(last) && day - last < NIGHTS.gap) return false;
  return !special(day) && !special(day - 1); // the night before it, and the night after
}

/** The kinds that suit this night, as [[id, weight]]. ready(id): could it happen at all (a planted field, a map)? */
export function nightPool({ season, weather, prev = null, ready = () => true }) {
  const pool = NIGHT_ORDER.filter((id) => NIGHT_EVENTS[id].seasons.includes(season) && NIGHT_EVENTS[id].weather[weather] > 0 && ready(id)).map((id) => [id, NIGHT_EVENTS[id].weather[weather]]);
  return pool.length > 1 ? pool.filter(([id]) => id !== prev) : pool; // not the same thing twice running
}

/** One night. Returns { kind, rng } (the same stream then places things) or null. */
export function rollNight({ seed, day, last, special, season, weather, prev, ready }) {
  if (!nightAllowed({ day, last, special })) return null;
  const rng = mulberry32(hashString(`nights|${seed}|${day}`));
  if (rng() >= NIGHTS.chance) return null;
  const pool = nightPool({ season, weather, prev, ready });
  if (!pool.length) return null;
  let r = rng() * pool.reduce((n, [, w]) => n + w, 0);
  for (const [kind, w] of pool) if ((r -= w) < 0) return { kind, rng };
  return { kind: pool[pool.length - 1][0], rng };
}

/** Is this one of the Emberfall's nights (data/space.js)? Its falling stars can be seen without a telescope. */
export function emberfallOn(season, dayOfSeason) {
  const e = SKY.emberfall;
  return !!e && e.seasons.includes(season) && dayOfSeason >= e.days[0] && dayOfSeason <= e.days[1];
}

/** This evening's sight: { id, from, to, strong } or null. festival: an evening with its own lights stays as it is. */
export function sightFor({ seed, day, season, dayOfSeason, weather, festival = false }) {
  const clear = CLEAR_WEATHER.has(weather);
  if (clear && emberfallOn(season, dayOfSeason)) return { id: 'starshower', from: SKY.emberfall.hours[0], to: SKY.emberfall.hours[1], strong: true };
  if (festival || ['rain', 'storm', 'snow', 'fog'].includes(weather)) return null;
  const rng = mulberry32(hashString(`sights|${seed}|${day}`));
  for (const id of SIGHT_ORDER) {
    const s = NIGHT_SIGHTS[id];
    const roll = rng();
    if (!s.seasons.includes(season) || (s.clear && !clear)) continue;
    if (roll < s.chance) return { id, from: s.from, to: s.to, strong: false };
  }
  return null;
}

/** Compass words for a direction in tiles (y grows south). */
export function compass(dx, dy) {
  const ns = dy < 0 ? 'north' : 'south';
  const ew = dx < 0 ? 'west' : 'east';
  if (Math.abs(dx) > Math.abs(dy) * 2) return ew;
  if (Math.abs(dy) > Math.abs(dx) * 2) return ns;
  return `${ns}-${ew}`;
}

/** Advance a growing crop to its next stage (or to ready). stageFor(soil) comes from Farming. True if it moved. */
export function nextStage(soil, stageFor, total) {
  const c = soil?.crop;
  if (!c || c.dead || c.ready) return false;
  if (c.regrowIn > 0) {
    c.regrowIn = Math.max(0, c.regrowIn - 2);
    if (!c.regrowIn) c.ready = true;
  } else {
    const was = stageFor(soil);
    do c.age += 1; while (c.age < total && stageFor(soil) === was);
    if (c.age >= total) c.ready = true;
  }
  c.stage = stageFor(soil);
  return true;
}
