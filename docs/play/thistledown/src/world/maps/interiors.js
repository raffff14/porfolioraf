import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { OBJECT_TYPES } from '../objects.js';
import { NPCS } from '../../data/npcs.js';

const look = (...lines) => ({ kind: 'text', label: 'Look', lines });
const read = (...lines) => ({ kind: 'text', label: 'Read', lines });

/**
 * Room shell: VOID border (left, right, bottom), two rows of WALL across the top, floor elsewhere,
 * a doorway gap in the bottom row with a mat, an exit warp back to the parent map and an 'entrance' spawn.
 */
function room(id, { w, h, door, parent, name, floor = T.FLOOR_WOOD, wallStyle, floorStyle }) {
  const b = new MapBuilder(id, w, h, floor, { indoor: true, parent, name, wallStyle, floorStyle });
  b.rect(0, 0, 1, h, T.VOID).rect(w - 1, 0, 1, h, T.VOID).rect(0, h - 1, w, 1, T.VOID);
  b.rect(1, 0, w - 2, 2, T.WALL);
  b.set(door, h - 1, floor);
  b.decal('mat', door, h - 1);
  b.warp(door, h - 1, 1, 1, parent, `door_${id}`, 'down');
  b.spawn('entrance', door, h - 2, 'up');
  b.reserve(door - 1, h - 3, 3, 2); // keep the way in clear
  return b;
}

/** Every tile a villager's schedule stops on inside this room. */
function stopTiles(mapId) {
  const keep = new Set();
  for (const npc of Object.values(NPCS)) {
    const stops = Array.isArray(npc.schedule) ? npc.schedule : Object.values(npc.schedule || {}).flat(3);
    for (const st of stops) if (st?.map === mapId) keep.add(`${st.x},${st.y}`);
  }
  return keep;
}

/**
 * Interiors pass: extra furnishing added after everything else in a room (no RNG, nothing above moves). Pieces
 * are 'soft' (an older save's placed things win), skip villagers' stop tiles, reserved tiles and the floor
 * next to the door, and only go on floor (or, for wall pieces, the wall row just above the floor).
 * list: [type, x, y, opts?]
 */
function dress(b, list) {
  const keep = stopTiles(b.id);
  for (const [type, x, y, opts = {}] of list) {
    const def = OBJECT_TYPES[type];
    if (!def) continue;
    let ok = true;
    for (let j = y; j < y + def.fh && ok; j++) {
      for (let i = x; i < x + def.fw && ok; i++) {
        const g = b.get(i, j);
        const wall = opts.wall === true;
        if (wall ? g !== T.WALL || b.get(i, j + 1) === T.WALL || b.get(i, j + 1) === T.VOID : g === T.WALL || g === T.VOID) ok = false;
        if (keep.has(`${i},${j}`) || b.reserved[j * b.w + i]) ok = false;
      }
    }
    if (ok) b.add(type, x, y, { variant: opts.variant ?? 0, name: opts.name, interact: opts.interact, soft: true, optional: true });
  }
}

/**
 * The farmhouse, by upgrade tier (M7). Tier 0 is the original one-room cottage; each tier adds a room to the right
 * or below without moving anything that was there (every tier-0 floor tile keeps its coordinates).
 *   tier 1: + kitchen east of the main room (fridge, two counters)
 *   tier 2: + bedroom below the kitchen
 *   tier 3: + stone-floored cellar east of the kitchen (barrels)
 * The movable starter furniture (bed, wardrobe, bookcase, table, chairs, ferns) is placed by the World as placed
 * objects; only the fireplace, stove and cupboard are authored here. `map.rooms` lists each room's floor rect
 * (its wall row is y - 1); `map.doorways` lists the floor tiles cut through internal walls (keep them clear).
 */
