// Phase 2 "modern touches" (director 2026-12-21): cordless tools, a pocket phone, modern furniture and snacks, and a
// few modern things in town. Pure data. Every brand is fictional. The traditional tools, the rustic village and the
// lantern story stay exactly as they are: all of this is optional and comes on top.
//   Sparrowcell     cordless tools (Marta's smithy counter, after a gold tool)
//   Brightline      the pocket phone, modern home goods and snacks (a counter at Fernsby General Store)
//   Valley Co-op    the charge & call kiosk on the square (the same co-op as the energy catalogue)
// World rules live in src/world/modernWorld.js, art in src/gfx/modernSprites.js and src/gfx/modernIcons.js.

/**
 * Cordless tools. Each one is the same tool as its `base` (so every existing tool rule still applies) at gold
 * strength, plus: an area (tiller 3x3 ahead, sprayer a 3-tile line, trimmer a 3-tile arc), extra hits per swing
 * (chainsaw, drill), and a battery of `cells` charges. A charge is spent per tile that the tool actually changes
 * (or per cut / per rock). Player energy per use is `energy` (gold tools cost 1 per tile). A flat battery stops the
 * tool until it is charged: overnight at home (farm power if you have it, otherwise the house mains) or at the
 * Valley Co-op kiosk in the village square.
 */
export const MODERN_TOOLS = {
  cordless_tiller: {
    name: 'Cordless Tiller', base: 'hoe', area: 'square', cells: 54, energy: 1, kwh: 0.36, price: 15000,
    desc: 'Sparrowcell T-9 battery tiller. Turns a 3x3 patch ahead of you in one pass.',
  },
  pressure_sprayer: {
    name: 'Pressure Sprayer', base: 'watering_can', area: 'line', cells: 90, energy: 1, kwh: 0.25, capacity: 120, price: 14000,
    desc: 'Sparrowcell PS-12 backpack sprayer. Waters three tiles in a line. Holds 120. Refill it at water or a well.',
  },
  cordless_chainsaw: {
    name: 'Cordless Chainsaw', base: 'axe', bonusHits: 4, cells: 30, energy: 0, kwh: 0.18, price: 16000,
    desc: 'Sparrowcell CS-16 chainsaw. Fells a tree in a cut or two and costs no energy while the battery lasts.',
  },
  hammer_drill: {
    name: 'Rotary Hammer Drill', base: 'pickaxe', bonusHits: 4, cells: 36, energy: 0, kwh: 0.18, price: 16000,
    desc: 'Sparrowcell HD-8 hammer drill. Splits rock and ore fast and costs no energy while the battery lasts.',
  },
  string_trimmer: {
    name: 'String Trimmer', base: 'scythe', area: 'arc', cells: 120, energy: 0, kwh: 0.15, price: 6000,
    desc: 'Sparrowcell ST-5 trimmer. Cuts weeds and harvests across a 3-tile arc in front of you.',
  },
};
export const MODERN_TOOL_IDS = Object.keys(MODERN_TOOLS);
/** Gold strength (data/mines.js TOOL_TIERS index 3): never offered for another upgrade. */
export const MODERN_TOOL_TIER = 3;
/** The farm's (or the house's) charger, per tool. */
export const CHARGER_KW = 0.5;
/** Kiosk top-up price per kWh (the house mains use the Co-op import price, data/energy.js TARIFF). */
export const KIOSK_PRICE_PER_KWH = 40;
export const KIOSK_MIN_FEE = 5;

/** The pocket phone (Brightline). Opens the phone; the Farm Link app needs the relay satellite (T6). */
export const PHONE = { id: 'pocket_phone', name: 'Brightline Pocket', price: 1500 };
/** Ambrose brings phone orders with the morning post. One fee per morning's parcel, however many orders. */
export const DELIVERY_FEE = 40;

/**
 * Shops you can ring. `shop` is a data/shops.js id; `pick` keeps the supplies (no tools, kits or gear: those you
 * collect in person). Prices are the counter prices; the parcel costs DELIVERY_FEE on top.
 */
