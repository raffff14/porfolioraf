// M6 main story — "The Twelve Lanterns". Pure data.
// The village restores itself through the council's Restoration Ledger (a lectern in the square). Each finished
// project is built overnight and, at dusk, one Wayfinder Lantern burns again. The keepers' journal hints at why
// the lanterns went dark (the flood year, too few keepers, a promise left with the village) but never says it.
// Lore rule: nothing here touches technology or the mines (no tech items, ores, bars, gems or monster drops).

/** Restoration projects in Ledger order. `unlock` is a story gate: lanterns lit, a flag, or none. */
export const PROJECTS = {
  fountain_beds: {
    name: 'Fountain Beds', place: 'Village square', lantern: 1, unlock: null,
    desc: 'The flower beds round the fountain have been bare soil for years. Rosalind has the bulbs; she needs the rest.',
    needs: [['wild_leek', 3], ['fiddlehead', 2], ['strawberry', 5], ['fiber', 30]],
    done: 'Rosalind and Maple planted the fountain beds overnight, arguing the whole time. They look wonderful.',
  },
  old_well: {
    name: 'The Old Well', place: 'Village, west lane', lantern: 2, unlock: null,
    desc: 'Brambles have swallowed the old well. Rowan will clear it and fit a new rope and bucket.',
    needs: [['wood', 60], ['stone', 40], ['fiber', 20], ['sap', 10]],
    done: 'The brambles are gone and the old well has a new rope. Agnes says the water tastes like it did when she was a girl.',
  },
  wend_landing: {
    name: 'Wend Landing', place: 'Village, river bank', lantern: 3, unlock: null,
    desc: 'The jetty on the Wend rotted after the flood. Corwin wants it back, and a little boat to go with it.',
    needs: [['wood', 80], ['hardwood', 10], ['any_fish', 5], ['bait', 10]],
    done: 'There\'s a jetty on the Wend again, and a little rowboat tied to it. Corwin was down there before dawn.',
  },
  footbridge: {
    name: 'Hearthwood Footbridge', place: 'Hearthwood', lantern: 4, unlock: { lanterns: 1 },
    desc: 'The footbridge across the dry creek fell years ago. Beyond it, brambles hide a glade nobody has walked in since.',
    needs: [['hardwood', 20], ['wood', 100], ['sap', 20], ['fiber', 40]],
    done: 'Hazel\'s crew rebuilt the Hearthwood footbridge and cut a way into the glade beyond it.',
  },
  sunken_lane: {
    name: 'The Sunken Lane', place: 'Hearthwood', lantern: 5, unlock: { lanterns: 1 },
    desc: 'Fallen trees block the far end of the old sunken lane. Fennick swears there was a lantern post at the top.',
    needs: [['morel', 2], ['wild_raspberry', 5], ['hazelnut', 5], ['crab_apple', 3]],
    done: 'The deadfall is cleared from the sunken lane. Fennick was right: there was a lantern post at the top.',
  },
  tavern_cellar: {
    name: 'The Tavern Cellar', place: 'The Copper Kettle', lantern: 6, unlock: { lanterns: 2 },
    desc: 'Merrit wants the old cellar stocked the way it was on the old Lantern Nights: preserves, cider, something sweet.',
    needs: [['any_artisan', 5], ['honey_cake', 1], ['any_egg', 5], ['any_milk', 3]],
    done: 'The Copper Kettle\'s cellar is stocked to the rafters. Merrit lit a lantern on the farm hill himself, "for the new neighbour".',
  },
  bandstand: {
    name: 'The Bandstand', place: 'Hollow Green', lantern: 7, unlock: { lanterns: 3 },
    desc: 'The bandstand on the Green is a ruin. Sorrel has drawn a new one; Hazel says it just needs timber and willing hands.',
    needs: [['hardwood', 30], ['wood', 150], ['stone', 50], ['sunflower', 3]],
    done: 'The bandstand on the Green stands again, painted by Sorrel in colours she refuses to name.',
  },
  show_pens: {
    name: 'Show Pens', place: 'Hollow Green', lantern: 8, unlock: { lanterns: 3 },
    desc: 'The Harvest Fair used to have an animal show. The pens need mending and the judges need bribing. Feeding.',
    needs: [['hay', 30], ['wood', 80], ['wool', 3], ['any_egg', 10]],
    done: 'The show pens on the Green are mended. Theo has already appointed himself chief judge.',
  },
  ridge_shelter: {
    name: 'Ridge Shelter', place: 'Greystone Ridge', lantern: 9, unlock: { lanterns: 4 },
    desc: 'Walkers on the Ridge once had a stone shelter at the lookout. Hazel wants it roofed before winter.',
    needs: [['stone', 150], ['hardwood', 15], ['clay', 20], ['pine_cone', 5]],
    done: 'The ridge shelter has a roof again. From its door you can see the farm, the village and three lanterns burning.',
  },
  keepers_path: {
    name: "The Keepers' Path", place: 'Greystone Ridge', lantern: 10, unlock: { lanterns: 5 },
    desc: 'A rockslide closed the path up to Keepers\' Rise the winter the lanterns went dark. It is a lot of rock.',
    needs: [['stone', 250], ['wood', 120], ['hardwood', 25], ['fiber', 60]],
    done: 'The rockslide on the Ridge is cleared. Beyond it, an iron gate - locked - and a path climbing into the clouds.',
  },
  keepers_lodge: {
    name: "The Keepers' Lodge", place: "Keepers' Rise", lantern: 11, unlock: { flag: 'visited.rise' },
    desc: 'The keepers\' lodge is sound, but the roof has fallen in over the hearth. The village wants it kept for them.',
    needs: [['hardwood', 40], ['clay', 30], ['wool', 5], ['any_food', 3]],
    done: 'The keepers\' lodge has a roof again, and a fire laid in the hearth, just in case anyone comes home.',
  },
  great_lantern: {
    name: 'The Great Lantern', place: "Keepers' Rise", lantern: 12, unlock: { lanterns: 11, flag: 'story.tongs' },
    desc: 'The last and largest lantern, on the summit. It needs oil, wicks, and someone who knows how to hold the tongs.',
    needs: [['lantern_oil', 3], ['lantern_wick', 3], ['pumpkin', 3], ['winter_kale', 3]],
    keyItem: 'keepers_tongs',
    done: 'At dusk the Great Lantern on Keepers\' Rise caught and held. From every hill in the valley, twelve lights answered.',
  },
};
export const PROJECT_ORDER = Object.keys(PROJECTS);

