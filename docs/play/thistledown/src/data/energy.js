// Energy equipment (T1). Pure data. All brands are fictional; numbers are modelled on typical real
// residential equipment so the simulation behaves plausibly (see REFERENCE_LIBRARY.md).
//
// Units: power in kW, energy in kWh, money in g.
import { SMART_DEVICES, SMART_PRICES } from './smarthome.js';
import { ROBOT_DEVICES, ROBOT_PRICES } from './robots.js';
import { INDUSTRY, INDUSTRY_PRICES } from './industry.js';
import { SPACE_DEVICES, SPACE_PRICES } from './space.js';

export const DEVICES = {
  solar_panel: {
    kind: 'pv',
    name: 'Brightfield BF-400 Solar Panel',
    short: 'Solar Panel',
    brand: 'Brightfield',
    ratedKW: 0.4, // 400 W monocrystalline module at standard test conditions
    tempCoeff: -0.0035, // per °C above 25 °C cell temperature
    outdoorOnly: true,
    desc: '400 W panel. Output follows the sun, the season and the clouds.',
  },
  battery_bank: {
    kind: 'battery',
    name: 'Ferrolith LFP-5 Battery',
    short: 'LiFePO4 Battery',
    brand: 'Ferrolith',
    capacityKWh: 5.12, // 51.2 V × 100 Ah lithium iron phosphate
    maxChargeKW: 2.5, // ~0.5C
    maxDischargeKW: 2.5,
    chargeEff: 0.975, // ~95% round trip
    dischargeEff: 0.975,
    minSoc: 0.1, // usable depth of discharge 90%
    desc: '5.12 kWh lithium iron phosphate battery. Stores daytime sun for the evening.',
  },
  hybrid_inverter: {
    kind: 'inverter',
    name: 'Tidewell H3 Hybrid Inverter',
    short: 'Hybrid Inverter',
    brand: 'Tidewell',
    acKW: 3.0, // continuous AC output
    pvMaxKW: 4.0, // max PV input (DC); more panels than this are clipped
    eff: 0.965,
    idleKW: 0.03,
    desc: 'Turns panel power into household power and manages batteries and the grid. Needed for panels and batteries to work.',
  },
  grid_meter: {
    kind: 'meter',
    name: 'Valley Co-op Net Meter',
    short: 'Grid Connection',
    brand: 'Valley Co-op',
    desc: 'Connects the farm to the valley grid. Buy power when short; export surplus for net-metering credit.',
  },
  energy_monitor: {
    kind: 'monitor',
    name: 'Hearthline Energy Monitor',
    short: 'Energy Monitor',
    brand: 'Hearthline',
    loadKW: 0.005,
    desc: 'Shows live power flows, battery charge, history and your grid account. Lets you set the inverter mode.',
  },
  electric_lamp: {
    kind: 'load',
    name: 'Glowmoth LED Yard Lamp',
    short: 'LED Yard Lamp',
    brand: 'Glowmoth',
    loadKW: 0.04,
    schedule: 'night',
    outdoorOnly: true,
    desc: 'A 40 W lamp that lights itself at dusk - if there is power for it.',
  },
};

/** Valley Co-op tariff. Net metering: imports and exports within a season cancel kWh for kWh. */
export const TARIFF = {
  importPrice: 18, // g per kWh bought
  surplusRate: 6, // g per kWh paid for net export left over at the end of a season
  dailyFee: 8, // g per day while connected
};

/** Inverter modes (names follow common hybrid-inverter terminology). */
export const MODES = {
  self_use: { name: 'Self-use', desc: 'Sun powers the farm first, then charges the battery; only the rest goes to the grid.' },
  backup: { name: 'Backup reserve', desc: 'Like self-use, but the battery never drains below the reserve, ready for outages.' },
  export_first: { name: 'Export first', desc: 'Surplus sun goes to the grid before the battery. Earns credit, keeps less for the night.' },
};

/**
 * Farmhouse electricity use once the farm is wired (has an inverter or grid connection), kW by hour.
 * Fridge all day, morning kettle and lights, evening cooking and lights.
 */
export const HOUSE_LOAD = [
  0.06, 0.06, 0.06, 0.06, 0.06, 0.08, // 0-5
  0.35, 0.3, 0.12, 0.08, 0.08, 0.08, // 6-11
  0.15, 0.08, 0.08, 0.08, 0.1, 0.25, // 12-17
  0.55, 0.6, 0.45, 0.35, 0.15, 0.08, // 18-23
];

/** Daylight by season, in minutes after midnight (sunrise, sunset) and peak sun elevation in degrees. */
export const DAYLIGHT = {
  spring: { rise: 6 * 60, set: 19 * 60 + 15, peak: 52 },
  summer: { rise: 5 * 60 + 30, set: 20 * 60 + 45, peak: 68 },
  fall: { rise: 6 * 60 + 45, set: 18 * 60 + 30, peak: 42 },
  winter: { rise: 7 * 60 + 45, set: 17 * 60, peak: 26 },
};

/** Ambient temperature (°C) at midday, used for the panel temperature derate. */
export const MIDDAY_TEMP = { spring: 17, summer: 29, fall: 15, winter: 2 };

/** Fraction of clear-sky irradiance that reaches the panels in each weather. */
export const WEATHER_IRRADIANCE = { sunny: 1, wind: 1, cloudy: 0.45, fog: 0.35, rain: 0.22, storm: 0.1, snow: 0.15 };

/** PVWatts-style default system losses (soiling, wiring, mismatch, shading, availability). */
export const SYSTEM_LOSSES = 0.14;

/** Shop catalogue prices (buy). */
export const ENERGY_PRICES = {
  solar_panel: 600,
  battery_bank: 5200,
  hybrid_inverter: 3600,
  grid_meter: 2000,
  energy_monitor: 600,
  electric_lamp: 250,
};

/** T1 equipment ids (the energy catalogue); T2 smart devices join DEVICES below. */
export const T1_DEVICES = Object.keys(DEVICES);
Object.assign(DEVICES, SMART_DEVICES, ROBOT_DEVICES, INDUSTRY, SPACE_DEVICES);
Object.assign(ENERGY_PRICES, SMART_PRICES, { charging_dock: ROBOT_PRICES.charging_dock, drone_pad: ROBOT_PRICES.drone_pad }, INDUSTRY_PRICES, { ground_station: SPACE_PRICES.ground_station });
