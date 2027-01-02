// Market day by the bridge: your own stall and Bram's river cart. Pure data, every number tunable here.
// Logic: src/world/marketWorld.js. Shop list: SHOPS.market_trader (data/shops.js). All names are original.
import { CROPS } from './crops.js';
import { SEED_PRICES, ITEMS } from './items.js';
import { FESTIVALS, FESTIVAL_ORDER } from './festivals.js';
import { DISHES } from './cooking.js';
import { FORAGE } from './animals.js';
import { FISH } from './fish.js';

const H = (h, m = 0) => h * 60 + m;

export const MARKET = {
  name: 'Bridge Market',
  weekday: 0, // Clock.WEEKDAYS index: Monday. No festival falls on a Monday and no shop closes that day.
  open: H(8),
  close: H(16), // you can set out goods from 6:00; buyers come 8:00-16:00
  slots: 6, // stacks on your stall
  step: 10, // sales are rolled every ten game minutes
  rollsPerHour: 2, // passers-by who stop at each stack per hour
  baseChance: 0.22, // per passer-by, at a fair price with ordinary demand
  maxChance: 0.85,
  dailyCap: 24, // items sold per market day, whatever the stock: the stall is a bonus, not a money loop
  friendPts: { loved: 12, liked: 8, other: 4 }, // per sale to a villager
  friendCap: 24, // most points one villager can give you at one market
  anonWeight: 1.5, // weight of a buyer from out of town (no friendship)
  crowd: { base: 0.7, per: 0.08, max: 1.3 }, // demand from the number of villagers at the market
  wet: 0.8, // demand on a rainy / snowy market
  visitors: { fair: 10, wet: 4 }, // villagers who come by, drawn from the regulars
  // who may come browsing (shop keepers stay at their counters)
  regulars: ['tobin', 'agnes', 'rowan', 'maple', 'calla', 'june', 'lio', 'sorrel', 'aldous', 'rosalind', 'wren', 'corwin', 'nell', 'fennick', 'theo', 'dessa', 'ambrose'],
  // two visiting waves; each visitor arrives up to 30 min late and may leave up to 20 min early
  shifts: [[H(8, 30), H(11, 20)], [H(12, 30), H(15, 30)]],
  // where browsers stand: the paved corner, clear of both stall fronts (52,24 and 55,23 stay free for you)
  spots: [
    { x: 54, y: 23, dir: 'up' }, { x: 56, y: 23, dir: 'up' }, { x: 52, y: 25, dir: 'up' },
    { x: 55, y: 25, dir: 'up' }, { x: 58, y: 24, dir: 'left' }, { x: 53, y: 25, dir: 'up' },
  ],
  // who runs the stalls, standing at the side so they show (the awning hides anyone behind a stall):
  // Bram brings the river cart, Pip minds your stall
  staff: {
    bram: { x: 57, y: 22, dir: 'left', time: H(7, 30), until: H(16, 10) },
    pip: { x: 50, y: 23, dir: 'right', time: H(7, 40), until: H(16) },
  },
  trader: 'bram',
  minder: 'pip',
};

/** Price steps for a displayed stack. mult = price / shipping value; pull = how strongly buyers bite. */
export const PRICE_STEPS = [
  { id: 'bargain', label: '-15%', mult: 0.85, pull: 1.5 },
  { id: 'fair', label: 'Fair', mult: 1.0, pull: 1.0 },
  { id: 'premium', label: '+15%', mult: 1.15, pull: 0.6 },
  { id: 'dear', label: '+30%', mult: 1.3, pull: 0.3 },
];
export const DEFAULT_STEP = 1;

/** What belongs on a market stall (no tools, machines, ore, decor...). */
export const MARKET_CATEGORIES = new Set(['crop', 'forage', 'fish', 'animal', 'food', 'artisan']);
export const FLOWERS = new Set(['sunflower', 'elderflower', 'rosehip']);

/** What the valley wants each season, by kind. 1 = ordinary. */
export const SEASON_DEMAND = {
  spring: { crop: 1.0, forage: 1.15, fish: 0.9, animal: 1.1, food: 1.0, artisan: 1.0, flower: 1.3 },
  summer: { crop: 1.0, forage: 0.9, fish: 1.2, animal: 0.9, food: 0.95, artisan: 1.0, flower: 1.15 },
  fall: { crop: 1.15, forage: 1.0, fish: 1.0, animal: 1.0, food: 1.1, artisan: 1.2, flower: 0.9 },
  winter: { crop: 0.9, forage: 1.0, fish: 1.0, animal: 1.15, food: 1.25, artisan: 1.25, flower: 1.2 },
};
/** Crops and forage sold out of their season (greenhouse, cellar) are a treat. */
export const OUT_OF_SEASON = 1.35;
/** How much one villager at the market lifts demand for something they love / like. */
export const TASTE_LIFT = { loved: 0.25, liked: 0.1, max: 1.8 };
/** Buyer weights by taste (dislikes and hates never buy it). */
export const TASTE_WEIGHT = { loved: 3, liked: 1.8, neutral: 1 };

