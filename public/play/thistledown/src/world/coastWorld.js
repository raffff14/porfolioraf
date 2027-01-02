// World section: Wendmouth Strand (tides, rock pools, the sandbar, storm wash-up, sea fishing) and the Glimmer Dell
// (the hawthorn tangle, rare forage, ancient stumps, summer glow-moths). Installed onto World.prototype by
// installCoast (World.js); a few existing methods are wrapped, never replaced (each wrapper calls the original).
//
// Tides: the coast map lists its tidal tiles (map.tidal). They are sand at low water and sea at high water; World
// rewrites those ground tiles in place when the tide turns and puts the rock pools, the sandbar finds and the sea
// chest on the map only while the tide is out. Anyone caught on the flats by the rising tide wades back to the strand.
// Saved state (save key `shore`, optional): which pools were searched this low tide, which sandbar finds were taken,
// when each ancient stump was felled and which moth swarms were visited tonight. Older saves simply have none.
// Lore rule: nothing here touches the Wayfinder Lanterns.
import { tideAt, lowTideKey, lowWindows } from '../systems/Tides.js';
import { POOL_LOOT, FLATS_LOOT, FLATS_FINDS, WASHUP, DRIFTWOOD_DROPS, SEA_CHEST, SHORE_FORAGE, DELL_RARE, DELL_FORAGE_PER_DAY, TANGLE, ANCIENT_STUMP, GLOW_MOTHS } from '../data/shore.js';
import { FISH } from '../data/fish.js';
import { FORAGE } from '../data/animals.js';
import { ITEMS } from '../data/items.js';
import { XP } from '../data/skills.js';
import { candidates } from '../systems/Fishing.js';
import { walkable } from '../systems/Pathfinding.js';
import { OBJECT_TYPES } from './objects.js';
import { invalidate } from './MapState.js';
import { T } from './tiles.js';
import { mulberry32, hashString, TILE } from '../core/util.js';

export const COAST = 'wendmouth';
export const DELL = 'dell';
const DELL_RECIPES = ['heartwood_bench', 'tide_chime'];
const CUT_TYPES = new Set(['thorn_tangle', 'ancient_stump']);

/** Weighted pick from [[id, weight], ...]. */
function pick(table, rng) {
  let r = rng() * table.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of table) {
    if (r < w) return id;
    r -= w;
  }
  return table[table.length - 1][0];
}

