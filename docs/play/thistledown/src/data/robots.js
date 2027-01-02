// T3 farm robots. Pure data. Brands are fictional ("Tinkerfield Robotics").
// Energy in kWh, power in kW, speed in tiles per game minute, radius in tiles around the robot's dock.

export const ROBOTS = {
  water_bot: {
    kind: 'water',
    name: 'Tinkerfield Sprout W1 Watering Robot',
    short: 'Watering Robot',
    speed: 3,
    batteryKWh: 0.6,
    moveKWh: 0.0015, // per tile
    actionKWh: 0.002, // per watering
    tank: 30, // waterings per refill (refills at the dock)
    radius: 6,
    desc: 'Rolls between your crops and waters any that are dry. Refills its tank at its dock.',
  },
  harvest_bot: {
    kind: 'harvest',
    name: 'Tinkerfield Gleaner H2 Harvest Robot',
    short: 'Harvest Robot',
    speed: 2.5,
    batteryKWh: 0.8,
    moveKWh: 0.002,
    actionKWh: 0.004,
    hopper: 48, // items carried before unloading
    radius: 6,
    desc: 'Picks ripe crops and unloads them into the nearest Robot Crate.',
  },
  haul_bot: {
    kind: 'haul',
    name: 'Tinkerfield Packmule T1 Transport Robot',
    short: 'Transport Robot',
    speed: 3.5,
    batteryKWh: 0.8,
    moveKWh: 0.002,
    actionKWh: 0.002,
    hopper: 60,
    radius: 8,
    runs: [8 * 60, 12 * 60, 16 * 60, 19 * 60], // also runs whenever a crate is over half full
    desc: 'Carries everything in nearby Robot Crates to the shipping bin.',
  },
  tractor_bot: {
    kind: 'plant',
    name: 'Tinkerfield Furrow AT-1 Autonomous Tractor',
    short: 'Autonomous Tractor',
    speed: 2,
    batteryKWh: 2.4,
    moveKWh: 0.004,
    actionKWh: 0.012, // till + sow
    hopper: 99, // seeds it can carry
    radius: 7,
    hours: [6 * 60, 20 * 60], // works daytime only
    desc: 'Plants the seeds you load into it: uses empty tilled soil first, then tills new ground. Clears dead crops.',
  },
};

export const ROBOT_DEVICES = {
  charging_dock: {
    kind: 'dock',
    name: 'Tinkerfield Charging Dock',
    short: 'Charging Dock',
    loadKW: 0.005, // standby
    chargeKW: 0.6, // per robot charging
    outdoorOnly: true,
    desc: 'Home base for up to 2 robots. Charges them from your farm power. Robots work within reach of their dock.',
  },
};

export const UPGRADES = {
  robot_battery: { name: 'Extended Battery Pack', slot: 'battery', desc: 'Doubles a robot\'s battery.', mult: 2 },
  robot_motor: { name: 'High-Torque Motor', slot: 'motor', desc: 'Robot moves 50% faster.', mult: 1.5 },
  robot_range: { name: 'Long-Range Antenna', slot: 'range', desc: 'Robot works 4 tiles further from its dock.', add: 4 },
};

export const ROBOT_PRICES = {
  charging_dock: 1800,
  robot_crate: 300,
  water_bot: 2400,
  harvest_bot: 3200,
  haul_bot: 2800,
  tractor_bot: 6500,
  robot_battery: 900,
  robot_motor: 800,
  robot_range: 700,
};

export const DOCK_CAPACITY = 2;
export const LOW_BATTERY = 0.2; // head home below this
export const RESUME_BATTERY = 0.95;

