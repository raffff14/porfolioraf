// M5: the Deepdelve mines under Greystone Ridge — floors, rocks, ores, gems, monsters, weapons, gear,
// smelting and Marta's tool upgrades. Pure data. All creatures, weapons and names are Thistledown's own.

import { DEEP_GEAR } from './deep.js'; // Phase 3: boots and rings made from monster drops
export const MINE_FLOORS = 60;
export const LIFT_EVERY = 5;
export const TREASURE_EVERY = 10;

/** Floor bands. tier 0 earth, 1 frost, 2 ember. */
export const BANDS = [
  { tier: 0, from: 1, to: 19, name: 'Loamy Halls' },
  { tier: 1, from: 20, to: 39, name: 'Rime Galleries' },
  { tier: 2, from: 40, to: 60, name: 'Ember Depths' },
];
export const bandFor = (floor) => BANDS.find((b) => floor >= b.from && floor <= b.to) || BANDS[BANDS.length - 1];

/** What a plain mine rock drops, by tier. [id, min, max, chance] */
export const ROCK_DROPS = [
  [['stone', 1, 2], ['coal', 1, 1, 0.06], ['copper_ore', 1, 1, 0.08]],
  [['stone', 1, 2], ['coal', 1, 1, 0.08], ['iron_ore', 1, 1, 0.07], ['quartz', 1, 1, 0.03]],
  [['stone', 1, 3], ['coal', 1, 2, 0.1], ['gold_ore', 1, 1, 0.06], ['quartz', 1, 1, 0.04]],
];
export const ROCK_HP = [1, 2, 3];

export const ORES = {
  copper: { item: 'copper_ore', hp: 3, minTier: 0, qty: [2, 4], xp: 5 },
  iron: { item: 'iron_ore', hp: 4, minTier: 1, qty: [2, 4], xp: 10 },
  gold: { item: 'gold_ore', hp: 6, minTier: 2, qty: [2, 3], xp: 18 },
};
/** Ore node odds per tier. */
export const ORE_ODDS = [{ copper: 1 }, { copper: 0.3, iron: 0.7 }, { iron: 0.35, gold: 0.65 }];

export const GEMS = {
  quartz: { name: 'Quartz', price: 25, color: '#e8eef2', tiers: [0, 1, 2], desc: 'Clear and cold. Glassmakers pay a little for it.' },
  amethyst: { name: 'Amethyst', price: 100, color: '#9a6ad0', tiers: [0, 1], desc: 'A violet crystal from the Loamy Halls.' },
  topaz: { name: 'Topaz', price: 80, color: '#e8b040', tiers: [0, 1], desc: 'Honey-gold and hard.' },
  aquamarine: { name: 'Aquamarine', price: 180, color: '#6ad0d8', tiers: [1, 2], desc: 'Sea-blue, found where the rock turns to frost.' },
  ruby: { name: 'Ruby', price: 250, color: '#d83850', tiers: [2], desc: 'Deep red from the Ember Depths.' },
  emerald: { name: 'Emerald', price: 250, color: '#3cb46a', tiers: [1, 2], desc: 'Green as spring grass, deep underground.' },
};

/** Metals and monster loot (items). */
export const MINE_ITEMS = {
  iron_ore: { name: 'Iron Ore', category: 'material', price: 10, desc: 'Smelt five into an iron bar. Found below floor 20.' },
  gold_ore: { name: 'Gold Ore', category: 'material', price: 25, desc: 'Smelt five into a gold bar. Found in the Ember Depths.' },
  iron_bar: { name: 'Iron Bar', category: 'material', price: 120, desc: 'A bar of smelted iron.' },
  gold_bar: { name: 'Gold Bar', category: 'material', price: 250, desc: 'A bar of smelted gold.' },
  cave_jelly: { name: 'Cave Jelly', category: 'material', price: 5, desc: 'Wobbly stuff a jelly leaves behind. Binds salves.' },
  moth_powder: { name: 'Moth Powder', category: 'material', price: 12, desc: 'Shimmering wing dust.' },
  stone_shell: { name: 'Stone Shell', category: 'material', price: 20, desc: 'The shell of a crab that thought it was a rock.' },
  beetle_horn: { name: 'Beetle Horn', category: 'material', price: 30, desc: 'Hard as iron and twice as stubborn.' },
  ash_wisp: { name: 'Ash Wisp', category: 'material', price: 60, desc: 'A curl of warm ash that never quite settles.' },
};

/**
 * Monsters. behavior: hop (jumps toward you), flutter (weaving flyer), charge (winds up, then rushes in a line),
 * ambush (looks like a rock until you come close or hit it), phase (flutter through walls).
 * hp, dmg (contact damage), speed px/s, def (damage taken reduced by), xp, loot [[id, min, max, chance]].
 */
