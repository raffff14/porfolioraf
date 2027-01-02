import { MAP_DEFS, START } from './maps/index.js';
import { Player } from '../entities/Player.js';
import { bodyHits, moveBody } from './collision.js';
import { TILE, mulberry32, hashString } from '../core/util.js';
import { MapState } from './MapState.js';
import { Clock } from '../systems/Clock.js';
import { WeatherState, WEATHER } from '../systems/Weather.js';
import { Inventory } from '../systems/Inventory.js';
import { Farming } from '../systems/Farming.js';
import { shippingSummary } from '../systems/Economy.js';
import { STARTING_INVENTORY, STARTING_MONEY } from '../data/items.js';
import { RECIPES } from '../data/recipes.js';
import { PowerGrid, sunElevation, solarFactor } from '../systems/PowerGrid.js';
import { Automation } from '../systems/Automation.js';
import { SMART_DEVICES, ACTIONS } from '../data/smarthome.js';
import { DEVICES } from '../data/energy.js';
import { POWER_MAPS } from './actions.js';
import { NpcManager } from './Npcs.js';
import { RobotFleet, dockKey, parkTile } from '../systems/Robots.js';
import { ROBOTS, ROBOT_DEVICES, UPGRADES, DOCK_CAPACITY, PAD_CAPACITY, EXPLORE_SITES, CACHE_LOOT, CACHES_PER_SURVEY } from '../data/robots.js';
import { CROPS } from '../data/crops.js';
import { ITEMS } from '../data/items.js';
import { T } from './tiles.js';
import { walkable } from '../systems/Pathfinding.js';
import { NPCS } from '../data/npcs.js';
import { DIALOGUE } from '../data/dialogue.js';
import { Relationships, giftable, MAX_HEARTS } from '../systems/Relationships.js';
import { pickLine, pendingEvent, giftReaction } from '../systems/Talk.js';
import { gossipLines, rippleGift } from '../systems/Gossip.js'; // Phase 2: village gossip + friendship ripple
import { WEEKDAYS } from '../systems/Clock.js';
import { Factory } from '../systems/Industry.js';
import { INDUSTRY, DIR_ORDER, turn, recipeFor, MACHINE_INPUT_CAP } from '../data/industry.js';
import { invalidate } from './MapState.js';
import { ResearchLab } from '../systems/Research.js';
import { QuestBook } from '../systems/Quests.js';
import { RESEARCH, WEAR, wearEff, dustEff, SERVICE_FEE } from '../data/research.js';
import { QUESTS } from '../data/quests.js';
import { Orbit } from '../systems/Space.js';
import { Herd } from '../systems/Animals.js';
import { Skills } from '../systems/Skills.js';
import { spawnMonsters, swingBox, boxHits, rollDamage, hitMonster, playerDamage } from '../systems/Combat.js';
import { mineFloor } from './maps/mine.js';
import { MINE_FLOORS, LIFT_EVERY, ROCK_DROPS, ROCK_HP, ORES, GEMS, GEAR, WEAPONS, WEAPON_TYPES, TREASURE, SMELT, TOOL_TIERS, UPGRADE_TOOLS, UPGRADE_DAYS, upgradedId, BASE_HEALTH, HURT_INVULN, KNOCKBACK, CLINIC_FEE, COLLAPSE_HOURS } from '../data/mines.js';
import { XP } from '../data/skills.js';

/** Roll [[id, min, max, chance]] loot; `bonus` raises every chance below 1 (ore/gem luck). */
function rollLoot(table, rng, bonus = 0) {
  const out = [];
  for (const [id, min, max, chance = 1] of table) {
    if (rng() > (chance < 1 ? chance + bonus : chance)) continue;
    out.push([id, min + Math.floor(rng() * (max - min + 1))]);
  }
  return out;
}
import { pickFish, catchQuality } from '../systems/Fishing.js';
import { FISH } from '../data/fish.js';
import { ANIMALS, BUILDINGS, FORAGE, FORAGE_PER_DAY } from '../data/animals.js';
import { DISHES, LETTERS, INGREDIENT_TAGS } from '../data/cooking.js';
import { SATELLITES, SPACE_DEVICES, SKY, LAUNCH_FEE, PASS_MINUTES } from '../data/space.js';
import { rollWeather } from '../systems/Weather.js';
import { nextDate } from '../systems/Clock.js';
import { installStory } from './storyWorld.js'; // M6
import { installHome } from './homeWorld.js'; // M7
import { FARM_STRUCTURES } from '../data/house.js';

export const REAL_SECONDS_PER_GAME_MINUTE = 0.7; // 6:00 → 2:00 is ~14 real minutes
export const MAX_ENERGY = 270;
export const HOTBAR_SIZE = 12;

/** Feet position for a spawn tile: horizontally centred, 4px above the tile's bottom edge. */
export function spawnToFeet(s) {
  return { x: s.x * TILE + 8, y: s.y * TILE + 12 };
}

/**
 * Runtime world state: loaded maps, the player, time, weather, inventory, farm and story flags.
 * Everything here round-trips through serialize()/load() into the save file.
 */
export class World {
  constructor(game) {
    this.game = game;
    this.maps = new Map();
    this.player = new Player();
    this.player.maxEnergy = MAX_ENERGY;
    this.player.energy = MAX_ENERGY;
    this.player.water = 0;
    this.discovered = new Set();
    this.flags = {};
    this.playTime = 0;
    this.map = null;
    this.seed = Math.floor(Math.random() * 2 ** 31);
    this.money = STARTING_MONEY;
    this.clock = new Clock();
    this.weather = new WeatherState();
    this.inventory = new Inventory(36);
    this.hotbar = 0;
    this.shipping = [];
    this.farming = new Farming();
    this.mapState = new MapState();
    this.chests = {};
    this.nextChestId = 1;
    this.knownRecipes = new Set(RECIPES.filter((r) => r.unlock === 'start').map((r) => r.id));
    this.power = new PowerGrid();
    this.automation = new Automation();
    this.relationships = new Relationships();
    this.robots = new RobotFleet();
    this.factory = new Factory(); // T5: belts, arms, machines
    this.lab = new ResearchLab(); // T7
    this.orbit = new Orbit(); // T6
    this.resetFarmLife(); // M4
    this.resetMines(); // M5
    this.resetStory(); // M6
    this.resetHome(); // M7
    this.quests = new QuestBook();
    this.ledger = { solarKWh: 0, artisanShipped: 0, repairs: 0, droneGifts: {} };
    this.factoryRunning = false;
    this.caches = []; // T4: buried caches marked by the inspection drone [{ x, y }]
    this.droneReports = [];
    this.useVillagers(NPCS, DIALOGUE);
    this.social = { summary: () => this.socialSummary() };
    this.irrigation = null; // { left, unmet } while the pump runs
    this.quietMinutes = 99;
    this.minuteAcc = 0;
    this.rngCalls = 0;
  }

  // ---- maps -----------------------------------------------------------------
  getMap(id) {
    if (!this.maps.has(id)) {
      const def = MAP_DEFS[id];
      if (!def) throw new Error(`Unknown map "${id}"`);
      const arg = this.mapArg(id); // M6: green/rise dress up for today's festival
      const map = arg === undefined ? def() : def(arg);
      this.applyMapFlags(map); // M6: restoration before/after objects and gates
      this.mapState.apply(map);
      this.clearSoftOnSoil(map); // village redesign: new dressing never sits on a save's tilled soil
      this.maps.set(id, map);
      this.decorateMap(map);
    }
    return this.maps.get(id);
  }

  /** Drop soft (late-added) map dressing that stands on tilled soil from this save. */
  clearSoftOnSoil(map) {
    if (!map.objects.some((o) => o.soft)) return;
    const onSoil = (o) => {
      for (let y = o.ty; y < o.ty + o.fh; y++) for (let x = o.tx; x < o.tx + o.fw; x++) if (this.farming?.soilAt(map.id, x, y)) return true;
      return false;
    };
    const before = map.objects.length;
    map.objects = map.objects.filter((o) => !(o.soft && onSoil(o)));
    if (map.objects.length !== before) map.computeSolidity();
  }

  hasMap(id) {
    return !!MAP_DEFS[id] || (id === 'mine' && this.maps.has('mine'));
  }

  /** Move the player to a map at a named spawn or an explicit {x, y, dir} (feet pixels). */
  enter(mapId, where) {
    const map = this.getMap(mapId);
    let pos;
    if (typeof where === 'string') {
      const s = map.spawn(where) || Object.values(map.spawns)[0];
      if (!s) throw new Error(`Map "${mapId}" has no spawns`);
      pos = { ...spawnToFeet(s), dir: s.dir };
    } else {
      pos = where;
    }
    this.map = map;
    if (POWER_MAPS.includes(map.id) && this.hasPower()) this.applyPowerFlags();
    this.player.place(pos.x, pos.y, pos.dir);
    this.discovered.add(map.id);
    if (map.parent) this.discovered.add(map.parent);
    this.storyEnter(map); // M6
    this.game?.bus.emit('map:enter', { map });
    return map;
  }

  playerTile() {
    return { x: Math.floor(this.player.x / TILE), y: Math.floor((this.player.y - 3) / TILE) };
  }

  /** Tile the player is facing. */
  targetTile() {
    const t = this.playerTile();
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[this.player.dir];
    return { x: t.x + d[0], y: t.y + d[1] };
  }

  // ---- items ----------------------------------------------------------------
  /** Fresh deterministic-per-save RNG (each call returns a new stream). */
  rng() {
    this.rngCalls += 1;
    return mulberry32(hashString(`${this.seed}:${this.clock.year}:${this.clock.season}:${this.clock.day}:${this.clock.minutes}:${this.rngCalls}`));
  }

  /** Add to the bag; returns how many didn't fit. Notifies the HUD feed. */
  giveItem(id, qty = 1, quality = 0) {
    const left = this.inventory.add(id, qty, quality);
    const got = qty - left;
    if (got > 0) this.game?.bus.emit('item:gained', { id, qty: got, quality });
    if (left > 0) this.game?.bus.emit('item:overflow', { id, qty: left });
    return left;
  }

  newChest() {
    const id = `c${this.nextChestId++}`;
    this.chests[id] = new Inventory(36);
    return id;
  }

  newChestInventory() {
    return new Inventory(36);
  }

  get heldStack() {
    return this.inventory.slots[this.hotbar] || null;
  }

  // ---- time -----------------------------------------------------------------
  /** Advance game time by real seconds. Returns { passedOut } when the clock hits 2:00. */
  tick(dt) {
    this.playTime += dt;
    this.minuteAcc += dt / REAL_SECONDS_PER_GAME_MINUTE;
    const whole = Math.floor(this.minuteAcc);
    if (!whole) return { passedOut: false };
    this.minuteAcc -= whole;
    const start = this.clock.minutes;
    const r = this.clock.advance(whole);
    this.stepMinutes(this.clock.minutes - start, start);
    this.farmLifeMinutes(this.clock.minutes - start);
    this.mineMinutes(this.clock.minutes - start);
    if (r.tenMinuteTicks) {
      this.game?.bus.emit('time:tick', { clock: this.clock });
      if (Object.keys(this.quests.active).length) this.checkQuests(); // T7: stat goals can finish mid-day
      this.festivalTick(); // M6
    }
    return { passedOut: !!r.passedOut };
  }

  // ---- energy (T1) ------------------------------------------------------------
  /** Count the energy equipment on the farm's bus (works whether or not the maps are loaded). */
  powerSetup() {
    const s = {
      panels: 0, inverters: 0, batteryIds: [], meter: false, monitors: 0, lamps: 0, wired: false,
      hub: 0, pumps: 0, sprinklers: [], extraKW: 0, docks: [], sensors: { soil: [], light: [], motion: [], weather: [] },
    };
    for (const mapId of POWER_MAPS) {
      for (const p of this.mapState.placed[mapId] || []) {
        if (!DEVICES[p.type]) continue;
        if (p.type === 'solar_panel') s.panels++;
        else if (p.type === 'hybrid_inverter') s.inverters++;
        else if (p.type === 'battery_bank') s.batteryIds.push(`${mapId}:battery_bank:${p.tx},${p.ty}`);
        else if (p.type === 'grid_meter') s.meter = true;
        else if (p.type === 'energy_monitor') s.monitors++;
        else if (p.type === 'electric_lamp') s.lamps++;
        else if (p.type === 'charging_dock' || p.type === 'drone_pad') {
          s.extraKW += ROBOT_DEVICES[p.type].loadKW;
          if (mapId === 'farm') s.docks.push({ x: p.tx, y: p.ty, type: p.type });
        } else if (SPACE_DEVICES[p.type]) {
          s.extraKW += SPACE_DEVICES[p.type].loadKW;
          if (mapId === 'farm') s.station = true;
        } else if (SMART_DEVICES[p.type]) {
          const d = SMART_DEVICES[p.type];
          if (d.kind !== 'pump') s.extraKW += d.loadKW || 0;
          if (p.type === 'smart_hub') s.hub++;
          else if (p.type === 'irrigation_pump') s.pumps++;
          else if (p.type === 'smart_sprinkler' && mapId === 'farm') s.sprinklers.push({ x: p.tx, y: p.ty });
          else if (d.sensor) s.sensors[d.sensor].push({ mapId, x: p.tx, y: p.ty });
        }
      }
    }
    s.wired = s.inverters > 0 || s.meter;
    return s;
  }

  hasPower() {
    return POWER_MAPS.some((m) => (this.mapState.placed[m] || []).some((p) => DEVICES[p.type]));
  }

/** Advance farm machinery by game minutes: power (T1/T2) and, when there are robots, minute by minute with charging. */
  stepMinutes(minutes, start = this.clock.minutes, opts = {}) {
    if (minutes <= 0) return;
    if (this.orbit.sats.length) this.stepSpace(start, minutes);
    const layout = this.factoryLayout();
    if (!this.robots.list.length && !layout.size) {
      this.stepPower(minutes, start, opts);
      return;
    }
    const setup = this.powerSetup();
    const powered = this.hasPower() && setup.wired;
    const fctx = layout.size ? this.factoryCtx(layout) : null;
    for (let i = 0; i < minutes; i++) {
      const t = start + i;
      const ctx = this.robots.list.length ? this.robotCtx(setup, powered) : null;
      const demand = ctx && powered ? this.robots.chargeDemandKW(ctx) : 0;
      const fkw = fctx && powered ? this.factory.demandKW(layout) : 0;
      let frac = 0;
      if (this.hasPower()) {
        this.stepPower(1, t, { ...opts, robotKW: demand + fkw, setup });
        const unmet = this.power.last.unmet || 0;
        frac = demand + fkw > 0 ? Math.max(0, Math.min(1, 1 - unmet / (demand + fkw))) : 1;
      }
      if (ctx) {
        ctx.chargeFrac = frac;
        this.robots.step(t, ctx);
      }
      if (fctx) {
        // the line runs only on full power: a brownout stops belts and machines where they are
        fctx.running = powered && frac > 0.999;
        this.factory.step(fctx);
        this.factoryRunning = fctx.running;
      }
    }
    if (this.robots.list.length) this.applyRobotFlags(setup);
    if (layout.size) this.factoryRender(0);
  }

  // ---- farm life (M4): animals, fishing, foraging, cooking, letters ------------------
  resetFarmLife() {
    this.herd = new Herd();
    this.buffs = { speed: 0, fishing: 0 };
    this.fishRecord = {}; // id -> { caught, biggest }
    this.forageFound = {};
    this.lettersSent = [];
    this.knownDishes = new Set(Object.entries(DISHES).filter(([, d]) => d.learn === 'start').map(([id]) => id));
  }

