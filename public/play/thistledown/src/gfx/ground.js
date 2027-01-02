// Ground layer baker. Renders a whole map's terrain once per season into a canvas, pixel by pixel:
//  - terrain borders (grass/dirt/sand/water) are blended from the tile grid with a smooth kernel: straight runs stay
//    clean, outer corners round off, inner corners fill in, and a slow, low meander gives long edges a gentle curve
//    (controlled shapes, not per-pixel noise)
//  - flat, clean ground colours with large low-contrast patches; detail (grass tufts, pebbles, shells, ripples,
//    glints) is placed in deliberate small clusters on a jittered grid, at one pixel scale and one density
//  - turf has a raised lip, paths sit lower, water has an earth bank face and deepens toward the middle in clean bands
//  - cobbles are Voronoi stones, interiors get plank floors, wallpaper, wainscot and wall-top trim
// Animated water (shore foam + clustered glints) is baked into a few transparent overlay frames.
import { T } from '../world/tiles.js';
import { valueNoise, fbm, hash2, rgb, ramp } from './noise.js';
import { GROUND } from './seasons.js';
import { makeCanvas } from './pixel.js';
import { P } from './palette.js';
import { WALLPAPERS, FLOORS } from '../data/furniture.js';

const HARD = new Set([T.STONE, T.BRIDGE, T.FLOOR_WOOD, T.FLOOR_STONE, T.FLOOR_TILE, T.WALL, T.VOID]);
const HARD_NATURAL = new Set([...HARD].filter((t) => t !== T.STONE));
const isGrass = (t) => t === T.GRASS || t === T.DEEP_GRASS;
const isFloor = (t) => t === T.FLOOR_WOOD || t === T.FLOOR_STONE || t === T.FLOOR_TILE;
const isLandForWater = (t) => t !== T.WATER && t !== T.BRIDGE && t !== T.VOID;

// M5: caves (palette by map.mine.tier: 0 earth, 1 frost, 2 ember) and the ridge cliffs.
const ROCKY = new Set([T.CAVE_FLOOR, T.CAVE_WALL, T.CLIFF]);
const CAVE = [
  { floor: ['#4e3c30', '#5a4636', '#66503e', '#735b47'], top: ['#1c1518', '#241b1e', '#2c2124'], lip: '#6e5848',
    face: ['#2e231e', '#3e3028', '#4e3e32', '#5e4c3c', '#76604c'], fleck: '#8c7458', accent: null },
  { floor: ['#4e5866', '#5a6574', '#667282', '#73808f'], top: ['#151a24', '#1b212c', '#222a36'], lip: '#8a9cb2',
    face: ['#26303e', '#323e4e', '#3e4c5e', '#4c5c70', '#66788e'], fleck: '#c8e0f0', accent: '#dff2ff' },
  { floor: ['#2e2020', '#382626', '#422c2a', '#4c3430'], top: ['#110b0d', '#170f11', '#1e1416'], lip: '#6a3a2c',
    face: ['#221614', '#2e1c18', '#3c241e', '#4a2c24', '#5e3a2c'], fleck: '#7a4a36', accent: '#e8682a' },
];
const CLIFF = { top: ['#77707e', '#857e8c', '#938c9a', '#a29aa8'], face: ['#4a4450', '#5a5260', '#6a6270', '#7a7280', '#8e8794'], moss: ['#4e7a3e', '#62924a'] };
const FACE_H = 14; // px of vertical rock face shown above the ground in front of a cave wall
const CLIFF_FACE_H = 22; // the ridge's cliffs stand taller

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const DIRT = ['#b4874f', '#bf915a', '#c99c63', '#d3a86f'];
const SAND = ['#dfc78b', '#e6d094', '#ecd89e', '#f1e0a9'];
const COBBLE = ['#b8b0a6', '#aaa298', '#c3bbb0', '#a1998f', '#b3a89a'];
const WOOD = ['#b07a4c', '#ba8456', '#a8724a', '#c08c5c'];
const FLAG = ['#a8a29c', '#9c958f', '#b3ada6', '#948d88'];

// ------------------------------------------------------------------ terrain blending (pure helpers, tested)
export const SOFT_R = 12; // kernel radius (px) for grass/dirt/sand/water borders: about a 5 px corner round-off
export const ROCK_R = 5; // rock and cave walls round off only a little, so they stay where they collide
const MEANDER = [[44, 2.6]]; // [feature size px, amplitude px]: a slow, gentle curve on long edges
const ROCK_MEANDER = [[16, 1.6]];

/** Cumulative weight of a smooth bump kernel, u in kernel radii: 0 at -1, 1 at +1. */
export function kernelCdf(u) {
  if (u <= -1) return 0;
  if (u >= 1) return 1;
  const t = (u + 1) / 2;
  return t * t * (3 - 2 * t);
}

/** Share of the 16 px span [a, a + 16) under a kernel of radius r centred at s. */
export function spanWeight(a, s, r) {
  return kernelCdf((a + 16 - s) / r) - kernelCdf((a - s) / r);
}

const CLS = new Int32Array(9);
const WTS = new Float64Array(9);
/**
 * Terrain class at the point (sx, sy) px: the soft tile class carrying the most weight under a smooth square kernel
 * of radius r over the 3x3 tiles round the point. Straight borders stay on the tile line, an outer corner rounds off,
 * an inner corner fills in and a lone tile becomes a rounded patch. Ties go to `fallback`. Deterministic.
 */
export function blendClass(tileAt, sx, sy, r, soft, fallback) {
  const cx = Math.floor(sx / 16);
  const cy = Math.floor(sy / 16);
  let n = 0;
  for (let j = -1; j <= 1; j++) {
    const wy = spanWeight((cy + j) * 16, sy, r);
    if (wy <= 0) continue;
    for (let i = -1; i <= 1; i++) {
      const wx = spanWeight((cx + i) * 16, sx, r);
      if (wx <= 0) continue;
      const t = tileAt(cx + i, cy + j);
      if (!soft(t)) continue;
      let k = 0;
      while (k < n && CLS[k] !== t) k++;
      if (k === n) {
        CLS[n] = t;
        WTS[n++] = 0;
      }
      WTS[k] += wx * wy;
    }
  }
  let best = fallback;
  let bw = -1;
  for (let k = 0; k < n; k++) {
    if (WTS[k] > bw + 1e-9 || (Math.abs(WTS[k] - bw) <= 1e-9 && CLS[k] === fallback)) {
      bw = WTS[k];
      best = CLS[k];
    }
  }
  return best;
}

/** Share (0-1) of the kernel round (sx, sy) that falls on tiles where inside(tx, ty). */
export function tileShare(inside, sx, sy, r) {
  const cx = Math.floor(sx / 16);
  const cy = Math.floor(sy / 16);
  let w = 0;
  for (let j = -1; j <= 1; j++) {
    const wy = spanWeight((cy + j) * 16, sy, r);
    if (wy <= 0) continue;
    for (let i = -1; i <= 1; i++) if (inside(cx + i, cy + j)) w += wy * spanWeight((cx + i) * 16, sx, r);
  }
  return w;
}

/** Smooth meander offset (px) at a pixel: [dx, dy]. */
export function meander(x, y, octaves = MEANDER) {
  let dx = 0;
  let dy = 0;
  for (let k = 0; k < octaves.length; k++) {
    const [s, a] = octaves[k];
    dx += (valueNoise(x, y, s, 11 + k * 2) - 0.5) * 2 * a;
    dy += (valueNoise(x, y, s, 12 + k * 2) - 0.5) * 2 * a;
  }
  return [dx, dy];
}

/**
 * Clustered detail: cluster centres on a jittered grid of `cell` px, one candidate per cell, kept with probability
 * `p` (deterministic per cell and salt). Returns [{ x, y, h }] (h in [0,1) to vary the cluster) inside W x H.
 */
export function clusterCentres(W, H, cell, p, salt) {
  const out = [];
  for (let cy = 0; cy * cell < H; cy++) {
    for (let cx = 0; cx * cell < W; cx++) {
      if (hash2(cx, cy, salt) >= p) continue;
      const x = cx * cell + 3 + Math.floor(hash2(cx, cy, salt + 1) * (cell - 6));
      const y = cy * cell + 3 + Math.floor(hash2(cx, cy, salt + 2) * (cell - 6));
      if (x < W && y < H) out.push({ x, y, h: hash2(cx, cy, salt + 3) });
    }
  }
  return out;
}

