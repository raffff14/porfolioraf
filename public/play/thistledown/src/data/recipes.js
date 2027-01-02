// Crafting recipes. Pure data. `unlock`: 'start' or a future condition string (e.g. 'farming:2').
export const RECIPES = [
  { id: 'chest', result: 'chest', qty: 1, ingredients: [['wood', 50]], unlock: 'start' },
  { id: 'wood_fence', result: 'wood_fence', qty: 1, ingredients: [['wood', 2]], unlock: 'start' },
  { id: 'stone_path', result: 'stone_path', qty: 1, ingredients: [['stone', 1]], unlock: 'start' },
  { id: 'torch', result: 'torch', qty: 1, ingredients: [['wood', 1], ['sap', 2]], unlock: 'start' },
  { id: 'scarecrow', result: 'scarecrow', qty: 1, ingredients: [['wood', 50], ['coal', 1], ['fiber', 20]], unlock: 'start' },
  { id: 'basic_fertilizer', result: 'basic_fertilizer', qty: 1, ingredients: [['sap', 2]], unlock: 'start' },
  { id: 'quality_fertilizer', result: 'quality_fertilizer', qty: 2, ingredients: [['sap', 2], ['fiber', 5], ['clay', 1]], unlock: 'start' },
  { id: 'conveyor', result: 'conveyor', qty: 4, ingredients: [['copper_bar', 1], ['wood', 10]], unlock: 'start' },
  // T7: blueprints unlocked by research (World.applyResearch adds them to knownRecipes)
  { id: 'conveyor_batch', result: 'conveyor', qty: 8, ingredients: [['copper_bar', 1], ['wood', 10]], unlock: 'research' },
  { id: 'repair_kit', result: 'repair_kit', qty: 1, ingredients: [['copper_bar', 1], ['fiber', 10], ['sap', 5]], unlock: 'research' },
  { id: 'robot_crate', result: 'robot_crate', qty: 1, ingredients: [['wood', 30], ['copper_bar', 1]], unlock: 'research' },
  { id: 'soil_sensor', result: 'soil_sensor', qty: 1, ingredients: [['copper_bar', 1], ['stone', 5]], unlock: 'research' },
  { id: 'motion_sensor', result: 'motion_sensor', qty: 1, ingredients: [['copper_bar', 1], ['clay', 1]], unlock: 'research' },
  { id: 'smelting_kiln', result: 'smelting_kiln', qty: 1, ingredients: [['stone', 30], ['clay', 5]], unlock: 'start' }, // M5
  { id: 'herbal_salve', result: 'herbal_salve', qty: 2, ingredients: [['fiber', 6], ['sap', 2], ['cave_jelly', 1]], unlock: 'skill' },
  { id: 'iron_salve', result: 'iron_salve', qty: 1, ingredients: [['herbal_salve', 2], ['beetle_horn', 1]], unlock: 'skill' },
  { id: 'mine_torch_pack', result: 'torch', qty: 8, ingredients: [['wood', 4], ['coal', 1], ['cave_jelly', 1]], unlock: 'skill' },
  { id: 'bait', result: 'bait', qty: 5, ingredients: [['fiber', 5], ['sap', 1]], unlock: 'start' }, // M4
  { id: 'sprinkler', result: 'sprinkler', qty: 1, ingredients: [['copper_bar', 1], ['stone', 10]], unlock: 'start' },
  { id: 'lantern_oil', result: 'lantern_oil', qty: 1, ingredients: [['sunflower', 1], ['pine_cone', 1]], unlock: 'story' }, // M6: from the keepers' last journal page
  { id: 'lantern_wick', result: 'lantern_wick', qty: 2, ingredients: [['fiber', 5], ['sap', 1]], unlock: 'story' },
];
// Phase 1: traditional artisan crafts (data/artisan.js). The jar is known from the start; the others come with
// Farming levels (data/skills.js SKILL_RECIPES.farming).
import { CRAFTS, CRAFT_UNLOCK } from './artisan.js';
for (const [id, c] of Object.entries(CRAFTS)) RECIPES.push({ id, result: id, qty: 1, ingredients: c.recipe, unlock: CRAFT_UNLOCK[id] === 'start' ? 'start' : 'skill' });
// Glimmer Dell: learned the first time you fell an ancient stump for its heartwood (World.coast / coastWorld.js).
RECIPES.push(
  { id: 'heartwood_bench', result: 'heartwood_bench', qty: 1, ingredients: [['heartwood', 3], ['hardwood', 5]], unlock: 'dell' },
  { id: 'tide_chime', result: 'tide_chime', qty: 1, ingredients: [['heartwood', 1], ['sea_glass', 3], ['glimmer_scale', 1]], unlock: 'dell' },
);

// Phase 3 mines: learned by going deeper (World.learnDeepRecipes); most are made from monster drops.
import { DEEP_RECIPES } from './deep.js';
RECIPES.push(...DEEP_RECIPES);

// Phase 3: the incubator for the coop (data/pasture.js).
import { INCUBATOR } from './pasture.js';
RECIPES.push({ id: 'incubator', result: 'incubator', qty: 1, ingredients: INCUBATOR.recipe, unlock: 'start' });

export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