export function farmhouse(tier = 0) {
  tier = Math.max(0, Math.min(3, Math.floor(Number(tier) || 0)));
  const W = tier >= 3 ? 29 : tier >= 1 ? 22 : 14;
  const H = tier >= 2 ? 18 : 11;
  const door = 7;
  const b = new MapBuilder('farmhouse', W, H, T.VOID, {
    indoor: true, parent: 'farm', name: 'Farmhouse',
    wallStyle: { paper: '#d8b48c', stripe: '#cda67c', dot: '#e8cca4' }, floorStyle: 'oak',
  });
  const rooms = [{ id: 'main', name: 'Living Room', x: 1, y: 2, w: 12, h: 8 }];
  const doorways = [];
  const cut = (x, y) => {
    b.set(x, y, T.FLOOR_WOOD);
    doorways.push({ x, y });
  };
  // the original cottage: two rows of wall across the top, the floor, the front door in the bottom row
  b.rect(1, 0, W - 2, 2, T.WALL);
  b.rect(1, 2, 12, 8, T.FLOOR_WOOD);
  b.set(door, 10, T.FLOOR_WOOD);
  b.decal('mat', door, 10);
  b.warp(door, 10, 1, 1, 'farm', 'door_farmhouse', 'down');
  b.spawn('entrance', door, 9, 'up');
  b.reserve(door - 1, 8, 3, 2); // keep the way in clear

  b.spawn('bed', 2, 4, 'down');
  b.add('fireplace', 7, 2, { name: 'Fireplace', interact: look('The hearth is swept and ready. A good fire would make this place feel like home.') });
  b.add('stove', 10, 2, { name: 'Stove', interact: look('An old iron stove. It still lights on the second try.') });
  b.add('cabinet', 12, 2, { variant: 2, name: 'Cupboard', interact: look('A tin of oats, a jar of honey and three mismatched cups.') }); // interiors pass: a kitchen dresser, not the clinic's cabinet
  b.decal('rug', 4, 5, { w: 3, h: 2, color: '#a8423a' });
  b.decal('window', 2, 0, { curtain: '#c9534f' });
  b.decal('window', 11, 0, { curtain: '#c9534f' });
  b.decal('painting', 9, 0);

  if (tier >= 1) { // kitchen, east, through a doorway in the dividing wall
    b.rect(13, 2, 1, 8, T.WALL);
    cut(13, 6);
    b.rect(14, 2, 7, 8, T.FLOOR_WOOD);
    rooms.push({ id: 'kitchen', name: 'Kitchen', x: 14, y: 2, w: 7, h: 8 });
    b.add('fridge', 14, 2, { name: 'Icebox', interact: { kind: 'fridge', label: 'Open' } });
    b.add('counter', 15, 2, { name: 'Counter' });
    b.add('counter', 16, 2, { name: 'Counter' });
    b.decal('window', 18, 0, { curtain: '#c9534f' });
    b.reserve(12, 6, 3, 1); // the way through
    // interiors pass: a run of worktop, a crockery shelf and a rag rug by the stove end
    dress(b, [
      ['kitchen_counter', 17, 2], ['shelf', 19, 2, { variant: 12, name: 'Crockery Shelf' }],
      ['wall_shelf', 15, 1, { wall: true }],
    ]);
    b.decal('rug', 15, 6, { w: 3, h: 2, color: '#6a8a5a' });
  }
  if (tier >= 2) { // bedroom, below the kitchen
    b.rect(14, 10, 7, 2, T.WALL);
    cut(17, 10);
    cut(17, 11);
    b.rect(14, 12, 7, 5, T.FLOOR_WOOD);
    rooms.push({ id: 'bedroom', name: 'Bedroom', x: 14, y: 12, w: 7, h: 5 });
    b.decal('window', 15, 10, { curtain: '#6a7fb0' });
    b.decal('window', 19, 10, { curtain: '#6a7fb0' }); // interiors pass: a second window and a rug
    b.decal('rug', 15, 13, { w: 4, h: 3, color: '#5a6a9a' });
    dress(b, [['potted_palm', 14, 12], ['table_lamp', 20, 12]]);
    b.reserve(17, 9, 1, 4);
  }
  if (tier >= 3) { // cellar, east of the kitchen: stone floor, barrels
    b.rect(21, 2, 1, 8, T.WALL);
    cut(21, 7);
    b.rect(22, 2, 6, 8, T.FLOOR_STONE);
    rooms.push({ id: 'cellar', name: 'Cellar', x: 22, y: 2, w: 6, h: 8 });
    for (const [x, y] of [[22, 2], [23, 2], [27, 2], [27, 3], [27, 9]]) {
      b.add('barrel', x, y, { name: 'Barrel', interact: look('A barrel of cool, dark cellar air. Good for keeping things.') });
    }
    b.add('crate', 22, 9);
    b.reserve(20, 7, 3, 1);
    dress(b, [['shelf', 24, 2, { variant: 12, name: 'Preserves Shelf', interact: look('Jars, tins and a crock of pickles, all labelled in your own hand. Or they will be.') }], ['crate', 23, 9], ['haybale', 27, 6]]); // interiors pass
  }

  const map = b.build();
  map.tier = tier;
  map.rooms = rooms;
  map.doorways = doorways;
  return map;
}

