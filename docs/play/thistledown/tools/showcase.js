// Showcase save builder (dev tool, not loaded by the game).
// Builds a fresh game, lays every placeable item out on the farm through the game's own placement code,
// builds the coop and barn with animals, plants the spring crops at every growth stage, fills labelled
// display chests with one of every other item, and returns a save state for a slot.
// Used by tools/showcase.html (browser, writes the slot) and runnable in Node for checking.
import { World } from '../src/world/World.js';
import { useItem } from '../src/world/actions.js';
import { ITEMS } from '../src/data/items.js';
import { CROPS } from '../src/data/crops.js';
import { RECIPES } from '../src/data/recipes.js';
import { DISHES } from '../src/data/cooking.js';
import { PROJECTS } from '../src/data/story.js';
import { NPCS } from '../src/data/npcs.js';
import { RESEARCH } from '../src/data/research.js';
import { XP_TABLE, MAX_LEVEL } from '../src/data/skills.js';
import { MAX_POINTS } from '../src/systems/Relationships.js';
import { MUSEUM_ITEMS } from '../src/systems/Collections.js';
import { FURNITURE } from '../src/data/furniture.js';

const DEBRIS = new Set(['rock', 'weeds', 'stump', 'log', 'boulder', 'bush', 'twig', 'tree_oak', 'tree_pine', 'tree_birch']);
const HOTBAR = ['gold_hoe', 'gold_watering_can', 'gold_axe', 'gold_pickaxe', 'scythe', 'fishing_rod', 'ridgeguard_saber', 'milk_pail', 'shears', 'farm_link', 'radish_seeds', 'herbal_salve'];

/** Areas the layout uses (inclusive tile rectangles). Debris inside them is cleared first. */
const ZONES = {
  chests: { x: 20, y: 13, w: 11, h: 1 }, // display chests west of the farm path
  crops: { x: 4, y: 15, w: 26, h: 12 },
  energy: { x: 38, y: 4, w: 22, h: 8 },
  industry: { x: 36, y: 13, w: 24, h: 6 },
  robots: { x: 34, y: 24, w: 16, h: 6 },
  coop: { x: 52, y: 24, w: 8, h: 6 },
  barn: { x: 51, y: 31, w: 10, h: 7 },
  sky: { x: 20, y: 30, w: 12, h: 9 },
  craft: { x: 4, y: 36, w: 14, h: 4 },
};

function inZone(z, x, y) {
  return x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h;
}

