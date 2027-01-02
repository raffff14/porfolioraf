// Phase 4: the five Old Ones (legendary fish, one catch each per save) and the river finds Bram's cart turns up.
// Pure data with no imports (items.js, Fishing.js, market.js and legendWorld.js read it).
// The Old Ones are NOT in FISH: the ordinary bite table, the fish log count and "Catch every kind of fish" ignore them.
// Lore rule: nothing here touches the Wayfinder Lanterns.

const H = (h) => h * 60;

/**
 * map + water: where. hours: minutes of day [from, to). weather: allowed kinds. tide: sea only.
 * difficulty 5.3-5.9 (ordinary fish stop at 5; past 6 an average player almost never lands one); moods: the fight changes temper every MOOD_SECONDS.
 * hint: shown before any rumour is heard. sign: the line of text while it is near.
 * rumours: [villager, what they say, the short fact the log keeps].
 */
export const LEGENDS = {
  grandmother_moss: {
    name: 'Grandmother Moss', price: 1600, map: 'farm', water: 'pond', seasons: ['spring'], hours: [H(6), H(10)], weather: ['rain', 'storm'],
    difficulty: 5.3, behavior: 'sinker', moods: ['sinker', 'steady', 'sinker', 'burst'], size: [70, 95],
    tale: 'So old that moss grows down her back. She was in the pond before the farm had a name.',
    hint: 'Older than the farm, and never far from it.',
    sign: 'A broad green shadow settles under your line.',
    rumours: [
      ['agnes', 'Your pond is older than your farm. Something in it is older than both. We called her Grandmother.', 'Farm pond'],
      ['corwin', 'Grandmother Moss only stirs in spring, and only before ten. She keeps old-lady hours.', 'spring, before 10 am'],
      ['nell', 'I saw a back like a mossy log in your pond once. It was pouring. It was NOT a log.', 'rain'],
    ],
  },
  the_ferryman: {
    name: 'The Ferryman', price: 1800, map: 'village', water: 'river', seasons: ['summer'], hours: [H(19), H(23)], weather: ['sunny', 'cloudy', 'wind'],
    difficulty: 5.4, behavior: 'burst', moods: ['steady', 'burst'], size: [110, 150],
    tale: 'He swims the Wend from bank to bank at dusk, back and forth, as if someone were waiting to cross.',
    hint: 'He crosses and crosses, and never gets anywhere.',
    sign: 'A long bronze shape glides across the river, bank to bank.',
    rumours: [
      ['bram', 'There is a fish by the village bridge that crosses the Wend all evening. Barge folk call him the Ferryman.', 'Village river'],
      ['corwin', 'The Ferryman works summer evenings. Seven till eleven, regular as a clock.', 'summer, 7 to 11 pm'],
      ['sorrel', 'I play on the bridge on dry summer nights. Something long keeps time below. Never when it rains.', 'dry weather'],
    ],
  },
  tarn_mirror: {
    name: 'The Tarn Mirror', price: 2000, map: 'ridge', water: 'lake', seasons: ['summer'], hours: [H(12), H(18)], weather: ['rain', 'storm'],
    difficulty: 5.6, behavior: 'burst', moods: ['burst', 'steady'], size: [60, 85],
    tale: 'Its scales are so bright that you see the sky in them, and the sky is always a stormy one.',
    hint: 'Some water shows you a sky that is not there.',
    sign: 'The water flashes silver, as if the sky had blinked.',
    rumours: [
      ['marta', 'Went up to the ridge tarn to cool off. Saw my own face looking back, with fins.', 'Ridge tarn'],
      ['dessa', 'On summer afternoons the tarn flashes when there is no sun at all. I wrote down the hours: noon to six.', 'summer, noon to 6 pm'],
      ['rowan', 'That bright fish in the tarn? It comes up for rain. The harder the better.', 'rain or storm'],
    ],
  },
  old_cinderback: {
    name: 'Old Cinderback', price: 2200, map: 'hearthwood', water: 'lake', seasons: ['fall'], hours: [H(16), H(21)], weather: ['cloudy', 'wind', 'fog'],
    difficulty: 5.6, behavior: 'darting', moods: ['darting', 'steady'], size: [80, 120],
    tale: 'His back glows like banked coals when the leaves come down. The lake steams a little where he rests.',
    hint: 'When the leaves fall, look for warm water.',
    sign: 'A dull red glow slides by, deep down. The water feels warm.',
    rumours: [
      ['fennick', 'I followed a warm patch around the Hearthwood lake for an hour. It turned and looked at me.', 'Hearthwood lake'],
      ['corwin', 'Cinderback waits for fall, and for the light to go. Four till nine. I had him on once. Once.', 'fall, 4 to 9 pm'],
      ['lio', 'I tried to paint that red glow in the lake. Grey, windy days only. Sun or rain and it hides.', 'cloud, wind or fog'],
    ],
  },
  pale_admiral: {
    name: 'The Pale Admiral', price: 2400, map: 'wendmouth', water: 'sea', seasons: ['winter'], hours: [H(17), H(24)], weather: ['sunny', 'cloudy', 'snow', 'fog'], tide: 'high',
    difficulty: 5.9, behavior: 'steady', moods: ['steady', 'burst', 'sinker'], size: [130, 180],
    tale: 'White as sailcloth, with a crest like a hat. The herring part to let him by.',
    hint: 'The cold sea has its own officers.',
    sign: 'Something white and very large passes in review.',
    rumours: [
      ['bram', 'Off Wendmouth Strand there is a white fish with a crest. My crew salute it. I do not. Much.', 'Wendmouth Strand sea'],
      ['ambrose', 'I walked the strand one winter evening with a late letter. After five, it was. A white fish watched me pass.', 'winter, after 5 pm'],
      ['nell', 'The Admiral needs deep water. Go when the tide is in, or you will be fishing sand.', 'high tide'],
    ],
  },
};
export const LEGEND_ORDER = Object.keys(LEGENDS);
export const mountOf = (id) => `mount_${id}`;
export const MOUNT_PRICE = 100;

