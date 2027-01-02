// T7 progression: research tree (add-only: it never locks what the catalogues already sell), equipment wear.
// Pure data. Research is done at the Research Desk: pay gold + materials, it finishes after `days` mornings.
// `needs`: a field-data milestone (World.techStat(stat) >= n) shown as "Needs: <label>".

export const BRANCHES = [
  { id: 'energy', name: 'Energy' },
  { id: 'automation', name: 'Automation' },
  { id: 'robotics', name: 'Robotics' },
  { id: 'industry', name: 'Industry' },
  { id: 'maintenance', name: 'Maintenance' },
  { id: 'space', name: 'Space' }, // T6
];

export const RESEARCH = {
  // Energy
  panel_care: {
    branch: 'energy', name: 'Panel Care Routine', cost: 800, mats: [['copper_bar', 2]], days: 1, requires: [],
    needs: { stat: 'solarKWh', n: 20, label: 'make 20 kWh of solar power' },
    effect: { solarMult: 1.1 }, desc: 'Better tilt and wiring checks: every panel makes 10% more power.',
  },
  inverter_firmware: {
    branch: 'energy', name: 'Inverter Firmware 2.0', cost: 1200, mats: [['copper_bar', 1]], days: 2, requires: ['panel_care'],
    effect: { invIdleMult: 0.5 }, desc: 'Inverters sleep properly at night: half the standby draw.',
  },
  cell_balancer: {
    branch: 'energy', name: 'Active Cell Balancer', cost: 2000, mats: [['copper_bar', 4]], days: 3, requires: ['inverter_firmware'],
    needs: { stat: 'solarKWh', n: 100, label: 'make 100 kWh of solar power' },
    effect: { minSocMult: 0.5 }, desc: 'Balanced cells can be drained deeper safely: the battery reserve floor is halved.',
  },
  // Automation
  hub_memory: {
    branch: 'automation', name: 'Hub Memory Card', cost: 900, mats: [['copper_bar', 1]], days: 1, requires: [],
    needs: { stat: 'hubRules', n: 4, label: 'run 4 rules on the Smart Hub' },
    effect: { extraRules: 8 }, desc: 'The Smart Hub can hold 20 rules instead of 12.',
  },
  sensor_blueprints: {
    branch: 'automation', name: 'Sensor Blueprints', cost: 700, mats: [], days: 1, requires: ['hub_memory'],
    effect: { recipes: ['soil_sensor', 'motion_sensor'] }, desc: 'Craft soil and motion sensors at home.',
  },
  // Robotics
  efficient_motors: {
    branch: 'robotics', name: 'Efficient Motors', cost: 1500, mats: [['copper_bar', 3]], days: 2, requires: [],
    needs: { stat: 'robotTasks', n: 100, label: 'have robots and drones finish 100 jobs' },
    effect: { robotEnergyMult: 0.8 }, desc: 'Robots and drones use 20% less battery for the same work.',
  },
  fast_charging: {
    branch: 'robotics', name: 'Fast Charging', cost: 1800, mats: [['copper_bar', 2]], days: 2, requires: ['efficient_motors'],
    effect: { chargeMult: 1.5 }, desc: 'Docks and pads charge 50% faster.',
  },
  extended_range: {
    branch: 'robotics', name: 'Extended Range Antennas', cost: 2500, mats: [['copper_bar', 3]], days: 3, requires: ['fast_charging'],
    effect: { rangeAdd: 3 }, desc: 'Every robot and drone works 3 tiles further from its dock.',
  },
  crate_blueprint: {
    branch: 'robotics', name: 'Crate Blueprint', cost: 500, mats: [], days: 1, requires: [],
    effect: { recipes: ['robot_crate'] }, desc: 'Build robot crates from wood and a copper bar.',
  },
  // Industry
  belt_bearings: {
    branch: 'industry', name: 'Sealed Belt Bearings', cost: 1200, mats: [['copper_bar', 2]], days: 2, requires: [],
    needs: { stat: 'itemsMade', n: 20, label: 'make 20 goods in machines' },
    effect: { beltSpeed: 2 }, desc: 'Conveyors and sorters move items 2 tiles a minute.',
  },
  machine_tuning: {
    branch: 'industry', name: 'Machine Tuning', cost: 2200, mats: [['copper_bar', 4]], days: 3, requires: ['belt_bearings'],
    needs: { stat: 'itemsMade', n: 60, label: 'make 60 goods in machines' },
    effect: { machineSpeed: 1.25 }, desc: 'Every processing machine works 25% faster.',
  },
  conveyor_batch: {
    branch: 'industry', name: 'Batch Conveyor Blueprint', cost: 600, mats: [], days: 1, requires: [],
    effect: { recipes: ['conveyor_batch'] }, desc: 'A better recipe: 8 conveyors from one copper bar and 10 wood.',
  },
  // Maintenance
  repair_blueprint: {
    branch: 'maintenance', name: 'Repair Kit Blueprint', cost: 400, mats: [], days: 1, requires: [],
    effect: { recipes: ['repair_kit'] }, desc: 'Make your own repair kits instead of buying them at the smithy.',
  },
  durable_parts: {
    branch: 'maintenance', name: 'Durable Parts', cost: 1600, mats: [['copper_bar', 2]], days: 2, requires: ['repair_blueprint'],
    needs: { stat: 'repairs', n: 3, label: 'repair or service 3 things' },
    effect: { wearMult: 0.6 }, desc: 'Machines, robots and drones wear 40% more slowly.',
  },
  // Space (T6)
  low_noise_amp: {
    branch: 'space', name: 'Low-Noise Amplifier', cost: 3000, mats: [['copper_bar', 3]], days: 2, requires: [],
    needs: { stat: 'satsActive', n: 1, label: 'have a satellite in orbit' },
    effect: { forecastAdd: 2, cachesAdd: 1 }, desc: 'A cleaner signal on every pass: a 7-day forecast and one more cache per imaging pass.',
  },
  cubesat_bus: {
    branch: 'space', name: 'Standard CubeSat Bus', cost: 4000, mats: [['copper_bar', 4]], days: 3, requires: ['low_noise_amp'],
    effect: { launchFeeMult: 0.5 }, desc: 'Your kits meet the rideshare standard out of the box: launch fees are halved.',
  },
  tracking_mount: {
    branch: 'space', name: 'Motorised Tracking Mount', cost: 2500, mats: [['copper_bar', 2]], days: 2, requires: [],
    needs: { stat: 'skyLogged', n: 5, label: 'log 5 sights through the telescope' },
    effect: { deepSky: true }, desc: 'The telescope follows the sky as it turns: faint clusters, nebulae and galaxies become visible.',
  },
};

