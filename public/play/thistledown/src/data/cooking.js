// M4 cooking at the farmhouse stove, plus buffs and recipe letters. Pure data.
// Ingredients are item ids or tags: any_fish, any_mushroom, any_berry, any_egg, any_milk.
// Buffs last `minutes` of game time: speed (+20% walking), fishing (wider safe band in the reel fight).

export const BUFFS = {
  speed: { name: 'Light-footed', desc: 'You walk 20% faster.' },
  fishing: { name: 'Steady Hands', desc: 'Reeling is easier: the safe band is wider.' },
};

export const DISHES = {
  fried_egg: { name: 'Fried Egg', energy: 50, price: 70, ingredients: [['any_egg', 1]], learn: 'start' },
  grilled_fish: { name: 'Grilled Fish', energy: 70, price: 110, ingredients: [['any_fish', 1]], learn: 'start' },
  baked_pumpkin: { name: 'Baked Pumpkin', energy: 120, price: 380, ingredients: [['pumpkin', 1]], learn: 'start' },
  rosehip_tea: { name: 'Rosehip Tea', energy: 30, price: 100, ingredients: [['rosehip', 2]], buff: { speed: 180 }, learn: 'start' },
  omelette: { name: 'Omelette', energy: 90, price: 190, ingredients: [['any_egg', 1], ['any_milk', 1]], learn: 'june' },
  forest_soup: { name: 'Forest Mushroom Soup', energy: 110, price: 300, ingredients: [['any_mushroom', 2], ['wild_leek', 1]], learn: 'june' },
  berry_crumble: { name: 'Berry Crumble', energy: 100, price: 240, ingredients: [['any_berry', 3], ['any_egg', 1]], learn: 'june' },
  leek_potato_soup: { name: 'Leek & Potato Soup', energy: 110, price: 260, ingredients: [['wild_leek', 1], ['potato', 1], ['any_milk', 1]], learn: 'merrit' },
  corn_chowder: { name: 'Corn Chowder', energy: 120, price: 260, ingredients: [['corn', 1], ['potato', 1], ['any_milk', 1]], learn: 'merrit' },
  herb_trout: { name: 'Herb-baked Trout', energy: 130, price: 320, ingredients: [['brook_trout', 1], ['wild_leek', 1]], buff: { fishing: 240 }, learn: 'corwin' },
  fish_stew: { name: 'Fisherman\'s Stew', energy: 150, price: 360, ingredients: [['any_fish', 2], ['potato', 1], ['tomato', 1]], buff: { fishing: 180 }, learn: 'corwin' },
  hazelnut_cake: { name: 'Hazelnut Cake', energy: 140, price: 420, ingredients: [['hazelnut', 2], ['any_egg', 1], ['any_milk', 1]], buff: { speed: 240 }, learn: 'odile' },
  kale_salad: { name: 'Winter Salad', energy: 90, price: 260, ingredients: [['winter_kale', 1], ['crab_apple', 1]], learn: 'odile' },
  elderflower_cordial: { name: 'Elderflower Cordial', energy: 40, price: 150, ingredients: [['elderflower', 3]], buff: { speed: 120 }, learn: 'start' },
};

/**
 * Letters that arrive one morning when `offer` holds (no goal; they just give things).
 * offer: 'day:N' (day index >= N) | 'hearts:npc:N'. gifts: items; recipes: dish ids.
 */
export const LETTERS = {
  corwin_rod: {
    from: 'corwin', offer: 'day:2',
    lines: ["Saw you walk past the pond with no rod. That won't do. Here's my old bamboo one - it's caught more fish than I've had hot dinners. Reel gently: keep the line tight but never let it sing. - Corwin"],
    gifts: [['fishing_rod', 1], ['bait', 10]],
  },
  marta_blade: { // M5
    from: 'marta', offer: 'day:5',
    lines: ["The old mine up on Greystone Ridge is open again - take the north road out of the square. Things live down there now, so here's my old practice blade and a couple of salves. Bring me copper and I'll make your tools worth carrying. - Marta"],
    gifts: [['rusty_blade', 1], ['herbal_salve', 3]],
  },
  hazel_buildings: {
    from: 'hazel', offer: 'day:4',
    lines: ["Thinking of keeping animals? My crew can raise a coop or a barn on your land in two days. Come by the workshop counter. Theo's farm in Hollowbrook sells the animals - Odile takes the orders. - Hazel"],
    gifts: [],
  },
  june_recipes: {
    from: 'june', offer: 'hearts:june:2',
    lines: ["You keep asking what's in the soup. Fine! Three of my recipes. Don't tell Dad I gave away the crumble. - June"],
    recipes: ['omelette', 'forest_soup', 'berry_crumble'],
  },
  merrit_recipes: {
    from: 'merrit', offer: 'hearts:merrit:3',
    lines: ["Two Kettle favourites for a regular. They're better with your own milk. - Merrit"],
    recipes: ['leek_potato_soup', 'corn_chowder'],
  },
  corwin_recipes: {
    from: 'corwin', offer: 'hearts:corwin:2',
    lines: ["My grandmother's ways with fish. The trout one sharpens your hands for the rod, I swear by it. - Corwin"],
    recipes: ['herb_trout', 'fish_stew'],
  },
  odile_recipes: {
    from: 'odile', offer: 'hearts:odile:2',
    lines: ["Two recipes from the council cookbook - every clerk since 1890 has added one. Now you're in it too. - Odile"],
    recipes: ['hazelnut_cake', 'kale_salad'],
  },
};

export const INGREDIENT_TAGS = {
  any_fish: { label: 'Any fish' },
  any_mushroom: { label: 'Any mushroom' },
  any_berry: { label: 'Any berry' },
  any_egg: { label: 'Any egg' },
  any_milk: { label: 'Any milk' },
};
