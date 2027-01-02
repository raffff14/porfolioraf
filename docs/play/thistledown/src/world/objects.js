// Object type definitions. Pure data: footprint (tiles) and solidity. Art lives in gfx/sprites.js.
import { FURNITURE } from '../data/furniture.js';

export const OBJECT_TYPES = {
  // Nature
  tree_oak: { fw: 1, fh: 1, solid: true, fadeBehind: true },
  tree_pine: { fw: 1, fh: 1, solid: true, fadeBehind: true },
  tree_birch: { fw: 1, fh: 1, solid: true, fadeBehind: true },
  bush: { fw: 1, fh: 1, solid: true },
  rock: { fw: 1, fh: 1, solid: true },
  boulder: { fw: 2, fh: 2, solid: true },
  stump: { fw: 1, fh: 1, solid: true },
  weeds: { fw: 1, fh: 1, solid: true },
  log: { fw: 2, fh: 1, solid: true },
  reeds: { fw: 1, fh: 1, solid: false },

  // Village props
  fence: { fw: 1, fh: 1, solid: true },
  sign: { fw: 1, fh: 1, solid: true },
  mailbox: { fw: 1, fh: 1, solid: true },
  lamp: { fw: 1, fh: 1, solid: true },
  bench: { fw: 2, fh: 1, solid: true },
  fountain: { fw: 3, fh: 2, solid: true },
  well: { fw: 2, fh: 2, solid: true },
  noticeboard: { fw: 2, fh: 1, solid: true },
  barrel: { fw: 1, fh: 1, solid: true },
  crate: { fw: 1, fh: 1, solid: true },
  flowerpot: { fw: 1, fh: 1, solid: true },
  haybale: { fw: 1, fh: 1, solid: true },
  shippingbin: { fw: 2, fh: 1, solid: true },
  building: { fw: 0, fh: 0, solid: true }, // size from BUILDINGS

  // Player-placed craftables (Stage 1)
  chest: { fw: 1, fh: 1, solid: true },
  scarecrow: { fw: 1, fh: 1, solid: true },
  torch: { fw: 1, fh: 1, solid: true, light: 56 },
  sprinkler: { fw: 1, fh: 1, solid: true },
  stone_path: { fw: 1, fh: 1, solid: false, flat: true }, // drawn under everything else
  giant_crop: { fw: 3, fh: 3, solid: true }, // data.crop

  // T1 energy equipment (see data/energy.js)
  solar_panel: { fw: 1, fh: 1, solid: true, energy: true },
  battery_bank: { fw: 1, fh: 1, solid: true, energy: true },
  hybrid_inverter: { fw: 1, fh: 1, solid: true, energy: true },
  grid_meter: { fw: 1, fh: 1, solid: true, energy: true },
  energy_monitor: { fw: 1, fh: 1, solid: true, energy: true },
  electric_lamp: { fw: 1, fh: 1, solid: true, energy: true },

  // T2 smart home (see data/smarthome.js)
  smart_hub: { fw: 1, fh: 1, solid: true, energy: true },
  irrigation_pump: { fw: 1, fh: 1, solid: true, energy: true },
  smart_sprinkler: { fw: 1, fh: 1, solid: true, energy: true },
  soil_sensor: { fw: 1, fh: 1, solid: true, energy: true },
  light_sensor: { fw: 1, fh: 1, solid: true, energy: true },
  motion_sensor: { fw: 1, fh: 1, solid: true, energy: true },
  weather_station: { fw: 1, fh: 1, solid: true, energy: true },

  // T3 robots (see data/robots.js); the robots themselves are entities, not objects
  charging_dock: { fw: 1, fh: 1, solid: true, energy: true },
  robot_crate: { fw: 1, fh: 1, solid: true },
  drone_pad: { fw: 1, fh: 1, solid: false, flat: true, energy: true }, // T4: walk over it; the drone lands on it
  // T5 industry (data/industry.js): belts are flat and walkable, arms and machines are solid
  research_desk: { fw: 2, fh: 1, solid: true }, // T7: furniture, farm or farmhouse
  ground_station: { fw: 1, fh: 1, solid: true, energy: true }, // T6
  // M4: animal buildings (placed from a kit, built over 2 days), their fittings, forage
  coop: { fw: 6, fh: 4, solid: true },
  barn: { fw: 8, fh: 5, solid: true },
  trough: { fw: 2, fh: 1, solid: true },
  nest_box: { fw: 1, fh: 1, solid: true },
  forage: { fw: 1, fh: 1, solid: false },
  // M5: Greystone Ridge + the Deepdelve mines
  mine_entrance: { fw: 3, fh: 2, solid: true },
  mine_rock: { fw: 1, fh: 1, solid: true }, // variant 0..3; data.ladder hides the way down
  ore_node: { fw: 1, fh: 1, solid: true }, // data.ore: copper | iron | gold
  gem_node: { fw: 1, fh: 1, solid: true }, // data.gem: a GEMS id
  mine_crate: { fw: 1, fh: 1, solid: true },
  ladder_down: { fw: 1, fh: 1, solid: false },
  ladder_up: { fw: 1, fh: 1, solid: false },
  lift: { fw: 1, fh: 1, solid: true },
  mine_chest: { fw: 1, fh: 1, solid: true }, // obj.opened
  stalagmite: { fw: 1, fh: 1, solid: true }, // decoration, variant
  cave_crystal: { fw: 1, fh: 1, solid: true }, // decoration + light
  smelting_kiln: { fw: 1, fh: 1, solid: true }, // placeable; obj.working, obj.ready
  telescope: { fw: 1, fh: 1, solid: true }, // T6: not powered
  conveyor: { fw: 1, fh: 1, solid: false, flat: true, energy: true },
  sorter: { fw: 1, fh: 1, solid: false, flat: true, energy: true },
  robot_arm: { fw: 1, fh: 1, solid: true, energy: true },
  juice_press: { fw: 1, fh: 1, solid: true, energy: true },
  dehydrator: { fw: 1, fh: 1, solid: true, energy: true },
  seed_mill: { fw: 1, fh: 1, solid: true, energy: true },
  arc_furnace: { fw: 1, fh: 1, solid: true, energy: true },

  // M6: the Twelve Lanterns (story), restoration before/after pairs (swapped by world flags), festival decor
  lantern_post: { fw: 1, fh: 1, solid: true }, // data.lantern 1..11; obj.lit from flags
  great_lantern: { fw: 2, fh: 3, solid: true }, // data.lantern 12, Keepers' Rise summit
  restoration_ledger: { fw: 1, fh: 1, solid: true }, // lectern in the village square
  journal_page: { fw: 1, fh: 1, solid: false }, // data.page; flagOff page.N
  flowerbed: { fw: 2, fh: 1, solid: true },
  flowerbed_bloom: { fw: 2, fh: 1, solid: true },
  jetty_broken: { fw: 3, fh: 2, solid: false }, // drawn over water; never walked on
  jetty: { fw: 3, fh: 2, solid: false },
  rowboat: { fw: 2, fh: 1, solid: true },
  footbridge: { fw: 3, fh: 1, solid: false },
  brambles: { fw: 1, fh: 1, solid: true },
  deadfall: { fw: 2, fh: 1, solid: true },
  bandstand_ruin: { fw: 4, fh: 3, solid: true },
  bandstand: { fw: 4, fh: 3, solid: true },
  show_pen_broken: { fw: 5, fh: 3, solid: true },
  show_pen: { fw: 5, fh: 3, solid: true },
  shelter_ruin: { fw: 3, fh: 2, solid: true },
  shelter: { fw: 3, fh: 2, solid: true },
  rockslide: { fw: 3, fh: 2, solid: true },
  keepers_gate: { fw: 3, fh: 1, solid: true },
  keepers_gate_open: { fw: 3, fh: 1, solid: false },
  roof_hole: { fw: 2, fh: 1, solid: false }, // over the lodge roof; placed with a taller footprint so it sorts above the lodge
  hearth: { fw: 2, fh: 1, solid: true },
  bunk: { fw: 2, fh: 1, solid: true },
  keepers_desk: { fw: 2, fh: 1, solid: true },
  wall_hook: { fw: 1, fh: 1, solid: false },
  stall: { fw: 3, fh: 2, solid: true }, // awning colour from map.festival
  bunting_post: { fw: 1, fh: 1, solid: false },
  judge_table: { fw: 3, fh: 1, solid: true },
  display_table: { fw: 3, fh: 1, solid: true },
  flower_tub: { fw: 1, fh: 1, solid: true },
  petal_arch: { fw: 3, fh: 1, solid: false },
  derby_board: { fw: 2, fh: 2, solid: true },
  pennant: { fw: 1, fh: 1, solid: false },
  pumpkin_pile: { fw: 2, fh: 1, solid: true },
  toss_stand: { fw: 3, fh: 2, solid: true },
  snowman: { fw: 1, fh: 1, solid: true },
  snow_wall: { fw: 3, fh: 1, solid: true },
  frost_tree: { fw: 1, fh: 1, solid: true },
  bonfire: { fw: 2, fh: 2, solid: true },
  lantern_rack: { fw: 1, fh: 1, solid: true },
  // M6 decor the player places from festival items (never authored on maps)
  blossom_wreath: { fw: 1, fh: 1, solid: true },
  rose_trellis: { fw: 1, fh: 1, solid: true },
  trophy_fish: { fw: 1, fh: 1, solid: true },
  derby_flag: { fw: 1, fh: 1, solid: true },
  carved_pumpkin: { fw: 1, fh: 1, solid: true },
  harvest_basket: { fw: 1, fh: 1, solid: true },
  snow_globe: { fw: 1, fh: 1, solid: true },
  frost_wreath: { fw: 1, fh: 1, solid: true },
  keepers_lantern: { fw: 1, fh: 1, solid: true },
  blue_ribbon: { fw: 1, fh: 1, solid: true },
  red_ribbon: { fw: 1, fh: 1, solid: true },
  yellow_ribbon: { fw: 1, fh: 1, solid: true },

  // Interior furniture
  bed: { fw: 1, fh: 2, solid: true },
  table: { fw: 2, fh: 1, solid: true },
  chair: { fw: 1, fh: 1, solid: true },
  stool: { fw: 1, fh: 1, solid: true },
  stove: { fw: 2, fh: 1, solid: true },
  bookshelf: { fw: 2, fh: 1, solid: true },
  fireplace: { fw: 2, fh: 1, solid: true },
  plant: { fw: 1, fh: 1, solid: true },
  counter: { fw: 1, fh: 1, solid: true }, // fw set per placement
  shelf: { fw: 2, fh: 1, solid: true },
  anvil: { fw: 1, fh: 1, solid: true },
  forge: { fw: 2, fh: 1, solid: true },
  workbench: { fw: 2, fh: 1, solid: true },
  lumber: { fw: 2, fh: 1, solid: true },
  // village redesign: town dressing (authored only, not sold)
  veg_patch: { fw: 2, fh: 2, solid: true },
  woodpile: { fw: 2, fh: 1, solid: true },
  cart: { fw: 2, fh: 1, solid: true },
  hedge: { fw: 1, fh: 1, solid: true },
  laundry_line: { fw: 3, fh: 1, solid: true },
  cot: { fw: 1, fh: 2, solid: true },
  cabinet: { fw: 1, fh: 1, solid: true },
  dresser: { fw: 1, fh: 1, solid: true },

  // M7: kitchen, museum and digging
  fridge: { fw: 1, fh: 2, solid: true }, // interact { kind: 'fridge' }
  display_case: { fw: 1, fh: 1, solid: true }, // data.slot; World sets obj.item
  donation_desk: { fw: 2, fh: 1, solid: true }, // interact { kind: 'museum' }
  dig_spot: { fw: 1, fh: 1, solid: false }, // wiggling earth, dug with the hoe
  greenhouse: { fw: 6, fh: 5, solid: true }, // placed farm buildings (like coop/barn); also in BUILDINGS
  shed: { fw: 4, fh: 3, solid: true },
};