/** Ground colour step for grass: index into the season's grass ramp (dark→light). Large, soft, low-contrast. */
export function grassShade(x, y, deep) {
  const n = valueNoise(x, y, 64, 701) * 0.7 + valueNoise(x, y, 26, 702) * 0.3;
  if (deep) return n < 0.36 ? 0 : 1;
  return n > 0.66 ? 3 : n < 0.27 ? 1 : 2;
}

/**
 * Ground colour step for bare earth or sand (ramp of 4). dEdge = px to the grass verge (the rim is one clean step
 * darker). Earth is one flat tone (its grain and pebbles carry the texture); sand gets a few large sunny patches.
 */
export function earthShade(x, y, dEdge, salt = 721, patches = false) {
  if (dEdge <= 2) return 1;
  if (!patches) return 2;
  const n = valueNoise(x, y, 64, salt) * 0.75 + valueNoise(x, y, 26, salt + 1) * 0.25;
  return n > 0.75 ? 3 : 2;
}

/** Winter: clean drifts of snow lying on bare earth and sand (true where snow covers the pixel). */
export function snowAt(x, y) {
  return valueNoise(x, y, 40, 741) * 0.85 + valueNoise(x, y, 16, 742) * 0.15 > 0.6;
}

/**
 * Euclidean-ish distance (3x3 chamfer, 1 and √2) from `inside` pixels to the nearest `isSource` pixel, through inside
 * pixels only. 1 = touching; 255 = beyond cap or unreachable. Smooth bands without the diamond corners of a 4-way BFS.
 */
export function chamfer(W, H, inside, isSource, cap) {
  const INF = 1e9;
  const d = new Float32Array(W * H).fill(INF);
  const ins = new Uint8Array(W * H);
  const src = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (inside(i)) ins[i] = 1;
    if (isSource(i)) src[i] = 1;
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!ins[i]) continue;
      const l = x > 0;
      const r = x < W - 1;
      const u = y > 0;
      const b = y < H - 1;
      if ((l && src[i - 1]) || (r && src[i + 1]) || (u && src[i - W]) || (b && src[i + W])) d[i] = 1;
      else if ((l && u && src[i - W - 1]) || (r && u && src[i - W + 1]) || (l && b && src[i + W - 1]) || (r && b && src[i + W + 1])) d[i] = Math.SQRT2;
    }
  }
  const D = Math.SQRT2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!ins[i]) continue;
      let v = d[i];
      if (x > 0 && d[i - 1] + 1 < v) v = d[i - 1] + 1;
      if (y > 0) {
        if (d[i - W] + 1 < v) v = d[i - W] + 1;
        if (x > 0 && d[i - W - 1] + D < v) v = d[i - W - 1] + D;
        if (x < W - 1 && d[i - W + 1] + D < v) v = d[i - W + 1] + D;
      }
      d[i] = v;
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!ins[i]) continue;
      let v = d[i];
      if (x < W - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1;
      if (y < H - 1) {
        if (d[i + W] + 1 < v) v = d[i + W] + 1;
        if (x < W - 1 && d[i + W + 1] + D < v) v = d[i + W + 1] + D;
        if (x > 0 && d[i + W - 1] + D < v) v = d[i + W - 1] + D;
      }
      d[i] = v;
    }
  }
  for (let i = 0; i < d.length; i++) if (d[i] > cap) d[i] = 255;
  return d;
}

function mix(c, amt) {
  // amt <0 darken, >0 lighten. c is [r,g,b]
  if (amt >= 0) return [c[0] + (255 - c[0]) * amt, c[1] + (255 - c[1]) * amt, c[2] + (255 - c[2]) * amt];
  return [c[0] * (1 + amt), c[1] * (1 + amt), c[2] * (1 + amt)];
}

/** Voronoi cell lookup: returns {id, edge (f2-f1), dx, dy} for cobbles/flagstones. */
function voronoi(x, y, size, seed) {
  const gx = Math.floor(x / size);
  const gy = Math.floor(y / size);
  let f1 = 1e9;
  let f2 = 1e9;
  let id = 0;
  let fdx = 0;
  let fdy = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = gx + i;
      const cy = gy + j;
      const px = (cx + 0.15 + hash2(cx, cy, seed) * 0.7) * size;
      const py = (cy + 0.15 + hash2(cx, cy, seed + 1) * 0.7) * size;
      const dx = x + 0.5 - px;
      const dy = y + 0.5 - py;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = hash2(cx, cy, seed + 2);
        fdx = dx;
        fdy = dy;
      } else if (d < f2) f2 = d;
    }
  }
  return { id, edge: f2 - f1, dx: fdx, dy: fdy };
}

/**
 * Terrain class per pixel (Uint8Array W*H). Hard tiles (paving, bridges, floors, walls) keep their exact squares; soft
 * ones (grass, meadow, dirt, sand, water, rock; and stone on map.naturalStone maps) are blended with blendClass. Only
 * tiles whose neighbours differ do any work; a slow meander bends long straight borders a little.
 */
export function terrainField(map) {
  const W = map.w * 16;
  const H = map.h * 16;
  const hard = map.naturalStone ? HARD_NATURAL : HARD;
  const soft = (t) => !hard.has(t);
  const g = (tx, ty) => map.groundAt(tx, ty);
  // per tile: 0 uniform (all soft neighbours share its class), 1 mixed, 2 mixed with rock nearby
  const kind = new Uint8Array(map.w * map.h);
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const t = g(tx, ty);
      if (!soft(t)) continue;
      let mixed = false;
      let rock = ROCKY.has(t);
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const u = g(tx + i, ty + j);
          if (!soft(u)) continue;
          if (u !== t) mixed = true;
          if (ROCKY.has(u)) rock = true;
        }
      }
      kind[ty * map.w + tx] = mixed ? (rock ? 2 : 1) : 0;
    }
  }
  const terr = new Uint8Array(W * H);
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const base = g(tx, ty);
      const k = kind[ty * map.w + tx];
      if (!k) {
        // the common case: the whole tile is its own ground
        for (let y = ty * 16; y < ty * 16 + 16; y++) terr.fill(base, y * W + tx * 16, y * W + tx * 16 + 16);
        continue;
      }
      const rock = k === 2;
      for (let y = ty * 16; y < ty * 16 + 16; y++) {
        for (let x = tx * 16; x < tx * 16 + 16; x++) {
          const [ox, oy] = meander(x, y, rock ? ROCK_MEANDER : MEANDER);
          terr[y * W + x] = blendClass(g, x + 0.5 + ox, y + 0.5 + oy, rock ? ROCK_R : SOFT_R, soft, base);
        }
      }
    }
  }
  return terr;
}

/**
 * The ground's pixels without any canvas (so it runs in tests and workers): { W, H, data (RGBA), terr, distW }.
 * renderGround wraps this, then adds decals and the animated water frames.
 */
