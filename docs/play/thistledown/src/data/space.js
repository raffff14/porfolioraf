// T6 space: a farm ground station, CubeSats on a rideshare launch, and a backyard telescope. Pure data.
// Real-world references (SatNOGS-style amateur ground stations, 3U CubeSats on rideshare launches, small refractors);
// fictional brands: Skyward Orbital (kits, ground station, launches), Larkspur Optics (telescope).

export const SPACE_DEVICES = {
  ground_station: {
    kind: 'station',
    name: 'Skyward GS-2 Ground Station',
    short: 'Ground Station',
    loadKW: 0.15, // radio, computer and the rotator, averaged over the day
    desc: 'A small tracking dish with its own radio. Talks to your satellites when they pass overhead - it needs power at pass time.',
  },
};

export const SPACE_PRICES = {
  ground_station: 6000,
  telescope: 2500,
  weather_sat_kit: 9000,
  imaging_sat_kit: 12000,
  comms_sat_kit: 10000,
  farm_link: 800,
};

/** Rideshare launches leave on Sundays; register a kit at the ground station by Saturday night. */
export const LAUNCH_WEEKDAY = 6; // index into WEEKDAYS (Sun)
export const LAUNCH_FEE = 3000;
export const COMMISSION_DAYS = 1;
export const PASS_MINUTES = 10;

export const SATELLITES = {
  weather_sat: {
    kit: 'weather_sat_kit',
    name: 'Weather CubeSat',
    short: 'Weather',
    passes: [5 * 60 + 40, 11 * 60 + 20, 17 * 60 + 10, 22 * 60 + 50], // minutes of day; shifted per satellite
    forecastDays: 5,
    desc: 'Cloud and moisture imaging: a 5-day forecast for the valley, updated on every pass.',
  },
  imaging_sat: {
    kit: 'imaging_sat_kit',
    name: 'Imaging CubeSat',
    short: 'Imaging',
    passes: [9 * 60 + 30, 14 * 60 + 50],
    caches: 2,
    desc: 'Multispectral field imaging: a crop-health report every day and buried caches anywhere on the farm.',
  },
  comms_sat: {
    kit: 'comms_sat_kit',
    name: 'Relay CubeSat',
    short: 'Relay',
    passes: [7 * 60, 13 * 60, 19 * 60, 1 * 60],
    desc: 'Store-and-forward relay: with a Farm Link you can check and command your farm systems from anywhere.',
  },
};

// ---- the night sky (telescope) -------------------------------------------------------
// Clear nights only (sunny or windy days). Hours are minutes of day; 1440+ = after midnight (the game day ends at 2:00).
// `days`: [from, to] day of season. `dark`: only on moonless nights (days 1-6 and 24-28). `deep`: needs the tracking mount.
export const NIGHT = { from: 20 * 60, to: 26 * 60 };
export const SKY = {
  moon_crescent: { name: 'Crescent Moon', kind: 'moon', days: [3, 8], note: 'A thin bow of light low in the west after sunset.' },
  moon_half: { name: 'Half Moon', kind: 'moon', days: [9, 12], note: 'The terminator is sharp enough to see crater shadows.' },
  moon_gibbous: { name: 'Gibbous Moon', kind: 'moon', days: [13, 14], note: 'Nearly full, and bright enough to read by.' },
  moon_full: { name: 'Full Moon', kind: 'moon', days: [15, 16], note: 'The whole valley turns silver.' },
  evening_star: { name: 'The Evening Star', kind: 'planet', seasons: ['spring', 'summer'], hours: [20 * 60, 22 * 60], note: 'The brightest point in the west. Through the eyepiece it shows a tiny phase, like a moon.' },
  red_wanderer: { name: 'The Red Wanderer', kind: 'planet', seasons: ['summer', 'fall'], note: 'A rust-coloured disc; on steady nights, a pale cap at one pole.' },
  ringed_wanderer: { name: 'The Ringed Wanderer', kind: 'planet', seasons: ['fall', 'winter'], note: 'A yellow ball with its ring tilted like a hat brim.' },
  banded_giant: { name: 'The Banded Giant', kind: 'planet', seasons: ['winter', 'spring'], note: 'Two dark belts and four bright moons in a line beside it.' },
  the_heron: { name: 'The Heron', kind: 'constellation', seasons: ['spring'], note: 'Seven stars: a long neck and one raised leg.' },
  the_shepherd: { name: 'The Shepherd', kind: 'constellation', seasons: ['winter'], note: 'A belt of three stars and a crook that points at the pole.' },
  milky_river: { name: 'The Milky River', kind: 'band', seasons: ['summer'], dark: true, note: 'A river of faint light from horizon to horizon. Only on moonless nights.' },
  emberfall: { name: 'The Emberfall', kind: 'meteors', seasons: ['summer'], days: [12, 14], hours: [22 * 60, 26 * 60], note: 'A meteor shower: a dozen streaks an hour, some leaving glowing trails.' },
  autumn_comet: { name: "Hale's Wanderer", kind: 'comet', seasons: ['fall'], days: [10, 20], note: 'A fuzzy head and a faint tail pointing away from where the sun set.' },
  twin_clusters: { name: 'The Twin Clusters', kind: 'deep', seasons: ['fall'], deep: true, note: 'Two handfuls of glitter side by side.' },
  the_veil: { name: 'The Veil', kind: 'deep', seasons: ['summer'], deep: true, dark: true, note: 'Wisps of an old exploded star, like smoke caught in the eyepiece.' },
  whirl_galaxy: { name: 'The Whirl', kind: 'deep', seasons: ['spring'], deep: true, dark: true, note: 'A faint spiral, millions of years of light arriving at once.' },
  jewel_box: { name: 'The Jewel Box', kind: 'deep', seasons: ['winter'], deep: true, note: 'A tight cluster with one ruby star among the blue.' },
  own_satellite: { name: 'Your Satellite', kind: 'satellite', note: 'A steady point gliding across the stars - your own CubeSat, catching the last sunlight.' },
};

export const CLEAR_WEATHER = new Set(['sunny', 'wind']);
