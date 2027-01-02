// What happens when the player uses the selected hotbar item on the tile in front of them.
// Pure game rules over World + map; the scene only plays the animation and shows messages.
import { ITEMS } from '../data/items.js';
import { CROPS } from '../data/crops.js';
import { T } from './tiles.js';
import { DEVICES } from '../data/energy.js';
import { INDUSTRY, DIR_ORDER } from '../data/industry.js';
import { CAST_ENERGY } from '../data/fish.js';
import { BUILDINGS } from '../data/animals.js';
import { FARM_STRUCTURES } from '../data/house.js'; // M7
import { CRAFTS } from '../data/artisan.js'; // Phase 1: traditional crafts

/** Maps on the farm's electrical bus. */
export const POWER_MAPS = ['farm', 'farmhouse'];

/** Breakable world objects: which tool, how many hits, what they drop. drops: [id, min, max, chance=1] */
export const DEBRIS = {
  weeds: { tool: 'scythe', anyTool: true, hp: 1, drops: [['fiber', 1, 1]], energy: 0 },
  rock: { tool: 'pickaxe', hp: 2, drops: [['stone', 1, 2], ['coal', 1, 1, 0.04], ['copper_ore', 1, 2, 0.05]] },
  stump: { tool: 'axe', hp: 5, drops: [['hardwood', 2, 2]] },
  log: { tool: 'axe', hp: 10, minTier: 1, drops: [['hardwood', 8, 8]], tooBig: 'This log is too large for a basic axe. An upgraded axe will cut it.' },
  boulder: { tool: 'pickaxe', hp: 10, minTier: 1, drops: [['stone', 15, 15], ['coal', 1, 2, 0.5]], tooBig: 'This boulder is too hard for a basic pickaxe.' },
  tree_oak: { tool: 'axe', hp: 8, drops: [['wood', 10, 14], ['sap', 2, 4], ['hardwood', 1, 1, 0.2]], leaves: 'stump' },
  tree_birch: { tool: 'axe', hp: 6, drops: [['wood', 8, 12], ['sap', 3, 5]], leaves: 'stump' },
  tree_pine: { tool: 'axe', hp: 8, drops: [['wood', 10, 14], ['sap', 4, 6]], leaves: 'stump' },
  giant_crop: { tool: 'axe', hp: 3, drops: [] }, // drops computed from data.crop
};

const TILLABLE = new Set([T.GRASS, T.DEEP_GRASS, T.DIRT]);
const WATER_TILES = new Set([T.WATER]);

function inArea(map, x, y) {
  const a = map.farmArea;
  return !!a && x >= a.x && y >= a.y && x < a.x + a.w && y < a.y + a.h;
}

function rollDrops(drops, rng) {
  const out = [];
  for (const [id, min, max, chance = 1] of drops) {
    if (rng() > chance) continue;
    out.push([id, min + Math.floor(rng() * (max - min + 1))]);
  }
  return out;
}

/**
 * Use the selected item on tile (tx, ty).
 * Returns { ok, anim?: toolId, msg?, energy?, gained?: [[id, qty]], sound? }.
 * Never throws for odd input; anything it can't use returns { ok: false }.
 */
