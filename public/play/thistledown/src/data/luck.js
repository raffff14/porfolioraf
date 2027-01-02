// Daily luck (Phase 1): five bands, rolled per save seed + day (systems/Luck.js). Pure data.
// The weights are symmetric around 'good' (score 0) and every effect is linear in the score, so a year of luck
// averages out to an ordinary day: luck moves the *spread* of a season's finds, not the economy.
// Effects (all small):
//   fishBite      multiplier on the bite wait (lower = faster)
//   fishTreasure  multiplier on the fishing-treasure chance (data/collections.js FISH_TREASURE)
//   crateFind     multiplier on the mine-crate artifact chance (CRATE_ARTIFACT)
//   forage        extra (or fewer) forage spawns per map in the morning spawn
//   digSpots      extra (or fewer) dig spots per map in the morning spawn
//   digFind       > 0: chance a dug-up lump of clay is re-dug once; < 0: chance a find crumbles to clay
//   geodeFind     the same for geodes (quartz is the dud)
//   gemExtra      chance a normal mine floor gets one more gem node
//   gemDull       chance one gem node on a floor is plain quartz instead

export const LUCK_BANDS = [
  { id: 'poor', name: 'Poor', score: -2, weight: 10, color: '#7a6a8a',
    fx: { fishBite: 1.16, fishTreasure: 0.5, crateFind: 0.5, forage: -2, digSpots: -1, digFind: -0.3, geodeFind: -0.3, gemExtra: 0, gemDull: 0.6 } },
  { id: 'fair', name: 'Fair', score: -1, weight: 22, color: '#8a8a70',
    fx: { fishBite: 1.08, fishTreasure: 0.75, crateFind: 0.75, forage: -1, digSpots: 0, digFind: -0.15, geodeFind: -0.15, gemExtra: 0, gemDull: 0.3 } },
  { id: 'good', name: 'Good', score: 0, weight: 36, color: '#5a8a4a',
    fx: { fishBite: 1, fishTreasure: 1, crateFind: 1, forage: 0, digSpots: 0, digFind: 0, geodeFind: 0, gemExtra: 0, gemDull: 0 } },
  { id: 'great', name: 'Great', score: 1, weight: 22, color: '#3d8a8a',
    fx: { fishBite: 0.92, fishTreasure: 1.25, crateFind: 1.25, forage: 1, digSpots: 0, digFind: 0.15, geodeFind: 0.15, gemExtra: 0.3, gemDull: 0 } },
  { id: 'golden', name: 'Golden', score: 2, weight: 10, color: '#c89a2a',
    fx: { fishBite: 0.84, fishTreasure: 1.5, crateFind: 1.5, forage: 2, digSpots: 1, digFind: 0.3, geodeFind: 0.3, gemExtra: 0.6, gemDull: 0 } },
];

/**
 * How the day's luck shows itself from the farmhouse window. Original, whimsical, no technology.
 * `winter` lines replace the thistledown in the snowy season.
 */
export const LUCK_SIGNS = {
  poor: {
    any: [
      'The thistledown hangs damp on the window frame and will not fly at all.',
      'A crow sits on the fence post facing the wrong way, and it knows it.',
      'The kettle sulked for ages before it sang this morning.',
    ],
    winter: ['The frost on the window grew in grumpy, crooked lines overnight.'],
  },
  fair: {
    any: [
      'A few wisps of thistledown drift past the window, then think better of it.',
      'The sparrows on the sill are arguing more than singing.',
    ],
    winter: ['The frost ferns on the glass only reach halfway up the pane.'],
  },
  good: {
    any: [
      'Thistledown drifts past the farmhouse window at an easy, ordinary pace.',
      'A robin hops along the sill, does a little bow, and leaves.',
    ],
    winter: ['Neat frost ferns cover the window, every one of them pointing up.'],
  },
  great: {
    any: [
      'Thistledown is dancing past the window in little spirals.',
      'Two magpies sit on the gate and both of them look pleased with you.',
    ],
    winter: ['The frost on the window has drawn a perfect star in the corner.'],
  },
  golden: {
    any: [
      'A whole cloud of thistledown sails past the window, glinting gold in the sun.',
      'A seed-puff drifts in through the open window and lands right on your nose.',
    ],
    winter: ['Sunlight catches the frost on the glass and the whole window glitters gold.'],
  },
};

/** What the luck means for the day, in one skimmable line. */
export const LUCK_ADVICE = {
  poor: 'Not a day for chasing treasure. A good day for tending the farm.',
  fair: 'Finds may be a little thin today. Steady work pays.',
  good: 'An ordinary, honest day. Anything is worth a try.',
  great: 'Fish bite quicker and the ground gives up more. Worth a dig or a cast.',
  golden: 'A rare golden day! Fish, dig, forage or try the deep mines.',
};
