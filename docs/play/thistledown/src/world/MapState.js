// Runtime changes to authored maps: objects the player removed (chopped, broken, harvested) and objects
// the player placed (chests, fences, sprinklers…). Applied whenever a map is built, so authored map
// content stays pure data and saves only store the differences.
import { OBJECT_TYPES } from './objects.js';
import { T } from './tiles.js';
import { FURNITURE } from '../data/furniture.js';
import { CRAFTS } from '../data/artisan.js'; // Phase 1
import { MODERN_USE } from '../data/modern.js'; // Phase 2 modern furniture labels

// M7: rugs lie under things and wall pieces hang above them; only objects on the same layer collide.
const layer = (type) => (FURNITURE[type]?.spot === 'flat' ? 'flat' : FURNITURE[type]?.spot === 'wall' ? 'wall' : 'solid');

const UNPLACEABLE_GROUND = new Set([T.WATER, T.VOID, T.WALL]);

export class MapState {
  constructor(state = {}) {
    this.removed = {}; // mapId -> [objectId]
    this.placed = {}; // mapId -> [{ type, tx, ty, variant, data }]
    for (const [k, v] of Object.entries(state.removed || {})) if (Array.isArray(v)) this.removed[k] = [...v];
    for (const [k, v] of Object.entries(state.placed || {})) if (Array.isArray(v)) this.placed[k] = v.filter((p) => OBJECT_TYPES[p.type]).map((p) => ({ ...p }));
    this.hits = new Map(); // objectId -> damage taken (not saved: a half-chopped tree heals overnight)
  }

  /** Apply saved differences to a freshly built map. */
  apply(map) {
    const gone = new Set(this.removed[map.id] || []);
    if (gone.size) map.objects = map.objects.filter((o) => !gone.has(o.id));
    const hit = (o, p, fw, fh) => p.tx < o.tx + o.fw && p.tx + fw > o.tx && p.ty < o.ty + o.fh && p.ty + fh > o.ty;
    for (const p of this.placed[map.id] || []) {
      const L = layer(p.type);
      const { fw, fh } = OBJECT_TYPES[p.type];
      if (map.objects.some((o) => !o.soft && layer(o.type) === L && hit(o, p, fw, fh))) continue; // stale: something authored is there now
      // soft dressing (added to the map after this save was made) makes way for the player's piece
      map.objects = map.objects.filter((o) => !(o.soft && layer(o.type) === L && hit(o, p, fw, fh))); // same layer only: a rug never pushes a plant out
      map.objects.push(makeObject(map, p));
    }
    map.computeSolidity();
    invalidate(map);
  }

  objectAt(map, tx, ty, w = 1, h = 1) {
    let under = null; // M7: a rug only answers when nothing stands on it
    for (const o of map.objects) {
      if (!(tx < o.tx + o.fw && tx + w > o.tx && ty < o.ty + o.fh && ty + h > o.ty)) continue;
      if (layer(o.type) !== 'flat') return o;
      under ||= o;
    }
    return under;
  }

  removeObject(map, obj) {
    const i = map.objects.indexOf(obj);
    if (i < 0) return;
    map.objects.splice(i, 1);
    if (obj.placed) {
      const list = this.placed[map.id] || [];
      const j = list.findIndex((p) => p.tx === obj.tx && p.ty === obj.ty && p.type === obj.type);
      if (j >= 0) list.splice(j, 1);
    } else {
      (this.removed[map.id] ||= []).push(obj.id);
    }
    this.hits.delete(obj.id);
    map.computeSolidity();
    invalidate(map);
  }

  /** Why a tile can't take an object, or null if it can. */
  blockReason(map, type, tx, ty, playerTile, hasSoil) {
    const def = OBJECT_TYPES[type];
    for (let y = ty; y < ty + def.fh; y++) {
      for (let x = tx; x < tx + def.fw; x++) {
        if (!map.inBounds(x, y) || UNPLACEABLE_GROUND.has(map.groundAt(x, y))) return 'blocked';
        if (map.warps.some((w) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h)) return 'blocked';
        if (map.tidal?.includes(y * map.w + x)) return 'blocked'; // Wendmouth flats: the tide comes back in
        if (playerTile && def.solid && playerTile.x === x && playerTile.y === y) return 'player';
        // M9: arrival tiles (in front of doors, map entrances) stay walkable, so a chest can't wall off a door
        if (def.solid && Object.values(map.spawns || {}).some((sp) => sp && sp.x === x && sp.y === y)) return 'door';
      }
    }
    if (this.objectAt(map, tx, ty, def.fw, def.fh)) return 'occupied';
    if (hasSoil && type !== 'scarecrow' && type !== 'sprinkler') return 'soil';
    return null;
  }