export const CONTACTS = [
  { id: 'general_store', name: 'Fernsby General Store', who: 'Odile', shop: 'general_store', hello: 'Seeds and supplies with the morning post.', pick: (id, it) => ['seed', 'fertilizer', 'supply', 'craftable'].includes(it.category) && it.stack > 1 },
  { id: 'carpenter', name: 'Birchwhistle Carpentry', who: 'Hazel', shop: 'carpenter', hello: 'Timber and stone, stacked by the mailbox.', pick: (id, it) => ['resource', 'craftable'].includes(it.category) && it.stack > 1 && !it.building },
  { id: 'blacksmith', name: 'Ironroot Smithy', who: 'Marta', shop: 'blacksmith', hello: 'Ore, coal and bars. Mind the weight, says Ambrose.', pick: (id, it) => ['material', 'supply'].includes(it.category) && it.stack > 1 },
];

/** Modern snacks (existing buff kinds only: speed). Sold at the Brightline counter and the vending machine. */
export const MODERN_FOODS = {
  iced_coffee: { name: 'Iced Coffee', price: 45, energy: 40, buff: { speed: 150 }, buy: 120, desc: 'Cold brew over ice in a tall cup. You walk faster for a while.' },
  energy_bar: { name: 'Energy Bar', price: 50, energy: 75, buy: 150, desc: 'Oats, nuts and honey pressed into a bar. Fits in any pocket.' },
};

/**
 * Modern furniture, in the same cozy pixel style. Same shape as data/furniture.js entries (merged into FURNITURE
 * there). use: a stock furniture use (sit, lamp, clock); mod: a modern use handled by world/interactions.js
 * (tv, laptop, coffee, fridge, record, speaker). light: lamp radius in px.
 */
const F = (name, price, fw, fh, spot = 'floor', extra = {}) => ({ name, price, fw, fh, solid: spot !== 'flat', spot, use: null, rotates: false, modern: true, ...extra });
export const MODERN_FURNITURE = {
  flat_tv: F('Flat TV', 4500, 2, 1, 'floor', { mod: 'tv' }),
  laptop_desk: F('Laptop Desk', 3800, 2, 1, 'floor', { mod: 'laptop' }),
  espresso_machine: F('Espresso Machine', 2400, 1, 1, 'floor', { mod: 'coffee' }),
  mini_fridge: F('Mini Fridge', 2800, 1, 1, 'floor', { mod: 'fridge' }),
  led_floor_lamp: F('LED Floor Lamp', 1200, 1, 1, 'floor', { use: 'lamp', light: 60 }),
  modern_sofa: F('Modern Sofa', 3200, 2, 1, 'floor', { use: 'sit' }),
  bean_bag: F('Bean Bag', 900, 1, 1, 'floor', { use: 'sit' }),
  record_shelf: F('Record Shelf', 2600, 2, 1, 'floor', { mod: 'record' }),
  concrete_planter: F('Concrete Planter', 500, 1, 1),
  geo_rug: F('Geometric Rug', 1100, 3, 2, 'flat'),
  wall_speaker: F('Wall Speaker', 1400, 1, 1, 'wall', { mod: 'speaker' }),
  digital_clock: F('Digital Clock', 700, 1, 1, 'wall', { use: 'clock' }),
  patio_lounger: F('Patio Lounger', 1500, 2, 1, 'outdoor', { use: 'sit' }),
};

/** Labels for the prompt bubble (MapState) and the furniture menu (interactions). */
export const MODERN_USE = {
  tv: { label: 'Watch', option: 'Watch TV' },
  laptop: { label: 'Laptop', option: 'Open the laptop' },
  coffee: { label: 'Coffee', option: 'Pull an espresso' },
  fridge: { label: 'Fridge', option: 'Open the fridge' },
  record: { label: 'Play', option: 'Put a record on' },
  speaker: { label: 'Music', option: 'Play some music' },
};
/** The espresso machine: once a day, a small pick-me-up. */
export const ESPRESSO_ENERGY = 20;