export function paintGround(map, season = 'spring') {
  const W = map.w * 16;
  const H = map.h * 16;
  const pal = GROUND[season] || GROUND.spring;

  // 1. Terrain class per pixel: clean, rounded borders
  const terr = terrainField(map);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.VOID : terr[y * W + x]);

  // 2. Distance fields: inside water to land (depth bands), and land to water (wet sand)
  const distW = chamfer(W, H, (i) => terr[i] === T.WATER, (i) => terr[i] !== T.WATER, 12);
  const distL = chamfer(W, H, (i) => terr[i] !== T.WATER, (i) => terr[i] === T.WATER, 6);

  // M5: distance from cave floor to the nearest wall (ambient occlusion), only when the map has caves
  let hasRock = false;
  for (let i = 0; i < terr.length && !hasRock; i++) if (ROCKY.has(terr[i])) hasRock = true;
  const distWall = hasRock ? bfs(W, H, (i) => terr[i] === T.CAVE_FLOOR, (i) => terr[i] === T.CAVE_WALL, 6) : null;
  const tier = Math.max(0, Math.min(2, map.mine?.tier | 0));

  // Outdoor maps: how far each earth pixel is from the grass verge (a clean, darker two-pixel rim), and how far each
  // grass pixel is from anything else (tufts keep clear of the turf's lip).
  const outdoor = !map.indoor && !map.mine;
  const distG = outdoor ? bfs(W, H, (i) => terr[i] === T.DIRT || terr[i] === T.SAND, (i) => isGrass(terr[i]), 4) : null;
  const ford = fordTiles(map);

  const d = new Uint8ClampedArray(W * H * 4);
  const wall = map.wallStyle || { paper: '#d8b48c', stripe: '#cda67c', dot: '#e8cca4' };
  const wallTopRow = new Int16Array(map.w * map.h).fill(-1);

  // precompute wall tile rows (0 = top wall tile in its column) and wall heights
  for (let tx = 0; tx < map.w; tx++) {
    let run = 0;
    for (let ty = 0; ty < map.h; ty++) {
      if (map.groundAt(tx, ty) === T.WALL) wallTopRow[ty * map.w + tx] = run++;
      else run = 0;
    }
  }
  // M7: rooms (farmhouse, shed) carry their own wallpaper and floor. A wall tile belongs to the room whose floor
  // is directly below its wall run. Without rooms everything below draws exactly as before.
  const rooms = Array.isArray(map.rooms) && map.rooms.length ? map.rooms : null;
  let roomAt = null;
  let wallRoom = null;
  if (rooms) {
    roomAt = new Int16Array(map.w * map.h).fill(-1);
    wallRoom = new Int16Array(map.w * map.h).fill(-1);
    rooms.forEach((r, i) => {
      for (let ty = r.y; ty < r.y + r.h; ty++) for (let tx = r.x; tx < r.x + r.w; tx++) if (tx >= 0 && ty >= 0 && tx < map.w && ty < map.h) roomAt[ty * map.w + tx] = i;
    });
    for (let tx = 0; tx < map.w; tx++) for (let ty = 0; ty < map.h; ty++) {
      if (map.groundAt(tx, ty) !== T.WALL) continue;
      let y2 = ty;
      while (y2 < map.h && map.groundAt(tx, y2) === T.WALL) y2++;
      if (y2 < map.h) wallRoom[ty * map.w + tx] = roomAt[y2 * map.w + tx];
    }
  }
  const roomWall = (r) => (!r?.wall ? null : typeof r.wall === 'string' ? WALLPAPERS[r.wall] || null : r.wall);
  const roomFloor = (r) => (!r?.floor ? null : FLOORS[r.floor]?.style || r.floor);
  const beds = !!(map.growAnySeason || map.id === 'greenhouse');
  // Wendmouth: the sea never freezes, and the tidal flats read as wet sand while the tide is out
  const openSea = (map.waterZones || []).some((z) => z.kind === 'sea');
  // the flats' edge is blended like any other border (a rounded curve, not the tile staircase)
  const flatTile = map.tidal ? new Uint8Array(map.w * map.h) : null;
  if (flatTile) for (const k of map.tidal) flatTile[k] = 1;
  const wet = flatTile ? new Uint8Array(W * H) : null;
  const inFlat = (tx, ty) => tx >= 0 && ty >= 0 && tx < map.w && ty < map.h && flatTile[ty * map.w + tx] === 1;
  const flatAt = (x, y) => {
    const [ox, oy] = meander(x, y);
    return tileShare(inFlat, x + 0.5 + ox, y + 0.5 + oy, 16) > 0.5; // a wide kernel: the flats are one broad sweep
  };
  const wallHeight = (tx, ty) => {
    let n = 0;
    let y = ty - (wallTopRow[ty * map.w + tx] || 0);
    while (map.groundAt(tx, y) === T.WALL) {
      n++;
      y++;
    }
    return n * 16;
  };

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const t = terr[i];
      let c;
      if (isGrass(t)) {
        // One clean base per grass kind, in large patches whose edges are cut into blade tips (no dither, no speckle)
        const deep = t === T.DEEP_GRASS;
        const tip = y - BLADE_EDGE[(x >> 1) & 7];
        const shade = grassShade(x, tip, deep);
        c = rgb(pal.grass[shade]);
        if (shade < grassShade(x, tip - 2, deep)) c = mix(c, pal.snow ? -0.035 : -0.09); // shade under a brighter patch
        // the turf's raised lip: a two-pixel face where it drops to a path, beach or bank below
        const b1 = at(x, y + 1);
        const b2 = at(x, y + 2);
        if (!isGrass(b1) && b1 !== T.VOID && b1 !== T.WALL) c = rgb(pal.grassDeep);
        else if (!isGrass(b2) && b2 !== T.VOID && b2 !== T.WALL) c = rgb(pal.grassDark);
      } else if (beds && t === T.DIRT && bedEdge(map, x, y)) {
        c = rgb(bedEdge(map, x, y)); // M7 greenhouse: timber edging round the soil beds
      } else if (t === T.DIRT || t === T.SAND) {
        const sand = t === T.SAND;
        const dEdge = distG ? distG[i] : 255;
        // (winter: one flat frosted tone, so the drifts are the only shapes on it)
        const k = pal.snow ? (!sand && dEdge <= 2 ? 1 : 2) : earthShade(x, y, sand ? 255 : dEdge, sand ? 731 : 721, sand);
        c = rgb(sand ? SAND[Math.max(2, k)] : DIRT[k]); // sand: only light, sunny patches
        if (sand && distL[i] <= 5) c = mix(c, distL[i] <= 2.2 ? -0.18 : -0.09); // damp band along the water
        if (wet && sand && flatAt(x, y)) {
          wet[i] = 1;
          c = mix(c, -0.15); // tidal flats: wet sand while the tide is out
        }
        if (isGrass(at(x, y - 1))) c = mix(c, -0.24); // shadow under the turf's lip
        else if (isGrass(at(x, y - 2))) c = mix(c, -0.12);
        if (pal.snow && outdoor) {
          // winter: paths and yards stay readable as frosted earth (the snowy grass frames them); the upper beach
          // carries clean drifts with a soft blue shadow on their lower edge, and the tide keeps the shore clear.
          if (sand && distL[i] > 8 && !(wet && wet[i]) && snowAt(x, y)) c = rgb(snowAt(x, y + 1) && snowAt(x, y + 2) ? '#eef3f8' : '#cfdbe8');
          else c = mix(c, 0.1);
        }
      } else if (t === T.WATER) {
        c = waterColour(x, y, at, distW[i], openSea && season === 'winter' ? 'fall' : season);
      } else if (t === T.STONE && ford[Math.floor(y / 16) * map.w + Math.floor(x / 16)]) {
        c = fordColour(x, y, season, pal, map);
      } else if (t === T.STONE) {
        const v = voronoi(x, y, 6, 101);
        if (v.edge < 1.1) c = rgb('#857c74');
        else {
          c = rgb(COBBLE[Math.floor(v.id * COBBLE.length)]);
          if (v.dy < -1.4 && v.dx < 1.5) c = mix(c, 0.18);
          else if (v.dy > 1.6 || v.dx > 2.2) c = mix(c, -0.12);
        }
        if (isGrass(at(x, y - 1))) c = mix(c, -0.3);
        else if (isGrass(at(x, y - 2))) c = mix(c, -0.15);
        if (pal.snow && v.edge < 1.6) c = rgb('#e8eef4');
      } else if (t === T.BRIDGE) {
        c = bridgeColour(map, x, y);
      } else if (rooms && isFloor(t) && roomAt[Math.floor(y / 16) * map.w + Math.floor(x / 16)] >= 0 && roomFloor(rooms[roomAt[Math.floor(y / 16) * map.w + Math.floor(x / 16)]])) {
        const r = rooms[roomAt[Math.floor(y / 16) * map.w + Math.floor(x / 16)]];
        c = floorColour(roomFloor(r), x, y, r); // M7
      } else if (t === T.FLOOR_WOOD) {
        const row = Math.floor(y / 4);
        const off = Math.floor(hash2(row, 0, 61) * 24);
        if (y % 4 === 0 || (x + off) % 24 === 0) c = rgb('#7a4f30');
        else {
          c = rgb(WOOD[Math.floor(hash2(Math.floor((x + off) / 24), row, 62) * WOOD.length)]);
          if (valueNoise(x * 0.35, y * 2.5, 3, 63) > 0.72) c = mix(c, -0.07);
          if (y % 4 === 1) c = mix(c, 0.08);
        }
      } else if (t === T.FLOOR_TILE) {
        const lx = x % 8;
        const ly = y % 8;
        const odd = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
        if (lx === 0 || ly === 0) c = rgb('#bfa983');
        else {
          c = rgb(odd ? '#d9c7a6' : '#ebdfc8');
          if (lx === 1 || ly === 1) c = mix(c, 0.12);
        }
      } else if (t === T.FLOOR_STONE) {
        const v = voronoi(x, y, 10, 211);
        c = v.edge < 1.2 ? rgb('#76706a') : mix(rgb(FLAG[Math.floor(v.id * FLAG.length)]), v.dy < -3 ? 0.1 : 0);
      } else if (t === T.WALL) {
        const tx = Math.floor(x / 16);
        const ty = Math.floor(y / 16);
        const local = wallTopRow[ty * map.w + tx] * 16 + (y % 16);
        const total = wallHeight(tx, ty);
        if (local < 2) c = rgb(local === 0 ? '#4a3020' : '#7a5236');
        else if (local < 4) c = rgb('#5e3e28');
        else if (local >= total - 2) c = rgb('#3e2818');
        else if (local >= total - 9) {
          c = rgb(x % 8 === 0 ? '#6e4a2e' : local === total - 9 ? '#b8855a' : '#94643e');
        } else {
          // M7: the room's wallpaper (or a patterned map.wallStyle); otherwise the old stripe
          const ws = (rooms && roomWall(rooms[wallRoom[ty * map.w + tx]])) || wall;
          if (ws.pattern && ws.pattern !== 'stripe') c = rgb(wallPaper(ws, x, local));
          else {
            c = rgb(x % 6 < 3 ? ws.paper : ws.stripe);
            if ((x + local) % 12 === 0 && (local % 12) < 2 && x % 6 === 1) c = rgb(ws.dot);
          }
          if (local < 7) c = mix(c, -0.12 + (local - 4) * 0.03);
        }
      } else if (t === T.CAVE_FLOOR) {
        c = caveFloor(x, y, at, distWall[i], tier);
      } else if (t === T.CAVE_WALL || t === T.CLIFF) {
        c = rockWall(x, y, at, t, tier, pal);
      } else {
        c = rgb(P.void);
      }

      // Interior floor shading and wall-top trim
      if (isFloor(t)) {
        for (let k = 1; k <= 3; k++) {
          if (at(x, y - k) === T.WALL) {
            c = mix(c, -0.3 + (k - 1) * 0.09);
            break;
          }
        }
        const trim = trimFor(at, x, y);
        if (trim) c = rgb(trim);
      }

      d[i * 4] = c[0];
      d[i * 4 + 1] = c[1];
      d[i * 4 + 2] = c[2];
      d[i * 4 + 3] = 255;
    }
  }

  drawDetail(d, W, H, terr, { distW, distL, distG, wet }, pal);
  return { W, H, data: d, terr, distW };
}

