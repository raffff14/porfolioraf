// Shop stock. Pure data. Prices are what the player pays. `seasons` limits an entry to those seasons.
import { FESTIVALS } from './festivals.js';
import { CROPS } from './crops.js';
import { SEED_PRICES } from './items.js';
import { ENERGY_PRICES, T1_DEVICES } from './energy.js';
import { SMART_DEVICES } from './smarthome.js';
import { ROBOT_PRICES } from './robots.js';
import { INDUSTRY_PRICES } from './industry.js';
import { REPAIR_KIT_PRICE } from './research.js';
import { SPACE_PRICES } from './space.js';
import { LIVESTOCK_PRICES, BUILDINGS } from './animals.js';
import { FURNITURE, WALLPAPERS, FLOORS, WALL_PRICE, FLOOR_PRICE } from './furniture.js';
import { CLOTHING, clothingId } from './wardrobe.js';
import { FARM_STRUCTURES } from './house.js';

const seedStock = Object.entries(CROPS).map(([id, c]) => ({ item: c.seed, price: SEED_PRICES[id], seasons: c.seasons }));

export const SHOPS = {
  energy_catalogue: {
    name: 'Valley Co-op Energy Catalogue',
    greeting: 'Same-day delivery. Panels need an inverter.',
    stock: T1_DEVICES.map((id) => ({ item: id, price: ENERGY_PRICES[id] })),
  },
  smart_catalogue: {
    name: 'Hearthline Smart Farm Catalogue',
    greeting: 'Sensors, pumps and the hub to run them.',
    stock: Object.keys(SMART_DEVICES).map((id) => ({ item: id, price: ENERGY_PRICES[id] })),
  },
  general_store: {
    name: 'Fernsby General Store',
    greeting: 'Seeds, sundries and good advice. Take your time.',
    stock: [
      ...seedStock,
      { item: 'basic_fertilizer', price: 100 },
      { item: 'quality_fertilizer', price: 150 },
      { item: 'torch', price: 25 },
      { item: 'herbal_salve', price: 100 }, // M5
      { item: 'fishing_rod', price: 400 }, // M4
      { item: 'bait', price: 5 },
    ],
  },
  tinkerfield_catalogue: {
    name: 'Tinkerfield Robotics Catalogue',
    greeting: 'Every robot needs a dock. Crates keep the harvest tidy.',
    stock: Object.entries(ROBOT_PRICES).map(([item, price]) => ({ item, price })),
  },
  ironwheel_catalogue: {
    name: 'Ironwheel Industrial Catalogue',
    greeting: 'Belts, arms and machines. All of it runs on your farm power.',
    stock: Object.entries(INDUSTRY_PRICES).map(([item, price]) => ({ item, price })),
  },
  livestock_catalogue: {
    name: 'Hollowbrook Livestock (Theo\'s farm)',
    greeting: 'Healthy young animals, hay and tools. Odile takes the order, Theo drives them over.',
    stock: Object.entries(LIVESTOCK_PRICES).map(([id, price]) => ({ item: ['hay', 'milk_pail', 'shears'].includes(id) ? id : `${id}_crate`, price })),
  },
  skyward_catalogue: {
    name: 'Skyward Orbital Catalogue',
    greeting: 'Rideshare launches every Sunday. Register your kit at your ground station.',
    stock: Object.entries(SPACE_PRICES).map(([item, price]) => ({ item, price })),
  },
  // M3: these open only while their keeper is on duty (talk to them)
  blacksmith: {
    name: 'Ironroot Smithy',
    greeting: 'Ore, coal, bars. Pay at the anvil.',
    stock: [
      { item: 'coal', price: 150 },
      { item: 'copper_ore', price: 75 },
      { item: 'copper_bar', price: 240 },
      { item: 'iron_ore', price: 150 }, // M5
      { item: 'iron_bar', price: 480 },
      { item: 'rusty_blade', price: 50 },
      { item: 'copper_dirk', price: 600 },
      { item: 'copper_sword', price: 1200 },
      { item: 'oak_cudgel', price: 900 },
      { item: 'iron_dirk', price: 2800 },
      { item: 'iron_sword', price: 4000 },
      { item: 'leather_boots', price: 500 },
      { item: 'ridge_boots', price: 1500 },
      { item: 'glow_ring', price: 800 },
      { item: 'guard_ring', price: 1200 },
      { item: 'vigor_ring', price: 1500 },
      { item: 'repair_kit', price: REPAIR_KIT_PRICE }, // T7: Tobin's kits
      { item: 'research_desk', price: 1000 },
    ],
  },
  carpenter: {
    name: 'Birchwhistle Carpentry',
    greeting: 'Timber cut fresh this week.',
    stock: [
      { item: 'coop_kit', price: BUILDINGS.coop.price }, // M4: Hazel's crew builds it
      { item: 'barn_kit', price: BUILDINGS.barn.price },
      { item: 'wood', price: 10 },
      { item: 'hardwood', price: 80 },
      { item: 'stone', price: 15 },
      { item: 'clay', price: 60 },
      { item: 'wood_fence', price: 20 },
      { item: 'chest', price: 450 },
    ],
  },
  clinic: {
    name: 'Willowmere Clinic',
    greeting: 'Rest is free. Tonics are not.',
    stock: [
      { item: 'herb_tea', price: 80 },
      { item: 'energy_tonic', price: 500 },
    ],
  },
  tavern: {
    name: 'The Copper Kettle',
    greeting: "Today's menu is on the board.",
    rotate: 4, // a different 4 dishes each day
    stock: [
      { item: 'herb_tea', price: 60 },
      { item: 'honey_cake', price: 240 },
      { item: 'mushroom_stew', price: 300, seasons: ['spring', 'fall', 'winter'] },
      { item: 'berry_tart', price: 340, seasons: ['summer', 'fall'] },
      { item: 'roast_corn', price: 180, seasons: ['summer', 'fall'] },
      { item: 'fish_pie', price: 400 },
    ],
  },
};

