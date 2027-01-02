// Hearthwood: old-growth forest north of the farm (M4). A lake in the north-west, the river that drains it winding
// east, a ford of stepping stones on the main trail, a dry creek with a fallen footbridge, and a long sunken line
// through the trees that nobody can explain. Forage grows in the clearings; fish in the river and the lake.
import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { treeBand, canPlant } from './farm.js';

/** Paint a soft-edged stroke along a polyline (disc brush), for rivers and creeks. */
function stroke(b, points, r, t) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let s = 0; s <= n; s++) b.ellipse(x0 + ((x1 - x0) * s) / n, y0 + ((y1 - y0) * s) / n, r, r, t);
  }
}

export function hearthwood() {
  const W = 64;
  const H = 48;
  const LAKE = { x: 6, y: 6, w: 17, h: 12 };
  const b = new MapBuilder('hearthwood', W, H, T.DEEP_GRASS, {
    name: 'Hearthwood',
    region: 'Hearthwood',
    worldPos: { x: 0, y: -48 },
    waterKind: 'river',
    waterZones: [{ ...LAKE, kind: 'lake' }],
    forageAreas: [
      { x: 19, y: 33, w: 11, h: 8 }, // creek clearing (south-west)
      { x: 42, y: 34, w: 13, h: 8 }, // fern hollow (south-east)
      { x: 40, y: 5, w: 13, h: 8 }, // birch glade (north-east)
      { x: 22, y: 3, w: 9, h: 6 }, // lake meadow (north)
    ],
  });

  // --- ground ------------------------------------------------------------
  // clearings of lighter grass in the dark forest floor
  b.ellipse(24, 37, 6, 4.2, T.GRASS);
  b.ellipse(48, 38, 7, 4.5, T.GRASS);
  b.ellipse(46, 9, 7, 4.5, T.GRASS);
  b.ellipse(26, 6, 5, 3.2, T.GRASS);
  b.ellipse(31, 41, 4, 3, T.GRASS); // where the trail leaves the farm

  // the lake (north-west), sandy shore
  b.ellipse(14, 12, 8.4, 5.8, T.SAND);
  b.ellipse(14, 12, 7, 4.6, T.WATER);

  // the river: out of the lake, winding east to the edge of the map
  const river = [[20, 13], [26, 14], [31, 16], [36, 18], [41, 21], [46, 24], [52, 26], [58, 27], [63, 28]];
  stroke(b, river, 2.3, T.SAND);
  stroke(b, river, 1.35, T.WATER);

  // dry creek bed (south-west) with a fallen footbridge across it
  stroke(b, [[3, 24], [9, 28], [14, 31], [18, 36], [21, 42], [24, 46]], 1, T.DIRT);
  b.rect(13, 29, 3, 1, T.BRIDGE).rect(14, 30, 2, 1, T.BRIDGE);

  // main trail: from the farm gate north through the woods, over the ford, up to the lake meadow
  b.path([[31, 47], [31, 31], [34, 31], [34, 8], [27, 8]], 2, T.DIRT);
  // side trails to the clearings
  b.path([[31, 37], [25, 37]], 1, T.DIRT);
  b.path([[33, 38], [44, 38]], 1, T.DIRT);
  b.path([[35, 10], [41, 10]], 1, T.DIRT);
  // the ford: stepping stones where the trail meets the river
  for (let y = 0; y < H; y++) for (let x = 34; x <= 35; x++) if ([T.WATER, T.SAND].includes(b.get(x, y))) b.set(x, y, T.STONE);

  // a long, oddly straight sunken line through the eastern trees
  b.rect(38, 42, 23, 1, T.DIRT);

  // --- exits & spawns ----------------------------------------------------
  b.warp(30, H - 1, 3, 1, 'farm', 'north', 'down');
  b.spawn('south', 31, H - 3, 'up');
  b.reserve(28, H - 5, 7, 5);
  // keep the trail and its verges clear
  b.reserve(30, 30, 4, 17).reserve(33, 7, 3, 24).reserve(26, 7, 9, 3);

  // --- landmarks ----------------------------------------------------------
  b.add('sign', 33, 43, {
    name: 'Trail Marker',
    interact: {
      kind: 'text',
      label: 'Read',
      lines: ['HEARTHWOOD - north: the lake. East: the old woods.', 'Carved underneath, much older: a list of names, most too weathered to read.'],
    },
  });
  b.add('log', 12, 28, {
    name: 'Fallen Footbridge',
    interact: { kind: 'text', label: 'Look', lines: ['The rest of the footbridge lies in the creek bed, grey with lichen.', 'Someone used to come this way often. The handrail is worn smooth where hands held it.'] },
  });
  b.add('log', 16, 31, { variant: 1 });
  b.add('sign', 39, 41, {
    name: 'Old Stone',
    interact: { kind: 'text', label: 'Look', lines: ['A mossy stone marks the end of a long, straight dip in the ground.', 'Whatever made it ran east, very straight, and a long time ago.'] },
  });
  b.add('bench', 25, 4, { name: 'Lakeside Bench', interact: { kind: 'text', label: 'Sit', lines: ['A bench facing the lake. Someone keeps it free of leaves.'] } });

  // --- vegetation and debris --------------------------------------------
  treeBand(b, 3, (x, y) => (y >= H - 5 && x >= 28 && x <= 34) || (x >= W - 3 && y >= 25 && y <= 31), { tree_oak: 0.4, tree_pine: 0.45, tree_birch: 0.15 });
  const deep = [T.DEEP_GRASS];
  const all = { x: 3, y: 3, w: W - 6, h: H - 6 };
  b.scatter('tree_pine', 70, all, { on: deep, variants: 6, clearance: 0 });
  b.scatter('tree_oak', 55, all, { on: deep, variants: 6, clearance: 0 });
  b.scatter('tree_birch', 14, { x: 38, y: 3, w: 20, h: 12 }, { on: [T.GRASS, T.DEEP_GRASS], variants: 6, clearance: 1 });
  b.scatter('stump', 12, all, { on: deep, variants: 2 });
  b.scatter('log', 7, all, { on: deep, variants: 2 });
  b.scatter('boulder', 4, all, { on: deep, variants: 3, clearance: 1 });
  b.scatter('rock', 14, all, { on: [T.DEEP_GRASS, T.GRASS], variants: 6 });
  b.scatter('bush', 26, all, { on: deep, variants: 3 });
  b.scatter('weeds', 18, all, { on: [T.DEEP_GRASS, T.GRASS], variants: 6 });

  // reeds on the lake shore and river banks, lilies on the lake
  for (const [x, y] of [[7, 9], [6, 14], [21, 9], [20, 16], [10, 17], [17, 7], [28, 18], [40, 18], [49, 29], [55, 25]]) {
    if (canPlant(b, x, y, [T.SAND, T.GRASS, T.DEEP_GRASS])) b.add('reeds', x, y, { optional: true });
  }
  for (const [x, y] of [[11, 10], [16, 13], [13, 14], [17, 10], [9, 12]]) b.decal('lily', x, y, { variant: x + y });

  b.sprinkle('mushrooms', 26, all, deep);
  b.sprinkle('flower', 45, all, [T.GRASS]);
  b.sprinkle('clover', 30, all, [T.GRASS, T.DEEP_GRASS]);
  b.sprinkle('pebbles', 18, all, [T.DIRT, T.SAND]);

  // --- M6: restorations and two Wayfinder Lanterns (added last: no RNG, nothing above moves) ---------
  // A walled ring of pines with one gap; `gate` objects fill the gap until their flag is set.
  const ring = (x0, y0, x1, y1, gaps) => {
    b.removeIn(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1 || y === y0 || y === y1;
        if (edge && !gaps.some(([gx, gy]) => gx === x && gy === y)) b.add('tree_pine', x, y, { variant: (x * 3 + y) % 6 });
      }
    }
  };
  // The footbridge over the dry creek is rebuilt; the brambles that sealed Fernglade (south-west, past the
  // creek) are cleared at the same time.
  const fallen = b.objects.find((o) => o.type === 'log' && o.tx === 12 && o.ty === 28);
  if (fallen) fallen.flagOff = 'restored.footbridge'; // the wreck is cleared away when the bridge goes back up
  b.add('footbridge', 13, 29, { name: 'Footbridge', flagOn: 'restored.footbridge' });
  ring(4, 34, 15, 43, [[10, 34]]);
  b.add('brambles', 10, 34, { name: 'Bramble Thicket', flagOff: 'restored.footbridge', interact: { kind: 'text', label: 'Look', lines: ['A wall of old brambles. Through the gaps: a sunny glade, and something standing in it.'] } });
  b.opts.forageAreas.push({ x: 5, y: 35, w: 10, h: 8 }); // Fernglade
  b.add('lantern_post', 9, 38, { name: 'Wayfinder Lantern', data: { lantern: 4 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('journal_page', 12, 41, { name: 'Scrap of Paper', data: { page: 2 }, flagOff: 'page.2', interact: { kind: 'journal_page', page: 2, label: 'Pick up' } });
  // The far east end of the sunken line, walled in pines and blocked by deadfall until it is cleared.
  ring(57, 39, 61, 45, [[57, 42]]);
  b.add('deadfall', 56, 42, { name: 'Deadfall', flagOff: 'restored.sunken_lane', interact: { kind: 'text', label: 'Look', lines: ['Fallen trunks, stacked by some old storm. The straight line runs on beyond them.'] } });
  b.add('deadfall', 53, 42, { name: 'Deadfall', flagOff: 'restored.sunken_lane' });
  b.add('lantern_post', 59, 41, { name: 'Wayfinder Lantern', data: { lantern: 5 }, interact: { kind: 'lantern', label: 'Look' } });

  // Road redesign: the woodland trails wind (ground only, run last). A tree or bush right on the new line is cleared;
  // nothing else moves, so object ids and older saves are unaffected.
  const WOODS = ['tree_pine', 'tree_oak', 'tree_birch', 'bush', 'stump', 'weeds', 'rock', 'log'];
  // The two main legs are hand-drawn curves (the river runs right beside the upper one, so a sine kept getting
  // pinned straight): out of the farm gate the trail drifts east, back to the fork, then west round the creek clearing;
  // north of the fork it swings west through the pines, meets the ford square-on and leans west under the meadow.
  b.bend([31, 33], [31, 45], 2, { curve: [[33, 0], [34, 1], [36, 0], [39, 0], [41, -2], [43, -2], [45, 1], [46, 0]], ease: 1.5, pins: [37, 38], clear: WOODS, loose: true });
  b.bend([34, 10], [34, 29], 2, { curve: [[10, 0], [12, -2], [14, -1], [16, 0], [20, 0], [23, -3], [26, -4], [28, -2], [30, 0]], ease: 1.5, pins: [10], clear: WOODS, loose: true });
  b.bend([28, 8], [32, 8], 2, { amp: 1, waves: 0.5 });
  b.bend([26, 37], [30, 37], 1, { amp: 1, waves: 0.5 });
  b.bend([34, 38], [43, 38], 1, { amp: 1.2, waves: 1, phase: Math.PI });
  b.bend([36, 10], [40, 10], 1, { amp: 1, waves: 0.5 });
  for (const [x, y, r] of [[33, 32.5, 1.6], [36.5, 7.5, 1.4]]) b.flare(x, y, r);
  naturalLook(b);

  // Glimmer Dell: a faint deer track north out of the lake meadow, sealed by an old hawthorn tangle until an
  // upgraded axe cuts through it (World sets found.dell). Added last (fixed positions, no RNG), so nothing above moves.
  b.removeIn(26, 0, 4, 4);
  b.decals = b.decals.filter((d) => !(d.x >= 27 && d.x <= 28 && d.y <= 7));
  b.rect(27, 0, 2, 8, T.GRASS);
  b.add('thorn_tangle', 27, 2, { name: 'Hawthorn Tangle', flagOff: 'found.dell', interact: { kind: 'thorn_tangle', label: 'Look' } });
  for (const [x, y, v] of [[26, 0, 1], [29, 0, 4], [26, 2, 2], [29, 2, 5]]) b.add('tree_pine', x, y, { variant: v, optional: true });
  b.warp(27, 0, 2, 1, 'dell', 'south', 'up');
  b.spawn('dell', 27, 3, 'down');
  return b.build();
}

/**
 * Natural look (ground only, run last, no rng): the ford is laid with stepping stones where the trail wades the river,
 * and the clearings' edges fray into the forest floor instead of tracing ellipses.
 */
function naturalLook(b) {
  for (let y = 12; y <= 23; y++) {
    for (let x = 30; x <= 38; x++) {
      if (b.get(x, y) !== T.DIRT) continue;
      // wading, not on the bank: the whole width of the trail where its run of dirt meets water at either end
      let l = x;
      let r = x;
      while (b.get(l - 1, y) === T.DIRT || b.get(l - 1, y) === T.STONE) l--;
      while (b.get(r + 1, y) === T.DIRT || b.get(r + 1, y) === T.STONE) r++;
      if (b.get(l - 1, y) === T.WATER || b.get(r + 1, y) === T.WATER) b.set(x, y, T.STONE);
    }
  }
  b.roughen(T.GRASS, T.DEEP_GRASS, { area: { x: 3, y: 3, w: 58, h: 42 }, underObjects: true, passes: 2, grow: 0.4, shrink: 0.4, salt: 5 });
}