// M7: every furniture piece is an object type; footprint and solidity come from data/furniture.js.
// Rugs (spot 'flat') are flat: walkable and drawn under everything.
for (const [id, f] of Object.entries(FURNITURE)) {
  if (OBJECT_TYPES[id]) continue;
  OBJECT_TYPES[id] = { fw: f.fw, fh: f.fh, solid: f.solid, furniture: true, ...(f.spot === 'flat' ? { flat: true } : {}) };
}

// Phase 1: traditional artisan crafts (data/artisan.js), 1x1 placeables like the kiln; obj.working, obj.ready, obj.out
for (const id of ['preserves_jar', 'cheese_press', 'whisking_crock', 'spinning_wheel']) OBJECT_TYPES[id] ||= { fw: 1, fh: 1, solid: true };

// Wendmouth Strand and the Glimmer Dell (art: gfx/shoreSprites.js). rock_pool, sea_chest and glow_moths are put on
// the map by World (coastWorld.js) only while the tide is out / the moths are about; driftwood washes up after storms.
Object.assign(OBJECT_TYPES, {
  sea_rock: { fw: 1, fh: 1, solid: true }, // barnacled rock, variant
  marram: { fw: 1, fh: 1, solid: false }, // dune grass
  rock_pool: { fw: 2, fh: 1, solid: true }, // obj.stocked: searched yet this low tide?
  driftwood: { fw: 2, fh: 1, solid: true },
  beached_boat: { fw: 3, fh: 1, solid: true },
  sea_chest: { fw: 1, fh: 1, solid: true },
  tide_board: { fw: 1, fh: 1, solid: true },
  thorn_tangle: { fw: 2, fh: 1, solid: true }, // Hearthwood's north gap; flagOff found.dell
  ancient_stump: { fw: 2, fh: 2, solid: true }, // variant 1 while felled
  elder_oak: { fw: 2, fh: 2, solid: true, fadeBehind: true },
  glow_moths: { fw: 1, fh: 1, solid: false },
  heartwood_bench: { fw: 2, fh: 1, solid: true }, // placeable keepsakes
  tide_chime: { fw: 1, fh: 1, solid: true },
});

