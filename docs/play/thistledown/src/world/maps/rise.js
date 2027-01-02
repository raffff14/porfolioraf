// Keepers' Rise (M6): the high meadow above Greystone Ridge, reached by the keepers' path through the cliff.
// A stone path climbs past the keepers' lodge to the summit, where the Great Lantern stands; two more
// Wayfinder Lanterns watch the slope. `rise('lantern_night')` dresses the path with lantern racks and lights a
// bonfire for Lantern Night, and exports `map.stations.host` (beside the Great Lantern) and `map.crowd`.
import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { treeBand } from './farm.js';
import { pickCrowd } from './green.js';

/** Add an object over another one's tiles without disturbing the occupancy grid (purely visual overlays). */
function overlay(b, type, x, y, opts) {
  const saved = [];
  const fw = opts.fw ?? 1;
  const fh = opts.fh ?? 1;
  for (let j = y; j < y + fh; j++) for (let i = x; i < x + fw; i++) saved.push([j * b.w + i, b.occ[j * b.w + i]]);
  for (const [k] of saved) b.occ[k] = -1;
  const obj = b.add(type, x, y, opts);
  for (const [k, v] of saved) b.occ[k] = v;
  return obj;
}

const RACKS = [[20, 33], [23, 31], [20, 29], [23, 27], [19, 25], [16, 21], [19, 18], [16, 15], [19, 12], [23, 10]];

