// Wendmouth Strand (the coast where the River Wend meets the sea) and the Glimmer Dell (a hidden glade north of
// Hearthwood). Pure data: the new finds, what the tide pools, sandbar and storms give, the dell's rare forage,
// its ancient stumps and the summer glow-moths. Item records are added to ITEMS by data/items.js.
// Lore rule: nothing here touches the Wayfinder Lanterns.

/** New items. category/fields follow the existing forage and resource items. */
export const SHORE_ITEMS = {
  // the shore (tide pools, the sandbar at low tide, storm wash-up)
  cockle: { name: 'Cockle Shell', category: 'forage', price: 25, desc: 'A ribbed little shell, still damp from the tide.' },
  dulse: { name: 'Dulse', category: 'forage', price: 35, energy: 15, desc: 'Red seaweed, salty and chewy. Dried, it keeps all winter.' },
  sea_glass: { name: 'Sea Glass', category: 'forage', price: 55, desc: 'Bottle glass the waves have tumbled smooth and frosted.' },
  shore_crab: { name: 'Shore Crab', category: 'forage', price: 70, desc: 'A green shore crab, deeply offended to be picked up.' },
  sea_urchin: { name: 'Purple Urchin', category: 'forage', price: 95, desc: 'A spiny purple urchin from the rock pools. Handle with respect.' },
  moon_snail: { name: 'Moon Snail Shell', category: 'forage', price: 140, desc: 'A round, polished shell with a spiral like a sleeping moon.' },
  // the Glimmer Dell
  starbell: { name: 'Starbell', category: 'forage', price: 110, desc: 'A pale blue spring flower that only opens in the Glimmer Dell.' },
  sunberry: { name: 'Sunberry', category: 'forage', price: 85, energy: 25, desc: 'A small golden berry, warm from the sun even in the shade.' },
  amber_cap: { name: 'Amber Cap', category: 'forage', price: 160, energy: 35, desc: 'A rare autumn mushroom the colour of old honey.' },
  frost_lichen: { name: 'Frost Lichen', category: 'forage', price: 100, desc: 'Silver-green lichen that only grows on the oldest bark, and only in the cold.' },
  heartwood: { name: 'Heartwood', category: 'resource', price: 90, stack: 999, desc: 'The dark, scented core of a very old tree. Carpenters would trade a week of work for it.' },
  glimmer_scale: { name: 'Glimmer Scale', category: 'resource', price: 250, rare: true, desc: 'A wing scale left by a glow-moth. It keeps a faint glow for days.' },
  // crafted keepsakes (placed like festival decor)
  heartwood_bench: { name: 'Heartwood Bench', category: 'decor', price: 400, stack: 99, place: 'heartwood_bench', decor: true, desc: 'A bench of dark heartwood, oiled until it shines. It will outlast the farm.' },
  tide_chime: { name: 'Tide Chime', category: 'decor', price: 450, stack: 99, place: 'tide_chime', decor: true, desc: 'Sea glass and a glimmer scale hung from a heartwood bar. It rings like the shore.' },
};

/** Ids that are picked up like forage but are not part of the woodland FORAGE pool (World handles them). */
export const SHORE_FORAGE = ['cockle', 'dulse', 'sea_glass', 'shore_crab', 'sea_urchin', 'moon_snail', 'starbell', 'sunberry', 'amber_cap', 'frost_lichen'];

// ---- tides -----------------------------------------------------------------------------------------
/** What a rock pool gives when searched (once per pool per low tide). [itemId, weight] */
export const POOL_LOOT = [['cockle', 26], ['shore_crab', 22], ['dulse', 16], ['sea_glass', 16], ['sea_urchin', 12], ['moon_snail', 5], ['prism_shell', 1]];
/** Finds lying on the sandbar and flats at each low tide. */
export const FLATS_LOOT = [['cockle', 40], ['sea_glass', 18], ['dulse', 18], ['shore_crab', 14], ['moon_snail', 4]];
export const FLATS_FINDS = [4, 6]; // min..max finds per low tide
/** The morning after a storm: driftwood and the odd treasure on the strand. */
export const WASHUP = { driftwood: [2, 4], maxDriftwood: 6, treasureChance: 0.45, treasure: [['sea_glass', 20], ['moon_snail', 10], ['old_coin', 8], ['glass_bead', 6], ['toy_boat', 5], ['river_shard', 5], ['broken_compass', 3], ['prism_shell', 1]] };
/** Chopping up a piece of driftwood. */
export const DRIFTWOOD_DROPS = [['wood', 3, 5], ['hardwood', 1, 1, 0.25], ['sea_glass', 1, 1, 0.1]];
/** The salt-crusted chest on the far end of the sandbar (once, at low tide). */
export const SEA_CHEST = { gold: 250, items: [['weathered_map', 1], ['old_coin', 3]] };

// ---- the Glimmer Dell ----------------------------------------------------------------------------------
/** Rare forage that only grows in the dell, by season. */
export const DELL_RARE = { spring: ['starbell'], summer: ['sunberry'], fall: ['amber_cap'], winter: ['frost_lichen'] };
export const DELL_FORAGE_PER_DAY = 4; // up to this many finds on the ground at once (1-2 of them rare)
/** The thorn tangle on the Hearthwood side: an upgraded (copper or better) axe cuts it. */
export const TANGLE = { minTier: 1, hp: 6 };
/** Ancient stumps: an iron axe or better; they put out new burls a season after felling. */
export const ANCIENT_STUMP = { minTier: 2, hp: 14, regrowDays: 28, drops: [['heartwood', 2, 3], ['hardwood', 4, 6]], xp: 15 };
/** Glow-moths on clear summer nights: each swarm can be visited once a night. */
export const GLOW_MOTHS = { season: 'summer', from: 20 * 60, to: 25 * 60, chance: 0.4 };