export function renderGround(map, season = 'spring') {
  const pal = GROUND[season] || GROUND.spring;
  const { W, H, data, terr, distW } = paintGround(map, season);
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  img.data.set(data);
  ctx.putImageData(img, 0, 0);
  for (const decal of map.decals) drawDecal(ctx, decal, season, pal);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.VOID : terr[y * W + x]);
  const waterFrames = bakeWaterFrames(W, H, terr, at, distW);
  return { canvas, waterFrames };
}

// ------------------------------------------------------------------ clustered ground detail
// Glyphs: [dx, dy, shade] with shade 0 dark, 1 mid, 2 light (the season's tuft ramp). One pixel scale throughout.
const BLADE = [[1, 0, 2], [3, 1, 2], [1, 1, 2], [0, 2, 1], [1, 2, 1], [2, 2, 1], [3, 2, 2], [4, 2, 1], [0, 3, 0], [1, 3, 0], [2, 3, 0], [3, 3, 0], [4, 3, 0]];
const SPROUT = [[0, 0, 1], [2, 0, 2], [0, 1, 1], [1, 1, 0], [2, 1, 2], [0, 2, 0], [1, 2, 0], [2, 2, 0]];
const TWIN = [[1, 0, 2], [1, 1, 2], [0, 2, 0], [1, 2, 0], [2, 2, 0]];
const TALL = [[2, 0, 2], [2, 1, 2], [5, 1, 2], [5, 2, 2], [0, 2, 2], [0, 3, 2], [2, 2, 1], [2, 3, 1], [3, 3, 1], [5, 3, 1], [0, 4, 1], [1, 4, 1], [2, 4, 0], [3, 4, 1], [4, 4, 1], [5, 4, 0], [1, 5, 0], [2, 5, 0], [3, 5, 0], [4, 5, 0]];
const BLADE_EDGE = [0, 2, 4, 1, 3, 0, 2, 5]; // px each two-pixel column of a patch edge is pushed, so it reads as blade tips
// Turf tussocks [dx, dy, light?]: bright upright blades on a darker foot, both only a step away from the grass around
const TURF = [
  [[3, 0, 1], [3, 1, 1], [3, 2, 1], [3, 3, 1], [1, 1, 1], [1, 2, 1], [1, 3, 1], [5, 1, 1], [5, 2, 1], [5, 3, 1], [2, 3, 0], [4, 3, 0], [1, 4, 0], [2, 4, 0], [3, 4, 0], [4, 4, 0], [5, 4, 0]],
  [[1, 0, 1], [1, 1, 1], [1, 2, 1], [3, 1, 1], [3, 2, 1], [2, 2, 0], [0, 3, 0], [1, 3, 0], [2, 3, 0], [3, 3, 0], [4, 3, 0]],
  [[0, 1, 1], [0, 2, 1], [2, 0, 1], [2, 1, 1], [2, 2, 1], [4, 1, 1], [4, 2, 1], [6, 0, 1], [6, 1, 1], [6, 2, 1], [1, 2, 0], [3, 2, 0], [5, 2, 0], [0, 3, 0], [1, 3, 0], [2, 3, 0], [3, 3, 0], [4, 3, 0], [5, 3, 0], [6, 3, 0]],
];
const CLOVER = [[1, 0, 2], [2, 0, 2], [1, 1, 2], [2, 1, 1], [0, 2, 2], [0, 3, 1], [1, 2, 1], [1, 3, 1], [2, 2, 1], [3, 2, 2], [3, 3, 1], [2, 3, 1], [1, 4, 0], [2, 4, 0]];
const SPOTS = [[0, 0], [-6, 3], [6, 2], [-3, -5], [4, -5], [-8, -2], [8, -3]];

/**
 * Detail in deliberate small clusters (jittered grid, fixed density): grass tufts, pebbles on earth, shells on dry
 * sand, ripple marks on the tidal flats and light glints on open water. Writes straight into the RGBA buffer; a glyph
 * is drawn whole or not at all, and only where every pixel of it sits well inside its own ground.
 */