  serializeFarmLife() {
    return {
      herd: this.herd.serialize(), buffs: { ...this.buffs }, fishRecord: JSON.parse(JSON.stringify(this.fishRecord)),
      forageFound: { ...this.forageFound }, lettersSent: [...this.lettersSent], knownDishes: [...this.knownDishes],
    };
  }

  loadFarmLife(d) {
    this.resetFarmLife();
    if (!d || typeof d !== 'object') return;
    this.herd = Herd.from(d.herd);
    this.buffs = { speed: Math.max(0, +d.buffs?.speed || 0), fishing: Math.max(0, +d.buffs?.fishing || 0) };
    for (const [id, r] of Object.entries(d.fishRecord || {})) if (FISH[id]) this.fishRecord[id] = { caught: +r.caught || 0, biggest: +r.biggest || 0 };
    for (const [id, n] of Object.entries(d.forageFound || {})) if (FORAGE[id]) this.forageFound[id] = +n || 0;
    this.lettersSent = (d.lettersSent || []).filter((id) => LETTERS[id]);
    for (const id of d.knownDishes || []) if (DISHES[id]) this.knownDishes.add(id);
  }

  /** Runtime touches on freshly built maps: the stove cooks, building doors get their spawns. */
  decorateMap(map) {
    this.storyDecorate(map); // M6
    this.homeDecorate(map); // M7
    if (map.id === 'farmhouse') for (const o of map.objects) if (o.type === 'stove') o.interact = { kind: 'cook', label: 'Cook' };
    if (map.id === 'farm') {
      for (const o of map.objects) {
        const b = BUILDINGS[o.type];
        if (!b) continue;
        map.spawns[`door_${o.type}`] = { x: o.tx + b.door, y: o.ty + b.fh, dir: 'down' };
        o.building = !this.isBuilt(o.type);
      }
    }
  }

  isBuilt(type) {
    const p = (this.mapState.placed.farm || []).find((q) => q.type === type);
    return !!p && this.dayIndex() >= (p.data?.builtDay ?? 0);
  }

  farmLifeMinutes(minutes) {
    if (minutes <= 0) return;
    for (const k of ['speed', 'fishing']) this.buffs[k] = Math.max(0, this.buffs[k] - minutes);
    this.updateSpeed();
    const m = this.map;
    if (m && BUILDINGS[m.id] && this.herd.in(m.id).length) {
      const area = m.animalArea || { x: 1, y: 2, w: m.w - 2, h: m.h - 3 };
      const rng = this.rng();
      for (let i = 0; i < Math.min(minutes, 5); i++) {
        for (const a of this.herd.in(m.id)) {
          a.fromX = a.tx;
          a.fromY = a.ty;
        }
        this.herd.wander(m.id, rng, (x, y) => x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h && walkable(m, x, y) && !this.mapState.objectAt(m, x, y));
      }
    }
  }

  applyBuff(buff) {
    for (const [k, mins] of Object.entries(buff || {})) this.buffs[k] = Math.max(this.buffs[k] || 0, mins);
    this.updateSpeed();
  }

  // fishing
  fishingSpot(map, tx, ty) {
    if (map.groundAt(tx, ty) !== T.WATER) return null;
    const z = (map.waterZones || []).find((r) => tx >= r.x && ty >= r.y && tx < r.x + r.w && ty < r.y + r.h);
    return { water: z?.kind || map.waterKind || 'pond' };
  }

  fishContext(water) {
    return { water, season: this.clock.seasonKey, minutes: this.clock.minutes, weather: this.weather.today };
  }

  hookFish(water, rng = this.rng()) {
    return pickFish(this.fishContext(water), rng);
  }

  landFish(id, size, perfect = false) {
    const quality = catchQuality(id, size, perfect);
    const rec = (this.fishRecord[id] ||= { caught: 0, biggest: 0 });
    const record = size > rec.biggest;
    rec.caught += 1;
    this.gainXp('fishing', XP.fish(FISH[id].difficulty, perfect));
    rec.biggest = Math.max(rec.biggest, size);
    this.giveItem(id, 1, quality);
    this.festivalFish(id, size); // M6 derby
    this.game?.bus.emit('fish:caught', { id, size, quality });
    return { item: id, quality, size, record };
  }

  useBait() {
    if (!this.inventory.has('bait')) return false;
    this.inventory.remove('bait', 1);
    return true;
  }

  fishingBandBonus() {
    return (this.buffs.fishing > 0 ? 0.08 : 0) + this.skills.mods().fishBand;
  }

  fishLog() {
    return Object.entries(FISH).map(([id, f]) => ({ id, name: f.name, caught: this.fishRecord[id]?.caught || 0, biggest: this.fishRecord[id]?.biggest || 0 }));
  }

  forageLog() {
    return Object.entries(FORAGE).map(([id, f]) => ({ id, name: f.name, found: this.forageFound[id] || 0 }));
  }

  pickForage(obj) {
    const id = obj.data?.item;
    if (!FORAGE[id]) return { ok: false };
    if (this.giveItem(id, 1) > 0) return { ok: false, msg: 'Your bag is full.' };
    this.forageFound[id] = (this.forageFound[id] || 0) + 1;
    this.noteForage(id); // M6
    this.gainXp('foraging', XP.forage);
    const twice = this.rng()() < this.skills.mods().doubleForage && this.giveItem(id, 1) === 0;
    this.mapState.removeObject(this.getMap(obj.id.split(':')[0]), obj);
    return { ok: true, msg: twice ? `Found two ${FORAGE[id].name}s!` : `Found a ${FORAGE[id].name}.` };
  }

  /** Each morning: fresh forage in season (and last season's withers). */
  spawnForage(seasonChanged) {
    const season = this.clock.seasonKey;
    const pool = Object.keys(FORAGE).filter((id) => FORAGE[id].seasons.includes(season));
    const rng = this.rng();
    const luck = this.todayLuck?.().fx.forage || 0; // Phase 1: a spawn or two more/fewer on lucky/unlucky days
    for (const [mapId, base] of Object.entries(FORAGE_PER_DAY)) {
      const per = Math.max(1, base + luck);
      if (!MAP_DEFS[mapId]) continue;
      const map = this.getMap(mapId);
      const mine = map.objects.filter((o) => o.type === 'forage');
      if (seasonChanged) for (const o of mine) if (!FORAGE[o.data?.item]?.seasons.includes(season)) this.mapState.removeObject(map, o);
      const areas = map.forageAreas || [];
      if (!areas.length || !pool.length) continue;
      let have = map.objects.filter((o) => o.type === 'forage').length;
      for (let tries = 0; tries < 80 && have < per * 2; tries++) {
        const a = areas[Math.floor(rng() * areas.length)];
        const x = a.x + Math.floor(rng() * a.w);
        const y = a.y + Math.floor(rng() * a.h);
        if (!walkable(map, x, y) || this.mapState.objectAt(map, x, y) || this.farming.soilAt(mapId, x, y)) continue;
        if (![T.GRASS, T.DEEP_GRASS, T.DIRT, T.SAND].includes(map.groundAt(x, y))) continue;
        this.mapState.placeObject(map, 'forage', x, y, { data: { item: pool[Math.floor(rng() * pool.length)] } });
        have++;
        if (have % per === 0 && rng() < 0.5) break;
      }
    }
  }

  // cooking
  /** Bag items that satisfy an ingredient key (an item id or a tag). */
  ingredientMatches(key) {
    const test = {
      any_fish: (id) => !!FISH[id],
      any_mushroom: (id) => !!FORAGE[id]?.mushroom,
      any_berry: (id) => !!FORAGE[id]?.berry || ['strawberry', 'blueberry', 'cranberry'].includes(id),
      any_egg: (id) => id === 'egg' || id === 'duck_egg',
      any_milk: (id) => id === 'milk' || id === 'goat_milk',
    }[key] || ((id) => id === key);
    return this.inventory.slots.map((st, i) => (st && test(st.id) ? i : -1)).filter((i) => i >= 0);
  }

  cookingList() {
    return Object.entries(DISHES).map(([id, d]) => {
      const ingredients = d.ingredients.map(([key, need]) => ({
        key, label: INGREDIENT_TAGS[key]?.label || ITEMS[key]?.name || key, need,
        have: this.ingredientMatches(key).reduce((n, i) => n + this.inventory.slots[i].qty, 0),
      }));
      const known = this.knownDishes.has(id);
      return { id, name: d.name, energy: d.energy, buff: d.buff || null, ingredients, known, canCook: known && ingredients.every((g) => g.have >= g.need) };
    });
  }

  cook(id) {
    const row = this.cookingList().find((r) => r.id === id);
    if (!row?.known) return { ok: false, msg: "You don't know that recipe yet." };
    if (!row.canCook) return { ok: false, msg: 'Missing ingredients.' };
    if (!this.inventory.canAdd(id, 1)) return { ok: false, msg: 'Your bag is full.' };
    for (const [key, need] of DISHES[id].ingredients) {
      let left = need;
      // use the cheapest matching items first
      const slots = this.ingredientMatches(key).sort((a, b) => (ITEMS[this.inventory.slots[a].id].price || 0) - (ITEMS[this.inventory.slots[b].id].price || 0));
      for (const i of slots) {
        if (left <= 0) break;
        const n = Math.min(left, this.inventory.slots[i]?.qty || 0);
        this.inventory.removeAt(i, n);
        left -= n;
      }
    }
    this.giveItem(id, 1);
    return { ok: true, msg: `Cooked ${DISHES[id].name}.` };
  }

  // letters
  letterOffer(cond) {
    const [kind, a, b] = cond.split(':');
    if (kind === 'day') return this.dayIndex() >= +a;
    if (kind === 'hearts') return this.relationships.hearts(a) >= +b;
    return false;
  }

  // animals
  animalsIn(mapId) {
    if (!BUILDINGS[mapId]) return [];
    const fr = Math.min(1, this.minuteAcc || 0);
    return this.herd.in(mapId).map((a) => {
      const fx = a.fromX ?? a.tx;
      const fy = a.fromY ?? a.ty;
      a.x = (fx + (a.tx - fx) * fr) * TILE + 8;
      a.y = (fy + (a.ty - fy) * fr) * TILE + 12;
      if (a.mood && this.clock.minutes > a.moodUntil) a.mood = null;
      return a;
    });
  }

  animalAt(map, tx, ty) {
    return this.herd.in(map.id).find((a) => a.tx === tx && a.ty === ty) || null;
  }

  animalInfo(id) {
    const a = this.herd.get(id);
    if (!a) return null;
    const p = ITEMS[a.def.produce];
    const note = a.baby ? `Grown in ${a.def.grow - a.age} day${a.def.grow - a.age === 1 ? '' : 's'}` : a.def.tool ? (a.ready ? `Ready - use the ${ITEMS[a.def.tool].name}` : 'Not ready yet') : `Lays in the nest box`;
    return { name: a.name, typeName: a.def.name, ageDays: a.age, baby: a.baby, hearts: a.hearts, fedToday: a.fedToday, pettedToday: a.pettedToday, produce: { name: p.name, ready: a.ready, note } };
  }

  animalCommand(id, cmd, arg) {
    const a = this.herd.get(id);
    if (!a) return { ok: false, msg: 'Nobody here.' };
    if (cmd === 'pet') return this.herd.pet(a, this.clock.minutes) ? { ok: true, msg: `${a.name} leans into your hand.` } : { ok: false, msg: `${a.name} is already happy.` };
    if (cmd === 'rename') {
      const n = String(arg || '').trim().slice(0, 12);
      if (!n) return { ok: false, msg: 'Pick a name.' };
      a.name = n;
      return { ok: true, msg: `Now called ${n}.` };
    }
    if (cmd === 'milk' || cmd === 'shear') {
      const tool = cmd === 'milk' ? 'milk_pail' : 'shears';
      if (a.def.tool !== tool) return { ok: false, msg: `You can't ${cmd} a ${a.def.name.toLowerCase()}.` };
      if (!a.ready) return { ok: false, msg: a.baby ? `${a.name} is too young.` : `${a.name} isn't ready yet.` };
      const st = this.herd.collect(a, tool);
      if (this.giveItem(st.id, st.qty, st.quality) > 0) {
        a.ready = true;
        return { ok: false, msg: 'Your bag is full.' };
      }
      return { ok: true, msg: `Got ${ITEMS[st.id].name}.`, gained: [[st.id, 1]] };
    }
    return { ok: false, msg: 'Unknown command.' };
  }

  releaseAnimal(map, slot, tx, ty) {
    const st = this.inventory.slots[slot];
    const type = ITEMS[st?.id]?.animalCrate;
    if (!type) return { ok: false };
    const b = ANIMALS[type].building;
    if (map.id !== b) return { ok: false, msg: `Open the crate inside your ${b}.` };
    if (this.herd.room(b) <= 0) return { ok: false, msg: `Your ${b} is full.` };
    const pt = this.playerTile();
    const at = walkable(map, tx, ty) && !this.mapState.objectAt(map, tx, ty) ? { tx, ty } : { tx: pt.x, ty: pt.y - 1 };
    const a = this.herd.add(type, at);
    this.inventory.removeAt(slot, 1);
    return { ok: true, msg: `Meet ${a.name} the ${a.def.name.toLowerCase()}! Fill the trough with hay.` };
  }

  troughCommand(building) {
    const max = BUILDINGS[building].capacity * 4;
    const n = Math.min(this.inventory.count('hay'), max - this.herd.hay[building]);
    if (this.herd.hay[building] >= max) return { ok: false, msg: 'The trough is full.' };
    if (n <= 0) return { ok: false, msg: 'You have no hay. Theo sells it through the store.' };
    this.inventory.remove('hay', n);
    this.herd.hay[building] += n;
    return { ok: true, msg: `Added ${n} hay (${this.herd.hay[building]}/${max}).` };
  }

  collectEggs() {
    if (!this.herd.eggs.length) return { ok: false, msg: 'No eggs yet.' };
    let n = 0;
    for (const e of this.herd.eggs) {
      const left = this.inventory.add(e.id, e.qty, e.quality);
      n += e.qty - left;
      e.qty = left;
    }
    this.herd.eggs = this.herd.eggs.filter((e) => e.qty > 0);
    return { ok: n > 0, msg: n ? `Collected ${n} egg${n === 1 ? '' : 's'}.` + (this.herd.eggs.length ? ' Your bag is full.' : '') : 'Your bag is full.' };
  }

  /** Flags for drawing troughs, nests and building sites. */
  farmLifeRender() {
    const m = this.map;
    if (!m) return;
    if (m.id === 'farm') {
      for (const o of m.objects) {
        if (!BUILDINGS[o.type] && !FARM_STRUCTURES[o.type]) continue; // M7 greenhouse, shed
        const b = !this.isBuilt(o.type);
        if (o.building !== b) {
          o.building = b;
          invalidate(m); // the sprite is cached per construction state
        }
      }
    }
    if (BUILDINGS[m.id]) {
      const eggs = this.herd.eggs.reduce((n, e) => n + e.qty, 0);
      for (const o of m.objects) {
        if (o.type === 'trough') {
          o.hay = this.herd.hay[m.id];
          o.hayMax = BUILDINGS[m.id].capacity * 4;
        }
        if (o.type === 'nest_box') o.eggs = eggs;
      }
    }
  }