export function useItem(world, map, stackIndex, tx, ty) {
  const stack = world.inventory.slots[stackIndex];
  if (!stack) return { ok: false };
  const item = ITEMS[stack.id];
  if (!item) return { ok: false };
  if (item.modern && world.modernToolUse) return world.modernToolUse(map, item, tx, ty, (it, x, y) => useTool(world, map, it, x, y)); // Phase 2 cordless tools: area + battery (world/modernWorld.js)
  if (item.category === 'tool') return useTool(world, map, item, tx, ty);
  if (item.category === 'seed') return plantSeed(world, map, stack, item, tx, ty);
  if (item.category === 'fertilizer') return applyFertilizer(world, map, stack, item, tx, ty);
  if (item.furniture) return { ok: false, furniture: item.furniture }; // M7: the play scene opens placement
  if (item.wallpaper || item.flooring) return world.applyDecor ? world.applyDecor(stackIndex) : { ok: false };
  if (item.clothing) return world.unlockClothing ? world.unlockClothing(stackIndex) : { ok: false };
  if (item.sapling) return world.plantSapling ? world.plantSapling(map, stackIndex, tx, ty) : { ok: false }; // Phase 3 fruit trees
  if (item.place) return placeItem(world, map, stack, item, tx, ty);
  if (item.repair) return useRepairKit(world, map, tx, ty);
  if (item.farmLink) return { ok: false, farmLink: true };
  if (item.phone) return { ok: false, phone: true }; // Phase 2: the play scene opens the pocket phone
  if (item.deep && world.useDeepItem) return world.useDeepItem(map, stackIndex, tx, ty); // Phase 3: bombs and glow jars (world/deepWorld.js)
  if (item.animalCrate) return world.releaseAnimal ? world.releaseAnimal(map, stackIndex, tx, ty) : { ok: false };
  if (item.robot) return world.placeRobot ? world.placeRobot(map, stackIndex, tx, ty) : { ok: false };
  if (item.edible) return { ok: false, eat: true };
  return { ok: false };
}

/** T7: a repair kit on the machine, robot or drone in front of you. */
function useRepairKit(world, map, tx, ty) {
  if (map.id !== 'farm' || !world.wornThings) return { ok: false };
  const obj = world.mapState.objectAt(map, tx, ty);
  const things = world.wornThings();
  const thing = things.find((t) => t.kind === 'robot' && t.ref.tx === tx && t.ref.ty === ty && !t.ref.away)
    || (obj && things.find((t) => t.kind !== 'robot' && t.id === `${obj.tx},${obj.ty}`));
  if (!thing) return { ok: false, msg: 'Use it on a machine, robot or drone.' };
  return world.repairThing(thing);
}

function spend(world, item) {
  const cost = Math.max(0, (item.energy || 0) - (world.skillEnergyCut?.(item.tool) || 0));
  if (cost && world.player.energy < cost) return false;
  world.player.energy = Math.max(0, world.player.energy - cost);
  return true;
}