// ---------------------------------------------------------------- T4 drones
// Drones are flying robots in the same fleet: same batteries, docks (landing pads), upgrades and robot screen.
// They fly straight lines (no path-finding), park ON their pad, and some fly off the farm ("away").
Object.assign(ROBOTS, {
  crop_drone: {
    kind: 'spread',
    flying: true,
    name: 'Tinkerfield Skylark C3 Crop Drone',
    short: 'Crop Drone',
    speed: 7,
    batteryKWh: 0.5,
    moveKWh: 0.0012,
    actionKWh: 0.003,
    hopper: 99, // fertilizer bags
    radius: 9,
    desc: 'Spreads the fertilizer you load onto empty tilled soil, ready for planting.',
  },
  survey_drone: {
    kind: 'survey',
    flying: true,
    name: 'Tinkerfield Kestrel S1 Inspection Drone',
    short: 'Inspection Drone',
    speed: 8,
    batteryKWh: 0.5,
    moveKWh: 0.0010,
    actionKWh: 0.001,
    radius: 14,
    surveyAt: 6 * 60 + 30, // daily flight; also on request
    desc: 'Flies a morning survey of the farm: counts ripe, dry and failing crops, and marks buried caches worth digging up.',
  },
  delivery_drone: {
    kind: 'deliver',
    flying: true,
    name: 'Tinkerfield Swallow D2 Delivery Drone',
    short: 'Delivery Drone',
    speed: 9,
    batteryKWh: 0.6,
    moveKWh: 0.0010,
    actionKWh: 0.001,
    tripKWh: 0.15, // the off-farm leg to the village and back
    tripMinutes: 40,
    radius: 0,
    hours: [8 * 60, 20 * 60],
    desc: 'Flies a gift to any villager for you. It counts as your gift (weekly limits apply).',
  },
  explore_drone: {
    kind: 'explore',
    flying: true,
    name: 'Tinkerfield Albatross X4 Exploration Drone',
    short: 'Exploration Drone',
    speed: 9,
    batteryKWh: 1.6,
    moveKWh: 0.0012,
    actionKWh: 0.001,
    hopper: 40,
    radius: 0,
    desc: 'Long-range drone. Send it over the places you cannot reach yet; it brings back what it finds.',
  },
});

Object.assign(ROBOT_DEVICES, {
  drone_pad: {
    kind: 'pad',
    name: 'Tinkerfield Landing Pad',
    short: 'Drone Pad',
    loadKW: 0.004,
    chargeKW: 0.5,
    outdoorOnly: true,
    desc: 'Landing pad and charger for one drone.',
  },
});

Object.assign(ROBOT_PRICES, {
  drone_pad: 1500,
  crop_drone: 3800,
  survey_drone: 3400,
  delivery_drone: 4200,
  explore_drone: 8800,
});

export const PAD_CAPACITY = 1;

/** Places the exploration drone can fly to. minutes = time away; kwh = battery used. */
export const EXPLORE_SITES = {
  hearthwood_trail: {
    name: 'Hearthwood Trail',
    minutes: 180,
    kwh: 1.0,
    loot: [['hardwood', 2, 5], ['sap', 3, 8], ['fiber', 4, 10], ['wood', 5, 12]],
    rare: [['copper_ore', 3, 6]],
    finds: [
      'Old growth so thick the camera saw only green for a minute.',
      'A fallen footbridge over a dry creek. Someone used to come this way often.',
      'Deer tracks, and the ground looks oddly sunken in a long line through the trees.',
    ],
  },
  mountain_path: {
    name: 'Mountain Path',
    minutes: 240,
    kwh: 1.4,
    needsUpgrade: 'battery',
    loot: [['stone', 6, 14], ['coal', 2, 5], ['copper_ore', 3, 7]],
    rare: [['copper_bar', 1, 2]],
    finds: [
      'Switchbacks cut into the rock, with iron posts every hundred paces. Each post is empty at the top.',
      'Near the ridge, a faint glow showed up in one frame. It was gone on the next pass.',
      'A stone hut with the door wedged shut. Twelve hooks on the outside wall.',
    ],
  },
  river_upstream: {
    name: 'River Wend, upstream',
    minutes: 120,
    kwh: 0.7,
    loot: [['clay', 2, 5], ['fiber', 4, 9], ['stone', 3, 8]],
    rare: [['sap', 6, 10]],
    finds: [
      'The river splits around a gravel island covered in herons.',
      'The old ferry, beached and grown over with reeds.',
      'Eels. A great many eels.',
    ],
  },
  east_road: {
    name: 'The washed-out East Road',
    minutes: 150,
    kwh: 0.9,
    loot: [['wood', 6, 12], ['stone', 4, 10], ['clay', 1, 4]],
    rare: [['hardwood', 3, 5]],
    finds: [
      'The road simply stops at a wide brown scar where the flood went through.',
      'A signpost lying in the mud. Its arms point to towns nobody here has visited in years.',
      'Beyond the washout, a farmhouse with smoke in the chimney. Someone still lives out there.',
    ],
  },
};

/** Buried caches the inspection drone marks; dig them up with the hoe. */
export const CACHE_LOOT = [
  ['clay', 2, 4],
  ['coal', 1, 3],
  ['copper_ore', 2, 5],
  ['stone', 4, 8],
  ['hardwood', 1, 2],
  ['quality_fertilizer', 1, 3],
];
export const CACHES_PER_SURVEY = [1, 3];