  farmLifeMorning(seasonChanged) {
    const notes = [];
    const res = this.herd.night((b) => this.isBuilt(b));
    if (res.hungry.length) notes.push(`${res.hungry.map((a) => a.name).join(', ')} went hungry last night. Keep hay in the trough.`);
    for (const [type, b] of Object.entries(BUILDINGS)) {
      const p = (this.mapState.placed.farm || []).find((q) => q.type === type);
      if (p && p.data?.builtDay === this.dayIndex()) notes.push(`Hazel's crew finished your ${b.name.toLowerCase()}! Buy animals through the store (Hollowbrook Livestock).`);
    }
    this.spawnForage(seasonChanged);
    for (const [id, L] of Object.entries(LETTERS)) {
      if (this.lettersSent.includes(id) || !this.letterOffer(L.offer)) continue;
      this.lettersSent.push(id);
      notes.push(`A letter from ${this.npcData[L.from]?.short || L.from}: ${L.lines.join(' ')}`);
      for (const [it, n] of L.gifts || []) this.giveItem(it, n);
      for (const r of L.recipes || []) this.knownDishes.add(r);
      if (L.recipes?.length) notes.push(`New recipes: ${L.recipes.map((r) => DISHES[r].name).join(', ')}.`);
    }
    return notes;
  }

  // ---- mines, combat, skills, gear (M5) ---------------------------------------------
  resetMines() {
    this.skills = new Skills();
    this.equipment = { boots: null, rings: [null, null] };
    this.mines = { deepest: 0, chests: [], kills: 0 };
    this.toolOrders = []; // [{ id, readyDay }]
    this.monsters = [];
    this.fx = []; // [{ kind: 'num' | 'spark', x, y, n, crit, mine (player took it), t }]
    this.player.maxHealth = BASE_HEALTH;
    this.player.health = BASE_HEALTH;
    this.player.hurtT = 0;
  }

  serializeMines() {
    return {
      skills: this.skills.serialize(), equipment: { boots: this.equipment.boots, rings: [...this.equipment.rings] },
      mines: { deepest: this.mines.deepest, chests: [...this.mines.chests], kills: this.mines.kills },
      toolOrders: this.toolOrders.map((o) => ({ ...o })), health: this.player.health,
    };
  }

  loadMines(d) {
    this.resetMines();
    if (!d || typeof d !== 'object') return;
    this.skills = Skills.from(d.skills);
    const ok = (id, slot) => (ITEMS[id]?.gear === slot ? id : null);
    this.equipment = { boots: ok(d.equipment?.boots, 'boots'), rings: [ok(d.equipment?.rings?.[0], 'ring'), ok(d.equipment?.rings?.[1], 'ring')] };
    this.mines = { deepest: Math.max(0, Math.min(MINE_FLOORS, +d.mines?.deepest || 0)), chests: (d.mines?.chests || []).filter(Number.isFinite), kills: +d.mines?.kills || 0 };
    this.toolOrders = (d.toolOrders || []).filter((o) => ITEMS[o?.id]);
    for (const r of this.skills.recipes()) this.knownRecipes.add(r);
    this.refreshHealth();
    if (Number.isFinite(d.health)) this.player.health = Math.max(1, Math.min(this.player.maxHealth, d.health));
  }

  gearStats() {
    const s = { defense: 0, speed: 0, crit: 0, light: 0, regen: 0, hp: 0, ore: 0 };
    for (const id of [this.equipment.boots, ...this.equipment.rings]) {
      const g = GEAR[id];
      if (!g) continue;
      s.defense += g.def || 0;
      s.speed += g.speed || 0;
      s.crit += g.crit || 0;
      s.light += g.light || 0;
      s.regen += g.regen || 0;
      s.hp += g.hp || 0;
      s.ore += g.ore || 0;
    }
    return s;
  }

  refreshHealth() {
    const max = BASE_HEALTH + this.skills.mods().maxHealth + this.gearStats().hp;
    this.player.maxHealth = max;
    this.player.health = Math.min(this.player.health ?? max, max);
    this.updateSpeed();
  }

  updateSpeed() {
    this.player.speedMult = (this.buffs?.speed > 0 ? 1.2 : 1) * (1 + this.gearStats().speed);
  }

  /** Put on the gear item in bag slot `slot`. */
  equip(slot) {
    const st = this.inventory.slots[slot];
    const kind = ITEMS[st?.id]?.gear;
    if (!kind) return { ok: false, msg: "That isn't something you can wear." };
    let old = null;
    if (kind === 'boots') {
      old = this.equipment.boots;
      this.equipment.boots = st.id;
    } else {
      const i = this.equipment.rings[0] ? (this.equipment.rings[1] ? 0 : 1) : 0;
      old = this.equipment.rings[i];
      this.equipment.rings[i] = st.id;
    }
    this.inventory.removeAt(slot, 1);
    if (old) this.giveItem(old, 1);
    this.refreshHealth();
    return { ok: true, msg: `Wearing the ${ITEMS[st.id].name}.` };
  }

  /** which: 'boots' | 0 | 1 */
  unequip(which) {
    const id = which === 'boots' ? this.equipment.boots : this.equipment.rings[which];
    if (!id) return { ok: false, msg: 'Nothing there.' };
    if (!this.inventory.canAdd(id, 1)) return { ok: false, msg: 'Your bag is full.' };
    if (which === 'boots') this.equipment.boots = null;
    else this.equipment.rings[which] = null;
    this.giveItem(id, 1);
    this.refreshHealth();
    return { ok: true, msg: `Took off the ${ITEMS[id].name}.` };
  }

  skillList() {
    return this.skills.list();
  }

  /** Skill XP. Level-ups teach recipes and raise health; the HUD hears about it on the bus. */
  gainXp(skill, n) {
    const ups = this.skills.add(skill, n);
    if (!ups.length) return ups;
    const recipes = ups.flatMap((u) => u.recipes);
    for (const r of recipes) this.knownRecipes.add(r);
    this.refreshHealth();
    this.game?.bus.emit('skill:level', { skill, level: ups[ups.length - 1].level, recipes }); // one toast per gain
    return ups;
  }

  /** Energy saved by skill perks for a tool. */
  skillEnergyCut(tool) {
    const m = this.skills.mods();
    if (tool === 'hoe' || tool === 'watering_can') return m.soilEnergy;
    if (tool === 'axe') return m.axeEnergy;
    if (tool === 'pickaxe') return m.pickEnergy;
    return 0;
  }

  // floors
  /** Build floor n (fresh each visit, same layout all day) and make it the 'mine' map. Returns the map. */
  prepareMine(floor) {
    floor = Math.max(1, Math.min(MINE_FLOORS, floor));
    delete this.mapState.removed.mine;
    delete this.mapState.placed.mine;
    for (const k of [...this.mapState.hits.keys()]) if (k.startsWith('mine:')) this.mapState.hits.delete(k);
    const rng = mulberry32(hashString(`${this.seed}:mine:${floor}:${this.dayIndex()}`));
    const map = mineFloor(floor, rng, this.todayLuck?.().fx); // Phase 1: daily luck nudges the gem nodes
    this.maps.set('mine', map);
    for (const o of map.objects) {
      if (o.type === 'mine_chest') o.opened = this.mines.chests.includes(floor);
      const kind = { ladder_up: 'ladder_up', ladder_down: 'ladder_down', lift: 'lift', mine_chest: 'mine_chest' }[o.type];
      if (kind && !o.interact) o.interact = { kind, label: { ladder_up: 'Climb up', ladder_down: 'Go down', lift: 'Lift', mine_chest: 'Open' }[kind] };
    }
    this.monsters = floor % LIFT_EVERY === 0 ? [] : spawnMonsters(floor, map.monsterSpots || [], rng);
    this.combatRng = mulberry32(hashString(`${this.seed}:fight:${floor}:${this.dayIndex()}`));
    this.fx = [];
    this.mines.deepest = Math.max(this.mines.deepest, floor);
    return map;
  }

  get mineFloorNo() {
    return this.map?.mine?.floor || 0;
  }

  /** Floors the lift reaches: 0 (the Ridge) and every 5th floor you've been down to. */
  liftFloors() {
    const out = [0];
    for (let f = LIFT_EVERY; f <= this.mines.deepest; f += LIFT_EVERY) out.push(f);
    return out;
  }

  /** Where the lift takes you: { mapId, spawn } (the scene does the warp). */
  takeLift(n) {
    if (!n) return { mapId: 'ridge', spawn: 'mine_mouth' };
    if (!this.liftFloors().includes(n)) return null;
    this.prepareMine(n);
    return { mapId: 'mine', spawn: 'top' };
  }

  descend() {
    const next = this.mineFloorNo + 1;
    if (next > MINE_FLOORS) return null;
    this.prepareMine(next);
    return { mapId: 'mine', spawn: 'top' };
  }

  openMineChest(obj) {
    const floor = this.mineFloorNo;
    if (obj.opened || this.mines.chests.includes(floor)) return { ok: false, msg: 'Empty.' };
    const loot = TREASURE[floor] || [['quartz', 3]];
    if (!loot.every(([id, n]) => this.inventory.canAdd(id, n))) return { ok: false, msg: 'Your bag is full.' };
    for (const [id, n] of loot) this.giveItem(id, n);
    this.mines.chests.push(floor);
    obj.opened = true;
    invalidate(this.map);
    return { ok: true, msg: `Found ${loot.map(([id, n]) => (n > 1 ? `${n} ${ITEMS[id].name}` : `the ${ITEMS[id].name}`)).join(' and ')}!` };
  }

  isMineObject(obj) {
    return !!this.map?.mine && ['mine_rock', 'ore_node', 'gem_node', 'mine_crate'].includes(obj?.type);
  }

  /** A pickaxe (or any tool/weapon on a crate) hits a mine object. Returns an actions-style result. */
  mineHit(map, obj, item) {
    const tier = map.mine.tier;
    const tool = item.tool || 'weapon';
    let hp = 1;
    let minTier = 0;
    if (obj.type === 'mine_rock') hp = ROCK_HP[tier];
    else if (obj.type === 'ore_node') ({ hp, minTier } = ORES[obj.data.ore] || ORES.copper);
    else if (obj.type === 'gem_node') hp = 5;
    if (obj.type !== 'mine_crate' && tool !== 'pickaxe') return { ok: true, anim: item.tool, bonk: true };
    if (minTier > (item.tier || 0)) return { ok: true, anim: tool, bonk: true, msg: `This ${obj.data.ore} vein needs a stronger pickaxe (Marta can upgrade yours).` };
    if (tool === 'pickaxe') {
      const cost = Math.max(0, (item.energy || 0) - this.skillEnergyCut('pickaxe'));
      if (cost && this.player.energy < cost) return { ok: false, msg: "You're too tired. Eat something or go to bed." };
      this.player.energy = Math.max(0, this.player.energy - cost);
    }
    const hits = (this.mapState.hits.get(obj.id) || 0) + 1 + (item.tier || 0);
    if (hits < hp) {
      this.mapState.hits.set(obj.id, hits);
      return { ok: true, anim: item.tool, hit: obj };
    }
    return { ok: true, anim: item.tool, broke: obj, gained: this.breakMineObject(map, obj) };
  }

  breakMineObject(map, obj) {
    const rng = this.combatRng || this.rng();
    const tier = map.mine.tier;
    const m = this.skills.mods();
    const extra = m.extraOre + this.gearStats().ore;
    let drops = [];
    if (obj.type === 'mine_rock') {
      drops = rollLoot(ROCK_DROPS[tier], rng, extra);
      this.gainXp('mining', XP.rock);
    } else if (obj.type === 'ore_node') {
      const o = ORES[obj.data.ore] || ORES.copper;
      drops = [[o.item, o.qty[0] + Math.floor(rng() * (o.qty[1] - o.qty[0] + 1)) + m.nodeBonus + (rng() < extra ? 1 : 0)]];
      this.gainXp('mining', o.xp);
    } else if (obj.type === 'gem_node') {
      drops = [[GEMS[obj.data.gem] ? obj.data.gem : 'quartz', 1], ['stone', 1]];
      this.gainXp('mining', 12);
    } else if (obj.type === 'mine_crate') {
      drops = rollLoot([['wood', 1, 3, 0.6], ['coal', 1, 1, 0.4], ['herbal_salve', 1, 1, 0.15], ['cave_jelly', 1, 1, 0.2]], rng, 0);
    }
    this.mapState.removeObject(map, obj);
    const gained = drops.filter(([id, n]) => ITEMS[id] && n > 0);
    for (const [id, n] of gained) this.giveItem(id, n);
    const hasLadder = map.objects.some((o) => o.type === 'ladder_down');
    if (!hasLadder && map.mine.floor < MINE_FLOORS && (obj.data?.ladder || (obj.type === 'mine_rock' && rng() < 0.025))) {
      this.mapState.placeObject(map, 'ladder_down', obj.tx, obj.ty);
    }
    return gained;
  }

  // fighting
  combatMods() {
    const m = this.skills.mods();
    return { crit: m.crit + this.gearStats().crit, damageMult: m.damageMult };
  }

  /** Swing the held weapon. Returns { dur, hits } or null when not holding one. */
  attack() {
    const it = ITEMS[this.heldStack?.id];
    if (!it?.weapon) return null;
    const type = WEAPONS[it.weapon].type;
    const p = this.player;
    const box = swingBox(p.x, p.y, p.dir, type);
    const rng = this.combatRng || this.rng();
    let hits = 0;
    for (const m of this.monsters) {
      if (!m.alive || !boxHits(box, m)) continue;
      const roll = rollDamage(it.weapon, rng, this.combatMods());
      const r = hitMonster(m, roll.n, p.x, p.y, WEAPON_TYPES[type].knock);
      this.fx.push({ kind: 'num', x: m.x, y: m.y - 14, n: r.dealt, crit: roll.crit, t: 0 }, { kind: 'spark', x: m.x, y: m.y - 6, t: 0 });
      hits++;
      if (r.killed) this.onKill(m);
    }
    if (this.map?.mine) {
      const x0 = Math.floor(box.x / TILE);
      const y0 = Math.floor(box.y / TILE);
      for (const o of [...this.map.objects]) {
        if (o.type === 'mine_crate' && o.tx >= x0 && o.tx <= Math.floor((box.x + box.w) / TILE) && o.ty >= y0 && o.ty <= Math.floor((box.y + box.h) / TILE)) this.breakMineObject(this.map, o);
      }
    }
    return { dur: WEAPON_TYPES[type].dur, hits };
  }

