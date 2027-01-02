// M7 World section: your farmer (profile + wardrobe), the farmhouse (tiers, furniture, wallpaper, floors,
// fridge), extra farm structures, dig spots, the collection journal, the Valley Archive and achievements.
// Installed onto World.prototype by installHome (World.js); a few existing methods are wrapped, never replaced.
import { FURNITURE, STARTER_FURNITURE, STARTER_EXTRAS, WALLPAPERS, FLOORS } from '../data/furniture.js';
import { HOUSE_TIERS, HOUSE_DAYS, FARM_STRUCTURES } from '../data/house.js';
import { STARTER_OWNED, STYLE_OPTIONS, DEFAULT_PROFILE, cleanProfile } from '../data/wardrobe.js';
import { DIG_LOOT, DIG_SPOTS_PER_DAY, FISH_TREASURE, CRATE_ARTIFACT, GEODE_LOOT, MINERAL_IDS, ARTIFACTS, RARE_ITEMS } from '../data/collections.js';
import { ACHIEVEMENTS, ACHIEVEMENT_ORDER } from '../data/achievements.js';
import { ITEMS } from '../data/items.js';
import { CROPS } from '../data/crops.js';
import { FISH } from '../data/fish.js';
import { MONSTERS } from '../data/mines.js';
import { DISHES } from '../data/cooking.js';
import { RECIPES } from '../data/recipes.js';
import { OBJECT_TYPES } from './objects.js';
import { invalidate } from './MapState.js';
import { T } from './tiles.js';
import { walkable } from '../systems/Pathfinding.js';
import { luckFor, luckyPick, luckCount } from '../systems/Luck.js'; // Phase 1: daily luck
import { pickWeighted, MUSEUM_ITEMS, museumSlotOf, museumKind, museumRewardsDue, nextMuseumReward, pageTotals, completionOf, newAchievements } from '../systems/Collections.js';

export const HOME_MAPS = ['farmhouse', 'shed'];
const BOOT_TINT = { leather_boots: '#6a4430', ridge_boots: '#5a6a7a', frost_boots: '#8fb8d8', ember_boots: '#c9603a' };
const DIG_GROUND = new Set([T.GRASS, T.DEEP_GRASS, T.DIRT, T.SAND]);
const NO_FLOOR = new Set([T.WALL, T.VOID, T.WATER]);
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
/** Furniture layers: rugs lie under things, wall pieces hang above them; only the same layer collides. */
export const layerOf = (type) => (FURNITURE[type]?.spot === 'flat' ? 'flat' : FURNITURE[type]?.spot === 'wall' ? 'wall' : 'solid');
const sizeOf = (type) => ({ w: OBJECT_TYPES[type]?.fw ?? FURNITURE[type]?.fw ?? 1, h: OBJECT_TYPES[type]?.fh ?? FURNITURE[type]?.fh ?? 1 });

