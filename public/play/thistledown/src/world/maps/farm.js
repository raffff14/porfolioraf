import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { mulberry32 } from '../../core/util.js';

const TREE_GROUND = [T.GRASS, T.DEEP_GRASS];

/** Free, unreserved, plantable tile? */
export function canPlant(b, x, y, on = TREE_GROUND) {
  if (!b.inBounds(x, y)) return false;
  const k = y * b.w + x;
  return !b.reserved[k] && b.occ[k] === -1 && on.includes(b.ground[k]);
}

/** Random tree type weighted by `mix` {tree_oak, tree_pine, tree_birch}. */
export function pickTree(b, mix = { tree_oak: 0.45, tree_pine: 0.35, tree_birch: 0.2 }) {
  let r = b.rng();
  for (const [type, w] of Object.entries(mix)) {
    if (r < w) return type;
    r -= w;
  }
  return 'tree_oak';
}

/**
 * Dense decorative tree line along the map edges. `skip(x, y)` keeps gaps (exits).
 * The map edge itself is solid, so these are dressing, not the boundary.
 */
export function treeBand(b, thickness, skip = () => false, mix) {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const edge = Math.min(x, y, b.w - 1 - x, b.h - 1 - y);
      if (edge >= thickness || skip(x, y)) continue;
      if ((x + y) % 2 !== 0 && b.rng() < 0.75) continue;
      if (!canPlant(b, x, y)) continue;
      b.add(pickTree(b, mix), x, y, { variant: Math.floor(b.rng() * 6), optional: true });
    }
  }
}

export function farm() {
  const W = 64;
  const H = 44;
  const b = new MapBuilder('farm', W, H, T.GRASS, { name: 'Thistledown Farm', worldPos: { x: 0, y: 0 }, region: 'Farm', farmArea: { x: 3, y: 3, w: W - 6, h: H - 6 },
    // M4 (options only, no RNG use): the pond is fished as 'pond'; a little forage along the woods
    waterKind: 'pond',
    forageAreas: [{ x: 3, y: 3, w: 58, h: 3 }, { x: 3, y: 38, w: 58, h: 3 }],
  });

  // --- ground ------------------------------------------------------------
  // forest edge reads as darker meadow
  b.rect(0, 0, W, 3, T.DEEP_GRASS).rect(0, H - 3, W, 3, T.DEEP_GRASS).rect(0, 0, 3, H, T.DEEP_GRASS).rect(W - 3, 0, 3, H, T.DEEP_GRASS);
  // pond with a sandy shore
  b.ellipse(12, 31, 6.6, 4.8, T.SAND);
  b.ellipse(12, 31, 5.2, 3.5, T.WATER);
  // farmyard in front of the house and the lane east to the village
  b.rect(27, 10, 9, 2, T.DIRT);
  b.path([[31, 10], [31, 21], [W - 1, 21]], 2, T.DIRT);
  // old cart track to the pond
  b.path([[17, 30], [31, 30]], 1, T.DIRT);

  // --- structures, exits, spawns ----------------------------------------
  b.building('farmhouse', 28, 5, { to: 'farmhouse', key: 'farmhouse', spawn: 'entrance' });
  b.spawn('start', 31, 11, 'down');
  b.warp(W - 1, 20, 1, 4, 'village', 'west', 'right');
  b.spawn('east', W - 3, 21, 'left');
  b.reserve(W - 4, 19, 4, 6); // keep the exit clear of trees

  b.add('mailbox', 35, 10, {
    name: 'Mailbox',
    interact: {
      kind: 'mail',
      flag: 'mail.welcome',
      label: 'Check',
      lines: [
        'A letter sealed with green wax. It reads:',
        'Welcome to Thistledown Hollow! The council has approved your claim under the Hearth Charter. The farm is yours, so long as you work the land for one full year.',
        "I'm afraid the fields have gone wild since the Marrow family left. Clear what you can, plant what you can, and don't be shy about asking for help.",
        "Come and find me in the village square, east along the lane, once you've settled in. - Odile Fernsby, Council Clerk, for Mayor Penhallow",
        'P.S. If you ever see lights up on the mountain at night, do let me know. Strictly for my records.',
      ],
      empty: 'The mailbox is empty.',
    },
  });
  b.add('shippingbin', 36, 8, {
    name: 'Shipping Bin',
    interact: { kind: 'shipping', label: 'Ship' },
  });
  b.add('sign', 34, 19, {
    name: 'Farm Sign',
    interact: {
      kind: 'text',
      label: 'Read',
      lines: ['THISTLEDOWN FARM - claimed under the Hearth Charter.', 'Someone has scratched a tiny lantern into the corner of the sign.'],
    },
  });

  // kitchen garden fence west of the house (gap facing the yard)
  b.fence(20, 7, 25, 7);
  b.fence(20, 8, 20, 11);
  b.fence(25, 8, 25, 11);
  b.fence(21, 11, 24, 11, [[23, 11]]);
  b.reserve(21, 8, 4, 3);
  b.reserve(23, 12, 1, 1);

  // broken paddock fence in the field
  b.fence(42, 30, 50, 30, [[45, 30], [46, 30]]);
  b.fence(42, 31, 42, 35, [[42, 33]]);

  // reeds and lilies around the pond
  for (const [x, y] of [[6, 29], [7, 34], [17, 33], [16, 28], [9, 27]]) if (canPlant(b, x, y, [T.SAND, T.GRASS])) b.add('reeds', x, y, { optional: true });
  for (const [x, y] of [[10, 30], [14, 32], [12, 29], [9, 32]]) b.decal('lily', x, y, { variant: x + y });

  // a few hay bales and a crate by the house
  b.add('haybale', 37, 11);
  b.add('crate', 27, 9);
  b.add('barrel', 26, 10);

  // --- vegetation and debris --------------------------------------------
  treeBand(b, 3, (x, y) => x >= W - 4 && y >= 19 && y <= 24);
  const field = { x: 6, y: 13, w: 52, h: 26 };
  b.scatter('tree_oak', 6, field, { variants: 6, clearance: 1 });
  b.scatter('tree_birch', 3, field, { variants: 6, clearance: 1 });
  b.scatter('boulder', 3, field, { variants: 3, clearance: 1 });
  b.scatter('log', 4, field, { variants: 2 });
  b.scatter('stump', 10, field, { variants: 2 });
  b.scatter('rock', 34, field, { variants: 6 });
  b.scatter('weeds', 44, field, { variants: 6 });
  b.scatter('bush', 10, { x: 4, y: 4, w: 56, h: 36 }, { variants: 3, clearance: 1 });
  b.sprinkle('flower', 70, { x: 3, y: 3, w: 58, h: 38 });
  b.sprinkle('clover', 40, { x: 3, y: 3, w: 58, h: 38 });
  b.sprinkle('mushrooms', 10, { x: 0, y: 0, w: W, h: 4 }, [T.DEEP_GRASS]);
  b.sprinkle('pebbles', 12, { x: 27, y: 10, w: 37, h: 13 }, [T.DIRT]);

  // --- M4: north gate into Hearthwood (added last so nothing above moves) ---
  b.removeIn(29, 0, 5, 4);
  b.warp(30, 0, 3, 1, 'hearthwood', 'south', 'up');
  b.spawn('north', 31, 2, 'down');
  // fallback arrival spots for the coop and barn doors; the World moves them to the real doors once built
  b.spawn('door_coop', 31, 15, 'down');
  b.spawn('door_barn', 32, 15, 'down');
  b.spawn('door_greenhouse', 30, 15, 'down'); // M7: same for the greenhouse and shed
  b.spawn('door_shed', 33, 15, 'down');

  // --- M6: a Wayfinder Lantern on the farm's north-west hill (added last; no RNG) --------------------
  b.add('lantern_post', 4, 4, { name: 'Wayfinder Lantern', data: { lantern: 6 }, interact: { kind: 'lantern', label: 'Look' } });

  farmGroves(b);
  // Road redesign: the lane and the cart track wander a little (ground only, run last: objects and saves unaffected)
  b.bend([31, 13], [31, 19], 2, { amp: 1, waves: 1, phase: Math.PI }); // farmyard down to the lane
  b.bend([34, 21], [58, 21], 2, { amp: 1.6, waves: 1.5, phase: 0.5 }); // east to the village
  b.bend([18, 30], [30, 30], 1, { amp: 1.2, waves: 1, phase: Math.PI }); // old cart track to the pond
  b.flare(33.5, 20, 1.6);
  naturalLook(b);
  return b.build();
}