  placeObject(map, type, tx, ty, { variant = 0, data = {} } = {}) {
    const p = { type, tx, ty, variant, data };
    (this.placed[map.id] ||= []).push(p);
    const obj = makeObject(map, p);
    map.objects.push(obj);
    map.computeSolidity();
    invalidate(map);
    return obj;
  }

  placedOfType(type) {
    const out = [];
    for (const [mapId, list] of Object.entries(this.placed)) for (const p of list) if (p.type === type) out.push({ mapId, x: p.tx, y: p.ty, data: p.data });
    return out;
  }

  serialize() {
    return { removed: this.removed, placed: this.placed };
  }
}

function makeObject(map, p) {
  const def = OBJECT_TYPES[p.type];
  return {
    id: `${map.id}:${p.type}:${p.tx},${p.ty}`,
    type: p.type,
    tx: p.tx,
    ty: p.ty,
    fw: def.fw,
    fh: def.fh,
    solid: def.solid,
    variant: p.variant || 0,
    interact: interactFor(p),
    name: null,
    data: p.data || {},
    openings: null,
    fadeBehind: def.fadeBehind || false,
    interactArea: null,
    placed: true,
  };
}

function interactFor(p) {
  if (p.type === 'chest' || p.type === 'robot_crate') return { kind: 'chest', label: 'Open' };
  if (p.type === 'charging_dock' || p.type === 'drone_pad') return { kind: 'dock', label: p.type === 'drone_pad' ? 'Drone' : 'Robots' };
  if (p.type === 'coop' || p.type === 'barn' || p.type === 'greenhouse' || p.type === 'shed') return { kind: 'animal_building', label: 'Enter' }; // M7: same build-then-enter flow
  if (MODERN_USE[FURNITURE[p.type]?.mod]) return { kind: 'furniture', label: MODERN_USE[FURNITURE[p.type].mod].label }; // Phase 2: TV, laptop, espresso, ...
  if (FURNITURE[p.type]) return FURNITURE[p.type].use === 'bed' ? { kind: 'bed', label: 'Sleep' } : { kind: 'furniture', label: { sit: 'Sit', lamp: 'Lamp', wardrobe: 'Wardrobe', read: 'Browse', music: 'Play', clock: 'Time', tank: 'Look' }[FURNITURE[p.type].use] || 'Arrange' }; // M7
  if (p.type === 'dig_spot') return null;
  if (p.type === 'ladder_down') return { kind: 'ladder_down', label: 'Go down' }; // M5
  if (p.type === 'smelting_kiln') return { kind: 'kiln', label: 'Kiln' };
  if (CRAFTS[p.type]) return { kind: 'artisan', label: CRAFTS[p.type].short }; // Phase 1 artisan crafts (artisanWorld.js)
  if (p.type === 'incubator') return { kind: 'incubator', label: 'Incubator' }; // Phase 3 (pastureWorld.js)
  if (p.type === 'forage') return { kind: 'forage', label: 'Pick' };
  if (p.type === 'driftwood') return { kind: 'driftwood', label: 'Gather' }; // Wendmouth Strand storm wash-up
  if (p.type === 'research_desk') return { kind: 'research', label: 'Research' };
  if (p.type === 'ground_station') return { kind: 'station', label: 'Satellites' };
  if (p.type === 'telescope') return { kind: 'telescope', label: 'Look up' };
  if (p.type === 'conveyor' || p.type === 'robot_arm') return { kind: 'rotate', label: 'Turn' };
  if (p.type === 'sorter') return { kind: 'sorter', label: 'Set' };
  if (['juice_press', 'dehydrator', 'seed_mill', 'arc_furnace'].includes(p.type)) return { kind: 'machine', label: 'Use' };
  if (p.type === 'fruit_tree') return { kind: 'fruit_tree', label: 'Look' }; // Phase 3: orchardRender says Pick when there is fruit
  if (p.type === 'giant_crop') return null;
  if (['hybrid_inverter', 'energy_monitor', 'battery_bank', 'grid_meter'].includes(p.type)) return { kind: 'energy', label: 'Check' };
  if (['smart_hub', 'irrigation_pump', 'soil_sensor', 'light_sensor', 'motion_sensor', 'weather_station', 'smart_sprinkler'].includes(p.type)) return { kind: 'hub', label: p.type === 'smart_hub' ? 'Open' : 'Check' };
  return null;
}

/** Drop renderer/minimap caches that depend on the object list. */
export function invalidate(map) {
  for (const k of Object.keys(map.cache)) if (k.startsWith('objs:') || k === 'minimap') delete map.cache[k];
}
