// T2 smart home & automation. Pure data. Brands are fictional.
// Loads in kW. Devices here are also energy devices (they join DEVICES in data/energy.js).

export const SMART_DEVICES = {
  smart_hub: {
    kind: 'hub',
    name: 'Hearthline Smart Hub',
    short: 'Smart Hub',
    loadKW: 0.01,
    desc: 'Runs your automation rules. Needs power. Talks to every sensor and switch on the farm.',
  },
  irrigation_pump: {
    kind: 'pump',
    name: 'Runnel RP-75 Irrigation Pump',
    short: 'Irrigation Pump',
    loadKW: 0.75, // while running
    runMinutes: 30, // one irrigation cycle
    outdoorOnly: true,
    desc: '750 W pump that feeds the smart sprinklers. Draws power only while a watering cycle runs.',
  },
  smart_sprinkler: {
    kind: 'sprinkler',
    name: 'Runnel Smart Sprinkler',
    short: 'Smart Sprinkler',
    loadKW: 0,
    radius: 1, // the 8 surrounding tiles
    outdoorOnly: true,
    desc: 'Waters the 8 tiles around it whenever the pump runs. Needs a pump and a rule (or the hub) to start it.',
  },
  soil_sensor: {
    kind: 'sensor',
    sensor: 'soil',
    name: 'Rootwise Soil Moisture Probe',
    short: 'Soil Sensor',
    loadKW: 0.002,
    radius: 3,
    outdoorOnly: true,
    desc: 'Measures how much of the planted soil within 3 tiles is dry.',
  },
  light_sensor: {
    kind: 'sensor',
    sensor: 'light',
    name: 'Rootwise Daylight Sensor',
    short: 'Light Sensor',
    loadKW: 0.002,
    outdoorOnly: true,
    desc: 'Reports daylight brightness, so rules can react to dusk and dawn.',
  },
  motion_sensor: {
    kind: 'sensor',
    sensor: 'motion',
    name: 'Rootwise Motion Sensor',
    short: 'Motion Sensor',
    loadKW: 0.002,
    radius: 3,
    desc: 'Notices you within 3 tiles.',
  },
  weather_station: {
    kind: 'sensor',
    sensor: 'weather',
    name: 'Skyreed Weather Station',
    short: 'Weather Station',
    loadKW: 0.003,
    outdoorOnly: true,
    desc: "Reads today's weather and fetches tomorrow's forecast for your rules.",
  },
};

export const SMART_PRICES = {
  smart_hub: 900,
  irrigation_pump: 1600,
  smart_sprinkler: 450,
  soil_sensor: 350,
  light_sensor: 200,
  motion_sensor: 250,
  weather_station: 800,
};

/**
 * Rule triggers. `needs`: the device kind/sensor that must exist for the trigger to be readable.
 * `edge`: true = fires once when the condition becomes true (then again only after it was false).
 * value: { type: 'time' | 'percent' | 'kw' | null, default }
 */
export const TRIGGERS = {
  time: { label: 'At time', value: { type: 'time', default: 6 * 60 + 30 }, edge: true, needs: null },
  soil_dry: { label: 'Soil drier than', value: { type: 'percent', default: 0.5 }, edge: true, needs: 'soil' },
  raining: { label: 'It starts raining', value: null, edge: true, needs: 'weather' },
  rain_tomorrow: { label: 'Rain forecast for tomorrow', value: null, edge: true, needs: 'weather' },
  dusk: { label: 'It gets dark', value: null, edge: true, needs: 'light' },
  dawn: { label: 'It gets light', value: null, edge: true, needs: 'light' },
  battery_below: { label: 'Battery below', value: { type: 'percent', default: 0.3 }, edge: true, needs: 'battery' },
  battery_above: { label: 'Battery above', value: { type: 'percent', default: 0.9 }, edge: true, needs: 'battery' },
  surplus_above: { label: 'Solar surplus above', value: { type: 'kw', default: 1 }, edge: true, needs: 'inverter' },
  motion: { label: 'Motion detected', value: null, edge: true, needs: 'motion' },
  motion_clear: { label: 'No motion for 10 min', value: null, edge: true, needs: 'motion' },
};

/** Optional extra condition on a rule ("…but only if…"). */
export const CONDITIONS = {
  none: { label: 'Always' },
  not_raining: { label: 'only if not raining', needs: 'weather' },
  no_rain_tomorrow: { label: 'only if no rain forecast', needs: 'weather' },
  is_dark: { label: 'only if dark', needs: 'light' },
  battery_ok: { label: 'only if battery above 30%', needs: 'battery' },
};

export const ACTIONS = {
  irrigate: { label: 'Run irrigation', value: null, needs: 'pump' },
  lamps_on: { label: 'Lamps on', value: null, needs: null },
  lamps_off: { label: 'Lamps off', value: null, needs: null },
  lamps_auto: { label: 'Lamps automatic (dusk-dawn)', value: null, needs: null },
  set_mode: { label: 'Set inverter mode', value: { type: 'mode', default: 'export_first' }, needs: 'inverter' },
  notify: { label: 'Send me a message', value: { type: 'text', default: 'Hub alert' }, needs: null },
};

export const MAX_RULES = 12;

/** Starter rules offered by the hub's "Add suggested rule" button. */
export const SUGGESTED_RULES = [
  { name: 'Water dry crops', trigger: { type: 'soil_dry', value: 0.5 }, condition: 'not_raining', action: { type: 'irrigate' }, oncePerDay: true },
  { name: 'Morning watering', trigger: { type: 'time', value: 6 * 60 + 10 }, condition: 'not_raining', action: { type: 'irrigate' }, oncePerDay: true },
  { name: 'Lamps off at bedtime', trigger: { type: 'time', value: 23 * 60 }, condition: 'none', action: { type: 'lamps_off' }, oncePerDay: true },
  { name: 'Lamps back to auto', trigger: { type: 'dawn' }, condition: 'none', action: { type: 'lamps_auto' }, oncePerDay: true },
  { name: 'Welcome light', trigger: { type: 'motion' }, condition: 'is_dark', action: { type: 'lamps_on' }, oncePerDay: false },
  { name: 'Lights out when quiet', trigger: { type: 'motion_clear' }, condition: 'none', action: { type: 'lamps_auto' }, oncePerDay: false },
  { name: 'Sell surplus when full', trigger: { type: 'battery_above', value: 0.9 }, condition: 'none', action: { type: 'set_mode', value: 'export_first' }, oncePerDay: false },
  { name: 'Save battery when low', trigger: { type: 'battery_below', value: 0.3 }, condition: 'none', action: { type: 'set_mode', value: 'self_use' }, oncePerDay: false },
];