/**
 * Building variants. w/h = footprint in tiles; door = column offset of the door tile in the bottom row.
 * wall: 'wood' | 'plaster' | 'stone'. sign: icon drawn on the hanging sign.
 */
export const BUILDINGS = {
  farmhouse: { w: 7, h: 5, door: 3, roof: 'roofRed', wall: 'wood', chimney: true, windows: 2, name: 'Farmhouse' },
  store: { w: 8, h: 5, door: 4, roof: 'roofGreen', wall: 'plaster', sign: 'bag', awning: true, windows: 2, name: 'Fernsby General Store' },
  smithy: { w: 7, h: 5, door: 3, roof: 'roofSlate', wall: 'stone', sign: 'anvil', chimney: true, windows: 1, name: 'Ironroot Smithy' },
  carpenter: { w: 7, h: 5, door: 3, roof: 'roofBrown', wall: 'wood', sign: 'saw', windows: 2, name: 'Birchwhistle Carpentry' },
  clinic: { w: 6, h: 5, door: 2, roof: 'roofBlue', wall: 'plaster', sign: 'heart', windows: 2, name: 'Willowmere Clinic' },
  tavern: { w: 9, h: 6, door: 4, roof: 'roofPlum', wall: 'wood', sign: 'mug', chimney: true, windows: 3, name: 'The Copper Kettle' },
  house_a: { w: 5, h: 4, door: 2, roof: 'roofTeal', wall: 'plaster', windows: 1, name: 'Cottage' },
  house_b: { w: 5, h: 4, door: 1, roof: 'roofOchre', wall: 'wood', windows: 1, chimney: true, name: 'Cottage' },
  house_c: { w: 6, h: 4, door: 3, roof: 'roofRed', wall: 'stone', windows: 2, name: 'Stone House' },
  lodge: { w: 7, h: 5, door: 3, roof: 'roofSlate', wall: 'stone', chimney: true, windows: 2, name: "Keepers' Lodge" }, // M6, Keepers' Rise
  // M7
  greenhouse: { w: 6, h: 5, door: 2, roof: 'roofBlue', wall: 'plaster', windows: 2, glass: true, name: 'Greenhouse' }, // art draws glass panes
  shed: { w: 4, h: 3, door: 1, roof: 'roofBrown', wall: 'wood', windows: 1, name: 'Shed' },
  archive: { w: 8, h: 5, door: 4, roof: 'roofSlate', wall: 'stone', windows: 2, name: 'Hollow Archive' }, // art adds the plaque
};

