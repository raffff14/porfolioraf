// Wendmouth Strand: where the River Wend meets the sea, south-east of the village (east of Hollow Green).
// The river comes in from the village at the top-left, winds east through dune meadow and spills into the sea at
// the south-east. A long sandy strand faces the open sea; at the west end a barnacled rock shelf holds tide pools,
// and off the middle of the strand a sandbar rises out of the water.
// Tides (World, coastWorld.js): `map.tidal` lists the tiles that are wet sand at low tide and sea at high tide (the
// builder lays them out as sand, i.e. low water). `map.tidePools`, `map.seaChest` and `map.washArea` tell World where
// the rock pools sit, where the chest lies on the bar, and where storms leave driftwood.
import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { treeBand, canPlant } from './farm.js';

/** Soft-edged stroke along a polyline (disc brush); radius may change along the line ([x, y, r] points). */
function stroke(b, points, t) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0, r0] = points[i];
    const [x1, y1, r1] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let s = 0; s <= n; s++) {
      const k = s / n;
      const r = r0 + (r1 - r0) * k;
      b.ellipse(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, r, t);
    }
  }
}

/** Smooth wobble (no rng) for coastlines. */
const wave = (x, a, f, p) => a * Math.sin(x * f + p);

export function wendmouth() {
  const W = 64;
  const H = 44;
  const SEA = { x: 0, y: 30, w: W, h: H - 30 };
  const b = new MapBuilder('wendmouth', W, H, T.GRASS, {
    name: 'Wendmouth Strand',
    region: 'Coast',
    worldPos: { x: 120, y: 50 },
    waterKind: 'river',
    waterZones: [{ ...SEA, kind: 'sea' }, { x: 0, y: 25, w: 47, h: 5, kind: 'sea' }], // + the flats under the high tide
    forageAreas: [{ x: 4, y: 22, w: 40, h: 8 }], // the strand (storm wash-up lands here)
  });

  // --- coastline -----------------------------------------------------------
  // hw: high-water line (dry sand above it); lw: low-water line (sea below it). Between them: tidal flats, wider
  // over the rock shelf at the west end.
  const hw = (x) => Math.round(28.5 + wave(x, 1.6, 0.16, 0.4) + wave(x, 0.8, 0.41, 1.9));
  const lw = (x) => Math.round(hw(x) + 3.4 + wave(x, 1.2, 0.23, 2.6) + Math.max(0, 16 - x) * 0.32);
  const dune = (x) => Math.round(hw(x) - 6.5 + wave(x, 1.4, 0.29, 0.8) + wave(x, 0.7, 0.71, 2.2));
  b.rect(0, 0, W, 9, T.DEEP_GRASS); // wooded bank along the north
  for (let x = 0; x < W; x++) for (let y = dune(x); y < hw(x); y++) b.set(x, y, T.SAND);
  // meadow patches in the dunes, darker grass under the trees
  b.ellipse(14, 18, 7, 3.2, T.DEEP_GRASS);
  b.ellipse(36, 19, 5, 2.4, T.DEEP_GRASS);
  b.ellipse(8, 14, 4, 2.5, T.DEEP_GRASS);

  // --- the River Wend -----------------------------------------------------
  const river = [[5.5, -1, 1.9], [5.8, 4, 1.9], [8.5, 8, 1.8], [14, 10.5, 1.7], [21, 11.2, 1.7], [28, 12.6, 1.8], [35, 15, 1.9], [41, 18.5, 2.1], [46, 22.5, 2.4], [49.5, 27, 2.9], [52, 32, 3.4], [53.5, 38, 4], [54, 45, 4.4]];
  stroke(b, river.map(([x, y, r]) => [x, y, r + 1.1]), T.SAND);
  stroke(b, river, T.WATER);
  // east of the river: salt marsh, out of reach (dressing only)
  for (let y = 10; y < H; y++) for (let x = 56; x < W; x++) if (b.get(x, y) === T.GRASS) b.set(x, y, T.DEEP_GRASS);

  // --- the sea, the flats and the sandbar ----------------------------------------------------------------
  // `tidal`: sand at low water, sea at high water. The estuary channel (x >= 47) always runs.
  const tidal = [];
  const onBar = (x, y) => (x - 31) ** 2 / 7.5 ** 2 + (y - 36.5) ** 2 / 2.1 ** 2 <= 1 || (x - 25) ** 2 / 9 + (y - 33.5) ** 2 / 6.76 <= 1;
  for (let x = 0; x < W; x++) {
    for (let y = hw(x); y < H; y++) {
      if (x < 47 && (y < lw(x) || onBar(x, y))) {
        b.set(x, y, T.SAND);
        tidal.push(y * W + x);
      } else b.set(x, y, T.WATER);
    }
  }

  // --- exits & spawns ----------------------------------------------------
  // west: a sandy track from Hollow Green's fair walk (the Green sits just west of here)
  b.rect(0, 19, 4, 2, T.DIRT);
  b.path([[0, 19], [12, 19], [12, 23], [20, 23]], 2, T.DIRT);
  b.warp(0, 19, 1, 2, 'green', 'east', 'left');
  b.spawn('west', 2, 19, 'right');
  b.reserve(0, 17, 5, 6);
  // the rowboat landing on the river's south bank (the village rowboat comes down the Wend to here)
  b.spawn('jetty', 21, 14, 'up');
  b.spawn('strand', 18, 25, 'down'); // where the tide sends you if it catches you out on the flats
  b.reserve(17, 12, 9, 4).reserve(16, 22, 8, 5);

  // --- landmarks ----------------------------------------------------------
  b.add('jetty', 18, 11, { name: 'Wendmouth Landing' });
  b.add('rowboat', 21, 12, { name: 'Rowboat', flagOn: 'restored.wend_landing', interact: { kind: 'ride', to: 'village', spawn: 'wend_landing', label: 'Row', prompt: 'Row back up the Wend to the village?' } });
  b.add('tide_board', 16, 21, { name: 'Tide Board', interact: { kind: 'tide_board', label: 'Read' } });
  b.add('sign', 5, 17, {
    name: 'Coast Sign',
    interact: { kind: 'text', label: 'Read', lines: ['WENDMOUTH STRAND - where the Wend meets the sea.', 'Mind the tide: the flats and the bar go under twice a day. Read the board before you wander out.'] },
  });
  b.add('beached_boat', 37, 24, {
    name: 'Old Hull',
    interact: { kind: 'text', label: 'Look', lines: ['The ribs of a fishing boat, half sunk in the sand. Someone has carved a name on the stern, too worn to read.', 'Gulls use it as a lookout. They do not share.'] },
  });
  b.add('bench', 27, 21, { name: 'Driftwood Bench', interact: { kind: 'text', label: 'Sit', lines: ['You sit and watch the waves come in. The sea is never quite the same twice.'] } });

  // --- vegetation and rocks ---------------------------------------------------
  treeBand(b, 3, (x, y) => (x <= 9 && y <= 3) || (x < 5 && y >= 15 && y <= 23) || y >= 9);
  const north = { x: 0, y: 0, w: W, h: 11 };
  b.scatter('tree_pine', 26, north, { on: [T.DEEP_GRASS], variants: 6 });
  b.scatter('tree_oak', 10, north, { on: [T.DEEP_GRASS], variants: 6, clearance: 1 });
  b.scatter('tree_birch', 8, { x: 0, y: 11, w: 46, h: 12 }, { on: [T.GRASS, T.DEEP_GRASS], variants: 6, clearance: 2 });
  b.scatter('bush', 12, { x: 0, y: 11, w: 46, h: 14 }, { on: [T.GRASS, T.DEEP_GRASS], variants: 3, clearance: 1 });
  b.scatter('tree_pine', 14, { x: 56, y: 10, w: 8, h: 34 }, { on: [T.DEEP_GRASS], variants: 6 });
  // dune grass along the top of the strand
  for (let x = 1; x < 46; x++) {
    const y = dune(x);
    for (const dy of [-1, 0]) if ((x * 7 + dy * 3) % 4 !== 0 && canPlant(b, x, y + dy, [T.GRASS, T.SAND])) b.add('marram', x, y + dy, { variant: (x + dy) % 3 });
  }
  b.scatter('marram', 18, { x: 0, y: 12, w: 46, h: 14 }, { on: [T.SAND, T.GRASS], variants: 3 });
  // the barnacled rock shelf at the west end of the strand (the pools are among these)
  for (const [x, y, v] of [[2, 29, 0], [4, 28, 1], [9, 30, 2], [12, 29, 0], [6, 33, 1], [1, 32, 2], [11, 33, 1], [14, 31, 2], [3, 35, 0], [8, 36, 2]]) b.add('sea_rock', x, y, { variant: v, optional: true });
  for (const [x, y, v] of [[44, 27, 1], [42, 31, 0], [20, 33, 2], [39, 35, 1]]) b.add('sea_rock', x, y, { variant: v, optional: true });
  for (const [x, y] of [[52, 12], [46, 16], [44, 20], [33, 14], [27, 15], [17, 13], [11, 12], [57, 22], [58, 30], [57, 36]]) {
    if (canPlant(b, x, y, [T.SAND, T.GRASS, T.DEEP_GRASS])) b.add('reeds', x, y, { optional: true });
  }
  b.sprinkle('flower', 22, { x: 0, y: 11, w: 46, h: 10 }, [T.GRASS]);
  b.sprinkle('clover', 18, { x: 0, y: 11, w: 46, h: 10 }, [T.GRASS, T.DEEP_GRASS]);
  b.sprinkle('pebbles', 30, { x: 0, y: 18, w: 48, h: 16 }, [T.SAND, T.DIRT]);

  // the track from the Green winds (ground only)
  b.bend([2, 19], [11, 19], 2, { amp: 1, waves: 0.8, phase: 0.5, t: T.DIRT });

  const map = b.build();
  map.tidal = tidal;
  map.tidePools = [[3, 30], [7, 31], [11, 30], [8, 33], [13, 32], [1, 34], [2, 36]].map(([x, y]) => ({ x, y }));
  map.seaChest = { x: 37, y: 37 };
  map.washArea = { x: 3, y: 22, w: 42, h: 9 }; // dry sand above the tide line (World checks the tile)
  return map;
}
