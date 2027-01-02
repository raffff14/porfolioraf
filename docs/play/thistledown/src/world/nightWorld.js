// Phase 4 World section: night events and evening sights (data/nights.js, systems/NightEvents.js, art gfx/nightSprites.js).
// Installed onto World.prototype by installNights; methods are wrapped, never replaced.
//   world.nights: { last: day | null, prev: kind | null, event: { kind, day, map, things } | null, seen: { id: day } }
//                 (saved under `nights`)
//   things: what the night left, [{ type, x, y, ... }]. They are put on the map while it is loaded and are never part of
//   mapState, so nothing is left over in a save, and they are off the map while the night is worked out: forage, robots and
//   everything else that is seeded lands exactly where it would have.
// Nothing here ever destroys or takes anything, and a gift that does not fit in the bag stays where it is.
import { TILE, mulberry32, hashString } from '../core/util.js';
import { ITEMS } from '../data/items.js';
import { FORAGE } from '../data/animals.js';
import { CROPS, daysToMature } from '../data/crops.js';
import { XP } from '../data/skills.js';
import { festivalOn } from '../data/festivals.js';
import { NIGHT_EVENTS, NIGHT_ORDER, NIGHT_SIGHTS, SIGHT_ORDER, STAR, MOTHS, RING, FERNS, WINDFALL, TRACKS, PARCELS } from '../data/nights.js';
import { rollNight, sightFor, compass, nextStage } from '../systems/NightEvents.js';
import { findPath } from '../systems/Pathfinding.js';
import { OBJECT_TYPES } from './objects.js';
import { dateOf } from './romanceWorld.js';
import { invalidate } from './MapState.js';
import { T } from './tiles.js';

const GRASS = new Set([T.GRASS, T.DEEP_GRASS]);
const BANK = new Set([T.GRASS, T.DEEP_GRASS, T.SAND]);
const PLACED = { // object type -> its prompt
  night_star: { name: 'Fallen Star', label: 'Look' },
  night_mushroom: { name: 'Mushroom', label: 'Pick' },
  night_fern: { name: 'Frost Fern', label: 'Pick' },
  night_parcel: { name: 'River Parcel', label: 'Open' },
  night_windfall: { name: 'Windfall', label: 'Gather' },
  night_print: { name: 'Footprints', label: 'Look' },
  night_hollow: { name: 'Hidden Hollow', label: 'Look inside' },
};
const TYPES = new Set([...Object.keys(PLACED), 'moth_crop']); // moth_crop: a crop tile the moths slept on (no object)
const MOTH_SCARE = 2.6 * TILE;
const MOTH_FLIGHT = 2.2; // seconds
const NEIGHBOURS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

const freshNights = () => ({ last: null, prev: null, event: null, seen: {} });
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const between = ([a, b], rng) => a + Math.floor(rng() * (b - a + 1));
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

/** One saved thing made safe, or null. */
function cleanThing(t) {
  if (!t || !TYPES.has(t.type) || !Number.isInteger(t.x) || !Number.isInteger(t.y)) return null;
  const out = { type: t.type, x: t.x, y: t.y };
  if (Array.isArray(t.items)) out.items = t.items.filter((i) => Array.isArray(i) && has(ITEMS, i[0]) && Number.isInteger(i[1]) && i[1] > 0 && i[1] <= 20).map(([id, n]) => [id, n]);
  if (Number.isInteger(t.variant) && t.variant >= 0 && t.variant < 32) out.variant = t.variant;
  if (Number.isInteger(t.note) && PARCELS[t.note]) out.note = t.note;
  if (['night_mushroom', 'night_fern', 'night_parcel', 'night_windfall', 'night_hollow'].includes(t.type) && !out.items?.length) return null;
  return out;
}

function cleanNights(d) {
  const s = freshNights();
  if (!d || typeof d !== 'object') return s;
  if (Number.isInteger(d.last) && d.last > 0) s.last = d.last;
  if (has(NIGHT_EVENTS, d.prev)) s.prev = d.prev;
  for (const [k, v] of Object.entries(d.seen && typeof d.seen === 'object' ? d.seen : {})) if ((has(NIGHT_EVENTS, k) || has(NIGHT_SIGHTS, k)) && Number.isInteger(v)) s.seen[k] = v;
  const e = d.event;
  if (e && has(NIGHT_EVENTS, e.kind) && Number.isInteger(e.day) && NIGHT_EVENTS[e.kind].maps.includes(e.map) && Array.isArray(e.things)) {
    s.event = { kind: e.kind, day: e.day, map: e.map, things: e.things.slice(0, 40).map(cleanThing).filter(Boolean) };
  }
  return s;
}