export function store() {
  const b = room('store', {
    w: 16, h: 11, door: 8, parent: 'village', name: 'Fernsby General Store',
    wallStyle: { paper: '#cfe0c4', stripe: '#bcd2ae', dot: '#e8f0e0' }, floorStyle: 'pine',
  });
  const goods = [
    ['Seed packets, sorted by season, each with a hand-drawn picture of what it might become.'],
    ['Jars of preserves, lamp oil, string, candles and a basket of mismatched buttons.'],
    ['Watering cans, trowels and a hoe with a price tag that has been crossed out twice.'],
    ['Flour, salt, dried beans and a tin labelled simply: BISCUITS - DO NOT.'],
  ];
  [2, 5, 9, 12].forEach((x, i) => b.add('shelf', x, 2, { variant: i, name: 'Shelf', interact: look(...goods[i]) }));
  b.add('plant', 14, 2);
  b.add('counter', 2, 5, {
    fw: 5,
    name: 'Shop Counter',
    interact: { kind: 'shop', shop: 'general_store', label: 'Shop' },
  });
  b.add('crate', 13, 6);
  b.add('crate', 13, 7);
  b.add('barrel', 1, 8);
  b.add('barrel', 2, 8);
  dress(b, [ // interiors pass
    ['wall_clock', 7, 1, { wall: true }],
    ['display_table', 10, 8, { name: 'Produce Table', interact: look('Whatever came in from the farms this morning, sorted by colour more than by kind.') }],
    ['potted_fern', 1, 2], ['floor_lamp', 14, 8], ['coat_rack', 5, 9, { name: 'Umbrella Stand' }],
  ]);
  b.decal('rug', 6, 6, { w: 4, h: 2, color: '#4f7a4a' });
  b.decal('window', 4, 0, { curtain: '#4f8c59' });
  b.decal('window', 11, 0, { curtain: '#4f8c59' });
  return b.build();
}

export function smithy() {
  const b = room('smithy', {
    w: 14, h: 11, door: 7, parent: 'village', name: 'Ironroot Smithy', floor: T.FLOOR_STONE,
    wallStyle: { paper: '#a89c90', stripe: '#9a8e82', dot: '#bcb0a4' }, floorStyle: 'flagstone',
  });
  b.add('forge', 2, 2, { name: 'Forge', interact: look('The coals glow a deep orange even with nobody at the bellows. The heat reaches you from across the room.') });
  b.add('cabinet', 5, 2, { variant: 3, name: 'Tool Rack', interact: look('Hammers hang in order of size. One gap on the rack is labelled, in careful letters, LANTERN TONGS.') });
  b.add('shelf', 9, 2, { variant: 10, name: 'Ore Shelf', interact: look('Lumps of copper and iron ore, each tagged with the depth it came from. None are tagged deeper than floor ten.') });
  b.add('barrel', 12, 2, { name: 'Quench Barrel', interact: look('A barrel of black water for quenching hot iron. It hisses faintly, as if remembering.') });
  b.add('anvil', 5, 5, { name: 'Anvil', interact: look('A heavy anvil, its face polished bright from years of work. A half-finished hinge lies cooling on it.') });
  b.add('workbench', 9, 5, { name: 'Workbench', interact: look('Files, punches and a sketch of an ornate lantern frame, annotated with question marks.') });
  b.add('crate', 12, 8);
  b.add('crate', 1, 8);
  dress(b, [['wall_shelf', 7, 1, { wall: true }], ['barrel', 1, 6], ['crate', 12, 9], ['crate', 2, 9], ['stool', 10, 6]]); // interiors pass
  b.decal('window', 10, 0, { curtain: '#5d6274' });
  return b.build();
}