export function rise(festival = null) {
  const night = festival === 'lantern_night';
  const W = 44;
  const H = 36;
  const b = new MapBuilder('rise', W, H, T.DEEP_GRASS, {
    name: "Keepers' Rise",
    region: 'Ridge',
    worldPos: { x: 108, y: -82 },
    forageAreas: [{ x: 5, y: 14, w: 9, h: 8 }, { x: 30, y: 24, w: 9, h: 6 }],
  });

  // --- ground ------------------------------------------------------------
  b.rect(0, 0, W, 2, T.CLIFF);
  for (const [x, w, h] of [[0, 9, 2], [9, 4, 1], [31, 5, 1], [36, 8, 2]]) b.rect(x, 2, w, h, T.CLIFF);
  b.ellipse(22, 7, 10.5, 4.6, T.GRASS); // the summit meadow
  b.ellipse(9, 18, 4.5, 3.5, T.GRASS);
  b.ellipse(34, 27, 4.5, 3, T.GRASS);
  b.path([[21, 35], [21, 27], [17, 23], [17, 14], [21, 10], [21, 8]], 2, T.STONE); // the keepers' steps
  b.path([[30, 21], [30, 24], [19, 24]], 1, T.DIRT); // lodge door to the steps

  // --- exits & spawns ----------------------------------------------------
  b.warp(21, H - 1, 2, 1, 'ridge', 'keepers_path', 'down');
  b.spawn('south', 21, H - 3, 'up');
  b.reserve(19, H - 5, 6, 5);
  b.reserve(11, 2, 22, 11); // the summit
  b.reserve(15, 8, 10, 27); // the steps and their verges
  b.reserve(25, 14, 11, 12); // around the lodge
  for (const [x, y] of RACKS) b.reserve(x, y);

  // --- landmarks ----------------------------------------------------------
  b.add('great_lantern', 21, 3, { name: 'The Great Lantern', data: { lantern: 12 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('lantern_post', 14, 27, { name: 'Wayfinder Lantern', data: { lantern: 10 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('lantern_post', 26, 12, { name: 'Wayfinder Lantern', data: { lantern: 11 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('journal_page', 18, 4, { name: 'Scrap of Paper', data: { page: 5 }, flagOff: 'page.5', interact: { kind: 'journal_page', page: 5, label: 'Pick up' } });
  b.building('lodge', 27, 16, { to: 'lodge', key: 'lodge' });
  // the hole in the lodge roof: its footprint runs down to the lodge's bottom row so it sorts (and draws) above
  // the lodge; the art draws the hole at the top tile (obj.ty)
  overlay(b, 'roof_hole', 29, 16, { fw: 2, fh: 5, name: 'Lodge Roof', flagOff: 'restored.keepers_lodge' });
  b.add('bench', 26, 5, { name: 'Summit Bench', interact: { kind: 'text', label: 'Sit', lines: ['From here you can see every hill in the valley. Twelve of them, if you count.'] } });
  b.add('sign', 23, 33, { name: 'Waymark', interact: { kind: 'text', label: 'Read', lines: ["KEEPERS' RISE.", 'Carved below, newer and rougher: WE WILL COME BACK FOR THE NIGHT.'] } });

  // --- Lantern Night ------------------------------------------------------
  const stations = {};
  if (night) {
    for (const [x, y] of RACKS) b.add('lantern_rack', x, y, { variant: (x + y) % 3 });
    b.add('bonfire', 27, 8, { name: 'Bonfire' });
    stations.host = { x: 23, y: 6, dir: 'down' };
  }

  // --- vegetation ----------------------------------------------------------
  treeBand(b, 3, (x, y) => (y >= H - 4 && x >= 19 && x <= 24) || y < 3, { tree_pine: 0.85, tree_birch: 0.15, tree_oak: 0 });
  const slope = { x: 3, y: 3, w: W - 6, h: H - 6 };
  b.scatter('tree_pine', 45, slope, { on: [T.DEEP_GRASS], variants: 6, clearance: 0 });
  b.scatter('boulder', 3, slope, { on: [T.DEEP_GRASS], variants: 3, clearance: 1 });
  b.scatter('rock', 8, slope, { on: [T.DEEP_GRASS, T.GRASS], variants: 6 });
  b.scatter('bush', 8, slope, { on: [T.DEEP_GRASS], variants: 3 });
  b.sprinkle('flower', 70, slope, [T.GRASS, T.DEEP_GRASS]);
  b.sprinkle('clover', 20, slope, [T.DEEP_GRASS]);
  b.sprinkle('pebbles', 16, slope, [T.STONE, T.DIRT]);

  naturalLook(b);
  const map = b.build();
  map.naturalStone = true; // the keepers' steps are old laid stone: their edges are drawn worn and ragged
  map.festival = night ? 'lantern_night' : null;
  map.stations = stations;
  map.crowd = night ? pickCrowd(map, b.spawns.south, { area: { x: 6, y: 3, w: 32, h: 30 }, center: { x: 22, y: 7 }, exclude: [stations.host, { x: 22, y: 6 }], avoid: [T.STONE, T.DIRT], n: 96 }) : [];
  return map;
}

/**
 * Natural look (ground only, run last, no rng; the same in every festival variant, since it never looks at objects
 * a festival adds): path() lays a diagonal leg as a solid rectangle, so the keepers' steps had two big paved blocks
 * where they turn. Each becomes a staircase of steps two wide, climbing between the lantern racks (reserved tiles,
 * so the racks line the steps on Lantern Night). The lodge path wanders down to the steps; the forest edge frays.
 */
function naturalLook(b) {
  const turn = (x0, y0, w, h, rows) => {
    const keep = new Set();
    for (const [y, xa, xb] of rows) for (let x = xa; x <= xb; x++) keep.add(`${x},${y}`);
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (keep.has(`${x},${y}`)) {
          if (!RACKS.some(([rx, ry]) => rx === x && ry === y)) b.set(x, y, T.STONE);
          continue;
        }
        if (b.get(x, y) !== T.STONE || rows.every(([ry]) => ry !== y)) continue; // rows outside the turn stay as laid
        let deep = 0;
        let light = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const g = b.get(x + i, y + j);
          if (g === T.DEEP_GRASS) deep++;
          else if (g === T.GRASS) light++;
        }
        b.set(x, y, deep > light ? T.DEEP_GRASS : T.GRASS);
      }
    }
  };
  // lower turn (was x 17-22, y 23-28): up from the bottom flight (x 21-22) to the middle flight (x 17-18)
  turn(17, 23, 6, 6, [[28, 21, 22], [27, 21, 22], [26, 20, 22], [25, 20, 21], [24, 17, 20], [23, 17, 18]]);
  // upper turn (was x 17-22, y 10-15): up from the middle flight to the summit flight (x 21-22)
  turn(17, 10, 6, 6, [[15, 17, 18], [14, 17, 19], [13, 18, 20], [12, 20, 21], [11, 21, 22], [10, 21, 22]]);
  b.clearDecalsOn(T.STONE);
  // the lodge path: down from the door, then wandering west to the steps
  b.bend([20, 24], [29, 24], 1, { curve: [[20, 0], [22, 1], [25, 1], [27, -1], [29, 0]], loose: true });
  b.fringe({ sides: ['s', 'w', 'e'], from: 3, reach: 3, density: 0.45, salt: 7, mix: { tree_pine: 0.8, tree_birch: 0.1, bush: 0.1 } });
  b.roughen(T.GRASS, T.DEEP_GRASS, { area: { x: 3, y: 3, w: 38, h: 30 }, underObjects: true, passes: 2, salt: 9 });
}