export const MODERN_LINES = {
  tv: [
    'The Wend Valley weather presenter points at a cloud shaped like a cabbage. Nobody in the studio laughs.',
    'A cooking show. Today: twelve things to do with a radish. Number nine is "plant it again".',
    'A nature programme about bees. Fennick would have opinions.',
    'Late-night reruns of a quiz show. You get three answers right and feel very clever.',
  ],
  record: ['The needle drops and a warm, crackly fiddle tune fills the room.', 'You flip the record. Side B is all rain sounds and a slow piano.'],
  speaker: ['Soft guitar drifts from the speaker. The house feels a little bigger.', 'The speaker plays the valley radio: a farm report, then a waltz.'],
};

/** Town touches (village.js modernTouches): what they say when you look. */
export const SHELTER_LINES = [
  'WEND VALLEY SHUTTLE - Thistledown Bridge stop.',
  'Eastbound service resumes when the east road is rebuilt. Timetable: "Soon." Someone has added: "Very soon?"',
];
export const BIKE_LINES = ['A row of bicycles. One has a basket full of turnips, one has a bell shaped like a frog.'];

/** The vending machine by the Copper Kettle (shops.js 'vending'). */
export const VENDING_STOCK = [['iced_coffee', MODERN_FOODS.iced_coffee.buy + 20], ['energy_bar', MODERN_FOODS.energy_bar.buy + 20]];

/**
 * Texts from friends (MIN_TEXT_HEARTS or more). Each morning with a phone in your bag there is a TEXT_CHANCE that one
 * friend sends a line they haven't sent before. Short, warm, in character.
 */
export const MIN_TEXT_HEARTS = 6;
export const TEXT_CHANCE = 0.45;
export const VILLAGER_TEXTS = {
  odile: ['Pip wants to know if your cow has a name. He has suggested eleven.', 'New seed packets in tomorrow. I put two aside for you.'],
  bram: ['Carved you a little duck. It looks more like a potato. Come and see.', 'River is high today. Good day to stay on the bank and whittle.'],
  marta: ['Kept the forge hot late. Bring me something worth hammering.', 'Tobin says I should "use emojis". I have no idea what that means.'],
  tobin: ['Rebuilt a motor from scrap last night. It hums now. Very proud.', 'If your chainsaw rattles, bring it by. Probably the chain.'],
  hazel: ['Spare offcuts by the yard if you want kindling.', 'Maple drew your farm. The cows are purple. It is a masterpiece.'],
  ines: ['Drink some water today. Doctor\'s orders.', 'Quiet morning at the clinic. Enjoying it while it lasts.'],
  calla: ['Slept nine hours. A personal record. Feel like a new nurse.', 'If you see a grey cat by the clinic, his name is Biscuit. He is not ours.'],
  merrit: ['Stew\'s on. Save room.', 'Someone left a fiddle string in the pie. Sorrel denies everything.'],
  june: ['Testing a new tart. I need an honest mouth. You have one.', 'Your vegetables made it into tonight\'s special. Thought you\'d like to know.'],
  lio: ['The light on the river this morning! I painted it badly and loved every minute.', 'Can I paint your barn some day? Just the barn. You can be in it if you stand still.'],
  sorrel: ['Wrote a tune about your farm. It is mostly about the chickens.', 'Playing at the Kettle tonight. Come heckle.'],
  rosalind: ['Aldous wants to "modernise" the notice board. I have hidden the drawing pins.', 'Sweet peas are up. Come and smell them before the bees get them all.'],
  corwin: ['Fish are biting by the bridge. Don\'t tell Nell I told you.', 'Saw an eel as long as a rowing oar. Honest.'],
  nell: ['Grandpa says fish don\'t text. I say they would if they had thumbs.', 'Caught a sunfish. Let it go. Felt good about it.'],
  dessa: ['Clear skies tonight. Look east after ten.', 'Counted forty-one meteors last night. Then I fell asleep.'],
  ambrose: ['Your parcel was very heavy today. I was very brave.', 'If you ever send a postcard, send it to me. Nobody ever does.'],
};