export const LEGEND_RULES = {
  letterAt: 5, // ordinary fish caught before Corwin writes about the Old Ones; none of them bites before his letter
  chance: 0.06, // per cast while one is near
  bait: 0.02, // more with bait on the hook
  luck: 0.01, // x the day's luck score (-2..2)
  rumourOdds: 50, // % chance a day that a villager with a rumour you have not heard tells it
};
export const MOOD_SECONDS = 4;

export const LEGEND_LETTER = "A letter from Corwin: \"You fish like you mean it, so here it is. Five old ones live in these waters, and each is only ever caught once. Folk have stories about them. Ask around, and keep notes in your Log. - Corwin\"";

// ---- river finds: small things that only Bram's cart sells -----------------------------------------------
const decor = (name, price, desc) => ({ name, category: 'decor', price, stack: 99, decor: true, desc });
export const RIVER_ITEMS = {
  glass_float: decor('Glass Net Float', 90, 'A green glass ball in a rope net. It has seen more of the river than most people.'),
  barge_bottle: decor('Barge in a Bottle', 130, 'A tiny river barge inside a bottle. Nobody will say how it got in.'),
  brass_spyglass: decor('Brass Spyglass', 150, 'On a little stand, pointed at nothing much. Lovely all the same.'),
  painted_oar: decor('Painted Oar', 80, 'Stood upright in a stone, painted with roses the way the barge folk do it.'),
  otter_carving: decor('Carved Otter', 110, 'A wooden otter holding a wooden fish. It looks very pleased with itself.'),
  fog_bell: decor('Fog Bell', 120, 'A bronze bell from an old barge, for days when you cannot see the bank.'),
  bargemans_brew: { name: "Bargeman's Brew", category: 'food', price: 70, stack: 999, edible: true, energy: 120, buff: { fishing: 240, speed: 120 }, desc: 'Black tea, honey and something nobody will name. It steadies the hands.' },
};
/** The new ones that are placed like festival decor. */
export const RIVER_DECOR = Object.keys(RIVER_ITEMS).filter((id) => RIVER_ITEMS[id].decor);
