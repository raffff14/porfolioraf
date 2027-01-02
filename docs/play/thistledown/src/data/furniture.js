// M7 furniture, wallpaper and flooring. Pure data. Each FURNITURE id is an object type, an item (`place: id`),
// and stock in Hazel's furniture catalogue. spot: 'floor' (indoors), 'wall' (the lower wall row of a room),
// 'flat' (rugs, not solid, drawn under everything), 'outdoor' (farm and other outdoor maps), 'any'.
// use: what Interact does besides the furniture menu. light: lamp radius in px when on.

const F = (name, price, fw, fh, spot = 'floor', extra = {}) => ({ name, price, fw, fh, solid: spot !== 'flat', spot, use: null, rotates: false, ...extra });

export const FURNITURE = {
  // ---- floor ---------------------------------------------------------------------------------
  bed_single: F('Single Bed', 1200, 1, 2, 'floor', { use: 'bed' }),
  bed_double: F('Double Bed', 3000, 2, 2, 'floor', { use: 'bed' }),
  bed_bunk: F('Bunk Bed', 2400, 1, 2, 'floor', { use: 'bed' }),
  table_small: F('Small Table', 600, 2, 1),
  table_long: F('Long Table', 1400, 3, 1),
  table_round: F('Round Table', 900, 2, 2),
  chair_wood: F('Wooden Chair', 250, 1, 1, 'floor', { use: 'sit', rotates: true }),
  chair_arm: F('Armchair', 900, 1, 1, 'floor', { use: 'sit', rotates: true }),
  sofa: F('Sofa', 2200, 2, 1, 'floor', { use: 'sit', rotates: true }),
  stool_tall: F('Tall Stool', 200, 1, 1, 'floor', { use: 'sit' }),
  bookcase: F('Bookcase', 1100, 1, 1, 'floor', { use: 'read' }),
  dresser_low: F('Wardrobe Dresser', 800, 1, 1, 'floor', { use: 'wardrobe' }),
  wardrobe: F('Tall Wardrobe', 1600, 1, 1, 'floor', { use: 'wardrobe' }),
  floor_lamp: F('Floor Lamp', 700, 1, 1, 'floor', { use: 'lamp', light: 56 }),
  table_lamp: F('Table Lamp', 450, 1, 1, 'floor', { use: 'lamp', light: 40 }),
  potted_fern: F('Potted Fern', 150, 1, 1),
  potted_palm: F('Potted Palm', 400, 1, 1),
  potted_cactus: F('Potted Cactus', 250, 1, 1),
  side_table: F('Side Table', 350, 1, 1),
  desk: F('Writing Desk', 1300, 2, 1, 'floor', { rotates: true }),
  piano: F('Upright Piano', 6000, 2, 1, 'floor', { use: 'music' }),
  grandfather_clock: F('Grandfather Clock', 3500, 1, 1, 'floor', { use: 'clock' }),
  kitchen_counter: F('Kitchen Counter', 700, 1, 1),
  fish_tank: F('Fish Tank', 2500, 2, 1, 'floor', { use: 'tank' }),
  toy_chest: F('Toy Chest', 500, 1, 1),
  coat_rack: F('Coat Rack', 300, 1, 1),
  // ---- wall -----------------------------------------------------------------------------------
  painting_meadow: F('Meadow Painting', 1200, 2, 1, 'wall'),
  painting_hills: F('Hills Painting', 1500, 2, 1, 'wall'),
  painting_still: F('Still Life', 900, 1, 1, 'wall'),
  wall_clock: F('Wall Clock', 600, 1, 1, 'wall', { use: 'clock' }),
  wall_shelf: F('Wall Shelf', 400, 2, 1, 'wall'),
  mirror: F('Mirror', 800, 1, 1, 'wall', { use: 'wardrobe' }),
  window_box: F('Window Box', 300, 2, 1, 'wall'),
  // ---- flat (rugs) --------------------------------------------------------------------------
  rug_round: F('Round Rug', 500, 2, 2, 'flat'),
  rug_long: F('Runner Rug', 600, 3, 1, 'flat'),
  rug_woven: F('Woven Rug', 900, 3, 2, 'flat'),
  // ---- outdoor ------------------------------------------------------------------------------
  garden_bench: F('Garden Bench', 800, 2, 1, 'outdoor', { use: 'sit' }),
  garden_lamp: F('Garden Lamp', 600, 1, 1, 'outdoor', { use: 'lamp', light: 64 }),
  planter_box: F('Planter Box', 350, 2, 1, 'outdoor'),
  bird_bath: F('Bird Bath', 700, 1, 1, 'outdoor'),
  garden_arch: F('Garden Arch', 1200, 3, 1, 'outdoor', { solid: false }),
  sundial: F('Sundial', 900, 1, 1, 'outdoor', { use: 'clock' }),
  picnic_table: F('Picnic Table', 1100, 3, 2, 'outdoor'),
  flag_pole: F('Flag Pole', 500, 1, 1, 'outdoor'),
};
export const FURNITURE_ORDER = Object.keys(FURNITURE);