const fmt = (m) => {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(Math.floor(m % 60 / 5) * 5).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

/** An object World puts on a map for a while (never saved, never in mapState). */
function runtimeObject(map, type, x, y, extra = {}) {
  const def = OBJECT_TYPES[type];
  return {
    id: `${map.id}:${type}:${x},${y}`, type, tx: x, ty: y, fw: def.fw, fh: def.fh, solid: def.solid, variant: 0,
    interact: null, name: null, data: {}, openings: null, fadeBehind: false, interactArea: null, shoreRuntime: true, ...extra,
  };
}

const freshState = () => ({ pools: {}, picked: { key: null, n: [] }, stumps: {}, moths: { day: -1, done: [] }, chest: false });

const CoastMethods = {
  // ---- state --------------------------------------------------------------------------------------
  shoreState() {
    this._shore ||= freshState();
    return this._shore;
  },

  serializeShore() {
    return JSON.parse(JSON.stringify(this.shoreState()));
  },

  loadShore(d) {
    const s = freshState();
    if (d && typeof d === 'object') {
      for (const [k, v] of Object.entries(d.pools || {})) if (typeof v === 'string') s.pools[k] = v;
      if (typeof d.picked?.key === 'string' && Array.isArray(d.picked.n)) s.picked = { key: d.picked.key, n: d.picked.n.filter(Number.isInteger) };
      for (const [k, v] of Object.entries(d.stumps || {})) if (Number.isFinite(v)) s.stumps[k] = v;
      if (Number.isFinite(d.moths?.day) && Array.isArray(d.moths.done)) s.moths = { day: d.moths.day, done: d.moths.done.filter(Number.isInteger) };
    }
    this._shore = s;
    this._shoreTide = undefined;
    this._mothsOut = undefined;
  },

  // ---- tides --------------------------------------------------------------------------------------
  tideNow() {
    return tideAt(this.dayIndex(), this.clock.minutes);
  },

  lowKeyNow() {
    return lowTideKey(this.dayIndex(), this.clock.minutes);
  },

  /** Lines for the tide board on the strand. */
  tideBoard() {
    const low = this.tideNow() === 'low';
    const wins = lowWindows(this.dayIndex());
    const list = wins.map((w) => `${fmt(w.from)} - ${w.to >= 1560 ? '2:00 am' : fmt(w.to)}`).join(' and ');
    return [
      'TIDE BOARD - WENDMOUTH STRAND',
      low ? 'The tide is OUT: the rock pools, the flats and the sandbar are uncovered.' : 'The tide is IN: the flats and the sandbar are under water.',
      `Low water today: ${list || 'none'}. The tides run about an hour later each day.`,
    ];
  },

  /** Sandbar and flats finds for one low tide: deterministic per save and tide, minus the ones already taken. */
  flatsFinds(map, key) {
    if (!map.cache.flatSpots) {
      const busy = new Set();
      for (const o of map.objects) if (!o.placed && !o.shoreRuntime) for (let y = o.ty; y < o.ty + o.fh; y++) for (let x = o.tx; x < o.tx + o.fw; x++) busy.add(y * map.w + x);
      for (const p of map.tidePools || []) busy.add(p.y * map.w + p.x).add(p.y * map.w + p.x + 1);
      if (map.seaChest) busy.add(map.seaChest.y * map.w + map.seaChest.x);
      map.cache.flatSpots = map.tidal.filter((i) => !busy.has(i));
    }
    const spots = map.cache.flatSpots;
    const rng = mulberry32(hashString(`${this.seed}:flats:${key}`));
    const n = FLATS_FINDS[0] + Math.floor(rng() * (FLATS_FINDS[1] - FLATS_FINDS[0] + 1));
    const out = [];
    const used = new Set();
    for (let k = 0; k < n * 6 && out.length < n && spots.length; k++) {
      const i = spots[Math.floor(rng() * spots.length)];
      const item = pick(FLATS_LOOT, rng);
      if (used.has(i)) continue;
      used.add(i);
      out.push({ n: out.length, x: i % map.w, y: Math.floor(i / map.w), item });
    }
    return out;
  },

  /** Lay the map out for the tide: ground, pools, finds, the sea chest. Idempotent. */
  applyTide(map, tide = this.tideNow()) {
    const low = tide === 'low';
    for (const i of map.tidal) map.ground[i] = low ? T.SAND : T.WATER;
    const keep = map.objects.filter((o) => !o.shoreRuntime);
    const add = [];
    if (low) {
      const st = this.shoreState();
      const key = this.lowKeyNow();
      (map.tidePools || []).forEach((p, n) => {
        const stocked = st.pools[n] !== key;
        add.push(runtimeObject(map, 'rock_pool', p.x, p.y, { name: 'Rock Pool', variant: stocked ? 1 : 0, data: { pool: n }, interact: { kind: 'rock_pool', label: stocked ? 'Search' : 'Look' } }));
      });
      if (map.seaChest && !this.flags['coast.chest']) add.push(runtimeObject(map, 'sea_chest', map.seaChest.x, map.seaChest.y, { name: 'Sea Chest', interact: { kind: 'sea_chest', label: 'Open' } }));
      const taken = st.picked.key === key ? new Set(st.picked.n) : new Set();
      const blocked = (x, y) => keep.some((o) => x >= o.tx && x < o.tx + o.fw && y >= o.ty && y < o.ty + o.fh);
      for (const f of this.flatsFinds(map, key)) {
        if (taken.has(f.n) || blocked(f.x, f.y)) continue;
        add.push(runtimeObject(map, 'forage', f.x, f.y, { data: { item: f.item, find: f.n }, interact: { kind: 'forage', label: 'Pick up' } }));
      }
    }
    map.objects = [...keep, ...add];
    map.tide = tide;
    map.computeSolidity();
    const spots = map.cache.flatSpots;
    map.cache = {}; // ground, objects and minimap all repaint
    if (spots) map.cache.flatSpots = spots;
  },

  /** Is the player standing somewhere the rising tide has cut off? Then wade back to the strand. */
  rescueFromTide(map) {
    if (this.map !== map) return false;
    const start = map.spawn('west');
    if (!start) return false;
    const seen = new Uint8Array(map.w * map.h);
    const q = [start.y * map.w + start.x];
    seen[q[0]] = 1;
    for (let qi = 0; qi < q.length; qi++) {
      const x = q[qi] % map.w;
      const y = Math.floor(q[qi] / map.w);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!map.inBounds(nx, ny) || seen[ny * map.w + nx] || !walkable(map, nx, ny)) continue;
        seen[ny * map.w + nx] = 1;
        q.push(ny * map.w + nx);
      }
    }
    const t = this.playerTile();
    if (map.inBounds(t.x, t.y) && seen[t.y * map.w + t.x] && !map.isSolid(t.x, t.y)) return false;
    let best = null;
    let bestD = Infinity;
    for (const i of q) {
      const x = i % map.w;
      const y = Math.floor(i / map.w);
      if (map.warps.some((w) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h)) continue;
      const d = Math.hypot(x - t.x, y - t.y);
      if (d < bestD) {
        bestD = d;
        best = { x, y };
      }
    }
    const to = best || map.spawn('strand') || start;
    this.player.place(to.x * TILE + 8, to.y * TILE + 12, 'up');
    this.player.energy = Math.max(0, this.player.energy - 5);
    this.game?.toast?.('The tide comes in! You splash back to dry sand, soaked to the knees.', 3);
    return true;
  },

  // ---- the Glimmer Dell -------------------------------------------------------------------------------
  mothsOut() {
    const m = this.clock.minutes;
    const wet = ['rain', 'storm'].includes(this.weather.today);
    return this.clock.seasonKey === GLOW_MOTHS.season && m >= GLOW_MOTHS.from && m < GLOW_MOTHS.to && !wet;
  },

  stumpResting(obj) {
    const felled = this.shoreState().stumps[obj.id];
    return Number.isFinite(felled) && this.dayIndex() < felled + ANCIENT_STUMP.regrowDays;
  },

  /** Stumps show whether they have regrown; glow-moths come out on summer nights. Idempotent. */
  dressDell(map) {
    const st = this.shoreState();
    for (const o of map.objects) if (o.type === 'ancient_stump') o.variant = this.stumpResting(o) ? 1 : 0;
    map.objects = map.objects.filter((o) => !o.shoreRuntime);
    if (this.mothsOut()) {
      const done = st.moths.day === this.dayIndex() ? st.moths.done : [];
      (map.mothSpots || []).forEach((p, n) => {
        if (done.includes(n)) return;
        if (map.objects.some((o) => p.x >= o.tx && p.x < o.tx + o.fw && p.y >= o.ty && p.y < o.ty + o.fh)) return;
        map.objects.push(runtimeObject(map, 'glow_moths', p.x, p.y, { name: 'Glow-moths', data: { swarm: n }, interact: { kind: 'glow_moths', label: 'Hold out your hands' } }));
      });
    }
    map.computeSolidity();
    invalidate(map);
  },

  /** Keep cached coast/dell maps in step with the clock (called every tick, on entering a map and after loading). */
  shoreTick() {
    const tide = this.tideNow();
    const key = this.lowKeyNow();
    if (tide !== this._shoreTide || key !== this._shoreKey) {
      const turned = this._shoreTide !== undefined && tide !== this._shoreTide;
      this._shoreTide = tide;
      this._shoreKey = key;
      for (const map of this.maps.values()) {
        if (!map.tidal) continue;
        this.applyTide(map, tide);
        if (this.map === map) {
          this.game?.bus.emit('map:rebuilt', { map });
          if (turned && tide === 'high') this.rescueFromTide(map);
          else if (turned) this.game?.toast?.('The tide is going out.', 2.4);
        }
      }
    }
    const moths = this.mothsOut();
    if (moths !== this._mothsOut) {
      this._mothsOut = moths;
      const dell = this.maps.get(DELL);
      if (dell) this.dressDell(dell);
    }
  },

  /** Newly built coast/dell maps are laid out for the current tide and hour. */
  shoreDress(map) {
    if (map.tidal) this.applyTide(map);
    if (map.id === DELL) this.dressDell(map);
  },

  // ---- things you do --------------------------------------------------------------------------------
  /** Search a rock pool (once per pool per low tide). */
  searchPool(obj) {
    const st = this.shoreState();
    const key = this.lowKeyNow();
    const n = obj.data?.pool;
    if (!key) return { ok: false, msg: 'The pool is under the tide.' };
    if (st.pools[n] === key) return { ok: false, msg: 'Just weed and a sulking anemone. The next low tide will bring more.' };
    const item = pick(POOL_LOOT, this.rng());
    if (this.giveItem(item, 1) > 0) return { ok: false, msg: 'Your bag is full.' };
    st.pools[n] = key;
    this.gainXp('foraging', XP.forage);
    this.story.foraged += 1;
    obj.variant = 0;
    obj.interact = { kind: 'rock_pool', label: 'Look' };
    if (this.map) invalidate(this.map);
    if (!this.flags['coast.pool']) {
      this.flags['coast.pool'] = true;
      this.checkQuests();
    }
    return { ok: true, item, msg: `You found ${ITEMS[item].name === 'Prism Shell' ? 'a Prism Shell! It throws rainbows across the water' : `a ${ITEMS[item].name}`} in the rock pool.` };
  },

  openSeaChest(obj) {
    if (this.flags['coast.chest']) return { lines: ['An empty chest, full of sand.'] };
    for (const [id, n] of SEA_CHEST.items) if (!this.inventory.canAdd(id, n)) return { lines: ['A salt-crusted chest, half buried in the bar. Make room in your bag before you open it.'] };
    this.flags['coast.chest'] = true;
    this.money += SEA_CHEST.gold;
    for (const [id, n] of SEA_CHEST.items) this.giveItem(id, n);
    const map = this.map;
    if (map) {
      map.objects = map.objects.filter((o) => o !== obj);
      map.computeSolidity();
      invalidate(map);
    }
    this.checkQuests();
    return { lines: ['A salt-crusted sea chest, half buried at the far end of the bar. The lid gives with a groan.', `Inside: ${SEA_CHEST.gold}g in old purses, three worn coins and a weathered map of the valley.`] };
  },

  gatherDriftwood(obj) {
    const rng = this.rng();
    const got = [];
    for (const [id, min, max, chance = 1] of DRIFTWOOD_DROPS) if (rng() <= chance) got.push([id, min + Math.floor(rng() * (max - min + 1))]);
    for (const [id, n] of got) if (!this.inventory.canAdd(id, n)) return { ok: false, msg: 'Your bag is full.' };
    for (const [id, n] of got) this.giveItem(id, n);
    this.gainXp('foraging', 3);
    this.mapState.removeObject(this.map, obj);
    return { ok: true, gained: got, msg: `Driftwood: ${got.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ')}.` };
  },

  /** Picking up a shore find, a dell find or something the storm left (see the pickForage wrapper). */
  pickShoreFind(obj) {
    const id = obj.data?.item;
    if (!ITEMS[id]) return { ok: false };
    if (this.giveItem(id, 1) > 0) return { ok: false, msg: 'Your bag is full.' };
    const forage = SHORE_FORAGE.includes(id) || !!FORAGE[id];
    this.gainXp('foraging', XP.forage);
    this.story.foraged += 1;
    const twice = forage && this.rng()() < this.skills.mods().doubleForage && this.giveItem(id, 1) === 0;
    const mapId = obj.id.split(':')[0];
    const map = this.getMap(mapId);
    if (obj.shoreRuntime) {
      const st = this.shoreState();
      const key = this.lowKeyNow();
      if (st.picked.key !== key) st.picked = { key, n: [] };
      if (Number.isInteger(obj.data.find)) st.picked.n.push(obj.data.find);
      map.objects = map.objects.filter((o) => o !== obj);
      map.computeSolidity();
      invalidate(map);
    } else this.mapState.removeObject(map, obj);
    const name = ITEMS[id].name;
    return { ok: true, msg: twice ? `Found two ${name}s!` : obj.data?.wash ? `The storm left a ${name} on the sand!` : `Found a ${name}.` };
  },

  tangleLook() {
    const axe = this.inventory.slots.reduce((best, st) => (st && ITEMS[st.id]?.tool === 'axe' ? Math.max(best, ITEMS[st.id].tier || 0) : best), -1);
    return [
      'An old hawthorn has grown into a wall across a faint deer track. Through the thorns: sunlight, and a meadow beyond.',
      axe >= TANGLE.minTier ? 'Your axe has a good edge now. It might just cut through.' : 'A plain axe would only bounce off. Marta at the smithy could sharpen yours up.',
    ];
  },

  stumpLook(obj) {
    if (this.stumpResting(obj)) return ['The cut is still pale and sweet-smelling. New burls are only just starting; give it a season.'];
    return ['A stump as wide as a cart, older than anything in the valley. Its heart is dark, dense and fragrant.', 'An iron axe or better would reach the heartwood.'];
  },

  /** Hold out your hands to a swarm of glow-moths (once per swarm per night). */
  visitMoths(obj) {
    const st = this.shoreState();
    const day = this.dayIndex();
    if (st.moths.day !== day) st.moths = { day, done: [] };
    const n = obj.data?.swarm;
    if (st.moths.done.includes(n)) return { lines: ['The moths have settled for the night.'] };
    st.moths.done.push(n);
    const lines = ['You hold out your hands. The glow-moths drift down and settle on your fingers, cool and weightless, glowing like little coals.'];
    let got = false;
    if (this.rng()() < GLOW_MOTHS.chance && this.giveItem('glimmer_scale', 1) === 0) {
      got = true;
      lines.push('When they lift away, one has left a Glimmer Scale in your palm.');
    } else lines.push('After a while they lift away together, back into the dark over the meadow.');
    const first = !this.flags['dell.moths'];
    this.flags['dell.moths'] = true;
    if (first) this.checkQuests();
    if (this.map) {
      this.map.objects = this.map.objects.filter((o) => o !== obj);
      this.map.computeSolidity();
      invalidate(this.map);
    }
    return { ok: true, got, lines };
  },

  /** Axe on the hawthorn tangle or an ancient stump. Returns an actions-style result. */
  shoreHit(map, obj, item) {
    const tool = item.tool || 'weapon';
    if (tool !== 'axe') return { ok: true, anim: item.tool, bonk: true };
    const tangle = obj.type === 'thorn_tangle';
    const spec = tangle ? TANGLE : ANCIENT_STUMP;
    if (!tangle && this.stumpResting(obj)) return { ok: true, anim: 'axe', bonk: true, msg: 'Nothing to cut yet. Give the stump a season to grow new burls.' };
    if ((item.tier || 0) < spec.minTier) {
      return { ok: true, anim: 'axe', bonk: true, msg: tangle ? 'The old hawthorn turns your axe. A sharper one would cut through (Marta can upgrade it).' : 'The ancient wood turns your blade. It needs an iron axe or better.' };
    }
    const cost = Math.max(0, (item.energy || 0) - (this.skillEnergyCut?.('axe') || 0));
    if (cost && this.player.energy < cost) return { ok: false, msg: "You're too tired. Rest, or eat something." };
    this.player.energy = Math.max(0, this.player.energy - cost);
    const hits = (this.mapState.hits.get(obj.id) || 0) + 1 + (item.tier || 0);
    if (hits < spec.hp) {
      this.mapState.hits.set(obj.id, hits);
      return { ok: true, anim: 'axe', hit: obj };
    }
    this.mapState.hits.delete(obj.id);
    if (tangle) {
      this.flags['found.dell'] = true;
      this.gainXp('foraging', 6);
      this.refreshMaps();
      this.storyOffersNow?.();
      this.checkQuests();
      return { ok: true, anim: 'axe', broke: obj, gained: [], msg: 'You hack a way through the old hawthorn. A deer track runs on to the north.' };
    }
    const rng = this.rng();
    const gained = [];
    for (const [id, min, max] of spec.drops) gained.push([id, min + Math.floor(rng() * (max - min + 1))]);
    for (const [id, n] of gained) this.giveItem(id, n);
    this.gainXp('foraging', spec.xp);
    this.shoreState().stumps[obj.id] = this.dayIndex();
    obj.variant = 1;
    invalidate(map);
    const learned = DELL_RECIPES.filter((r) => !this.knownRecipes.has(r));
    for (const r of learned) this.knownRecipes.add(r);
    this.flags['dell.stump'] = true;
    this.checkQuests();
    const msg = learned.length ? 'Heartwood! You can now craft a Heartwood Bench and a Tide Chime.' : `Heartwood! (${gained.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ')})`;
    return { ok: true, anim: 'axe', broke: obj, gained, msg };
  },

  // ---- mornings ------------------------------------------------------------------------------------------
  /** Overnight: storm wash-up on the strand, fresh forage in the dell. Returns morning notes. */
  shoreMorning(stormy, seasonChanged) {
    const notes = [];
    const st = this.shoreState();
    const today = this.dayIndex();
    for (const [k, v] of Object.entries(st.pools)) if (+String(v).split(':')[0] < today - 1) delete st.pools[k];
    if (stormy && this.flags[`visited.${COAST}`]) {
      const n = this.washUp();
      if (n) notes.push('Last night\'s storm has thrown driftwood up on Wendmouth Strand. Maybe something else came ashore too.');
    }
    if (this.flags['found.dell']) this.spawnDellForage(seasonChanged);
    const dell = this.maps.get(DELL);
    if (dell) this.dressDell(dell); // a stump that regrew overnight shows standing again
    return notes;
  },

  /** Storm wash-up: driftwood and maybe a treasure on dry sand above the tide line. Returns how many pieces. */
  washUp(rng = this.rng()) {
    const map = this.getMap(COAST);
    const a = map.washArea;
    const tidal = new Set(map.tidal);
    let wood = map.objects.filter((o) => o.type === 'driftwood').length;
    const want = Math.min(WASHUP.maxDriftwood - wood, WASHUP.driftwood[0] + Math.floor(rng() * (WASHUP.driftwood[1] - WASHUP.driftwood[0] + 1)));
    const free = (x, y, w = 1) => {
      for (let i = x; i < x + w; i++) {
        if (map.groundAt(i, y) !== T.SAND || tidal.has(y * map.w + i) || !walkable(map, i, y) || this.mapState.objectAt(map, i, y)) return false;
        if (Object.values(map.spawns).some((s) => s.x === i && s.y === y)) return false;
      }
      return true;
    };
    let placed = 0;
    for (let tries = 0; tries < 120 && placed < want; tries++) {
      const x = a.x + Math.floor(rng() * (a.w - 1));
      const y = a.y + Math.floor(rng() * a.h);
      if (!free(x, y, 2) || !free(x, y + 1, 2)) continue; // keep a walkable row under it
      this.mapState.placeObject(map, 'driftwood', x, y, { variant: Math.floor(rng() * 3) });
      placed++;
      wood++;
    }
    if (rng() < WASHUP.treasureChance) {
      for (let tries = 0; tries < 60; tries++) {
        const x = a.x + Math.floor(rng() * a.w);
        const y = a.y + Math.floor(rng() * a.h);
        if (!free(x, y)) continue;
        this.mapState.placeObject(map, 'forage', x, y, { data: { item: pick(WASHUP.treasure, rng), wash: true } });
        placed++;
        break;
      }
    }
    return placed;
  },

  /** The dell's forage: up to DELL_FORAGE_PER_DAY on the ground, at least one of them a dell rarity in season. */
  spawnDellForage(seasonChanged, rng = this.rng()) {
    const map = this.getMap(DELL);
    const season = this.clock.seasonKey;
    const inSeason = (id) => (DELL_RARE[season] || []).includes(id) || !!FORAGE[id]?.seasons.includes(season);
    const mine = map.objects.filter((o) => o.type === 'forage');
    if (seasonChanged) for (const o of mine) if (!inSeason(o.data?.item)) this.mapState.removeObject(map, o);
    const rare = DELL_RARE[season] || [];
    const common = Object.keys(FORAGE).filter((id) => FORAGE[id].seasons.includes(season));
    let have = map.objects.filter((o) => o.type === 'forage').length;
    let rares = map.objects.filter((o) => o.type === 'forage' && rare.includes(o.data?.item)).length;
    const areas = map.forageAreas || [];
    for (let tries = 0; tries < 80 && have < DELL_FORAGE_PER_DAY && areas.length; tries++) {
      const ar = areas[Math.floor(rng() * areas.length)];
      const x = ar.x + Math.floor(rng() * ar.w);
      const y = ar.y + Math.floor(rng() * ar.h);
      if (!walkable(map, x, y) || this.mapState.objectAt(map, x, y) || ![T.GRASS, T.DEEP_GRASS].includes(map.groundAt(x, y))) continue;
      if (Object.values(map.spawns).some((s) => s.x === x && s.y === y)) continue;
      const item = rare.length && (rares < 1 || (rares < 2 && rng() < 0.3)) ? rare[Math.floor(rng() * rare.length)] : common[Math.floor(rng() * common.length)];
      if (!item) continue;
      this.mapState.placeObject(map, 'forage', x, y, { data: { item } });
      if (rare.includes(item)) rares++;
      have++;
    }
  },

  /** Sea fish only in sea water; some only bite on a low or a high tide. */
  hookSeaFish(water, rng) {
    let ids = candidates(this.fishContext(water));
    const tide = this.tideNow();
    const fit = ids.filter((id) => !FISH[id].tide || FISH[id].tide === tide);
    if (fit.length) ids = fit;
    if (!ids.length) return null;
    const w = ids.map((id) => (FISH[id].rare ? 0.15 : 1) / FISH[id].difficulty);
    let r = rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ids.length; i++) {
      if (r < w[i]) return ids[i];
      r -= w[i];
    }
    return ids[ids.length - 1];
  },
};