function drawDetail(d, W, H, terr, f, pal) {
  const put = (x, y, c) => {
    const i = (y * W + x) * 4;
    d[i] = c[0];
    d[i + 1] = c[1];
    d[i + 2] = c[2];
  };
  const cur = (x, y) => {
    const i = (y * W + x) * 4;
    return [d[i], d[i + 1], d[i + 2]];
  };
  const fits = (glyph, x, y, ok) => glyph.every(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && ok((y + dy) * W + x + dx));

  // grass tufts
  let anyGrass = false;
  for (let i = 0; i < terr.length && !anyGrass; i += 7) if (isGrass(terr[i])) anyGrass = true;
  if (anyGrass) {
    const inner = bfs(W, H, (i) => isGrass(terr[i]), (i) => !isGrass(terr[i]), 4);
    const ok = (i) => isGrass(terr[i]) && inner[i] >= 3;
    const tuft = pal.tuft.map(rgb);
    const scale = pal.snow ? 0.5 : 1;
    // turf: tussocks, thick in some places and sparse in others so the eye gets calm ground too
    for (const { x, y, h } of clusterCentres(W, H, 9, 0.9, 851)) {
      if (!isGrass(terr[y * W + x])) continue;
      const thick = valueNoise(x, y, 46, 853) * 0.7 + valueNoise(x, y, 18, 854) * 0.3;
      if (hash2(x, y, 852) > (thick > 0.5 ? 0.92 : thick > 0.38 ? 0.55 : 0.2) * scale) continue;
      const glyph = TURF[Math.floor(h * TURF.length)];
      if (!fits(glyph, x, y, ok)) continue;
      const base = cur(x, y);
      const dark = mix(base, pal.snow ? -0.08 : -0.17);
      const light = mix(base, 0.17);
      for (const [dx, dy, l] of glyph) put(x + dx, y + dy, l ? light : dark);
    }
    // clover: a few leafy mats, five or six plants close together
    if (!pal.snow) {
      for (const { x, y, h } of clusterCentres(W, H, 58, 0.5, 855)) {
        const n = 4 + Math.floor(h * 3);
        for (let k = 0; k < n; k++) {
          const gx = x + (k % 3) * 6 - 6 + (k > 2 ? 3 : 0);
          const gy = y + Math.floor(k / 3) * 6 + (k % 2);
          if (fits(CLOVER, gx, gy, ok)) for (const [dx, dy, s] of CLOVER) put(gx + dx, gy + dy, tuft[s]);
        }
      }
    }
    for (const { x, y, h } of clusterCentres(W, H, 20, 0.74 * scale, 801)) {
      const t = terr[y * W + x];
      if (!isGrass(t)) continue;
      if (t !== T.DEEP_GRASS && h > 0.78) continue; // open grass: fewer clusters than the meadow
      const n = 3 + Math.floor(hash2(x, y, 803) * 3);
      const start = Math.floor(hash2(x, y, 805) * SPOTS.length);
      for (let k = 0; k < n; k++) {
        const [sx, sy] = SPOTS[(start + k) % SPOTS.length];
        const gx = x + sx + Math.floor(hash2(x + k, y, 807) * 3) - 1;
        const gy = y + sy + Math.floor(hash2(x, y + k, 809) * 3) - 1;
        const big = t === T.DEEP_GRASS ? 0.6 : 0.42;
        const glyph = k === 0 && h < big ? (start % 2 ? TALL : BLADE) : (k + start) % 2 ? SPROUT : TWIN;
        if (!fits(glyph, gx, gy, ok)) continue;
        for (const [dx, dy, s] of glyph) put(gx + dx, gy + dy, tuft[s]);
      }
    }
  }

  if (!pal.snow && f.distG) {
    const okDirt = (i) => terr[i] === T.DIRT && f.distG[i] >= 3;
    // grain: little sets of three darker pits, so earth reads as earth without speckle
    const GRAIN = [[0, 0], [3, 1], [1, 3]];
    for (const { x, y, h } of clusterCentres(W, H, 16, 0.4, 811)) {
      const g = h < 0.5 ? GRAIN : GRAIN.map(([a, b]) => [3 - a, b]);
      if (!fits(g, x, y, okDirt)) continue;
      for (const [dx, dy] of g) put(x + dx, y + dy, mix(cur(x + dx, y + dy), -0.12));
    }
    // pebbles on paths and yards, clear of the verge
    const PEB = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]];
    for (const { x, y, h } of clusterCentres(W, H, 30, 0.3, 821)) {
      const n = 2 + (h < 0.4 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const [sx, sy] = [[0, 0], [4, 2], [-3, 3]][k];
        const px = x + sx;
        const py = y + sy;
        if (!fits(PEB, px, py, okDirt)) continue;
        const shadow = mix(cur(px, py + 2), -0.18);
        put(px, py, rgb('#e2d6c2'));
        put(px + 1, py, rgb('#cbbca6'));
        put(px, py + 1, rgb('#ab9b84'));
        put(px + 1, py + 1, rgb('#9c8c76'));
        put(px, py + 2, shadow);
        put(px + 1, py + 2, shadow);
      }
    }
    // shells on dry sand
    const okSand = (i) => terr[i] === T.SAND && f.distL[i] > 5 && !(f.wet && f.wet[i]) && f.distG[i] >= 3;
    const SHELL = [[0, 0], [1, 0], [0, 1], [1, 1]];
    for (const { x, y, h } of clusterCentres(W, H, 34, 0.22, 841)) {
      for (let k = 0; k < 2; k++) {
        const px = x + k * 5;
        const py = y + (k ? Math.floor(h * 4) - 1 : 0);
        if (!fits(SHELL, px, py, okSand)) continue;
        put(px, py, rgb(k ? '#f6d8cc' : '#fbf4e6'));
        put(px + 1, py, rgb('#efe2cc'));
        put(px, py + 1, mix(cur(px, py + 1), -0.16));
        put(px + 1, py + 1, mix(cur(px + 1, py + 1), -0.16));
      }
    }
  }

  // ripple marks on the tidal flats: short parallel dashes in little sets
  if (f.wet) {
    const okWet = (i) => f.wet[i] === 1 && terr[i] === T.SAND;
    for (const { x, y, h } of clusterCentres(W, H, 18, 0.55, 861)) {
      const rows = 2 + (h < 0.5 ? 1 : 0);
      for (let r = 0; r < rows; r++) {
        const len = 4 + ((r + Math.floor(h * 3)) % 3);
        const px = x - 2 + [0, 2, -1][r];
        const py = y + r * 3;
        const dash = Array.from({ length: len }, (_, k) => [k, 0]);
        if (!fits(dash, px, py, okWet)) continue;
        for (let k = 0; k < len; k++) put(px + k, py, mix(cur(px + k, py), 0.12));
      }
    }
  }

  // still light glints on open water (the animated frames add moving ones)
  const okDeep = (i) => terr[i] === T.WATER && f.distW[i] >= 5;
  for (const { x, y, h } of clusterCentres(W, H, 30, 0.3, 881)) {
    const dashes = [[0, 0, 4], [3, 2, 2]];
    if (h < 0.4) dashes.push([-2, 4, 3]);
    for (const [sx, sy, len] of dashes) {
      const seg = Array.from({ length: len }, (_, k) => [k, 0]);
      if (!fits(seg, x + sx, y + sy, okDeep)) continue;
      for (let k = 0; k < len; k++) put(x + sx + k, y + sy, mix(cur(x + sx + k, y + sy), 0.14));
    }
  }
}

// ------------------------------------------------------------------ M7 wallpaper, flooring, greenhouse beds
/** Wallpaper colour at a wall pixel. ws = { paper, stripe, dot, pattern }; local = px down from the wall top. */
export function wallPaper(ws, x, local) {
  const { paper, stripe, dot } = ws;
  switch (ws.pattern) {
    case 'dots':
      if (x % 6 === 3 && local % 6 === 3) return dot;
      if ((x + 3) % 6 === 0 && (local + 3) % 6 === 0) return stripe;
      return paper;
    case 'diamond': {
      const a = (x + local) % 8;
      const b = (((x - local) % 8) + 8) % 8;
      if (a === 4 && b === 4) return dot;
      return a === 0 || b === 0 ? stripe : paper;
    }
    case 'check':
      return ((x >> 2) + (local >> 2)) % 2 ? stripe : paper;
    case 'floral': {
      const gx = x % 8;
      const gy = (local + (Math.floor(x / 8) % 2) * 4) % 8;
      if (gx === 4 && gy === 4) return stripe;
      if (Math.abs(gx - 4) + Math.abs(gy - 4) === 1) return dot;
      if (gx === 6 && gy === 6) return stripe;
      return paper;
    }
    case 'panel':
      if (x % 8 === 0) return stripe;
      if (x % 8 === 1) return dot;
      if (local % 16 === 8) return stripe;
      return paper;
    case 'brick': {
      const row = Math.floor(local / 4);
      const off = row % 2 ? 4 : 0;
      if (local % 4 === 3 || (x + off) % 8 === 7) return dot;
      return (((x + off) >> 3) + row) % 3 === 0 ? stripe : paper;
    }
    case 'glass':
      if (x % 8 === 0 || local % 12 === 0) return '#f4f4ee';
      return (x + local) % 14 < 2 ? dot : local % 12 > 8 ? stripe : paper;
    case 'plain':
    default:
      return hash2(x, local, 71) < 0.04 ? stripe : paper;
  }
}

const PINE_F = ['#d8b478', '#e0bc80', '#cca86c', '#e8c890'];
const WALNUT_F = ['#6e4a2e', '#7a5434', '#64422a', '#83593a'];
const CARPET = { carpet_red: ['#9a3a3a', '#a84444', '#8e3434', '#e8c050'], carpet_blue: ['#3a5688', '#44609a', '#34507e', '#e8e2d6'] };