/** Tiles a night find may use: open ground the player can walk to, clear of everything. → { ok(x, y), list } */
function openTiles(world, map, ground = GRASS) {
  const N = map.w * map.h;
  const taken = new Uint8Array(N);
  const block = (x0, y0, w, h, pad) => {
    for (let y = Math.max(0, y0 - pad); y < Math.min(map.h, y0 + h + pad); y++) for (let x = Math.max(0, x0 - pad); x < Math.min(map.w, x0 + w + pad); x++) taken[y * map.w + x] = 1;
  };
  for (const o of map.objects) block(o.tx, o.ty, o.fw, o.fh, o.interact ? 1 : 0);
  for (const s of Object.values(map.spawns || {})) if (s) block(s.x, s.y, 1, 1, 2);
  for (const w of map.warps) block(w.x, w.y, w.w, w.h, 2);
  for (const { x, y } of world.farming.soilIn(map.id)) block(x, y, 1, 1, 0);
  for (const i of map.tidal || []) taken[i] = 1;
  if (map.id === 'farm') for (const c of world.caches || []) block(c.x, c.y, 1, 1, 0);
  const seen = new Uint8Array(N); // reachable on foot
  const start = map.spawn('start') || Object.values(map.spawns)[0];
  const q = [start.y * map.w + start.x];
  seen[q[0]] = 1;
  for (let i = 0; i < q.length; i++) {
    const x = q[i] % map.w;
    const y = (q[i] - x) / map.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (y + dy) * map.w + x + dx;
      if (!map.inBounds(x + dx, y + dy) || seen[k] || map.isSolid(x + dx, y + dy)) continue;
      seen[k] = 1;
      q.push(k);
    }
  }
  const ok = (x, y) => map.inBounds(x, y) && !!seen[y * map.w + x] && !taken[y * map.w + x] && ground.has(map.groundAt(x, y));
  const list = q.filter((k) => ok(k % map.w, Math.floor(k / map.w))).sort((a, b) => a - b).map((k) => ({ x: k % map.w, y: Math.floor(k / map.w) }));
  return { ok, list };
}