export const MONSTERS = {
  moss_jelly: { name: 'Moss Jelly', tier: 0, behavior: 'hop', hp: 24, dmg: 6, speed: 30, def: 0, xp: 4, loot: [['cave_jelly', 1, 2, 0.8]] },
  dusk_moth: { name: 'Dusk Moth', tier: 0, behavior: 'flutter', hp: 16, dmg: 5, speed: 42, def: 0, xp: 5, loot: [['moth_powder', 1, 1, 0.5]] },
  pebble_crab: { name: 'Pebble Crab', tier: 0, behavior: 'ambush', hp: 32, dmg: 8, speed: 40, def: 1, xp: 7, loot: [['stone_shell', 1, 1, 0.6], ['copper_ore', 1, 2, 0.3]] },
  burrow_beetle: { name: 'Burrow Beetle', tier: 0, behavior: 'charge', hp: 44, dmg: 10, speed: 34, def: 2, xp: 10, minFloor: 10, loot: [['beetle_horn', 1, 1, 0.4]] },
  rime_jelly: { name: 'Rime Jelly', tier: 1, behavior: 'hop', hp: 70, dmg: 14, speed: 34, def: 1, xp: 10, loot: [['cave_jelly', 1, 3, 0.9]] },
  frost_moth: { name: 'Frost Moth', tier: 1, behavior: 'flutter', hp: 45, dmg: 12, speed: 50, def: 0, xp: 11, loot: [['moth_powder', 1, 2, 0.6]] },
  crystal_crab: { name: 'Crystal Crab', tier: 1, behavior: 'ambush', hp: 90, dmg: 16, speed: 44, def: 3, xp: 15, loot: [['stone_shell', 1, 2, 0.6], ['iron_ore', 1, 2, 0.35], ['quartz', 1, 1, 0.2]] },
  shiver_beetle: { name: 'Shiver Beetle', tier: 1, behavior: 'charge', hp: 110, dmg: 18, speed: 38, def: 4, xp: 18, loot: [['beetle_horn', 1, 1, 0.5]] },
  cinder_jelly: { name: 'Cinder Jelly', tier: 2, behavior: 'hop', hp: 140, dmg: 22, speed: 38, def: 2, xp: 18, loot: [['cave_jelly', 2, 3, 0.9], ['coal', 1, 1, 0.3]] },
  ember_moth: { name: 'Ember Moth', tier: 2, behavior: 'flutter', hp: 90, dmg: 20, speed: 56, def: 1, xp: 20, loot: [['moth_powder', 1, 2, 0.6]] },
  magma_crab: { name: 'Magma Crab', tier: 2, behavior: 'ambush', hp: 180, dmg: 26, speed: 46, def: 6, xp: 26, loot: [['stone_shell', 1, 2, 0.6], ['gold_ore', 1, 2, 0.35]] },
  ash_wraith: { name: 'Ash Wraith', tier: 2, behavior: 'phase', hp: 150, dmg: 24, speed: 40, def: 3, xp: 30, minFloor: 50, loot: [['ash_wisp', 1, 1, 0.6]] },
};
/** How many monsters a floor gets (before rest/treasure floors, which get none). */
export const MONSTERS_PER_FLOOR = [4, 8];

/**
 * Weapons. type: sword (wide arc), dagger (quick narrow stab, crits more), hammer (slow, wide, big knockback).
 * dmg [min, max], crit chance, knock px.
 */
export const WEAPON_TYPES = {
  sword: { dur: 0.3, reach: 20, width: 26, crit: 0.04, knock: 22, energy: 0 },
  dagger: { dur: 0.18, reach: 18, width: 12, crit: 0.12, knock: 10, energy: 0 },
  hammer: { dur: 0.5, reach: 22, width: 34, crit: 0.02, knock: 40, energy: 0 },
};
export const WEAPONS = {
  rusty_blade: { name: 'Rusty Blade', type: 'sword', dmg: [6, 10], price: 50, desc: "Marta's old practice blade. It still bites." },
  copper_dirk: { name: 'Copper Dirk', type: 'dagger', dmg: [8, 12], price: 600, desc: 'Short, quick and well balanced.' },
  copper_sword: { name: 'Copper Sword', type: 'sword', dmg: [12, 18], price: 1200, desc: 'Ironroot work: a copper edge on a hickory grip.' },
  oak_cudgel: { name: 'Oak Cudgel', type: 'hammer', dmg: [14, 24], price: 900, desc: 'A knotted oak club. Slow, but it sends things flying.' },
  iron_dirk: { name: 'Iron Dirk', type: 'dagger', dmg: [18, 26], price: 2800, desc: 'A narrow iron blade for quick work.' },
  iron_sword: { name: 'Iron Sword', type: 'sword', dmg: [24, 34], price: 4000, desc: 'Plain, heavy and dependable.' },
  frost_maul: { name: 'Frost Maul', type: 'hammer', dmg: [36, 52], price: 0, desc: 'Found in the Rime Galleries. Cold to the touch.' },
  ridgeguard_saber: { name: 'Ridgeguard Saber', type: 'sword', dmg: [40, 55], price: 0, desc: 'An old guard\'s saber, still keen.' },
  ember_edge: { name: 'Ember Edge', type: 'sword', dmg: [60, 80], price: 0, desc: 'Warm in your hand, glowing faintly at the edge.' },
  deep_maul: { name: 'Deep Maul', type: 'hammer', dmg: [70, 100], price: 0, desc: 'Forged from something heavier than gold.' },
};

