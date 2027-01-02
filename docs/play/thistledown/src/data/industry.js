// T5 farm industry: conveyors, sorters, robotic arms and electric processing machines. Pure data.
// Fictional brand: Ironwheel Industrial. Loads in kW; times in game minutes.
import { CROPS } from './crops.js';
import { FRUIT_TREES } from './orchard.js'; // Phase 3: tree fruit goes in the press

export const INDUSTRY = {
  conveyor: {
    kind: 'belt',
    name: 'Ironwheel Conveyor Belt',
    short: 'Conveyor',
    loadKW: 0.01,
    flat: true,
    directional: true,
    desc: 'Carries items one tile a minute in the direction it faces. Feeds straight into machines, chests, crates and the shipping bin.',
  },
  sorter: {
    kind: 'sorter',
    name: 'Ironwheel Belt Sorter',
    short: 'Sorter',
    loadKW: 0.02,
    flat: true,
    directional: true,
    desc: 'A belt tile with a gate: items matching its filter turn left, everything else goes straight on. Hold an item and use it to set the filter.',
  },
  robot_arm: {
    kind: 'arm',
    name: 'Ironwheel Robotic Arm',
    short: 'Robotic Arm',
    loadKW: 0.12, // while swinging
    idleKW: 0.005,
    directional: true,
    desc: 'Picks an item up from the tile behind it and puts it down on the tile in front: chests, crates, machines, belts, the shipping bin.',
  },
  juice_press: {
    kind: 'machine',
    name: 'Ironwheel Cold Press',
    short: 'Juice Press',
    loadKW: 0.4,
    idleKW: 0.005,
    desc: 'Presses one crop into a bottle of juice in 2 hours.',
  },
  dehydrator: {
    kind: 'machine',
    name: 'Ironwheel Solar-Ready Dehydrator',
    short: 'Dehydrator',
    loadKW: 0.6,
    idleKW: 0.005,
    desc: 'Dries five of the same crop into one jar of dried goods over 8 hours.',
  },
  seed_mill: {
    kind: 'machine',
    name: 'Ironwheel Seed Mill',
    short: 'Seed Mill',
    loadKW: 0.2,
    idleKW: 0.005,
    desc: 'Extracts 1-3 seeds from a crop in an hour.',
  },
  arc_furnace: {
    kind: 'machine',
    name: 'Ironwheel Electric Arc Furnace',
    short: 'Arc Furnace',
    loadKW: 1.5,
    idleKW: 0.01,
    desc: 'Smelts five copper ore into a copper bar in 2 hours. No coal needed - but it is hungry for power.',
  },
};

export const INDUSTRY_PRICES = {
  conveyor: 80,
  sorter: 650,
  robot_arm: 2400,
  juice_press: 2800,
  dehydrator: 2200,
  seed_mill: 1600,
  arc_furnace: 5200,
};

/** Machine capacity: input and output buffers (items). */
export const MACHINE_INPUT_CAP = 20;
export const MACHINE_OUTPUT_CAP = 10;
export const BELT_SPEED = 1; // tiles per game minute

const NOT_JUICED = new Set(['sunflower']);
const NOT_DRIED = new Set(['sunflower', 'pumpkin', 'cabbage', 'winter_kale']);

/** Artisan goods made from crops (ids are generated per crop). */
export const ARTISAN = {};
for (const [id, c] of Object.entries(CROPS)) {
  if (!NOT_JUICED.has(id)) ARTISAN[`juice_${id}`] = { from: id, type: 'juice', name: `${c.name} Juice`, mult: 2.25, energy: 30, color: c.color };
  if (!NOT_DRIED.has(id)) ARTISAN[`dried_${id}`] = { from: id, type: 'dried', name: `Dried ${c.name}`, mult: 12.5, energy: 45, color: c.color };
}

for (const [id, t] of Object.entries(FRUIT_TREES)) ARTISAN[`juice_${id}`] = { from: id, type: 'juice', name: `${t.name} Juice`, mult: 2.25, energy: 30, color: t.color };

/**
 * Recipe for a machine and an input item, or null. → { need, minutes, out(rng) → { id, qty } }
 * Pure: depends only on ids, so the factory, the UI and the tests agree.
 */
export function recipeFor(machine, itemId) {
  if (Object.hasOwn(FRUIT_TREES, itemId ?? '')) return machine === 'juice_press' ? { need: 1, minutes: 120, out: () => ({ id: `juice_${itemId}`, qty: 1 }) } : null;
  const crop = Object.values(CROPS).find((c) => c.produce === itemId);
  const cropId = crop && Object.keys(CROPS).find((k) => CROPS[k] === crop);
  switch (machine) {
    case 'juice_press':
      return cropId && ARTISAN[`juice_${cropId}`] ? { need: 1, minutes: 120, out: () => ({ id: `juice_${cropId}`, qty: 1 }) } : null;
    case 'dehydrator':
      return cropId && ARTISAN[`dried_${cropId}`] ? { need: 5, minutes: 480, out: () => ({ id: `dried_${cropId}`, qty: 1 }) } : null;
    case 'seed_mill':
      return cropId ? { need: 1, minutes: 60, out: (rng) => ({ id: CROPS[cropId].seed, qty: 1 + Math.floor((rng ? rng() : 0.5) * 3) }) } : null;
    case 'arc_furnace':
      return itemId === 'copper_ore' ? { need: 5, minutes: 120, out: () => ({ id: 'copper_bar', qty: 1 }) } : null;
    default:
      return null;
  }
}

export const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
export const DIR_ORDER = ['up', 'right', 'down', 'left'];
/** Turn a direction: +1 clockwise, -1 counter-clockwise. */
export function turn(dir, by = 1) {
  return DIR_ORDER[(DIR_ORDER.indexOf(dir) + by + 4) % 4];
}
