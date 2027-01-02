// Tilled soil + crops, keyed by map and tile. Pure logic.
import { CROPS, daysToMature } from '../data/crops.js';
import { CROSSES } from '../data/orchard.js'; // Phase 3: crop crosses

const key = (x, y) => `${x},${y}`;
/** M7: maps where crops grow whatever the season (the greenhouse). */
export const ANY_SEASON_MAPS = new Set(['greenhouse']);

/** 0 Normal, 1 Fine, 2 Prime, 3 Heirloom. Heirloom only with quality fertilizer (fert ≥ 2), ~2%. */
export function rollQuality(rng, fertLevel = 0, farmingLevel = 0) {
  const fert = Math.max(0, fertLevel | 0);
  const lvl = Math.max(0, farmingLevel | 0);
  if (fert >= 2 && rng() < 0.02) return 3;
  const prime = Math.min(0.6, 0.01 + 0.02 * lvl + 0.08 * fert);
  const fine = Math.min(0.8, prime * 2 + 0.05);
  const r = rng();
  if (r < prime) return 2;
  if (r < fine) return 1;
  return 0;
}

function cleanCrop(c) {
  if (!c || !CROPS[c.id]) return null;
  return {
    id: c.id,
    age: Math.max(0, c.age | 0),
    stage: Math.max(0, c.stage | 0),
    ready: !!c.ready,
    dead: !!c.dead,
    regrowIn: Math.max(0, c.regrowIn | 0),
    ...(Number.isFinite(c.quality) ? { quality: c.quality } : {}),
    ...(Object.hasOwn(CROSSES, c.cross ?? '') && CROSSES[c.cross].parents.includes(c.id) ? { cross: c.cross } : {}), // Phase 3
  };
}