/** Floor colour (rgb array) at a pixel for a FLOORS style; r = the room (for carpet borders). */
export function floorColour(style, x, y, r) {
  const planks = (ramp, seam) => {
    const row = Math.floor(y / 4);
    const off = Math.floor(hash2(row, 0, 61) * 24);
    if (y % 4 === 0 || (x + off) % 24 === 0) return rgb(seam);
    let c = rgb(ramp[Math.floor(hash2(Math.floor((x + off) / 24), row, 62) * ramp.length)]);
    if (valueNoise(x * 0.35, y * 2.5, 3, 63) > 0.72) c = mix(c, -0.07);
    if (y % 4 === 1) c = mix(c, 0.08);
    return c;
  };
  switch (style) {
    case 'pine': return planks(PINE_F, '#a8844e');
    case 'walnut': return planks(WALNUT_F, '#3e2818');
    case 'herringbone': {
      const bx = Math.floor(x / 8);
      const lx = x % 8;
      const ly = (y + (bx % 2 ? 4 : 0)) % 8;
      const seam = bx % 2 ? (lx + ly) % 8 === 0 : (lx - ly + 8) % 8 === 0;
      if (lx === 0 || seam) return rgb('#7a4f30');
      const k = Math.floor(hash2(bx, Math.floor((y + (bx % 2 ? 4 : 0)) / 8), 64) * WOOD.length);
      return lx === 1 ? mix(rgb(WOOD[k]), 0.08) : rgb(WOOD[k]);
    }
    case 'tile_check': {
      const lx = x % 8;
      const ly = y % 8;
      if (lx === 0 || ly === 0) return rgb('#8a8478');
      const odd = (Math.floor(x / 8) + Math.floor(y / 8)) % 2;
      const c = rgb(odd ? '#3a3a44' : '#ece6da');
      return lx === 1 || ly === 1 ? mix(c, 0.12) : c;
    }
    case 'tile_terracotta': {
      const lx = x % 8;
      const ly = y % 8;
      if (lx === 0 || ly === 0) return rgb('#e0c8a8');
      const c = rgb(['#c0603a', '#b8583a', '#c86a44', '#b46040'][Math.floor(hash2(Math.floor(x / 8), Math.floor(y / 8), 65) * 4)]);
      return lx === 1 || ly === 1 ? mix(c, 0.1) : ly === 7 || lx === 7 ? mix(c, -0.08) : c;
    }
    case 'stone': {
      const v = voronoi(x, y, 10, 211);
      return v.edge < 1.2 ? rgb('#76706a') : mix(rgb(FLAG[Math.floor(v.id * FLAG.length)]), v.dy < -3 ? 0.1 : 0);
    }
    case 'carpet_red':
    case 'carpet_blue': {
      const C = CARPET[style];
      const ex = Math.min(x - r.x * 16, (r.x + r.w) * 16 - 1 - x);
      const ey = Math.min(y - r.y * 16, (r.y + r.h) * 16 - 1 - y);
      const e = Math.min(ex, ey);
      if (e === 3) return rgb(C[3]);
      if (e < 3) return mix(rgb(C[2]), -0.1);
      const n = valueNoise(x, y, 2, 66);
      return rgb(n > 0.66 ? C[1] : n < 0.3 ? C[2] : C[0]);
    }
    case 'straw': {
      const cell = ((x >> 2) + (y >> 2)) % 2;
      const k = cell ? y % 4 : x % 4;
      return rgb(k === 0 ? '#b89a5a' : k === 1 ? '#e8d498' : (x + y) % 7 === 0 ? '#c4a868' : '#d8c080');
    }
    case 'oak':
    default:
      return planks(WOOD, '#7a4f30');
  }
}

/** Timber edging colour for a greenhouse soil pixel within 2 px of a non-soil tile, else null. */
function bedEdge(map, x, y) {
  const tx = Math.floor(x / 16);
  const ty = Math.floor(y / 16);
  const lx = x % 16;
  const ly = y % 16;
  const out = (dx, dy) => map.groundAt(tx + dx, ty + dy) !== T.DIRT;
  if (ly < 2 && out(0, -1)) return ly === 0 ? '#c49a62' : '#8a5e3a';
  if (ly > 13 && out(0, 1)) return ly === 15 ? '#5e3d24' : '#8a5e3a';
  if (lx < 2 && out(-1, 0)) return lx === 0 ? '#c49a62' : '#8a5e3a';
  if (lx > 13 && out(1, 0)) return lx === 15 ? '#5e3d24' : '#8a5e3a';
  return null;
}

// ------------------------------------------------------------------ M5 caves and cliffs
function caveFloor(x, y, at, dWall, tier) {
  const p = CAVE[tier];
  const n = fbm(x, y, 22, 401 + tier);
  const dither = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * 0.22;
  let c = rgb(ramp(p.floor, Math.min(0.999, Math.max(0, n + dither))));
  const h = hash2(x, y, 403);
  if (h < 0.05) c = mix(c, -0.16);
  else if (h > (tier === 1 ? 0.994 : 0.985)) c = rgb(p.fleck);
  // pebbles
  const v = voronoi(x, y, 9, 405 + tier);
  if (v.id < 0.12 && v.edge > 2.6) c = mix(c, v.dy < -1 ? 0.12 : -0.05);
  if (tier === 1 && valueNoise(x, y, 20, 407) > 0.8) c = mix(c, 0.07); // a faint glaze of ice
  if (tier === 2) {
    // sparse glowing fissures: crack lines only inside a few warm patches
    const w = voronoi(x, y, 13, 409);
    const zone = valueNoise(x, y, 46, 410);
    if (w.edge < 0.75 && zone > 0.68) c = rgb(zone > 0.8 && hash2(x, y, 411) < 0.5 ? '#f6a040' : p.accent);
    else if (w.edge < 1.6 && zone > 0.68) c = mix(c, -0.25);
  }
  // shadow under a wall face, ambient occlusion near walls
  for (let k = 1; k <= 4; k++) {
    if (at(x, y - k) === T.CAVE_WALL) {
      c = mix(c, -0.42 + (k - 1) * 0.09);
      return c;
    }
  }
  if (dWall <= 3) c = mix(c, -0.18 + (dWall - 1) * 0.06);
  return c;
}

function rockWall(x, y, at, t, tier, pal) {
  const cliff = t === T.CLIFF;
  const p = cliff ? CLIFF : CAVE[tier];
  const isOpen = (u) => u !== t && u !== T.VOID && !(cliff ? false : u === T.CLIFF);
  // distance down to open ground: a face is shown on the FACE_H px of rock just above it
  const faceH = cliff ? CLIFF_FACE_H : FACE_H;
  let k = 0;
  for (let j = 1; j <= faceH; j++) {
    const u = at(x, y + j);
    if (isOpen(u)) {
      k = j;
      break;
    }
    if (u === T.VOID) break;
  }
  if (k) {
    const local = faceH - k; // 0 at the top of the face, faceH-1 at the foot
    const strata = Math.floor((y + Math.round((valueNoise(x, 0, 11, 421 + tier) - 0.5) * 6)) / 4);
    let idx = local < 2 ? 4 : local > faceH - 3 ? 0 : 1 + Math.floor(hash2(strata, Math.floor(x / 7), 423) * 3);
    let c = rgb(p.face[idx]);
    if (local >= 2 && (y + Math.round(valueNoise(x, 0, 9, 425) * 4)) % 4 === 0) c = mix(c, -0.18); // strata lines
    if (local >= 2 && hash2(Math.floor(x / 5), strata, 427) < 0.08 && x % 5 === 0) c = mix(c, -0.3); // cracks
    if (local >= 2 && local < faceH - 2 && valueNoise(x, y, 4, 429) > 0.7) c = mix(c, 0.08);
    if (!cliff && tier === 1 && local >= faceH - 4 && hash2(x, 0, 431) < 0.18) c = rgb(local >= faceH - 2 ? p.accent : p.fleck); // icicles
    if (!cliff && tier === 2 && local > 3 && local < faceH - 3 && hash2(x, Math.floor((y - local) / 16), 433) < 0.035) c = rgb(local % 3 ? p.accent : '#f6a040'); // thin glowing seams
    if (cliff && local > faceH - 5 && local < faceH - 2 && hash2(x, y, 437) < 0.12) c = rgb(CLIFF.moss[1]); // grass at the foot
    if (cliff && local < 2 && pal.snow) c = rgb('#eef4fa');
    if (cliff && local === 2 && hash2(x, y, 435) < 0.35) c = rgb(CLIFF.moss[0]); // moss hanging over the lip
    return c;
  }
  // the top of the rock mass
  let edge = 99;
  for (let j = 1; j <= 3; j++) if (isOpen(at(x - j, y)) || isOpen(at(x + j, y)) || isOpen(at(x, y - j))) { edge = j; break; }
  if (cliff) {
    // weathered rock seen from above: big slabs with soft cracks, scree, and some heather and moss
    // (clean: large slabs, soft tone patches, moss and snow in tidy drifts; no per-pixel speckle)
    const n = valueNoise(x, y, 40, 441) * 0.7 + valueNoise(x, y, 16, 442) * 0.3;
    let c = rgb(CLIFF.top[n < 0.36 ? 1 : n > 0.66 ? 3 : 2]);
    const v = voronoi(x, y, 15, 443);
    if (v.edge < 1.2 && valueNoise(x, y, 9, 444) > 0.35) c = mix(c, -0.2);
    else if (v.dy < -3.5) c = mix(c, 0.09);
    else if (v.dy > 4) c = mix(c, -0.08);
    const g = valueNoise(x, y, 18, 445) * 0.8 + valueNoise(x, y, 8, 446) * 0.2 - 0.05; // small moss cushions
    if (pal.snow) {
      // winter: the tops lie mostly under snow, with rock showing through in a few clean patches
      const s = valueNoise(x, y, 32, 449) * 0.75 + valueNoise(x, y, 12, 450) * 0.25;
      if (s > 0.34) c = rgb(s < 0.37 ? '#d6e2ee' : '#f2f7fb');
    } else if (g > 0.66 && valueNoise(x, y, 72, 447) > 0.56) c = rgb(CLIFF.moss[g > 0.73 ? 1 : 0]); // in a few mossy stretches
    if (edge <= 2) c = mix(c, edge === 1 ? 0.22 : 0.1);
    return c;
  }
  let c = rgb(p.top[Math.floor(Math.min(0.999, fbm(x, y, 12, 461 + tier)) * p.top.length)]);
  if (hash2(x, y, 463) < 0.03) c = mix(c, 0.12);
  if (edge === 1) c = rgb(p.lip);
  else if (edge === 2) c = mix(rgb(p.lip), -0.35);
  return c;
}