/** Special need ids (matched like cooking tags). */
export const NEED_TAGS = {
  any_fish: { label: 'Any fish', match: (it) => it.category === 'fish' },
  any_egg: { label: 'Any egg', match: (it, id) => id === 'egg' || id === 'duck_egg' },
  any_milk: { label: 'Any milk', match: (it, id) => id === 'milk' || id === 'goat_milk' },
  any_artisan: { label: 'Any preserves, juice or other artisan goods', match: (it) => it.category === 'artisan' }, // Phase 1: hand-made goods count too
  any_food: { label: 'Any cooked dish', match: (it) => it.category === 'food' },
};

/** Where each lantern stands (for text; the map agent places the posts). */
export const LANTERNS = {
  1: 'above the village square', 2: 'by the old well', 3: 'on the Wend bank', 4: 'in the Hearthwood glade',
  5: 'at the top of the sunken lane', 6: 'on the farm hill', 7: 'on the Hollow Green', 8: 'at the ridge lookout',
  9: 'on the ridge ledge', 10: 'on the lower slope of the Rise', 11: 'beside the keepers\' lodge', 12: 'on the summit of Keepers\' Rise',
};

/** The keepers' journal: six loose pages. They hint; they never explain. */
export const JOURNAL_PAGES = {
  1: { place: 'by the old well', lines: [
    'A water-stained page in a tidy hand:',
    '"Third week of rain. The Wend is over the low meadow. We lit every lantern two hours early so the boats could find the bends."',
  ] },
  2: { place: 'Hearthwood glade', lines: [
    'A page pinned under a flat stone, the ink faded brown:',
    '"Twelve hills, and there were nine of us. Then seven. Then four. A lantern does not light itself, whatever the children say."',
  ] },
  3: { place: 'Ridge tarn', lines: [
    'A page folded into a tiny square:',
    '"The path is going. I can hear the mountain shifting at night. If it closes, they will not be able to reach us. Or we them."',
  ] },
  4: { place: 'Hollow Green', lines: [
    'A torn page caught in the bandstand boards:',
    '"Taught the lantern song to the girl from the smithy. She has a good memory. Someone in the village should have it, if we cannot come down."',
  ] },
  5: { place: "Keepers' Rise summit", lines: [
    'A page tucked into a crack beside the Great Lantern:',
    '"We are not leaving the lanterns. We are leaving them to you. There is a difference. One day you will see it."',
  ] },
  6: { place: "the keepers' desk", lines: [
    'The last page, left squarely on the desk:',
    '"Oil: pressed sunflower and pine. Wick: braided fibre, waxed with sap. Tongs on the hook by the door - the smith\'s family will know them."',
    '"Whoever reads this: light the small ones first. The big one is for when you are ready."',
  ] },
};

/** Lines when you look at a lantern post. */
export const LANTERN_LOOK = {
  dark: ['An old iron lantern post. The glass is clouded and the wick long gone.', 'Someone has tied a faded ribbon to the hook.'],
  lit: ['The lantern burns steady and warm. Down in the valley, you can see others answering it.'],
  great_dark: ['The Great Lantern: a beacon of stone and iron, taller than you, its bowl cold and empty.'],
  great_lit: ['The Great Lantern blazes on the summit. Every hill in the valley holds a light.'],
};

/** Ledger blurb and the morning note when a lantern relights. */
export const LEDGER_INTRO = [
  'THE RESTORATION LEDGER - Thistledown Village Council',
  'Twelve works to set the valley right. Donations of any size gratefully received. Each finished work, one lantern relit, as it was agreed in the old days.',
];
export const lanternNote = (n) => `At dusk, a lantern burned again ${LANTERNS[n]}. (${n === 12 ? 'All twelve' : 'Lantern ' + n} lit.)`;

/** Story interactions (kind 'story', by id). */
export const STORY_OBJECTS = {
  desk: { flag: 'story.desk', lines: ['The keepers\' desk. Dust, a dried-out inkwell, and a neat row of names scratched into the wood.', 'Twelve names. Four of them have a small star beside them.'] },
  tongs: { flag: 'story.tongs', gives: 'keepers_tongs', lines: ['On the hook by the door hang a pair of long iron lantern tongs, the handles worn smooth.', 'Stamped on the hinge: a tiny hammer and a musical note. You take them.'], after: ['An empty hook. The tongs are with you.'] },
};

/** The village fountain (its authored lines, plus a flag that starts a hidden quest). */
STORY_OBJECTS.fountain = { flag: 'story.fountain', lines: ['Copper coins glint at the bottom of the basin - a neat little pile, renewed every spring.', "Someone has chalked a wish on the rim: 'Let the lanterns come back.'"] };

/** Keepers' gate on the Ridge. */
export const GATE = {
  locked: ['An iron gate across the path, locked. The keyhole is small and brass.', 'Beyond it, the path climbs into the cloud.'],
  open: ['The brass key turns with a squeal. The gate swings open.'],
};
