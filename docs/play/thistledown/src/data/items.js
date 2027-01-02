// Item database. Pure data. `price` = base sell price (quality multiplies it). `stack` = max per slot.
// category order is also the sort order in the inventory.
import { CROPS } from './crops.js';
import { DEVICES, ENERGY_PRICES } from './energy.js';
import { ROBOTS, UPGRADES, ROBOT_PRICES } from './robots.js';
import { ARTISAN } from './industry.js';
import { SATELLITES, SPACE_PRICES } from './space.js';
import { FISH } from './fish.js';
import { ANIMALS, ANIMAL_PRODUCTS, FORAGE, BUILDINGS } from './animals.js';
import { FURNITURE, WALLPAPERS, FLOORS, WALL_PRICE, FLOOR_PRICE } from './furniture.js';
import { CLOTHING, clothingId, labelOf } from './wardrobe.js';
import { ARTIFACTS, NEW_MINERALS, RARE_ITEMS } from './collections.js';
import { FARM_STRUCTURES } from './house.js';
import { DISHES } from './cooking.js';
import { MINE_ITEMS, GEMS, WEAPONS, GEAR, TOOL_TIERS, UPGRADE_TOOLS, upgradedId } from './mines.js';

export const CATEGORIES = ['tool', 'weapon', 'gear', 'seed', 'crop', 'resource', 'material', 'craftable', 'machine', 'fertilizer', 'food', 'special', 'decor', 'furniture', 'artifact'];
export const CATEGORY_LABELS = {
  tool: 'Tool', seed: 'Seeds', crop: 'Crop', resource: 'Resource', material: 'Material',
  craftable: 'Craftable', machine: 'Equipment', fertilizer: 'Fertilizer', food: 'Food', special: 'Special',
  fish: 'Fish', forage: 'Forage', animal: 'Animal product', supply: 'Supply', // M4
  weapon: 'Weapon', gear: 'Gear', gem: 'Gem', // M5
  decor: 'Decoration', // M6
  furniture: 'Furniture', artifact: 'Artifact', // M7
};

/** Quality tiers. Names are Thistledown's own. */
export const QUALITY = [
  { name: 'Normal', mult: 1, color: null },
  { name: 'Fine', mult: 1.25, color: '#c9d2dc' },
  { name: 'Prime', mult: 1.5, color: '#f3c83a' },
  { name: 'Heirloom', mult: 2, color: '#b48ae0' },
];

// Seed shop prices (buy). Sell value of seeds = a quarter (M9: half made the seed mill out-earn the juice press).
export const SEED_PRICES = {
  radish: 20, potato: 50, strawberry: 100, cabbage: 80, green_bean: 60,
  tomato: 50, corn: 150, melon: 80, blueberry: 80, hot_pepper: 40, sunflower: 50,
  pumpkin: 100, carrot: 40, eggplant: 20, cranberry: 240, beet: 20,
  frostpea: 60, winter_kale: 70,
};
const CROP_SELL = {
  radish: 35, potato: 80, strawberry: 50, cabbage: 175, green_bean: 40,
  tomato: 60, corn: 50, melon: 250, blueberry: 32, hot_pepper: 40, sunflower: 80,
  pumpkin: 320, carrot: 70, eggplant: 60, cranberry: 60, beet: 100,
  frostpea: 55, winter_kale: 160,
};
const CROP_ENERGY = { sunflower: 0, hot_pepper: 13, pumpkin: 0 };

const TOOLS = {
  hoe: { name: 'Hoe', desc: 'Turns soil so seeds can be planted.', energy: 2 },
  watering_can: { name: 'Watering Can', desc: 'Waters crops. Refill it at a pond, river or well.', energy: 2, capacity: 40 },
  axe: { name: 'Axe', desc: 'Chops trees, stumps and logs.', energy: 2 },
  pickaxe: { name: 'Pickaxe', desc: 'Breaks rocks. Stronger picks crack boulders.', energy: 2 },
  scythe: { name: 'Scythe', desc: 'Clears weeds and harvests crops. Costs no energy.', energy: 0 },
  // M4
  fishing_rod: { name: 'Fishing Rod', desc: 'Face open water and use it to cast. Hold to reel: keep the line tense, never singing.', energy: 0 },
  milk_pail: { name: 'Milk Pail', desc: 'Use it on a cow or goat that is ready to milk.', energy: 2 },
  shears: { name: 'Shears', desc: 'Use them on a sheep with a full fleece.', energy: 2 },
};