/** Natural look: stone tiles that cross water (water at both ends of their stone run, across or along) are a ford. */
function fordTiles(map) {
  const out = new Uint8Array(map.w * map.h);
  if (map.indoor) return out;
  const g = (x, y) => map.groundAt(x, y);
  // what lies past the end of the stone run: 2 water, 1 a sandy bank, 0 anything else
  const end = (x, y, dx, dy) => {
    for (let n = 1; n <= 3; n++) {
      const u = g(x + dx * n, y + dy * n);
      if (u === T.WATER) return 2;
      if (u === T.SAND) return 1;
      if (u !== T.STONE) return 0;
    }
    return 0;
  };
  const crosses = (a, b) => a && b && (a === 2 || b === 2);
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (g(x, y) !== T.STONE) continue;
      if (crosses(end(x, y, -1, 0), end(x, y, 1, 0)) || crosses(end(x, y, 0, -1), end(x, y, 0, 1))) out[y * map.w + x] = 1;
    }
  }
  return out;
}

/** Stepping stones: rounded, sunlit-topped stones with shallow water in the gaps between them. */
function fordColour(x, y, season, pal, map) {
  const v = voronoi(x, y, 9, 521);
  const tx = Math.floor(x / 16);
  const ty = Math.floor(y / 16);
  const lx = x % 16;
  const wetSide = (lx < 2 && map.groundAt(tx - 1, ty) === T.WATER) || (lx > 13 && map.groundAt(tx + 1, ty) === T.WATER);
  if (v.edge < 2.6 || wetSide) {
    const c = rgb(v.edge < 1.2 ? '#3f7fb8' : '#5c9fd2');
    return season === 'winter' ? mix(c, 0.25) : c;
  }
  let c = rgb(['#9a948c', '#a8a198', '#8e8880', '#b2aba0'][Math.floor(v.id * 4)]);
  if (v.dy < -1.8 && v.dx < 2) c = mix(c, 0.2); // sunlit top
  else if (v.dy > 1.6) c = mix(c, -0.18); // wet underside
  if (valueNoise(x, y, 8, 525) > 0.8) c = rgb(pal.grassDark); // moss
  if (pal.snow && v.dy < -1) c = rgb('#eef4fa');
  return c;
}

function trimFor(at, x, y) {
  const shades = ['#2e2018', '#5a3e2c', '#7a5640'];
  for (let k = 1; k <= 3; k++) {
    if (at(x - k, y) === T.VOID || at(x + k, y) === T.VOID || at(x, y + k) === T.VOID) return shades[k - 1];
  }
  return null;
}

/** Multi-source BFS distance (4-neighbour, capped). */
function bfs(W, H, inside, isSource, cap) {
  const dist = new Uint8Array(W * H).fill(255);
  const q = new Int32Array(W * H);
  let head = 0;
  let tail = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!inside(i)) continue;
      if ((x > 0 && isSource(i - 1)) || (x < W - 1 && isSource(i + 1)) || (y > 0 && isSource(i - W)) || (y < H - 1 && isSource(i + W))) {
        dist[i] = 1;
        q[tail++] = i;
      }
    }
  }
  while (head < tail) {
    const i = q[head++];
    const nd = dist[i] + 1;
    if (nd > cap) continue;
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j < 0 || j >= W * H || dist[j] !== 255 || !inside(j)) continue;
      dist[j] = nd;
      q[tail++] = j;
    }
  }
  return dist;
}

function waterColour(x, y, at, depth, season) {
  const a1 = at(x, y - 1);
  const a2 = at(x, y - 2);
  const a3 = at(x, y - 3);
  if (isLandForWater(a1)) return rgb(season === 'winter' ? '#8a7666' : '#7d5f3e');
  if (isLandForWater(a2)) return rgb(season === 'winter' ? '#6a5848' : '#5e4630');
  if (a1 === T.BRIDGE || a2 === T.BRIDGE || a3 === T.BRIDGE) return rgb('#2c5b92');
  if (isLandForWater(a3)) return rgb('#33689f');
  // clean depth bands from a round distance field; open water gets only large, soft, low-contrast patches
  let c;
  if (depth <= 1.5) c = rgb('#86c6ec');
  else if (depth <= 3.5) c = rgb('#66afe0');
  else if (depth <= 7) c = rgb('#5299d4');
  else c = rgb(valueNoise(x, y, 96, 77) * 0.8 + valueNoise(x, y, 40, 78) * 0.2 > 0.64 ? '#4689cb' : '#4a8fd0');
  if (season === 'winter') c = mix(c, 0.25);
  return c;
}

function bridgeColour(map, x, y) {
  const tx = Math.floor(x / 16);
  const ty = Math.floor(y / 16);
  const lx = x % 16;
  const ly = y % 16;
  const waterAbove = map.groundAt(tx, ty - 1) === T.WATER;
  const waterBelow = map.groundAt(tx, ty + 1) === T.WATER;
  const horizontalTravel = waterAbove || waterBelow;
  if (horizontalTravel) {
    if (waterAbove && ly < 3) return rgb(ly === 0 ? '#4a3020' : ly === 1 ? '#a87444' : '#6e4a2e');
    if (waterBelow && ly > 13) return rgb(ly === 15 ? '#3e2818' : '#5e3d24');
    if (lx % 4 === 0) return rgb('#5e3d24');
    let c = rgb(WOOD[Math.floor(hash2(Math.floor(x / 4), ty, 71) * WOOD.length)]);
    if ((ly === 4 || ly === 11) && lx % 4 === 2) c = rgb('#4a3020');
    if (lx % 4 === 1) c = mix(c, 0.1);
    return c;
  }
  const waterLeft = map.groundAt(tx - 1, ty) === T.WATER;
  const waterRight = map.groundAt(tx + 1, ty) === T.WATER;
  if ((waterLeft && lx < 2) || (waterRight && lx > 13)) return rgb('#4a3020');
  if (ly % 4 === 0) return rgb('#5e3d24');
  let c = rgb(WOOD[Math.floor(hash2(tx, Math.floor(y / 4), 72) * WOOD.length)]);
  if (ly % 4 === 1) c = mix(c, 0.1);
  return c;
}

