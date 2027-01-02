import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { OBJECT_TYPES } from '../objects.js';
import { treeBand, canPlant } from './farm.js';
import { NPCS } from '../../data/npcs.js';
import { SHELTER_LINES, BIKE_LINES } from '../../data/modern.js'; // Phase 2 modern touches

export function village() {
  const W = 72;
  const H = 56;
  const b = new MapBuilder('village', W, H, T.GRASS, { name: 'Thistledown Village', worldPos: { x: 64, y: -6 }, region: 'Village', waterKind: 'river' });

  // --- ground ------------------------------------------------------------
  b.rect(0, 0, W, 2, T.DEEP_GRASS).rect(0, H - 2, W, 2, T.DEEP_GRASS).rect(0, 0, 2, H, T.DEEP_GRASS);
  b.rect(65, 0, W - 65, H, T.DEEP_GRASS); // east bank meadow

  // main road west → east (rows 27-28), lanes and door paths
  b.path([[0, 27], [69, 27]], 2, T.DIRT);
  b.path([[4, 29], [4, 45]], 2, T.DIRT); // west lane down to the south row
  b.path([[4, 44], [55, 44]], 2, T.DIRT); // south lane
  b.path([[28, 34], [28, 44]], 2, T.DIRT); // plaza → south lane
  b.path([[31, 16], [31, 20]], 1, T.DIRT); // store
  b.path([[41, 16], [41, 20]], 1, T.DIRT); // smithy
  b.path([[13, 15], [13, 27]], 1, T.DIRT); // carpenter
  b.path([[49, 16], [49, 27]], 1, T.DIRT); // cottage (house_b)
  b.path([[20, 43], [20, 44]], 1, T.DIRT); // clinic
  b.path([[40, 43], [40, 44]], 1, T.DIRT); // tavern
  b.path([[51, 42], [51, 44]], 1, T.DIRT); // stone house
  b.path([[8, 40], [8, 44]], 1, T.DIRT); // cottage (house_a)

  // town square
  b.rect(26, 20, 20, 14, T.STONE);

  // River Wend: sandy banks, water, and the bridge on the main road
  for (let y = 0; y < H; y++) {
    if (y === 27 || y === 28) continue;
    b.set(59, y, T.SAND);
    b.set(64, y, T.SAND);
    for (let x = 60; x <= 63; x++) b.set(x, y, T.WATER);
  }
  b.rect(60, 27, 4, 2, T.BRIDGE);
  b.ellipse(66, 12, 1.6, 2.2, T.SAND);
  b.ellipse(58, 47, 1.4, 2.4, T.SAND);

  // --- exits & spawns ----------------------------------------------------
  b.warp(0, 26, 1, 4, 'farm', 'east', 'left');
  b.spawn('west', 2, 27, 'right');
  b.reserve(0, 25, 4, 6);

  // --- buildings ---------------------------------------------------------
  b.building('store', 27, 11, { to: 'store', key: 'store' });
  b.building('smithy', 38, 11, { to: 'smithy', key: 'smithy' });
  b.building('carpenter', 10, 10, { to: 'carpenter', key: 'carpenter' });
  b.building('clinic', 18, 38, { to: 'clinic', key: 'clinic' });
  b.building('tavern', 36, 37, { to: 'tavern', key: 'tavern' });
  b.building('house_a', 6, 36, {
    key: 'cottage_west',
    name: 'Thistle Cottage',
    locked: ['A wreath of dried thistle hangs on the door. Nobody answers your knock.'],
  });
  b.building('house_b', 48, 12, {
    key: 'cottage_north',
    name: 'Ochre Cottage',
    locked: ['Through the window you can see a cat asleep on a stack of unopened letters.', 'The door is locked.'],
  });
  b.building('house_c', 48, 38, {
    key: 'stone_house',
    name: 'Stone House',
    locked: ["The door is locked. A note pinned to it reads: 'Gone fishing. Back when they stop biting.'"],
  });

  // --- town square furniture ---------------------------------------------
  b.add('fountain', 34, 23, {
    name: 'Fountain',
    interact: {
      kind: 'text',
      label: 'Look',
      lines: ['Copper coins glint at the bottom of the basin.', "Someone has chalked a wish on the rim: 'Let the lanterns come back.'"],
    },
  });
  b.add('noticeboard', 29, 21, {
    name: 'Notice Board',
    interact: {
      kind: 'noticeboard',
      label: 'Read',
      lines: [
        'THISTLEDOWN VILLAGE NOTICES',
        'HEARTH CHARTER: The old farm west of the village has been claimed at last! Please make our new neighbour welcome. - The Council',
        "LOST: one brass lantern key, last seen near the mountain path. Reward offered at Birchwhistle Carpentry.",
        'The Wayfinder Lanterns have now been dark for twelve winters. Anyone with knowledge of the old lantern-keepers, please speak to the Mayor.',
        'REMINDER: the Hearthwood trail beyond the ridge stays closed. The ground up there is not what it was.',
      ],
    },
  });
  b.add('bench', 28, 30);
  b.add('bench', 41, 30);
  for (const [x, y] of [[27, 21], [44, 21], [27, 32], [44, 32]]) b.add('lamp', x, y);
  for (const [x, y, v] of [[33, 21, 0], [38, 21, 1], [33, 32, 2], [38, 32, 3]]) b.add('flowerpot', x, y, { variant: v });
  b.reserve(26, 26, 20, 4); // keep the road lane across the square open

  // --- village dressing ---------------------------------------------------
  b.add('well', 12, 31, {
    name: 'Old Well',
    interact: { kind: 'text', label: 'Look', lines: ['The water far below is cold and clear.', 'A rope ladder is coiled at the bottom of the shaft. Odd.'] },
  });
  b.add('sign', 3, 24, {
    name: 'Signpost',
    interact: { kind: 'text', label: 'Read', lines: ['WEST: Thistledown Farm', 'EAST: Village Square, River Wend'] },
  });
  b.add('sign', 57, 25, {
    name: 'Bridge Sign',
    interact: { kind: 'text', label: 'Read', lines: ['RIVER WEND BRIDGE - rebuilt by the village, stone by stone.', "Beneath, smaller letters: 'Mind the eels.'"] },
  });
  b.add('sign', 69, 25, {
    name: 'East Road Sign',
    interact: {
      kind: 'text',
      label: 'Read',
      lines: ['The east road beyond the meadow was washed out in the great flood.', "A newer note: 'Ferry service suspended until further notice.'"],
    },
  });
  b.add('bench', 67, 30);
  for (const [x, y] of [[45, 40], [46, 40], [45, 41]]) b.add('barrel', x, y); // tavern cellar barrels
  for (const [x, y] of [[45, 13], [45, 14]]) b.add('crate', x, y); // smithy deliveries
  for (const [x, y] of [[17, 12], [17, 13]]) b.add('haybale', x, y); // carpenter yard
  b.add('crate', 35, 14);
  b.add('flowerpot', 26, 15, { variant: 1 });
  b.add('flowerpot', 24, 41, { variant: 2 });
  b.fence(6, 33, 11, 33, [[8, 33]]);

  // --- vegetation ----------------------------------------------------------
  treeBand(b, 2, (x, y) => (x < 4 && y >= 25 && y <= 30) || (x >= 59 && x <= 64));
  for (let y = 2; y < H - 2; y += 1) {
    for (const x of [68, 70]) if ((y + x) % 3 === 0 && canPlant(b, x, y)) b.add(y % 2 ? 'tree_birch' : 'tree_pine', x, y, { variant: y % 6, optional: true });
  }
  b.scatter('tree_oak', 18, { x: 2, y: 2, w: 56, h: 52 }, { variants: 6, clearance: 1 });
  b.scatter('tree_birch', 8, { x: 2, y: 2, w: 56, h: 52 }, { variants: 6, clearance: 1 });
  b.scatter('bush', 16, { x: 2, y: 2, w: 56, h: 52 }, { variants: 3, clearance: 1 });
  for (const [x, y] of [[58, 10], [58, 18], [65, 35], [65, 44], [58, 40]]) if (canPlant(b, x, y, [T.SAND, T.GRASS, T.DEEP_GRASS])) b.add('reeds', x, y, { optional: true });
  for (const [x, y] of [[61, 8], [62, 19], [61, 38], [62, 50]]) b.decal('lily', x, y, { variant: y });
  b.sprinkle('flower', 90, { x: 2, y: 2, w: 68, h: 52 });
  b.sprinkle('clover', 40, { x: 2, y: 2, w: 68, h: 52 });
  b.sprinkle('pebbles', 20, { x: 0, y: 14, w: 70, h: 33 }, [T.DIRT]);
  b.sprinkle('mushrooms', 8, { x: 65, y: 0, w: 7, h: H }, [T.DEEP_GRASS]);

  // --- M5: the mountain path north to Greystone Ridge --------------------------
  // Added last (no RNG, nothing above moves): clear the tree band between the store and the smithy, lay a path
  // up from the square, and open the exit.
  b.removeIn(34, 0, 4, 3);
  b.path([[36, 0], [36, 18]], 2, T.DIRT); // x 36-37, y 0-19 (stops at the square)
  b.decals = b.decals.filter((d) => !(d.x >= 36 && d.x <= 37 && d.y <= 19)); // no flowers on the new path
  b.warp(35, 0, 3, 1, 'ridge', 'south', 'up');
  b.spawn('north', 36, 2, 'down');

  // --- M6: the Twelve Lanterns, the Restoration Ledger, and the road south to Hollow Green ----------
  // Added last (no RNG, nothing above moves). Before/after objects swap on world flags (flagOn / flagOff).
  // South exit: the plaza lane runs on from the south lane to the edge of the map.
  b.removeIn(27, 45, 4, 11);
  b.path([[28, 44], [28, H - 1]], 2, T.DIRT); // x 28-29
  b.decals = b.decals.filter((d) => !(d.x >= 28 && d.x <= 29 && d.y >= 45)); // no flowers on the new lane
  b.warp(28, H - 1, 2, 1, 'green', 'north', 'down');
  b.spawn('south', 28, H - 3, 'up');
  // the Restoration Ledger: a lectern beside the notice board
  b.add('restoration_ledger', 31, 21, { name: 'Restoration Ledger', interact: { kind: 'ledger', label: 'Ledger' } });
  // fountain beds: bare soil until the village restores them
  for (const [x, y] of [[31, 22], [38, 22], [31, 25], [38, 25]]) {
    b.add('flowerbed', x, y, { name: 'Empty Flowerbed', flagOff: 'restored.fountain_beds', interact: { kind: 'text', label: 'Look', lines: ['A raised bed of tired soil. A brass plate on the rim says: KEPT BY THE VILLAGE.'] } });
    b.add('flowerbed_bloom', x, y, { name: 'Flowerbed', flagOn: 'restored.fountain_beds', interact: { kind: 'text', label: 'Look', lines: ['The beds are full again: thistle, sweet pea and something blue nobody can name.'] } });
  }
  // the old well: brambles on its west side, flower tubs once it is restored
  for (const y of [31, 32]) {
    b.add('brambles', 11, y, { flagOff: 'restored.old_well' });
    b.add('flower_tub', 11, y, { flagOn: 'restored.old_well' });
  }
  // the Wend landing on the east bank: a broken jetty, rebuilt with a moored rowboat
  b.add('jetty_broken', 61, 35, { name: 'Broken Jetty', flagOff: 'restored.wend_landing', interact: { kind: 'text', label: 'Look', lines: ['Three posts and a plank. The ferry used to tie up here.'] } });
  b.add('jetty', 61, 35, { name: 'Wend Landing', flagOn: 'restored.wend_landing' });
  // (Wendmouth Strand: once the landing is rebuilt the rowboat takes you down the Wend to the coast and back)
  b.add('rowboat', 62, 37, { name: 'Rowboat', flagOn: 'restored.wend_landing', interact: { kind: 'ride', to: 'wendmouth', spawn: 'jetty', label: 'Row', prompt: 'Row down the Wend to Wendmouth Strand?', lines: ['A little rowboat, freshly tarred. Someone has painted a lantern on the bow.'] } });
  // Wayfinder Lanterns 1-3
  b.add('lantern_post', 24, 19, { name: 'Wayfinder Lantern', data: { lantern: 1 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('lantern_post', 9, 30, { name: 'Wayfinder Lantern', data: { lantern: 2 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('lantern_post', 65, 37, { name: 'Wayfinder Lantern', data: { lantern: 3 }, interact: { kind: 'lantern', label: 'Look' } });
  // keepers' journal, page 1: tucked under a stone by the well
  b.add('journal_page', 12, 30, { name: 'Scrap of Paper', data: { page: 1 }, flagOff: 'page.1', interact: { kind: 'journal_page', page: 1, label: 'Pick up' } });

  townDressing(b);
  modernTouches(b); // Phase 2: a few modern pieces in town (soft, fixed positions, no rng)
  b.add('village_quilt', 39, 33, { name: 'Village Quilt', flagOn: 'quilt.hung', soft: true, optional: true, interact: { kind: 'text', label: 'Look', lines: ['The village quilt.'] } }); // Phase 4: rows from world/festWorld.js
  roadBends(b);
  naturalLook(b);
  b.spawns.wend_landing = { x: 64, y: 36, dir: 'left' }; // Wendmouth Strand: where the rowboat brings you home (no reserve: nothing moves)
  return b.build();
}

/**
 * Natural look (ground only, run last, no rng; then a few soft trees): the River Wend meanders, widening and
 * narrowing between uneven sandy banks instead of running down the map as a ruler-straight stripe. Its middle
 * (x 61-62: the lilies) never moves, and it is left exactly as built round the bridge and the landing, where
 * villagers stand. No tile turns to water under an object, a reserved tile or a schedule stop. The meadow borders
 * fray, and the woods on the north and west edges stand ragged.
 */
function naturalLook(b) {
  const keep = scheduleTiles();
  const idx = (x, y) => y * b.w + x;
  const blocked = (x, y) => b.occ[idx(x, y)] !== -1 || b.reserved[idx(x, y)] || keep.has(`${x},${y}`);
  const calm = (y) => {
    // 0 on the rows kept as built (bridge, landing), easing to 1 three rows away
    let d = 99;
    for (const [a, z] of [[22, 28], [33, 38]]) d = Math.min(d, y < a ? a - y : y > z ? y - z : 0);
    const u = Math.min(1, d / 3);
    return u * u * (3 - 2 * u);
  };
  const BENDS = [[0, 0], [4, 2], [10, 3], [15, 1], [19, 0], [29, 0], [31, -1], [32, 0], [41, 0], [45, -1], [49, -1], [52, 1], [55, 1]];
  const swing = (y) => {
    for (let i = 1; i < BENDS.length; i++) {
      const [ya, va] = BENDS[i - 1];
      const [yb, vb] = BENDS[i];
      if (y <= yb) {
        const u = (y - ya) / (yb - ya);
        return va + (vb - va) * u * u * (3 - 2 * u);
      }
    }
    return 0;
  };
  for (let y = 0; y < b.h; y++) {
    const k = calm(y);
    if (!k) continue;
    const shift = Math.round(k * swing(y)); // the channel swings east and back, then west to the sandy cove
    let ww = 60 + shift; // west water edge
    let ew = Math.max(ww + 2, Math.min(67, 63 + shift + Math.round(k * (b.noise(0, y, 6, 103) - 0.5) * 2.6))); // east edge
    for (let x = ww; x < 60; x++) if (blocked(x, y)) ww = x + 1;
    for (let x = 64; x <= ew; x++) if (blocked(x, y)) { ew = x - 1; break; }
    const sw = 1 + (b.noise(5, y, 5, 107) > 0.62 ? 1 : 0); // sandy bank widths
    const se = 1 + (b.noise(9, y, 5, 109) > 0.55 ? 1 : 0) + (b.noise(9, y, 5, 109) > 0.8 ? 1 : 0);
    for (let x = 57; x <= 68; x++) {
      const g = b.get(x, y);
      const river = x >= 59 && x <= 64; // the old stripe (water 60-63, sand 59 and 64)
      let want;
      if (x >= ww && x <= ew) want = T.WATER;
      else if (x >= ww - sw && x < ww) want = T.SAND;
      else if (x > ew && x <= ew + se) want = T.SAND;
      else if (river) want = x < 61 ? T.GRASS : T.DEEP_GRASS;
      else continue;
      if (want === g) continue;
      if (!river && ![T.GRASS, T.DEEP_GRASS].includes(g)) continue; // only meadow gives way to new bank
      if (want === T.SAND && b.reserved[idx(x, y)]) continue;
      if (want === T.WATER && blocked(x, y) && g !== T.WATER) continue;
      b.set(x, y, want);
    }
  }
  // lily pads follow the channel (decals are decoration, not saved); flowers don't grow on the new banks
  for (const d of b.decals) {
    if (d.kind !== 'lily' || b.get(d.x, d.y) === T.WATER) continue;
    const wet = [];
    for (let x = 55; x < b.w; x++) if (b.get(x, d.y) === T.WATER) wet.push(x);
    if (wet.length) d.x = wet[Math.floor(wet.length / 2)];
  }
  b.decals = b.decals.filter((d) => d.kind === 'lily' ? b.get(d.x, d.y) === T.WATER : ![T.WATER, T.SAND].includes(b.get(d.x, d.y)) || d.kind === 'pebbles');
  // meadow borders fray into the lawns
  b.roughen(T.DEEP_GRASS, T.GRASS, { underObjects: true, passes: 3, grow: 0.5, shrink: 0.4, salt: 21 });
  // the woods on the north and west edges stand ragged (never in the allotments, orchard, gardens or a villager's way)
  const dressed = [[6, 46, 20, 9], [30, 45, 29, 10], [5, 8, 15, 9], [50, 7, 9, 9]];
  b.fringe({
    sides: ['n', 'w'], from: 2, reach: 3, density: 0.45, salt: 23,
    keep: (x, y) => keep.has(`${x},${y}`) || dressed.some(([ax, ay, aw, ah]) => x >= ax && y >= ay && x < ax + aw && y < ay + ah),
  });
  // and the east-bank woods stop standing in two even columns
  b.fringe({ sides: ['e'], from: 1, reach: 5, density: 0.4, salt: 25, mix: { tree_pine: 0.4, tree_birch: 0.35, bush: 0.25 }, keep: (x, y) => keep.has(`${x},${y}`) || x < 65 || (y >= 25 && y <= 31) });
}

/**
 * Road redesign: the lanes wander instead of running ruler-straight. Ground only and run last, so every object keeps
 * its place and id (older saves are unaffected); the paved high street and the square stay formal.
 */
function roadBends(b) {
  b.bend([4, 31], [4, 43], 2, { amp: 1.6, waves: 1, phase: Math.PI }); // west lane
  b.bend([6, 44], [55, 44], 2, {
    amp: 1.8, waves: 2.5, phase: 0.6, ease: 2.5,
    pins: [8, 20, 28, 29, 40, 51], // door paths and the plaza lane come in straight
    links: [[8, 43, 'down'], [20, 43, 'down'], [40, 43, 'down'], [51, 43, 'down'], [28, 43, 'down'], [29, 43, 'down'], [28, 46, 'up'], [29, 46, 'up']],
  }); // south lane
  b.bend([28, 47], [28, 53], 2, { amp: 1.4, waves: 1, phase: 0.4 }); // down to the Green
  b.bend([36, 3], [36, 17], 2, { amp: 1.6, waves: 1.2, phase: 0.3 }); // up to the Ridge
  b.bend([13, 16], [13, 26], 1, { amp: 1.3, waves: 1 }); // carpenter
  b.bend([49, 17], [49, 26], 1, { amp: 1.3, waves: 1, phase: Math.PI }); // Ochre Cottage
  b.bend([28, 35], [28, 42], 2, { amp: 1, waves: 1, phase: Math.PI }); // square to the south lane
  // soft corners where lanes meet
  for (const [x, y, r] of [[6.5, 29.5, 1.8], [6.5, 43, 1.8], [26.8, 43, 1.3], [31.2, 43, 1.3], [26.8, 46.2, 1.2], [31.2, 46.2, 1.2], [35, 19.5, 1.2], [39, 19.5, 1.2], [12, 26, 1.2], [15, 26, 1.1], [48, 26, 1.1], [51, 26, 1.2]]) b.flare(x, y, r);
}

/** Every village tile a villager's schedule stops on, plus the tiles round it, stays open. */
function scheduleTiles() {
  const keep = new Set();
  for (const npc of Object.values(NPCS)) {
    const stops = Array.isArray(npc.schedule) ? npc.schedule : Object.values(npc.schedule || {}).flat(3);
    for (const st of stops) {
      if (st?.map !== 'village') continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) keep.add(`${st.x + dx},${st.y + dy}`);
    }
  }
  return keep;
}

/**
 * Village redesign (after 1.0.0-rc.1): paved streets, a little market, framed square, cottage gardens, allotments,
 * an orchard, street trees and lamps. Added last with fixed positions (no RNG), so nothing above moves. Every piece
 * is 'soft': on an older save it gives way to anything the player has placed there.
 */
function townDressing(b) {
  const keep = scheduleTiles();
  const GREEN = [T.GRASS, T.DEEP_GRASS];
  const put = (type, x, y, opts = {}) => {
    const def = OBJECT_TYPES[type];
    for (let j = y; j < y + def.fh; j++) {
      for (let i = x; i < x + def.fw; i++) {
        if (!b.inBounds(i, j) || keep.has(`${i},${j}`) || b.reserved[j * b.w + i]) return null;
        if (!(opts.on || GREEN).includes(b.get(i, j))) return null;
      }
    }
    return b.add(type, x, y, { ...opts, soft: true, optional: true });
  };
  const pave = (x, y, w, h) => {
    b.rect(x, y, w, h, T.STONE);
    b.decals = b.decals.filter((d) => !(d.x >= x && d.x < x + w && d.y >= y && d.y < y + h));
  };

  // --- streets: the high street is cobbled from the carpenter's corner to the bridge ---
  pave(14, 27, 12, 2);
  pave(46, 27, 14, 2);
  // --- market corner by the bridge: cobbles, two stalls, a cart and produce ---
  b.removeIn(50, 21, 7, 6);
  pave(50, 21, 9, 6);
  const PAVED = [T.STONE];
  put('stall', 51, 22, { on: PAVED, name: 'Your Market Stall', interact: { kind: 'market', stall: 'yours', label: 'Stall' } }); // market day: src/world/marketWorld.js
  put('stall', 54, 21, { on: PAVED, variant: 1, name: "Bram's River Cart", interact: { kind: 'market', stall: 'trader', label: 'Browse' } });
  put('crate', 50, 22, { on: PAVED });
  put('cart', 50, 25, { on: PAVED, name: 'Hand Cart' });
  put('harvest_basket', 54, 25, { on: PAVED });
  put('barrel', 57, 21, { on: PAVED });

  // --- the square: clipped hedge corners with flower tubs, and trees in the corners ---
  for (const [x, y] of [[25, 20], [25, 21], [25, 22], [26, 19], [27, 19], [28, 19], [46, 20], [46, 21], [46, 22], [43, 19], [44, 19], [45, 19],
    [25, 31], [25, 32], [25, 33], [46, 31], [46, 32], [46, 33], [26, 34], [27, 34], [44, 34], [45, 34]]) put('hedge', x, y, { variant: x + y });
  for (const [x, y] of [[25, 23], [46, 23], [25, 30], [46, 30], [29, 19], [42, 19], [30, 34], [43, 34]]) put('flower_tub', x, y);
  for (const [x, y, v] of [[24, 21, 1], [47, 21, 3], [24, 32, 4], [47, 32, 2]]) put('tree_oak', x, y, { variant: v });

  // --- street trees and lamps along the high street ---
  for (const x of [8, 12, 16, 20]) put('tree_oak', x, 25, { variant: x % 6 });
  for (const x of [8, 16, 20, 48, 52, 56]) put(x > 40 ? 'tree_birch' : 'tree_oak', x, 30, { variant: (x + 3) % 6 });
  for (const [x, y] of [[10, 26], [18, 26], [22, 29], [49, 29], [55, 29]]) put('lamp', x, y);

  // --- shopfronts ---
  put('cart', 23, 14, { name: 'Hand Cart' }); // the store's delivery cart
  for (const x of [30, 32]) put('flower_tub', x, 16);
  put('harvest_basket', 33, 16);
  put('anvil', 45, 16, { name: 'Anvil' }); // the smithy works outside on fine days
  put('barrel', 46, 16);
  put('woodpile', 7, 12, { name: 'Woodpile' }); // the carpenter's yard
  put('lumber', 7, 14);

  // --- cottage gardens ---
  for (const x of [7, 9]) put('flower_tub', x, 40); // Thistle Cottage
  put('veg_patch', 12, 36, { variant: 0, name: 'Vegetable Patch' });
  put('laundry_line', 13, 39, { variant: 1 });
  put('planter_box', 15, 41); // the clinic's herb bed
  put('planter_box', 24, 38);
  put('veg_patch', 54, 12, { variant: 1, name: 'Vegetable Patch' }); // Ochre Cottage
  put('laundry_line', 54, 9, { variant: 0 });
  put('flower_tub', 50, 16);
  put('woodpile', 54, 40, { name: 'Woodpile' }); // Stone House
  for (const x of [49, 53]) put('flower_tub', x, 42);

  // --- the Copper Kettle's garden: tables under the lamps ---
  b.removeIn(30, 36, 6, 8);
  put('picnic_table', 31, 38);
  put('picnic_table', 31, 41);
  put('garden_lamp', 34, 37);
  put('garden_lamp', 34, 42);

  // --- a little park round the old well ---
  put('garden_bench', 18, 31);
  put('bird_bath', 21, 32);
  put('sundial', 23, 30);
  for (const [x, y] of [[17, 34], [22, 34]]) put('flower_tub', x, y);

  // --- allotments south-west of the lane: fenced plots, a scarecrow ---
  b.removeIn(7, 47, 18, 7);
  for (let x = 7; x <= 24; x++) if (x !== 15 && x !== 16) put('fence', x, 47);
  for (let y = 48; y <= 53; y++) for (const x of [7, 24]) put('fence', x, y);
  for (const [x, y, v] of [[9, 48, 0], [12, 48, 1], [18, 48, 2], [21, 48, 0], [9, 51, 1], [12, 51, 2], [18, 51, 1], [21, 51, 2]]) put('veg_patch', x, y, { variant: v, name: 'Allotment' });
  put('scarecrow', 16, 50, { name: 'Scarecrow' });
  put('barrel', 15, 52); // water butt

  // --- the orchard south-east: rows of fruit-tree oaks and a bench ---
  b.removeIn(31, 46, 27, 8);
  for (const [y, x0] of [[48, 33], [51, 35]]) for (let x = x0; x <= 55; x += 4) put('tree_oak', x, y, { variant: (x + y) % 6 }); // staggered rows
  put('garden_bench', 41, 53);
  for (const x of [38, 46]) put('harvest_basket', x, 50);
  put('haybale', 56, 53);
}

/**
 * Phase 2 modern touches (data/modern.js, art gfx/modernSprites.js): the Wend Valley Shuttle shelter where the high
 * street meets the bridge (the east road beyond), the Valley Co-op charge & call kiosk and a bike rack on the square by
 * the store, a vending machine by the Copper Kettle, and LED street lamps beside the old ones. Fixed positions, no
 * rng, every piece soft (gives way to anything a save has there); nothing sits on a villager's stop, a door or a warp,
 * and the Wayfinder Lanterns are left alone.
 */
function modernTouches(b) {
  const keep = scheduleTiles();
  const OK = [T.GRASS, T.DEEP_GRASS, T.STONE];
  const put = (type, x, y, opts = {}) => {
    const def = OBJECT_TYPES[type];
    for (let j = y; j < y + def.fh; j++) {
      for (let i = x; i < x + def.fw; i++) {
        if (!b.inBounds(i, j) || keep.has(`${i},${j}`) || b.reserved[j * b.w + i] || !OK.includes(b.get(i, j))) return null;
        if (b.warps.some((w) => i >= w.x && i < w.x + w.w && j >= w.y && j < w.y + w.h)) return null;
      }
    }
    return b.add(type, x, y, { ...opts, soft: true, optional: true });
  };
  put('bus_shelter', 57, 29, { name: 'Shuttle Stop', interact: { kind: 'text', label: 'Read', lines: SHELTER_LINES } });
  put('charge_kiosk', 33, 20, { name: 'Co-op Kiosk', interact: { kind: 'kiosk', label: 'Kiosk' } });
  put('bike_rack', 42, 20, { name: 'Bike Rack', interact: { kind: 'text', label: 'Look', lines: BIKE_LINES } });
  put('vending_machine', 45, 39, { name: 'Vending Machine', interact: { kind: 'vending', label: 'Buy' } });
  for (const [x, y] of [[24, 26], [14, 29], [58, 26]]) {
    const lamp = put('electric_lamp', x, y, { name: 'LED Street Lamp' });
    if (lamp) lamp.powered = true; // the village is on the Co-op mains: lit from dusk like the farm's lamps
  }
}