export const ITEMS = {};

for (const [id, t] of Object.entries(TOOLS)) {
  ITEMS[id] = { name: t.name, category: 'tool', desc: t.desc, price: 0, stack: 1, tool: id, tier: 0, energy: t.energy, capacity: t.capacity };
}

// M5: Marta's upgraded tools (same tool, higher tier)
for (const tool of UPGRADE_TOOLS) {
  for (let tier = 1; tier < TOOL_TIERS.length; tier++) {
    const t = TOOLS[tool];
    const u = TOOL_TIERS[tier];
    ITEMS[upgradedId(tool, tier)] = {
      name: `${u.name} ${t.name}`, category: 'tool', price: 0, stack: 1, tool, tier,
      energy: tier >= 2 ? Math.max(1, t.energy - 1) : t.energy,
      capacity: t.capacity ? u.capacity : undefined,
      desc: `${t.desc} ${u.name}: ${tool === 'watering_can' ? `holds ${u.capacity}` : `hits ${tier + 1}x as hard`}${tier >= 2 ? ', and it costs less energy' : ''}.`,
    };
  }
}

for (const [id, c] of Object.entries(CROPS)) {
  const seasons = c.seasons.map((s) => s[0].toUpperCase() + s.slice(1)).join(' & ');
  const days = c.stages.reduce((a, b) => a + b, 0);
  ITEMS[c.seed] = {
    name: `${c.name} Seeds`, category: 'seed', price: Math.floor(SEED_PRICES[id] / 4), stack: 999, crop: id,
    desc: `Plant in ${seasons}. Takes ${days} days to mature${c.regrow ? `, then produces every ${c.regrow} days` : ''}.`,
  };
  const energy = CROP_ENERGY[id] ?? Math.round(CROP_SELL[id] * 0.25 + 10);
  ITEMS[c.produce] = {
    name: c.name, category: 'crop', price: CROP_SELL[id], stack: 999, cropOf: id, edible: energy > 0, energy,
    desc: c.shape === 'flower' ? 'A tall bright bloom. Seeds can be pressed from it.' : `A fresh ${c.name.toLowerCase()} from the valley soil.`,
  };
}

