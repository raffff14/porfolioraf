// M8 audio director: picks the music track and ambience from the world state, and turns game-bus events
// and footsteps into sound effects. All the choices are data tables below, so they are easy to tune.
import { T } from '../world/tiles.js';
import { LAYER_IDS } from './ambience.js';

// ---- music: first matching rule wins ('$season' -> spring/summer/fall/winter) ------------------------
export const MUSIC_RULES = [
  { track: 'title', when: { world: false } },
  { track: 'lantern_night', when: { festival: 'lantern_night' } },
  { track: 'festival', when: { festival: ['blossom_fair', 'wend_derby', 'harvest_fair', 'frostfall', 'kite_day', 'quilting_day'] } },
  { track: 'mines_rime', when: { mine: true, mineTier: 1 } }, // Phase 3: colder from floor 20
  { track: 'mines_ember', when: { mine: true, mineTier: 2 } }, // heavier from floor 40
  { track: 'mines', when: { mine: true } },
  { track: 'indoors', when: { indoor: true } },
  { track: 'rain', when: { rain: true } },
  { track: 'night', when: { night: true } },
  { track: 'summer', when: { mapId: 'wendmouth' } }, // Wendmouth Strand: "Long Light on the Wend" in every season (rain and night still win)
  { track: 'title', when: { mapId: 'dell' } }, // Glimmer Dell: the quiet "Over the Hollow" theme by day
  { track: '$season', when: {} },
];

// ---- ambience: every matching rule contributes; a layer takes its loudest level ('$key' reads the snapshot)
export const AMBIENCE_RULES = [
  { layer: 'birds', level: 0.7, when: { outdoor: true, daytime: true, season: ['spring', 'summer'], wet: false } },
  { layer: 'birds', level: 0.4, when: { outdoor: true, daytime: true, season: 'fall', wet: false } },
  { layer: 'crickets', level: 0.7, when: { outdoor: true, night: true, season: ['summer', 'fall'], wet: false } },
  { layer: 'crickets', level: 0.3, when: { outdoor: true, night: true, season: 'spring', wet: false } },
  { layer: 'wind', level: 0.45, when: { outdoor: true, season: 'winter' } },
  { layer: 'wind', level: 0.6, when: { outdoor: true, mapId: ['ridge', 'rise'] } },
  { layer: 'wind', level: 0.6, when: { outdoor: true, weather: 'wind' } },
  { layer: 'rain', level: 0.9, when: { outdoor: true, weather: ['rain', 'storm'] } },
  { layer: 'rain', level: 0.3, when: { indoor: true, weather: ['rain', 'storm'] } }, // muffled through the roof
  { layer: 'storm', level: 0.8, when: { outdoor: true, weather: 'storm' } },
  { layer: 'storm', level: 0.3, when: { indoor: true, weather: 'storm' } },
  { layer: 'water', level: '$nearWater', when: { outdoor: true } },
  { layer: 'cave', level: 0.8, when: { mine: true } },
  { layer: 'fire', level: '$nearFire', when: { indoor: true } },
  // Wendmouth Strand: the surf at any hour, a sea breeze, gulls by day (they shelter in rain and storms)
  { layer: 'surf', level: 0.85, when: { mapId: 'wendmouth' } },
  { layer: 'wind', level: 0.35, when: { mapId: 'wendmouth' } },
  { layer: 'gulls', level: 0.7, when: { mapId: 'wendmouth', daytime: true, wet: false } },
  // Glimmer Dell: a full forest chorus by day, crickets and a soft hush of wind in the leaves at night
  { layer: 'birds', level: 0.9, when: { mapId: 'dell', daytime: true, wet: false, season: ['spring', 'summer', 'fall'] } },
  { layer: 'birds', level: 0.35, when: { mapId: 'dell', daytime: true, wet: false, season: 'winter' } },
  { layer: 'crickets', level: 0.8, when: { mapId: 'dell', night: true, wet: false, season: ['spring', 'summer', 'fall'] } },
  { layer: 'wind', level: 0.18, when: { mapId: 'dell', night: true } },
];