  onKill(m) {
    const d = m.def;
    const rng = this.combatRng || this.rng();
    for (const [id, n] of rollLoot(d.loot, rng, 0)) if (ITEMS[id]) this.giveItem(id, n);
    this.gainXp('combat', d.xp);
    this.mines.kills += 1;
    this.game?.bus.emit('monster:killed', { type: m.type });
    const map = this.map;
    if (map?.mine && !this.monsters.some((o) => o.alive) && !map.objects.some((o) => o.type === 'ladder_down') && map.mine.floor < MINE_FLOORS) {
      const tx = Math.floor(m.x / TILE);
      const ty = Math.floor((m.y - 3) / TILE);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        if (walkable(map, tx + dx, ty + dy) && !this.mapState.objectAt(map, tx + dx, ty + dy)) {
          this.mapState.placeObject(map, 'ladder_down', tx + dx, ty + dy);
          break;
        }
      }
    }
  }

  /** Real-time combat step (monsters move, touch you, die; effects age). Returns { collapsed }. */
  updateCombat(dt) {
    for (const f of this.fx) f.t += dt / (f.kind === 'num' ? 0.8 : 0.25);
    this.fx = this.fx.filter((f) => f.t < 1);
    const p = this.player;
    if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt);
    const map = this.map;
    if (!map?.mine || !this.monsters.length) return {};
    const body = { hw: 5, h: 6 };
    const ctx = {
      px: p.x, py: p.y, rng: this.combatRng,
      move: (m, dx, dy) => moveBody(m, map, dx, dy, body),
      moveFree: (m, dx, dy) => {
        m.x = Math.max(8, Math.min(map.w * TILE - 8, m.x + dx));
        m.y = Math.max(12, Math.min(map.h * TILE - 4, m.y + dy));
        return { mx: dx, my: dy };
      },
    };
    let collapsed = false;
    for (const m of this.monsters) {
      const touch = m.update(dt, ctx);
      if (touch && p.hurtT <= 0 && p.health > 0) {
        const dmg = playerDamage(m.def.dmg, this.gearStats().defense);
        p.health = Math.max(0, p.health - dmg);
        p.hurtT = HURT_INVULN;
        this.fx.push({ kind: 'num', x: p.x, y: p.y - 26, n: dmg, mine: true, t: 0 });
        const dx = p.x - m.x;
        const dy = p.y - m.y;
        const d = Math.hypot(dx, dy) || 1;
        moveBody(p, map, (dx / d) * KNOCKBACK, (dy / d) * KNOCKBACK);
        this.game?.bus.emit('player:hurt', { dmg });
        if (p.health <= 0) collapsed = true;
      }
    }
    this.monsters = this.monsters.filter((m) => m.alive || m.deadT < 0.5);
    return { collapsed };
  }

  /** Game minutes passing: the Mender Ring heals you underground. */
  mineMinutes(minutes) {
    const regen = this.gearStats().regen;
    if (regen && this.map?.mine && this.player.health > 0) this.player.health = Math.min(this.player.maxHealth, this.player.health + regen * minutes);
  }

  /** You blacked out in the mines: Dr. Ines patches you up at the clinic. */
  collapse() {
    const fee = Math.min(this.money, CLINIC_FEE);
    this.money -= fee;
    const n = Math.max(0, Math.min(COLLAPSE_HOURS * 60, 25 * 60 + 30 - this.clock.minutes));
    if (n > 0) {
      this.stepMinutes(n, this.clock.minutes);
      this.clock.minutes += n;
      this.farmLifeMinutes(n);
    }
    this.player.health = Math.round(this.player.maxHealth * 0.4);
    this.player.energy = Math.max(this.player.energy, Math.round(this.player.maxEnergy * 0.25));
    this.player.hurtT = 0;
    this.monsters = [];
    this.fx = [];
    return { fee, lines: [`You're awake. Good. Someone found you at the bottom of a ladder and carried you up the Ridge.`, `Nothing broken - just bruises. Eat something before you go back down, and take a salve with you.${fee ? ` That'll be ${fee}g for the bandages.` : ''}`] };
  }

  heal(n) {
    const before = this.player.health;
    this.player.health = Math.min(this.player.maxHealth, this.player.health + n);
    return this.player.health - before;
  }

  // smelting
  kilnCommand(obj) {
    const d = obj.data;
    if (d.bar) {
      if (this.absMinutes() < d.readyAt) {
        const left = d.readyAt - this.absMinutes();
        return { ok: false, msg: `Smelting ${ITEMS[d.bar].name}: ${left >= 60 ? `${Math.floor(left / 60)}h ` : ''}${left % 60}m left.` };
      }
      if (this.giveItem(d.bar, 1) > 0) return { ok: false, msg: 'Your bag is full.' };
      const got = ITEMS[d.bar].name;
      delete d.bar;
      delete d.readyAt;
      return { ok: true, msg: `Took a ${got}.` };
    }
    const held = this.heldStack?.id;
    const ore = SMELT[held] ? held : Object.keys(SMELT).find((o) => this.inventory.count(o) >= SMELT[o].need);
    if (!ore) return { ok: false, msg: 'The kiln takes 5 ore and 1 coal.' };
    const s = SMELT[ore];
    if (this.inventory.count(ore) < s.need) return { ok: false, msg: `You need ${s.need} ${ITEMS[ore].name}.` };
    if (this.inventory.count('coal') < s.coal) return { ok: false, msg: 'You need a lump of coal to fire it.' };
    this.inventory.remove(ore, s.need);
    this.inventory.remove('coal', s.coal);
    d.bar = s.bar;
    d.readyAt = this.absMinutes() + s.minutes;
    return { ok: true, msg: `Smelting ${ITEMS[s.bar].name}. Ready in ${s.minutes >= 60 ? `${s.minutes / 60}h` : `${s.minutes}m`}.` };
  }

  /** Flags for the kiln sprite (working glow, bar ready). */
  minesRender() {
    const m = this.map;
    if (!m) return;
    for (const o of m.objects) {
      if (o.type !== 'smelting_kiln') continue;
      const d = o.data || {};
      o.working = !!d.bar && this.absMinutes() < d.readyAt;
      o.ready = !!d.bar && !o.working;
      o.bar = d.bar || null;
    }
  }

  // Marta's tool upgrades
  upgradeOptions() {
    const out = [];
    for (const st of this.inventory.slots) {
      const it = ITEMS[st?.id];
      if (!it || !UPGRADE_TOOLS.includes(it.tool) || it.tier >= TOOL_TIERS.length - 1) continue;
      if (this.toolOrders.some((o) => ITEMS[o.id].tool === it.tool)) continue;
      const t = TOOL_TIERS[it.tier + 1];
      out.push({ from: st.id, to: upgradedId(it.tool, it.tier + 1), price: t.price, bar: t.bar, bars: t.bars, label: `${ITEMS[upgradedId(it.tool, it.tier + 1)].name} (${t.bars} ${ITEMS[t.bar].name}s + ${t.price}g)` });
    }
    return out;
  }

  orderUpgrade(fromId) {
    const o = this.upgradeOptions().find((u) => u.from === fromId);
    if (!o) return { ok: false, msg: "Marta can't improve that." };
    if (this.money < o.price) return { ok: false, msg: `That's ${o.price}g. Come back when you have it.` };
    if (this.inventory.count(o.bar) < o.bars) return { ok: false, msg: `I'll need ${o.bars} ${ITEMS[o.bar].name}s for that.` };
    this.money -= o.price;
    this.inventory.remove(o.bar, o.bars);
    this.inventory.remove(o.from, 1);
    this.toolOrders.push({ id: o.to, readyDay: this.dayIndex() + UPGRADE_DAYS });
    return { ok: true, msg: `Leave it with me. Your ${ITEMS[o.to].name} will be ready in ${UPGRADE_DAYS} days - I'll send it over.` };
  }

  minesMorning() {
    const notes = [];
    this.player.health = this.player.maxHealth;
    this.player.hurtT = 0;
    this.maps.delete('mine');
    this.monsters = [];
    for (const o of [...this.toolOrders]) {
      if (this.dayIndex() < o.readyDay || !this.inventory.canAdd(o.id, 1)) continue;
      this.giveItem(o.id, 1);
      this.toolOrders.splice(this.toolOrders.indexOf(o), 1);
      notes.push(`Marta sent over your ${ITEMS[o.id].name}.`);
    }
    return notes;
  }

  // ---- space (T6): ground station, CubeSats, telescope -----------------------------
  absMinutes(minutes = this.clock.minutes) {
    return this.dayIndex() * 1440 + minutes;
  }

  /** Date label for a day index ('Sun 14'). */
  dayLabel(idx) {
    const dos = ((idx - 1) % 28 + 28) % 28 + 1;
    return `${WEEKDAYS[(dos - 1) % 7]} ${dos}`;
  }

  timeLabel(abs) {
    const day = Math.floor(abs / 1440);
    const m = abs - day * 1440;
    const h = Math.floor(m / 60) % 24;
    const label = `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
    const playDay = m < 360 ? day - 1 : day; // M9: before 6 am still belongs to the night of the day before
    return playDay === this.dayIndex() ? label : `${this.dayLabel(playDay)}, ${label}`;
  }

  nextLaunchDay() {
    const k = (7 - (this.clock.day % 7)) % 7 || 7; // Sundays are days 7, 14, 21, 28
    return this.dayIndex() + k;
  }

  stationPowered() {
    const setup = this.powerSetup();
    return !!setup.station && setup.wired && this.hasPower();
  }

  /** Satellite passes during these minutes: contacts and their products. */
  stepSpace(start, minutes) {
    const from = this.absMinutes(start);
    const powered = this.stationPowered();
    for (const sat of this.orbit.sats) {
      if (sat.state !== 'active') continue;
      for (const p of this.orbit.passesEnding(sat, from, from + minutes)) {
        if (!powered) continue;
        sat.contacts += 1;
        sat.lastContact = p;
        this.satProduct(sat, Math.floor((p + PASS_MINUTES) / 1440));
      }
    }
  }

  satProduct(sat, day) {
    if (sat.reportDay === day) return;
    sat.reportDay = day;
    if (sat.type === 'weather_sat') {
      const f = this.forecast() || [];
      const wet = f.filter((d) => ['rain', 'storm', 'snow'].includes(d.weather)).map((d) => d.label.split(' ')[0]);
      this.droneReport(`Weather: ${f.length}-day forecast updated. ${wet.length ? `Wet days ahead: ${wet.join(', ')}.` : 'No rain in sight.'}`, 'sat');
    } else if (sat.type === 'imaging_sat') {
      const soil = this.farming.soilIn('farm').filter((e) => e.soil.crop);
      const ripe = soil.filter((e) => e.soil.crop.ready && !e.soil.crop.dead).length;
      const dry = soil.filter((e) => !e.soil.crop.dead && !e.soil.watered).length;
      const dead = soil.filter((e) => e.soil.crop.dead).length;
      const want = SATELLITES.imaging_sat.caches + this.techMods().cachesAdd;
      const map = this.getMap('farm');
      const a = map.farmArea;
      const ctx = this.robotCtx();
      const rng = this.rng();
      let found = 0;
      for (let tries = 0; tries < 200 && found < want && this.caches.length < 8; tries++) {
        const x = a.x + Math.floor(rng() * a.w);
        const y = a.y + Math.floor(rng() * a.h);
        if (!ctx.tillable(x, y) || this.caches.some((c) => c.x === x && c.y === y)) continue;
        this.caches.push({ x, y });
        found++;
      }
      this.droneReport(`Imaging: ${soil.length} crops mapped - ${ripe} ripe, ${dry} dry${dead ? `, ${dead} failed` : ''}.${found ? ` Marked ${found} buried cache${found === 1 ? '' : 's'}.` : ''}`, 'sat');
    } else if (sat.type === 'comms_sat' && sat.contacts === 1) {
      this.droneReport('Relay: link established. Your Farm Link now reaches the farm from anywhere.', 'sat');
    }
  }

  /** Days ahead from the weather satellite, or null. */
  forecast() {
    if (!this.orbit.activeOf('weather_sat')) return null;
    const n = SATELLITES.weather_sat.forecastDays + this.techMods().forecastAdd;
    const out = [];
    let d = { year: this.clock.year, season: this.clock.season, day: this.clock.day };
    for (let i = 0; i < n; i++) {
      d = nextDate(d.year, d.season, d.day);
      out.push({ label: `${WEEKDAYS[(d.day - 1) % 7]} ${d.day}`, weather: i === 0 ? this.weather.tomorrow : rollWeather(this.seed, d.year, d.season, d.day), year: d.year, season: d.season, day: d.day });
    }
    return out;
  }

  spaceStatus() {
    const now = this.absMinutes();
    const fee = Math.round(LAUNCH_FEE * this.techMods().launchFeeMult);
    const station = !!this.powerSetup().station;
    const taken = new Set(this.orbit.sats.map((x) => x.type));
    const kits = [];
    this.inventory.slots.forEach((st, slot) => {
      const type = st && ITEMS[st.id]?.satellite;
      if (!type) return;
      const why = !station ? 'Build a ground station first' : taken.has(type) ? 'You already have one' : this.money < fee ? `Launch fee is ${fee}g` : null;
      kits.push({ slot, id: st.id, name: ITEMS[st.id].name, type, allowed: !why, why });
    });
    return {
      station, powered: station && this.stationPowered(), link: this.hasLink(), launchFee: fee, nextLaunchLabel: this.dayLabel(this.nextLaunchDay()),
      sats: this.orbit.sats.map((x) => {
        const next = x.state === 'active' ? this.orbit.nextPass(x, now) : null;
        return {
          id: x.id, type: x.type, name: SATELLITES[x.type].name, short: SATELLITES[x.type].short, state: x.state, desc: SATELLITES[x.type].desc,
          launchLabel: this.dayLabel(x.launchDay), nextPassLabel: next === null ? null : this.timeLabel(next),
          lastContactLabel: x.lastContact === null ? null : this.timeLabel(x.lastContact), contacts: x.contacts,
        };
      }),
      kits,
    };
  }

  spaceCommand(cmd, arg) {
    if (cmd === 'register') {
      const k = this.spaceStatus().kits.find((x) => x.slot === arg);
      if (!k) return { ok: false, msg: 'Pick a CubeSat kit.' };
      if (!k.allowed) return { ok: false, msg: k.why };
      const fee = this.spaceStatus().launchFee;
      this.money -= fee;
      this.inventory.removeAt(arg, 1);
      const sat = this.orbit.register(k.type, this.nextLaunchDay(), fee);
      return { ok: true, msg: `Booked on the ${this.dayLabel(sat.launchDay)} rideshare for ${fee}g.` };
    }
    if (cmd === 'cancel') {
      const sat = this.orbit.cancel(arg);
      if (!sat) return { ok: false, msg: 'It has already launched.' };
      this.money += sat.fee;
      this.giveItem(SATELLITES[sat.type].kit, 1);
      return { ok: true, msg: 'Launch cancelled. Kit and fee returned.' };
    }
    return { ok: false, msg: 'Unknown command.' };
  }

  hasLink() {
    return !!this.orbit.activeOf('comms_sat') && this.stationPowered();
  }

  /** Overnight: launches and commissioning. */
  spaceMorning() {
    const notes = [];
    const { launched, ready } = this.orbit.newDay(this.dayIndex());
    for (const s of launched) notes.push(`Your ${SATELLITES[s.type].name} rode up on this morning's Skyward rideshare. It will be commissioned by tomorrow.`);
    for (const s of ready) notes.push(`Your ${SATELLITES[s.type].name} is commissioned and working. The ground station will talk to it on every pass.`);
    return notes;
  }

  skyCtx() {
    const now = this.absMinutes();
    const overhead = this.orbit.sats.some((x) => x.state === 'active' && [this.orbit.passAt(x, now), this.orbit.nextPass(x, now)].some((p) => p !== null && Math.abs((typeof p === 'number' ? p : p.start) - now) <= 45));
    return { minutes: this.clock.minutes, season: this.clock.seasonKey, day: this.clock.day, weather: this.weather.today, deepSky: this.techMods().deepSky, satOverhead: overhead };
  }

  skyTonight() {
    const r = this.orbit.sky(this.skyCtx());
    return { ok: r.ok, why: r.why, objects: r.objects.map((id) => ({ id, name: SKY[id].name, kind: SKY[id].kind, note: SKY[id].note, logged: this.orbit.logged.includes(id) })) };
  }

  logSky(id) {
    const t = this.skyTonight();
    if (!t.ok) return { ok: false, msg: t.why };
    if (!t.objects.some((o) => o.id === id)) return { ok: false, msg: "It isn't in the sky tonight." };
    if (!this.orbit.log(id)) return { ok: false, msg: 'Already in your sky log.' };
    return { ok: true, msg: `Logged: ${SKY[id].name} (${this.orbit.logged.length}/${Object.keys(SKY).length}).` };
  }

  skyLog() {
    return Object.entries(SKY).map(([id, o]) => {
      const logged = this.orbit.logged.includes(id);
      return { id, name: o.name, kind: o.kind, logged, note: logged ? o.note : null };
    });
  }

  /** Dish flags for drawing. */
  spaceRender() {
    const map = this.maps.get('farm');
    if (!map) return;
    const now = this.absMinutes(this.clock.minutes + Math.min(0.999, this.minuteAcc || 0));
    let pass = null;
    for (const x of this.orbit.sats) if (x.state === 'active') pass = pass || this.orbit.passAt(x, Math.floor(now));
    const powered = this.orbit.sats.length || map.objects.some((o) => o.type === 'ground_station') ? this.stationPowered() : false;
    for (const o of map.objects) {
      if (o.type !== 'ground_station') continue;
      o.active = powered;
      o.tracking = powered && !!pass;
      o.az = pass ? pass.progress : 0.5;
    }
  }

  // ---- progression (T7): research, wear, quests -----------------------------------
  techMods() {
    return this.lab.mods();
  }

  /** Make researched effects that live in other systems take hold (recipes, hub size). */
  applyResearch() {
    for (const id of this.lab.done) for (const r of RESEARCH[id]?.effect?.recipes || []) this.knownRecipes.add(r);
    this.automation.maxRules = 12 + this.techMods().extraRules;
  }

  /** Field data for research milestones and quest goals. */
  techStat(name) {
    if (name.startsWith('droneGift:')) return this.ledger.droneGifts[name.slice(10)] || 0;
    switch (name) {
      case 'solarKWh': return this.ledger.solarKWh + (this.power.today?.pv || 0);
      case 'hubRules': return this.automation.rules.length;
      case 'robotTasks': return this.robots.list.reduce((n, r) => n + ['watered', 'harvested', 'shipped', 'planted', 'spread', 'surveyed', 'delivered', 'explored'].reduce((a, k) => a + (r.stats.total[k] || 0), 0), 0);
      case 'itemsMade': return Object.values(this.factory.made).reduce((a, b) => a + b, 0);
      case 'researchDone': return this.lab.done.length;
      case 'repairs': return this.ledger.repairs;
      case 'satsActive': return this.orbit.sats.filter((x) => x.state === 'active').length;
      case 'skyLogged': return this.orbit.logged.length;
      case 'fishCaught': return Object.values(this.fishRecord).reduce((n, r) => n + r.caught, 0);
      case 'animals': return this.herd.list.length;
      case 'deepest': return this.mines.deepest;
      case 'kills': return this.mines.kills;
      case 'artisanShipped': return this.ledger.artisanShipped;
      default: return this.storyStat(name); // M6
    }
  }

  researchCtx() {
    return { money: this.money, have: (id) => this.inventory.count(id), stat: (n) => this.techStat(n), itemName: (id) => ITEMS[id]?.name || id };
  }

  get research() {
    return this.lab.serialize();
  }

  researchList() {
    return this.lab.list(this.researchCtx());
  }

  startResearch(id) {
    const r = this.lab.start(id, this.researchCtx());
    if (!r.ok) return r;
    this.money -= r.pay.gold;
    for (const [m, q] of r.pay.mats) this.inventory.remove(m, q);
    return { ok: true, msg: r.msg };
  }

  cancelResearch() {
    const r = this.lab.cancel();
    if (!r.ok) return r;
    this.money += r.refund.gold;
    for (const [m, q] of r.refund.mats) this.giveItem(m, q);
    return { ok: true, msg: r.msg };
  }

  /** Does a quest's offer condition hold? */
  questOffer(cond) {
    if (typeof cond === 'string') {
      const m6 = this.storyOffer(cond); // M6 conditions: start, day:N, lanterns:N, flag:x, season:x, a&b
      if (m6 !== undefined) return m6;
    }
    const placed = (type) => POWER_MAPS.some((m) => (this.mapState.placed[m] || []).some((p) => p.type === type)) || this.robots.list.some((r) => r.type === type);
    if (cond === 'ownsTech') return POWER_MAPS.some((m) => (this.mapState.placed[m] || []).some((p) => DEVICES[p.type])) || this.robots.list.length > 0;
    if (cond?.startsWith('owns:')) return placed(cond.slice(5));
    if (cond === 'made:artisan') return Object.keys(this.factory.made).some((id) => ITEMS[id]?.artisan);
    if (cond === 'worn') return this.wornThings().some((t) => t.cond < 0.6);
    return false;
  }

  questCtx() {
    return {
      offer: (c) => this.questOffer(c),
      stat: (n) => this.techStat(n),
      flag: (f) => !!this.flags[f],
      have: (g) => {
        if (g.tag) return this.countFor(g.tag); // M6: tags like any_food
        if (g.item) return this.inventory.count(g.item);
        return this.inventory.slots.reduce((n, st) => n + (st && ITEMS[st.id]?.artisan === g.artisan ? st.qty : 0), 0);
      },
    };
  }

  /** Journal entries (M6 shape; T7's label/have/n kept for the first objective). */
  questLog() {
    const ctx = this.questCtx();
    const today = this.dayIndex();
    const entry = (id, state) => {
      const q = this.quests.def(id);
      if (!q) return null;
      const objectives = this.quests.objectives(id, ctx).map((o) => (state === 'failed' ? { ...o, done: false } : o));
      const a = this.quests.active[id];
      const parts = [];
      if (q.reward?.gold) parts.push(`${q.reward.gold}g`);
      for (const [it, n] of q.reward?.items || []) parts.push(`${n} ${ITEMS[it]?.name || it}`);
      if (q.reward?.points) parts.push('friendship');
      const giverName = q.giverName || this.npcData[q.giver]?.short || this.npcData[q.giver]?.name || q.giver || '';
      return {
        id, title: q.title, kind: q.kind || 'side', giver: q.giver, giverName, desc: q.desc || '', objectives, state,
        due: a?.due != null ? this.dayLabel(a.due) : null, daysLeft: a?.due != null ? a.due - today : null,
        reward: parts.join(', '), hidden: !!q.hidden,
        label: objectives[0]?.label || '', have: objectives[0]?.have || 0, n: objectives[0]?.n || 1,
      };
    };
    return [
      ...Object.keys(this.quests.active).map((id) => entry(id, 'active')),
      ...[...this.quests.done].reverse().map((id) => entry(id, 'done')),
      ...[...this.quests.failed].reverse().map((id) => entry(id, 'failed')),
    ].filter(Boolean);
  }

  /** Pay a finished quest's reward. Returns the giver's thank-you as a dialogue result. */
  rewardQuest(id) {
    const q = this.quests.def(id);
    this.money += q.reward?.gold || 0;
    for (const [it, n] of q.reward?.items || []) this.giveItem(it, n);
    for (const fl of q.reward?.flags || []) this.flags[fl] = true; // M6
    const npc = this.npcData[q.giver];
    if (npc && q.reward?.points) this.relationships.add(q.giver, q.reward.points);
    this.game?.bus.emit('quest:done', { id, title: q.title });
    return { lines: [q.done], speaker: npc?.name || q.giverName || q.giver || '' };
  }

  /** Complete quests whose objectives are all met now. Returns the finished ids. */
  checkQuests() {
    const ids = this.quests.completeStats(this.questCtx());
    for (const id of ids) this.rewardQuest(id);
    return ids;
  }

  /** Hand over a deliver objective's items to the villager (index: which objective; default the first open one). */
  deliverQuest(id, index = null) {
    const q = this.quests.def(id);
    const open = this.quests.active[id] ? this.quests.goals(id).map((g, i) => ({ g, i })).filter(({ g, i }) => g.type === 'deliver' && !this.quests.active[id].marks[i]) : [];
    const pickd = index == null ? open[0] : open.find((o) => o.i === index);
    if (!q || !pickd) return { ok: false, msg: 'Nothing to hand over.' };
    const g = pickd.g;
    const ctx = this.questCtx();
    if (ctx.have(g) < g.qty) return { ok: false, msg: `You need ${g.qty}. (${g.label})` };
    if (g.tag) this.takeFor(g.tag, g.qty);
    else {
      let left = g.qty;
      for (let i = 0; i < this.inventory.slots.length && left > 0; i++) {
        const st = this.inventory.slots[i];
        if (!st || (g.item ? st.id !== g.item : ITEMS[st.id]?.artisan !== g.artisan)) continue;
        const n = Math.min(st.qty, left);
        this.inventory.removeAt(i, n);
        left -= n;
      }
    }
    this.quests.mark(id, pickd.i);
    const finished = this.checkQuests();
    if (finished.includes(id)) {
      const npc = this.npcData[q.giver];
      return { ok: true, lines: [q.done], speaker: npc?.name || q.giver };
    }
    const npc = this.npcData[g.to];
    return { ok: true, lines: ['Thank you! That\'s one thing off the list.'], speaker: npc?.name || g.to };
  }

  /** Things that wear, with their condition: [{ kind, id, name, cond, ref }] */
  wornThings() {
    const out = [];
    for (const p of this.mapState.placed.farm || []) {
      if (WEAR.machines.includes(p.type) || p.type === 'solar_panel') out.push({ kind: p.type === 'solar_panel' ? 'panel' : 'machine', id: `${p.tx},${p.ty}`, name: DEVICES[p.type]?.short || p.type, cond: p.data?.cond ?? 1, ref: p });
    }
    for (const r of this.robots.list) out.push({ kind: 'robot', id: r.id, name: r.name, cond: r.cond, ref: r });
    return out;
  }

  setCond(thing, v) {
    if (thing.kind === 'robot') thing.ref.cond = v;
    else (thing.ref.data ||= {}).cond = v;
    const map = this.maps.get('farm');
    const o = map?.objects.find((x) => x.tx === thing.ref.tx && x.ty === thing.ref.ty && x.type === thing.ref.type);
    if (o) o.cond = v;
  }

  panelCondition() {
    const panels = (this.mapState.placed.farm || []).filter((p) => p.type === 'solar_panel').map((p) => p.data?.cond ?? 1);
    const avg = panels.length ? panels.reduce((a, b) => a + b, 0) / panels.length : 1;
    return { panels: panels.length, avg, dirty: panels.filter((c) => c < 0.9).length, eff: dustEff(avg) };
  }

  /** Use a repair kit (or a watering can on a panel) on one thing. */
  repairThing(thing, { kit = true } = {}) {
    if (!thing || thing.cond >= 1) return { ok: false, msg: `The ${thing?.name || 'thing'} is in good shape.` };
    if (kit) {
      if (!this.inventory.has('repair_kit')) return { ok: false, msg: 'You need a repair kit.' };
      this.inventory.remove('repair_kit', 1);
    }
    this.setCond(thing, 1);
    this.ledger.repairs += 1;
    return { ok: true, msg: thing.kind === 'panel' ? 'Panel washed clean.' : `${thing.name} repaired.` };
  }

  /** Tobin services everything below 100% for a fee each. */
  serviceQuote() {
    const list = this.wornThings().filter((t) => t.cond < 0.95);
    return { list, fee: list.length * SERVICE_FEE };
  }

  serviceGear() {
    const { list, fee } = this.serviceQuote();
    if (!list.length) return { ok: false, msg: 'Everything is in good shape.' };
    if (this.money < fee) return { ok: false, msg: `That would be ${fee}g.` };
    this.money -= fee;
    for (const t of list) this.setCond(t, 1);
    this.ledger.repairs += list.length;
    return { ok: true, msg: `Tobin serviced ${list.length} thing${list.length === 1 ? '' : 's'} for ${fee}g.` };
  }

  /** Overnight: wear, rain-washed panels, research progress, quest letters. Returns morning notes. */
  techMorning(rain) {
    const notes = [];
    const mult = this.techMods().wearMult;
    for (const t of this.wornThings()) {
      const before = t.cond;
      let after = before;
      if (t.kind === 'panel') after = rain ? 1 : Math.max(0, before - WEAR.panelDustPerDay);
      else if (t.kind === 'machine' && this.factory.machines[t.id]?.worked) after = Math.max(0, before - WEAR.machinePerDay * mult);
      else if (t.kind === 'robot' && t.ref.stats.today.kwh > 0) after = Math.max(0, before - WEAR.robotPerDay * mult);
      if (after !== before) this.setCond(t, Math.round(after * 1000) / 1000);
      if (t.kind !== 'panel' && before >= 0.5 && after < 0.5) notes.push(`Your ${t.name} is getting worn (${Math.round(after * 100)}%). A repair kit or Tobin will set it right.`);
    }
    for (const m of Object.values(this.factory.machines)) m.worked = false;
    const pc = this.panelCondition();
    if (!rain && pc.panels && pc.avg < 0.7 && pc.avg + WEAR.panelDustPerDay >= 0.7) notes.push('Your solar panels are dusty. Rain will wash them, or use a watering can on them.');
    const finished = this.lab.newDay();
    if (finished) {
      this.applyResearch();
      notes.push(`Research complete: ${RESEARCH[finished].name}. ${RESEARCH[finished].desc}`);
    }
    for (const id of this.checkQuests()) notes.push(`Quest complete: ${this.quests.def(id).title}. ${this.quests.def(id).done}`);
    for (const id of this.quests.offers(this.questCtx(), this.dayIndex())) {
      const q = QUESTS[id];
      if (q.letter?.length) notes.push(`A letter from ${this.npcData[q.giver]?.short || q.giverName || q.giver}: ${q.letter.join(' ')}`);
      else if (!q.hidden) notes.push(`New quest: ${q.title}.`); // M6 milestones and festival goals
      for (const [it, n] of q.gift || []) this.giveItem(it, n);
    }
    return notes;
  }

  // ---- farm industry (T5) --------------------------------------------------------
  /** Placed factory pieces on the farm: Map 'x,y' -> { type, x, y, dir, filter } */
  factoryLayout() {
    const out = new Map();
    for (const p of this.mapState.placed.farm || []) {
      if (!INDUSTRY[p.type]) continue;
      out.set(`${p.tx},${p.ty}`, { type: p.type, x: p.tx, y: p.ty, dir: p.data?.dir || 'down', filter: p.data?.filter || null });
    }
    return out;
  }

  factoryCtx(layout = this.factoryLayout()) {
    const map = this.getMap('farm');
    const containers = new Map();
    let bin = null;
    for (const o of map.objects) {
      if ((o.type === 'chest' || o.type === 'robot_crate') && o.data?.chestId) {
        const inv = this.chests[o.data.chestId] || (this.chests[o.data.chestId] = this.newChestInventory());
        containers.set(`${o.tx},${o.ty}`, inv);
      } else if (o.interact?.kind === 'shipping') bin = { x: o.tx, y: o.ty, fw: o.fw, fh: o.fh };
    }
    const mods = this.techMods();
    const conds = new Map();
    for (const p of this.mapState.placed.farm || []) if (WEAR.machines.includes(p.type)) conds.set(`${p.tx},${p.ty}`, p.data?.cond ?? 1);
    return {
      layout, containers, bin, ship: (st) => this.shipStack(st), rng: this.rng(), running: false,
      beltSpeed: mods.beltSpeed,
      speedOf: (k) => mods.machineSpeed * wearEff(conds.get(k) ?? 1),
    };
  }

  shipStack(stack) {
    const last = this.shipping.find((s) => s.id === stack.id && (s.quality || 0) === (stack.quality || 0));
    if (last) last.qty += stack.qty;
    else this.shipping.push({ ...stack });
  }

  /** Copy factory state onto the farm's objects for drawing; frac = how far through this minute. */
  factoryRender(frac = this.minuteAcc || 0) {
    const map = this.maps.get('farm');
    if (!map) return;
    const f = this.factory;
    for (const o of map.objects) {
      if (o.type === 'solar_panel' || WEAR.machines.includes(o.type)) o.cond = o.data?.cond ?? 1; // T7 wear art
      const def = INDUSTRY[o.type];
      if (!def) continue;
      const k = `${o.tx},${o.ty}`;
      o.active = this.factoryRunning;
      o.dir = o.data?.dir || 'down';
      if (def.kind === 'sorter') o.filter = o.data?.filter || null;
      if (def.kind === 'arm') {
        const a = f.arms[k];
        o.held = a?.held?.id || null;
        o.swing = a?.did === 'pick' ? frac : a?.did === 'drop' ? 1 - frac : a?.held ? 1 : 0;
      }
      if (def.kind === 'machine') {
        const m = f.machines[k];
        o.running = !!m?.job && m.job.left > 0;
        o.progress = m?.job ? 1 - m.job.left / m.job.total : 0;
        o.ready = !!m?.output.length;
      }
    }
  }

  machineAt(x, y) {
    this.factory.sync(this.factoryLayout());
    const m = this.factory.machines[`${x},${y}`] || null;
    if (m) m.cond = (this.mapState.placed.farm || []).find((p) => p.tx === x && p.ty === y)?.data?.cond ?? 1;
    return m;
  }

  machineCommand(k, cmd, arg) {
    const m = this.factory.machines[k] || (this.factory.sync(this.factoryLayout()), this.factory.machines[k]);
    if (!m) return { ok: false, msg: 'That machine is gone.' };
    const def = INDUSTRY[m.type];
    const giveAll = (list, what) => {
      let n = 0;
      for (const st of list) {
        const left = this.inventory.add(st.id, st.qty, st.quality || 0);
        n += st.qty - left;
        st.qty = left;
      }
      const rest = list.filter((st) => st.qty > 0);
      return { n, rest, msg: n ? `Took ${n} ${what}.` + (rest.length ? ' Your bag is full.' : '') : rest.length ? 'Your bag is full.' : `Nothing to take.` };
    };
    if (cmd === 'insert') {
      const st = this.inventory.slots[arg];
      if (!st) return { ok: false, msg: 'Pick something to put in.' };
      if (!recipeFor(m.type, st.id)) return { ok: false, msg: `The ${def.short} can't use ${ITEMS[st.id]?.name || 'that'}.` };
      const room = MACHINE_INPUT_CAP - m.input.reduce((n, x) => n + x.qty, 0);
      if (room <= 0) return { ok: false, msg: `The ${def.short} is full.` };
      const n = Math.min(room, st.qty);
      const same = m.input.find((x) => x.id === st.id && (x.quality || 0) === (st.quality || 0));
      if (same) same.qty += n;
      else m.input.push({ id: st.id, qty: n, quality: st.quality || 0 });
      this.inventory.removeAt(arg, n);
      const need = recipeFor(m.type, st.id).need;
      const have = m.input.filter((x) => x.id === st.id).reduce((a, x) => a + x.qty, 0);
      return { ok: true, msg: `Put ${n} ${ITEMS[st.id].name} in the ${def.short}.` + (have < need && !m.job ? ` It needs ${need} to start.` : '') };
    }
    if (cmd === 'repair') return this.repairThing(this.wornThings().find((t) => t.kind === 'machine' && t.id === k));
    if (cmd === 'collect') {
      const r = giveAll(m.output, 'from the tray');
      m.output = r.rest;
      return { ok: r.n > 0, msg: r.msg };
    }
    if (cmd === 'takeInput') {
      const r = giveAll(m.input, 'back');
      m.input = r.rest;
      return { ok: r.n > 0, msg: r.msg };
    }
    return { ok: false, msg: 'Unknown command.' };
  }

  industryStatus() {
    const layout = this.factoryLayout();
    const f = this.factory;
    const kinds = [...layout.values()].map((d) => INDUSTRY[d.type].kind);
    return {
      powered: this.factoryRunning,
      loadKW: this.hasPower() && this.powerSetup().wired ? f.demandKW(layout) : 0,
      machines: kinds.filter((k) => k === 'machine').length,
      running: Object.values(f.machines).filter((m) => m.job && m.job.left > 0).length,
      belts: kinds.filter((k) => k === 'belt' || k === 'sorter').length,
      itemsOnBelts: Object.keys(f.belts).length,
      made: { ...f.made },
    };
  }

  /** Turn a belt, sorter or arm a quarter clockwise. */
  rotateIndustry(obj) {
    const p = (this.mapState.placed.farm || []).find((q) => q.tx === obj.tx && q.ty === obj.ty && q.type === obj.type);
    if (!p) return null;
    p.data.dir = turn(p.data.dir || 'down', 1);
    p.variant = DIR_ORDER.indexOf(p.data.dir);
    obj.variant = p.variant;
    obj.data = p.data;
    obj.dir = p.data.dir;
    const map = this.maps.get('farm');
    if (map) invalidate(map);
    return p.data.dir;
  }

  setSorterFilter(obj, itemId) {
    const p = (this.mapState.placed.farm || []).find((q) => q.tx === obj.tx && q.ty === obj.ty && q.type === 'sorter');
    if (!p) return false;
    p.data.filter = itemId || null;
    obj.filter = p.data.filter;
    return true;
  }

  /** Give the player whatever a belt, arm or machine holds before it is picked up. */
  takeIndustryContents(obj) {
    const k = `${obj.tx},${obj.ty}`;
    const items = this.factory.contents(k);
    const probe = Inventory.from(this.inventory.serialize(), this.inventory.size);
    for (const st of items) if (probe.add(st.id, st.qty, st.quality || 0) > 0) return { ok: false, msg: 'Make room in your bag for what it holds first.' };
    for (const st of items) this.inventory.add(st.id, st.qty, st.quality || 0);
    delete this.factory.belts[k];
    delete this.factory.arms[k];
    delete this.factory.machines[k];
    return { ok: true, items };
  }

  /** The farm as robots see it. */
  robotCtx(setup = this.powerSetup(), powered = this.hasPower() && setup.wired) {
    const map = this.getMap('farm');
    const docks = new Map(setup.docks.map((d) => [dockKey(d.x, d.y), { x: d.x, y: d.y, powered, type: d.type, chargeKW: ROBOT_DEVICES[d.type]?.chargeKW }]));
    const crates = [];
    let bin = null;
    for (const o of map.objects) {
      if (o.type === 'robot_crate' && this.chests[o.data?.chestId]) crates.push({ key: `${o.tx},${o.ty}`, x: o.tx, y: o.ty, fw: 1, fh: 1, inv: this.chests[o.data.chestId] });
      else if (o.interact?.kind === 'shipping') bin = { x: o.tx, y: o.ty, fw: o.fw, fh: o.fh };
    }
    const avoid = new Set();
    for (const s of Object.values(map.spawns)) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) avoid.add(`${s.x + dx},${s.y + dy}`);
    for (const d of setup.docks) avoid.add(`${d.x},${d.y + 1}`);
    const a = map.farmArea;
    return {
      map, mapId: 'farm', farming: this.farming, docks, crates, bin, seasonKey: this.clock.seasonKey, rng: this.rng(), crops: CROPS,
      day: this.dayIndex(),
      mods: this.techMods(),
      sites: EXPLORE_SITES,
      exits: { village: { x: map.w - 1, y: 21 }, wild: { x: Math.floor(map.w / 2), y: 0 } },
      fertLevel: (id) => ITEMS[id]?.fert || 0,
      onSurvey: (r) => this.droneSurvey(r),
      onDeliver: (r) => this.droneDeliver(r),
      onExplore: (r) => this.droneExplore(r),
      seedCrop: (id) => ITEMS[id]?.crop,
      ship: (stack) => this.shipStack(stack),
      // the tractor only breaks grass (never paths or dirt lanes), inside the farm, away from doors
      tillable: (x, y) => !!a && x >= a.x && y >= a.y && x < a.x + a.w && y < a.y + a.h
        && [T.GRASS, T.DEEP_GRASS].includes(map.groundAt(x, y)) && !map.isSolid(x, y)
        && !this.mapState.objectAt(map, x, y) && !this.farming.soilAt('farm', x, y) && !avoid.has(`${x},${y}`),
    };
  }

  applyRobotFlags(setup = this.powerSetup()) {
    const map = this.maps.get('farm');
    if (!map) return;
    for (const o of map.objects) {
      if (o.type !== 'charging_dock' && o.type !== 'drone_pad') continue;
      const mine = this.robots.onDock(`${o.tx},${o.ty}`);
      o.active = setup.wired && this.hasPower();
      o.charging = mine.some((r) => r.charging);
      o.docked = mine.filter((r) => r.atHome()).length;
    }
  }

  robotsOnMap(mapId) {
    return mapId === 'farm' ? this.robots.list : [];
  }

  dockRobots(key) {
    return this.robots.onDock(key);
  }

  /** Place a robot from the bag at a farm tile. */
  placeRobot(map, slot, tx, ty) {
    const stack = this.inventory.slots[slot];
    const type = ITEMS[stack?.id]?.robot;
    if (!type) return { ok: false };
    if (map.id !== 'farm') return { ok: false, msg: 'Robots only work on your farm.' };
    const onPad = this.mapState.objectAt(map, tx, ty)?.type === 'drone_pad';
    if (!walkable(map, tx, ty) || (this.mapState.objectAt(map, tx, ty) && !onPad)) return { ok: false, msg: 'There is no room for it there.' };
    const flying = !!ROBOTS[type].flying;
    const want = flying ? 'drone_pad' : 'charging_dock';
    const cap = flying ? PAD_CAPACITY : DOCK_CAPACITY;
    const docks = this.powerSetup().docks
      .filter((d) => d.type === want)
      .map((d) => ({ ...d, key: dockKey(d.x, d.y), dist: Math.max(Math.abs(d.x - tx), Math.abs(d.y - ty)) }))
      .filter((d) => d.dist <= 3)
      .sort((a, b) => a.dist - b.dist);
    if (!docks.length) return { ok: false, msg: flying ? 'Place it within 3 tiles of a free Drone Pad.' : 'Place it within 3 tiles of a Charging Dock.' };
    const dock = docks.find((d) => this.robots.onDock(d.key).length < cap);
    if (!dock) return { ok: false, msg: flying ? 'That pad already has a drone.' : `That dock already has ${DOCK_CAPACITY} robots.` };
    const park = parkTile(dock.key, flying);
    if (!flying && !walkable(map, park.x, park.y)) return { ok: false, msg: 'Keep the tile below the dock clear - robots park there.' };
    const r = this.robots.add(type, dock.key, tx, ty);
    this.inventory.removeAt(slot, 1);
    this.robots.render(0);
    return { ok: true, placed: type, robot: r.id, msg: `${r.name} is online.` };
  }

  /** Robot screen commands. */
  robotCommand(id, cmd, arg) {
    const r = this.robots.get(id);
    if (!r) return { ok: false, msg: 'That robot is gone.' };
    if (cmd === 'toggle') {
      r.enabled = !r.enabled;
      if (!r.enabled && r.state !== 'working') this.robots.drop(r);
      return { ok: true, msg: r.enabled ? `${r.name} is back to work.` : `${r.name} is heading home to rest.` };
    }
    if (cmd === 'recall') {
      if (r.away) return { ok: false, msg: `${r.name} is away. It will come home when it is done.` };
      r.enabled = false;
      if (r.state !== 'working') this.robots.drop(r);
      return { ok: true, msg: `${r.name} is coming home.` };
    }
    if (cmd === 'install') {
      const s = this.inventory.slots[arg];
      const slotName = ITEMS[s?.id]?.upgrade;
      if (!slotName) return { ok: false, msg: 'That is not a robot upgrade.' };
      if (r.upgrades[slotName]) return { ok: false, msg: `${r.name} already has that upgrade.` };
      const full = r.soc;
      r.upgrades[slotName] = true;
      if (slotName === 'battery') r.battery = full * r.capacity;
      this.inventory.removeAt(arg, 1);
      return { ok: true, msg: `Installed: ${ITEMS[s.id].name}.` };
    }
    if (cmd === 'repair') return this.repairThing(this.wornThings().find((t) => t.kind === 'robot' && t.id === r.id));
    if (cmd === 'survey') {
      if (r.kind !== 'survey') return { ok: false, msg: 'Only the inspection drone surveys.' };
      if (r.away || r.task) return { ok: false, msg: `${r.name} is busy.` };
      r.surveyNow = true;
      return { ok: true, msg: `${r.name} is taking off.` };
    }
    if (cmd === 'deliver') {
      if (r.kind !== 'deliver') return { ok: false, msg: 'Only the delivery drone carries gifts.' };
      if (r.mission) return { ok: false, msg: `${r.name} already has a delivery.` };
      const s = this.inventory.slots[arg?.slot];
      const npc = this.npcData[arg?.npcId];
      if (!s || !giftable(s.id)) return { ok: false, msg: 'Pick something to give.' };
      if (!npc) return { ok: false, msg: 'Pick who it is for.' };
      if (!this.relationships.people[arg.npcId]?.met) return { ok: false, msg: `You haven't met ${npc.short || npc.name} yet.` };
      if (r.soc < 0.5) return { ok: false, msg: 'Charge it to at least 50% first.' };
      r.hopper = [{ id: s.id, qty: 1, quality: s.quality || 0 }];
      this.inventory.removeAt(arg.slot, 1);
      r.mission = { kind: 'deliver', target: arg.npcId, name: npc.short || npc.name };
      return { ok: true, msg: `${r.name} will fly the ${ITEMS[s.id].name} to ${npc.short || npc.name}.` };
    }
    if (cmd === 'explore') {
      if (r.kind !== 'explore') return { ok: false, msg: 'Only the exploration drone explores.' };
      const site = this.exploreSites(r.id).find((x) => x.id === arg);
      if (!site) return { ok: false, msg: 'Pick a destination.' };
      if (!site.ok) return { ok: false, msg: `Not yet: ${site.why}.` };
      r.mission = { kind: 'explore', target: arg, name: site.name };
      r.lastExploreDay = this.dayIndex();
      return { ok: true, msg: `${r.name} is setting off for ${site.name}.` };
    }
    if (cmd === 'loadSeeds' || cmd === 'load') {
      if (r.kind !== 'plant' && r.kind !== 'spread') return { ok: false, msg: 'Only the tractor and the crop drone take loads.' };
      const s = this.inventory.slots[arg];
      const want = r.kind === 'plant' ? 'seed' : 'fertilizer';
      if (ITEMS[s?.id]?.category !== want) return { ok: false, msg: r.kind === 'plant' ? 'Pick a stack of seeds.' : 'Pick a stack of fertilizer.' };
      const room = r.def.hopper - r.carrying;
      if (room <= 0) return { ok: false, msg: 'The seed hopper is full.' };
      const n = Math.min(room, s.qty);
      const same = r.hopper.find((h) => h.id === s.id);
      if (same) same.qty += n;
      else r.hopper.push({ id: s.id, qty: n, quality: 0 });
      this.inventory.removeAt(arg, n);
      return { ok: true, msg: `Loaded ${n} ${ITEMS[s.id].name}.` };
    }
    if (cmd === 'unload') {
      if (!r.hopper.length) return { ok: false, msg: 'It is not carrying anything.' };
      let moved = 0;
      for (const h of r.hopper) {
        const left = this.inventory.add(h.id, h.qty, h.quality);
        moved += h.qty - left;
        h.qty = left;
      }
      r.hopper = r.hopper.filter((h) => h.qty > 0);
      return { ok: moved > 0, msg: moved ? `Took ${moved} item${moved === 1 ? '' : 's'}.` + (r.hopper.length ? ' Your bag is full.' : '') : 'Your bag is full.' };
    }
    if (cmd === 'pickup') {
      if (r.away) return { ok: false, msg: `${r.name} is away. Wait for it to come back.` };
      if (!r.atHome() && r.state !== 'flat' && r.state !== 'paused') return { ok: false, msg: `Recall ${r.name} to its dock first.` };
      const items = [[r.type, 1, 0], ...Object.entries(r.upgrades).filter(([, on]) => on).map(([slot]) => [Object.keys(UPGRADES).find((k) => UPGRADES[k].slot === slot), 1, 0]), ...r.hopper.map((h) => [h.id, h.qty, h.quality])];
      if (!this.inventory.canAdd(r.type, 1)) return { ok: false, msg: 'No room in your bag.' };
      for (const [id, qty, q] of items) this.giveItem(id, qty, q);
      this.robots.remove(r.id);
      return { ok: true, msg: `Packed up ${r.name}.` };
    }
    return { ok: false, msg: 'Unknown command.' };
  }

  // ---- drones (T4) ------------------------------------------------------------
  droneReport(text, source) {
    this.droneReports.push({ day: this.dayIndex(), minutes: this.clock.minutes, text, ...(source ? { source } : {}) });
    if (this.droneReports.length > 30) this.droneReports.splice(0, this.droneReports.length - 30);
  }

  /** Inspection flight finished: count crops in reach and mark new caches. */
  droneSurvey(r) {
    const soil = this.farming.soilIn('farm').filter((e) => r.inReach(e.x, e.y) && e.soil.crop);
    const ripe = soil.filter((e) => e.soil.crop.ready && !e.soil.crop.dead).length;
    const dry = soil.filter((e) => !e.soil.crop.dead && !e.soil.watered).length;
    const dead = soil.filter((e) => e.soil.crop.dead).length;
    const rng = this.rng();
    const [lo, hi] = CACHES_PER_SURVEY;
    const want = lo + Math.floor(rng() * (hi - lo + 1));
    const ctx = this.robotCtx();
    const [dx, dy] = r.dockId.split(',').map(Number);
    let found = 0;
    for (let tries = 0; tries < 60 && found < want && this.caches.length < 6; tries++) {
      const x = dx - r.radius + Math.floor(rng() * (r.radius * 2 + 1));
      const y = dy - r.radius + Math.floor(rng() * (r.radius * 2 + 1));
      if (!ctx.tillable(x, y) || this.caches.some((c) => c.x === x && c.y === y)) continue;
      this.caches.push({ x, y });
      found++;
    }
    const parts = [`${soil.length} crops in view`, `${ripe} ripe`, `${dry} dry`];
    if (dead) parts.push(`${dead} failed`);
    this.droneReport(`Survey: ${parts.join(', ')}.${found ? ` Marked ${found} buried cache${found === 1 ? '' : 's'} - dig with the hoe.` : ''}`);
  }

  /** Delivery drone reached the village: give the gift as if from you. */
  droneDeliver(r) {
    const m = r.mission;
    const gift = r.hopper[0];
    const npc = this.npcData[m.target];
    if (!gift || !npc) return;
    const day = this.dayIndex();
    const res = this.relationships.give(m.target, npc, gift.id, { day, isBirthday: this.isBirthday(m.target), year: this.clock.year });
    const name = npc.short || npc.name;
    if (!res.ok) {
      this.droneReport(`Delivery: ${name} couldn't take the ${ITEMS[gift.id].name} (${res.reason === 'today' ? 'already had a gift today' : 'two gifts this week'}). Bringing it back.`);
      return;
    }
    r.hopper = [];
    r.stat('delivered');
    this.ledger.droneGifts[m.target] = (this.ledger.droneGifts[m.target] || 0) + 1;
    const feel = { loved: 'loved it', liked: 'liked it', neutral: 'said thanks', disliked: "didn't like it", hated: 'really did not like it' }[res.taste];
    this.droneReport(`Delivery: ${name} received the ${ITEMS[gift.id].name} and ${feel}.`);
    this.game?.bus.emit('gift:given', { id: m.target, item: gift.id, taste: res.taste, drone: true });
  }

  /** Exploration drone is back: loot into its hopper, a find for the report. */
  droneExplore(r) {
    const site = EXPLORE_SITES[r.mission.target];
    const rng = this.rng();
    const roll = ([id, lo, hi]) => ({ id, qty: lo + Math.floor(rng() * (hi - lo + 1)), quality: 0 });
    const loot = [];
    const pool = [...site.loot];
    for (let i = 0; i < 2 && pool.length; i++) loot.push(roll(pool.splice(Math.floor(rng() * pool.length), 1)[0]));
    if (rng() < 0.25) loot.push(roll(site.rare[0]));
    for (const l of loot) {
      const same = r.hopper.find((h) => h.id === l.id);
      if (same) same.qty += l.qty;
      else r.hopper.push(l);
    }
    const seen = (this.flags[`drone.${r.mission.target}`] || 0);
    const find = site.finds[seen % site.finds.length];
    this.flags[`drone.${r.mission.target}`] = seen + 1;
    this.droneReport(`${site.name}: ${find} Brought back ${loot.map((l) => `${l.qty} ${ITEMS[l.id].name}`).join(', ')}.`);
  }

  villagersForDelivery() {
    const day = this.dayIndex();
    return Object.entries(this.npcData).map(([id, n]) => ({
      id,
      name: n.name,
      short: n.short || n.name,
      met: !!this.relationships.people[id]?.met,
      giftsThisWeek: this.relationships.giftsThisWeek(id, day),
      birthdayToday: this.isBirthday(id),
    }));
  }

  exploreSites(robotId) {
    const r = this.robots.get(robotId);
    const today = this.dayIndex();
    return Object.entries(EXPLORE_SITES).map(([id, s]) => {
      let why = null;
      if (s.needsUpgrade && !r?.upgrades[s.needsUpgrade]) why = 'battery upgrade needed';
      else if (r && r.mission) why = 'already on a mission';
      else if (r && r.battery < Math.min(r.capacity, s.kwh + 0.1)) why = 'needs more charge';
      else if (r && r.lastExploreDay === today) why = 'already explored today';
      return { id, name: s.name, minutes: s.minutes, kwh: s.kwh, ok: !!r && !why, why };
    });
  }

  /** Dig up a marked cache with the hoe. Returns the loot or null. */
  digCache(x, y) {
    const i = this.caches.findIndex((c) => c.x === x && c.y === y);
    if (i < 0) return null;
    this.caches.splice(i, 1);
    const rng = this.rng();
    const [id, lo, hi] = CACHE_LOOT[Math.floor(rng() * CACHE_LOOT.length)];
    const qty = lo + Math.floor(rng() * (hi - lo + 1));
    this.giveItem(id, qty);
    return { id, qty };
  }

  /** Simulate `minutes` of the electrical system starting at clock minute `start`. */
  stepPower(minutes, start = this.clock.minutes, { asleep = false, robotKW = 0, setup: given = null } = {}) {
    if (minutes <= 0 || !this.hasPower()) return;
    const setup = given || this.powerSetup();
    const mods = this.techMods();
    const env = { minutes: start, seasonKey: this.clock.seasonKey, weatherKey: this.weather.today, setup, robotKW, solarMult: mods.solarMult * this.panelCondition().eff, invIdleMult: mods.invIdleMult, minSocMult: mods.minSocMult };
    if (!setup.hub && !this.irrigation && this.automation.lampMode === 'auto') {
      this.power.step(minutes, { ...env, lampMode: 'auto' }); // nothing minute-specific: one batch
    } else {
      for (let i = 0; i < minutes; i++) {
        const t = start + i;
        this.runAutomation(t, setup, asleep);
        const pumping = !!this.irrigation;
        const last = this.power.step(1, {
          ...env,
          minutes: t,
          lampMode: this.automation.lampMode,
          pumpKW: pumping ? setup.pumps * SMART_DEVICES.irrigation_pump.loadKW : 0,
        });
        if (pumping) this.advanceIrrigation(last, setup, t);
      }
    }
    this.applyPowerFlags(setup);
  }

  /** Unique day number for "once a day" rules. */
  dayIndex() {
    return (this.clock.year - 1) * 112 + this.clock.season * 28 + this.clock.day;
  }

  /** Live sensor readings and which capabilities the farm has. */
  readSensors(t, setup = this.powerSetup(), asleep = false) {
    const last = this.power.last;
    const hubPowered = setup.hub > 0 && setup.wired && !(last.unmet > 0);
    const has = {
      hub: hubPowered,
      soil: setup.sensors.soil.length > 0,
      light: setup.sensors.light.length > 0,
      motion: setup.sensors.motion.length > 0,
      weather: setup.sensors.weather.length > 0,
      battery: setup.batteryIds.length > 0 && setup.inverters > 0,
      inverter: setup.inverters > 0,
      pump: setup.pumps > 0 && setup.sprinklers.length > 0,
    };
    let soilDry = null;
    if (has.soil) {
      let planted = 0;
      let dry = 0;
      const r = SMART_DEVICES.soil_sensor.radius;
      for (const sn of setup.sensors.soil) {
        for (const { x, y, soil } of this.farming.soilIn(sn.mapId)) {
          if (!soil.crop || soil.crop.dead || Math.abs(x - sn.x) > r || Math.abs(y - sn.y) > r) continue;
          planted++;
          if (!soil.watered) dry++;
        }
      }
      soilDry = planted ? dry / planted : null;
    }
    let motion = false;
    if (has.motion && !asleep && this.map) {
      const pt = this.playerTile();
      const r = SMART_DEVICES.motion_sensor.radius;
      motion = setup.sensors.motion.some((m) => m.mapId === this.map.id && Math.abs(pt.x - m.x) <= r && Math.abs(pt.y - m.y) <= r);
    }
    const sensors = {
      soilDry,
      raining: !!WEATHER[this.weather.today]?.waters,
      rainTomorrow: !!WEATHER[this.weather.tomorrow]?.waters,
      dark: sunElevation(t, this.clock.seasonKey) < 3,
      soc: has.battery ? last.soc : null,
      surplusKW: Math.max(0, -(last.grid || 0)),
      motion,
      quietMinutes: this.quietMinutes,
    };
    return { has, sensors };
  }

  runAutomation(t, setup, asleep) {
    const { has, sensors } = this.readSensors(t, setup, asleep);
    this.quietMinutes = sensors.motion ? 0 : Math.min(999, this.quietMinutes + 1);
    this.lastSensors = { has, sensors };
    for (const { rule, action } of this.automation.evaluate({ day: this.dayIndex(), minutes: t, has, sensors })) {
      const res = this.runAction(action, setup);
      this.automation.note(this.dayIndex(), t, `${rule.name}: ${res.msg}`);
    }
  }

  /** Carry out an automation action (also used by the hub's buttons). */
  runAction(action, setup = this.powerSetup()) {
    switch (action.type) {
      case 'irrigate': {
        if (!setup.pumps) return { ok: false, msg: 'no irrigation pump' };
        if (!setup.sprinklers.length) return { ok: false, msg: 'no smart sprinklers on the farm' };
        if (!setup.wired) return { ok: false, msg: 'the pump has no power' };
        if (this.irrigation) return { ok: false, msg: 'already watering' };
        this.irrigation = { left: SMART_DEVICES.irrigation_pump.runMinutes, unmet: 0 };
        this.applyPowerFlags(setup);
        return { ok: true, msg: 'irrigation started' };
      }
      case 'lamps_on':
      case 'lamps_off':
      case 'lamps_auto':
        this.automation.lampMode = action.type.slice(6);
        return { ok: true, msg: ACTIONS[action.type].label.toLowerCase() };
      case 'set_mode':
        if (!setup.inverters) return { ok: false, msg: 'no inverter' };
        this.power.mode = action.value;
        return { ok: true, msg: `inverter set to ${action.value.replace('_', '-')}` };
      case 'notify':
        this.game?.toast(`Hub: ${action.value}`, 3);
        return { ok: true, msg: `message "${action.value}"` };
      default:
        return { ok: false, msg: 'unknown action' };
    }
  }

  advanceIrrigation(last, setup, t) {
    const run = this.irrigation;
    if (!setup.pumps || !setup.sprinklers.length) {
      this.irrigation = null;
      this.automation.note(this.dayIndex(), t, 'Irrigation stopped: pump or sprinklers removed.');
      return;
    }
    run.unmet += last.unmet || 0;
    run.left -= 1;
    if (run.left > 0) return;
    this.irrigation = null;
    if (run.unmet > 0.01) {
      this.automation.note(this.dayIndex(), t, 'Irrigation stopped: not enough power for the pump.');
      return;
    }
    let n = 0;
    for (const sp of setup.sprinklers) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && this.farming.water('farm', sp.x + dx, sp.y + dy)) n++;
      }
    }
    this.automation.note(this.dayIndex(), t, `Irrigation finished: watered ${n} tile${n === 1 ? '' : 's'}.`);
    this.game?.bus.emit('irrigation:done', { tiles: n });
  }

  /** Live status for the hub's Devices page. */
  smartStatus() {
    const setup = this.powerSetup();
    const { has, sensors } = this.readSensors(this.clock.minutes, setup);
    const devices = [];
    for (const mapId of POWER_MAPS) {
      for (const p of this.mapState.placed[mapId] || []) {
        const d = SMART_DEVICES[p.type];
        if (!d) continue;
        let reading = null;
        if (d.sensor === 'soil') reading = sensors.soilDry;
        else if (d.sensor === 'light') reading = sensors.dark ? 'dark' : 'bright';
        else if (d.sensor === 'motion') reading = !!sensors.motion;
        else if (d.sensor === 'weather') reading = this.weather.today;
        else if (d.kind === 'pump' || d.kind === 'sprinkler') reading = !!this.irrigation;
        devices.push({ type: p.type, name: d.short, active: setup.wired, reading });
      }
    }
    return { has, sensors, devices };
  }

  /** Write live status onto placed objects so sprites and lights can show it. */
  applyPowerFlags(setup = this.powerSetup()) {
    const last = this.power.last;
    const hasInv = setup.inverters > 0;
    for (const mapId of POWER_MAPS) {
      const map = this.maps.get(mapId);
      if (!map) continue;
      for (const o of map.objects) {
        if (!DEVICES[o.type]) continue;
        if (o.type === 'electric_lamp') o.powered = !!last.lampsOn;
        else if (o.type === 'battery_bank') {
          const b = this.power.batteries[o.id];
          o.soc = b ? b.soc / DEVICES.battery_bank.capacityKWh : 0;
          o.active = hasInv;
        } else if (o.type === 'solar_panel') {
          o.output = hasInv ? last.factor || 0 : 0;
          o.active = hasInv;
        } else if (o.type === 'grid_meter') o.active = true;
        else {
          o.active = setup.wired;
          if (o.type === 'irrigation_pump') o.running = !!this.irrigation;
          else if (o.type === 'smart_sprinkler') o.spraying = !!this.irrigation && setup.pumps > 0;
          else if (o.type === 'motion_sensor') o.triggered = !!this.lastSensors?.sensors.motion;
          else if (o.type === 'soil_sensor') o.reading = this.lastSensors?.sensors.soilDry ?? 0;
          else if (o.type === 'weather_station') o.reading = this.weather.today;
          else if (o.type === 'light_sensor') o.reading = solarFactor(this.clock.minutes, this.clock.seasonKey, this.weather.today);
        }
      }
    }
  }

  /**
   * End the day: sell the bin, advance date/weather, grow crops, restore energy.
   * Returns { summary, passedOut, penalty, events: [] } for the night screens.
   */
  endDay({ passedOut = false } = {}) {
    for (const st of this.shipping) if (ITEMS[st.id]?.artisan) this.ledger.artisanShipped += st.qty;
    const cropMult = this.skills.mods().cropPriceMult;
    const summary = shippingSummary(this.shipping, (id) => (ITEMS[id]?.category === 'crop' ? cropMult : 1)); // M5 Farming 10
    this.marketLedger(summary); // market day: pack up the stall, add a "Market stall" line (src/world/marketWorld.js)
    this.money += summary.total;
    this.story.shippedGold += summary.total; // M6
    this.shipping = [];
    const lateMinutes = this.clock.minutes;

    let penalty = 0;
    if (passedOut) {
      penalty = Math.min(1000, Math.floor(this.money * 0.1));
      this.money -= penalty;
    }

    // Electricity keeps running while you sleep: simulate to 6:00 next morning, then close the day
    let energy = null;
    if (this.hasPower() || this.robots.list.length) {
      this.stepMinutes(30 * 60 - this.clock.minutes, this.clock.minutes, { asleep: true });
      const setup = this.powerSetup();
      const d = this.power.settleDay(this.clock.dateLabel(), { meter: setup.meter });
      this.ledger.solarKWh += d.day?.pv || 0;
      this.money = Math.max(0, this.money - d.fee);
      energy = { day: d.day, fee: d.fee };
    }

    const { seasonChanged } = this.clock.nextDay();
    if (seasonChanged) this.farming.seasonChange(this.clock.seasonKey);
    if (seasonChanged && energy) {
      const st = this.power.settleSeason();
      this.money = Math.max(0, this.money - st.bill) + st.payout;
      energy.statement = st;
    }
    this.weather.advance(this.seed, this.clock);
    const rain = !!WEATHER[this.weather.today]?.waters;
    const rng = this.rng();
    const sprinklers = this.mapState.placedOfType('sprinkler').map(({ mapId, x, y }) => ({ mapId, x, y }));
    this.farming.dailyUpdate({
      seasonKey: this.clock.seasonKey,
      rain: (mapId) => rain && !(MAP_DEFS[mapId] && this.getMap(mapId).indoor),
      rng,
      sprinklers,
    });
    const events = [];
    for (const mapId of ['farm']) {
      const giant = this.farming.giantCheck(mapId, rng);
      if (giant) {
        const map = this.getMap(mapId);
        for (let y = giant.y; y < giant.y + 3; y++) {
          for (let x = giant.x; x < giant.x + 3; x++) {
            this.farming.clear(mapId, x, y); // crop
            this.farming.clear(mapId, x, y); // soil
          }
        }
        this.mapState.placeObject(map, 'giant_crop', giant.x, giant.y, { data: { crop: giant.crop } });
        events.push({ kind: 'giant', crop: giant.crop });
      }
    }
    this.mapState.hits.clear();

    // Energy: full after a good night; late nights and passing out cost you.
    const max = this.player.maxEnergy;
    if (passedOut) this.player.energy = Math.floor(max * 0.5);
    else if (lateMinutes > 1440) this.player.energy = Math.floor(max * 0.75);
    else this.player.energy = max;
    const notes = [...this.storyMorning(), ...this.homeMorning(), ...this.minesMorning(), ...this.farmLifeMorning(seasonChanged), ...this.spaceMorning(), ...this.techMorning(rain)];
    this.planNpcs();
    this.robots.newDay();
    this.game?.bus.emit('day:start', { clock: this.clock, weather: this.weather.today, seasonChanged });
    if (this.hasPower()) this.applyPowerFlags();
    return { summary, passedOut, penalty, events, seasonChanged, energy, notes };
  }

  get season() {
    return this.clock.seasonKey;
  }

  // ---- villagers (M3) ---------------------------------------------------------
  /** Swap the villager set (tests use small stub casts). */
  useVillagers(npcs, dialogue = {}) {
    this.npcData = npcs;
    this.dialogue = dialogue;
    this.npcs = new NpcManager((id) => this.getMap(id), npcs);
  }

  dayInfo() {
    return { weekday: WEEKDAYS[this.clock.weekday], season: this.clock.seasonKey, raining: !!WEATHER[this.weather.today]?.waters, festival: this.festivalDay() };
  }

  planNpcs() {
    this.npcs.planDay(this.dayInfo());
    this.updateNpcs();
  }

  /** Move everyone to where the clock says they are (fractional minutes for smooth walking). */
  updateNpcs() {
    this.npcs.update(this.clock.minutes + Math.min(0.999, this.minuteAcc || 0));
  }

  isBirthday(id) {
    const b = this.npcData[id]?.birthday;
    return !!b && b.season === this.clock.seasonKey && b.day === this.clock.day;
  }

  talkContext(id) {
    const v = this.npcs.get(id);
    return {
      hearts: this.relationships.hearts(id),
      season: this.clock.seasonKey,
      weather: this.weather.today,
      weekday: WEEKDAYS[this.clock.weekday],
      map: v?.map || this.map?.id,
      minutes: this.clock.minutes,
      year: this.clock.year,
      flags: new Set(Object.keys(this.flags).filter((k) => this.flags[k])),
    };
  }

  faceVillager(v) {
    const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
    if (v && !v.moving) {
      v.faceDir = opp[this.player.dir];
      v.dir = v.faceDir;
    }
  }

  /** Talk to a villager. Returns { speaker, portrait, lines, event, intro }. */
  talkTo(id) {
    const v = this.npcs.get(id);
    const npc = this.npcData[id];
    const dlg = this.dialogue[id] || {};
    const day = this.dayIndex();
    this.faceVillager(v);
    const { intro } = this.relationships.talk(id, day);
    if (!intro || !this.dialogue[id]?.intro?.length) {
      const story = this.storyTalk(id); // M6: quest talk objectives, festival chatter
      if (story) return story;
    }
    const ctx = this.talkContext(id);
    const out = { speaker: npc?.short || npc?.name || id, portrait: npc?.look || null, lines: null, event: null, intro };
    if (intro && dlg.intro?.length) {
      out.lines = dlg.intro.map((l) => (typeof l === 'string' ? { text: l } : l));
      return out;
    }
    const ev = pendingEvent(dlg, { hearts: ctx.hearts, map: ctx.map, seen: (e) => this.relationships.sawEvent(id, e) });
    if (ev) {
      this.relationships.markEvent(id, ev.id);
      out.event = ev.id;
      out.lines = ev.lines.map((l) => (typeof l === 'string' ? { text: l } : l));
      return out;
    }
    const rel = this.relationships.get(id);
    const pick = pickLine(dlg, ctx, { npcId: id, day, lastIndex: rel.lastLine ?? -1 });
    if (pick) rel.lastLine = pick.index;
    out.lines = gossipLines(this, id) || pick?.lines || [{ text: 'Hello there.' }]; // Phase 2: some days, gossip
    if (this.isBirthday(id)) out.lines = [{ text: "It's my birthday today, you know.", emotion: 'happy' }, ...out.lines];
    return out;
  }

  /** Give the held item (one of it) to a villager. Returns { ok, msg?, lines?, taste? }. */
  giveGift(id, slot = this.hotbar) {
    const stack = this.inventory.slots[slot];
    const npc = this.npcData[id];
    if (!stack || !npc) return { ok: false, msg: 'Nothing to give.' };
    if (!giftable(stack.id)) return { ok: false, msg: `${npc.short || npc.name} can't use that.` };
    const day = this.dayIndex();
    const isBirthday = this.isBirthday(id);
    const r = this.relationships.give(id, npc, stack.id, { day, isBirthday, year: this.clock.year });
    if (!r.ok) {
      const msg = r.reason === 'today' ? `You already gave ${npc.short} a gift today.` : `You've given ${npc.short} two gifts this week.`;
      return { ok: false, msg };
    }
    const itemId = stack.id;
    this.inventory.removeAt ? this.inventory.removeAt(slot, 1) : this.inventory.remove(itemId, 1);
    this.faceVillager(this.npcs.get(id));
    const lines = giftReaction(this.dialogue[id], r.taste, itemId, { birthday: isBirthday, day, npcId: id });
    this.game?.bus.emit('gift:given', { id, item: itemId, taste: r.taste });
    rippleGift(this, id, r.taste); // Phase 2: friends of the receiver smile, rivals frown (a little)
    const extra = this.storyGift(id, itemId, r.points); // M6: Frostfall secret friend
    if (extra) lines.push({ text: extra });
    return { ok: true, taste: r.taste, points: r.points, lines, speaker: npc.short || npc.name, portrait: npc.look };
  }

  socialSummary() {
    const day = this.dayIndex();
    return Object.entries(this.npcData).map(([id, n]) => {
      const r = this.relationships.people[id];
      return {
        id,
        name: n.name,
        short: n.short || n.name,
        role: n.role,
        look: n.look,
        met: !!r?.met,
        hearts: this.relationships.hearts(id),
        maxHearts: MAX_HEARTS,
        points: r?.points || 0,
        talkedToday: this.relationships.talkedToday(id, day),
        giftsThisWeek: this.relationships.giftsThisWeek(id, day),
        birthday: n.birthday,
        known: r?.known || { loves: [], likes: [], dislikes: [], hates: [] },
      };
    });
  }

  // ---- persistence ----------------------------------------------------------
  newGame() {
    for (const [id, qty] of STARTING_INVENTORY) this.inventory.add(id, qty);
    this.player.water = 40;
    this.weather = WeatherState.initial(this.seed, this.clock);
    this.enter(START.map, START.spawn);
    this.planNpcs();
  }

  serialize() {
    return {
      mapId: this.map.id,
      x: Math.round(this.player.x * 10) / 10,
      y: Math.round(this.player.y * 10) / 10,
      dir: this.player.dir,
      discovered: [...this.discovered],
      flags: { ...this.flags },
      playTime: Math.round(this.playTime),
      look: this.player.look,
      // Stage 1 (save v2)
      seed: this.seed,
      money: this.money,
      energy: this.player.energy,
      water: this.player.water,
      clock: this.clock.serialize(),
      weather: this.weather.serialize(),
      inventory: this.inventory.serialize(),
      hotbar: this.hotbar,
      shipping: this.shipping.map((s) => ({ ...s })),
      farming: this.farming.serialize(),
      mapState: (({ removed, placed }) => ({ removed: { ...removed, mine: undefined }, placed: { ...placed, mine: undefined } }))(this.mapState.serialize()),
      chests: Object.fromEntries(Object.entries(this.chests).map(([k, v]) => [k, v.serialize()])),
      nextChestId: this.nextChestId,
      knownRecipes: [...this.knownRecipes],
      power: this.power.serialize(),
      automation: this.automation.serialize(),
      relationships: this.relationships.serialize(),
      robots: this.robots.serialize(),
      caches: this.caches.map((c) => ({ ...c })),
      factory: this.factory.serialize(),
      research: this.lab.serialize(),
      orbit: this.orbit.serialize(),
      farmLife: this.serializeFarmLife(),
      mines: this.serializeMines(),
      story: this.serializeStory(), // M6
      home: this.serializeHome(), // M7
      quests: this.quests.serialize(),
      ledger: JSON.parse(JSON.stringify(this.ledger)),
      droneReports: this.droneReports.slice(),
    };
  }

  /** Restore from a save. Falls back to the start point if the saved map/position is no longer valid. */
  load(state) {
    this.flags = { ...(state.flags || {}) };
    this.playTime = state.playTime || 0;
    this.discovered = new Set((Array.isArray(state.discovered) ? state.discovered : []).filter((id) => typeof id === 'string' && this.hasMap(id))); // M8: junk-proof
    if (state.look) this.player.setLook(state.look);

    if (Number.isFinite(state.seed)) this.seed = state.seed;
    this.money = Number.isFinite(state.money) ? state.money : STARTING_MONEY;
    this.player.energy = Number.isFinite(state.energy) ? Math.min(state.energy, MAX_ENERGY) : MAX_ENERGY;
    this.player.water = Number.isFinite(state.water) ? state.water : 40;
    if (state.clock) this.clock = Clock.from(state.clock);
    if (state.weather) this.weather = WeatherState.from(state.weather);
    if (state.inventory) this.inventory = Inventory.from(state.inventory, 36);
    else for (const [id, qty] of STARTING_INVENTORY) this.inventory.add(id, qty); // v1 save: hand over the starter kit
    this.hotbar = Number.isInteger(state.hotbar) ? Math.max(0, Math.min(HOTBAR_SIZE - 1, state.hotbar)) : 0;
    this.shipping = Array.isArray(state.shipping) ? state.shipping.filter((s) => s && s.id) : [];
    if (state.farming) this.farming = Farming.from(state.farming);
    this.mapState = new MapState(state.mapState || {});
    this.chests = {};
    for (const [k, v] of Object.entries(state.chests || {})) this.chests[k] = Inventory.from(v, 36);
    this.nextChestId = state.nextChestId || 1;
    if (Array.isArray(state.knownRecipes)) for (const r of state.knownRecipes) this.knownRecipes.add(r);
    this.power = PowerGrid.from(state.power);
    this.automation = Automation.from(state.automation);
    this.relationships = Relationships.from(state.relationships);
    this.robots = RobotFleet.from(state.robots);
    this.factory = Factory.from(state.factory);
    this.lab = ResearchLab.from(state.research);
    this.orbit = Orbit.from(state.orbit);
    this.loadFarmLife(state.farmLife);
    this.loadMines(state.mines);
    this.loadStory(state.story); // M6
    this.loadHome(state.home, state); // M7
    this.quests = QuestBook.from(state.quests);
    const lg = state.ledger || {};
    this.ledger = { solarKWh: +lg.solarKWh || 0, artisanShipped: +lg.artisanShipped || 0, repairs: +lg.repairs || 0, droneGifts: { ...(lg.droneGifts || {}) } };
    this.applyResearch();
    this.caches = Array.isArray(state.caches) ? state.caches.filter((c) => Number.isFinite(c?.x) && Number.isFinite(c?.y)) : [];
    this.droneReports = Array.isArray(state.droneReports) ? state.droneReports.slice(-30) : [];
    this.maps.clear(); // rebuild with mapState applied
    this.planNpcs();

    if (state.mapId === 'mine' && this.hasMap('ridge')) {
      this.enter('ridge', 'mine_mouth'); // mine floors aren't saved: you come up at the mouth
      return { relocated: true };
    }
    if (!this.hasMap(state.mapId)) {
      this.enter(START.map, START.spawn);
      return { relocated: true };
    }
    const map = this.getMap(state.mapId);
    if (bodyHits(map, state.x, state.y)) {
      const first = Object.values(map.spawns)[0];
      this.enter(state.mapId, { ...spawnToFeet(first), dir: first.dir });
      return { relocated: true };
    }
    this.enter(state.mapId, { x: state.x, y: state.y, dir: state.dir || 'down' });
    return { relocated: false };
  }
}