/** Install onto World.prototype, wrapping a few existing methods (each wrapper calls the original). */
export function installCoast(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(CoastMethods)) W[k] = fn;
  const wrap = (name, make) => {
    const base = W[name];
    W[name] = make(base);
  };
  wrap('getMap', (base) => function getMap(id) {
    const fresh = !this.maps.has(id);
    const map = base.call(this, id);
    if (fresh && (map.tidal || map.id === DELL)) this.shoreDress(map);
    return map;
  });
  wrap('enter', (base) => function enter(mapId, where) {
    this.shoreTick();
    const first = (mapId === COAST || mapId === DELL) && !this.flags[`visited.${mapId}`];
    const map = base.call(this, mapId, where);
    if (first) {
      this.storyOffersNow?.();
      this.checkQuests();
    }
    return map;
  });
  wrap('tick', (base) => function tick(dt) {
    const r = base.call(this, dt);
    this.shoreTick();
    return r;
  });
  wrap('refreshMaps', (base) => function refreshMaps() {
    base.call(this);
    for (const id of [COAST, DELL]) {
      if (!this.maps.has(id)) continue;
      this.maps.delete(id);
      if (this.map?.id === id) {
        this.map = this.getMap(id);
        this.game?.bus.emit('map:rebuilt', { map: this.map });
      }
    }
  });
  wrap('endDay', (base) => function endDay(opts) {
    const stormy = this.weather.today === 'storm';
    const r = base.call(this, opts);
    const notes = this.shoreMorning(stormy, !!r?.seasonChanged);
    if (notes.length && r) r.notes = [...(r.notes || []), ...notes];
    this.shoreTick();
    return r;
  });
  wrap('pickForage', (base) => function pickForage(obj) {
    const id = obj?.data?.item;
    if (obj?.shoreRuntime || obj?.data?.wash || SHORE_FORAGE.includes(id)) return this.pickShoreFind(obj);
    return base.call(this, obj);
  });
  wrap('isMineObject', (base) => function isMineObject(obj) {
    return CUT_TYPES.has(obj?.type) || base.call(this, obj);
  });
  wrap('mineHit', (base) => function mineHit(map, obj, item) {
    return CUT_TYPES.has(obj?.type) ? this.shoreHit(map, obj, item) : base.call(this, map, obj, item);
  });
  wrap('hookFish', (base) => function hookFish(water, rng = this.rng()) {
    return water === 'sea' ? this.hookSeaFish(water, rng) : base.call(this, water, rng);
  });
  wrap('landFish', (base) => function landFish(id, size, perfect) {
    const r = base.call(this, id, size, perfect);
    if (FISH[id]?.water.includes('sea') && !this.flags['coast.seafish']) {
      this.flags['coast.seafish'] = true;
      this.checkQuests();
    }
    return r;
  });
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.shore = this.serializeShore();
    return s;
  });
  wrap('load', (base) => function load(state) {
    this.loadShore(state?.shore);
    return base.call(this, state);
  });
}