// ---- game events -> sound effects (a string, or a function of the payload returning an id or null) ---
const TOOL_SFX = (e) => {
  const r = e?.result || {};
  if (r.bonk) return 'bonk';
  switch (e?.tool) {
    case 'hoe': return 'hoe';
    case 'axe': return r.broke?.type?.startsWith('tree') ? 'tree_fall' : 'axe_chop';
    case 'pickaxe': return r.broke && /ore|gem/.test(r.broke.type || '') ? 'pick_ore' : 'pick_stone';
    case 'watering_can': return r.sound === 'refill' ? 'splash' : 'water';
    case 'scythe': return 'scythe';
    case 'fishing_rod': return 'cast';
    default: return 'pickup';
  }
};
const OPEN_KINDS = new Set(['chest', 'shop', 'fridge', 'museum', 'cook', 'noticeboard', 'ledger', 'shipping', 'research', 'dock', 'machine', 'kiln', 'station']);
export const EVENT_SFX = {
  'tool:used': TOOL_SFX,
  'crop:harvested': 'harvest',
  'item:gained': (e) => (e?.source === 'shop' || e?.source === 'craft' ? null : 'pickup'),
  'shop:bought': 'coin',
  'item:shipped': 'ship',
  'item:discarded': 'ui_back',
  'item:crafted': 'craft',
  'chest:closed': 'ui_close',
  'fish:caught': 'catch',
  'monster:killed': 'monster_die',
  'player:hurt': 'player_hurt',
  'deep:fuse': 'fuse', // Phase 3 bombs
  'deep:blast': 'blast',
  'skill:level': 'level_up',
  'quest:done': 'quest_done',
  'quest:new': 'toast',
  achievement: 'achievement',
  'gift:given': (e) => (e?.drone ? null : e?.taste === 'loved' || e?.taste === 'liked' ? 'heart' : 'gift'),
  'day:start': 'morning',
  'festival:results': 'festival_cheer',
  'mail:read': 'ui_open',
  interact: (e) => (OPEN_KINDS.has(e?.kind) ? 'ui_open' : e?.kind === 'lantern' ? 'lantern_light' : null),
};
/** Minimum seconds between two plays of the same effect from events (bursts of pickups etc.). */
export const EVENT_GAP = { pickup: 0.09, coin: 0.06, ui_open: 0.1, toast: 0.4, harvest: 0.05 };
export const EVENT_VOLUME = { pickup: 0.7, toast: 0.8 };

export const FOOTSTEP_EVERY = 0.28;
const GROUND_STEP = {
  [T.GRASS]: 'footstep_grass', [T.DEEP_GRASS]: 'footstep_grass', [T.DIRT]: 'footstep_grass', [T.SAND]: 'footstep_grass',
  [T.FLOOR_WOOD]: 'footstep_wood', [T.BRIDGE]: 'footstep_wood',
  [T.STONE]: 'footstep_stone', [T.FLOOR_STONE]: 'footstep_stone', [T.FLOOR_TILE]: 'footstep_stone', [T.CAVE_FLOOR]: 'footstep_stone', [T.CLIFF]: 'footstep_stone',
};
/** Sound for petting/greeting an animal species (for the play scene to call). */
export const animalSfx = (species) => (['chicken', 'duck', 'cow', 'goat', 'sheep'].includes(species) ? `animal_${species}` : null);

// ---- world state -> snapshot ----------------------------------------------------------------------
const WATER_RADIUS = 6;
const FIRE_RADIUS = 9;

/** The facts the rules read. Cheap; water/fire proximity is cached per player tile. */
export function snapshot(world, cache = {}) {
  const map = world?.map;
  if (!map) return { world: false };
  const mine = !!map.mine;
  const indoor = !!map.indoor && !mine;
  const outdoor = !indoor && !mine;
  const m = world.clock?.minutes ?? 12 * 60;
  const mm = ((m % 1440) + 1440) % 1440;
  const night = mm >= 20 * 60 || mm < 5 * 60;
  const daytime = mm >= 6 * 60 && mm < 19 * 60;
  const weather = world.weather?.today || 'sunny';
  const wet = weather === 'rain' || weather === 'storm';
  let festival = null;
  try {
    festival = world.festivalHere?.()?.id || null;
  } catch {
    festival = null;
  }
  const season = world.clock?.seasonKey || world.season || 'spring';
  const tile = world.playerTile ? world.playerTile() : { x: Math.floor((world.player?.x || 0) / 16), y: Math.floor((world.player?.y || 0) / 16) };
  const key = `${map.id}|${tile.x},${tile.y}`;
  if (cache.key !== key || cache.map !== map) {
    cache.key = key;
    cache.map = map;
    cache.nearWater = outdoor ? proximity(map, tile, WATER_RADIUS, (x, y) => map.groundAt?.(x, y) === T.WATER) : 0;
    cache.nearFire = indoor ? objectProximity(map, tile, FIRE_RADIUS, (o) => o.type === 'fireplace' || o.type === 'bonfire') : 0;
  }
  return {
    world: true, mapId: map.id, mine, mineTier: map.mine?.tier ?? null, indoor, outdoor, night, daytime, weather, wet,
    rain: outdoor && wet, festival, season, nearWater: cache.nearWater, nearFire: cache.nearFire,
  };
}

function proximity(map, t, R, hit) {
  let best = Infinity;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const x = t.x + dx;
      const y = t.y + dy;
      if (map.inBounds && !map.inBounds(x, y)) continue;
      if (hit(x, y)) best = Math.min(best, Math.hypot(dx, dy));
    }
  }
  return best === Infinity ? 0 : Math.max(0, Math.min(1, 1 - best / (R + 1)));
}