export function buildShowcase({ seed = 7, max = false } = {}) {
  const w = new World(null);
  w.seed = seed;
  w.newGame();
  w.money = 250000;
  w.clock.minutes = 8 * 60;
  const map = w.getMap('farm');
  w.enter('farm', 'start');

  // clear debris and trees out of the layout zones (removals are saved like chopping)
  for (const o of [...map.objects]) {
    if (!DEBRIS.has(o.type)) continue;
    const z = Object.values(ZONES).find((zz) => inZone(zz, o.tx, o.ty) || inZone(zz, o.tx + o.fw - 1, o.ty + o.fh - 1));
    if (z) w.mapState.removeObject(map, o);
  }

  const log = [];
  const slotFor = (id, qty = 1) => {
    w.inventory.slots[35] = { id, qty };
    return 35;
  };
  /** Place `id` at the first free tile of the zone (scanning by rows, step dx/dy). */
  const placeIn = (id, zone, { dir = 'down', step = 2, stepY = 2, near } = {}) => {
    w.player.dir = dir;
    const z = ZONES[zone];
    const tiles = [];
    for (let y = z.y; y < z.y + z.h; y += stepY) for (let x = z.x; x < z.x + z.w; x += step) tiles.push([x, y]);
    if (near) tiles.sort((a, b) => Math.max(Math.abs(a[0] - near[0]), Math.abs(a[1] - near[1])) - Math.max(Math.abs(b[0] - near[0]), Math.abs(b[1] - near[1])));
    for (const [x, y] of tiles) {
      const r = useItem(w, map, slotFor(id), x, y);
      if (r.ok) {
        log.push(`${id} @ ${x},${y}`);
        w.inventory.slots[35] = null;
        return { x, y };
      }
    }
    w.inventory.slots[35] = null;
    log.push(`FAILED ${id} in ${zone}`);
    return null;
  };
  const putAt = (id, x, y, dir = 'down') => {
    w.player.dir = dir;
    const r = useItem(w, map, slotFor(id), x, y);
    w.inventory.slots[35] = null;
    log.push(r.ok ? `${id} @ ${x},${y}` : `FAILED ${id} @ ${x},${y}: ${r.msg || ''}`);
    return r.ok;
  };

  // --- energy: panels, storage, inverter, meters, smart home ---------------------------------------
  for (let i = 0; i < 6; i++) putAt('solar_panel', 38 + i * 2, 4);
  for (const id of ['battery_bank', 'hybrid_inverter', 'grid_meter', 'energy_monitor', 'smart_hub', 'weather_station', 'irrigation_pump', 'light_sensor', 'motion_sensor']) placeIn(id, 'energy', { step: 2, stepY: 3 });
  for (const [x, y] of [[36, 11], [19, 14], [34, 20]]) putAt('electric_lamp', x, y);

  // --- industry: a working line  chest > belt > arm > juice press, plus the other machines ----------
  putAt('chest', 37, 14);
  for (let x = 38; x <= 40; x++) putAt('conveyor', x, 14, 'right');
  putAt('sorter', 41, 14, 'right');
  putAt('robot_arm', 42, 14, 'right');
  putAt('juice_press', 43, 14);
  for (const id of ['dehydrator', 'seed_mill', 'arc_furnace', 'smelting_kiln', 'research_desk']) placeIn(id, 'industry', { step: 3, stepY: 3 });

  // --- robots and drones next to their docks/pads ----------------------------------------------------
  const dock1 = { x: 36, y: 25 };
  const dock2 = { x: 40, y: 25 };
  putAt('charging_dock', dock1.x, dock1.y);
  putAt('charging_dock', dock2.x, dock2.y);
  const pads = [[44, 25], [46, 25], [44, 28], [46, 28]];
  for (const [x, y] of pads) putAt('drone_pad', x, y);
  putAt('robot_crate', 38, 28);
  const robotAt = (id, x, y) => {
    const r = useItem(w, map, slotFor(id), x, y);
    w.inventory.slots[35] = null;
    log.push(r.ok ? `${id} @ ${x},${y}` : `FAILED ${id} @ ${x},${y}: ${r.msg || ''}`);
  };
  robotAt('water_bot', 35, 27);
  robotAt('harvest_bot', 37, 27);
  robotAt('haul_bot', 39, 27);
  robotAt('tractor_bot', 41, 27);
  ['crop_drone', 'survey_drone', 'delivery_drone', 'explore_drone'].forEach((id, i) => robotAt(id, pads[i][0], pads[i][1]));

  // --- farm buildings, built, with animals ------------------------------------------------------------
  putAt('coop_kit', 53, 24);
  putAt('barn_kit', 52, 31);
  for (const p of w.mapState.placed.farm || []) if (p.type === 'coop' || p.type === 'barn') p.data.builtDay = 0;
  w.maps.delete('farm');
  const farm = w.getMap('farm');
  w.enter('farm', 'start');
  for (const [b, kinds] of [['coop', ['chicken_crate', 'chicken_crate', 'duck_crate']], ['barn', ['cow_crate', 'goat_crate', 'sheep_crate']]]) {
    const inside = w.getMap(b);
    w.enter(b, Object.keys(inside.spawns)[0]);
    const a = inside.animalArea || { x: 2, y: 3, w: inside.w - 4, h: inside.h - 5 };
    kinds.forEach((k, i) => {
      const r = w.releaseAnimal(inside, slotFor(k), a.x + 1 + i * 2, a.y + 1);
      w.inventory.slots[35] = null;
      log.push(r.ok ? `${k} in ${b}` : `FAILED ${k}: ${r.msg || ''}`);
    });
  }
  w.enter('farm', 'start');

  // --- crops: every spring crop at every stage, with sprinklers and a scarecrow -----------------------
  const spring = Object.entries(CROPS).filter(([, c]) => c.seasons.includes('spring'));
  spring.forEach(([id, c], row) => {
    const y = 16 + row * 2;
    const total = c.stages.reduce((s, n) => s + n, 0);
    for (let k = 0; k <= c.stages.length; k++) {
      const x = 6 + k * 2;
      w.farming.till('farm', x, y);
      const r = w.farming.plant('farm', x, y, id, 'spring');
      if (!r.ok) { log.push(`FAILED plant ${id}: ${r.reason}`); continue; }
      const s = w.farming.soilAt('farm', x, y);
      const crop = s?.crop;
      if (crop) {
        crop.age = k === c.stages.length ? total : c.stages.slice(0, k).reduce((a, n) => a + n, 0);
        crop.ready = k === c.stages.length;
        crop.stage = w.farming.stageFor(s);
        s.watered = true;
      }
    }
  });
  putAt('scarecrow', 18, 16);
  putAt('sprinkler', 18, 19);
  putAt('smart_sprinkler', 18, 22);
  putAt('soil_sensor', 18, 25);

  // --- sky: ground station and telescope ------------------------------------------------------------
  putAt('ground_station', 22, 31);
  putAt('telescope', 28, 32);

  // --- small crafts: fence, path, torches -------------------------------------------------------------
  for (let x = 4; x <= 10; x++) putAt('wood_fence', x, 37);
  for (let x = 4; x <= 10; x++) putAt('stone_path', x, 38);
  for (const x of [12, 15]) putAt('torch', x, 37);

  // --- display chests: one of everything, grouped --------------------------------------------------
  const ids = Object.keys(ITEMS);
  const cat = (...cs) => ids.filter((id) => cs.includes(ITEMS[id].category) && !ITEMS[id].place && !ITEMS[id].robot);
  const groups = [
    ['Tools & weapons', cat('tool', 'weapon')],
    ['Gear, gems & supplies', cat('gear', 'gem', 'supply', 'fertilizer')],
    ['Seeds', cat('seed')],
    ['Crops & forage', cat('crop', 'forage')],
    ['Fish & animal goods', cat('fish', 'animal')],
    ['Food', cat('food')],
    ['Artisan goods', cat('artisan')],
    ['Materials & kits', cat('resource', 'material', 'machine')],
    ['Placeables (spares) 1', ids.filter((id) => ITEMS[id].place || ITEMS[id].robot).slice(0, 36)],
    ['Placeables (spares) 2', ids.filter((id) => ITEMS[id].place || ITEMS[id].robot).slice(36)],
  ];
  const chestList = [];
  groups.forEach(([label, list], i) => {
    const x = 20 + i;
    if (!putAt('chest', x, 13)) return;
    const p = (w.mapState.placed.farm || []).find((q) => q.type === 'chest' && q.tx === x && q.ty === 13);
    const inv = w.chests[p.data.chestId];
    for (const id of list) inv.add(id, ITEMS[id].stack > 1 ? Math.min(ITEMS[id].stack, ITEMS[id].category === 'resource' || ITEMS[id].category === 'material' ? 99 : 5) : 1);
    chestList.push({ x, y: 13, label, count: list.length });
  });

  // --- bag, gear, recipes -----------------------------------------------------------------------------
  w.inventory.slots.fill(null);
  HOTBAR.forEach((id, i) => { w.inventory.slots[i] = { id, qty: ITEMS[id].stack > 1 ? 20 : 1 }; });
  for (const [id, q] of [['bait', 50], ['repair_kit', 10], ['quality_fertilizer', 30], ['hay', 50], ['coal', 50], ['copper_ore', 30], ['wood', 200], ['stone', 200], ['weather_sat_kit', 1], ['imaging_sat_kit', 1], ['comms_sat_kit', 1], ['iron_salve', 10], ['strawberry', 20], ['potato_seeds', 20]]) w.inventory.add(id, q);
  for (const id of ['ember_boots', 'glow_ring', 'vigor_ring']) {
    const s = w.inventory.slots.findIndex((q) => !q);
    w.inventory.slots[s] = { id, qty: 1 };
    w.equip(s);
  }
  for (const r of RECIPES) w.knownRecipes.add(r.id);
  for (const id of Object.keys(DISHES)) w.knownDishes.add(id);
  w.mines.deepest = 60; // every lift stop open
  w.flags['mail.welcome'] = 1;
  if (max) maxOut(w, log);
  w.player.energy = w.player.maxEnergy;
  w.enter('farm', 'start');

  const state = w.serialize();
  const meta = { location: max ? 'Thistledown Farm (Maxed)' : 'Thistledown Farm (Showcase)', playTime: state.playTime || 0, date: w.clock.dateLabel(), money: w.money };
  return { world: w, state, meta, log, chests: chestList };
}