function useTool(world, map, item, tx, ty) {
  const tool = item.tool;
  const tooTired = { ok: false, msg: "You're too tired. Rest, or eat something." };
  const obj = world.mapState.objectAt(map, tx, ty);
  const soil = world.farming.soilAt(map.id, tx, ty);

  // Watering can: refill from water, otherwise water soil (water even with no target to keep the feel)
  // M4
  if (tool === 'fishing_rod') {
    const spot = world.fishingSpot?.(map, tx, ty);
    if (!spot) return { ok: false, msg: 'Face open water to cast.' };
    if (world.player.energy < CAST_ENERGY) return tooTired;
    world.player.energy -= CAST_ENERGY;
    // the cast flies up to 3 tiles out over open water, so the bobber isn't under your nose
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[world.player.dir] || [0, 0];
    let bx = tx;
    let by = ty;
    for (let k = 1; k <= 3 && world.fishingSpot(map, tx + dx * k, ty + dy * k)?.water === spot.water; k++) {
      bx = tx + dx * k;
      by = ty + dy * k;
    }
    return { ok: true, anim: tool, fishing: { tx: bx, ty: by, water: spot.water } };
  }
  if (tool === 'milk_pail' || tool === 'shears') {
    const a = world.animalAt?.(map, tx, ty);
    if (!a) return { ok: true, anim: tool };
    const r = world.animalCommand(a.id, tool === 'milk_pail' ? 'milk' : 'shear');
    if (r.ok && !spend(world, item)) return tooTired;
    return { ok: r.ok, anim: tool, msg: r.msg, gained: r.gained || [] };
  }
  if (tool === 'watering_can' && obj?.type === 'solar_panel' && map.id === 'farm' && (obj.data?.cond ?? 1) < 1) {
    if (!spend(world, item)) return tooTired;
    const r = world.repairThing(world.wornThings().find((t) => t.kind === 'panel' && t.id === `${obj.tx},${obj.ty}`), { kit: false });
    return { ok: true, anim: tool, msg: r.msg };
  }
  if (tool === 'watering_can') {
    if (WATER_TILES.has(map.groundAt(tx, ty)) || obj?.type === 'well') {
      world.player.water = item.capacity;
      return { ok: true, anim: tool, msg: 'Watering can filled.', sound: 'refill' };
    }
    if (world.player.water <= 0) return { ok: false, msg: 'The watering can is empty. Fill it at water or a well.' };
    if (!spend(world, item)) return tooTired;
    world.player.water -= 1;
    const watered = soil ? world.farming.water(map.id, tx, ty) : false;
    return { ok: true, anim: tool, watered };
  }

  // Objects first (chopping, breaking, cutting)
  if (obj?.type === 'fruit_tree') return world.chopFruitTree(map, obj, item, () => spend(world, item)); // Phase 3
  if (obj && world.isMineObject?.(obj)) return world.mineHit(map, obj, item); // M5
  if (obj) {
    const d = DEBRIS[obj.type];
    const breakable = d && (inArea(map, obj.tx, obj.ty) || map.breakAll) && (d.tool === tool || (d.anyTool && tool !== 'watering_can'));
    if (!breakable) return { ok: true, anim: tool, bonk: true };
    if ((d.minTier || 0) > item.tier) return { ok: true, anim: tool, bonk: true, msg: d.tooBig };
    if (tool !== 'scythe' && !spend(world, item)) return tooTired;
    const hits = (world.mapState.hits.get(obj.id) || 0) + 1 + item.tier;
    if (hits < d.hp) {
      world.mapState.hits.set(obj.id, hits);
      return { ok: true, anim: tool, hit: obj };
    }
    const rng = world.rng();
    const drops = obj.type === 'giant_crop'
      ? [[CROPS[obj.data.crop]?.produce, 15 + Math.floor(rng() * 7)]]
      : rollDrops(d.drops, rng);
    world.mapState.removeObject(map, obj);
    if (d.leaves) world.mapState.placeObject(map, d.leaves, obj.tx, obj.ty, { variant: obj.variant % 2 });
    if (world.skills && obj.type.startsWith('tree_') && world.skills.mods().treeHardwood && !drops.some(([id]) => id === 'hardwood')) drops.push(['hardwood', 1]);
    const gained = drops.filter(([id]) => id && ITEMS[id]);
    for (const [id, qty] of gained) world.giveItem(id, qty);
    // M5 skill XP
    if (obj.type.startsWith('tree_')) world.gainXp?.('foraging', 6);
    else if (obj.type === 'stump' || obj.type === 'log') world.gainXp?.('foraging', 3);
    else if (obj.type === 'rock') world.gainXp?.('mining', 1);
    else if (obj.type === 'boulder') world.gainXp?.('mining', 4);
    return { ok: true, anim: tool, broke: obj, gained };
  }

  if (tool === 'scythe') {
    // Scythe harvests ready crops (and clears dead ones)
    if (soil?.crop) {
      if (soil.crop.dead) {
        world.farming.clear(map.id, tx, ty);
        world.farming.till(map.id, tx, ty);
        return { ok: true, anim: tool };
      }
      if (soil.crop.ready) return { ok: true, anim: tool, ...harvestAt(world, map, tx, ty) };
    }
    return { ok: true, anim: tool };
  }

  if (tool === 'hoe' && map.id === 'farm' && world.caches?.some((c) => c.x === tx && c.y === ty)) {
    if (!spend(world, item)) return tooTired;
    const got = world.digCache(tx, ty);
    return { ok: true, anim: tool, gained: got ? [[got.id, got.qty]] : [], msg: got ? `Dug up a cache: ${got.qty} ${ITEMS[got.id].name}!` : null };
  }
  if (tool === 'hoe' && obj?.type === 'dig_spot' && world.digSpot) { // M7
    if (!spend(world, item)) return tooTired;
    return world.digSpot(map, obj);
  }
  if (tool === 'hoe') {
    if (!inArea(map, tx, ty) || !TILLABLE.has(map.groundAt(tx, ty)) || soil) return { ok: true, anim: tool, bonk: !inArea(map, tx, ty) };
    if (!spend(world, item)) return tooTired;
    world.farming.till(map.id, tx, ty);
    const gained = [];
    if (world.rng()() < 0.03) {
      world.giveItem('clay', 1);
      gained.push(['clay', 1]);
    }
    return { ok: true, anim: tool, tilled: true, gained };
  }

  if (tool === 'pickaxe' && soil && !soil.crop) {
    if (!spend(world, item)) return tooTired;
    world.farming.clear(map.id, tx, ty);
    return { ok: true, anim: tool };
  }
  if ((tool === 'pickaxe' || tool === 'axe') && soil?.crop) {
    // Digging up a crop by accident is a classic heartbreak; protect growing crops, only clear dead ones.
    if (soil.crop.dead) {
      world.farming.clear(map.id, tx, ty);
      world.farming.till(map.id, tx, ty);
    }
    return { ok: true, anim: tool };
  }
  return { ok: true, anim: tool };
}