/**
 * Entries available in a season. Shops with `rotate: n` show n of them, chosen per day by `dayKey`
 * (any integer that changes daily; omit it to list everything).
 */
// M6: each festival's stall (only reachable on the day)
for (const [id, f] of Object.entries(FESTIVALS)) {
  if (!f.shop) continue;
  SHOPS[`festival_${id}`] = { name: `${f.name} Stall`, greeting: 'Festival goods - only today!', stock: f.shop.map(([item, price]) => ({ item, price })) };
}

export function stockFor(shopId, season, dayKey = null) {
  const shop = SHOPS[shopId];
  if (!shop) return [];
  const list = shop.stock.filter((e) => !e.seasons || e.seasons.includes(season));
  if (!shop.rotate || dayKey == null || list.length <= shop.rotate) return list;
  // deterministic shuffle by day
  let s = (Math.imul(dayKey + 1, 2654435761) ^ 0x5bd1e995) >>> 0;
  const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296);
  const order = list.map((e) => ({ e, r: rnd() })).sort((a, b) => a.r - b.r);
  return order.slice(0, shop.rotate).map((o) => o.e).sort((a, b) => list.indexOf(a) - list.indexOf(b));
}

// ---- M7: home and wardrobe catalogues, new farm structures --------------------------------------
SHOPS.carpenter.stock.splice(2, 0, ...Object.entries(FARM_STRUCTURES).map(([id, b]) => ({ item: `${id}_kit`, price: b.price })));
SHOPS.furniture_catalogue = {
  name: 'Birchwhistle Home Catalogue',
  greeting: 'Made in the workshop out back. Delivered to your bag.',
  stock: Object.entries(FURNITURE).map(([item, f]) => ({ item, price: f.price })),
};
SHOPS.decor_catalogue = {
  name: 'Birchwhistle Papers & Floors',
  greeting: 'One roll does a whole room.',
  stock: [...Object.keys(WALLPAPERS).map((id) => ({ item: `wall_${id}`, price: WALL_PRICE })), ...Object.keys(FLOORS).map((id) => ({ item: `floor_${id}`, price: FLOOR_PRICE }))],
};
SHOPS.clothing_catalogue = {
  name: 'Fernsby Threads',
  greeting: 'Odile sews them. Odile also judges your choices, silently.',
  stock: CLOTHING.filter(([, , price]) => price > 0).map(([part, piece, price]) => ({ item: clothingId(part, piece), price })),
};
SHOPS.festival_blossom_fair?.stock.push({ item: clothingId('hat', 'flowercrown'), price: 300 });