export class Farming {
  constructor(state = {}) {
    /** mapId → Map("x,y" → { x, y, soil }) */
    this.maps = new Map();
    const maps = state && state.maps ? state.maps : {};
    for (const [mapId, list] of Object.entries(maps)) {
      if (!Array.isArray(list)) continue;
      for (const e of list) {
        if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) continue;
        const soil = this._ensure(mapId, e.x, e.y);
        soil.watered = !!e.watered;
        soil.fert = Math.max(0, e.fert | 0);
        soil.crop = cleanCrop(e.crop);
        if (soil.crop) soil.crop.stage = this.stageFor(soil);
      }
    }
  }

  _map(mapId, create = false) {
    let m = this.maps.get(mapId);
    if (!m && create) {
      m = new Map();
      this.maps.set(mapId, m);
    }
    return m;
  }

  _ensure(mapId, x, y) {
    const m = this._map(mapId, true);
    let e = m.get(key(x, y));
    if (!e) {
      e = { x, y, soil: { tilled: true, watered: false, fert: 0, crop: null } };
      m.set(key(x, y), e);
      m.list = null;
    }
    return e.soil;
  }

  _delete(mapId, x, y) {
    const m = this._map(mapId);
    if (m && m.delete(key(x, y))) m.list = null;
  }

  soilAt(mapId, x, y) {
    const m = this._map(mapId);
    const e = m && m.get(key(x, y));
    return e ? e.soil : null;
  }

  /** Every soil tile on a map as [{ x, y, soil }]. Cached; rebuilt only when tiles are added/removed. */
  soilIn(mapId) {
    const m = this._map(mapId);
    if (!m) return [];
    if (!m.list) m.list = [...m.values()];
    return m.list;
  }

  till(mapId, x, y) {
    if (this.soilAt(mapId, x, y)) return false;
    this._ensure(mapId, x, y);
    return true;
  }

  water(mapId, x, y) {
    const s = this.soilAt(mapId, x, y);
    if (!s || s.watered) return false;
    s.watered = true;
    return true;
  }

  fertilize(mapId, x, y, level = 1) {
    const s = this.soilAt(mapId, x, y);
    if (!s || s.crop || !(level > 0) || s.fert >= level) return false;
    s.fert = level | 0;
    return true;
  }

  plant(mapId, x, y, cropId, seasonKey) {
    const crop = CROPS[cropId];
    if (!crop) return { ok: false, reason: 'unknown_crop' };
    const s = this.soilAt(mapId, x, y);
    if (!s) return { ok: false, reason: 'not_tilled' };
    if (s.crop) return { ok: false, reason: 'occupied' };
    if (!ANY_SEASON_MAPS.has(mapId) && !crop.seasons.includes(seasonKey)) return { ok: false, reason: 'wrong_season' };
    s.crop = { id: cropId, age: 0, stage: 0, ready: false, dead: false, regrowIn: 0 };
    return { ok: true };
  }

  harvest(mapId, x, y, rng, farmingLevel = 0) {
    const s = this.soilAt(mapId, x, y);
    if (!s || !s.crop || s.crop.dead || !s.crop.ready) return null;
    const data = CROPS[s.crop.id];
    const [lo, hi] = data.yield;
    let qty = lo + Math.floor(rng() * (hi - lo + 1));
    if (data.extra > 0 && rng() < data.extra) qty += 1;
    const quality = rollQuality(rng, s.fert, farmingLevel);
    const result = { item: data.produce, qty, quality };
    if (s.crop.cross) { // Phase 3: one cross per plant; a regrowing plant is its old self afterwards
      result.item = s.crop.cross;
      result.qty = 1;
      delete s.crop.cross;
    }
    if (data.regrow > 0) {
      s.crop.ready = false;
      s.crop.regrowIn = data.regrow;
      s.crop.stage = this.stageFor(s);
    } else {
      s.crop = null;
      s.fert = 0; // fertilizer is used up by the crop it fed
    }
    return result;
  }

  /** Removes a crop (dead or not); on an empty tile, untills it. → true if anything changed. */
  clear(mapId, x, y) {
    const s = this.soilAt(mapId, x, y);
    if (!s) return false;
    if (s.crop) s.crop = null;
    else this._delete(mapId, x, y);
    return true;
  }

  /**
   * Overnight update. Call AFTER the clock and weather have rolled to the new day:
   * growth uses each tile's `watered` flag from the day that just ended; `rain(mapId)` is the NEW day's
   * weather and (with sprinklers) pre-waters the new day.
   */
  dailyUpdate({ seasonKey, rain = () => false, rng = Math.random, sprinklers = [] } = {}) {
    let grown = 0;
    let reverted = 0;
    const sprinkled = new Set();
    for (const sp of sprinklers) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sprinkled.add(`${sp.mapId}|${sp.x + dx},${sp.y + dy}`);
    }
    for (const [mapId, m] of this.maps) {
      const rainy = !!rain(mapId);
      const anySeason = ANY_SEASON_MAPS.has(mapId);
      for (const e of [...m.values()]) {
        const s = e.soil;
        const wasWatered = s.watered;
        const c = s.crop;
        if (c && !c.dead && wasWatered) {
          const data = CROPS[c.id];
          if (seasonKey && !anySeason && !data.seasons.includes(seasonKey)) {
            c.dead = true;
            c.ready = false;
          } else if (!c.ready) {
            if (c.regrowIn > 0) {
              c.regrowIn -= 1;
              if (c.regrowIn === 0) c.ready = true;
            } else {
              c.age += 1;
              if (c.age >= daysToMature(data)) c.ready = true;
            }
            grown += 1;
          }
          c.stage = this.stageFor(s);
        }
        const preWatered = rainy || sprinkled.has(`${mapId}|${e.x},${e.y}`);
        s.watered = preWatered;
        if (!c && !wasWatered && !preWatered && rng() < 0.25) {
          this._delete(mapId, e.x, e.y);
          reverted += 1;
        }
      }
    }
    return { grown, reverted };
  }

  /** Kills crops that cannot grow in the new season. → number killed. */
  seasonChange(seasonKey) {
    let killed = 0;
    for (const [mapId, m] of this.maps) {
      if (ANY_SEASON_MAPS.has(mapId)) continue; // M7: the greenhouse
      for (const { soil } of m.values()) {
        const c = soil.crop;
        if (c && !c.dead && !CROPS[c.id].seasons.includes(seasonKey)) {
          c.dead = true;
          c.ready = false;
          killed += 1;
        }
      }
    }
    return killed;
  }

  /** Looks for a 3×3 block of the same ready giant-capable crop; each block has a 1% chance. → {x,y,crop} (top-left) or null. */
  giantCheck(mapId, rng) {
    const m = this._map(mapId);
    if (!m) return null;
    const isReady = (x, y, id) => {
      const e = m.get(key(x, y));
      const c = e && e.soil.crop;
      return !!(c && c.id === id && c.ready && !c.dead && !c.cross); // a cross never melts into a giant
    };
    for (const e of m.values()) {
      const c = e.soil.crop;
      if (!c || !c.ready || c.dead || !CROPS[c.id].giant) continue;
      let full = true;
      for (let dy = 0; dy < 3 && full; dy++) for (let dx = 0; dx < 3 && full; dx++) full = isReady(e.x + dx, e.y + dy, c.id);
      if (full && rng() < 0.01) return { x: e.x, y: e.y, crop: c.id };
    }
    return null;
  }

  /** Visual stage: 0..stages.length-1 while growing, stages.length when ready; regrowing crops show stages.length-1. */
  stageFor(soil) {
    const c = soil && soil.crop;
    if (!c) return 0;
    const stages = CROPS[c.id].stages;
    if (c.ready) return stages.length;
    if (c.regrowIn > 0) return stages.length - 1;
    let acc = 0;
    for (let i = 0; i < stages.length; i++) {
      acc += stages[i];
      if (c.age < acc) return i;
    }
    return stages.length;
  }

  serialize() {
    const maps = {};
    for (const [mapId, m] of this.maps) {
      if (!m.size) continue;
      maps[mapId] = [...m.values()].map(({ x, y, soil }) => ({
        x,
        y,
        watered: soil.watered,
        fert: soil.fert,
        crop: soil.crop ? { ...soil.crop } : null,
      }));
    }
    return { maps };
  }

  static from(obj) {
    return new Farming(obj || {});
  }
}
