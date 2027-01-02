// M3 villagers: who they are, how they look, what they like, and where they go each day. Pure data.
// Shape and movement rules: docs/M3_NPC_CONTRACTS.md. Schedules are checked against the real maps by
// tests/npcs-data.test.js (walkable, reachable at 2 tiles per game minute, no two villagers on one tile).

const T = (hm) => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};
/** One schedule stop. At `time` the villager sets off from the previous stop toward this one. */
const at = (time, map, x, y, dir = 'down', extra = {}) => ({ time: T(time), map, x, y, dir, ...extra });
const OFF = { offstage: true };
const COUNTER = { counter: true };
const WORK = { anim: 'work' };
const SIT = { anim: 'sit' };
const READ = { anim: 'read' };
const FISH = { anim: 'fish' };

// Homes (offstage tiles). Cottage residents use the door spawn of their locked cottage.
const HOME = {
  odile: ['store', 14, 3], bram: ['store', 14, 4], pip: ['store', 14, 5],
  marta: ['smithy', 1, 3], tobin: ['smithy', 1, 4], agnes: ['smithy', 12, 3],
  hazel: ['carpenter', 12, 3], rowan: ['carpenter', 12, 4], maple: ['carpenter', 1, 3],
  ines: ['clinic', 10, 3], calla: ['clinic', 10, 4],
  merrit: ['tavern', 16, 2], june: ['tavern', 15, 2], lio: ['tavern', 11, 2], sorrel: ['tavern', 12, 2],
  aldous: ['village', 8, 40], rosalind: ['village', 8, 40], // Thistle Cottage
  wren: ['village', 49, 16], // Ochre Cottage
  corwin: ['village', 51, 42], nell: ['village', 51, 42], // Stone House
  fennick: ['village', 69, 26], theo: ['village', 70, 27], dessa: ['village', 69, 29], ambrose: ['village', 70, 28], // east road
};
const home = (id, time = '6:00') => at(time, ...HOME[id], 'up', OFF);