/** Harvest a ready crop at a tile: gives the item and returns what was gained. */
export function harvestAt(world, map, tx, ty) {
  const res = world.farming.harvest(map.id, tx, ty, world.rng(), world.skills?.level('farming') || 0);
  if (!res) return { gained: [] };
  const left = world.giveItem(res.item, res.qty, res.quality);
  if (left > 0) {
    // Couldn't carry it: drop nothing, keep message honest
    return { gained: [[res.item, res.qty - left]], msg: 'Your bag is full - some of the harvest was left behind.' };
  }
  world.game?.bus.emit('crop:harvested', { crop: res.item, qty: res.qty, quality: res.quality });
  world.noteHarvest?.(res.qty, res.item); // M6 challenges, M7 crop journal
  world.gainXp?.('farming', Math.max(2, Math.round((ITEMS[res.item]?.price || 20) / 10))); // M5
  return { gained: [[res.item, res.qty]], harvested: res };
}

function plantSeed(world, map, stack, item, tx, ty) {
  const soil = world.farming.soilAt(map.id, tx, ty);
  if (!soil) return { ok: false, msg: map.farmArea ? 'Seeds need tilled soil. Use the hoe first.' : null };
  const r = world.farming.plant(map.id, tx, ty, item.crop, world.clock.seasonKey);
  if (!r.ok) {
    const msgs = {
      occupied: null,
      wrong_season: `${CROPS[item.crop].name} won't grow in ${world.clock.seasonKey}.`,
      not_tilled: 'Seeds need tilled soil.',
    };
    return { ok: false, msg: msgs[r.reason] ?? null };
  }
  world.inventory.removeAt(world.inventory.slots.indexOf(stack), 1);
  return { ok: true, planted: true };
}

function applyFertilizer(world, map, stack, item, tx, ty) {
  const soil = world.farming.soilAt(map.id, tx, ty);
  if (!soil) return { ok: false, msg: 'Fertilizer goes on tilled soil.' };
  if (soil.crop) return { ok: false, msg: 'Fertilize before planting.' };
  if (!world.farming.fertilize(map.id, tx, ty, item.fert)) return { ok: false };
  world.inventory.removeAt(world.inventory.slots.indexOf(stack), 1);
  return { ok: true };
}