// What each kind leaves: (world, map, rng, season) -> { things, where?, place? } or null when there is no room for it.
const LAYOUT = {
  starfall(world, map, rng) {
    const { ok, list } = openTiles(world, map);
    const robots = new Set(world.robots.list.map((r) => `${r.tx},${r.ty}`));
    // solid, so all eight tiles round it stay walkable: it can never close a way through
    const spot = pick(list.filter((t) => !robots.has(`${t.x},${t.y}`) && NEIGHBOURS.every(([dx, dy]) => ok(t.x + dx, t.y + dy))), rng);
    if (!spot) return null;
    const items = STAR.drops.map(([id, a, b]) => [id, between([a, b], rng)]);
    return { things: [{ type: 'night_star', ...spot, items }], at: spot };
  },
  moths(world, map, rng) {
    const crops = world.nightCrops();
    if (crops.length < MOTHS.minCrops) return null;
    const c = pick(crops, rng);
    const dist = (e) => Math.max(Math.abs(e.x - c.x), Math.abs(e.y - c.y));
    const patch = crops.filter((e) => dist(e) <= MOTHS.reach).sort((a, b) => dist(a) - dist(b) || a.y - b.y || a.x - b.x).slice(0, MOTHS.patch);
    for (const e of patch) nextStage(e.soil, (s) => world.farming.stageFor(s), daysToMature(CROPS[e.soil.crop.id]));
    return { things: patch.map(({ x, y }) => ({ type: 'moth_crop', x, y })) };
  },
  ring(world, map, rng, season) {
    const { ok, list } = openTiles(world, map);
    const spot = pick(list.filter((t) => RING.spots.every(([dx, dy]) => ok(t.x + dx, t.y + dy))), rng);
    if (!spot) return null;
    const things = RING.spots.map(([dx, dy]) => {
      const id = pick(RING.items[season], rng);
      return { type: 'night_mushroom', x: spot.x + dx, y: spot.y + dy, variant: ['morel', 'chanterelle', 'porcini'].indexOf(id), items: [[id, 1]] };
    });
    return { things, at: spot, place: 'in the Hearthwood' };
  },
  parcel(world, map, rng) {
    const { list } = openTiles(world, map, BANK);
    const river = (t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => world.fishingSpot(map, t.x + dx, t.y + dy)?.water === 'river');
    const spot = pick(list.filter(river), rng);
    if (!spot) return null;
    const note = Math.floor(rng() * PARCELS.length);
    return { things: [{ type: 'night_parcel', ...spot, note, items: PARCELS[note].items.map((i) => [...i]) }], place: map.id === 'village' ? 'by the village' : 'in the Hearthwood' };
  },
  windfall(world, map, rng, season) {
    const { list } = openTiles(world, map);
    const trees = map.objects.filter((o) => o.type.startsWith('tree_'));
    const near = list.filter((t) => trees.some((o) => Math.abs(o.tx - t.x) <= 2 && Math.abs(o.ty - t.y) <= 2));
    const things = [];
    while (things.length < WINDFALL.piles && near.length) {
      const t = near.splice(Math.floor(rng() * near.length), 1)[0];
      if (things.some((o) => Math.abs(o.x - t.x) + Math.abs(o.y - t.y) < 4)) continue;
      const items = [['wood', between(WINDFALL.wood, rng)], ['sap', between(WINDFALL.sap, rng)], [pick(WINDFALL.forage[season], rng), 1]];
      if (rng() < WINDFALL.hardwood) items.push(['hardwood', 1]);
      things.push({ type: 'night_windfall', ...t, variant: things.length % 3, items });
    }
    return things.length >= 3 ? { things, place: map.id === 'farm' ? 'around the edges of the farm' : 'in the Hearthwood' } : null;
  },
  ferns(world, map, rng) {
    const { list } = openTiles(world, map);
    const home = map.spawn('start');
    const near = list.filter((t) => Math.max(Math.abs(t.x - home.x), Math.abs(t.y - home.y)) <= FERNS.reach);
    const things = [];
    while (things.length < FERNS.count && near.length) {
      const t = near.splice(Math.floor(rng() * near.length), 1)[0];
      if (things.some((o) => Math.abs(o.x - t.x) + Math.abs(o.y - t.y) < 2)) continue;
      things.push({ type: 'night_fern', ...t, variant: things.length % 2, items: [['frost_fern', 1]] });
    }
    return things.length >= 3 ? { things } : null;
  },
  tracks(world, map, rng, season) {
    const { ok, list } = openTiles(world, map);
    const gate = map.spawn('south') || Object.values(map.spawns)[0];
    const far = (t) => Math.abs(t.x - gate.x) + Math.abs(t.y - gate.y);
    const starts = list.filter((t) => far(t) <= 10);
    const ends = list.filter((t) => far(t) > 12 && far(t) <= 36);
    for (let tries = 0; tries < 12 && starts.length && ends.length; tries++) {
      const from = pick(starts, rng);
      const to = pick(ends, rng);
      const way = findPath(map, from, to, { maxNodes: 4000 });
      if (!way || way.length < TRACKS.steps[0] || way.length > TRACKS.steps[1]) continue;
      const animal = Math.floor(rng() * TRACKS.animals.length);
      const things = [];
      for (let i = 0; i < way.length - 1; i += TRACKS.every) {
        const t = way[i];
        if (!ok(t.x, t.y)) continue; // the trail skips paths, stones and anything in the way
        const n = way[Math.min(way.length - 1, i + 1)];
        const dir = n.y < t.y ? 0 : n.x > t.x ? 1 : n.y > t.y ? 2 : 3;
        things.push({ type: 'night_print', ...t, variant: animal * 4 + dir });
      }
      if (things.length < 5) continue;
      const items = {};
      const add = (id) => { items[id] = (items[id] || 0) + 1; };
      for (let k = 0; k < 3; k++) add(pick(TRACKS.forage[season], rng));
      for (let k = 0; k < 2; k++) add(pick(TRACKS.trinkets, rng));
      things.push({ type: 'night_hollow', x: to.x, y: to.y, variant: animal, items: Object.entries(items) });
      return { things };
    }
    return null;
  },
};

