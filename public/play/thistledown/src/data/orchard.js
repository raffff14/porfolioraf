// Phase 3 crops: fruit trees, crows and crosses. Pure data (no imports, so items.js, artisan.js and industry.js can
// all read it). Rules: systems/Orchard.js and systems/Crows.js; World side: world/orchardWorld.js.

// ---- fruit trees --------------------------------------------------------------------------------------------
// One object type ('fruit_tree'); the kind, age and hanging fruit live on the placed object's data.
// The id is also the fruit's item id; the sapling is `${id}_sapling`. A sapling costs about 28 fruits, so it pays for
// itself in one full fruiting season, after 28 days of growing.
export const TREE_DAYS = 28;
/** Age (days) at which each of the 4 visible sizes starts. The last one is the grown, fruiting tree. */
export const TREE_SIZES = [0, 9, 19, TREE_DAYS];
export const TREE_MAX_FRUIT = 3;
/** Axe strikes (basic axe) and wood for each size. */
export const TREE_HP = [1, 2, 4, 8];
export const TREE_WOOD = [1, 2, 5, 12];

export const FRUIT_TREES = {
  blush_cherry: { name: 'Blush Cherry', season: 'spring', price: 55, sapling: 1500, color: '#e0506a', leaf: ['#2f6a34', '#3f8240', '#54994c', '#72b45c', '#9ccf78'], blossom: ['#f7b6c8', '#fde2ea'], desc: 'Pink-cheeked and gone in two bites. Mind the stone.' },
  honey_loquat: { name: 'Honey Loquat', season: 'spring', price: 70, sapling: 1950, color: '#f0b03a', leaf: ['#25563a', '#2f6e46', '#418654', '#5da064', '#86bd7c'], blossom: ['#f6efd8', '#ffffff'], desc: 'A golden spring fruit that tastes of honey and lemon.' },
  dapple_plum: { name: 'Dapple Plum', season: 'summer', price: 65, sapling: 1800, color: '#7a4a9c', leaf: ['#2c5a34', '#3a723c', '#4f8a48', '#6ca45a', '#92c078'], blossom: ['#f4f0fa', '#ffffff'], desc: 'Dusky purple, freckled with gold. Best eaten leaning forward.' },
  sunset_nectarine: { name: 'Sunset Nectarine', season: 'summer', price: 90, sapling: 2500, color: '#f0743a', leaf: ['#33662e', '#458038', '#5c9844', '#7ab256', '#a2cc74'], blossom: ['#f29ab0', '#fbd0da'], desc: 'Half gold, half red, like the sky over the pond in high summer.' },
  russet_pear: { name: 'Russet Pear', season: 'fall', price: 75, sapling: 2100, color: '#b8923e', leaf: ['#3a6430', '#4c7e3a', '#649646', '#82b058', '#aaca78'], blossom: ['#fbf8ee', '#ffffff'], desc: 'Rough brown skin, butter inside.' },
  coppercoat_apple: { name: 'Coppercoat Apple', season: 'fall', price: 80, sapling: 2200, color: '#c4502e', leaf: ['#2a5e32', '#38763c', '#4c8e48', '#68a65a', '#90c278'], blossom: ['#fbdce4', '#ffffff'], desc: 'A crisp old valley apple with a coppery blush.' },
};
export const saplingId = (kind) => `${kind}_sapling`;

// ---- crows ---------------------------------------------------------------------------------------------------
export const CROWS = {
  reach: 8, // a scarecrow guards this many tiles every way (a square)
  minCrops: 15, // crows only bother with a farm that has more growing crops than this
  perCrops: 12, // at most one crop eaten per this many unguarded ones
  maxPerNight: 4,
  chance: 0.25, // chance that each of those crows finds its supper
  graceDays: 14, // the first days of a new game are always quiet
  visitors: 2, // crows sitting on the field the morning after
  leaveAt: 12 * 60, // they are gone by noon
};

// ---- crosses -------------------------------------------------------------------------------------------------
// Two ready crops side by side overnight may cross: one of them becomes the cross (the plant keeps its own crop id and
// gains `cross`), good for one harvest. A regrowing plant goes back to its own kind afterwards. No seeds.
// price = CROSS_MULT x the better parent (items.js). art: how gfx/crops.js draws it (shape and produce style + colours).
export const CROSS_CHANCE = 0.03;
export const CROSS_LUCK = 0.2; // the chance moves by this share per point of the day's luck score (-2..2)
export const CROSS_MULT = 3;
export const CROSSES = {
  blushroot: { name: 'Blushroot', parents: ['radish', 'potato'], energy: 70, art: { shape: 'root', as: 'potato', leaf: '#8a9a4a', color: '#ee86a4' }, desc: 'A rosy tuber with a peppery bite. Half radish, half potato, all its own idea.' },
  emberfruit: { name: 'Emberfruit', parents: ['tomato', 'hot_pepper'], energy: 60, art: { shape: 'vine', as: 'tomato', leaf: '#3f7a46', color: '#ff8a1e' }, desc: 'Glossy orange and warm to the touch. Sweet first, then not.' },
  duskmelon: { name: 'Duskmelon', parents: ['melon', 'blueberry'], energy: 120, art: { shape: 'fruit', as: 'melon', leaf: '#3f7f6a', color: '#6a5ac0' }, desc: 'A twilight-blue melon that smells of berries.' },
  suncob: { name: 'Suncob', parents: ['corn', 'sunflower'], energy: 60, art: { shape: 'stalk', as: 'corn', leaf: '#7aa03a', color: '#ffa62a' }, desc: 'A cob that turns to follow the sun. The kernels taste toasted already.' },
  velvet_gourd: { name: 'Velvet Gourd', parents: ['pumpkin', 'eggplant'], energy: 0, art: { shape: 'fruit', as: 'pumpkin', leaf: '#4a7a54', color: '#8e449e' }, desc: 'A deep purple gourd, soft as a cat to stroke. Too handsome to eat.' },
  frostlace_kale: { name: 'Frostlace Kale', parents: ['frostpea', 'winter_kale'], energy: 100, art: { shape: 'leafy', as: 'winter_kale', leaf: '#3f6a8a', color: '#b8e4f4' }, desc: 'Pale blue leaves edged like lace. It chimes a little when it is cold.' },
};
