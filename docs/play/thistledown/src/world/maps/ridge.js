// Greystone Ridge (M5): the mountain shoulder north of the village. Cliffs along the north with the Deepdelve
// mine mouth set into them, a stone quarry in the west where the pickaxe works, a cold tarn in the east, pines
// and alpine meadow between. The path from the village climbs straight up to the mine.
import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { treeBand, canPlant } from './farm.js';

export function ridge() {
  const W = 72;
  const H = 40;
  const QUARRY = { x: 5, y: 15, w: 19, h: 13 };
  const TARN = { x: 50, y: 15, w: 15, h: 10 };
  const b = new MapBuilder('ridge', W, H, T.DEEP_GRASS, {
    name: 'Greystone Ridge',
    region: 'Ridge',
    worldPos: { x: 64, y: -46 },
    waterKind: 'lake',
    waterZones: [{ ...TARN, kind: 'lake' }],
    farmArea: QUARRY, // the quarry: rocks and boulders here can be broken
    forageAreas: [
      { x: 26, y: 27, w: 7, h: 6 }, // meadow west of the path
      { x: 42, y: 28, w: 8, h: 5 }, // meadow below the tarn
    ],
  });

  // --- ground ------------------------------------------------------------
  // the cliff wall along the north, with a ragged lower edge
  b.rect(0, 0, W, 8, T.CLIFF);
  const lip = [9, 9, 8, 10, 10, 9, 8, 8, 9, 10, 11, 10, 9, 9, 10, 11, 10, 9];
  for (let x = 0; x < W; x++) b.rect(x, 8, 1, lip[Math.floor(x / 4) % lip.length] - 8, T.CLIFF);
  // rocky ledges standing out of the slope
  b.rect(24, 15, 4, 3, T.CLIFF).rect(25, 18, 2, 1, T.CLIFF);
  b.rect(43, 12, 5, 2, T.CLIFF).rect(44, 14, 3, 1, T.CLIFF);
  b.rect(14, 31, 3, 2, T.CLIFF);
  b.rect(58, 31, 4, 3, T.CLIFF);

  // lighter alpine meadow in the middle of the slope
  b.ellipse(30, 30, 6, 4, T.GRASS);
  b.ellipse(46, 30, 6, 3.5, T.GRASS);
  b.ellipse(36, 22, 5, 3, T.GRASS);

  // the quarry: a flat of broken stone
  b.ellipse(14, 21, 9.5, 6.5, T.STONE);
  b.rect(8, 17, 13, 9, T.STONE);

  // the tarn, ringed with stone
  b.ellipse(57, 20, 7.5, 5, T.STONE);
  b.ellipse(57, 20, 6.2, 3.8, T.WATER);

  // the mine yard below the mouth, and the path down to the village
  b.rect(31, 11, 11, 4, T.DIRT);
  b.path([[35, 14], [35, 39]], 2, T.DIRT); // main path (x 35-36)
  b.path([[22, 22], [35, 22]], 2, T.DIRT); // to the quarry
  b.path([[37, 26], [49, 26]], 1, T.DIRT); // to the tarn
  b.path([[49, 24], [49, 26]], 1, T.DIRT);

  // --- the mine mouth ------------------------------------------------------
  b.rect(34, 9, 3, 2, T.DIRT);
  b.add('mine_entrance', 34, 9, { name: 'The Deepdelve', interact: { kind: 'mine', label: 'Enter the mines' } });
  b.spawn('mine_mouth', 35, 11, 'down');
  b.reserve(32, 11, 7, 3);
  b.add('sign', 38, 11, {
    name: 'Mine Sign',
    interact: {
      kind: 'text',
      label: 'Read',
      lines: [
        'THE DEEPDELVE. Worked by the Ironroot family for four generations.',
        "Below it, in Marta's hand: 'Take a light, take a blade, and come back up before you're too tired to climb.'",
      ],
    },
  });
  b.add('crate', 32, 11);
  b.add('barrel', 32, 12);
  b.add('crate', 40, 12);

  // --- exits & spawns ----------------------------------------------------
  b.warp(35, H - 1, 3, 1, 'village', 'north', 'down');
  b.spawn('south', 36, H - 3, 'up');
  b.reserve(33, H - 5, 7, 5);
  // keep the path and the quarry track clear
  b.reserve(34, 13, 4, 26).reserve(21, 21, 15, 3).reserve(37, 25, 13, 2);

  // --- landmarks ----------------------------------------------------------
  b.add('bench', 52, 26, { name: 'Lookout Bench', interact: { kind: 'text', label: 'Sit', lines: ['From up here the whole valley lies open: the farm, the village roofs, the dark line of the Hearthwood.', 'The tarn is so still it holds the sky.'] } });
  b.add('sign', 23, 24, { name: 'Quarry Sign', interact: { kind: 'text', label: 'Read', lines: ['GREYSTONE QUARRY - free stone for all who swing a pick.', 'The bigger boulders need a stronger pickaxe.'] } });

  // --- vegetation and stone -------------------------------------------------
  treeBand(b, 3, (x, y) => (y >= H - 5 && x >= 33 && x <= 39), { tree_pine: 0.8, tree_birch: 0.1, tree_oak: 0.1 });
  const slope = { x: 3, y: 10, w: W - 6, h: H - 13 };
  b.scatter('tree_pine', 55, slope, { on: [T.DEEP_GRASS], variants: 6, clearance: 0 });
  b.scatter('tree_birch', 6, slope, { on: [T.DEEP_GRASS, T.GRASS], variants: 6, clearance: 1 });
  // quarry: plenty of rock to break, a few boulders for upgraded picks
  b.scatter('boulder', 5, QUARRY, { on: [T.STONE], variants: 3, clearance: 0 });
  b.scatter('rock', 34, QUARRY, { on: [T.STONE], variants: 6 });
  // loose rock elsewhere on the slope (decoration; the quarry is the place to mine)
  b.scatter('boulder', 4, slope, { on: [T.DEEP_GRASS], variants: 3, clearance: 1 });
  b.scatter('bush', 14, slope, { on: [T.DEEP_GRASS, T.GRASS], variants: 3 });
  b.scatter('stump', 5, slope, { on: [T.DEEP_GRASS], variants: 2 });
  b.scatter('weeds', 10, slope, { on: [T.GRASS, T.DEEP_GRASS], variants: 6 });
  for (const [x, y] of [[51, 18], [63, 21], [55, 24], [60, 16]]) if (canPlant(b, x, y, [T.STONE, T.GRASS, T.DEEP_GRASS])) b.add('reeds', x, y, { optional: true });
  for (const [x, y] of [[55, 19], [59, 21]]) b.decal('lily', x, y, { variant: x + y });

  b.sprinkle('flower', 40, slope, [T.GRASS]);
  b.sprinkle('clover', 24, slope, [T.GRASS, T.DEEP_GRASS]);
  b.sprinkle('pebbles', 30, { x: 0, y: 8, w: W, h: H - 8 }, [T.DIRT, T.STONE]);
  b.sprinkle('mushrooms', 10, slope, [T.DEEP_GRASS]);

  // --- M6 (added last: no RNG, nothing above moves) ----------------------------------------------------
  // The keepers' path: a cleft in the north-east cliff, well east of the mine, climbing to Keepers' Rise.
  // A rockslide fills it until the village clears it; above that, the keepers' gate waits for its key.
  b.removeIn(65, 9, 3, 5);
  b.rect(66, 0, 2, 10, T.DIRT); // the cleft (x 66-67, y 0-9); cliff stays on both sides
  b.path([[66, 10], [66, 13]], 2, T.DIRT);
  b.decals = b.decals.filter((d) => !(d.x >= 66 && d.x <= 67 && d.y <= 13));
  b.add('rockslide', 65, 8, { name: 'Rockslide', flagOff: 'restored.keepers_path', interact: { kind: 'text', label: 'Look', lines: ['Boulders and scree choke a narrow cleft in the cliff. Old steps show between the stones, climbing.'] } });
  b.add('keepers_gate', 65, 5, { name: "Keepers' Gate", flagOff: 'rise.gate', interact: { kind: 'keepers_gate', label: 'Gate' } });
  b.add('keepers_gate_open', 65, 5, { name: "Keepers' Gate", flagOn: 'rise.gate' });
  b.warp(66, 0, 2, 1, 'rise', 'south', 'up');
  b.spawn('keepers_path', 66, 2, 'down');
  // the lookout shelter beside the bench, and two Wayfinder Lanterns
  b.add('shelter_ruin', 55, 27, { name: 'Ruined Shelter', flagOff: 'restored.ridge_shelter', interact: { kind: 'text', label: 'Look', lines: ['Three walls of a herders\' shelter. The roof is somewhere down the slope.'] } });
  b.add('shelter', 55, 27, { name: 'Lookout Shelter', flagOn: 'restored.ridge_shelter', interact: { kind: 'text', label: 'Look', lines: ['A snug stone shelter with a fresh slate roof. Someone has left a dry blanket and a tin of oatcakes.'] } });
  b.add('lantern_post', 58, 28, { name: 'Wayfinder Lantern', data: { lantern: 8 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('lantern_post', 45, 11, { name: 'Wayfinder Lantern', data: { lantern: 9 }, interact: { kind: 'lantern', label: 'Look' } });
  // keepers' journal, page 3: by the tarn
  b.add('journal_page', 65, 22, { name: 'Scrap of Paper', data: { page: 3 }, flagOff: 'page.3', interact: { kind: 'journal_page', page: 3, label: 'Pick up' } });

  // Road redesign: the mountain paths switch back and forth (ground only, run last: objects and saves unaffected)
  // The main path is hand-drawn (a sine kept getting pinned straight at the quarry and tarn turnings): it zigzags down
  // the slope like a mule track, and the side paths are re-laid to meet it wherever it now runs.
  b.bend([35, 16], [35, 38], 2, {
    curve: [[16, 0], [18, 2], [21, 2], [24, -1], [27, -3], [30, -2], [33, 1], [35, 2], [37, 1], [39, 0]],
    ease: 1.5, loose: true,
    links: [[34, 22, 'right'], [34, 23, 'right'], [37, 26, 'left'], [37, 26, 'right']],
    clear: ['tree_pine', 'tree_oak', 'tree_birch', 'bush', 'weeds'],
  });
  b.bend([23, 22], [33, 22], 2, { amp: 1.2, waves: 1, phase: Math.PI });
  b.bend([38, 26], [48, 26], 1, { amp: 1, waves: 1 });
  naturalLook(b);
  const map = b.build();
  map.naturalStone = true; // the quarry and the tarn rim are rock, not paving: their edges are drawn ragged
  return map;
}

/**
 * Natural look (ground only, run last, no rng; then a few soft trees): the quarry floor, the tarn's stone rim, the
 * rock ledges and the cliff foot fray instead of tracing rectangles and ellipses; the mine yard loses its square
 * corners; the pines at the foot of the slope stand ragged instead of in a ruler line.
 */
function naturalLook(b) {
  const GRASSES = [T.DEEP_GRASS, T.GRASS];
  for (const g of GRASSES) {
    b.roughen(T.STONE, g, { area: { x: 3, y: 12, w: 24, h: 18 }, passes: 2, grow: 0.5, shrink: 0.4, salt: 11 }); // quarry
    b.roughen(T.STONE, g, { area: { x: 48, y: 13, w: 18, h: 15 }, passes: 1, grow: 0.45, shrink: 0.3, salt: 13 }); // tarn rim
    // rock ledges and the cliff foot (clear of the mine mouth and of the keepers' cleft)
    for (const area of [{ x: 0, y: 7, w: 30, h: 5 }, { x: 42, y: 7, w: 18, h: 5 }, { x: 12, y: 13, w: 18, h: 22 }, { x: 41, y: 10, w: 9, h: 6 }, { x: 55, y: 29, w: 9, h: 7 }]) {
      b.roughen(T.CLIFF, g, { area, passes: 1, grow: 0.35, shrink: 0.35, salt: 17 });
    }
  }
  // the mine yard: round off its corners
  for (const [x, y] of [[31, 11], [41, 11], [31, 14], [41, 14], [40, 14]]) if (!b.reserved[y * b.w + x] && b.occ[y * b.w + x] === -1 && b.get(x, y) === T.DIRT) b.set(x, y, T.DEEP_GRASS);
  b.fringe({ sides: ['s', 'w', 'e'], from: 3, reach: 3, density: 0.5, salt: 3, mix: { tree_pine: 0.7, tree_birch: 0.15, bush: 0.15 } });
}