/** Combined effect of everything researched. */
export function techMods(done) {
  const m = { solarMult: 1, invIdleMult: 1, minSocMult: 1, extraRules: 0, robotEnergyMult: 1, chargeMult: 1, rangeAdd: 0, beltSpeed: 1, machineSpeed: 1, wearMult: 1, forecastAdd: 0, cachesAdd: 0, launchFeeMult: 1, deepSky: false };
  for (const id of done) {
    const e = RESEARCH[id]?.effect || {};
    for (const [k, v] of Object.entries(e)) {
      if (k === 'recipes') continue;
      if (typeof v === 'boolean') m[k] = m[k] || v;
      else if (['extraRules', 'rangeAdd', 'forecastAdd', 'cachesAdd'].includes(k)) m[k] += v;
      else if (k === 'beltSpeed') m[k] = Math.max(m[k], v);
      else m[k] *= v;
    }
  }
  return m;
}

// ---- wear ---------------------------------------------------------------------
// Condition 1 = like new. Wear never breaks anything: below 50% it starts to cost output.
// Solar panels get dusty instead (rain washes them clean; so does the watering can).
export const WEAR = {
  machines: ['juice_press', 'dehydrator', 'seed_mill', 'arc_furnace'],
  machinePerDay: 0.012, // on days the machine worked
  robotPerDay: 0.01, // on days the robot or drone worked
  panelDustPerDay: 0.03, // dry days
};
export const REPAIR_KIT_PRICE = 150;
export const SERVICE_FEE = 40; // Tobin, per item serviced

/** Output multiplier for a condition (machines, robots). */
export function wearEff(cond = 1) {
  return cond >= 0.5 ? 1 : 0.75 + cond * 0.5;
}
/** Solar output multiplier for a panel's cleanliness (realistic soiling losses: up to 15%). */
export function dustEff(cond = 1) {
  return 0.85 + 0.15 * Math.max(0, Math.min(1, cond));
}