function dot(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

function drawDecal(ctx, dc, season, pal) {
  const x = dc.x * 16;
  const y = dc.y * 16;
  const v = dc.variant || 0;
  const r = (n) => hash2(dc.x, dc.y, n);
  switch (dc.kind) {
    case 'flower': {
      if (season === 'winter') return;
      if (season === 'fall') {
        // fallen leaves instead of flowers
        const cols = ['#c9533e', '#e0843a', '#e8b84a', '#9a4a2a'];
        for (let n = 0; n < 5; n++) dot(ctx, x + 2 + Math.floor(r(n) * 12), y + 2 + Math.floor(r(n + 9) * 12), cols[n % 4], 2, 1);
        return;
      }
      const cols = pal.flowers;
      const count = 2 + (v % 2);
      for (let n = 0; n < count; n++) {
        const fx = x + 3 + Math.floor(r(n) * 9);
        const fy = y + 3 + Math.floor(r(n + 5) * 9);
        const c = cols[Math.floor(r(n + 11) * cols.length)];
        dot(ctx, fx + 1, fy + 2, pal.grassDeep, 1, 2); // stem
        dot(ctx, fx + 1, fy, c);
        dot(ctx, fx, fy + 1, c);
        dot(ctx, fx + 2, fy + 1, c);
        dot(ctx, fx + 1, fy + 2, c);
        dot(ctx, fx + 1, fy + 1, '#f6d860');
      }
      return;
    }
    case 'clover': {
      if (season === 'winter') return;
      for (let n = 0; n < 4; n++) {
        const fx = x + 2 + Math.floor(r(n) * 11);
        const fy = y + 2 + Math.floor(r(n + 3) * 11);
        dot(ctx, fx, fy, pal.grassDeep, 2, 1);
        dot(ctx, fx, fy + 1, pal.grassLight, 2, 1);
      }
      return;
    }
    case 'pebbles': {
      // a small, tidy group: one larger stone and two little ones beside it, lit from the top left
      const fx = x + 3 + Math.floor(r(0) * 7);
      const fy = y + 4 + Math.floor(r(3) * 6);
      const stone = (sx, sy, w) => {
        dot(ctx, sx, sy + 2, 'rgba(60,40,30,0.25)', w, 1); // contact shadow
        dot(ctx, sx, sy, '#a89c90', w, 2);
        dot(ctx, sx, sy, '#d2c8bc', w - 1, 1);
        dot(ctx, sx + w - 1, sy + 1, '#857a70');
      };
      stone(fx, fy, 3);
      stone(fx + 4, fy + 2, 2);
      if (v % 2 === 0) stone(fx - 2, fy + 3, 2);
      return;
    }
    case 'lily': {
      if (season === 'winter') return;
      const fx = x + 3 + Math.floor(r(1) * 6);
      const fy = y + 4 + Math.floor(r(2) * 6);
      dot(ctx, fx + 1, fy, '#3f8a4a', 4, 1);
      dot(ctx, fx, fy + 1, '#4f9e52', 6, 2);
      dot(ctx, fx + 1, fy + 3, '#2f6e3e', 4, 1);
      dot(ctx, fx + 3, fy + 1, '#5fa8d8', 1, 1); // notch
      dot(ctx, fx + 1, fy + 1, '#74b860', 2, 1);
      if (v % 2 === 0 && season !== 'fall') {
        dot(ctx, fx + 3, fy - 1, '#f6b8cc', 2, 2);
        dot(ctx, fx + 3, fy - 1, '#fff0f4');
      }
      return;
    }
    case 'mushrooms': {
      if (season === 'winter') return;
      for (let n = 0; n < 2; n++) {
        const fx = x + 3 + Math.floor(r(n) * 9);
        const fy = y + 5 + Math.floor(r(n + 4) * 7);
        dot(ctx, fx + 1, fy + 2, '#efe2c6', 1, 2);
        dot(ctx, fx, fy, '#c9453c', 3, 2);
        dot(ctx, fx + 1, fy, '#f2e8d8');
      }
      return;
    }
    case 'rug': {
      const w = (dc.w || 3) * 16;
      const h = (dc.h || 2) * 16;
      const base = dc.color || '#a8423a';
      const bx = x + 2;
      const by = y + 2;
      dot(ctx, bx, by, '#3e2818', w - 4, h - 4);
      dot(ctx, bx + 1, by + 1, base, w - 6, h - 6);
      dot(ctx, bx + 3, by + 3, '#e8c878', w - 10, 1);
      dot(ctx, bx + 3, by + h - 8, '#e8c878', w - 10, 1);
      dot(ctx, bx + 3, by + 3, '#e8c878', 1, h - 10);
      dot(ctx, bx + w - 8, by + 3, '#e8c878', 1, h - 10);
      for (let yy = by + 6; yy < by + h - 9; yy += 4) {
        for (let xx = bx + 6; xx < bx + w - 9; xx += 4) dot(ctx, xx, yy, (xx + yy) % 8 === 0 ? '#e8c878' : '#7a2a28');
      }
      for (let xx = bx; xx < bx + w - 4; xx += 2) {
        dot(ctx, xx, by - 1, '#e8dcc0');
        dot(ctx, xx, by + h - 4, '#e8dcc0');
      }
      return;
    }
    case 'mat': {
      dot(ctx, x + 2, y + 4, '#5a3a26', 12, 9);
      dot(ctx, x + 3, y + 5, '#9a6a3a', 10, 7);
      for (let xx = x + 4; xx < x + 13; xx += 2) dot(ctx, xx, y + 6, '#b8864e', 1, 5);
      return;
    }
    case 'window': {
      // drawn on wall tiles
      const fx = x + 2;
      const fy = y + 3;
      dot(ctx, fx, fy, '#4a3020', 12, 12);
      dot(ctx, fx + 1, fy + 1, '#9fd3ea', 10, 10);
      dot(ctx, fx + 1, fy + 1, '#d8f1fb', 4, 3);
      dot(ctx, fx + 6, fy + 1, '#6e4a2e', 1, 10);
      dot(ctx, fx + 1, fy + 6, '#6e4a2e', 10, 1);
      dot(ctx, fx - 1, fy + 11, '#7a5236', 14, 2);
      dot(ctx, fx, fy - 1, dc.curtain || '#c9534f', 3, 10);
      dot(ctx, fx + 9, fy - 1, dc.curtain || '#c9534f', 3, 10);
      return;
    }
    case 'painting': {
      dot(ctx, x + 2, y + 3, '#8a5a2a', 12, 10);
      dot(ctx, x + 3, y + 4, '#9fd3ea', 10, 4);
      dot(ctx, x + 3, y + 8, '#5fa84a', 10, 4);
      dot(ctx, x + 9, y + 5, '#f3d35b', 2, 2);
      dot(ctx, x + 4, y + 6, '#3f7a3c', 3, 2);
      return;
    }
    default:
  }
}

function bakeWaterFrames(W, H, terr, at, distW) {
  let any = false;
  for (let i = 0; i < terr.length; i++) if (terr[i] === T.WATER) {
    any = true;
    break;
  }
  if (!any) return null;
  const frames = [];
  const glints = waterGlints(W, H, terr, distW);
  for (let f = 0; f < 4; f++) {
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (terr[i] !== T.WATER) continue;
        const a1 = at(x, y - 1);
        const a2 = at(x, y - 2);
        const bankFace = isLandForWater(a1) || isLandForWater(a2);
        if (bankFace) continue;
        let col = null;
        let alpha = 0;
        const belowBank = isLandForWater(at(x, y - 3)) && !isLandForWater(a2);
        if (distW[i] <= 1 || belowBank) {
          // a tidy foam line with a soft brighter swell travelling along it
          const on = (x + y + f * 5) % 20 < 7;
          col = [236, 248, 255];
          alpha = on ? 200 : 120;
        }
        if (!col) continue;
        d[i * 4] = col[0];
        d[i * 4 + 1] = col[1];
        d[i * 4 + 2] = col[2];
        d[i * 4 + 3] = alpha;
      }
    }
    // twinkles: a few small glints in loose clusters, each lit for two frames out of four
    for (const g of glints) {
      if ((g.phase + f) % 4 >= 2) continue;
      for (const [x, y] of g.px) {
        const i = y * W + x;
        d[i * 4] = 220;
        d[i * 4 + 1] = 242;
        d[i * 4 + 2] = 255;
        d[i * 4 + 3] = 190;
      }
    }
    ctx.putImageData(img, 0, 0);
    frames.push(c);
  }
  return frames;
}

/** Animated glint positions on open water: [{ phase, px: [[x, y], ...] }], clustered like the rest of the detail. */
function waterGlints(W, H, terr, distW) {
  const out = [];
  const deep = (x, y) => x >= 0 && y >= 0 && x < W && y < H && terr[y * W + x] === T.WATER && distW[y * W + x] >= 4;
  for (const { x, y, h } of clusterCentres(W, H, 26, 0.4, 901)) {
    const sets = [[[0, 0], [1, 0], [2, 0]], [[4, 2], [5, 2]], [[-3, 3], [-2, 3], [-1, 3]]];
    sets.forEach((s, k) => {
      const px = s.map(([dx, dy]) => [x + dx, y + dy]);
      if (px.every(([a, b]) => deep(a, b))) out.push({ phase: (Math.floor(h * 4) + k * 2 + (k > 1 ? 1 : 0)) % 4, px });
    });
  }
  return out;
}