Object.assign(ITEMS, {
  wood: { name: 'Wood', category: 'resource', price: 2, stack: 999, desc: 'Sturdy timber for building and crafting.' },
  hardwood: { name: 'Hardwood', category: 'resource', price: 15, stack: 999, desc: 'Dense, slow-grown wood from old stumps.' },
  stone: { name: 'Stone', category: 'resource', price: 2, stack: 999, desc: 'Common stone for paths and building.' },
  fiber: { name: 'Fiber', category: 'resource', price: 1, stack: 999, desc: 'Tough plant fiber, good for twine.' },
  sap: { name: 'Sap', category: 'resource', price: 2, stack: 999, desc: 'Sticky resin from a felled tree.' },
  clay: { name: 'Clay', category: 'resource', price: 20, stack: 999, desc: 'Soft clay turned up by a hoe.' },
  coal: { name: 'Coal', category: 'material', price: 15, stack: 999, desc: 'Burns hot. Fuel for smelting and lamps.' },
  copper_ore: { name: 'Copper Ore', category: 'material', price: 10, stack: 999, desc: 'Smelt it into bars. Found in the mines.' },
  copper_bar: { name: 'Copper Bar', category: 'material', price: 80, stack: 999, desc: 'A bar of smelted copper.' },

  chest: { name: 'Chest', category: 'craftable', price: 0, stack: 999, place: 'chest', desc: 'Stores 36 stacks of items.' },
  wood_fence: { name: 'Wood Fence', category: 'craftable', price: 1, stack: 999, place: 'fence', desc: 'Keeps animals in and pests out.' },
  stone_path: { name: 'Stone Path', category: 'craftable', price: 1, stack: 999, place: 'stone_path', desc: 'A flat path stone. Nothing grows on it.' },
  torch: { name: 'Torch', category: 'craftable', price: 5, stack: 999, place: 'torch', desc: 'Lights up the night.' },
  scarecrow: { name: 'Scarecrow', category: 'craftable', price: 0, stack: 999, place: 'scarecrow', desc: 'Watches over the crops within 8 tiles.' },
  sprinkler: { name: 'Sprinkler', category: 'craftable', price: 50, stack: 999, place: 'sprinkler', desc: 'Waters the 4 tiles next to it every morning.' },

  // M3 food (tavern, clinic) — eaten for energy, and good gifts
  herb_tea: { name: 'Herb Tea', category: 'food', price: 30, stack: 999, edible: true, energy: 25, desc: 'Mint and chamomile from the clinic garden.' },
  honey_cake: { name: 'Honey Cake', category: 'food', price: 90, stack: 999, edible: true, energy: 60, desc: 'Sticky, golden and still warm.' },
  mushroom_stew: { name: 'Mushroom Stew', category: 'food', price: 120, stack: 999, edible: true, energy: 80, desc: 'A thick stew from The Copper Kettle.' },
  berry_tart: { name: 'Berry Tart', category: 'food', price: 140, stack: 999, edible: true, energy: 70, desc: 'Flaky pastry and whatever berries are in season.' },
  roast_corn: { name: 'Roast Corn', category: 'food', price: 70, stack: 999, edible: true, energy: 50, desc: 'Charred on the tavern grill, brushed with butter.' },
  fish_pie: { name: 'Fish Pie', category: 'food', price: 160, stack: 999, edible: true, energy: 100, desc: 'River fish under a crisp potato lid.' },
  energy_tonic: { name: 'Energy Tonic', category: 'food', price: 200, stack: 999, edible: true, energy: 150, desc: "Dr. Willowmere's own recipe. Tastes of ginger and bravery." },

  basic_fertilizer: { name: 'Basic Fertilizer', category: 'fertilizer', price: 2, stack: 999, fert: 1, desc: 'Improves the chance of better-quality crops.' },
  quality_fertilizer: { name: 'Quality Fertilizer', category: 'fertilizer', price: 10, stack: 999, fert: 2, desc: 'Greatly improves crop quality.' },
});

// Energy equipment: placeable, sells back for half its catalogue price
for (const [id, d] of Object.entries(DEVICES)) {
  ITEMS[id] = { name: d.short, fullName: d.name, category: 'machine', price: Math.floor(ENERGY_PRICES[id] / 2), stack: 10, place: id, desc: d.desc };
}

// T3 robots: robots become farm entities when placed; upgrades are installed from the robot screen
ITEMS.robot_crate = { name: 'Robot Crate', category: 'machine', price: ROBOT_PRICES.robot_crate / 2, stack: 10, place: 'robot_crate', desc: 'A sturdy crate robots unload into and haul from. Opens like a chest.' };
for (const [id, r] of Object.entries(ROBOTS)) {
  ITEMS[id] = { name: r.short, fullName: r.name, category: 'machine', price: Math.floor(ROBOT_PRICES[id] / 2), stack: 1, robot: id, desc: `${r.desc} Place it near a Charging Dock.` };
}
for (const [id, u] of Object.entries(UPGRADES)) {
  ITEMS[id] = { name: u.name, category: 'machine', price: Math.floor(ROBOT_PRICES[id] / 2), stack: 10, upgrade: u.slot, desc: `${u.desc} Install it from the robot's screen.` };
}

