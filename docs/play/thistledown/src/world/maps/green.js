// Hollow Green (M6): the common south of the village where the seasonal festivals are held. A lawn with a stone
// plaza, the old bandstand, the show pens, a fishing pond and a Wayfinder Lantern on a little rise.
// `green(festival)` dresses the fair for one festival and exports `map.stations` (where the festival's
// villagers stand) and `map.crowd` (free spots for everyone else). Without a festival the Green is empty.
import { MapBuilder } from '../MapBuilder.js';
import { T } from '../tiles.js';
import { treeBand } from './farm.js';
import { THEMES } from '../../data/festivalYears.js'; // Phase 4: yearly themes

export const GREEN_FESTIVALS = ['blossom_fair', 'wend_derby', 'harvest_fair', 'frostfall', 'kite_day', 'glow_evening', 'quilting_day'];

const festivalObj = (station, label) => ({ kind: 'festival', station, label });

/** Object types a festival crowd gathers around (stalls, the arch, the pond pennants, the bandstand, benches…). */
const GATHER = new Set(['stall', 'petal_arch', 'pennant', 'derby_board', 'bandstand', 'bandstand_ruin', 'bench', 'bonfire', 'display_table', 'judge_table', 'toss_stand', 'snow_wall', 'snowman', 'frost_tree', 'pumpkin_pile', 'flower_tub', 'show_pen', 'show_pen_broken', 'lantern_rack', 'great_lantern', 'lantern_post', 'fountain']);

/**
 * Crowd spots for a festival: small groups of 2-4 tiles gathered around the fair's attractions, spread over the
 * whole `area`, with at least 2 tiles of open ground between groups. Every spot is free, walkable and reachable
 * from `from`; the approach tiles of interactable objects, warps, stations and `avoid` ground (paths) stay clear.
 * Groups are listed one after another, attraction groups first, then filler groups on a coarse grid. Deterministic.
 */
export function pickCrowd(map, from, { area, center, exclude = [], avoid = [], n = 40 }) {
  const W = map.w;
  const occupied = new Uint8Array(W * map.h);
  const block = new Uint8Array(W * map.h);
  const mark = (arr, x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (map.inBounds(x, y)) arr[y * W + x] = 1;
  };
  for (const o of map.objects) {
    mark(occupied, o.tx, o.ty, o.tx + o.fw - 1, o.ty + o.fh - 1);
    if (o.interact) mark(block, o.tx - 1, o.ty - 1, o.tx + o.fw, o.ty + o.fh + 1); // the approach, two deep in front
  }
  for (const w of map.warps) mark(block, w.x - 2, w.y - 2, w.x + w.w + 1, w.y + w.h + 1);
  for (const s of exclude) mark(block, s.x - 1, s.y - 1, s.x + 1, s.y + 2);
  const seen = new Uint8Array(W * map.h);
  const queue = [from.y * W + from.x];
  seen[queue[0]] = 1;
  for (let qi = 0; qi < queue.length; qi++) {
    const k = queue[qi];
    const x = k % W;
    const y = (k - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!map.inBounds(nx, ny) || map.isSolid(nx, ny)) continue;
      const nk = ny * W + nx;
      if (!seen[nk]) {
        seen[nk] = 1;
        queue.push(nk);
      }
    }
  }
  const inArea = (x, y) => x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h;
  const usable = (x, y) => {
    if (!inArea(x, y) || !map.inBounds(x, y)) return false;
    const k = y * W + x;
    return seen[k] && !occupied[k] && !block[k] && !map.isSolid(x, y) && !avoid.includes(map.ground[k]);
  };
  const out = [];
  const taken = [];
  const farFromOthers = (x, y) => taken.every((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) >= 3);
  /** One group of up to 4 tiles near (ax, ay), facing (fx, fy). */
  const group = (ax, ay, fx, fy, r = 2) => {
    if (out.length >= n) return;
    const cand = [];
    for (let y = ay - r; y <= ay + r; y++) for (let x = ax - r; x <= ax + r; x++) if (usable(x, y) && farFromOthers(x, y)) cand.push({ x, y });
    if (cand.length < 2) return;
    cand.sort((a, b) => Math.hypot(a.x - ax, a.y - ay) - Math.hypot(b.x - ax, b.y - ay) || a.y - b.y || a.x - b.x);
    const g = [cand[0]];
    for (const c of cand.slice(1)) {
      if (g.length >= 4) break;
      if (g.some((p) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) === 1)) g.push(c); // stand together
    }
    if (g.length < 2) return;
    for (const p of g) {
      const dx = fx - p.x;
      const dy = fy - p.y;
      out.push({ x: p.x, y: p.y, dir: Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down' });
    }
    taken.push(...g);
  };
  // 1. around the attractions, nearest the fair's centre first
  const sights = map.objects.filter((o) => GATHER.has(o.type) && inArea(o.tx, o.ty));
  sights.sort((a, b) => Math.hypot(a.tx - center.x, a.ty - center.y) - Math.hypot(b.tx - center.x, b.ty - center.y) || a.ty - b.ty || a.tx - b.tx);
  for (const o of sights) {
    const cx = o.tx + Math.floor(o.fw / 2);
    const cy = o.ty + Math.floor(o.fh / 2);
    group(cx, o.ty + o.fh + 1, cx, cy); // in front
    group(o.tx - 2, cy, cx, cy); // to one side
    group(o.tx + o.fw + 1, cy, cx, cy); // the other side
  }
  // 2. filler groups on a coarse grid, so the whole area has people in it
  for (let y = area.y + 1; y < area.y + area.h; y += 4) for (let x = area.x + 1; x < area.x + area.w; x += 5) group(x, y, center.x, center.y, 1);
  return out;
}