const NightMethods = {
  nightState() {
    return (this.nights ||= freshNights());
  },

  /** A festival (any, whatever it needs) or the player's own wedding on this day index. */
  nightSpecial(day) {
    if (day < 1) return false;
    const d = dateOf(day);
    return !!festivalOn(d.seasonKey, d.day, { lanterns: 12 }) || this.romance?.wedding?.day === day;
  },

  /** Growing crops on the open farm (never the greenhouse). */
  nightCrops() {
    return this.farming.soilIn('farm').filter((e) => e.soil.crop && !e.soil.crop.dead && !e.soil.crop.ready);
  },

  nightReady(kind) {
    if (kind === 'moths' && this.nightCrops().length < MOTHS.minCrops) return false;
    return NIGHT_EVENTS[kind].maps.some((id) => this.discovered.has(id));
  },

  /** After World.endDay: old finds go, and once in a while something new has happened. weather: last night's. → notes */
  nightMorning(weather) {
    const st = this.nightState();
    const day = this.dayIndex();
    if (st.event && (day >= st.event.day + NIGHT_EVENTS[st.event.kind].days || day < st.event.day)) st.event = null;
    const season = this.clock.seasonKey;
    const night = rollNight({ seed: this.seed, day, last: st.last, prev: st.prev, season, weather, special: (d) => this.nightSpecial(d), ready: (k) => this.nightReady(k) });
    return night ? this.nightHappens(night.kind, night.rng) : [];
  },

  /** Lay one event out on the first of its maps with room. No room: it simply does not happen. → notes */
  nightHappens(kind, rng = mulberry32(hashString(`nights|${this.seed}|${this.dayIndex()}|${kind}`))) {
    const spec = NIGHT_EVENTS[kind];
    const st = this.nightState();
    for (const id of spec.maps) {
      if (!this.discovered.has(id)) continue;
      const map = this.getMap(id);
      const got = LAYOUT[kind](this, map, rng, this.clock.seasonKey);
      if (!got) continue;
      const day = this.dayIndex();
      st.event = { kind, day, map: id, things: got.things };
      st.last = day;
      st.prev = kind;
      this.nightSeen(kind);
      const home = id === 'farm' ? map.spawn('start') : null;
      const where = home && got.at ? compass(got.at.x - home.x, got.at.y - home.y) : '';
      const place = where ? `in the grass ${where} of the house` : got.place || '';
      return [spec.note.replace('{where}', where).replace('{place}', place)];
    }
    return [];
  },

  nightSeen(id) {
    const seen = this.nightState().seen;
    if (seen[id]) return false;
    seen[id] = this.dayIndex();
    return true;
  },

  // ---- on the map ------------------------------------------------------------------------------------
  stripNights() {
    for (const map of this.maps.values()) {
      if (!map.objects.some((o) => o.nightRuntime)) continue;
      map.objects = map.objects.filter((o) => !o.nightRuntime);
      map.computeSolidity();
      invalidate(map);
    }
  },

  /** Put the current event's things on a loaded map. One whose tile has been taken waits out of sight. Idempotent. */
  dressNight(map) {
    const e = this.nightState().event;
    const had = map.objects.some((o) => o.nightRuntime);
    if (had) map.objects = map.objects.filter((o) => !o.nightRuntime);
    let n = 0;
    if (e && e.map === map.id && !this._nightsOff) {
      if (had) map.computeSolidity();
      for (const t of e.things) {
        const def = OBJECT_TYPES[t.type];
        const spec = PLACED[t.type];
        if (!def || !spec || !map.inBounds(t.x, t.y) || map.isSolid(t.x, t.y) || !BANK.has(map.groundAt(t.x, t.y))) continue;
        if (this.mapState.objectAt(map, t.x, t.y) || this.farming.soilAt(map.id, t.x, t.y)) continue;
        if (def.solid && map.id === 'farm' && this.robots.list.some((r) => r.tx === t.x && r.ty === t.y)) continue;
        map.objects.push({
          id: `${map.id}:${t.type}:${t.x},${t.y}`, type: t.type, tx: t.x, ty: t.y, fw: 1, fh: 1, solid: def.solid, variant: t.variant || 0,
          interact: { kind: 'night_find', label: spec.label }, name: spec.name, data: t, openings: null, fadeBehind: false, interactArea: null, nightRuntime: true,
        });
        n++;
      }
    }
    if (!n && !had) return;
    map.computeSolidity();
    invalidate(map);
  },

  dressNights() {
    for (const map of this.maps.values()) this.dressNight(map);
  },

  /** Take things (by test) out of the event and off their map. */
  nightClear(test) {
    const e = this.nightState().event;
    if (!e) return;
    e.things = e.things.filter((t) => !test(t));
    const map = this.maps.get(e.map);
    if (!map) return;
    map.objects = map.objects.filter((o) => !(o.nightRuntime && test(o.data)));
    map.computeSolidity();
    invalidate(map);
  },

  // ---- things you do ------------------------------------------------------------------------------------
  /** Hand over everything or nothing: tried on a copy of the bag first, so a full bag never loses any of it. */
  nightGive(items) {
    const trial = this.inventory.constructor.from(this.inventory.serialize(), this.inventory.size);
    if (items.some(([id, n]) => trial.add(id, n) > 0)) return false;
    for (const [id, n] of items) this.giveItem(id, n);
    return true;
  },

  /** Interact with something the night left. → { ok, msg? , lines? } */
  nightTouch(obj) {
    const t = obj?.data;
    if (!obj?.nightRuntime || !this.nightState().event?.things.includes(t)) return { ok: false };
    if (t.type === 'night_star') return { ok: true, lines: ['A pale stone about the size of a loaf, still a little warm. It hums when you put your hand on it.', 'A pickaxe would open it.'] };
    if (t.type === 'night_print') {
      const animal = TRACKS.animals[Math.floor((t.variant || 0) / 4)] || 'fox';
      const end = this.nightState().event.things.find((o) => o.type === 'night_hollow');
      return { ok: true, msg: end ? `${animal === 'fox' ? 'Fox' : animal === 'hare' ? 'Hare' : 'Badger'} prints, quite fresh. They wander off to the ${compass(end.x - t.x, end.y - t.y)}.` : 'Prints, already fading.' };
    }
    const items = t.items || [];
    if (!this.nightGive(items)) return { ok: false, msg: 'Your bag is full. It will keep for a day or two.' };
    for (const [id] of items) {
      if (FORAGE[id]) {
        this.forageFound[id] = (this.forageFound[id] || 0) + 1;
        this.noteForage(id);
      } else if (id === 'frost_fern') this.story.foraged += 1;
    }
    this.gainXp('foraging', XP.forage);
    this.nightClear((o) => o === t || (t.type === 'night_hollow' && o.type === 'night_print')); // the trail has done its work
    const list = items.map(([id, n]) => (n > 1 ? `${n} ${ITEMS[id].name}` : ITEMS[id].name)).join(', ');
    if (t.type === 'night_parcel') return { ok: true, lines: ['Waxed cloth, good string, and a note tucked under the knot.', PARCELS[t.note]?.note || '"For whoever finds this."', `Inside: ${list}.`] };
    if (t.type === 'night_hollow') return { ok: true, lines: [`At the end of the trail: ${TRACKS.hollow[TRACKS.animals[t.variant]] || 'a snug little hollow'}.`, `A few things have been pushed to the front, as if for a guest. ${list}.`] };
    return { ok: true, msg: t.type === 'night_windfall' ? `Windfall: ${list}.` : `Found a ${list}.` };
  },

  /** A tool on the fallen star (any pickaxe). An actions-style result. */
  hitStar(obj, item) {
    if (item.tool !== 'pickaxe') return { ok: true, anim: item.tool, bonk: true };
    const cost = Math.max(0, (item.energy || 0) - (this.skillEnergyCut?.('pickaxe') || 0));
    if (cost && this.player.energy < cost) return { ok: false, msg: "You're too tired. Rest, or eat something." };
    const hits = (this.mapState.hits.get(obj.id) || 0) + 1 + (item.tier || 0);
    if (hits < STAR.hp) {
      this.player.energy = Math.max(0, this.player.energy - cost);
      this.mapState.hits.set(obj.id, hits);
      return { ok: true, anim: 'pickaxe', hit: obj };
    }
    const items = obj.data.items?.length ? obj.data.items : [['skyglass', 1]];
    if (!this.nightGive(items)) return { ok: true, anim: 'pickaxe', bonk: true, msg: 'It is about to crack, but your bag is full. Make some room first.' };
    this.player.energy = Math.max(0, this.player.energy - cost);
    this.mapState.hits.delete(obj.id);
    this.gainXp('mining', STAR.xp);
    this.nightClear((o) => o === obj.data);
    return { ok: true, anim: 'pickaxe', broke: obj, gained: items, msg: 'The star cracks open with one clear note. Skyglass!' };
  },

  // ---- evening sights -------------------------------------------------------------------------------------
  /** The sight planned for this evening (cached per day), whatever the hour or place. */
  sightTonight() {
    const day = this.dayIndex();
    const key = `${this.seed}|${day}|${this.weather.today}`;
    if (this._sight?.key !== key) this._sight = { key, sight: sightFor({ seed: this.seed, day, season: this.clock.seasonKey, dayOfSeason: this.clock.day, weather: this.weather.today, festival: this.nightSpecial(day) }) };
    return this._sight.sight;
  },

  /** What is in the sky (or over the water) right here, right now: { id, strong } or null. */
  sightNow() {
    const map = this.map;
    if (!map || map.indoor || map.mine) return null;
    const s = this.sightTonight();
    const m = this.clock.minutes;
    if (!s || m < s.from || m >= s.to) return null;
    const maps = NIGHT_SIGHTS[s.id].maps;
    return maps && !maps.includes(map.id) ? null : s;
  },

  sightTick() {
    const s = this.sightNow();
    const day = this.dayIndex();
    if (!s || this._sightTold === day) return;
    this._sightTold = day;
    this.nightSeen(s.id);
    this.game?.toast?.(NIGHT_SIGHTS[s.id].toast, 3);
  },

  /** This morning's dozing moths: [{ x, y, seed, fly: null | 0..1 }] in world pixels. Cosmetic; they leave when you come near. */
  mothsOnCrops(mapId, time) {
    const e = this.nightState().event;
    if (!e || e.kind !== 'moths' || e.map !== mapId || e.day !== this.dayIndex()) return [];
    if (this._mothFly?.day !== e.day) this._mothFly = { day: e.day, at: new Map() };
    const at = this._mothFly.at;
    const late = this.clock.minutes >= MOTHS.leaveAt;
    const out = [];
    e.things.forEach((t, i) => {
      const x = t.x * TILE + 8;
      const y = t.y * TILE + 6;
      if (!at.has(i) && (late || Math.hypot(this.player.x - x, this.player.y - y) < MOTH_SCARE)) at.set(i, time);
      const fly = at.has(i) ? Math.max(0, (time - at.get(i)) / MOTH_FLIGHT) : null;
      out.push({ x, y, seed: t.x * 31 + t.y, fly });
    });
    return out;
  },

  /** The Strange nights page of the Collections journal. */
  strangeNights() {
    const seen = this.nightState().seen;
    const row = (id, d) => ({ id, icon: d.icon, name: d.name, got: !!seen[id], count: 0, rare: false, note: seen[id] ? d.done : d.hint });
    return [...NIGHT_ORDER.map((id) => row(id, NIGHT_EVENTS[id])), ...SIGHT_ORDER.map((id) => row(id, NIGHT_SIGHTS[id]))];
  },
};