// Phase 2 modern touches in the village (authored only, not sold; art gfx/modernSprites.js). The LED street lamps are
// 'electric_lamp' objects marked powered (the village is on the Co-op mains).
Object.assign(OBJECT_TYPES, {
  bus_shelter: { fw: 2, fh: 1, solid: true }, // Wend Valley Shuttle stop by the bridge
  charge_kiosk: { fw: 1, fh: 1, solid: true }, // Valley Co-op charge & call kiosk, interact { kind: 'kiosk' }
  vending_machine: { fw: 1, fh: 1, solid: true }, // by the Copper Kettle, interact { kind: 'vending' }
  bike_rack: { fw: 2, fh: 1, solid: true },
});

// Phase 3 mines (data/deep.js, art gfx/deepSprites.js): the grove's mushrooms and two placeable lamps
Object.assign(OBJECT_TYPES, {
  glowcap: { fw: 1, fh: 1, solid: false },
  moth_lamp: { fw: 1, fh: 1, solid: true },
  wisp_bowl: { fw: 1, fh: 1, solid: true },
});

// Phase 3: the incubator, placeable only in the coop (world/pastureWorld.js; art gfx/pastureSprites.js)
OBJECT_TYPES.incubator = { fw: 1, fh: 1, solid: true };

// Phase 3 crops: a planted fruit tree. data { kind, age, fruit } (data/orchard.js, world/orchardWorld.js). Not a 'tree_' type
// on purpose: those are wild timber.
OBJECT_TYPES.fruit_tree = { fw: 1, fh: 1, solid: true, fadeBehind: true };