// ---- market day: Bram's river cart (Mondays by the bridge). The full pool; World.marketTraderStock() picks the week's few.
import { MARKET_TRADER_POOL } from './market.js';
SHOPS.market_trader = {
  name: "Bram's River Cart",
  greeting: 'Up from the barges this morning. Have a rummage.',
  stock: MARKET_TRADER_POOL,
};

// ---- Phase 2 romance (data/romance.js): Odile's posies and Marta's band appear once SHOP_GATE opens them
// (World keeps the gate in step with the loaded game: 8 hearts with a candidate / courting someone).
import { ROMANCE, SHOP_GATE } from './romance.js';
SHOPS.general_store.stock.push({ item: ROMANCE.posy, price: ROMANCE.posyPrice, get seasons() { return SHOP_GATE.posy ? undefined : []; } });
SHOPS.blacksmith.stock.push({ item: ROMANCE.keepsake, price: ROMANCE.keepsakePrice, get seasons() { return SHOP_GATE.keepsake ? undefined : []; } });

// ---- Phase 2 modern touches (data/modern.js) ---------------------------------------------------
// Sparrowcell cordless tools at Marta's (after a gold tool), the Brightline counter at Fernsby's, the vending machine
// by the Copper Kettle. The modern furniture is also in the Birchwhistle catalogue (it is FURNITURE).
import { MODERN_TOOLS, MODERN_FURNITURE, MODERN_FOODS, PHONE, VENDING_STOCK } from './modern.js';
SHOPS.cordless_tools = {
  name: 'Sparrowcell Cordless (at Ironroot)',
  greeting: 'Batteries charge overnight at home, or at the Co-op kiosk.',
  stock: Object.entries(MODERN_TOOLS).map(([item, t]) => ({ item, price: t.price })),
};
SHOPS.modern_goods = {
  name: 'Brightline Counter (at Fernsby)',
  greeting: 'Phones, snacks and things for a modern home.',
  stock: [
    { item: PHONE.id, price: PHONE.price },
    ...Object.entries(MODERN_FOODS).map(([item, f]) => ({ item, price: f.buy })),
    ...Object.entries(MODERN_FURNITURE).map(([item, f]) => ({ item, price: f.price })),
  ],
};
SHOPS.vending = {
  name: 'Wend Valley Refreshments',
  greeting: 'Exact change appreciated. Change given anyway.',
  stock: VENDING_STOCK.map(([item, price]) => ({ item, price })),
};

// ---- Phase 3 mines: Marta sells the smallest bomb (data/deep.js) ----
import { POPPER_PRICE } from './deep.js';
SHOPS.blacksmith.stock.push({ item: 'pip_popper', price: POPPER_PRICE });

// ---- Phase 3 crops: fruit tree saplings, all year round (data/orchard.js) -------------------------
import { FRUIT_TREES, saplingId } from './orchard.js';
SHOPS.general_store.stock.push(...Object.entries(FRUIT_TREES).map(([id, t]) => ({ item: saplingId(id), price: t.sapling })));

// ---- Phase 4 festivals: from year 2 a festival's stall also carries that year's theme piece (data/festivalYears.js).
// The plain stall stays as it was; World.festivalShopId picks the themed one.
import { THEMES } from './festivalYears.js';
import { ITEMS as ALL_ITEMS } from './items.js';
for (const [fid, list] of Object.entries(THEMES)) {
  const base = SHOPS[`festival_${fid}`];
  if (!base) continue;
  for (const t of list) {
    if (!t.piece) continue;
    const plain = base.stock.map((e) => (ALL_ITEMS[e.item]?.category === 'seed' ? { ...e, seasons: [FESTIVALS[fid].season] } : e));
    SHOPS[`festival_${fid}_${t.id}`] = { ...base, stock: [{ item: t.piece[0], price: t.piece[1] }, ...plain] };
  }
}
