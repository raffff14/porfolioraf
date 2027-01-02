// Phase 3 animals: grazing, families, the incubator and rehoming. Pure data.
// Rules: systems/Breeding.js, world/pastureWorld.js. Art: gfx/pastureSprites.js.

/** Going out to graze (game minutes since midnight). */
export const PASTURE = {
  out: 8 * 60, // the doors open
  turnBack: 16 * 60 + 20, // they start drifting back towards their door
  home: 17 * 60, // everyone is in
  enough: 120, // minutes of grass that make a full meal: no hay that night
  settle: 1, // days a newcomer stays in before its first outing
  steps: 11, // how many steps from the door they stray
  reach: 8, // and never further than this many tiles
  pace: 0.3, // chance of a step each game minute
};

/** A pair in the barn: days until the little one arrives. */
export const FAMILY = {
  hearts: 3, // both parents
  days: { goat: 6, sheep: 7, cow: 10 },
};

/** Eggs the incubator takes. */
export const INCUBATE = {
  egg: { type: 'chicken', days: 3, baby: 'chick' },
  duck_egg: { type: 'duck', days: 4, baby: 'duckling' },
};

/** Friendship an animal born on the farm starts with (a bought one starts at 100). */
export const HOME_BORN_FRIENDSHIP = 160;

/** What Theo pays for an animal, as a share of its catalogue price. A baby is worth less than the egg it hatched from. */
export const REHOME = { baby: 0.05, grown: 0.09 };

export const INCUBATOR = {
  name: 'Incubator',
  recipe: [['wood', 40], ['fiber', 20], ['copper_bar', 2]],
  desc: 'A warm box of straw. Put it in your coop with an egg inside. A chick hatches in 3 days, a duckling in 4.',
};
