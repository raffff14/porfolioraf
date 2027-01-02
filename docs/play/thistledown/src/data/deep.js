// Phase 3: going deeper in the Deepdelve. Bombs, glow jars, gear and decorations made from monster drops, and the
// special floors. Pure data with no imports (mines.js, items.js, recipes.js and shops.js all read it).
// Rules: systems/Blast.js + world/deepWorld.js. Floors: world/maps/mineSpecial.js.

export const FUSE_SECONDS = 2;
export const MAX_LIVE_BOMBS = 3;
export const MAX_JARS = 12;

/** r: reach in tiles, ore: highest ORES.minTier it can crack, dmg: to monsters, self: to you (before defence). */
export const BOMBS = {
  pip_popper: { r: 1, ore: 0, dmg: 28, self: 10 },
  rubble_rouser: { r: 2, ore: 1, dmg: 75, self: 20 },
  deepknock_keg: { r: 3, ore: 2, dmg: 170, self: 34 },
};
export const POPPER_PRICE = 120; // Ironroot Smithy
export const JAR_LIGHT = 70; // px

const mineOnly = 'For the mines only.';
export const DEEP_ITEMS = {
  pip_popper: { name: 'Pip Popper', category: 'supply', price: 12, deep: 'bomb', desc: `A small clay bomb. Clears the tiles right around it and cracks copper. ${mineOnly}` },
  rubble_rouser: { name: 'Rubble Rouser', category: 'supply', price: 30, deep: 'bomb', desc: `Packed in stone shell. Reaches 2 tiles and cracks iron. ${mineOnly}` },
  deepknock_keg: { name: 'Deepknock Keg', category: 'supply', price: 45, deep: 'bomb', desc: `A stout little keg. Reaches 3 tiles and cracks gold. Stand well back. ${mineOnly}` },
  glow_jar: { name: 'Glow Jar', category: 'supply', price: 8, deep: 'jar', desc: 'Set it down in the mines and it lights that spot until you leave the floor.' },
  glowcap: { name: 'Glowcap', category: 'forage', price: 22, edible: true, energy: 18, forage: true, desc: 'A softly shining mushroom from deep underground. Good eating, too.' },
  moth_lamp: { name: 'Moth Lamp', category: 'decor', price: 60, stack: 99, place: 'moth_lamp', decor: true, desc: 'Moth powder glimmers behind the glass. A gentle light for evenings.' },
  wisp_bowl: { name: 'Wisp Bowl', category: 'decor', price: 90, stack: 99, place: 'wisp_bowl', decor: true, desc: 'A clay bowl where warm ash curls and never settles.' },
};

/** Same shape as GEAR (mines.js adds these to it). */
export const DEEP_GEAR = {
  shellback_boots: { name: 'Shellback Boots', slot: 'boots', price: 640, def: 3, desc: '+3 defence. Plated with stone shell.' },
  horn_ring: { name: 'Horn Ring', slot: 'ring', price: 600, def: 1, crit: 0.05, desc: '+1 defence, and critical hits 5% more often.' },
  wisp_ring: { name: 'Wisp Ring', slot: 'ring', price: 1000, light: 50, regen: 0.25, desc: 'A warm light underground that slowly mends you.' },
};

/** `depth`: learned the first time you reach that floor. */
export const DEEP_RECIPES = [
  { id: 'pip_popper', result: 'pip_popper', qty: 2, ingredients: [['stone', 5], ['coal', 1], ['moth_powder', 1]], unlock: 'depth', depth: 3 },
  { id: 'glow_jar', result: 'glow_jar', qty: 2, ingredients: [['cave_jelly', 2], ['moth_powder', 1]], unlock: 'depth', depth: 3 },
  { id: 'moth_lamp', result: 'moth_lamp', qty: 1, ingredients: [['moth_powder', 6], ['wood', 10], ['copper_bar', 1]], unlock: 'depth', depth: 8 },
  { id: 'rubble_rouser', result: 'rubble_rouser', qty: 2, ingredients: [['stone_shell', 1], ['coal', 2], ['copper_ore', 3]], unlock: 'depth', depth: 10 },
  { id: 'shellback_boots', result: 'shellback_boots', qty: 1, ingredients: [['stone_shell', 8], ['copper_bar', 2]], unlock: 'depth', depth: 15 },
  { id: 'horn_ring', result: 'horn_ring', qty: 1, ingredients: [['beetle_horn', 4], ['copper_bar', 1]], unlock: 'depth', depth: 15 },
  { id: 'deepknock_keg', result: 'deepknock_keg', qty: 2, ingredients: [['beetle_horn', 1], ['coal', 3], ['iron_ore', 3]], unlock: 'depth', depth: 25 },
  { id: 'wisp_bowl', result: 'wisp_bowl', qty: 1, ingredients: [['ash_wisp', 3], ['clay', 3]], unlock: 'depth', depth: 50 },
  { id: 'wisp_ring', result: 'wisp_ring', qty: 1, ingredients: [['ash_wisp', 4], ['gold_bar', 1]], unlock: 'depth', depth: 50 },
];

/** Special floors: about 1 normal floor in 8, never floors 1-3, never a lift floor. */
export const SPECIAL_CHANCE = 1 / 8;
export const SPECIAL_FROM = 4;
export const SPECIALS = {
  grove: { name: 'Glowcap Grove', hint: 'Nothing stirs here but the mushrooms. Help yourself.', caps: [8, 12] },
  seam: { name: 'Crystal Seam', hint: 'The rock glitters. Bring out the pickaxe.', gems: [5, 8] },
  nest: { name: 'Monster Nest', hint: 'Clear them all out and the chest will open.', extra: 5 },
  dark: { name: 'Lightless Floor', hint: 'Your light barely reaches, but the ore is richer here.', ores: [4, 6], dark: 0.95, light: 40 },
};
/** Ore odds on a Lightless Floor, by tier. */
export const DARK_ORE_ODDS = [{ copper: 0.65, iron: 0.35 }, { iron: 0.7, gold: 0.3 }, { gold: 1 }];
/** What a nest's chest holds, by tier (once a day per floor). */
export const NEST_LOOT = [
  [['copper_ore', 8], ['coal', 3], ['amethyst', 1]],
  [['iron_ore', 10], ['coal', 4], ['aquamarine', 1]],
  [['gold_ore', 8], ['ash_wisp', 2], ['ruby', 1]],
];
