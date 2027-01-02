// Phase 4: night events (rare things that happen while the valley sleeps) and evening sights (visual only). Pure data.
// The rules are in systems/NightEvents.js, the world side in world/nightWorld.js, the art in gfx/nightSprites.js.
// Lore rule: nothing here touches the Wayfinder Lanterns.

/** New items: one mineral (not part of the Archive's fixed cases) and one winter forage. */
export const NIGHT_ITEMS = {
  skyglass: { name: 'Skyglass', category: 'material', price: 260, stack: 999, rare: true, desc: 'Pale blue glass from the heart of a fallen star. Hold it to your ear and it hums, very softly.' },
  frost_fern: { name: 'Frost Fern', category: 'forage', price: 80, stack: 999, edible: true, energy: 10, forage: true, desc: 'A silver fern that unrolls in one night of hard frost. It smells of snow and peppermint.' },
};

/** How often. The chance is rolled only on nights that are allowed at all; see nightAllowed. */
export const NIGHTS = {
  chance: 0.175, // with the gap and the quiet nights this comes to about one night in 12
  quietDays: 7, // nothing in a new farm's first week
  gap: 6, // days from one event to the next, at least (so never two within 5 days)
};

/**
 * The events. seasons: of the new morning; weather: { last night's weather: weight } (missing = never).
 * maps: tried in order, only ones the player has been to. days: how many days what it leaves stays.
 * hint: the line in the Strange nights list until it has been seen.
 */
export const NIGHT_EVENTS = {
  starfall: {
    name: 'The Fallen Star', icon: 'skyglass', seasons: ['spring', 'summer', 'fall', 'winter'], weather: { sunny: 3, wind: 3 }, maps: ['farm'], days: 3,
    hint: 'Something for a very clear night.',
    done: 'A small star came down in the grass, still warm.',
    note: 'Something bright came down in the night, without a sound. There is a small pale stone in the grass {where} of the house, and it is humming.',
  },
  moths: {
    name: 'The Moth Blessing', icon: 'glimmer_scale', seasons: ['spring', 'summer', 'fall'], weather: { sunny: 3, cloudy: 3, fog: 3 }, maps: ['farm'], days: 1,
    hint: 'They like a planted field and a dry night.',
    done: 'Glow-moths slept on the crops and left them taller.',
    note: 'Glow-moths settled on your field in the night. The crops they slept on have jumped ahead, and a few moths are still dozing on the leaves.',
  },
  ring: {
    name: 'The Mushroom Ring', icon: 'chanterelle', seasons: ['spring', 'summer', 'fall'], weather: { rain: 4, storm: 4, fog: 4, cloudy: 2 }, maps: ['farm', 'hearthwood'], days: 3,
    hint: 'Look at the grass after a damp night.',
    done: 'A perfect ring of mushrooms, up overnight.',
    note: 'A ring of mushrooms has come up overnight, as neat as if someone had drawn it. It is {place}.',
  },
  parcel: {
    name: 'The River Parcel', icon: 'night_parcel', seasons: ['spring', 'summer', 'fall', 'winter'], weather: { sunny: 1, cloudy: 1, rain: 2, storm: 2, wind: 1, fog: 1, snow: 2 }, maps: ['village', 'hearthwood'], days: 3,
    hint: 'The Wend carries more than water.',
    done: 'A parcel from someone upriver, with a note.',
    note: 'Word from the village: something wrapped in waxed cloth came down the Wend in the night. It has washed up on the river bank {place}.',
  },
  windfall: {
    name: 'The Warm Wind', icon: 'wood', seasons: ['spring', 'summer', 'fall'], weather: { wind: 7, cloudy: 2, storm: 3 }, maps: ['hearthwood', 'farm'], days: 3,
    hint: 'When the trees talk all night, go and look underneath.',
    done: 'A warm wind shook the trees and left gifts under them.',
    note: 'A warm wind went through the trees all night. Branches, sap and good things to eat are lying about {place}.',
  },
  ferns: {
    name: 'The Frost Ferns', icon: 'frost_fern', seasons: ['winter'], weather: { sunny: 4, cloudy: 3, fog: 4, snow: 3 }, maps: ['farm'], days: 3,
    hint: 'Watch the windows in winter.',
    done: 'Ferns of frost on the window, and real ones in the snow.',
    note: 'Frost has drawn ferns all over your window. Outside, by the house, a few real ones have come up through the snow.',
  },
  tracks: {
    name: 'The Shy Visitor', icon: 'night_tracks', seasons: ['spring', 'summer', 'fall', 'winter'], weather: { sunny: 2, cloudy: 2, fog: 2, snow: 4 }, maps: ['hearthwood'], days: 3,
    hint: 'Somebody small walks the Hearthwood at night.',
    done: 'Little tracks led to a hidden hollow.',
    note: 'A trail of small, neat footprints crosses the Hearthwood, starting not far from your gate. Whoever made them was in no hurry.',
  },
};
export const NIGHT_ORDER = Object.keys(NIGHT_EVENTS);