export function installNights(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(NightMethods)) W[k] = fn;
  const wrap = (name, make) => {
    W[name] = make(W[name]);
  };
  wrap('getMap', (base) => function getMap(id) {
    const fresh = !this.maps.has(id);
    const map = base.call(this, id);
    if (fresh && this.nightState().event?.map === id) this.dressNight(map);
    return map;
  });
  wrap('endDay', (base) => function endDay(opts) {
    const weather = this.weather.today;
    let r;
    this.stripNights();
    this._nightsOff = true;
    try {
      r = base.call(this, opts);
      const notes = this.nightMorning(weather);
      if (notes.length && r) r.notes = [...(r.notes || []), ...notes];
    } finally {
      this._nightsOff = false;
    }
    this.dressNights();
    return r;
  });
  wrap('tick', (base) => function tick(dt) {
    const r = base.call(this, dt);
    this.sightTick();
    return r;
  });
  wrap('isMineObject', (base) => function isMineObject(obj) {
    return !!obj?.nightRuntime || base.call(this, obj);
  });
  wrap('mineHit', (base) => function mineHit(map, obj, item) {
    if (!obj?.nightRuntime) return base.call(this, map, obj, item);
    return obj.type === 'night_star' ? this.hitStar(obj, item) : { ok: true, anim: item.tool, bonk: true };
  });
  // The list appears once something strange has happened. It is a keepsake, not a goal: it never counts towards completion.
  wrap('collectionPages', (base) => function collectionPages() {
    const pages = base.call(this);
    if (this._noNightPage || !Object.keys(this.nightState().seen).length) return pages;
    const entries = this.strangeNights();
    return [...pages, { key: 'nights', label: 'Strange nights', short: 'Nights', entries, done: entries.filter((e) => e.got).length, total: entries.length }];
  });
  wrap('completion', (base) => function completion() {
    this._noNightPage = true;
    try {
      return base.call(this);
    } finally {
      this._noNightPage = false;
    }
  });
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.nights = JSON.parse(JSON.stringify(this.nightState()));
    return s;
  });
  wrap('load', (base) => function load(state) {
    this.nights = cleanNights(state?.nights); // before the maps are built
    return base.call(this, state);
  });
}