// ---------------------------------------------------------------------------------------------
export const NPCS = {
  // ---- Fernsby General Store ----------------------------------------------------------------
  odile: {
    name: 'Odile Fernsby',
    short: 'Odile',
    role: 'Runs the general store',
    age: 'adult',
    personality: 'Brisk and kind; notices everything and remembers it all, especially who owes her a library book.',
    family: ['bram', 'pip'],
    birthday: { season: 'fall', day: 5 },
    keeper: 'general_store',
    look: {
      skin: '#d9a27a', hair: '#3a2a1e', hairStyle: 'bun', eyes: '#4a3424',
      shirt: '#f0e6d2', outfit: 'apron', accent: '#3f7a5a', pants: '#5a4a3c', shoes: '#4a3022', hat: null,
      glasses: true, build: 'adult',
    },
    gifts: {
      loves: ['strawberry', 'honey_cake', 'berry_tart', 'preserves_strawberry'],
      likes: ['cabbage', 'green_bean', 'herb_tea', 'chest', 'blueberry'],
      dislikes: ['clay', 'sap', 'coal'],
      hates: ['fiber'],
    },
    schedule: {
      default: [
        home('odile'),
        at('8:00', 'store', 10, 3, 'up', WORK), // stocking the shelves
        at('8:50', 'store', 3, 4, 'down', COUNTER),
        at('17:10', 'village', 35, 22, 'down'),
        at('18:30', 'tavern', 13, 7, 'up'),
        home('odile', '20:30'),
      ],
      Wed: [
        home('odile'),
        at('9:30', 'village', 12, 41, 'left'), // gossip over Rosalind's garden wall
        at('12:00', 'tavern', 13, 7, 'up'),
        at('14:00', 'village', 35, 22, 'down'),
        at('16:30', 'store', 10, 3, 'up', WORK),
        home('odile', '20:00'),
      ],
    },
  },
  bram: {
    name: 'Bram Fernsby',
    short: 'Bram',
    role: "Odile's husband, a retired river-barge pilot who whittles",
    age: 'adult',
    personality: 'Slow-talking and easygoing; every story starts on a barge and ends somewhere else entirely.',
    family: ['odile', 'pip'],
    birthday: { season: 'winter', day: 2 },
    look: {
      skin: '#f2c9a5', hair: '#8a6a4a', hairStyle: 'short', eyes: '#3c5a78',
      shirt: '#d8cfb8', outfit: 'vest', accent: '#2f4a6a', pants: '#3c3a44', shoes: '#3a2a1e', hat: 'cap',
      beard: 'full', build: 'adult',
    },
    gifts: {
      loves: ['hardwood', 'fish_pie', 'roast_corn'],
      likes: ['wood', 'potato', 'pumpkin', 'herb_tea'],
      dislikes: ['hot_pepper', 'eggplant'],
      hates: ['scarecrow'],
    },
    schedule: {
      default: [
        home('bram'),
        at('7:30', 'village', 27, 30, 'right', { anim: 'sit' }), // whittling by the bench
        at('11:30', 'tavern', 12, 7, 'up'),
        at('13:30', 'village', 59, 23, 'right'), // swapping river stories with Corwin
        at('16:30', 'store', 11, 4, 'down', WORK),
        home('bram', '20:00'),
      ],
      rain: [
        home('bram'),
        at('8:00', 'store', 11, 4, 'down', WORK),
        at('11:30', 'tavern', 12, 7, 'up'),
        at('14:00', 'store', 11, 4, 'down', WORK),
        home('bram', '20:00'),
      ],
    },
  },
  pip: {
    name: 'Pip Fernsby',
    short: 'Pip',
    role: 'Odile and Bram\'s son, 9, who collects bugs',
    age: 'child',
    personality: 'Bouncy and fearless about anything with six legs; keeps a jar for every occasion.',
    family: ['odile', 'bram'],
    birthday: { season: 'spring', day: 4 },
    look: {
      skin: '#e2ad85', hair: '#a8652e', hairStyle: 'spiky', eyes: '#4a3424',
      shirt: '#e8c24a', outfit: 'overalls', accent: '#5a8a3c', pants: '#4a6a2e', shoes: '#6a4430', hat: null,
      build: 'child',
    },
    gifts: {
      loves: ['melon', 'sunflower', 'berry_tart'],
      likes: ['strawberry', 'corn', 'blueberry', 'honey_cake'],
      dislikes: ['winter_kale', 'cabbage', 'beet'],
      hates: ['eggplant'],
    },
    schedule: {
      default: [
        home('pip'),
        at('7:30', 'store', 6, 7, 'up', WORK), // sweeping (mostly)
        at('10:00', 'village', 20, 22, 'down'), // bug hunting in the long grass
        at('12:00', 'store', 6, 7, 'up'),
        at('13:30', 'village', 22, 24, 'right'),
        at('15:30', 'village', 38, 31, 'left'), // tag with Maple
        at('18:00', 'store', 6, 7, 'up'),
        home('pip', '20:00'),
      ],
      Sun: [
        home('pip'),
        at('9:00', 'village', 66, 20, 'right'), // meadow expedition with Maple
        at('12:00', 'store', 6, 7, 'up'),
        at('15:00', 'village', 38, 31, 'left'),
        at('18:00', 'store', 6, 7, 'up'),
        home('pip', '20:00'),
      ],
      rain: [
        home('pip'),
        at('8:00', 'store', 6, 7, 'up'),
        at('12:30', 'tavern', 14, 9, 'left'),
        at('15:00', 'store', 12, 4, 'down'),
        home('pip', '19:30'),
      ],
    },
  },

  // ---- Ironroot Smithy -------------------------------------------------------------------------
  marta: {
    name: 'Marta Ironroot',
    short: 'Marta',
    role: 'The village blacksmith',
    age: 'adult',
    personality: 'Blunt, proud of good work, softer than her forearms suggest; hums while she hammers.',
    family: ['tobin', 'agnes'],
    birthday: { season: 'winter', day: 7 },
    keeper: 'blacksmith',
    look: {
      skin: '#9c6440', hair: '#1e1612', hairStyle: 'ponytail', eyes: '#2e2018',
      shirt: '#b86a3c', outfit: 'apron', accent: '#4a3a30', pants: '#3a3430', shoes: '#2a1e18', hat: 'kerchief',
      build: 'adult',
    },
    gifts: {
      loves: ['copper_bar', 'coal', 'mushroom_stew'],
      likes: ['copper_ore', 'hot_pepper', 'roast_corn', 'stone'],
      dislikes: ['sunflower', 'strawberry'],
      hates: ['honey_cake'],
    },
    schedule: {
      default: [
        home('marta'),
        at('7:30', 'smithy', 2, 3, 'up', WORK), // stoking the forge
        at('8:50', 'smithy', 6, 5, 'left', COUNTER), // at the anvil
        at('16:10', 'smithy', 2, 3, 'up', WORK),
        at('18:00', 'tavern', 4, 9, 'up'),
        home('marta', '20:30'),
      ],
      Fri: [
        home('marta'),
        at('8:00', 'smithy', 2, 3, 'up', WORK),
        at('11:00', 'village', 66, 24, 'right'), // a walk to the meadow on her day off
        at('13:00', 'tavern', 4, 9, 'up'),
        at('15:00', 'smithy', 2, 3, 'up', WORK),
        home('marta', '20:30'),
      ],
    },
  },
  tobin: {
    name: 'Tobin Ironroot',
    short: 'Tobin',
    role: "Marta's son, 19, her apprentice",
    age: 'teen',
    personality: 'Restless and funny; good with metal, better at staring down the east road wondering what is past it.',
    family: ['marta', 'agnes'],
    birthday: { season: 'summer', day: 3 },
    look: {
      skin: '#a86c46', hair: '#2a1d16', hairStyle: 'curly', eyes: '#3a2a1e',
      shirt: '#5a6a7a', outfit: 'tee', accent: '#8a4a2a', pants: '#3a3a48', shoes: '#4a3022', hat: null,
      beard: 'stubble', build: 'adult',
    },
    gifts: {
      loves: ['hot_pepper', 'roast_corn', 'melon'],
      likes: ['copper_bar', 'corn', 'torch'],
      dislikes: ['beet', 'herb_tea', 'cabbage'],
      hates: ['winter_kale'],
    },
    schedule: {
      default: [
        home('tobin'),
        at('7:00', 'smithy', 11, 5, 'left', WORK),
        at('11:00', 'village', 46, 13, 'left', WORK), // unloading the ore crates
        at('12:00', 'tavern', 6, 5, 'up'),
        at('13:00', 'smithy', 11, 5, 'left', WORK),
        at('17:00', 'village', 65, 26, 'right'), // looking down the east road
        at('19:30', 'tavern', 6, 5, 'up'),
        home('tobin', '22:00'),
      ],
      Sat: [
        home('tobin'),
        at('9:00', 'village', 68, 15, 'right'),
        at('12:00', 'tavern', 6, 5, 'up'),
        at('14:00', 'village', 65, 26, 'right'),
        at('19:30', 'tavern', 6, 5, 'up'),
        home('tobin', '22:30'),
      ],
      rain: [
        home('tobin'),
        at('7:00', 'smithy', 11, 5, 'left', WORK),
        at('12:00', 'tavern', 6, 5, 'up'),
        at('13:00', 'smithy', 11, 5, 'left', WORK),
        at('19:00', 'tavern', 6, 5, 'up'),
        home('tobin', '22:00'),
      ],
    },
  },
  agnes: {
    name: 'Agnes Ironroot',
    short: 'Agnes',
    role: "Marta's mother; knits and remembers the lanterns lit",
    age: 'elder',
    personality: 'Sharp-eyed and dry; trades stories for tea and never tells the same one the same way twice.',
    family: ['marta', 'tobin'],
    birthday: { season: 'fall', day: 28 },
    look: {
      skin: '#8a5636', hair: '#eeeae2', hairStyle: 'bun', eyes: '#2e2018',
      shirt: '#7a3a4a', outfit: 'dress', accent: '#a85a6a', pants: '#4a3040', shoes: '#3a2420', hat: null,
      glasses: true, build: 'elder',
    },
    gifts: {
      loves: ['herb_tea', 'cranberry', 'pumpkin', 'yarn'],
      likes: ['beet', 'potato', 'honey_cake', 'fiber'],
      dislikes: ['hot_pepper', 'coal'],
      hates: ['energy_tonic'],
    },
    schedule: {
      default: [
        home('agnes'),
        at('8:00', 'smithy', 12, 7, 'left', { anim: 'sit' }), // knitting by the window
        at('11:00', 'village', 30, 30, 'left', { anim: 'sit' }),
        at('13:00', 'village', 37, 24, 'left'), // by the fountain, watching the square
        at('15:30', 'smithy', 12, 7, 'left', { anim: 'sit' }),
        home('agnes', '19:30'),
      ],
      rain: [home('agnes'), at('8:00', 'smithy', 12, 7, 'left', { anim: 'sit' }), home('agnes', '19:30')],
    },
  },

  // ---- Birchwhistle Carpentry -----------------------------------------------------------------
  hazel: {
    name: 'Hazel Birchwhistle',
    short: 'Hazel',
    role: 'The village carpenter',
    age: 'adult',
    personality: 'Cheerful, practical, always slightly covered in sawdust; measures twice and talks constantly.',
    family: ['rowan', 'maple'],
    birthday: { season: 'spring', day: 9 },
    keeper: 'carpenter',
    look: {
      skin: '#eab894', hair: '#c8873a', hairStyle: 'braid', eyes: '#5a6a3a',
      shirt: '#e8dcc0', outfit: 'overalls', accent: '#7a5a3a', pants: '#5a4a3a', shoes: '#5a3a24', hat: 'kerchief',
      build: 'adult',
    },
    gifts: {
      loves: ['hardwood', 'sap', 'berry_tart'],
      likes: ['wood', 'wood_fence', 'chest', 'green_bean'],
      dislikes: ['clay', 'copper_ore'],
      hates: ['basic_fertilizer'],
    },
    schedule: {
      default: [
        home('hazel'),
        at('7:30', 'carpenter', 2, 4, 'down', WORK),
        at('8:50', 'carpenter', 4, 5, 'right', COUNTER),
        at('17:10', 'village', 18, 12, 'left'), // checking the hay in the yard
        at('18:30', 'tavern', 12, 5, 'down'),
        home('hazel', '20:30'),
      ],
      Tue: [
        home('hazel'),
        at('8:00', 'carpenter', 2, 4, 'down', WORK),
        at('11:00', 'village', 58, 24, 'right'), // sketching the bridge
        at('12:30', 'tavern', 12, 5, 'down'),
        at('14:00', 'carpenter', 2, 4, 'down', WORK),
        home('hazel', '20:30'),
      ],
    },
  },
  rowan: {
    name: 'Rowan Birchwhistle',
    short: 'Rowan',
    role: "Hazel's brother, a quiet forester",
    age: 'adult',
    personality: 'Few words, all of them considered; knows every tree in the valley by its bark.',
    family: ['hazel', 'maple'],
    birthday: { season: 'fall', day: 10 },
    look: {
      skin: '#c89268', hair: '#5a3a22', hairStyle: 'long', eyes: '#3a4a2a',
      shirt: '#4a6a3a', outfit: 'vest', accent: '#6a4a2a', pants: '#3a3a2a', shoes: '#3a2a1a', hat: 'beanie',
      beard: 'full', build: 'adult',
    },
    gifts: {
      loves: ['mushroom_stew', 'blueberry', 'frostpea'],
      likes: ['hardwood', 'sap', 'carrot', 'radish'],
      dislikes: ['torch', 'coal'],
      hates: ['stone_path'],
    },
    schedule: {
      default: [
        home('rowan'),
        at('6:30', 'village', 18, 13, 'left', WORK), // splitting wood in the yard
        at('11:00', 'village', 4, 8, 'left'), // at the treeline
        at('13:00', 'carpenter', 9, 3, 'up', WORK), // sorting lumber
        at('17:00', 'carpenter', 10, 7, 'up'),
        home('rowan', '20:00'),
      ],
      fall: [
        home('rowan'),
        at('6:30', 'village', 4, 8, 'left'),
        at('12:00', 'carpenter', 9, 3, 'up', WORK),
        at('14:00', 'village', 18, 13, 'left', WORK),
        at('17:30', 'carpenter', 10, 7, 'up'),
        home('rowan', '20:00'),
      ],
      rain: [home('rowan'), at('7:00', 'carpenter', 9, 3, 'up', WORK), home('rowan', '20:00')],
    },
  },
  maple: {
    name: 'Maple Birchwhistle',
    short: 'Maple',
    role: "Hazel's daughter, 7, with endless questions",
    age: 'child',
    personality: 'Curious about absolutely everything, and certain that the old well goes somewhere.',
    family: ['hazel', 'rowan'],
    birthday: { season: 'summer', day: 26 },
    look: {
      skin: '#f0c4a0', hair: '#d8a04a', hairStyle: 'ponytail', eyes: '#4a6a3a',
      shirt: '#e88a8a', outfit: 'dress', accent: '#c85a6a', pants: '#8a4a5a', shoes: '#6a3a3a', hat: null,
      build: 'child',
    },
    gifts: {
      loves: ['strawberry', 'sunflower', 'honey_cake'],
      likes: ['carrot', 'pumpkin', 'berry_tart', 'corn'],
      dislikes: ['hot_pepper', 'radish'],
      hates: ['coal'],
    },
    schedule: {
      default: [
        home('maple'),
        at('8:00', 'carpenter', 11, 7, 'up'),
        at('10:30', 'village', 14, 31, 'left'), // peering into the old well
        at('12:30', 'carpenter', 11, 7, 'up'),
        at('15:30', 'village', 37, 31, 'right'), // tag with Pip
        at('18:00', 'carpenter', 11, 7, 'up'),
        home('maple', '19:30'),
      ],
      Sun: [
        home('maple'),
        at('9:00', 'village', 67, 20, 'left'),
        at('12:00', 'carpenter', 11, 7, 'up'),
        at('15:00', 'village', 37, 31, 'right'),
        at('18:00', 'carpenter', 11, 7, 'up'),
        home('maple', '19:30'),
      ],
      rain: [
        home('maple'),
        at('8:00', 'carpenter', 11, 7, 'up'),
        at('12:30', 'tavern', 15, 9, 'left'),
        at('15:00', 'carpenter', 11, 7, 'up'),
        home('maple', '19:30'),
      ],
    },
  },

  // ---- Willowmere Clinic ------------------------------------------------------------------------
  ines: {
    name: 'Dr. Ines Willowmere',
    short: 'Ines',
    role: 'The village doctor',
    age: 'adult',
    personality: 'Calm, precise, quietly funny; prescribes vegetables with a straight face.',
    family: [],
    birthday: { season: 'fall', day: 15 },
    keeper: 'clinic',
    look: {
      skin: '#7a4a2e', hair: '#1a1410', hairStyle: 'bob', eyes: '#2a1c14',
      shirt: '#e8eef0', outfit: 'coat', accent: '#f4f4f0', pants: '#3a4a5a', shoes: '#2a2a30', hat: null,
      glasses: true, build: 'adult',
    },
    gifts: {
      loves: ['frostpea', 'winter_kale', 'herb_tea'],
      likes: ['carrot', 'cabbage', 'beet', 'blueberry'],
      dislikes: ['honey_cake', 'hot_pepper'],
      hates: ['sap'],
    },
    schedule: {
      default: [
        home('ines'),
        at('8:00', 'clinic', 8, 3, 'up', WORK),
        at('8:50', 'clinic', 8, 5, 'down', COUNTER), // behind the desk
        at('15:10', 'village', 34, 22, 'down'),
        at('17:00', 'tavern', 13, 5, 'down'),
        at('19:00', 'village', 43, 30, 'left', READ),
        home('ines', '20:30'),
      ],
      Sat: [
        home('ines'),
        at('9:00', 'village', 43, 30, 'left', READ),
        at('12:00', 'tavern', 13, 5, 'down'),
        at('14:00', 'village', 67, 24, 'right'),
        at('17:00', 'clinic', 8, 3, 'up', WORK),
        home('ines', '20:30'),
      ],
    },
  },
  calla: {
    name: 'Calla Reyes',
    short: 'Calla',
    role: 'Nurse at the clinic, chronically short on sleep',
    age: 'adult',
    personality: 'Warm, frazzled and very fast; runs on tonic and stubbornness.',
    family: [],
    birthday: { season: 'winter', day: 12 },
    look: {
      skin: '#c08457', hair: '#2a1a14', hairStyle: 'curly', eyes: '#3a2418',
      shirt: '#8ab8c8', outfit: 'tee', accent: '#5a8aa0', pants: '#4a6a80', shoes: '#f0f0ea', hat: null,
      build: 'adult',
    },
    gifts: {
      loves: ['energy_tonic', 'roast_corn', 'honey_cake'],
      likes: ['tomato', 'potato', 'melon'],
      dislikes: ['herb_tea', 'winter_kale'],
      hates: ['fiber'],
    },
    schedule: {
      default: [
        home('calla'),
        at('8:00', 'clinic', 3, 3, 'up', WORK), // making up the cots
        at('12:00', 'tavern', 7, 5, 'up'),
        at('13:00', 'clinic', 3, 3, 'up', WORK),
        at('17:00', 'village', 41, 31, 'up', SIT), // dozing on the bench
        home('calla', '19:00'),
      ],
    },
  },

  // ---- The Copper Kettle ------------------------------------------------------------------------
  merrit: {
    name: 'Merrit Kettleby',
    short: 'Merrit',
    role: 'Runs The Copper Kettle',
    age: 'adult',
    personality: 'Big-voiced and generous; remembers everyone\'s usual and polishes kettles when he is worried.',
    family: ['june'],
    birthday: { season: 'winter', day: 16 },
    keeper: 'tavern',
    look: {
      skin: '#e0a882', hair: '#6a3a22', hairStyle: 'bald', eyes: '#4a3020',
      shirt: '#f0e8d8', outfit: 'apron', accent: '#b8743a', pants: '#4a3a30', shoes: '#3a2418', hat: null,
      beard: 'mustache', build: 'adult',
    },
    gifts: {
      loves: ['fish_pie', 'pumpkin', 'corn'],
      likes: ['potato', 'tomato', 'mushroom_stew', 'honey_cake', 'farmhouse_cheese'],
      dislikes: ['frostpea', 'sap'],
      hates: ['clay'],
    },
    schedule: {
      default: [
        home('merrit'),
        at('7:00', 'village', 36, 25, 'up'), // morning air by the fountain
        at('9:30', 'tavern', 8, 3, 'down', WORK),
        at('11:50', 'tavern', 4, 3, 'down', COUNTER), // behind the bar
        home('merrit', '23:40'),
      ],
    },
  },
  june: {
    name: 'June Kettleby',
    short: 'June',
    role: "Merrit's daughter, the tavern's cook",
    age: 'adult',
    personality: 'Ambitious and exacting in the kitchen; dreams of a menu people travel for.',
    family: ['merrit'],
    birthday: { season: 'summer', day: 8 },
    look: {
      skin: '#e8b48c', hair: '#4a2418', hairStyle: 'bob', eyes: '#3a5a3a',
      shirt: '#f4ecdc', outfit: 'apron', accent: '#c8a03a', pants: '#3a3a3a', shoes: '#2a2420', hat: 'kerchief',
      build: 'adult',
    },
    gifts: {
      loves: ['tomato', 'hot_pepper', 'eggplant'],
      likes: ['mushroom_stew', 'carrot', 'green_bean', 'cranberry', 'egg_mayo'],
      dislikes: ['roast_corn', 'radish'],
      hates: ['stone'],
    },
    schedule: {
      default: [
        home('june'),
        at('7:30', 'store', 9, 3, 'up'), // first pick of the deliveries
        at('9:00', 'tavern', 14, 3, 'up', WORK), // at the hearth
        home('june', '22:30'),
      ],
      Wed: [
        home('june'),
        at('8:00', 'village', 47, 40, 'left', WORK), // the cellar barrels
        at('9:30', 'tavern', 14, 3, 'up', WORK),
        home('june', '22:30'),
      ],
    },
  },
  lio: {
    name: 'Lio Marsh',
    short: 'Lio',
    role: 'A painter lodging at the tavern',
    age: 'adult',
    personality: 'Dreamy and self-deprecating; has painted the river forty times and is not happy with any of them.',
    family: [],
    birthday: { season: 'summer', day: 12 },
    look: {
      skin: '#b07a52', hair: '#1a1a22', hairStyle: 'long', eyes: '#2a2a30',
      shirt: '#6a4a8a', outfit: 'tee', accent: '#c8a0d8', pants: '#2a2a3a', shoes: '#4a3a3a', hat: 'beanie',
      build: 'adult',
    },
    gifts: {
      loves: ['sunflower', 'blueberry', 'eggplant'],
      likes: ['cranberry', 'beet', 'tomato', 'berry_tart'],
      dislikes: ['coal', 'copper_ore'],
      hates: ['wood_fence'],
    },
    schedule: {
      default: [
        home('lio'),
        at('8:30', 'village', 65, 22, 'left', WORK), // painting the river
        at('12:00', 'tavern', 5, 9, 'up'),
        at('14:00', 'village', 40, 23, 'left', WORK), // painting the fountain
        at('18:00', 'tavern', 5, 9, 'up'),
        home('lio', '22:00'),
      ],
      winter: [
        home('lio'),
        at('9:00', 'tavern', 16, 6, 'left', WORK), // by the window
        at('14:00', 'village', 40, 23, 'left', WORK),
        at('16:00', 'tavern', 16, 6, 'left', WORK),
        home('lio', '22:00'),
      ],
      rain: [home('lio'), at('9:00', 'tavern', 16, 6, 'left', WORK), home('lio', '22:00')],
    },
  },
  sorrel: {
    name: 'Sorrel Vance',
    short: 'Sorrel',
    role: 'A travelling fiddler who stayed',
    age: 'adult',
    personality: 'Easy laugh, restless feet; says they stayed for the ferry, which has not run in years.',
    family: [],
    birthday: { season: 'spring', day: 27 },
    look: {
      skin: '#5c3a24', hair: '#1a120e', hairStyle: 'braid', eyes: '#2a1a12',
      shirt: '#c84a3a', outfit: 'vest', accent: '#2a4a3a', pants: '#3a2a2a', shoes: '#2a1a14', hat: 'straw',
      build: 'adult',
    },
    gifts: {
      loves: ['berry_tart', 'melon', 'cranberry'],
      likes: ['honey_cake', 'roast_corn', 'strawberry', 'corn'],
      dislikes: ['stone', 'clay'],
      hates: ['radish'],
    },
    schedule: {
      default: [
        home('sorrel'),
        at('10:00', 'village', 31, 23, 'right', WORK), // busking in the square
        at('13:00', 'tavern', 9, 7, 'up'),
        at('15:00', 'village', 69, 30, 'left'), // by the river bench
        at('18:30', 'tavern', 15, 5, 'left', WORK), // playing for the evening crowd
        home('sorrel', '23:30'),
      ],
      rain: [
        home('sorrel'),
        at('11:00', 'tavern', 9, 7, 'up'),
        at('18:30', 'tavern', 15, 5, 'left', WORK),
        home('sorrel', '23:30'),
      ],
    },
  },

  // ---- Thistle Cottage ---------------------------------------------------------------------------
  aldous: {
    name: 'Mayor Aldous Penhallow',
    short: 'Aldous',
    role: 'The mayor',
    age: 'elder',
    personality: 'Fussy and fond of procedure, but means every word of his speeches; secretly writes them all twice.',
    family: ['rosalind'],
    birthday: { season: 'spring', day: 23 },
    look: {
      skin: '#f0c8a8', hair: '#c9c4bc', hairStyle: 'short', eyes: '#3a4a5a',
      shirt: '#e8e4dc', outfit: 'coat', accent: '#3a3a5a', pants: '#2a2a3a', shoes: '#1e1a1a', hat: null,
      beard: 'mustache', glasses: true, build: 'elder',
    },
    gifts: {
      loves: ['stone_path', 'honey_cake', 'cabbage'],
      likes: ['beet', 'carrot', 'wood_fence', 'herb_tea'],
      dislikes: ['fiber', 'sap'],
      hates: ['hot_pepper'],
    },
    schedule: {
      default: [
        home('aldous'),
        at('8:30', 'village', 29, 22, 'up', READ), // re-reading his own notices
        at('10:30', 'village', 34, 25, 'up'),
        at('12:00', 'tavern', 4, 7, 'down'),
        at('14:00', 'village', 33, 23, 'right'),
        home('aldous', '17:00'),
      ],
      Sun: [
        home('aldous'),
        at('10:00', 'village', 33, 23, 'right'),
        at('12:00', 'tavern', 4, 7, 'down'),
        home('aldous', '15:00'),
      ],
      rain: [home('aldous'), at('11:00', 'tavern', 4, 7, 'down'), home('aldous', '16:00')],
    },
  },
  rosalind: {
    name: 'Rosalind Penhallow',
    short: 'Rosalind',
    role: "The mayor's wife, a gardener, and the real organiser",
    age: 'elder',
    personality: 'Brisk, warm, unstoppable; the village runs on her lists.',
    family: ['aldous'],
    birthday: { season: 'winter', day: 20 },
    look: {
      skin: '#d8a882', hair: '#eeeae2', hairStyle: 'curly', eyes: '#4a5a3a',
      shirt: '#9ac08a', outfit: 'dress', accent: '#5a8a4a', pants: '#4a5a3a', shoes: '#4a3a2a', hat: 'straw',
      build: 'elder',
    },
    gifts: {
      loves: ['quality_fertilizer', 'green_bean', 'cranberry'],
      likes: ['basic_fertilizer', 'sprinkler', 'tomato', 'cabbage', 'herb_tea'],
      dislikes: ['coal', 'copper_bar'],
      hates: ['torch'],
    },
    schedule: {
      default: [
        home('rosalind'),
        at('7:00', 'village', 10, 41, 'right', WORK), // the cottage garden
        at('10:00', 'store', 12, 3, 'up'),
        at('11:30', 'village', 25, 41, 'left', WORK), // tending the lane's flowerpots
        at('13:00', 'tavern', 5, 7, 'down'),
        at('15:00', 'village', 10, 41, 'right', WORK),
        home('rosalind', '19:00'),
      ],
      Wed: [
        home('rosalind'),
        at('7:00', 'village', 10, 41, 'right', WORK),
        at('12:30', 'tavern', 5, 7, 'down'),
        at('14:00', 'village', 25, 41, 'left', WORK),
        at('16:00', 'village', 10, 41, 'right', WORK),
        home('rosalind', '19:00'),
      ],
      rain: [
        home('rosalind'),
        at('10:00', 'store', 12, 3, 'up'),
        at('12:00', 'tavern', 5, 7, 'down'),
        home('rosalind', '15:00'),
      ],
    },
  },

  // ---- Ochre Cottage ------------------------------------------------------------------------------
  wren: {
    name: 'Wren Ashdown',
    short: 'Wren',
    role: 'A reclusive poet who ignores her letters',
    age: 'adult',
    personality: 'Shy, wry, and kinder in writing than out loud; her cat gets more conversation than most people.',
    family: [],
    birthday: { season: 'fall', day: 24 },
    look: {
      skin: '#f4d0b4', hair: '#2a2228', hairStyle: 'long', eyes: '#4a3a5a',
      shirt: '#3a3a4a', outfit: 'dress', accent: '#5a4a6a', pants: '#2a2230', shoes: '#1e1a20', hat: null,
      glasses: true, build: 'adult',
    },
    gifts: {
      loves: ['beet', 'winter_kale', 'herb_tea'],
      likes: ['frostpea', 'blueberry', 'mushroom_stew'],
      dislikes: ['melon', 'roast_corn', 'corn'],
      hates: ['sunflower'],
    },
    schedule: {
      default: [
        home('wren'),
        at('11:00', 'village', 30, 22, 'up', READ), // reading the notices when nobody is about
        at('12:00', 'village', 66, 30, 'right', READ), // the river bench
        home('wren', '16:00'),
      ],
      Sat: [home('wren'), at('19:00', 'tavern', 16, 8, 'left'), home('wren', '21:30')],
      rain: [home('wren'), at('14:00', 'tavern', 16, 8, 'left'), home('wren', '16:00')],
    },
  },

  // ---- Stone House ----------------------------------------------------------------------------------
  corwin: {
    name: 'Corwin Tate',
    short: 'Corwin',
    role: 'An old fisherman',
    age: 'elder',
    personality: 'Weathered and patient; says the river talks if you shut up long enough to hear it.',
    family: ['nell'],
    birthday: { season: 'summer', day: 21 },
    look: {
      skin: '#b07a50', hair: '#d8d4cc', hairStyle: 'short', eyes: '#3a4a5a',
      shirt: '#4a6a8a', outfit: 'overalls', accent: '#c8a04a', pants: '#3a4a3a', shoes: '#3a2a1e', hat: 'cap',
      beard: 'full', build: 'elder',
    },
    gifts: {
      loves: ['fish_pie', 'potato', 'mushroom_stew'],
      likes: ['corn', 'torch', 'roast_corn', 'beet'],
      dislikes: ['strawberry', 'melon'],
      hates: ['eggplant'],
    },
    schedule: {
      default: [
        home('corwin'),
        at('6:30', 'village', 64, 33, 'left', FISH), // east bank, first light
        at('11:30', 'village', 59, 22, 'right', FISH),
        at('15:00', 'tavern', 2, 5, 'up'),
        at('17:30', 'village', 64, 33, 'left', FISH),
        home('corwin', '20:00'),
      ],
      rain: [
        home('corwin'),
        at('7:00', 'village', 59, 22, 'right', FISH), // rain never stopped him
        at('12:00', 'tavern', 2, 5, 'up'),
        home('corwin', '19:00'),
      ],
    },
  },
  nell: {
    name: 'Nell Tate',
    short: 'Nell',
    role: "Corwin's granddaughter, 14",
    age: 'teen',
    personality: 'Fearless and blunt; climbs things she has been told not to, and fishes better than her grandad.',
    family: ['corwin'],
    birthday: { season: 'spring', day: 19 },
    look: {
      skin: '#a8724c', hair: '#6a2a1a', hairStyle: 'short', eyes: '#3a2a1e',
      shirt: '#3a7a8a', outfit: 'tee', accent: '#2a5a6a', pants: '#5a4a3a', shoes: '#3a2a1e', hat: 'cap',
      build: 'adult',
    },
    gifts: {
      loves: ['hot_pepper', 'melon', 'fish_pie'],
      likes: ['strawberry', 'corn', 'torch', 'stone'],
      dislikes: ['herb_tea', 'cabbage'],
      hates: ['winter_kale'],
    },
    schedule: {
      default: [
        home('nell'),
        at('6:30', 'village', 64, 34, 'left', FISH), // beside Grandad
        at('11:00', 'village', 14, 32, 'left'),
        at('13:00', 'village', 64, 24, 'left'),
        at('16:00', 'village', 39, 31, 'left'), // bossing the little ones around the square
        home('nell', '19:00'),
      ],
      rain: [
        home('nell'),
        at('9:00', 'store', 13, 4, 'up'),
        at('14:00', 'tavern', 13, 9, 'left'),
        home('nell', '18:00'),
      ],
    },
  },

  // ---- East road ------------------------------------------------------------------------------------
  fennick: {
    name: 'Fennick Dray',
    short: 'Fennick',
    role: 'Beekeeper on the east meadow',
    age: 'adult',
    personality: 'Gentle and unhurried; speaks to his bees politely and expects the same of you.',
    family: [],
    birthday: { season: 'spring', day: 14 },
    look: {
      skin: '#e4b490', hair: '#e8c870', hairStyle: 'curly', eyes: '#5a6a3a',
      shirt: '#f0e8c8', outfit: 'overalls', accent: '#c89a3a', pants: '#6a5a3a', shoes: '#5a4a2a', hat: 'straw',
      beard: 'stubble', build: 'adult',
    },
    gifts: {
      loves: ['sunflower', 'blueberry', 'pumpkin'],
      likes: ['sap', 'strawberry', 'cranberry', 'berry_tart'],
      dislikes: ['hot_pepper', 'coal'],
      hates: ['torch'],
    },
    schedule: {
      default: [
        home('fennick'),
        at('7:00', 'village', 67, 17, 'right', WORK), // the hives
        at('12:00', 'tavern', 16, 7, 'left'),
        at('14:00', 'village', 68, 21, 'right', WORK),
        home('fennick', '18:30'),
      ],
      winter: [
        home('fennick'),
        at('10:00', 'store', 7, 3, 'up'),
        at('12:00', 'tavern', 16, 7, 'left'),
        home('fennick', '15:00'),
      ],
      rain: [home('fennick'), at('11:00', 'tavern', 16, 7, 'left'), home('fennick', '16:00')],
    },
  },
  theo: {
    name: 'Theo Calder',
    short: 'Theo',
    role: 'Farmer from Hollowbrook, beyond the east road',
    age: 'adult',
    personality: 'Friendly rival and practical joker; trades advice for gossip and always wants to see your crops.',
    family: [],
    birthday: { season: 'fall', day: 19 },
    look: {
      skin: '#6a3e26', hair: '#1a1410', hairStyle: 'short', eyes: '#2a1a12',
      shirt: '#c8b88a', outfit: 'overalls', accent: '#8a3a2a', pants: '#5a3a2a', shoes: '#3a2418', hat: 'straw',
      beard: 'stubble', build: 'adult',
    },
    gifts: {
      loves: ['corn', 'potato', 'quality_fertilizer'],
      likes: ['basic_fertilizer', 'sprinkler', 'scarecrow', 'hardwood'],
      dislikes: ['sunflower', 'cranberry'],
      hates: ['hot_pepper'],
    },
    schedule: {
      default: [
        home('theo'),
        at('8:45', 'store', 5, 3, 'up'),
        at('10:30', 'smithy', 8, 7, 'up'),
        at('12:00', 'tavern', 10, 9, 'up'),
        at('14:00', 'village', 42, 24, 'left'),
        home('theo', '16:00'),
      ],
      Sat: [
        home('theo'),
        at('11:00', 'tavern', 10, 9, 'up'),
        at('14:00', 'village', 42, 24, 'left'),
        home('theo', '17:00'),
      ],
      rain: [home('theo'), at('12:00', 'tavern', 10, 9, 'up'), home('theo', '15:00')],
    },
  },
  dessa: {
    name: 'Dessa Lark',
    short: 'Dessa',
    role: 'A stargazer living in the old mill east of the river',
    age: 'adult',
    personality: 'Nocturnal, precise and dreamy at once; keeps meticulous charts of the sky and forgets lunch.',
    family: [],
    birthday: { season: 'summer', day: 17 },
    look: {
      skin: '#8a5a3a', hair: '#e8e4ec', hairStyle: 'bob', eyes: '#5a4a7a',
      shirt: '#2a2a4a', outfit: 'coat', accent: '#4a4a7a', pants: '#2a2a3a', shoes: '#1a1a22', hat: null,
      glasses: true, build: 'adult',
    },
    gifts: {
      loves: ['frostpea', 'herb_tea', 'copper_bar'],
      likes: ['honey_cake', 'mushroom_stew', 'winter_kale', 'cranberry', 'beet'],
      dislikes: ['torch', 'sunflower'],
      hates: ['scarecrow'],
    },
    schedule: {
      default: [
        home('dessa'),
        at('14:00', 'tavern', 10, 7, 'up'), // breakfast, at two in the afternoon
        at('17:30', 'village', 67, 10, 'up', READ), // charting the stars on the meadow
        home('dessa', '24:00'),
      ],
      rain: [home('dessa'), at('14:00', 'tavern', 10, 7, 'up'), home('dessa', '20:00')],
    },
  },
  ambrose: {
    name: 'Ambrose Finch',
    short: 'Ambrose',
    role: 'The mail carrier',
    age: 'adult',
    personality: 'Chatty, punctual, and incapable of keeping news to himself; knows every gate latch in the valley.',
    family: [],
    birthday: { season: 'winter', day: 25 },
    look: {
      skin: '#c08a60', hair: '#4a2a1a', hairStyle: 'short', eyes: '#3a2a1e',
      shirt: '#3a5a8a', outfit: 'vest', accent: '#c84a3a', pants: '#2a3a5a', shoes: '#2a1e18', hat: 'cap',
      build: 'adult',
    },
    gifts: {
      loves: ['energy_tonic', 'green_bean', 'carrot'],
      likes: ['potato', 'corn', 'honey_cake', 'herb_tea'],
      dislikes: ['clay', 'stone'],
      hates: ['sap'],
    },
    schedule: {
      default: [
        home('ambrose'),
        at('7:15', 'farm', 35, 11, 'up'), // your mailbox
        at('9:15', 'store', 7, 6, 'up'),
        at('10:30', 'village', 30, 23, 'up'),
        at('12:00', 'tavern', 11, 9, 'up'),
        at('13:30', 'village', 48, 17, 'down'), // Ochre Cottage's overflowing letterbox
        home('ambrose', '15:00'),
      ],
      Sun: [
        home('ambrose'),
        at('12:00', 'tavern', 11, 9, 'up'),
        at('14:00', 'village', 40, 30, 'right', SIT),
        home('ambrose', '17:00'),
      ],
    },
  },
};

// Calla works weekdays only; the weekend shape is shared by both days.
NPCS.calla.schedule.Sat = [
  home('calla'),
  at('11:00', 'tavern', 7, 5, 'up'),
  at('13:00', 'village', 41, 31, 'up', SIT),
  at('17:00', 'tavern', 7, 5, 'up'),
  home('calla', '19:30'),
];
NPCS.calla.schedule.Sun = NPCS.calla.schedule.Sat;
NPCS.ines.schedule.Sun = NPCS.ines.schedule.Sat;

export const NPC_IDS = Object.keys(NPCS);

// Phase 2 romance: marriage candidates (courting, proposals and married life: data/romance.js, world/romanceWorld.js).
for (const id of ['rowan', 'lio', 'fennick', 'june', 'wren', 'dessa']) NPCS[id].candidate = true;
