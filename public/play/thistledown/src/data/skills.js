// M5 skills: five skills that level up from doing the work. Each level adds a small, fixed perk (no branching
// professions). XP table and perks are Thistledown's own.

export const XP_TABLE = [80, 250, 550, 1000, 1700, 2700, 4000, 5800, 8200, 11500]; // total XP for levels 1..10
export const MAX_LEVEL = 10;

export const SKILLS = {
  farming: { name: 'Farming', perLevel: '+2% better-quality harvests', perks: { 5: 'Hoe and watering can cost 1 less energy', 10: 'Crops sell for 10% more' } },
  foraging: { name: 'Foraging', perLevel: '+4% chance of a double find', perks: { 5: 'Axe costs 1 less energy', 10: 'Trees always drop hardwood' } },
  fishing: { name: 'Fishing', perLevel: 'A slightly wider reel band', perks: { 5: 'Fish bite 20% sooner', 10: 'Bigger fish' } },
  mining: { name: 'Mining', perLevel: '+3% chance of extra ore', perks: { 5: 'Pickaxe costs 1 less energy', 10: 'Ore nodes give 1 more ore' } },
  combat: { name: 'Combat', perLevel: '+5 maximum health', perks: { 5: '+5% critical hits', 10: '+15% weapon damage' } },
};

/** Recipes learned at skill levels. */
export const SKILL_RECIPES = {
  combat: { 1: ['herbal_salve'], 4: ['iron_salve'] },
  mining: { 2: ['mine_torch_pack'] },
  farming: { 1: ['whisking_crock'], 2: ['cheese_press'], 3: ['spinning_wheel'] }, // Phase 1 artisan crafts (data/artisan.js CRAFT_UNLOCK)
};

/** XP for actions. */
export const XP = {
  harvest: (price) => Math.max(2, Math.round(price / 10)),
  forage: 7,
  chop: 6, // a felled tree
  stump: 3,
  fish: (difficulty, perfect) => 6 + difficulty * 4 + (perfect ? 6 : 0),
  rock: 1,
};

export function levelFor(xp) {
  let lv = 0;
  while (lv < MAX_LEVEL && xp >= XP_TABLE[lv]) lv++;
  return lv;
}

/** Combined numeric effects of skill levels. levels: { farming, foraging, fishing, mining, combat } */
export function skillMods(levels = {}) {
  const lv = (k) => levels[k] || 0;
  return {
    qualityBonus: 0.02 * lv('farming'),
    soilEnergy: lv('farming') >= 5 ? 1 : 0,
    cropPriceMult: lv('farming') >= 10 ? 1.1 : 1,
    doubleForage: 0.04 * lv('foraging'),
    axeEnergy: lv('foraging') >= 5 ? 1 : 0,
    treeHardwood: lv('foraging') >= 10,
    fishBand: 0.006 * lv('fishing'),
    biteMult: lv('fishing') >= 5 ? 0.8 : 1,
    fishSize: lv('fishing') >= 10 ? 1.15 : 1,
    extraOre: 0.03 * lv('mining'),
    pickEnergy: lv('mining') >= 5 ? 1 : 0,
    nodeBonus: lv('mining') >= 10 ? 1 : 0,
    maxHealth: 5 * lv('combat'),
    crit: lv('combat') >= 5 ? 0.05 : 0,
    damageMult: lv('combat') >= 10 ? 1.15 : 1,
  };
}