// Phase 4 (data/legends.js, art gfx/legendIcons.js): mounts of the Old Ones and the river finds, placed like festival decor
import { LEGEND_ORDER, RIVER_DECOR, mountOf } from '../data/legends.js';
for (const id of LEGEND_ORDER) OBJECT_TYPES[mountOf(id)] = { fw: 2, fh: 1, solid: true };
for (const id of RIVER_DECOR) OBJECT_TYPES[id] = { fw: 1, fh: 1, solid: true };

// Phase 4 night events (world/nightWorld.js, art gfx/nightSprites.js): only ever on a map for a few days, never saved in mapState
Object.assign(OBJECT_TYPES, {
  night_star: { fw: 1, fh: 1, solid: true },
  night_mushroom: { fw: 1, fh: 1, solid: false },
  night_fern: { fw: 1, fh: 1, solid: false },
  night_parcel: { fw: 1, fh: 1, solid: false },
  night_windfall: { fw: 1, fh: 1, solid: false },
  night_print: { fw: 1, fh: 1, solid: false, flat: true },
  night_hollow: { fw: 1, fh: 1, solid: false },
});

// Phase 4 festivals (data/festivalYears.js, art gfx/festSprites.js): keepsakes, Tobin's kite table, the sewing frame on
// Quilting Day and the village quilt in the square (both show obj.quilt, set by world/festWorld.js)
import { FEST_DECOR } from '../data/festivalYears.js';
for (const id of Object.keys(FEST_DECOR)) OBJECT_TYPES[id] = { fw: 1, fh: 1, solid: true };
OBJECT_TYPES.kite_table = { fw: 3, fh: 1, solid: true };
OBJECT_TYPES.quilt_frame = { fw: 4, fh: 1, solid: true };
OBJECT_TYPES.village_quilt = { fw: 4, fh: 1, solid: true, fadeBehind: true };