/** The fallen star: any pickaxe opens it. */
export const STAR = { hp: 6, xp: 12, drops: [['skyglass', 1, 1], ['iron_ore', 3, 5], ['gold_ore', 1, 2]] };
export const MOTHS = { minCrops: 4, patch: 6, reach: 2, leaveAt: 11 * 60 };
/** Five mushrooms round an open middle. */
export const RING = { spots: [[0, -2], [2, -1], [1, 1], [-1, 1], [-2, -1]], items: { spring: ['morel'], summer: ['chanterelle'], fall: ['porcini', 'chanterelle'] } };
export const FERNS = { count: 5, reach: 9 };
export const WINDFALL = {
  piles: 5, wood: [4, 7], sap: [1, 3], hardwood: 0.3,
  forage: { spring: ['wild_leek', 'fiddlehead'], summer: ['wild_raspberry', 'elderflower'], fall: ['hazelnut', 'crab_apple', 'pine_cone'] },
};
export const TRACKS = {
  steps: [12, 30], every: 2, // the length of the walk in tiles, and a print every so many
  animals: ['fox', 'hare', 'badger'],
  hollow: { fox: 'a leaf-lined hollow, still warm. A fox keeps its treasures here', hare: 'a form pressed into the grass, still warm. A hare has been saving things', badger: 'a tidy hole under the roots. A badger has been collecting' },
  forage: { spring: ['wild_leek', 'fiddlehead'], summer: ['wild_raspberry', 'elderflower'], fall: ['hazelnut', 'crab_apple'], winter: ['rosehip', 'winter_cress'] },
  trinkets: ['old_coin', 'glass_bead', 'button_tin', 'brass_thimble', 'river_shard', 'geode', 'river_agate'],
};
/** What the river brings: contents and the note inside. All from strangers upriver. */
export const PARCELS = [
  { items: [['honey_cake', 1], ['herb_tea', 2], ['bait', 10]], note: '"To whoever is downstream. I baked too much and my neighbour is away. Eat the cake first. - W., at the third lock"' },
  { items: [['river_agate', 2], ['glass_bead', 1]], note: '"My daughter says stones like to travel. She picked these. Please put them somewhere with a view."' },
  { items: [['clay', 6], ['hardwood', 6]], note: '"Good clay, good oak, no room in the shed. The river can have the delivery fee. - A potter, retired, mostly"' },
  { items: [['wool', 1], ['herb_tea', 1]], note: '"My sheep has had an excellent year and I have run out of people who need socks. Stay warm down there."' },
  { items: [['toy_boat', 1], ['berry_tart', 1]], note: '"The boat won the race but nobody was at the finish line. You are the finish line now. Well done, you!"' },
];

/**
 * Evening sights: drawn live, never saved beyond the first time seen. chance is per fitting evening.
 * maps: only over these (null = anywhere outdoors).
 */
export const NIGHT_SIGHTS = {
  starshower: {
    name: 'Falling Stars', icon: 'night_stars', seasons: ['spring', 'summer', 'fall', 'winter'], clear: true, chance: 0.07, from: 20 * 60 + 30, to: 26 * 60, maps: null,
    hint: 'Stay up late under a clear sky.', done: 'A whole sky of them, one after another.', toast: 'Look up! The stars are falling.',
  },
  ribbons: {
    name: 'Winter Ribbons', icon: 'night_ribbons', seasons: ['winter'], clear: true, chance: 0.14, from: 20 * 60, to: 26 * 60, maps: null,
    hint: 'Clear, cold and late.', done: 'Green and rose light, folding and unfolding over the snow.', toast: 'Ribbons of light are drifting over the valley.',
  },
  fireflies: {
    name: 'Fireflies', icon: 'night_fireflies', seasons: ['spring', 'summer'], clear: false, chance: 0.18, from: 19 * 60 + 30, to: 25 * 60, maps: ['farm', 'green', 'hearthwood'],
    hint: 'Still water, on a dry evening in the warm half of the year.', done: 'Hundreds of them, blinking over the water.', toast: 'Fireflies are out over the water.',
  },
};
export const SIGHT_ORDER = Object.keys(NIGHT_SIGHTS);