/** The farmhouse's starter pieces, placed for new games and migrated saves (today's tiles). */
export const STARTER_FURNITURE = [
  ['bed_single', 2, 2, 0], ['dresser_low', 3, 2, 0], ['bookcase', 4, 2, 0], ['table_small', 9, 5, 0],
  ['chair_wood', 8, 5, 2], ['chair_wood', 11, 5, 1], ['potted_fern', 1, 8, 0], ['potted_fern', 12, 8, 0],
];

/** Interiors pass: more starter pieces (a floor lamp and a bedside lamp that light at night, a wall clock, a coat rack).
 *  New games get them with the rest; older saves get them once as a housewarming gift (bag if the spot is taken). */
export const STARTER_EXTRAS = [['floor_lamp', 5, 2, 0], ['table_lamp', 1, 2, 0], ['wall_clock', 3, 1, 0], ['coat_rack', 5, 9, 0]];

export const WALLPAPERS = {
  honey: { name: 'Honey Stripe', paper: '#d8b48c', stripe: '#cda67c', dot: '#e8cca4', pattern: 'stripe' },
  sage: { name: 'Sage Dots', paper: '#cfe0c4', stripe: '#bcd2ae', dot: '#e8f0e0', pattern: 'dots' },
  rose: { name: 'Rose Floral', paper: '#e8c4c4', stripe: '#d9a8a8', dot: '#f4e0e0', pattern: 'floral' },
  sky: { name: 'Sky Diamond', paper: '#c4d4e8', stripe: '#a8bcd9', dot: '#e0eaf4', pattern: 'diamond' },
  cream: { name: 'Plain Cream', paper: '#efe6d2', stripe: '#e2d6bc', dot: '#f8f2e4', pattern: 'plain' },
  plum: { name: 'Plum Check', paper: '#b89ab8', stripe: '#a284a2', dot: '#d4bcd4', pattern: 'check' },
  oak: { name: 'Oak Panel', paper: '#a87c52', stripe: '#8f6440', dot: '#c49a6c', pattern: 'panel' },
  brick: { name: 'Red Brick', paper: '#b0604a', stripe: '#8f4a38', dot: '#c8806a', pattern: 'brick' },
  moss: { name: 'Moss Stripe', paper: '#8fa86a', stripe: '#7a9458', dot: '#a8c084', pattern: 'stripe' },
  night: { name: 'Night Dots', paper: '#3a4a6a', stripe: '#2e3c58', dot: '#d9c870', pattern: 'dots' },
  lemon: { name: 'Lemon Floral', paper: '#efe0a0', stripe: '#e0cc80', dot: '#f8f0c8', pattern: 'floral' },
  slate: { name: 'Slate Plain', paper: '#8a909a', stripe: '#767c86', dot: '#a4aab4', pattern: 'plain' },
};
export const FLOORS = {
  oak: { name: 'Oak Boards', style: 'oak' },
  pine: { name: 'Pine Boards', style: 'pine' },
  walnut: { name: 'Walnut Boards', style: 'walnut' },
  check: { name: 'Checker Tiles', style: 'tile_check' },
  terracotta: { name: 'Terracotta Tiles', style: 'tile_terracotta' },
  stone: { name: 'Flagstones', style: 'stone' },
  carpet_red: { name: 'Red Carpet', style: 'carpet_red' },
  carpet_blue: { name: 'Blue Carpet', style: 'carpet_blue' },
  herringbone: { name: 'Herringbone', style: 'herringbone' },
  straw: { name: 'Straw Matting', style: 'straw' },
};
export const WALL_PRICE = 300;
export const FLOOR_PRICE = 350;

// Phase 2 modern touches: flat TV, laptop desk, espresso machine and friends (data/modern.js; art gfx/modernSprites.js).
// Merged here so every furniture rule (placement, objects, items, the Birchwhistle catalogue) covers them too.
import { MODERN_FURNITURE } from './modern.js';
for (const [id, f] of Object.entries(MODERN_FURNITURE)) {
  if (FURNITURE[id]) continue;
  FURNITURE[id] = f;
  FURNITURE_ORDER.push(id);
}