// Phase 3 crops: tree fruit, saplings and crosses (data/orchard.js). No cropOf: they are not in the seed shops, the
// crop journal or the daily requests. A cross is worth CROSS_MULT x its better parent.
import { FRUIT_TREES, saplingId, TREE_DAYS, CROSSES, CROSS_MULT } from './orchard.js';
for (const [id, t] of Object.entries(FRUIT_TREES)) {
  ITEMS[id] = { name: t.name, category: 'crop', price: t.price, stack: 999, fruit: true, edible: true, energy: Math.round(t.price * 0.25 + 10), desc: t.desc };
  ITEMS[saplingId(id)] = {
    name: `${t.name} Sapling`, category: 'supply', price: Math.floor(t.sapling / 4), stack: 99, place: 'fruit_tree', sapling: id,
    desc: `Plant on farm grass with the 8 tiles around it clear. Grown in ${TREE_DAYS} days, then a fruit a day in ${t.season}. No watering.`,
  };
}
for (const [id, c] of Object.entries(CROSSES)) {
  ITEMS[id] = { name: c.name, category: 'crop', price: CROSS_MULT * Math.max(...c.parents.map((p) => CROP_SELL[p])), stack: 999, cross: true, edible: c.energy > 0, energy: c.energy, desc: c.desc };
}

// T5 artisan goods from the processing machines (juice x2.25 a crop, dried goods from 5 crops)
for (const [id, a] of Object.entries(ARTISAN)) {
  ITEMS[id] = {
    name: a.name, category: 'artisan', price: Math.round((CROP_SELL[a.from] ?? ITEMS[a.from].price) * a.mult), stack: 999, edible: true, energy: a.energy, artisan: a.type,
    desc: a.type === 'juice' ? `Cold-pressed from fresh ${a.from.replace(/_/g, ' ')}. Worth more than the crop.` : `Slow-dried ${a.from.replace(/_/g, ' ')} - five crops' worth in one jar.`,
  };
}
ITEMS.conveyor.stack = 999;

// T7 progression
ITEMS.research_desk = { name: 'Research Desk', category: 'machine', price: 500, stack: 1, place: 'research_desk', desc: "Tobin's drafting desk. Work through engineering designs that improve your equipment." };
// M4 farm life: fish, forage, animal products, dishes, buildings, animal crates
for (const [id, f] of Object.entries(FISH)) {
  ITEMS[id] = { name: f.name, category: 'fish', price: f.price, stack: 999, fish: true, desc: `Caught in ${f.water.map((w) => ({ pond: 'ponds', river: 'rivers', lake: 'lakes' })[w]).join(' and ')}. Cook it for a proper meal.` };
}
for (const [id, f] of Object.entries(FORAGE)) {
  ITEMS[id] = { name: f.name, category: 'forage', price: f.price, stack: 999, edible: !!f.energy, energy: f.energy || 0, forage: true, desc: f.desc };
}
for (const [id, p] of Object.entries(ANIMAL_PRODUCTS)) {
  ITEMS[id] = { name: p.name, category: id === 'hay' ? 'resource' : 'animal', price: p.price, stack: 999, edible: !!p.edible, energy: p.edible || 0, desc: p.desc };
}
for (const [id, d] of Object.entries(DISHES)) {
  ITEMS[id] = { name: d.name, category: 'food', price: d.price, stack: 999, edible: true, energy: d.energy, buff: d.buff || null, dish: true, desc: `Home-cooked.${d.buff ? ' Gives a buff.' : ''}` };
}
for (const [id, b] of Object.entries(BUILDINGS)) {
  ITEMS[`${id}_kit`] = { name: `${b.name} (build order)`, category: 'machine', price: Math.floor(b.price / 2), stack: 1, place: id, building: id, desc: `${b.desc} Place it on your farm and Hazel's crew builds it in ${b.days} days.` };
}
for (const [id, a] of Object.entries(ANIMALS)) {
  ITEMS[`${id}_crate`] = { name: `${a.name} (crate)`, category: 'machine', price: Math.floor(a.price / 2), stack: 10, animalCrate: id, desc: `A young ${a.name.toLowerCase()} from Theo's farm. Open the crate inside your ${a.building}.` };
}
ITEMS.bait = { name: 'Bait', category: 'supply', price: 2, stack: 999, desc: 'Worms and dough. Fish bite twice as fast while you have some.' };