installStory(World); // M6: story, restoration, festivals, requests (src/world/storyWorld.js)
installHome(World); // M7: profile, house, furniture, collections, archive, achievements (src/world/homeWorld.js)
import { installArtisan } from './artisanWorld.js'; // Phase 1
installArtisan(World); // Phase 1: preserves jar, cheese press, whisking crock, spinning wheel (src/world/artisanWorld.js)
import { installCoast } from './coastWorld.js'; // Wendmouth Strand + Glimmer Dell
installCoast(World); // tides, rock pools, storm wash-up, sea fish, the dell's stumps and glow-moths (src/world/coastWorld.js)
import { installMarket } from './marketWorld.js'; // market day
installMarket(World); // Monday market by the bridge: your stall, Bram's river cart (src/world/marketWorld.js)
import { installRomance } from './romanceWorld.js'; installRomance(World); // Phase 2: courting, proposals, the wedding on Hollow Green, married life (src/world/romanceWorld.js)
import { installModern } from './modernWorld.js'; installModern(World); // Phase 2: cordless tools + batteries, the pocket phone, deliveries, texts (src/world/modernWorld.js)
import { installDeep } from './deepWorld.js'; installDeep(World); // Phase 3: bombs, glow jars, special mine floors, recipes by depth (src/world/deepWorld.js)
import { installPasture } from './pastureWorld.js'; installPasture(World); // Phase 3: grazing, families, the incubator, rehoming (src/world/pastureWorld.js)
import { installOrchard } from './orchardWorld.js'; installOrchard(World); // Phase 3: fruit trees, crows and scarecrows, crop crosses (src/world/orchardWorld.js)
import { installLegends } from './legendWorld.js'; installLegends(World); // Phase 4: the five legendary fish, their rumours and mounts (src/world/legendWorld.js)
import { installNights } from './nightWorld.js'; installNights(World); // Phase 4: night events and evening sights (src/world/nightWorld.js)
import { installFest } from './festWorld.js'; installFest(World); // Phase 4: festival letters, Kite Day, Glow-Moth Evening, Quilting Day and the village quilt (src/world/festWorld.js)