export function carpenter() {
  const b = room('carpenter', {
    w: 14, h: 11, door: 7, parent: 'village', name: 'Birchwhistle Carpentry',
    wallStyle: { paper: '#e2c9a0', stripe: '#d6ba8e', dot: '#efdcbc' }, floorStyle: 'birch',
  });
  b.add('shelf', 2, 2, { name: 'Shelf', interact: look('Jars of nails sorted by length, and a carved wooden owl with one eye unfinished.') });
  b.add('bookshelf', 5, 2, {
    name: 'Plan Shelf',
    interact: read('Rolled blueprints: barns, coops, a footbridge, a greenhouse.', 'One roll is sealed with wax and marked HEARTHWOOD STATION - DO NOT LEND.'),
  });
  b.add('lumber', 9, 2, { name: 'Lumber', interact: look('Neatly stacked planks of oak and birch, each stamped with the date it was cut.') });
  b.add('plant', 12, 2);
  b.add('workbench', 2, 5, { name: 'Workbench', interact: look('A half-built chair waits in the vice. The shavings beneath it smell of honey and pine.') });
  b.add('stool', 4, 6);
  b.add('table', 9, 6);
  b.add('chair', 11, 6);
  dress(b, [['wall_shelf', 7, 1, { wall: true }], ['lumber', 1, 8], ['floor_lamp', 12, 8], ['coat_rack', 12, 9], ['toy_chest', 3, 9, { name: 'Toy Chest', interact: look('Wooden animals, half of them still unpainted. The owl has been given a second eye after all.') }]]); // interiors pass
  b.decal('rug', 5, 7, { w: 3, h: 2, color: '#8d5c3d' });
  b.decal('window', 3, 0, { curtain: '#8d5c3d' });
  b.decal('painting', 10, 0);
  return b.build();
}

export function clinic() {
  const b = room('clinic', {
    w: 12, h: 11, door: 6, parent: 'village', name: 'Willowmere Clinic', floor: T.FLOOR_TILE,
    wallStyle: { paper: '#dfe8f0', stripe: '#cfdbe6', dot: '#f2f6fa' }, floorStyle: 'tile',
  });
  b.add('cot', 2, 2, { name: 'Cot', interact: look('A narrow cot with crisp sheets folded exactly square.') });
  b.add('cot', 4, 2, { name: 'Cot', interact: look('This cot has a heated stone wrapped in wool at its foot.') });
  b.add('cabinet', 8, 2, { name: 'Medicine Cabinet', interact: look('Tinctures labelled in two hands: one neat, one hurried. The hurried one writes mostly about sleep.') });
  b.add('plant', 10, 2);
  b.add('counter', 7, 6, { fw: 3, name: 'Desk', interact: read("An appointment book lies open. Today's page is empty except for a doodle of a cat.") });
  b.add('chair', 1, 7);
  b.add('chair', 1, 8);
  dress(b, [ // interiors pass
    ['side_table', 3, 2], ['wall_clock', 7, 1, { wall: true }], ['potted_palm', 1, 2],
    ['side_table', 1, 9], ['potted_fern', 2, 9], ['bookcase', 10, 8, { name: 'Medical Books', interact: look('Herbals, a fat book on bones, and a slim one titled SLEEP, AND THE LACK OF IT.') }], ['floor_lamp', 10, 9],
  ]);
  b.decal('rug', 2, 7, { w: 2, h: 2, color: '#6a9ae0' });
  b.decal('window', 6, 0, { curtain: '#6a9ae0' });
  return b.build();
}

export function tavern() {
  const b = room('tavern', {
    w: 18, h: 12, door: 9, parent: 'village', name: 'The Copper Kettle',
    wallStyle: { paper: '#b98a6a', stripe: '#ab7c5e', dot: '#cfa07c' }, floorStyle: 'walnut',
  });
  b.add('shelf', 2, 2, { variant: 11, name: 'Bottle Shelf', interact: look('Cordials in every colour, plus one dusty bottle labelled FOR THE LANTERN NIGHT.') });
  b.add('shelf', 4, 2, { variant: 11, name: 'Kettle Shelf', interact: look('A row of copper kettles, polished until they glow. The biggest is dented, and proud of it.') });
  b.add('barrel', 7, 2);
  b.add('barrel', 8, 2);
  b.add('fireplace', 13, 2, { name: 'Fireplace', interact: look('A broad stone hearth. Initials are carved into the mantel, dozens of them, going back generations.') });
  b.add('counter', 2, 4, {
    fw: 6,
    variant: 1,
    name: 'Bar',
    interact: look('The bar is worn smooth by elbows.', "A chalkboard behind it reads: 'Tonight: river trout and honey cake. Ask about the lantern song.'"),
  });
  b.add('stool', 3, 5);
  b.add('stool', 5, 5);
  b.add('table', 4, 8);
  b.add('stool', 3, 8);
  b.add('stool', 6, 8);
  b.add('table', 12, 6);
  b.add('chair', 11, 6);
  b.add('chair', 14, 6);
  b.add('plant', 16, 9);
  b.add('plant', 1, 9);
  dress(b, [['wall_shelf', 7, 1, { wall: true }], ['wall_clock', 16, 1, { wall: true }], ['floor_lamp', 1, 6]]); // interiors pass
  b.decal('rug', 11, 8, { w: 4, h: 2, color: '#7b4258' });
  b.decal('window', 10, 0, { curtain: '#7b4258' });
  b.decal('painting', 6, 0);
  b.decal('window', 15, 0, { curtain: '#7b4258' });
  return b.build();
}