/** Boots and rings. Stats: def, speed (multiplier add), crit, light (px radius add), regen (hp per game minute in mines), hp (max health add). */
export const GEAR = {
  leather_boots: { name: 'Leather Boots', slot: 'boots', price: 500, def: 1, desc: 'Sturdy boots for rough ground. +1 defence.' },
  ridge_boots: { name: 'Ridge Boots', slot: 'boots', price: 1500, def: 2, speed: 0.05, desc: '+2 defence, a little quicker on your feet.' },
  frost_boots: { name: 'Frost Boots', slot: 'boots', price: 0, def: 3, speed: 0.05, desc: '+3 defence. Found in the Rime Galleries.' },
  ember_boots: { name: 'Ember Boots', slot: 'boots', price: 0, def: 4, speed: 0.1, desc: '+4 defence, much quicker. Found in the Ember Depths.' },
  glow_ring: { name: 'Glow Ring', slot: 'ring', price: 800, light: 40, desc: 'A soft light follows you underground.' },
  vigor_ring: { name: 'Vigor Ring', slot: 'ring', price: 1500, hp: 20, desc: '+20 maximum health.' },
  guard_ring: { name: 'Guard Ring', slot: 'ring', price: 1200, def: 2, desc: '+2 defence.' },
  striker_ring: { name: 'Striker Ring', slot: 'ring', price: 0, crit: 0.1, desc: 'Critical hits 10% more often.' },
  mender_ring: { name: 'Mender Ring', slot: 'ring', price: 0, regen: 0.5, desc: 'Slowly mends you while you explore the mines.' },
  prospector_ring: { name: 'Prospector Ring', slot: 'ring', price: 0, ore: 0.15, desc: 'Rocks give ore and gems more often.' },
};

Object.assign(GEAR, DEEP_GEAR);

/** What the treasure chest on every 10th floor holds (the first time you open it). */
export const TREASURE = {
  10: [['copper_sword', 1], ['leather_boots', 1]],
  20: [['striker_ring', 1], ['iron_ore', 15]],
  30: [['frost_maul', 1], ['frost_boots', 1]],
  40: [['mender_ring', 1], ['gold_ore', 10]],
  50: [['ridgeguard_saber', 1], ['prospector_ring', 1], ['ember_boots', 1]],
  60: [['ember_edge', 1], ['deep_maul', 1], ['ruby', 3]],
};

/** Smelting kiln: 5 ore + 1 coal → 1 bar. minutes of game time. */
export const SMELT = {
  copper_ore: { bar: 'copper_bar', need: 5, coal: 1, minutes: 30 },
  iron_ore: { bar: 'iron_bar', need: 5, coal: 1, minutes: 120 },
  gold_ore: { bar: 'gold_bar', need: 5, coal: 1, minutes: 240 },
};

/** Marta's tool upgrades (Ironroot Smithy). tier 1 copper, 2 iron, 3 gold. Takes UPGRADE_DAYS. */
export const UPGRADE_TOOLS = ['hoe', 'watering_can', 'axe', 'pickaxe'];
export const TOOL_TIERS = [
  null,
  { name: 'Copper', bar: 'copper_bar', bars: 5, price: 2000, capacity: 55 },
  { name: 'Iron', bar: 'iron_bar', bars: 5, price: 5000, capacity: 70 },
  { name: 'Gold', bar: 'gold_bar', bars: 5, price: 10000, capacity: 85 },
];
export const UPGRADE_DAYS = 2;
export const upgradedId = (tool, tier) => (tier ? `${['', 'copper', 'iron', 'gold'][tier]}_${tool}` : tool);

/** Health. */
export const BASE_HEALTH = 100;
export const HURT_INVULN = 1.0; // seconds after a hit
export const KNOCKBACK = 26; // px the player is pushed when hit
/** Waking up after collapsing in the mines: Dr. Ines's bill. */
export const CLINIC_FEE = 200;
export const COLLAPSE_HOURS = 2;