function placeItem(world, map, stack, item, tx, ty) {
  const soil = world.farming.soilAt(map.id, tx, ty);
  const pt = world.playerTile();
  const why = world.mapState.blockReason(map, item.place, tx, ty, pt, !!soil);
  if (why) return { ok: false, msg: why === 'soil' ? "That can't go on tilled soil." : why === 'door' ? 'Keep the doorway clear.' : null };
  if (item.place === 'fence' && !map.farmArea) return { ok: false, msg: 'Fences can only be built on your farm.' };
  if (item.onlyIn && map.id !== item.onlyIn) return { ok: false, msg: `The ${item.name} only works inside your ${item.onlyIn}.` }; // Phase 3 incubator
  const dev = DEVICES[item.place];
  if (dev) {
    if (!POWER_MAPS.includes(map.id)) return { ok: false, msg: 'Energy equipment can only be installed on your farm.' };
    if (dev.outdoorOnly && map.indoor) return { ok: false, msg: `The ${dev.short} has to go outside.` };
  }
  if ((item.place === 'telescope' || item.place === 'ground_station') && map.id !== 'farm') return { ok: false, msg: 'That goes outside on your farm, under open sky.' };
  if (map.mine) return { ok: false, msg: 'Nothing stays put down here - the floors shift every day.' }; // M5
  if (item.building) {
    if (map.id !== 'farm') return { ok: false, msg: 'Buildings go on your farm.' };
    if ((world.mapState.placed.farm || []).some((p) => p.type === item.place)) return { ok: false, msg: `You already have a ${item.place}.` };
  }
  if (item.place === 'research_desk' && !POWER_MAPS.includes(map.id)) return { ok: false, msg: 'Put the desk on your farm or in the farmhouse.' };
  if (INDUSTRY[item.place] && map.id !== 'farm') return { ok: false, msg: 'Factory equipment only runs on your farm.' };
  const data = {};
  if (item.place === 'chest' || item.place === 'robot_crate') data.chestId = world.newChest();
  let variant = item.place === 'stone_path' ? (tx * 7 + ty * 3) % 4 : 0;
  if (INDUSTRY[item.place]?.directional) {
    data.dir = world.player.dir || 'down'; // belts run, and arms reach, the way you face
    variant = DIR_ORDER.indexOf(data.dir);
  }
  if (item.building) data.builtDay = world.dayIndex() + (BUILDINGS[item.place] || FARM_STRUCTURES[item.place]).days;
  world.mapState.placeObject(map, item.place, tx, ty, { data, variant });
  if (item.building) world.decorateMap?.(map);
  world.inventory.removeAt(world.inventory.slots.indexOf(stack), 1);
  return { ok: true, placed: item.place };
}

/** Pick up a placed object (when facing it with an empty-ish action). Returns item id gained or null. */
export function pickUp(world, map, obj) {
  if (!obj?.placed) return null;
  if (CRAFTS[obj.type] && world.artisanCommand) return world.artisanCommand(obj, 'pickup', null, map); // gives back what's inside first
  if (obj.type === 'incubator' && world.incubatorCommand) return world.incubatorCommand(obj, 'pickup', null, map); // Phase 3: the egg comes back first
  const back = { telescope: 'telescope', research_desk: 'research_desk', chest: 'chest', robot_crate: 'robot_crate', fence: 'wood_fence', stone_path: 'stone_path', torch: 'torch', scarecrow: 'scarecrow', sprinkler: 'sprinkler' }[obj.type] || (DEVICES[obj.type] ? obj.type : null) || (ITEMS[obj.type]?.decor ? obj.type : null); // M6 decor
  if (!back) return null;
  if (obj.type === 'charging_dock' && world.robots?.onDock(`${obj.tx},${obj.ty}`).length) return { msg: 'Pick up its robots first.' };
  if (obj.type === 'chest' || obj.type === 'robot_crate') {
    const inv = world.chests[obj.data.chestId];
    if (inv && inv.slots.some(Boolean)) return { msg: `Empty the ${obj.type === 'chest' ? 'chest' : 'crate'} before moving it.` };
    delete world.chests[obj.data.chestId];
  }
  if (INDUSTRY[obj.type] && world.takeIndustryContents) {
    const r = world.takeIndustryContents(obj);
    if (!r.ok) return { msg: r.msg };
  }
  if (world.giveItem(back, 1) > 0) return { msg: 'No room in your bag.' };
  if (obj.type === 'battery_bank') world.power?.removeBattery(obj.id);
  world.mapState.removeObject(map, obj);
  return { gained: [[back, 1]] };
}