// ---- Bram's river cart: a small stock that changes every Monday --------------------------------
/** Picks per week from each pool. */
export const TRADER_PICKS = { seeds: 3, pantry: 1, keepsake: 1 };
export const TRADER_SEED_MARKUP = 1.5; // out-of-season seeds, for a greenhouse or next season
export const TRADER_PANTRY_MARKUP = 2; // wild things out of season
export const TRADER_KEEPSAKE_MARKUP = 1.25; // last festival's leftovers (only festivals already past this year)
export const RECIPE_MARKUP = 4; // a recipe card costs four of the dish

export const TRADER_SEEDS = Object.entries(CROPS).map(([id, c]) => ({ item: c.seed, price: Math.round(SEED_PRICES[id] * TRADER_SEED_MARKUP), seasons: c.seasons }));
export const TRADER_PANTRY = Object.entries(FORAGE).filter(([id]) => ITEMS[id]?.price > 0).map(([id, f]) => ({ item: id, price: ITEMS[id].price * TRADER_PANTRY_MARKUP, seasons: f.seasons }));
/** Festival decor, tagged with the festival it came from. */
export const TRADER_KEEPSAKES = FESTIVAL_ORDER.flatMap((fid) => (FESTIVALS[fid].shop || [])
  .filter(([item]) => ITEMS[item]?.category === 'decor')
  .map(([item, price]) => ({ item, price: Math.round(price * TRADER_KEEPSAKE_MARKUP), festival: fid, season: FESTIVALS[fid].season })));
/** Dishes Bram will sell as a recipe card (the ones you otherwise learn from a villager's letter). */
export const TRADER_RECIPES = Object.entries(DISHES).filter(([, d]) => d.learn && d.learn !== 'start').map(([id, d]) => ({ dish: id, price: d.price * RECIPE_MARKUP }));

/** Phase 4, the find of the week: one of these each Monday, `stock` pieces and no more (new items: data/legends.js). */
export const TRADER_FINDS = [
  { item: 'glass_float', price: 420, stock: 2 },
  { item: 'barge_bottle', price: 650, stock: 1 },
  { item: 'brass_spyglass', price: 800, stock: 1 },
  { item: 'painted_oar', price: 380, stock: 2 },
  { item: 'otter_carving', price: 560, stock: 1 },
  { item: 'fog_bell', price: 620, stock: 1 },
  { item: 'bargemans_brew', price: 220, stock: 4 },
  { item: 'glimmer_scale', price: 750, stock: 1 },
  { item: 'heartwood', price: 280, stock: 3 },
  { item: 'river_agate', price: 270, stock: 2 },
  { item: 'painted_tile', price: 320, stock: 1 },
  { item: 'toy_boat', price: 300, stock: 1 },
];

/** Phase 4, the weekly swap: Bram asks for `want` things that can be had that week and offers something from downriver.
 *  worth: what the offer costs in a shop. The swap is worth up to BARTER.shopMult x the goods at shop prices, at least 1 x, but what
 *  you get never SELLS for more than what you handed over (World.marketBarter checks both). */
export const BARTER = { min: 150, max: 320, qty: [2, 12], maxOffer: 25, shopMult: 1.7, wantFrom: 25 };
export const BARTER_OFFERS = [
  { item: 'bait', worth: 5 }, { item: 'quality_fertilizer', worth: 150 }, { item: 'hardwood', worth: 80 }, { item: 'herbal_salve', worth: 100 },
  { item: 'bargemans_brew', worth: 220 }, { item: 'glass_float', worth: 420 }, { item: 'painted_oar', worth: 380 },
];
/** What Bram may ask for in a season, given the day of that season the market falls on: wild things, everyday freshwater
 *  fish, and crops that could already be grown from seed bought on day 1. */
export function barterWants(season, day) {
  const crops = Object.values(CROPS).filter((c) => c.seasons.includes(season) && c.stages.reduce((a, b) => a + b, 0) < day).map((c) => c.produce);
  const forage = Object.keys(FORAGE).filter((id) => FORAGE[id].seasons.includes(season));
  const fish = Object.keys(FISH).filter((id) => FISH[id].seasons.includes(season) && FISH[id].weather === 'any' && FISH[id].difficulty <= 2 && !FISH[id].water.includes('sea'));
  return [...crops, ...forage, ...fish].filter((id) => ITEMS[id]?.price >= BARTER.wantFrom);
}

/** Everything the cart can ever carry, as shop entries (SHOPS.market_trader). */
export const MARKET_TRADER_POOL = [...TRADER_SEEDS, ...TRADER_PANTRY, ...TRADER_KEEPSAKES, ...TRADER_FINDS].map(({ item, price }) => ({ item, price }));

export const TRADER_LINES = {
  greeting: 'Up from the barges this morning. Have a rummage.',
  closed: 'Chalked on the board: RIVER CART - MONDAYS, 8 TO 4. Seeds out of season, finds from downriver.',
};
