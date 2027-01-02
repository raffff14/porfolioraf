// M4 animals, their buildings, foraging and the farm-animal products. Pure data.
// Buildings are ordered from Hazel's carpenter counter and built by her crew in 2 days.
// Animals are ordered from the Hollowbrook Livestock catalogue (Theo's farm) at the general store; they arrive next morning.

export const BUILDINGS = {
  coop: { name: 'Coop', price: 5000, fw: 6, fh: 4, door: 3, days: 2, capacity: 6, houses: ['chicken', 'duck'], interior: 'coop', desc: 'A raised wooden coop with nest boxes and a feeding trough. Holds 6 birds.' },
  barn: { name: 'Barn', price: 9000, fw: 8, fh: 5, door: 4, days: 2, capacity: 6, houses: ['cow', 'goat', 'sheep'], interior: 'barn', desc: 'A timber barn with stalls and a long hay trough. Holds 6 animals.' },
};

// produce: item; every: days between products; tool: null (laid in the nest box), 'milk_pail' or 'shears'
export const ANIMALS = {
  chicken: { name: 'Chicken', building: 'coop', price: 800, grow: 3, produce: 'egg', every: 1, tool: null, sound: 'cluck' },
  duck: { name: 'Duck', building: 'coop', price: 1200, grow: 4, produce: 'duck_egg', every: 2, tool: null, sound: 'quack' },
  cow: { name: 'Cow', building: 'barn', price: 1500, grow: 5, produce: 'milk', every: 1, tool: 'milk_pail', sound: 'moo' },
  goat: { name: 'Goat', building: 'barn', price: 2000, grow: 5, produce: 'goat_milk', every: 2, tool: 'milk_pail', sound: 'bleat' },
  sheep: { name: 'Sheep', building: 'barn', price: 2500, grow: 4, produce: 'wool', every: 3, tool: 'shears', sound: 'baa' },
};

export const ANIMAL_PRODUCTS = {
  egg: { name: 'Egg', price: 50, edible: 15, desc: 'A brown egg, still warm.' },
  duck_egg: { name: 'Duck Egg', price: 95, edible: 20, desc: 'Big, pale blue-green and rich.' },
  milk: { name: 'Milk', price: 110, edible: 25, desc: 'Fresh cow milk.' },
  goat_milk: { name: 'Goat Milk', price: 180, edible: 25, desc: 'Creamy goat milk.' },
  wool: { name: 'Wool', price: 260, desc: 'A soft fleece, ready to be spun.' },
  hay: { name: 'Hay', price: 10, desc: 'Dried grass. Animals eat one a day from the trough.' },
};

export const FRIENDSHIP = { max: 1000, pet: 15, fed: 5, grazed: 4, hungry: -25, ignored: -6, outsideRainPenalty: 0 };
/** Product quality from friendship (0 normal, 1 silver, 2 gold). */
export function productQuality(friendship) {
  return friendship >= 800 ? 2 : friendship >= 450 ? 1 : 0;
}

export const LIVESTOCK_PRICES = { chicken: 800, duck: 1200, cow: 1500, goat: 2000, sheep: 2500, hay: 20, milk_pail: 500, shears: 500 };

// ---- foraging -------------------------------------------------------------------------
export const FORAGE = {
  wild_leek: { name: 'Wild Leek', seasons: ['spring'], price: 40, energy: 20, desc: 'A thin, garlicky leek from the forest floor.' },
  fiddlehead: { name: 'Fiddlehead', seasons: ['spring'], price: 50, energy: 20, desc: 'A curled young fern. Good sauteed.' },
  morel: { name: 'Morel', seasons: ['spring'], price: 120, energy: 30, mushroom: true, desc: 'A honeycombed spring mushroom.' },
  wild_raspberry: { name: 'Wild Raspberry', seasons: ['summer'], price: 30, energy: 15, berry: true, desc: 'Small, sharp and sweet.' },
  chanterelle: { name: 'Chanterelle', seasons: ['summer', 'fall'], price: 110, energy: 30, mushroom: true, desc: 'A golden mushroom that smells faintly of apricot.' },
  elderflower: { name: 'Elderflower', seasons: ['summer'], price: 45, energy: 10, desc: 'Creamy flower heads for cordial.' },
  hazelnut: { name: 'Hazelnut', seasons: ['fall'], price: 60, energy: 15, desc: 'Crack it on a stone.' },
  porcini: { name: 'Porcini', seasons: ['fall'], price: 130, energy: 35, mushroom: true, desc: 'A fat, nutty mushroom.' },
  crab_apple: { name: 'Crab Apple', seasons: ['fall'], price: 35, energy: 10, desc: 'Too sour to eat, perfect for cooking.' },
  rosehip: { name: 'Rosehip', seasons: ['winter'], price: 40, energy: 10, berry: true, desc: 'Bright red and full of vitamins.' },
  winter_cress: { name: 'Winter Cress', seasons: ['winter'], price: 45, energy: 15, desc: 'Peppery greens that shrug off the frost.' },
  pine_cone: { name: 'Pine Cone', seasons: ['winter', 'fall'], price: 25, desc: 'Burns well. Crafters like them too.' },
};
export const FORAGE_PER_DAY = { hearthwood: 6, farm: 2 };