// M5 mines: metals, monster loot, gems, weapons, gear, salves, the smelting kiln
for (const [id, m] of Object.entries(MINE_ITEMS)) ITEMS[id] = { ...m, stack: 999 };
for (const [id, g] of Object.entries(GEMS)) ITEMS[id] = { name: g.name, category: 'gem', price: g.price, stack: 999, gem: true, desc: g.desc };
for (const [id, w] of Object.entries(WEAPONS)) {
  ITEMS[id] = { name: w.name, category: 'weapon', price: Math.floor((w.price || 400) / 4), stack: 1, weapon: id, weaponType: w.type, dmg: w.dmg, desc: `${w.desc} Damage ${w.dmg[0]}-${w.dmg[1]} (${w.type}).` };
}
for (const [id, g] of Object.entries(GEAR)) ITEMS[id] = { name: g.name, category: 'gear', price: Math.floor((g.price || 800) / 4), stack: 1, gear: g.slot, desc: g.desc };
ITEMS.herbal_salve = { name: 'Herbal Salve', category: 'food', price: 40, stack: 999, heal: 40, desc: 'Rub it on a scrape. Restores 40 health.' };
ITEMS.iron_salve = { name: 'Iron Salve', category: 'food', price: 120, stack: 999, heal: 100, desc: 'A stronger salve thickened with beetle horn. Restores 100 health.' };
ITEMS.smelting_kiln = { name: 'Smelting Kiln', category: 'craftable', price: 0, stack: 999, place: 'smelting_kiln', desc: 'Load 5 ore and 1 coal to smelt a bar. Copper 30 min, iron 2 h, gold 4 h.' };

// T6 space
ITEMS.telescope = { name: 'Telescope', fullName: 'Larkspur 80 mm Refractor', category: 'machine', price: SPACE_PRICES.telescope / 2, stack: 1, place: 'telescope', desc: 'A small refractor on a sturdy tripod. Look up on clear nights and log what you find.' };
for (const [type, s] of Object.entries(SATELLITES)) {
  ITEMS[s.kit] = { name: `${s.short} CubeSat Kit`, fullName: `Skyward 3U ${s.name} kit`, category: 'machine', price: SPACE_PRICES[s.kit] / 2, stack: 1, satellite: type, desc: `${s.desc} Register it at your ground station for the next Sunday rideshare launch.` };
}
ITEMS.farm_link = { name: 'Farm Link', category: 'machine', price: SPACE_PRICES.farm_link / 2, stack: 1, farmLink: true, desc: 'A rugged handheld. With a relay satellite up, check your energy, robots, hub and ground station from anywhere.' };
ITEMS.repair_kit = { name: 'Repair Kit', category: 'supply', price: 75, stack: 99, repair: true, desc: 'Spare parts, grease and a wrench. Use it on a worn machine, robot or drone to make it like new.' };

