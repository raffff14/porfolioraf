// Glimmer Dell: a hidden glade north of the Hearthwood lake, behind an old hawthorn tangle that only an upgraded axe
// gets through. A sunny bowl of meadow ringed by old-growth trees, a spring pool that spills into a brook, the
// valley's oldest oak, and a few ancient stumps whose heartwood an iron axe can reach. Rare forage grows here in
// every season, and on clear summer nights glow-moths drift over the meadow (World, coastWorld.js, spawns those).
// `map.mothSpots` lists where the moth swarms gather.
import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { treeBand, canPlant } from './farm.js';
import { pickCrowd } from './green.js';

function stroke(b, points, r, t) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let s = 0; s <= n; s++) b.ellipse(x0 + ((x1 - x0) * s) / n, y0 + ((y1 - y0) * s) / n, r, r, t);
  }
}

/** festival: 'glow_evening' (Phase 4) adds Lio's little stall by the trail and says where everyone stands. */
export function dell(festival = null) {
  const W = 40;
  const H = 30;
  const MEADOW = { x: 7, y: 6, w: 26, h: 17 };
  const b = new MapBuilder('dell', W, H, T.DEEP_GRASS, {
    name: 'Glimmer Dell',
    region: 'Hearthwood',
    worldPos: { x: 8, y: -78 },
    waterKind: 'pond',
    forageAreas: [MEADOW, { x: 12, y: 22, w: 14, h: 4 }],
  });

  // --- ground: a sunny bowl of meadow with soft lobes ----------------------------------------------
  b.ellipse(20, 14, 13.5, 8.5, T.GRASS);
  b.ellipse(11, 11, 6, 5, T.GRASS);
  b.ellipse(29, 17, 6.5, 5, T.GRASS);
  b.ellipse(18, 22, 6, 3.6, T.GRASS);
  b.ellipse(20, 26, 3, 3, T.GRASS); // where the trail comes in
  // the spring pool and the brook it spills into
  b.ellipse(26, 9.5, 4.4, 2.8, T.WATER);
  b.ellipse(23.5, 10.5, 1.8, 1.4, T.WATER);
  stroke(b, [[29.5, 10.5], [32, 12.5], [34.5, 13], [37, 14.5], [40, 15]], 0.75, T.WATER);
  // the trail up from Hearthwood
  b.path([[19, 29], [19, 20]], 1, T.DIRT);

  // --- exits & spawns ----------------------------------------------------------------------------
  b.warp(19, H - 1, 2, 1, 'hearthwood', 'dell', 'down');
  b.spawn('south', 19, H - 3, 'up');
  b.reserve(17, H - 5, 6, 5).reserve(18, 18, 3, 7);

  // --- landmarks --------------------------------------------------------------------------------
  b.add('elder_oak', 12, 8, {
    name: 'Elder Oak',
    interact: { kind: 'text', label: 'Look', lines: ['The oldest tree you have ever seen. Its roots hold the whole hillside together.', 'A ring of mossy stones sits at its feet, set there by someone very patient, very long ago.'] },
  });
  for (const [x, y] of [[6, 14], [30, 20], [9, 21], [31, 6]]) b.add('ancient_stump', x, y, { name: 'Ancient Stump', interact: { kind: 'ancient_stump', label: 'Look' } });
  b.add('log', 21, 13, { name: 'Mossy Log', variant: 1, interact: { kind: 'text', label: 'Sit', lines: ['You sit on the mossy log. The dell is so quiet you can hear the brook from here.'] } });

  // --- vegetation ---------------------------------------------------------------------------------
  treeBand(b, 3, (x, y) => y >= H - 4 && x >= 17 && x <= 22, { tree_oak: 0.5, tree_pine: 0.25, tree_birch: 0.25 });
  const all = { x: 2, y: 2, w: W - 4, h: H - 4 };
  b.scatter('tree_oak', 46, all, { on: [T.DEEP_GRASS], variants: 6 });
  b.scatter('tree_birch', 24, all, { on: [T.DEEP_GRASS], variants: 6 });
  b.scatter('tree_pine', 16, all, { on: [T.DEEP_GRASS], variants: 6 });
  b.scatter('bush', 14, all, { on: [T.DEEP_GRASS, T.GRASS], variants: 3, clearance: 1 });
  b.scatter('tree_birch', 4, MEADOW, { on: [T.GRASS], variants: 6, clearance: 2 });
  for (const [x, y] of [[22, 8], [29, 8], [30, 11], [22, 12], [33, 14], [36, 16]]) if (canPlant(b, x, y, [T.GRASS, T.DEEP_GRASS])) b.add('reeds', x, y, { optional: true });
  for (const [x, y] of [[25, 9], [27, 10], [24, 10]]) b.decal('lily', x, y, { variant: x + y });
  b.sprinkle('flower', 90, MEADOW, [T.GRASS]);
  b.sprinkle('clover', 30, all, [T.GRASS, T.DEEP_GRASS]);
  b.sprinkle('mushrooms', 24, all, [T.DEEP_GRASS]);

  // the trail winds (ground only)
  b.bend([19, 21], [19, 27], 1, { amp: 1.2, waves: 1, phase: 0.6 });

  const fest = festival === 'glow_evening' ? festival : null;
  if (fest) b.add('stall', 20, 26, { name: 'Paper Moths', soft: true, optional: true, interact: { kind: 'festival', station: 'shop', label: 'Festival shop' } }); // clear of the forage meadow

  const map = b.build();
  if (fest) {
    map.festival = fest;
    map.stations = { host: { x: 21, y: 19, dir: 'down' }, game: { x: 15, y: 16, dir: 'right' }, shop: { x: 21, y: 25, dir: 'down' } };
    map.crowd = pickCrowd(map, b.spawns.south, { area: { x: 8, y: 7, w: 25, h: 16 }, center: { x: 20, y: 15 }, exclude: [...Object.values(map.stations), b.spawns.south], avoid: [T.DIRT], n: 60 });
  }
  map.mothSpots = [[16, 12], [23, 16], [27, 13], [12, 17]].map(([x, y]) => ({ x, y }));
  return map;
}