function objectProximity(map, t, R, hit) {
  let best = Infinity;
  for (const o of map.objects || []) {
    if (!hit(o)) continue;
    const cx = o.tx + (o.fw || 1) / 2 - 0.5;
    const cy = o.ty + (o.fh || 1) - 1;
    best = Math.min(best, Math.hypot(cx - t.x, cy - t.y));
  }
  return best > R ? 0 : Math.max(0, Math.min(1, 1 - best / (R + 1)));
}

const matches = (when, s) => Object.entries(when).every(([k, v]) => (Array.isArray(v) ? v.includes(s[k]) : s[k] === v));

export function pickTrack(s, rules = MUSIC_RULES) {
  for (const r of rules) if (matches(r.when, s)) return r.track === '$season' ? s.season : r.track;
  return null;
}

export function pickAmbience(s, rules = AMBIENCE_RULES) {
  const out = Object.fromEntries(LAYER_IDS.map((id) => [id, 0]));
  if (!s.world) return out;
  for (const r of rules) {
    if (!matches(r.when, s)) continue;
    const lvl = typeof r.level === 'string' && r.level.startsWith('$') ? +s[r.level.slice(1)] || 0 : r.level;
    out[r.layer] = Math.max(out[r.layer], Math.max(0, Math.min(1, lvl)));
  }
  return out;
}

export function footstepFor(world) {
  const map = world?.map;
  if (!map?.groundAt) return null;
  const t = world.playerTile ? world.playerTile() : null;
  if (!t) return null;
  const g = map.groundAt(t.x, t.y);
  const id = GROUND_STEP[g] || 'footstep_stone';
  const season = world.clock?.seasonKey || world.season;
  if (id === 'footstep_grass' && season === 'winter' && !map.indoor && !map.mine) return 'footstep_snow';
  return id;
}

export class AudioDirector {
  /** game: { bus } (any EventBus with on() returning an unsubscribe, or off()); engine: AudioEngine. */
  constructor(game, engine, { rng = Math.random } = {}) {
    this.game = game;
    this.engine = engine;
    this.rng = rng;
    this.cache = {};
    this.state = { world: false };
    this.track = null;
    this.ambience = pickAmbience(this.state);
    this.recheck = 0;
    this.walk = 0;
    this.lastMap = null;
    this.lastIndoor = false;
    this.lastAt = {};
    this.time = 0;
    this.offs = [];
    const bus = game?.bus;
    if (bus?.on) {
      for (const ev of Object.keys(EVENT_SFX)) this.listen(ev, (e) => this.onEvent(ev, e));
      this.listen('map:enter', (e) => this.onEnter(e?.map));
    }
  }

  listen(ev, fn) {
    const off = this.game.bus.on(ev, fn);
    this.offs.push(typeof off === 'function' ? off : () => this.game.bus.off?.(ev, fn));
  }

  dispose() {
    for (const off of this.offs) off();
    this.offs = [];
  }

  /** Play an effect from game code (respects the per-effect gaps). */
  sfx(id, opts = {}) {
    if (!id) return false;
    const gap = EVENT_GAP[id] || 0;
    if (gap && this.time - (this.lastAt[id] ?? -9) < gap) return false;
    this.lastAt[id] = this.time;
    return this.engine.play(id, { volume: EVENT_VOLUME[id] ?? 1, ...opts });
  }

  onEvent(ev, e) {
    const m = EVENT_SFX[ev];
    const id = typeof m === 'function' ? m(e) : m;
    if (id) this.sfx(id);
  }

  onEnter(map) {
    if (!map) return;
    const indoor = !!map.indoor && !map.mine;
    if (this.lastMap && this.lastMap !== map.id) {
      if (map.mine) this.sfx('footstep_stone');
      else if (indoor || this.lastIndoor) this.sfx('door');
    }
    this.lastMap = map.id;
    this.lastIndoor = indoor;
    this.recheck = 0; // re-pick music right away
  }

  /** Call every tick with the current world (or null on menus without a world). */
  update(dt, world = null) {
    this.time += dt;
    this.recheck -= dt;
    if (this.recheck <= 0) {
      this.recheck = 0.5;
      this.state = snapshot(world, this.cache);
      const track = pickTrack(this.state);
      if (track !== this.track) {
        this.track = track;
        this.engine.music(track);
      }
      this.ambience = pickAmbience(this.state);
      this.engine.ambience(this.ambience);
    }
    const p = world?.player;
    if (p?.moving) {
      this.walk += dt;
      if (this.walk >= FOOTSTEP_EVERY) {
        this.walk = 0;
        const id = footstepFor(world);
        if (id) this.engine.play(id, { volume: 0.55, pitch: 0.9 + this.rng() * 0.2 });
      }
    } else this.walk = FOOTSTEP_EVERY * 0.7; // the first step sounds soon after you start walking
    this.engine.update(dt);
  }
}