/** festival: an id, or 'id@theme' in a themed year (Phase 4: the theme only adds dressing and changes colours). */
export function green(festival = null) {
  const [festId, themeId] = String(festival || '').split('@');
  const fest = GREEN_FESTIVALS.includes(festId) ? festId : null; // lantern_night is held on Keepers' Rise
  const theme = (fest && THEMES[fest]?.find((t) => t.id === themeId)) || null;
  const W = 56;
  const H = 40;
  const b = new MapBuilder('green', W, H, T.GRASS, {
    name: 'Hollow Green',
    region: 'Village',
    worldPos: { x: 64, y: 50 },
    waterKind: 'pond',
    forageAreas: [{ x: 4, y: 33, w: 18, h: 3 }],
  });

  // --- ground ------------------------------------------------------------
  b.rect(0, 0, W, 3, T.DEEP_GRASS).rect(0, H - 3, W, 3, T.DEEP_GRASS).rect(0, 0, 3, H, T.DEEP_GRASS).rect(W - 3, 0, 3, H, T.DEEP_GRASS);
  b.path([[28, 0], [28, 10]], 2, T.DIRT); // lane in from the village (x 28-29)
  b.rect(22, 10, 14, 6, T.STONE); // the plaza
  b.path([[8, 19], [44, 19]], 2, T.DIRT); // the fair walk, west to east (y 19-20)
  b.path([[14, 13], [14, 19]], 1, T.DIRT); // to the bandstand
  b.path([[10, 20], [10, 25]], 1, T.DIRT); // to the show pens
  // the fishing pond (east), sandy shore
  b.ellipse(45, 28, 8.5, 6.5, T.SAND);
  b.ellipse(45, 28, 6.8, 4.8, T.WATER);
  // a little grassy rise in the north-west for the lantern
  b.ellipse(7, 7, 3, 2.2, T.DEEP_GRASS);

  // --- exits & spawns ----------------------------------------------------
  b.warp(28, 0, 2, 1, 'village', 'south', 'up');
  b.spawn('north', 28, 2, 'down');
  b.reserve(26, 0, 6, 10);
  b.reserve(5, 5, 39, 30); // the fair ground: no random trees or rocks here, in any variant

  // --- always present --------------------------------------------------------
  b.add('bandstand_ruin', 14, 9, { name: 'Old Bandstand', flagOff: 'restored.bandstand', interact: { kind: 'text', label: 'Look', lines: ['Four posts and half a roof. The floorboards still sing when you step on them.'] } });
  b.add('bandstand', 14, 9, { name: 'Bandstand', flagOn: 'restored.bandstand', interact: { kind: 'text', label: 'Look', lines: ['The bandstand is whole again, painted green and cream. Someone has already left a fiddle case under the bench.'] } });
  b.add('journal_page', 18, 11, { name: 'Scrap of Paper', data: { page: 4 }, flagOff: 'page.4', interact: { kind: 'journal_page', page: 4, label: 'Pick up' } });
  b.add('show_pen_broken', 7, 26, { name: 'Broken Show Pens', flagOff: 'restored.show_pens', interact: { kind: 'text', label: 'Look', lines: ['Rotten rails and a gate on one hinge. The Harvest Fair used to judge animals here.'] } });
  b.add('show_pen', 7, 26, { name: 'Show Pens', flagOn: 'restored.show_pens', interact: { kind: 'text', label: 'Look', lines: ['Fresh rails, clean straw, a painted sign: BEST IN SHOW.'] } });
  b.add('lantern_post', 7, 6, { name: 'Wayfinder Lantern', data: { lantern: 7 }, interact: { kind: 'lantern', label: 'Look' } });
  b.add('sign', 30, 4, { name: 'Green Sign', interact: { kind: 'text', label: 'Read', lines: ['HOLLOW GREEN - common land of Thistledown Village.', 'Fairs in every season. Please keep dogs off the bandstand.'] } });
  for (const [x, y] of [[20, 9], [37, 9], [20, 16], [37, 16]]) b.add('lamp', x, y);
  b.add('bench', 23, 7);
  b.add('bench', 33, 7);

  // --- festival dressing -------------------------------------------------------
  const stations = {};
  const at = (name, x, y, dir = 'down') => {
    stations[name] = { x, y, dir };
  };
  if (fest) {
    at('host', 28, 12, 'down');
    // the festival shop: a stall north of the fair walk, its keeper behind it
    b.add('stall', 31, 16, { name: 'Festival Stall', interact: festivalObj('shop', 'Festival shop') });
    at('shop', 32, 15, 'down');
    for (const [x, y] of [[21, 17], [36, 17], [8, 17], [44, 17]]) b.add('bunting_post', x, y);
  }
  if (fest === 'blossom_fair') {
    b.add('petal_arch', 27, 9, { name: 'Petal Arch' });
    b.add('judge_table', 20, 22, { name: 'Display Table', interact: festivalObj('judge', 'Enter the display') });
    at('judge', 21, 21, 'down');
    b.add('stall', 24, 27, { name: 'Petal Catch', interact: festivalObj('game', 'Play') });
    at('game', 25, 26, 'down');
    b.add('display_table', 34, 22, { name: 'Flower Show' });
    b.add('display_table', 14, 22, { name: 'Flower Show' });
    for (const [x, y] of [[22, 10], [35, 10], [22, 15], [35, 15], [17, 17], [26, 17], [30, 22], [38, 22], [18, 26], [30, 27], [12, 16], [40, 16]]) b.add('flower_tub', x, y, { variant: (x + y) % 4 });
  }
  if (fest === 'wend_derby') {
    b.add('derby_board', 34, 23, { name: 'Derby Board', interact: festivalObj('derby', 'Derby') });
    at('derby', 33, 22, 'down');
    for (const [x, y] of [[38, 23], [37, 26], [37, 30], [39, 33], [44, 34], [50, 33], [53, 29], [51, 23], [44, 22]]) b.add('pennant', x, y, { variant: (x + y) % 3, optional: true });
    b.add('stall', 18, 22, { name: 'Bait & Tackle' });
    b.add('display_table', 24, 23, { name: 'Weighing Table' });
  }
  if (fest === 'harvest_fair') {
    b.add('judge_table', 20, 22, { name: 'Grange Table', interact: festivalObj('judge', 'Enter the display') });
    at('judge', 21, 21, 'down');
    b.add('toss_stand', 24, 27, { name: 'Ring Toss', interact: festivalObj('game', 'Play') });
    at('game', 25, 26, 'down');
    b.add('judge_table', 13, 25, { name: 'Animal Show', interact: festivalObj('pen', 'Talk') });
    at('pen', 14, 24, 'down');
    b.add('display_table', 34, 22, { name: 'Cookery Table' });
    for (const [x, y] of [[17, 16], [38, 16], [30, 23], [38, 26]]) b.add('pumpkin_pile', x, y, { variant: (x + y) % 2 });
    for (const [x, y] of [[22, 25], [22, 26], [32, 27], [33, 27]]) b.add('haybale', x, y);
  }
  if (fest === 'frostfall') {
    b.add('snow_wall', 24, 27, { name: 'Snowball Toss', interact: festivalObj('game', 'Play') });
    at('game', 25, 26, 'down');
    b.add('snow_wall', 19, 29, { name: 'Snow Fort' });
    b.add('snow_wall', 29, 29, { name: 'Snow Fort' });
    b.add('bonfire', 27, 22, { name: 'Bonfire' });
    for (const [x, y] of [[22, 10], [35, 10], [17, 23], [37, 23], [13, 16], [41, 16]]) b.add('snowman', x, y, { variant: (x + y) % 3 });
    for (const [x, y] of [[21, 17], [36, 17], [12, 21], [40, 21]].map(([x, y]) => [x, y + 1])) b.add('frost_tree', x, y);
  }
  // Phase 4: the three small festivals and the yearly themes (fixed spots on the reserved fair ground, no rng)
  if (fest === 'kite_day') {
    b.add('kite_table', 20, 22, { name: 'Kite Table', interact: festivalObj('host', 'Build a kite') });
    at('host', 21, 21, 'down');
    at('game', 30, 27, 'up');
    for (const [x, y] of [[25, 25], [34, 24], [27, 30], [35, 30]]) b.add('pennant', x, y, { variant: (x + y) % 3, optional: true });
  }
  if (fest === 'glow_evening') at('game', 30, 26, 'down'); // only while the Dell is still hidden; no lamps, nothing to trip over
  if (fest === 'quilting_day') {
    b.add('quilt_frame', 20, 22, { name: 'Sewing Frame', interact: festivalObj('quilt', 'Sew') });
    at('quilt', 21, 21, 'down');
    at('host', 25, 22, 'left');
    b.add('bonfire', 28, 24, { name: 'Bonfire' });
    for (const [x, y] of [[17, 25], [22, 26]]) b.add('bench', x, y);
  }
  for (const [type, x, y, variant] of theme?.extras || []) b.add(type, x, y, { variant: variant || 0, optional: true });

  // --- vegetation ----------------------------------------------------------------
  treeBand(b, 3, (x, y) => x >= 26 && x <= 31 && y <= 3);
  const edge = { x: 3, y: 3, w: W - 6, h: H - 6 };
  b.scatter('tree_oak', 10, edge, { variants: 6, clearance: 1 });
  b.scatter('tree_birch', 6, edge, { variants: 6, clearance: 1 });
  b.scatter('bush', 10, edge, { variants: 3, clearance: 1 });
  for (const [x, y] of [[38, 26], [52, 27], [41, 33], [48, 22]]) if (b.isFree(x, y) && b.get(x, y) === T.SAND) b.add('reeds', x, y);
  for (const [x, y] of [[43, 27], [47, 29], [45, 25]]) b.decal('lily', x, y, { variant: x + y });
  b.sprinkle('flower', 70, { x: 3, y: 3, w: W - 6, h: H - 6 });
  b.sprinkle('clover', 30, { x: 3, y: 3, w: W - 6, h: H - 6 });

  // --- M7: the Hollow Archive (museum) in the north-east corner, a dirt walk east from the plaza to its door.
  // Added last (clearing what grew there) so nothing above moves.
  const clear = [[41, 5, 10, 9], [36, 12, 5, 1]];
  for (const [x, y, w, h] of clear) b.removeIn(x, y, w, h);
  b.decals = b.decals.filter((d) => !clear.some(([x, y, w, h]) => d.x >= x && d.x < x + w && d.y >= y && d.y < y + h));
  b.path([[36, 12], [46, 12], [46, 11]], 1, T.DIRT);
  b.building('archive', 42, 6, { to: 'archive', key: 'archive', spawn: 'entrance' });
  // Road redesign: the lane in and the fair walk wander (ground only, run last: objects and saves unaffected)
  b.bend([28, 1], [28, 9], 2, { amp: 1.2, waves: 1, phase: 0.4 });
  b.bend([9, 19], [43, 19], 2, { amp: 1.4, waves: 1.5, phase: 0.8, ease: 2.5, pins: [10, 14, 28, 29], links: [[14, 18, 'down'], [10, 21, 'up']] });
  for (const [x, y, r] of [[26.8, 17.5, 1.3], [31.2, 17.5, 1.3]]) b.flare(x, y, r);

  // Wendmouth Strand: the fair walk runs on east to the coast. Added last (fixed positions, no RNG; clears only what
  // grew on the new track), so nothing above moves.
  b.removeIn(46, 17, 10, 5);
  b.decals = b.decals.filter((d) => !(d.x >= 44 && d.y >= 18 && d.y <= 21));
  b.path([[44, 19], [W - 1, 19]], 2, T.DIRT);
  b.warp(W - 1, 19, 1, 2, 'wendmouth', 'west', 'right');
  b.spawn('east', W - 3, 19, 'left');
  b.add('sign', 47, 17, { name: 'Coast Path', interact: { kind: 'text', label: 'Read', lines: ['EAST: Wendmouth Strand and the sea.', 'Somebody has chalked a crab underneath. It looks pleased with itself.'] } });
  b.bend([46, 19], [W - 4, 19], 2, { amp: 1, waves: 0.7, phase: 1.2 });

  naturalLook(b);
  const map = b.build();
  map.festival = fest;
  if (theme) map.festTheme = theme.id;
  map.stations = fest ? stations : {};
  map.crowd = fest ? pickCrowd(map, b.spawns.north, { area: { x: 4, y: 4, w: 49, h: 32 }, center: { x: 28, y: 19 }, exclude: [...Object.values(stations), b.spawns.north], avoid: [T.DIRT], n: 96 }) : [];
  return map;
}

/**
 * Natural look (ground only, run last, no rng; then a few soft trees outside the fair ground, so every festival
 * variant gets the same ones): the walk to the Archive wanders, the darker meadow round the common frays, and the
 * woods on the south, west and east edges stand ragged instead of in a ruler line.
 */
function naturalLook(b) {
  b.bend([37, 12], [45, 12], 1, { curve: [[37, 0], [39, 1], [42, 1], [44, 0], [45, 0]] });
  b.roughen(T.DEEP_GRASS, T.GRASS, { underObjects: true, passes: 3, grow: 0.5, shrink: 0.4, salt: 41 });
  b.fringe({ sides: ['s', 'w', 'e'], from: 3, reach: 3, density: 0.45, salt: 43, keep: (x, y) => (x >= 4 && x <= 44 && y >= 4 && y <= 34) || (x >= 36 && y >= 20 && y <= 35) }); // fair ground and pond: festival pitches
}
