// Villagers in the world: each day's itinerary is planned from the schedule (A* routes across maps),
// and every position is a pure function of the clock — sleeping, menus and loading never desync anyone.
import { route } from '../systems/Pathfinding.js';
import { TILE } from '../core/util.js';
import { characterSheet } from '../gfx/characters.js';
import { WEEKDAYS } from '../systems/Clock.js';

export const NPC_SPEED = 2; // tiles per game minute
const FRAMES_PER_TILE = 2;

/** Which schedule variant applies today: rain → weekday → season → default. */
export function pickSchedule(npc, { weekday, season, raining }) {
  const s = npc.schedule || {};
  return (raining && s.rain) || s[weekday] || s[season] || s.default || [];
}

/**
 * Market day: splice a visit into a day's stops. visit = { time, until, map, x, y, dir }.
 * Everything before `time` is kept; at `until` they head back to wherever their schedule has them by then.
 */
export function withVisit(stops, visit) {
  const before = stops.filter((s) => s.time < visit.time);
  if (!before.length || !(visit.until > visit.time)) return stops;
  const resume = stops.filter((s) => s.time <= visit.until).pop();
  const after = stops.filter((s) => s.time > visit.until);
  const { time, until, map, x, y, dir = 'down' } = visit;
  return [...before, { time, map, x, y, dir, market: true }, { ...resume, time: until }, ...after];
}

/**
 * Phase 2 romance: a married villager's day. home / evening = { map, x, y, dir } spots in the farmhouse;
 * work = [from, to] minutes: inside it they keep their own schedule's visible stops (offstage stops, e.g. a
 * lunch at their family home, are skipped: they stay where they were). Asleep (offstage) at `home` until
 * `morningAt`, at the farmhouse again from `to`, asleep at `evening` from `sleepAt`.
 */
export function spouseStops(usual, { home, evening = home, work = null, morningAt = 380, sleepAt = 1350 }) {
  const spot = (s, time, extra = {}) => ({ time, map: s.map, x: s.x, y: s.y, dir: s.dir || 'down', ...extra });
  const out = [spot(home, 360, { offstage: true }), spot(home, morningAt, { spouse: 'home' })];
  let back = morningAt;
  if (work && work[1] > work[0]) {
    const [from, to] = [Math.max(work[0], morningAt + 10), Math.min(work[1], sleepAt - 30)];
    const seen = (usual || []).filter((s) => !s.offstage);
    const atStart = (usual || []).filter((s) => s.time <= from).pop();
    const firstIn = seen.find((s) => s.time > from && s.time < to);
    const open = atStart && !atStart.offstage ? atStart : firstIn;
    if (open && to > from) {
      out.push({ ...open, time: Math.max(from, open === firstIn ? open.time : from) });
      for (const s of seen) if (s.time > from && s.time < to && s !== open) out.push({ ...s });
      back = to;
    }
  }
  out.push(spot(evening, Math.max(back, morningAt + 10), { spouse: 'evening' }));
  out.push(spot(evening, Math.max(sleepAt, back + 20), { offstage: true, spouse: 'asleep' }));
  return out;
}

/** Phase 2 romance: a wedding guest's day (festival-style): from home to a spot on the Green, home after. */
export function weddingStops(homeStop, spot, { map, open, close }) {
  if (!homeStop || !spot) return null;
  return [
    { ...homeStop, time: 360 },
    { time: Math.max(400, open - 70), map, x: spot.x, y: spot.y, dir: spot.dir || 'down', wedding: true },
    { ...homeStop, time: Math.min(1430, close + 10) },
  ];
}

const feet = (t) => ({ x: t.x * TILE + 8, y: t.y * TILE + 12 });
const DIR_OF = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');

/** One villager's runtime state (also the actor drawn by the renderer). */
export class Villager {
  constructor(id, data) {
    this.id = id;
    this.data = data;
    this.look = data.look || {};
    this.name = data.short || data.name;
    this.legs = [];
    this.map = null;
    this.x = 0;
    this.y = 0;
    this.dir = 'down';
    this.moving = false;
    this.frame = 0;
    this.hidden = true;
    this.stop = null; // the stop they are standing at (null while walking)
    this.faceDir = null; // turned toward the player while talking
    this.shadow = { rx: 5, ry: 2 };
    this.sheet = null;
  }