// M6 story items, festival prizes, festival foods and decorations (placeable anywhere that isn't soil)
ITEMS.lantern_key = { name: 'Brass Lantern Key', category: 'special', price: 0, stack: 1, story: true, desc: 'A small brass key, lost near the mountain path years ago. Hazel kept the reward notice up for ten years.' };
ITEMS.keepers_tongs = { name: "Keepers' Tongs", category: 'special', price: 0, stack: 1, story: true, desc: 'Long iron lantern tongs, the handles worn smooth. A tiny hammer and a musical note are stamped on the hinge.' };
ITEMS.journal = { name: "Keepers' Journal", category: 'special', price: 0, stack: 1, story: true, desc: 'Loose pages in a tidy hand, gathered from around the valley. Read them from the Quests tab.' };
ITEMS.lantern_oil = { name: 'Lantern Oil', category: 'craftable', price: 60, stack: 99, desc: 'Pressed sunflower and pine resin. Burns clean and slow, the keepers\' way.' };
ITEMS.lantern_wick = { name: 'Lantern Wick', category: 'craftable', price: 20, stack: 99, desc: 'Braided fibre waxed with sap.' };
ITEMS.blue_ribbon = { name: 'Blue Ribbon', category: 'decor', price: 100, stack: 99, place: 'blue_ribbon', decor: true, desc: 'First place! Hang it somewhere everyone can see it.' };
ITEMS.red_ribbon = { name: 'Red Ribbon', category: 'decor', price: 60, stack: 99, place: 'red_ribbon', decor: true, desc: 'Second place. Very respectable.' };
ITEMS.yellow_ribbon = { name: 'Yellow Ribbon', category: 'decor', price: 30, stack: 99, place: 'yellow_ribbon', decor: true, desc: 'Third place. There is always next year.' };
ITEMS.bloom_tea = { name: 'Bloom Tea', category: 'food', price: 60, stack: 999, edible: true, energy: 35, buff: { speed: 120 }, desc: 'Rose and elderflower, sold only at the Blossom Fair.' };
ITEMS.derby_pie = { name: 'Derby Pie', category: 'food', price: 80, stack: 999, edible: true, energy: 80, buff: { fishing: 180 }, desc: 'A fish-shaped pie from the Wend Derby. Not fish-flavoured. Mostly.' };
ITEMS.cider_cake = { name: 'Cider Cake', category: 'food', price: 80, stack: 999, edible: true, energy: 90, desc: "Merrit's Harvest Fair cake. The recipe is older than the tavern." };
ITEMS.spiced_cocoa = { name: 'Spiced Cocoa', category: 'food', price: 50, stack: 999, edible: true, energy: 45, buff: { speed: 90 }, desc: 'Cinnamon, a little pepper, and more cinnamon. Frostfall only.' };
const DECOR = {
  blossom_wreath: ['Blossom Wreath', 'A wreath of spring blossom that never quite wilts. From the Blossom Fair.'],
  rose_trellis: ['Rose Trellis', "Hazel's trellis, climbing roses and all. From the Blossom Fair."],
  trophy_fish: ['Trophy Fish', 'A painted wooden trout on a plaque. From the Wend Derby.'],
  derby_flag: ['Derby Pennant', 'A striped pennant on a pole. From the Wend Derby.'],
  carved_pumpkin: ['Carved Pumpkin', 'A grinning pumpkin with a candle inside. From the Harvest Fair.'],
  harvest_basket: ['Harvest Basket', 'A wicker basket overflowing with gourds. From the Harvest Fair.'],
  snow_globe: ['Snow Globe', 'A tiny Thistledown, snowing forever. From Frostfall.'],
  frost_wreath: ['Frost Wreath', 'Pine, holly and silver ribbon. From Frostfall.'],
  keepers_lantern: ["Keepers' Lantern", 'A small lantern made the keepers\' way, given on Lantern Night. It glows softly.'],
};
for (const [id, [name, desc]] of Object.entries(DECOR)) ITEMS[id] = { name, category: 'decor', price: 100, stack: 99, place: id, decor: true, desc };