// ---- M4: animal buildings (one coop and one barn per farm) ----------------------------
export function coop() {
  const b = room('coop', {
    w: 12, h: 8, door: 6, parent: 'farm', name: 'Coop',
    wallStyle: { paper: '#c9a27a', stripe: '#bb946c', dot: '#d8b48c' }, floorStyle: 'pine',
  });
  b.opts.animalArea = { x: 1, y: 3, w: 10, h: 3 };
  b.add('trough', 2, 2, { name: 'Feeding Trough', interact: { kind: 'trough', label: 'Fill' } });
  for (const x of [7, 8, 9]) b.add('nest_box', x, 2, { name: 'Nest Box', interact: { kind: 'nest', label: 'Collect' } });
  b.add('haybale', 10, 2);
  b.add('haybale', 1, 5);
  b.decal('rug', 3, 4, { w: 4, h: 2, color: '#d9c27a' }); // a bed of straw
  b.decal('window', 5, 0, { curtain: '#c9a27a' });
  return b.build();
}

export function barn() {
  const b = room('barn', {
    w: 16, h: 10, door: 8, parent: 'farm', name: 'Barn',
    wallStyle: { paper: '#a86b4c', stripe: '#9a5f42', dot: '#bb7c5a' }, floorStyle: 'oak',
  });
  b.opts.animalArea = { x: 1, y: 3, w: 14, h: 4 };
  b.add('trough', 4, 2, { name: 'Hay Trough', interact: { kind: 'trough', label: 'Fill' } });
  b.add('trough', 6, 2, { name: 'Hay Trough', interact: { kind: 'trough', label: 'Fill' } });
  b.add('haybale', 1, 2);
  b.add('haybale', 2, 2);
  b.add('haybale', 13, 2);
  b.add('haybale', 14, 2);
  b.add('barrel', 10, 2);
  b.add('lumber', 11, 2);
  b.add('fence', 1, 7);
  b.add('fence', 14, 7);
  b.decal('rug', 2, 4, { w: 5, h: 2, color: '#d9c27a' });
  b.decal('rug', 9, 4, { w: 5, h: 2, color: '#d9c27a' });
  b.decal('window', 3, 0, { curtain: '#a86b4c' });
  b.decal('window', 12, 0, { curtain: '#a86b4c' });
  return b.build();
}

// ---- M6: the keepers' lodge on Keepers' Rise --------------------------------------------
export function lodge() {
  const b = room('lodge', {
    w: 12, h: 9, door: 6, parent: 'rise', name: "Keepers' Lodge", floor: T.FLOOR_STONE,
    wallStyle: { paper: '#8c7a68', stripe: '#7e6c5c', dot: '#9c8a76' }, floorStyle: 'oak',
  });
  b.add('hearth', 1, 2, { name: 'Hearth', interact: look('Cold ash, swept into a neat pile. Whoever left meant to come back and light it.') });
  b.add('keepers_desk', 5, 2, { name: "Keepers' Desk", interact: { kind: 'story', id: 'desk', label: 'Read' } });
  b.add('wall_hook', 9, 1, { name: 'Wall Hook', interact: { kind: 'story', id: 'tongs', label: 'Look' } });
  b.add('bookshelf', 7, 2, { name: 'Shelf', interact: look('Rows of logbooks, one per winter. The last spine is blank.') });
  b.add('bunk', 9, 5, { name: 'Bunk', interact: look('Two narrow bunks, blankets folded square. Tall coats still hang at the foot.') });
  b.add('table', 3, 5);
  b.add('stool', 2, 5);
  b.add('stool', 5, 5);
  b.add('barrel', 1, 7);
  // page 6 lies on the desk: drawn over the desk's right half without taking its tile
  const k = 2 * b.w + 6;
  const prev = b.occ[k];
  b.occ[k] = -1;
  b.add('journal_page', 6, 2, { name: 'Loose Page', data: { page: 6 }, flagOff: 'page.6', interact: { kind: 'journal_page', page: 6, label: 'Pick up' } });
  b.occ[k] = prev;
  b.decal('rug', 4, 4, { w: 4, h: 2, color: '#6e5a3c' });
  b.decal('window', 3, 0, { curtain: '#5a6e5a' });
  b.decal('window', 8, 0, { curtain: '#5a6e5a' });
  return b.build();
}