const HomeMethods = {
  // ---- state ----------------------------------------------------------------------------------
  resetHome() {
    this.profileInfo = { name: DEFAULT_PROFILE.name, farmName: DEFAULT_PROFILE.farmName, pronouns: DEFAULT_PROFILE.pronouns };
    this.home = {
      look: null, unlocked: [], tier: 0, upgrade: null, decor: {}, fridge: null,
      seen: {}, cropKinds: [], cooked: {}, crafted: {}, monsters: {}, dug: 0,
      museum: {}, museumPaid: 0, achievements: {}, furniturePlaced: 0,
      starterExtras: 0, // interiors pass: the extra starter pieces have been handed over
    };
  },

  serializeHome() {
    return { profile: { ...this.profileInfo }, ...JSON.parse(JSON.stringify(this.home)) };
  },

  /** d: the saved `home` key (absent on pre-M7 saves). */
  loadHome(d, state = {}) {
    this.resetHome();
    if (!d || typeof d !== 'object') {
      this.home.look = state.look ? { ...state.look } : null;
      this.placeStarterFurniture(); // M7 made the farmhouse's starter pieces movable
      for (const st of this.inventory.slots) if (st) this.home.seen[st.id] = 1;
      for (const inv of Object.values(this.chests || {})) for (const st of inv.slots || []) if (st) this.home.seen[st.id] = 1;
      if (this.home.look) this.applyLook();
      return;
    }
    const p = cleanProfile({ ...d.profile, look: {} });
    this.profileInfo = { name: p.name, farmName: p.farmName, pronouns: p.pronouns };
    const h = this.home;
    h.look = d.look && typeof d.look === 'object' ? { ...d.look } : state.look || null;
    h.unlocked = (d.unlocked || []).filter((k) => typeof k === 'string');
    h.tier = Math.max(0, Math.min(HOUSE_TIERS.length - 1, d.tier | 0));
    h.upgrade = d.upgrade && d.upgrade.tier > h.tier ? { tier: d.upgrade.tier | 0, day: d.upgrade.day | 0 } : null;
    for (const [mapId, rooms] of Object.entries(d.decor || {})) {
      for (const [room, v] of Object.entries(rooms || {})) {
        const e = {};
        if (WALLPAPERS[v?.wall]) e.wall = v.wall;
        if (FLOORS[v?.floor]) e.floor = v.floor;
        ((h.decor[mapId] ||= {})[room] = e);
      }
    }
    h.fridge = d.fridge && this.chests[d.fridge] ? d.fridge : null;
    for (const [k, v] of Object.entries(d.seen || {})) if (ITEMS[k] && v) h.seen[k] = 1;
    h.cropKinds = (d.cropKinds || []).filter((id) => CROPS[id]);
    for (const key of ['cooked', 'crafted', 'monsters']) for (const [k, v] of Object.entries(d[key] || {})) h[key][k] = Math.max(0, +v || 0);
    h.dug = Math.max(0, d.dug | 0);
    for (const [slot, id] of Object.entries(d.museum || {})) if (museumSlotOf(id) === +slot) h.museum[slot] = id;
    h.museumPaid = Math.max(0, d.museumPaid | 0);
    for (const [id, day] of Object.entries(d.achievements || {})) if (ACHIEVEMENTS[id]) h.achievements[id] = day | 0;
    h.furniturePlaced = Math.max(0, d.furniturePlaced | 0);
    if (h.look) this.applyLook();
    h.starterExtras = d.starterExtras ? 1 : 0;
    if (!h.starterExtras) this.placeStarterFurniture(STARTER_EXTRAS); // interiors pass: a one-time housewarming gift
  },

  // ---- profile & wardrobe -----------------------------------------------------------------------
  profile() {
    return { ...this.profileInfo, look: { ...(this.home.look || this.player.look) } };
  },

  /** Apply a profile from the creator. keepNames: edit mode (the wardrobe) never renames you. */
  setProfile(p, { keepNames = false } = {}) {
    const c = cleanProfile(p);
    if (!keepNames) this.profileInfo = { name: c.name, farmName: c.farmName, pronouns: c.pronouns };
    else if (p?.pronouns) this.profileInfo.pronouns = c.pronouns;
    this.home.look = { ...c.look };
    this.applyLook();
  },

  /** The worn look: your chosen look, with boots tinting the shoes. */
  applyLook() {
    const base = this.home.look || this.player.look;
    const tint = BOOT_TINT[this.equipment?.boots];
    this.player.setLook({ ...base, ...(tint ? { shoes: tint } : {}) });
  },

  wardrobeOwned() {
    const out = {};
    for (const [part, ids] of Object.entries(STARTER_OWNED)) out[part] = [...ids];
    for (const key of this.home.unlocked) {
      const [part, piece] = key.split(':');
      if (STYLE_OPTIONS[part]?.includes(piece) && !out[part].includes(piece)) out[part].push(piece);
    }
    return out;
  },

  unlockClothing(stackIndex) {
    const st = this.inventory.slots[stackIndex];
    const c = ITEMS[st?.id]?.clothing;
    if (!c) return { ok: false };
    const key = `${c.part}:${c.piece}`;
    if (this.home.unlocked.includes(key)) return { ok: false, msg: 'That is already in your wardrobe.' };
    this.home.unlocked.push(key);
    this.inventory.removeAt(stackIndex, 1);
    return { ok: true, msg: `${ITEMS[st.id].name} added to your wardrobe. Change at a wardrobe or mirror.` };
  },

  // ---- furniture --------------------------------------------------------------------------------
  placeStarterFurniture(pieces = [...STARTER_FURNITURE, ...STARTER_EXTRAS]) {
    const list = (this.mapState.placed.farmhouse ||= []);
    if (pieces.some((p) => STARTER_EXTRAS.includes(p))) this.home.starterExtras = 1;
    for (const [type, x, y, variant] of pieces) {
      const r = { x, y, ...sizeOf(type) };
      const clash = list.some((p) => layerOf(p.type) === layerOf(type) && overlap(r, { x: p.tx, y: p.ty, ...sizeOf(p.type) }));
      if (clash) this.giveItem(type, 1); // something of yours already stands there: the piece goes in your bag
      else list.push({ type, tx: x, ty: y, variant, data: {} });
    }
    this.maps.delete('farmhouse');
  },

  /** Where a piece may go on the current map. → { ok, msg } */
  canPlaceFurniture(type, x, y, variant = 0, ignore = null) {
    const f = FURNITURE[type];
    const map = this.map;
    if (!f || !map) return { ok: false, msg: 'That can not go here.' };
    const outdoor = f.spot === 'outdoor';
    if (outdoor && map.id !== 'farm') return { ok: false, msg: 'That goes outside on your farm.' };
    if (!outdoor && !HOME_MAPS.includes(map.id)) return { ok: false, msg: 'Furniture goes in your house or shed.' };
    const { w, h } = sizeOf(type);
    const pt = this.playerTile();
    for (let ty = y; ty < y + h; ty++) {
      for (let tx = x; tx < x + w; tx++) {
        if (!map.inBounds(tx, ty)) return { ok: false, msg: 'There is no room for it there.' };
        const g = map.groundAt(tx, ty);
        if (f.spot === 'wall') {
          if (g !== T.WALL || ty + 1 >= map.h || NO_FLOOR.has(map.groundAt(tx, ty + 1))) return { ok: false, msg: 'That hangs on the wall just above the floor.' };
          if ((map.decals || []).some((d) => (d.kind === 'window' || d.kind === 'painting') && tx >= d.x && tx < d.x + (d.w || 1) && d.y <= ty && d.y >= ty - 2)) return { ok: false, msg: 'There is a window or picture there already.' };
        } else if (NO_FLOOR.has(g)) return { ok: false, msg: 'There is no floor there.' };
        if (map.warps.some((wp) => tx >= wp.x && tx < wp.x + wp.w && ty >= wp.y && ty < wp.y + wp.h)) return { ok: false, msg: 'Keep the doorway clear.' };
        if (f.spot !== 'flat' && f.spot !== 'wall' && f.solid !== false) {
          if (pt.x === tx && pt.y === ty) return { ok: false, msg: 'You are standing there.' };
          const e = map.spawns?.entrance;
          if (e && tx === e.x && (ty === e.y || ty === e.y - 1)) return { ok: false, msg: 'Keep the way in clear.' };
          const wake = map.spawns?.bed; // M9: you wake up on this tile every morning - a piece here trapped you inside it
          if (wake && tx === wake.x && ty === wake.y) return { ok: false, msg: 'Keep the spot by the bed clear.' };
          if ((map.doorways || []).some((d) => d.x === tx && d.y === ty)) return { ok: false, msg: 'Keep the doorway clear.' };
          if (outdoor && this.farming.soilAt(map.id, tx, ty)) return { ok: false, msg: "That can't go on tilled soil." };
        }
      }
    }
    const r = { x, y, w, h };
    const layer = layerOf(type);
    const hit = map.objects.find((o) => o !== ignore && layerOf(o.type) === layer && overlap(r, { x: o.tx, y: o.ty, w: o.fw, h: o.fh }));
    if (hit) return { ok: false, msg: 'Something is already there.' };
    return { ok: true, msg: null };
  },

  placeFurniture(type, x, y, variant = 0, data = {}) {
    const f = FURNITURE[type];
    const obj = this.mapState.placeObject(this.map, type, x, y, { variant: this.fixVariant(type, variant), data: { ...data } });
    if (f?.use === 'lamp') obj.on = obj.data.on !== false;
    this.game?.bus.emit('map:rebuilt', { map: this.map });
    return obj;
  },

  /** Square pieces turn all four ways; long ones face down or up. */
  fixVariant(type, v) {
    const f = FURNITURE[type];
    if (!f?.rotates) return 0;
    const sq = sizeOf(type).w === sizeOf(type).h;
    return sq ? ((v % 4) + 4) % 4 : v === 3 ? 3 : 0;
  },
  nextVariant(type, v) {
    const f = FURNITURE[type];
    if (!f?.rotates) return 0;
    return sizeOf(type).w === sizeOf(type).h ? (v + 1) % 4 : v === 3 ? 0 : 3;
  },

  /** Place one from the bag (PlacementScene result). */
  placeFurnitureFromBag(type, x, y, variant = 0) {
    if (!this.inventory.has(type)) return { ok: false, msg: 'You do not have that any more.' };
    const ok = this.canPlaceFurniture(type, x, y, variant);
    if (!ok.ok) return ok;
    this.inventory.remove(type, 1);
    this.placeFurniture(type, x, y, variant);
    this.home.furniturePlaced += 1;
    this.checkAchievements();
    return { ok: true, msg: null };
  },

  moveFurniture(obj, x, y, variant = obj.variant) {
    const ok = this.canPlaceFurniture(obj.type, x, y, variant, obj);
    if (!ok.ok) return ok;
    const data = { ...obj.data };
    this.mapState.removeObject(this.map, obj);
    this.placeFurniture(obj.type, x, y, variant, data);
    return { ok: true, msg: null };
  },

  turnFurniture(obj) {
    if (!FURNITURE[obj.type]?.rotates) return { ok: false, msg: 'That does not turn.' };
    return this.moveFurniture(obj, obj.tx, obj.ty, this.nextVariant(obj.type, obj.variant));
  },

  pickUpFurniture(obj) {
    if (!obj?.placed || !FURNITURE[obj.type]) return { ok: false, msg: 'That stays where it is.' };
    if (this.giveItem(obj.type, 1) > 0) return { ok: false, msg: 'No room in your bag.' };
    this.mapState.removeObject(this.map, obj);
    this.game?.bus.emit('map:rebuilt', { map: this.map });
    return { ok: true, msg: null };
  },

  toggleLamp(obj) {
    obj.data.on = obj.data.on === false;
    obj.on = obj.data.on;
    const p = (this.mapState.placed[this.map.id] || []).find((q) => q.tx === obj.tx && q.ty === obj.ty && q.type === obj.type);
    if (p) p.data = { ...obj.data };
    invalidate(this.map);
    return obj.on;
  },

  // ---- rooms: wallpaper and flooring ---------------------------------------------------------
  roomAt(map, tx, ty) {
    return (map.rooms || []).find((r) => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) || null;
  },

  applyDecor(stackIndex) {
    const map = this.map;
    const st = this.inventory.slots[stackIndex];
    const it = ITEMS[st?.id];
    if (!it || !(it.wallpaper || it.flooring)) return { ok: false };
    if (!HOME_MAPS.includes(map.id)) return { ok: false, msg: 'Use it inside your house or shed.' };
    const pt = this.playerTile();
    const room = this.roomAt(map, pt.x, pt.y);
    if (!room) return { ok: false, msg: 'Stand in the room you want to change.' };
    const d = ((this.home.decor[map.id] ||= {})[room.id] ||= {});
    const key = it.wallpaper ? 'wall' : 'floor';
    const val = it.wallpaper || it.flooring;
    if (d[key] === val) return { ok: false, msg: 'This room already looks like that.' };
    d[key] = val;
    this.inventory.removeAt(stackIndex, 1);
    this.dressRooms(map);
    for (const k of Object.keys(map.cache)) if (k.startsWith('ground:')) delete map.cache[k]; // repaint walls and floors now
    invalidate(map);
    this.game?.bus.emit('map:rebuilt', { map });
    return { ok: true, msg: `${room.name || 'Room'}: ${it.name}.` };
  },

  dressRooms(map) {
    const d = this.home.decor[map.id] || {};
    for (const r of map.rooms || []) {
      const e = d[r.id] || {};
      r.wall = e.wall ? WALLPAPERS[e.wall] : null;
      r.floor = e.floor ? FLOORS[e.floor].style : null;
      if (!r.wall) delete r.wall;
      if (!r.floor) delete r.floor;
    }
  },

  // ---- the farmhouse and farm structures ------------------------------------------------------
  houseQuote() {
    const next = this.home.tier + 1;
    const t = HOUSE_TIERS[next];
    if (!t) return { ok: false, msg: 'Your farmhouse is as grand as Hazel can make it.' };
    if (this.home.upgrade) return { ok: false, msg: `Hazel's crew is already at work. Done on ${this.dayLabel(this.home.upgrade.day)}.` };
    const short = t.mats.filter(([id, n]) => this.inventory.count(id) < n);
    const afford = this.money >= t.gold && !short.length;
    return { ok: afford, tier: next, name: t.name, desc: t.desc, gold: t.gold, mats: t.mats, days: HOUSE_DAYS, msg: afford ? null : this.money < t.gold ? `You need ${t.gold}g.` : `You need ${short.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(' and ')}.` };
  },

  orderHouseUpgrade() {
    const q = this.houseQuote();
    if (!q.ok) return q;
    this.money -= q.gold;
    for (const [id, n] of q.mats) this.inventory.remove(id, n);
    this.home.upgrade = { tier: q.tier, day: this.dayIndex() + HOUSE_DAYS };
    return { ok: true, msg: `Hazel will have the ${q.name.toLowerCase()} done on ${this.dayLabel(this.home.upgrade.day)}. You can still sleep at home meanwhile.` };
  },

  /** Runtime touches on freshly built maps (called from World.decorateMap). */
  homeDecorate(map) {
    if (HOME_MAPS.includes(map.id)) this.dressRooms(map);
    if (map.id === 'farmhouse') {
      for (const o of map.objects) {
        if (o.type === 'fridge') o.interact = { kind: 'fridge', label: 'Fridge' };
        if (FURNITURE[o.type]?.use === 'lamp') o.on = o.data?.on !== false;
      }
    }
    if (map.id === 'shed') for (const o of map.objects) if (FURNITURE[o.type]?.use === 'lamp') o.on = o.data?.on !== false;
    if (map.id === 'farm') {
      map.name = `${this.profileInfo.farmName} Farm`; // your farm's name on the banner and the map
      for (const o of map.objects) {
        if (o.type === 'building' && o.variant === 'farmhouse') o.tier = this.home.tier;
        if (FURNITURE[o.type]?.use === 'lamp') o.on = o.data?.on !== false;
        const b = FARM_STRUCTURES[o.type];
        if (!b) continue;
        map.spawns[`door_${o.type}`] = { x: o.tx + b.door, y: o.ty + b.fh, dir: 'down' };
        o.building = !this.isBuilt(o.type);
      }
    }
    if (map.id === 'archive') {
      for (const o of map.objects) {
        if (o.type !== 'display_case') continue;
        o.item = this.home.museum[o.data?.slot] || null;
        o.interact = { kind: 'museum_case', label: 'Look' };
      }
    }
  },

  /** Rebuild a cached map (in place when you are on it). */
  rebuildMap(id) {
    if (!this.maps.has(id)) return;
    this.maps.delete(id);
    if (this.map?.id === id) {
      this.map = this.getMap(id);
      this.game?.bus.emit('map:rebuilt', { map: this.map });
    }
  },

  // ---- fridge ---------------------------------------------------------------------------------
  fridgeInventory() {
    if (this.home.tier < 1) return null;
    if (!this.home.fridge || !this.chests[this.home.fridge]) this.home.fridge = this.newChest();
    return this.chests[this.home.fridge];
  },

  /** How many fridge items match an ingredient key (reuses the bag's matcher). */
  fridgeCount(key) {
    const fr = this.home.tier >= 1 && this.home.fridge ? this.chests[this.home.fridge] : null;
    if (!fr) return 0;
    const bag = this.inventory;
    this.inventory = fr;
    try {
      return this.ingredientMatches(key).reduce((n, i) => n + fr.slots[i].qty, 0);
    } finally {
      this.inventory = bag;
    }
  },

  /** Move what the bag lacks for a dish out of the fridge. */
  pullFromFridge(dishId) {
    const fr = this.home.tier >= 1 && this.home.fridge ? this.chests[this.home.fridge] : null;
    if (!fr || this.map?.id !== 'farmhouse') return true;
    for (const [key, need] of DISHES[dishId].ingredients) {
      let short = need - this.ingredientMatches(key).reduce((n, i) => n + this.inventory.slots[i].qty, 0);
      if (short <= 0) continue;
      const bag = this.inventory;
      this.inventory = fr;
      const idx = this.ingredientMatches(key);
      this.inventory = bag;
      for (const i of idx) {
        if (short <= 0) break;
        const st = fr.slots[i];
        const k = Math.min(short, st.qty);
        if (!bag.canAdd(st.id, k)) return false;
        bag.add(st.id, k, st.quality || 0);
        fr.removeAt(i, k);
        short -= k;
      }
    }
    return true;
  },

  // ---- daily luck (Phase 1) --------------------------------------------------------------------
  /** Today's luck: deterministic per seed + day (systems/Luck.js), no save key. */
  todayLuck() {
    return luckFor(this.seed, this.dayIndex(), this.clock.seasonKey);
  },

  // ---- dig spots, geodes, treasure ------------------------------------------------------------
  spawnDigSpots() {
    const rng = this.rng();
    const extra = this.todayLuck().fx.digSpots; // Phase 1: luck
    for (const [mapId, base] of Object.entries(DIG_SPOTS_PER_DAY)) {
      const per = base >= 2 ? luckCount(base, extra, 1) : base; // +-1 on the bigger maps only: symmetric, and every map keeps its spot
      if (!this.hasMap(mapId)) continue;
      const map = this.getMap(mapId);
      let have = map.objects.filter((o) => o.type === 'dig_spot').length;
      const areas = map.forageAreas?.length ? map.forageAreas : [{ x: 1, y: 1, w: map.w - 2, h: map.h - 2 }];
      for (let tries = 0; tries < 60 && have < per * 2; tries++) {
        const a = areas[Math.floor(rng() * areas.length)];
        const x = a.x + Math.floor(rng() * a.w);
        const y = a.y + Math.floor(rng() * a.h);
        if (!walkable(map, x, y) || this.mapState.objectAt(map, x, y) || this.farming.soilAt(mapId, x, y)) continue;
        if (!DIG_GROUND.has(map.groundAt(x, y))) continue;
        if (map.warps.some((w) => Math.abs(w.x - x) < 3 && Math.abs(w.y - y) < 3)) continue;
        this.mapState.placeObject(map, 'dig_spot', x, y);
        have++;
        if (have >= per) break;
      }
    }
  },

  digSpot(map, obj) {
    const id = luckyPick(DIG_LOOT[map.id] || DIG_LOOT.farm, this.rng(), this.todayLuck().fx.digFind); // Phase 1: luck
    this.mapState.removeObject(map, obj);
    const left = this.giveItem(id, 1);
    this.home.dug += 1;
    this.checkAchievements();
    if (left) return { ok: true, anim: 'hoe', gained: [], msg: 'Your bag is full - you cover it back over.' };
    const fresh = this.home.seen[id] === 1 && !this.home.museum[museumSlotOf(id)] && museumSlotOf(id) >= 0;
    return { ok: true, anim: 'hoe', gained: [[id, 1]], msg: `Dug up: ${ITEMS[id].name}!${fresh && ITEMS[id].artifact ? ' The Valley Archive would love that.' : ''}` };
  },

  crackGeode() {
    if (!this.inventory.has('geode')) return { ok: false, msg: 'You have no geodes.' };
    const id = luckyPick(GEODE_LOOT, this.rng(), this.todayLuck().fx.geodeFind); // Phase 1: luck
    if (!this.inventory.canAdd(id, 1) && this.inventory.count('geode') > 1) return { ok: false, msg: 'Your bag is full.' };
    this.inventory.remove('geode', 1);
    this.giveItem(id, 1);
    return { ok: true, id, msg: `Marta taps it once, twice - crack. Inside: ${ITEMS[id].name}!` };
  },

  bonusFind(table, mult = 1) {
    const rng = this.rng();
    if (rng() >= table.chance * mult) return null; // mult: Phase 1 daily luck
    const id = pickWeighted(table.loot, rng);
    return this.giveItem(id, 1) ? null : id;
  },

  // ---- collection tracking --------------------------------------------------------------------
  noteSeen(id) {
    if (ITEMS[id] && !this.home.seen[id]) this.home.seen[id] = 1;
  },
  noteCropKind(produceId) {
    const c = ITEMS[produceId]?.cropOf;
    if (c && !this.home.cropKinds.includes(c)) this.home.cropKinds.push(c);
  },
  noteCrafted(id) {
    if (!ITEMS[id]) return;
    this.home.crafted[id] = (this.home.crafted[id] || 0) + 1;
    this.checkAchievements();
  },

  homeStat(name) {
    const h = this.home;
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    switch (name) {
      case 'cropKinds': return h.cropKinds.length;
      case 'cookedTotal': return sum(h.cooked);
      case 'cookedKinds': return Object.keys(h.cooked).filter((k) => DISHES[k]).length;
      case 'craftedTotal': return sum(h.crafted);
      case 'monsterKinds': return Object.keys(h.monsters).filter((k) => MONSTERS[k]).length;
      case 'friends8': return Object.keys(this.npcData).filter((id) => this.relationships.hearts?.(id) >= 8).length;
      case 'dug': return h.dug;
      case 'donated': return Object.keys(h.museum).length;
      case 'houseTier': return h.tier;
      case 'furniturePlaced': return h.furniturePlaced;
      case 'greenhouse': return this.isBuilt('greenhouse') ? 1 : 0;
      default: return undefined;
    }
  },

  // ---- journal ----------------------------------------------------------------------------------
  collectionPages() {
    const h = this.home;
    const page = (key, label, entries) => ({ key, label, entries, ...pageTotals(entries) });
    const fish = Object.entries(FISH).map(([id, f]) => {
      const r = this.fishRecord[id];
      return { id, name: f.name, got: (r?.caught || 0) > 0, count: r?.caught || 0, rare: !!f.rare, note: r?.biggest ? `Biggest: ${r.biggest} cm` : '' };
    });
    const crops = Object.entries(CROPS).map(([id, c]) => ({ id: c.produce, name: c.name, got: h.cropKinds.includes(id), count: 0, rare: false, note: c.seasons.join(', ') }));
    const museumNote = (id) => (h.museum[museumSlotOf(id)] ? 'In the Valley Archive' : '');
    const minerals = MINERAL_IDS.map((id) => ({ id, name: ITEMS[id]?.name || id, got: !!h.seen[id] || !!h.museum[museumSlotOf(id)], count: 0, rare: !!ITEMS[id]?.rare, note: museumNote(id) }));
    const artifacts = [...Object.keys(ARTIFACTS), ...Object.keys(RARE_ITEMS)].map((id) => ({ id, name: ITEMS[id].name, got: !!h.seen[id] || !!h.museum[museumSlotOf(id)], count: 0, rare: !!ITEMS[id].rare, note: museumNote(id) }));
    const cooking = Object.entries(DISHES).map(([id, d]) => ({ id, name: d.name, got: (h.cooked[id] || 0) > 0, count: h.cooked[id] || 0, rare: false, note: this.knownDishes.has(id) ? '' : 'Recipe not learned yet' }));
    const results = [...new Set(RECIPES.map((r) => r.result))].filter((id) => ITEMS[id]);
    const crafting = results.map((id) => ({ id, name: ITEMS[id].name, got: (h.crafted[id] || 0) > 0, count: h.crafted[id] || 0, rare: false, note: '' }));
    const monsters = Object.entries(MONSTERS).map(([id, m]) => ({ id, name: m.name, got: (h.monsters[id] || 0) > 0, count: h.monsters[id] || 0, rare: false, note: h.monsters[id] ? `Defeated ${h.monsters[id]}` : '' }));
    const friends = Object.entries(this.npcData).map(([id, n]) => {
      const met = !!this.relationships.people[id]?.met;
      const hearts = this.relationships.hearts(id);
      return { id, name: n.short || n.name, got: met, count: hearts, rare: false, note: met ? `${hearts} heart${hearts === 1 ? '' : 's'}` : 'Not met yet' };
    });
    return [
      page('fish', 'Fish', fish), page('crops', 'Crops', crops), page('minerals', 'Minerals', minerals), page('artifacts', 'Artifacts', artifacts),
      page('cooking', 'Cooking', cooking), page('crafting', 'Crafting', crafting), page('monsters', 'Monsters', monsters), page('friends', 'Friends', friends),
    ];
  },

  achievementList() {
    return ACHIEVEMENT_ORDER.map((id) => {
      const a = ACHIEVEMENTS[id];
      const day = this.home.achievements[id];
      return { id, name: a.name, desc: a.desc, earned: day != null, day: day != null ? this.dayLabel(day) : null, progress: { have: Math.min(a.n, Math.max(0, this.techStat(a.stat) || 0)), n: a.n }, gold: a.gold };
    });
  },

  completion() {
    const ach = this.achievementList();
    return completionOf([...this.collectionPages(), { done: ach.filter((a) => a.earned).length, total: ach.length }]);
  },

  checkAchievements() {
    const ids = newAchievements((n) => this.techStat(n) || 0, this.home.achievements);
    for (const id of ids) {
      const a = ACHIEVEMENTS[id];
      this.home.achievements[id] = this.dayIndex();
      if (a.gold) this.money += a.gold;
      this.game?.bus.emit('achievement', { id, name: a.name, gold: a.gold });
    }
    return ids;
  },

  // ---- the Valley Archive ---------------------------------------------------------------------
  museumDonatable() {
    const seen = new Set();
    const out = [];
    for (const st of this.inventory.slots) {
      if (!st || seen.has(st.id)) continue;
      seen.add(st.id);
      const slot = museumSlotOf(st.id);
      if (slot < 0 || this.home.museum[slot]) continue;
      out.push({ id: st.id, slot, name: ITEMS[st.id].name, kind: museumKind(st.id), rare: !!ITEMS[st.id].rare });
    }
    return out;
  },

  museumGrid() {
    return MUSEUM_ITEMS.map((id, slot) => ({ slot, item: this.home.museum[slot] || null }));
  },

  museumProgress() {
    const donated = Object.keys(this.home.museum).length;
    const next = nextMuseumReward(donated);
    return { donated, total: MUSEUM_ITEMS.length, next: next ? { at: next.at, reward: [next.gold ? `${next.gold}g` : null, ...next.items.map(([id, n]) => `${n > 1 ? `${n} ` : ''}${ITEMS[id]?.name || id}`)].filter(Boolean).join(' + ') } : null };
  },

  donateToMuseum(id) {
    const slot = museumSlotOf(id);
    if (slot < 0) return { ok: false, msg: 'The Archive does not collect that.' };
    if (this.home.museum[slot]) return { ok: false, msg: 'The Archive already has one.' };
    if (!this.inventory.has(id)) return { ok: false, msg: 'You do not have one.' };
    this.inventory.remove(id, 1);
    this.home.museum[slot] = id;
    const donated = Object.keys(this.home.museum).length;
    const due = museumRewardsDue(donated, this.home.museumPaid);
    const got = [];
    for (const r of due) {
      this.money += r.gold;
      for (const [it, n] of r.items) if (ITEMS[it]) this.giveItem(it, n);
      got.push([r.gold ? `${r.gold}g` : null, ...r.items.map(([it]) => ITEMS[it]?.name)].filter(Boolean).join(' + '));
      this.home.museumPaid += 1;
    }
    const arch = this.maps.get('archive');
    if (arch) {
      for (const o of arch.objects) if (o.type === 'display_case' && o.data?.slot === slot) o.item = id;
      invalidate(arch);
    }
    this.checkAchievements();
    const reward = got.length ? got.join(', ') : null;
    return { ok: true, reward, msg: `Donated: ${ITEMS[id].name}. (${donated}/${MUSEUM_ITEMS.length})${reward ? ` Thank-you gift: ${reward}.` : ''}` };
  },

  // ---- mornings -------------------------------------------------------------------------------
  homeMorning() {
    const notes = [];
    const up = this.home.upgrade;
    if (up && this.dayIndex() >= up.day) {
      this.home.tier = up.tier;
      this.home.upgrade = null;
      notes.push(`Hazel's crew finished your farmhouse: ${HOUSE_TIERS[up.tier].name}!${up.tier === 1 ? ' The fridge in the kitchen feeds the stove.' : ''}`);
      this.rebuildMap('farmhouse');
      const farm = this.maps.get('farm');
      if (farm) {
        for (const o of farm.objects) if (o.type === 'building' && o.variant === 'farmhouse') o.tier = this.home.tier;
        invalidate(farm);
      }
    }
    for (const [type, b] of Object.entries(FARM_STRUCTURES)) {
      const p = (this.mapState.placed.farm || []).find((q) => q.type === type);
      if (p && p.data?.builtDay === this.dayIndex()) notes.push(`Hazel's crew finished your ${b.name.toLowerCase()}!`);
    }
    this.spawnDigSpots();
    this.checkAchievements();
    return notes;
  },
};