// ---- M7: furniture, wallpaper, flooring, clothing, artifacts, minerals, structures ---------------
for (const [id, f] of Object.entries(FURNITURE)) {
  const where = { wall: 'Hangs on a wall indoors.', flat: 'A rug: lies under other furniture.', outdoor: 'Goes outside on your farm.' }[f.spot] || 'Goes in your house or shed.';
  ITEMS[id] = { name: f.name, category: 'furniture', price: Math.floor(f.price / 4), stack: 99, place: id, decor: true, furniture: id, desc: `${where}${f.rotates ? ' Can be turned.' : ''}` };
}
for (const [id, w] of Object.entries(WALLPAPERS)) ITEMS[`wall_${id}`] = { name: `${w.name} Wallpaper`, category: 'furniture', price: Math.floor(WALL_PRICE / 4), stack: 99, wallpaper: id, desc: 'Use it inside your house or shed to paper the room you are standing in.' };
for (const [id, f] of Object.entries(FLOORS)) ITEMS[`floor_${id}`] = { name: f.name, category: 'furniture', price: Math.floor(FLOOR_PRICE / 4), stack: 99, flooring: id, desc: 'Use it inside your house or shed to re-floor the room you are standing in.' };
for (const [part, piece] of CLOTHING) ITEMS[clothingId(part, piece)] = { name: labelOf(piece), category: 'special', price: 50, stack: 1, clothing: { part, piece }, desc: 'Use it to add it to your wardrobe for good, then pick it at any mirror or wardrobe.' };
for (const [id, a] of Object.entries(ARTIFACTS)) ITEMS[id] = { name: a.name, category: 'artifact', price: a.price, stack: 99, artifact: true, desc: a.desc };
for (const [id, a] of Object.entries(RARE_ITEMS)) ITEMS[id] = { name: a.name, category: 'artifact', price: a.price, stack: 99, artifact: true, rare: true, desc: a.desc };
for (const [id, m] of Object.entries(NEW_MINERALS)) ITEMS[id] = { name: m.name, category: 'material', price: m.price, stack: 999, mineral: true, rare: !!m.rare, desc: id === 'geode' ? `${m.desc} Marta will crack it open for you.` : m.desc };
for (const [id, b] of Object.entries(FARM_STRUCTURES)) ITEMS[`${id}_kit`] = { name: `${b.name} (build order)`, category: 'machine', price: Math.floor(b.price / 2), stack: 1, place: id, building: id, desc: `${b.desc} Place it on your farm and Hazel's crew builds it in ${b.days} days.` };

export function getItem(id) {
  return ITEMS[id] || null;
}

export function stackMax(id) {
  return ITEMS[id]?.stack ?? 1;
}

export function sellPrice(id, quality = 0, qty = 1) {
  const it = ITEMS[id];
  if (!it) return 0;
  return Math.floor(it.price * (QUALITY[quality]?.mult ?? 1)) * qty;
}

/** Starting kit for a new farm. */
export const STARTING_INVENTORY = [
  ['hoe', 1], ['watering_can', 1], ['axe', 1], ['pickaxe', 1], ['scythe', 1], ['radish_seeds', 15],
];
export const STARTING_MONEY = 500;

// Phase 1: traditional artisan crafts (no power) and their goods: data/artisan.js. A good keeps its input's quality.
// No `artisan` field: that one marks the powered machines' juice/dried goods (quests and festival seasons key on it).
import { CRAFTS, ARTISAN_GOODS, goodDesc } from './artisan.js';
for (const [id, c] of Object.entries(CRAFTS)) ITEMS[id] = { name: c.name, category: 'craftable', price: 0, stack: 99, place: id, desc: c.desc };
for (const [id, g] of Object.entries(ARTISAN_GOODS)) {
  ITEMS[id] = { name: g.name, category: 'artisan', price: Math.round((ITEMS[g.from]?.price || 0) * g.mult), stack: 999, edible: g.energy > 0, energy: g.energy, handmade: g.kind, desc: goodDesc(g) };
}

// Wendmouth Strand and the Glimmer Dell: shore finds, dell forage, heartwood, glimmer scales, two keepsakes (data/shore.js).
// Sea fish get a sea description (the generic fish line above only knows ponds, rivers and lakes).
import { SHORE_ITEMS } from './shore.js';
for (const [id, s] of Object.entries(SHORE_ITEMS)) {
  ITEMS[id] = { stack: 999, ...s, edible: !!s.energy, energy: s.energy || 0, forage: s.category === 'forage' || undefined };
}
for (const [id, f] of Object.entries(FISH)) if (f.water.includes('sea')) ITEMS[id].desc = 'Caught in the sea off Wendmouth Strand. Cook it for a proper meal.';

