// M7 collections: artifacts, new minerals, dig-spot loot, museum milestones. Pure data.
// Artifacts tell the valley's everyday history. None of them explains the lanterns or links them to
// technology or the mines (lore rule).

export const ARTIFACTS = {
  old_coin: { name: 'Old Copper Coin', price: 60, desc: 'Worn smooth. You can just make out a sheaf of wheat on one side.' },
  clay_pipe: { name: 'Clay Pipe', price: 50, desc: 'A long white pipe, the stem snapped. Someone sat and smoked by a field here once.' },
  river_shard: { name: 'River Pot Shard', price: 45, desc: 'A piece of glazed pot, green as river weed.' },
  bone_comb: { name: 'Bone Comb', price: 80, desc: 'A fine-toothed comb with a pattern of leaves cut into the spine.' },
  carved_spoon: { name: 'Carved Spoon', price: 70, desc: 'A wooden love-spoon, two hearts and a knot. Very old, very silly, very sweet.' },
  tin_soldier: { name: 'Tin Soldier', price: 90, desc: 'A toy soldier with most of its paint gone and all of its dignity intact.' },
  weathered_map: { name: 'Weathered Map', price: 150, desc: 'A hand-drawn map of the valley. The river is in a slightly different place.' },
  fossil_fern: { name: 'Fern Fossil', price: 180, desc: 'A fern pressed into stone long before anyone was here to see it.' },
  fossil_shell: { name: 'Shell Fossil', price: 200, desc: 'A spiral shell, turned to stone. This valley was under water, once.' },
  flint_scraper: { name: 'Flint Scraper', price: 120, desc: 'A palm-sized flint with one sharp, careful edge.' },
  glass_bead: { name: 'Glass Bead', price: 75, desc: 'A blue bead with a white swirl. It has been on a lot of necklaces.' },
  wax_seal: { name: 'Wax Seal Stamp', price: 110, desc: 'A brass stamp with a thistle on it. The council\'s, maybe, or a very proud farmer\'s.' },
  toy_boat: { name: 'Toy Boat', price: 85, desc: 'A little carved boat with a paper sail long gone.' },
  broken_compass: { name: 'Broken Compass', price: 130, desc: 'The needle spins and spins and never settles.' },
  brass_thimble: { name: 'Brass Thimble', price: 55, desc: 'Dented from a lifetime of mending.' },
  painted_tile: { name: 'Painted Tile', price: 95, desc: 'A blue-and-white tile with a hare painted on it, mid-leap.' },
  old_horseshoe: { name: 'Old Horseshoe', price: 40, desc: 'Rusted thin. Hung points-up, it keeps the luck in.' },
  school_slate: { name: 'School Slate', price: 65, desc: 'A child\'s writing slate. Someone practised their letters: A, B, and a very good cat.' },
  button_tin: { name: 'Button Tin', price: 70, desc: 'A dented tin full of buttons, none of them matching.' },
  pewter_cup: { name: 'Pewter Cup', price: 100, desc: 'A small cup with three initials scratched in the base.' },
};

export const NEW_MINERALS = {
  river_agate: { name: 'River Agate', price: 90, desc: 'Banded stone polished by the Wend.' },
  frost_crystal: { name: 'Frost Crystal', price: 140, desc: 'A crystal that stays cold in your hand.' },
  geode: { name: 'Geode', price: 60, desc: 'A plain round stone. Something glitters through a crack.' },
  star_quartz: { name: 'Star Quartz', price: 600, rare: true, desc: 'A clear quartz with a six-pointed star caught inside.' },
  ember_opal: { name: 'Ember Opal', price: 700, rare: true, desc: 'An opal with a slow fire moving inside it.' },
};
export const RARE_ITEMS = { prism_shell: { name: 'Prism Shell', price: 900, rare: true, desc: 'A small shell that throws rainbows on the wall. Nobody knows where they wash up from.' } };

/** Minerals shown in the journal / accepted by the archive: gems, ores and the new finds. */
export const MINERAL_IDS = ['quartz', 'amethyst', 'topaz', 'aquamarine', 'ruby', 'emerald', 'coal', 'copper_ore', 'iron_ore', 'gold_ore', ...Object.keys(NEW_MINERALS)];

/** Dig spots: per map, [itemId, weight]. Artifacts mostly, plus clay and the odd mineral. */
export const DIG_LOOT = {
  farm: [['clay', 30], ['old_horseshoe', 6], ['button_tin', 4], ['old_coin', 8], ['clay_pipe', 8], ['river_shard', 6], ['carved_spoon', 4], ['glass_bead', 5], ['brass_thimble', 6], ['tin_soldier', 3], ['geode', 6]],
  hearthwood: [['clay', 20], ['old_horseshoe', 3], ['fossil_fern', 6], ['flint_scraper', 7], ['bone_comb', 5], ['toy_boat', 3], ['weathered_map', 2], ['river_agate', 6], ['geode', 6]],
  ridge: [['clay', 15], ['fossil_shell', 6], ['fossil_fern', 4], ['flint_scraper', 5], ['frost_crystal', 5], ['geode', 10], ['star_quartz', 1]],
  village: [['clay', 15], ['school_slate', 5], ['pewter_cup', 4], ['old_coin', 8], ['wax_seal', 4], ['painted_tile', 6], ['glass_bead', 5], ['brass_thimble', 5], ['broken_compass', 3]],
  green: [['clay', 15], ['toy_boat', 5], ['carved_spoon', 5], ['painted_tile', 4], ['old_coin', 6], ['broken_compass', 3], ['prism_shell', 1]],
};
export const DIG_SPOTS_PER_DAY = { farm: 2, hearthwood: 2, ridge: 2, village: 1, green: 1 };
/** Fishing treasure and mine crates sometimes hold an artifact. */
export const FISH_TREASURE = { chance: 0.04, loot: [['river_shard', 4], ['toy_boat', 3], ['glass_bead', 3], ['river_agate', 4], ['prism_shell', 1], ['old_coin', 3]] };
export const CRATE_ARTIFACT = { chance: 0.08, loot: [['broken_compass', 2], ['wax_seal', 2], ['tin_soldier', 2], ['ember_opal', 1], ['frost_crystal', 2], ['geode', 4]] };

/** Geodes crack open at Marta's (free) into a mineral. */
export const GEODE_LOOT = [['quartz', 30], ['amethyst', 20], ['river_agate', 20], ['topaz', 12], ['aquamarine', 8], ['frost_crystal', 6], ['ruby', 2], ['star_quartz', 1], ['ember_opal', 1]];

export const MUSEUM_SLOTS = 36;
/** Archive milestones: donations -> reward. */
export const MUSEUM_REWARDS = [
  { at: 3, gold: 500, items: [['potted_palm', 1]], note: 'Fennick gives you a potted palm "for your own little museum".' },
  { at: 6, gold: 1000, items: [['painting_hills', 1]] },
  { at: 10, gold: 1500, items: [['grandfather_clock', 1]] },
  { at: 15, gold: 2500, items: [['wall_night', 1], ['floor_herringbone', 1]] },
  { at: 20, gold: 4000, items: [['piano', 1]] },
  { at: 30, gold: 8000, items: [['fish_tank', 1]] },
];