/** Install onto World.prototype, wrapping a few existing methods (each wrapper calls the original). */
export function installHome(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(HomeMethods)) W[k] = fn;
  const wrap = (name, make) => {
    const base = W[name];
    W[name] = make(base);
  };
  wrap('newGame', (base) => function newGame(profile) {
    if (profile) this.setProfile(profile);
    this.placeStarterFurniture();
    return base.call(this);
  });
  wrap('mapArg', (base) => function mapArg(id) {
    if (id === 'farmhouse') return this.home.tier;
    return base.call(this, id);
  });
  wrap('storyStat', (base) => function storyStat(name) {
    const v = this.homeStat(name);
    return v === undefined ? base.call(this, name) : v;
  });
  wrap('giveItem', (base) => function giveItem(id, qty = 1, quality = 0) {
    const left = base.call(this, id, qty, quality);
    if (qty - left > 0) this.noteSeen(id);
    return left;
  });
  wrap('noteHarvest', (base) => function noteHarvest(qty, produceId) {
    base.call(this, qty);
    if (produceId) this.noteCropKind(produceId);
  });
  wrap('cookingList', (base) => function cookingList() {
    const rows = base.call(this);
    if (this.map?.id !== 'farmhouse' || this.home.tier < 1) return rows;
    for (const r of rows) {
      for (const g of r.ingredients) g.have += this.fridgeCount(g.key);
      r.canCook = r.known && r.ingredients.every((g) => g.have >= g.need);
    }
    return rows;
  });
  wrap('cook', (base) => function cook(id) {
    const row = this.cookingList().find((r) => r.id === id);
    if (row?.canCook && !this.pullFromFridge(id)) return { ok: false, msg: 'Your bag is too full to take things out of the fridge.' };
    const r = base.call(this, id);
    if (r.ok) {
      this.home.cooked[id] = (this.home.cooked[id] || 0) + 1;
      this.checkAchievements();
    }
    return r;
  });
  wrap('onKill', (base) => function onKill(m) {
    if (m?.type) this.home.monsters[m.type] = (this.home.monsters[m.type] || 0) + 1;
    return base.call(this, m);
  });
  wrap('landFish', (base) => function landFish(id, size, perfect) {
    const r = base.call(this, id, size, perfect);
    const t = this.bonusFind(FISH_TREASURE, this.todayLuck().fx.fishTreasure);
    if (t) r.treasure = t;
    return r;
  });
  wrap('breakMineObject', (base) => function breakMineObject(map, obj) {
    const crate = obj?.type === 'mine_crate';
    const gained = base.call(this, map, obj);
    if (crate) {
      const t = this.bonusFind(CRATE_ARTIFACT, this.todayLuck().fx.crateFind);
      if (t) gained.push([t, 1]);
    }
    return gained;
  });
  wrap('refreshHealth', (base) => function refreshHealth(...a) {
    const r = base.call(this, ...a);
    if (this.home) this.applyLook();
    return r;
  });
}