/**
 * Natural look (ground only, run last, no rng; then a few soft trees): the darker meadow round the farm's edge frays
 * into the field instead of running as a three-tile ruler band, and the woods stand at ragged depths. The trees are
 * 'soft' (an older save's tilled soil or placed things win), and never go near a gate, spawn or door.
 */
function naturalLook(b) {
  b.roughen(T.DEEP_GRASS, T.GRASS, { underObjects: true, passes: 3, grow: 0.5, shrink: 0.4, salt: 31 });
  b.fringe({ from: 3, reach: 3, density: 0.42, salt: 33 });
}

/**
 * More trees (after 1.0.0-rc.1): groves round the edges of the farm and by the pond, so it reads as a clearing in
 * the woods while the main field stays open. Own fixed seed (the map's RNG and everything above are untouched).
 * Every tree is 'soft': on an older save it gives way to tilled soil or anything the player has built or placed.
 */
function farmGroves(b) {
  const rng = mulberry32(0x7ee5);
  const near = new Set();
  for (const sp of Object.values(b.spawns)) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) near.add(`${sp.x + dx},${sp.y + dy}`);
  for (const w of b.warps) for (let y = w.y - 2; y < w.y + w.h + 2; y++) for (let x = w.x - 2; x < w.x + w.w + 2; x++) near.add(`${x},${y}`);
  const isTree = (x, y) => b.inBounds(x, y) && b.occ[y * b.w + x] !== -1 && String(b.objects[b.occ[y * b.w + x]]?.type).startsWith('tree_');
  const groves = [
    [53, 8, 6, 10], // north-east corner
    [55, 35, 5, 8], // south-east corner
    [6, 38, 4, 6], // south-west, past the pond
    [5, 22, 3, 4], // west edge
    [11, 7, 4, 6], // north-west, round the lantern hill
    [17, 17, 3, 4], // between the house and the pond
    [33, 38, 4, 5], // south edge
    [46, 14, 3, 4], // east field, north of the lane
  ];
  for (const [cx, cy, r, count] of groves) {
    let placed = 0;
    for (let tries = 0; tries < count * 30 && placed < count; tries++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * r;
      const x = Math.round(cx + Math.cos(a) * d);
      const y = Math.round(cy + Math.sin(a) * d * 0.8);
      if (near.has(`${x},${y}`) || !canPlant(b, x, y)) continue;
      if (isTree(x - 1, y) || isTree(x + 1, y) || isTree(x, y - 1) || isTree(x, y + 1)) continue; // room to walk between
      const roll = rng();
      const type = roll < 0.5 ? 'tree_oak' : roll < 0.75 ? 'tree_birch' : 'tree_pine';
      if (b.add(type, x, y, { variant: Math.floor(rng() * 6), soft: true, optional: true })) placed++;
    }
  }
}
