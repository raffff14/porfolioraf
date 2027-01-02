// Phase 1: traditional artisan crafts. Four hand-worked placeables that need no power: the Preserves Jar,
// the Cheese Press, the Whisking Crock and the Spinning Wheel. Each holds one input and, after a while of game
// time (World.absMinutes), gives one finished good of the same quality. Pure data.
// The powered Ironwheel machines (data/industry.js) stay the faster, automated upgrade: per hour of work these
// earn well below them (tools/economy.mjs target 3 checks it), but always clearly above the raw input.
// Item prices are set in items.js from the input's price x mult.
import { CROPS } from './crops.js';
import { FRUIT_TREES } from './orchard.js'; // Phase 3: tree fruit makes preserves too

/** The crafts (placeable object types). minutes = game minutes from loading to ready. */
export const CRAFTS = {
  preserves_jar: {
    name: 'Preserves Jar', short: 'Jar', minutes: 2 * 1440, verb: 'Preserving',
    takes: 'a fruit or a vegetable',
    desc: 'A big stoneware jar with a cloth cover. Seal one fruit or vegetable inside: in about two days it is fruit preserves or pickles.',
    recipe: [['wood', 20], ['stone', 10], ['fiber', 10]],
  },
  cheese_press: {
    name: 'Cheese Press', short: 'Press', minutes: 1440, verb: 'Pressing',
    takes: 'milk or goat milk',
    desc: 'An oak frame and a screw. Pour in milk and leave it about a day to press a cheese.',
    recipe: [['wood', 40], ['stone', 10], ['copper_bar', 1]],
  },
  whisking_crock: {
    name: 'Whisking Crock', short: 'Crock', minutes: 180, verb: 'Whisking',
    takes: 'an egg or a duck egg',
    desc: 'A glazed crock with a wooden paddle. Crack in an egg and it whisks up a jar of egg mayo in a few hours.',
    recipe: [['stone', 10], ['clay', 2], ['wood', 5]],
  },
  spinning_wheel: {
    name: 'Spinning Wheel', short: 'Wheel', minutes: 720, verb: 'Spinning',
    takes: 'a fleece of wool',
    desc: 'A treadle wheel. Card a fleece of wool onto it and it spins a skein of yarn in about half a day.',
    recipe: [['wood', 50], ['fiber', 30], ['stone', 5]],
  },
};

/** How a craft is learned: 'start', or a farming level (data/skills.js SKILL_RECIPES.farming). */
export const CRAFT_UNLOCK = { preserves_jar: 'start', whisking_crock: 1, cheese_press: 2, spinning_wheel: 3 };

/** Crops that become sweet preserves; every other crop is pickled. Sunflowers are pressed for seed instead. */
export const FRUIT_CROPS = new Set(['strawberry', 'melon', 'blueberry', 'cranberry']);
const NOT_PRESERVED = new Set(['sunflower']);

/** Value of a good per input, by kind (below the juice press's 2.25 and the dehydrator's 2.5 per crop). */
export const CRAFT_MULT = { preserves: 2, pickles: 2, cheese: 1.9, mayo: 1.8, yarn: 1.7 };

/**
 * Finished goods: id -> { from: input item id, craft, kind, name, mult, energy (0 = not edible), color }.
 * Per-crop ids are generated, like ARTISAN in data/industry.js.
 */
export const ARTISAN_GOODS = {};
for (const [id, c] of Object.entries(CROPS)) {
  if (NOT_PRESERVED.has(id)) continue;
  const fruit = FRUIT_CROPS.has(id);
  ARTISAN_GOODS[fruit ? `preserves_${id}` : `pickled_${id}`] = {
    from: c.produce, craft: 'preserves_jar', kind: fruit ? 'preserves' : 'pickles',
    name: fruit ? `${c.name} Preserves` : `Pickled ${c.name}`,
    mult: CRAFT_MULT[fruit ? 'preserves' : 'pickles'], energy: fruit ? 40 : 35, color: (fruit && c.flesh) || c.color, // melon: the flesh, not the rind
  };
}
for (const [id, t] of Object.entries(FRUIT_TREES)) {
  ARTISAN_GOODS[`preserves_${id}`] = { from: id, craft: 'preserves_jar', kind: 'preserves', name: `${t.name} Preserves`, mult: CRAFT_MULT.preserves, energy: 40, color: t.color };
}
Object.assign(ARTISAN_GOODS, {
  farmhouse_cheese: { from: 'milk', craft: 'cheese_press', kind: 'cheese', name: 'Farmhouse Cheese', mult: CRAFT_MULT.cheese, energy: 60, color: '#f2c84a' },
  goat_cheese: { from: 'goat_milk', craft: 'cheese_press', kind: 'cheese', name: 'Goat Cheese', mult: CRAFT_MULT.cheese, energy: 70, color: '#f4f0e2' },
  egg_mayo: { from: 'egg', craft: 'whisking_crock', kind: 'mayo', name: 'Jar of Egg Mayo', mult: CRAFT_MULT.mayo, energy: 40, color: '#f6e6a0' },
  duck_egg_mayo: { from: 'duck_egg', craft: 'whisking_crock', kind: 'mayo', name: 'Jar of Duck Egg Mayo', mult: CRAFT_MULT.mayo, energy: 50, color: '#e4ecc0' },
  yarn: { from: 'wool', craft: 'spinning_wheel', kind: 'yarn', name: 'Skein of Yarn', mult: CRAFT_MULT.yarn, energy: 0, color: '#f0e8dc' },
});

/** What a craft makes from an input item id, or null. → { out, minutes } */
export function craftRecipe(craft, itemId) {
  if (!CRAFTS[craft] || !itemId) return null;
  for (const [out, g] of Object.entries(ARTISAN_GOODS)) if (g.craft === craft && g.from === itemId) return { out, minutes: CRAFTS[craft].minutes };
  return null;
}

/** Item description for a good. */
export function goodDesc(g) {
  switch (g.kind) {
    case 'preserves': return `Sweet ${g.name.replace(/ Preserves$/, '').toLowerCase()} preserves, slow-set in a stoneware jar.`;
    case 'pickles': return `Crisp ${g.name.replace(/^Pickled /, '').toLowerCase()} in spiced brine. Keeps all winter.`;
    case 'cheese': return g.from === 'goat_milk' ? 'A tangy little round of goat cheese.' : 'A firm, nutty wheel pressed on your own farm.';
    case 'mayo': return g.from === 'duck_egg' ? 'Rich, pale and very smooth.' : 'Thick and golden. Good on everything.';
    case 'yarn': return 'Soft, even yarn spun from your own fleece. Knitters will want it.';
    default: return 'Made by hand on your farm.';
  }
}