/**
 * The "maxed" showcase: everything a long game unlocks, on top of the item layout. House at the top tier and
 * furnished, greenhouse (growing) and shed built and furnished, garden furniture round the house, every
 * restoration done and all twelve lanterns lit, every villager at full hearts, all research, every skill at
 * the top level, a full archive, every wardrobe piece, and a fortune.
 */
function maxOut(w, log) {
  w.money = 1000000;
  // story: every restoration built, every lantern lit
  for (const [id, p] of Object.entries(PROJECTS)) {
    if (!w.restoration.done.includes(id)) w.restoration.done.push(id);
    w.flags[`restored.${id}`] = true;
    w.flags[`lantern.${p.lantern}`] = true;
  }
  w.refreshMaps();
  for (const id of Object.keys(NPCS)) Object.assign(w.relationships.get(id), { points: MAX_POINTS, met: true });
  w.lab.done = Object.keys(RESEARCH);
  w.lab.active = null;
  for (const k of Object.keys(w.skills.xp)) w.skills.xp[k] = XP_TABLE[MAX_LEVEL - 1];
  MUSEUM_ITEMS.forEach((id, slot) => { w.home.museum[slot] = id; });
  for (const it of Object.values(ITEMS)) if (it.clothing) {
    const key = `${it.clothing.part}:${it.clothing.piece}`;
    if (!w.home.unlocked.includes(key)) w.home.unlocked.push(key);
  }

  // greenhouse and shed, built, north-west of the house
  const farm = w.getMap('farm');
  const yard = { x: 4, y: 3, w: 22, h: 9 };
  for (const o of [...farm.objects]) if (DEBRIS.has(o.type) && o.tx + o.fw > yard.x && o.tx < yard.x + yard.w && o.ty + o.fh > yard.y && o.ty < yard.y + yard.h) w.mapState.removeObject(farm, o);
  const putKit = (id) => {
    for (let y = yard.y; y < yard.y + yard.h - 4; y++) for (let x = yard.x; x < yard.x + yard.w - 5; x++) {
      w.inventory.slots[35] = { id, qty: 1 };
      w.player.dir = 'down';
      const r = useItem(w, farm, 35, x, y);
      w.inventory.slots[35] = null;
      if (r.ok) { log.push(`${id} @ ${x},${y}`); return; }
    }
    log.push(`FAILED ${id}`);
  };
  putKit('greenhouse_kit');
  putKit('shed_kit');
  for (const p of w.mapState.placed.farm || []) if (p.type === 'greenhouse' || p.type === 'shed') p.data.builtDay = 0;
  w.maps.delete('farm');

  // house at the top tier
  w.home.tier = 3;
  w.home.upgrade = null;
  w.maps.delete('farmhouse');

  /** Put furniture in a room of map `id`: the first tile the game's own rules allow. */
  const furnish = (id, list, area) => {
    const m = w.getMap(id);
    w.enter(id, Object.keys(m.spawns)[0]);
    w.player.x = -100; // out of the way of the "you are standing there" rule
    for (const [type, variant = 0] of list) {
      const box = area || { x: 1, y: 1, w: m.w - 2, h: m.h - 2 };
      let done = false;
      for (let y = box.y; y < box.y + box.h && !done; y++) for (let x = box.x; x < box.x + box.w && !done; x++) {
        if (w.canPlaceFurniture(type, x, y, variant).ok) { w.placeFurniture(type, x, y, variant); done = true; log.push(`${type} in ${id} @ ${x},${y}`); }
      }
      if (!done) log.push(`FAILED ${type} in ${id}`);
    }
    return m;
  };
  const fh = w.getMap('farmhouse');
  const room = (rid) => fh.rooms?.find((r) => r.id === rid);
  furnish('farmhouse', [['piano'], ['grandfather_clock'], ['painting_meadow'], ['mirror']], { x: 1, y: 1, w: 12, h: 9 });
  if (room('bedroom')) furnish('farmhouse', [['wardrobe'], ['side_table'], ['rug_woven']], room('bedroom'));
  if (room('cellar')) furnish('farmhouse', [['fish_tank'], ['desk'], ['floor_lamp'], ['toy_chest']], room('cellar'));
  furnish('shed', [['sofa'], ['bookcase'], ['floor_lamp'], ['potted_palm'], ['potted_cactus'], ['rug_round'], ['painting_still'], ['wall_clock'], ['window_box']]);

  // greenhouse: a full bed of ripe crops from every season
  const gh = w.getMap('greenhouse');
  const bed = gh.farmArea;
  const crops = Object.entries(CROPS).filter(() => true);
  let i = 0;
  for (let y = bed.y; y < bed.y + bed.h; y += 2) for (let x = bed.x; x < bed.x + bed.w; x += 2) {
    const [cid, c] = crops[i++ % crops.length];
    w.farming.till('greenhouse', x, y);
    const r = w.farming.plant('greenhouse', x, y, cid, c.seasons[0]);
    const soil = w.farming.soilAt('greenhouse', x, y);
    if (!r.ok || !soil?.crop) continue;
    soil.crop.age = c.stages.reduce((a, n) => a + n, 0);
    soil.crop.ready = true;
    soil.crop.stage = w.farming.stageFor(soil);
    soil.watered = true;
  }

  // garden furniture round the house
  w.enter('farm', 'start');
  w.player.x = -100;
  // a garden on the lawn below the greenhouse and shed (front of the house stays clear)
  const spots = { garden_arch: [6, 9], garden_lamp: [10, 9], picnic_table: [8, 11], garden_bench: [12, 11], planter_box: [15, 9], bird_bath: [15, 12], sundial: [5, 12], flag_pole: [18, 9] };
  const lawn = { x: 4, y: 9, w: 16, h: 5 };
  for (const type of Object.keys(FURNITURE).filter((k) => FURNITURE[k].spot === 'outdoor')) {
    const [sx, sy] = spots[type] || [-1, -1];
    let done = w.canPlaceFurniture(type, sx, sy, 0).ok && (w.placeFurniture(type, sx, sy, 0), true);
    for (let y = lawn.y; y < lawn.y + lawn.h && !done; y++) for (let x = lawn.x; x < lawn.x + lawn.w && !done; x++) {
      if (w.canPlaceFurniture(type, x, y, 0).ok) { w.placeFurniture(type, x, y, 0); done = true; }
    }
    log.push(done ? `${type} in the garden` : `FAILED ${type} outdoors`);
  }
}