// ---- M7: farm buildings and the Hollow Archive ----------------------------------------------
/** Greenhouse: one block of tillable soil (the whole farmArea), a stone walk round it; crops grow in any season. */
export function greenhouse() {
  const b = room('greenhouse', {
    w: 14, h: 11, door: 7, parent: 'farm', name: 'Greenhouse', floor: T.STONE,
    wallStyle: { paper: '#cfe8e2', stripe: '#b6dbd3', dot: '#eef8f5', pattern: 'glass' },
  });
  const bed = { x: 2, y: 2, w: 10, h: 6 }; // walk: columns 1 and 12, rows 8-9
  b.rect(bed.x, bed.y, bed.w, bed.h, T.DIRT);
  b.add('barrel', 1, 9, { name: 'Rain Barrel', interact: look('Rainwater off the glass roof, cool and clean.') });
  b.add('flowerpot', 12, 9, { variant: 2 });
  b.decal('window', 3, 0, { curtain: '#9fd0c4' });
  b.decal('window', 9, 0, { curtain: '#9fd0c4' });
  const map = b.build();
  map.region = 'Farm';
  map.farmArea = bed;
  map.growAnySeason = true;
  return map;
}

/** Shed: an empty plank room for the player to furnish. */
export function shed() {
  const b = room('shed', {
    w: 10, h: 8, door: 5, parent: 'farm', name: 'Shed',
    wallStyle: { paper: '#b8956a', stripe: '#ab875e', dot: '#c8a67c' }, floorStyle: 'pine',
  });
  b.decal('window', 2, 0, { curtain: '#8a6a4a' });
  b.decal('window', 6, 0, { curtain: '#8a6a4a' });
  const map = b.build();
  map.region = 'Farm';
  map.rooms = [{ id: 'main', name: 'Shed', x: 1, y: 2, w: 8, h: 5 }];
  return map;
}

/**
 * The Hollow Archive (on the Green): 36 display cases in three rows (data.slot 0-35, row by row, left to right),
 * the donation desk by the door with the curator behind it, a reading table and plants.
 */
export function archive() {
  const b = room('archive', {
    w: 18, h: 12, door: 9, parent: 'green', name: 'Hollow Archive',
    wallStyle: { paper: '#c9bda6', stripe: '#bdb098', dot: '#ddd2bc' }, floorStyle: 'oak',
  });
  let slot = 0;
  for (const y of [2, 5, 7]) {
    for (const x of [2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15]) b.add('display_case', x, y, { name: 'Display Case', data: { slot: slot++ } });
  }
  b.add('donation_desk', 12, 9, { name: 'Donation Desk', interact: { kind: 'museum', label: 'Donate' } });
  b.add('table', 3, 9, { name: 'Reading Table', interact: read('Pamphlets on Hollow history, a magnifying glass and a ledger of finds, each signed by whoever brought it in.') });
  b.add('stool', 2, 9);
  b.add('stool', 5, 9);
  b.add('plant', 1, 10);
  b.add('plant', 16, 10);
  dress(b, [ // interiors pass
    ['grandfather_clock', 16, 2, { name: 'Clock' }], ['potted_palm', 1, 2], ['bookcase', 1, 5, { name: 'Archive Shelf', interact: look('Boxes of letters, sorted by year. The twelve winters since the lanterns went dark are the thinnest.') }],
    ['bookcase', 16, 5], ['floor_lamp', 16, 7], ['sofa', 14, 10, { name: 'Sofa' }], ['wall_clock', 11, 1, { wall: true }],
  ]);
  b.decal('rug', 8, 3, { w: 2, h: 6, color: '#7a3e3a' });
  b.decal('window', 4, 0, { curtain: '#6a5a8a' });
  b.decal('window', 13, 0, { curtain: '#6a5a8a' });
  b.decal('painting', 8, 0);
  const map = b.build();
  map.stations = { curator: { x: 12, y: 8, dir: 'down' } };
  return map;
}