  /** Place for time t (fractional game minutes). */
  update(t) {
    const legs = this.legs;
    if (!legs.length) {
      this.hidden = true;
      return;
    }
    let leg = legs[0];
    for (const l of legs) if (l.start <= t) leg = l;
    if (leg.kind === 'walk' && t < leg.arrive) {
      const f = Math.max(0, (t - leg.start) * NPC_SPEED);
      const i = Math.min(leg.steps.length - 1, Math.floor(f));
      const a = leg.steps[i];
      const b = leg.steps[Math.min(leg.steps.length - 1, i + 1)];
      const frac = a.map === b.map ? f - i : 0;
      const pa = feet(a);
      this.map = a.map;
      this.x = pa.x + (b.x - a.x) * TILE * frac;
      this.y = pa.y + (b.y - a.y) * TILE * frac;
      if (a.map === b.map && (b.x !== a.x || b.y !== a.y)) this.dir = DIR_OF(b.x - a.x, b.y - a.y);
      this.moving = true;
      this.frame = Math.floor(f * FRAMES_PER_TILE) % 4;
      this.hidden = false;
      this.stop = null;
      this.faceDir = null;
      return;
    }
    const s = leg.stop;
    const p = feet(s);
    this.map = s.map;
    this.x = p.x;
    this.y = p.y;
    this.dir = this.faceDir || s.dir || 'down';
    this.moving = false;
    this.frame = 0;
    this.hidden = !!s.offstage;
    this.stop = s;
  }

  get tile() {
    return { x: Math.floor(this.x / TILE), y: Math.floor((this.y - 3) / TILE) };
  }

  draw(ctx, camX, camY) {
    if (!this.sheet) this.sheet = characterSheet(this.look);
    this.sheet.draw(ctx, this.dir, this.frame, Math.round(this.x - camX), Math.round(this.y - camY), {});
  }
}

export class NpcManager {
  /** getMap(id) → TileMap; npcs: NPCS data. */
  constructor(getMap, npcs = {}) {
    this.getMap = getMap;
    this.data = npcs;
    this.list = Object.entries(npcs).map(([id, d]) => new Villager(id, d));
    this.byId = new Map(this.list.map((v) => [v.id, v]));
    this.routes = new Map(); // "map:x,y>map:x,y" -> steps (cleared each day)
    this.warnings = [];
  }

  routeBetween(a, b) {
    const key = `${a.map}:${a.x},${a.y}>${b.map}:${b.x},${b.y}`;
    if (!this.routes.has(key)) this.routes.set(key, route(this.getMap, a, b));
    return this.routes.get(key);
  }

  /** Build today's itineraries. day = { weekday: 'Mon', season: 'spring', raining: bool } */
  planDay(day) {
    this.routes.clear();
    this.warnings = [];
    for (const v of this.list) {
      // Phase 2: day.overrides (a wedding on the Green, a spouse's day at the farmhouse) come first
      let stops = day.overrides?.[v.id] || day.festival?.stops?.[v.id] || pickSchedule(v.data, day); // M6: festival days
      const visit = !day.festival && !day.wedding && day.market?.visits?.[v.id]; // market day: a trip to the bridge market
      if (visit) stops = withVisit(stops, visit);
      v.legs = [];
      v.faceDir = null;
      if (!stops.length) continue;
      let cur = stops[0];
      let free = stops[0].time;
      v.legs.push({ kind: 'stay', start: stops[0].time, stop: stops[0] });
      for (let i = 1; i < stops.length; i++) {
        const s = stops[i];
        const start = Math.max(s.time, free);
        let steps = this.routeBetween(cur, s);
        if (!steps) {
          this.warnings.push(`${v.id}: no route ${cur.map} ${cur.x},${cur.y} → ${s.map} ${s.x},${s.y}`);
          steps = [{ map: cur.map, x: cur.x, y: cur.y }, { map: s.map, x: s.x, y: s.y }];
        }
        const arrive = start + (steps.length - 1) / NPC_SPEED;
        v.legs.push({ kind: 'walk', start, arrive, steps, stop: s });
        cur = s;
        free = arrive;
      }
    }
  }

  update(t) {
    for (const v of this.list) v.update(t);
  }

  /** Villagers visible on a map. */
  on(mapId) {
    return this.list.filter((v) => !v.hidden && v.map === mapId);
  }

  get(id) {
    return this.byId.get(id) || null;
  }

  /** The keeper of a shop, if standing at a counter stop right now. */
  keeperOnDuty(shopId) {
    const v = this.list.find((n) => n.data.keeper === shopId);
    return v && v.stop?.counter && !v.moving ? v : null;
  }

  /** Villager standing in front of the player (feet probe), or null. */
  facing(mapId, probe) {
    let best = null;
    let bestD = 12;
    for (const v of this.on(mapId)) {
      const d = Math.hypot(v.x - probe.x, v.y - 4 - probe.y);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }
}

export { WEEKDAYS };