// Phase 2 romance (data/romance.js): the courting posy and the proposal band. Given from the hand to a candidate.
import { ROMANCE } from './romance.js';
ITEMS[ROMANCE.posy] = { name: 'Ribbon Posy', category: 'special', price: Math.floor(ROMANCE.posyPrice / 4), stack: 9, romance: 'posy', desc: 'Wildflowers tied with a green silk ribbon. Give it to someone you have grown close to (8 hearts) to start courting.' };
ITEMS[ROMANCE.keepsake] = { name: 'Twinewire Band', category: 'special', price: Math.floor(ROMANCE.keepsakePrice / 4), stack: 1, romance: 'keepsake', desc: "Two strands, copper and iron, twisted together at Marta's anvil. Give it to the one you are courting (10 hearts) to ask them to marry you. You'll need a farmhouse with a second room." };

// Phase 2 modern touches (data/modern.js): Sparrowcell cordless tools (the base tool at gold strength, battery
// powered, rules in world/modernWorld.js), the Brightline pocket phone and two modern snacks.
import { MODERN_TOOLS, MODERN_TOOL_TIER, PHONE, MODERN_FOODS } from './modern.js';
for (const [id, t] of Object.entries(MODERN_TOOLS)) {
  ITEMS[id] = { name: t.name, category: 'tool', desc: t.desc, price: 0, stack: 1, tool: t.base, tier: MODERN_TOOL_TIER, energy: t.energy, capacity: t.capacity, modern: id };
}
ITEMS[PHONE.id] = { name: PHONE.name, category: 'special', price: 0, stack: 1, phone: true, desc: 'A pocket phone: weather, contacts, messages and your tool batteries. With a relay satellite up it opens the Farm Link screens too.' };
for (const [id, f] of Object.entries(MODERN_FOODS)) ITEMS[id] = { name: f.name, category: 'food', price: f.price, stack: 999, edible: true, energy: f.energy, buff: f.buff || null, desc: f.desc };

// Phase 3 mines (data/deep.js): bombs, glow jars, glowcaps, two lamps. Its boots and rings are part of GEAR.
import { DEEP_ITEMS } from './deep.js';
for (const [id, d] of Object.entries(DEEP_ITEMS)) ITEMS[id] = { stack: 999, ...d };

// Phase 3 animals (data/pasture.js): the incubator goes in the coop only.
import { INCUBATOR } from './pasture.js';
ITEMS.incubator = { name: INCUBATOR.name, category: 'craftable', price: 0, stack: 99, place: 'incubator', onlyIn: 'coop', desc: INCUBATOR.desc };

// Phase 4 (data/legends.js): the five Old Ones, their mounts, and the river finds from Bram's cart. The fish are 'special',
// not 'fish', on purpose: a once-only catch is never taken for "any fish" in a recipe, a request or a repair.
import { LEGENDS, RIVER_ITEMS, MOUNT_PRICE, mountOf } from './legends.js';
for (const [id, f] of Object.entries(LEGENDS)) {
  ITEMS[id] = { name: f.name, category: 'special', price: f.price, stack: 1, legend: true, desc: `${f.tale} You will only ever catch one.` };
  ITEMS[mountOf(id)] = { name: `${f.name} Mount`, category: 'decor', price: MOUNT_PRICE, stack: 99, place: mountOf(id), decor: true, desc: `A painted likeness of ${f.name} on a plaque, two tiles wide. Proof, for the ones who will not believe you.` };
}
for (const [id, it] of Object.entries(RIVER_ITEMS)) ITEMS[id] = it.decor ? { ...it, place: id } : { ...it };

// Phase 4 (data/nights.js): what strange nights leave behind: skyglass and the frost fern.
import { NIGHT_ITEMS } from './nights.js';
for (const [id, d] of Object.entries(NIGHT_ITEMS)) ITEMS[id] = { ...d };

// Phase 4 festivals (data/festivalYears.js): the kites, the new stall keepsakes and the yearly theme pieces.
import { FEST_DECOR } from './festivalYears.js';
for (const [id, [name, desc, price]] of Object.entries(FEST_DECOR)) ITEMS[id] = { name, category: 'decor', price, stack: 99, place: id, decor: true, desc };
