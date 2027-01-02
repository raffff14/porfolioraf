// M4 fishing: freshwater fish by water, season, hour and weather. Pure data.
// Water kinds: 'pond' (farm pond), 'river' (village river, Hearthwood river), 'lake' (Hearthwood lake).
// hours: minutes of day [from, to) (night runs past 1440). weather: 'any' | 'rain' (rain/storm) | 'clear'.
// difficulty 1-5 drives the reel fight; behavior: steady | darting | sinker | burst.
// The minigame is original: keep the line tension inside the safe band while you reel (see systems/Fishing.js).

const DAY = [6 * 60, 26 * 60];
export const FISH = {
  bluegill: { name: 'Bluegill', price: 35, water: ['pond'], seasons: ['spring', 'summer'], hours: [6 * 60, 19 * 60], weather: 'any', difficulty: 1, behavior: 'steady', size: [10, 22] },
  pumpkinseed: { name: 'Pumpkinseed', price: 30, water: ['pond'], seasons: ['summer'], hours: DAY, weather: 'clear', difficulty: 1, behavior: 'darting', size: [8, 18] },
  yellow_perch: { name: 'Yellow Perch', price: 45, water: ['pond', 'lake'], seasons: ['spring', 'summer', 'fall', 'winter'], hours: DAY, weather: 'any', difficulty: 2, behavior: 'steady', size: [12, 30] },
  carp: { name: 'Carp', price: 40, water: ['pond', 'lake'], seasons: ['spring', 'summer', 'fall', 'winter'], hours: DAY, weather: 'any', difficulty: 2, behavior: 'sinker', size: [30, 80] },
  chub: { name: 'Chub', price: 30, water: ['river'], seasons: ['spring', 'summer', 'fall', 'winter'], hours: DAY, weather: 'any', difficulty: 1, behavior: 'steady', size: [15, 40] },
  brook_trout: { name: 'Brook Trout', price: 80, water: ['river'], seasons: ['spring', 'fall'], hours: [6 * 60, 14 * 60], weather: 'any', difficulty: 3, behavior: 'darting', size: [18, 40] },
  rainbow_trout: { name: 'Rainbow Trout', price: 90, water: ['river'], seasons: ['summer'], hours: [6 * 60, 19 * 60], weather: 'clear', difficulty: 3, behavior: 'darting', size: [25, 60] },
  smallmouth_bass: { name: 'Smallmouth Bass', price: 100, water: ['river', 'lake'], seasons: ['spring', 'summer'], hours: DAY, weather: 'any', difficulty: 3, behavior: 'burst', size: [25, 50] },
  largemouth_bass: { name: 'Largemouth Bass', price: 110, water: ['lake'], seasons: ['summer', 'fall'], hours: [6 * 60, 19 * 60], weather: 'any', difficulty: 3, behavior: 'burst', size: [30, 65] },
  crappie: { name: 'Crappie', price: 50, water: ['lake'], seasons: ['spring', 'winter'], hours: DAY, weather: 'any', difficulty: 2, behavior: 'darting', size: [15, 35] },
  golden_tench: { name: 'Golden Tench', price: 95, water: ['pond'], seasons: ['summer'], hours: DAY, weather: 'rain', difficulty: 3, behavior: 'sinker', size: [20, 50] },
  catfish: { name: 'Catfish', price: 150, water: ['river', 'pond'], seasons: ['spring', 'fall'], hours: [18 * 60, 26 * 60], weather: 'rain', difficulty: 4, behavior: 'sinker', size: [40, 110] },
  eel: { name: 'River Eel', price: 120, water: ['river'], seasons: ['spring', 'fall'], hours: [16 * 60, 26 * 60], weather: 'rain', difficulty: 4, behavior: 'darting', size: [40, 100] },
  pike: { name: 'Pike', price: 130, water: ['lake'], seasons: ['fall', 'winter'], hours: DAY, weather: 'any', difficulty: 4, behavior: 'burst', size: [45, 110] },
  walleye: { name: 'Walleye', price: 140, water: ['lake', 'river'], seasons: ['fall', 'winter'], hours: [12 * 60, 26 * 60], weather: 'rain', difficulty: 4, behavior: 'steady', size: [30, 75] },
  grayling: { name: 'Grayling', price: 85, water: ['river'], seasons: ['winter'], hours: DAY, weather: 'any', difficulty: 3, behavior: 'darting', size: [20, 45] },
  burbot: { name: 'Burbot', price: 120, water: ['river', 'lake'], seasons: ['winter'], hours: [18 * 60, 26 * 60], weather: 'any', difficulty: 4, behavior: 'sinker', size: [30, 80] },
  sturgeon: { name: 'Lake Sturgeon', price: 260, water: ['lake'], seasons: ['summer', 'winter'], hours: DAY, weather: 'any', difficulty: 5, behavior: 'sinker', size: [80, 180] },
  hollow_ghostfish: { name: 'Hollow Ghostfish', price: 600, water: ['lake'], seasons: ['fall'], hours: [22 * 60, 26 * 60], weather: 'any', difficulty: 5, behavior: 'darting', size: [30, 60], rare: true },
};

// Wendmouth Strand: sea fish ('sea' water). Optional `tide`: 'low' | 'high' - World.hookFish only offers that fish
// while the tide is that way (Fishing.candidates ignores the field, so the bite rules above are unchanged).
Object.assign(FISH, {
  sand_dab: { name: 'Sand Dab', price: 40, water: ['sea'], seasons: ['spring', 'summer', 'fall', 'winter'], hours: DAY, weather: 'any', difficulty: 1, behavior: 'steady', size: [12, 28] },
  sea_herring: { name: 'Sea Herring', price: 45, water: ['sea'], seasons: ['spring', 'fall'], hours: [6 * 60, 20 * 60], weather: 'any', difficulty: 2, behavior: 'darting', size: [18, 34], tide: 'high' },
  red_mullet: { name: 'Red Mullet', price: 90, water: ['sea'], seasons: ['spring', 'summer'], hours: [6 * 60, 18 * 60], weather: 'any', difficulty: 2, behavior: 'sinker', size: [15, 35], tide: 'low' },
  mackerel: { name: 'Tiger Mackerel', price: 75, water: ['sea'], seasons: ['summer'], hours: [6 * 60, 19 * 60], weather: 'clear', difficulty: 3, behavior: 'darting', size: [25, 45] },
  sea_bass: { name: 'Sea Bass', price: 120, water: ['sea'], seasons: ['summer', 'fall'], hours: DAY, weather: 'any', difficulty: 3, behavior: 'burst', size: [30, 70], tide: 'high' },
  winter_cod: { name: 'Winter Cod', price: 110, water: ['sea'], seasons: ['winter'], hours: DAY, weather: 'any', difficulty: 3, behavior: 'steady', size: [35, 90] },
  conger: { name: 'Conger Eel', price: 160, water: ['sea'], seasons: ['fall', 'winter'], hours: [18 * 60, 26 * 60], weather: 'any', difficulty: 4, behavior: 'sinker', size: [60, 160] },
  moonray: { name: 'Moonlit Ray', price: 550, water: ['sea'], seasons: ['summer'], hours: [21 * 60, 26 * 60], weather: 'rain', difficulty: 5, behavior: 'burst', size: [50, 120], rare: true, tide: 'high' },
});

/** Bait: crafted; the next casts bite faster. */
export const BAIT_BITE_MULT = 0.5;
export const CAST_ENERGY = 8;
