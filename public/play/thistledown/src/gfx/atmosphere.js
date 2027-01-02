// Weather particles and night lighting, drawn over the world in screen space.
//   const atmo = new Atmosphere();
//   atmo.update(dt, { weather, indoor, viewW, viewH, season });   // season is optional (wind leaf colours)
//   atmo.drawWeather(ctx, cam, w, h);                               // after the world, before the HUD
//   atmo.drawLighting(ctx, map, cam, w, h, darkness, time, extraLights); // after drawWeather
//   M5: map.dark (0..1) is a floor for the darkness (mines); extraLights = [{ x, y, r }] in world px (the player's
//   light underground). Mine maps (map.mine) use a warm near-black cave tint instead of the night blue.
// Weather: sunny | cloudy | rain | storm | wind | fog | snow. Nothing is drawn indoors except lighting.
// drawWeather applies its own sky tint for rain/storm/snow/fog, so don't also darken the world for weather.
// All buffers are allocated up front (or when the view size changes); frames allocate nothing.
import { makeCanvas } from './pixel.js';
import { valueNoise } from './noise.js';
import { BUILDINGS } from '../world/objects.js';
import { STORY_LIGHTS } from './storySprites.js';
import { HOME_LIGHTS, lampOn } from './homeSprites.js';

const MAX_DROPS = 240;
const MAX_FLAKES = 170;
const MAX_LEAVES = 40;
const STREAKS = 6;

const LEAF_COLORS = {
  spring: ['#f6c2d4', '#ee8fa8', '#8ccb63', '#fbe3ea'],
  summer: ['#62b257', '#4e9a45', '#8ccb63', '#3f9049'],
  fall: ['#e8862a', '#d6533e', '#f3c83a', '#b8642a'],
  winter: ['#ffffff', '#e6eef4', '#c9d6e4', '#ffffff'],
};

// multiply tints from day (white) to deep night (blue-violet), indexed by darkness * 32
const TINTS = [];
for (let k = 0; k <= 32; k++) {
  const t = k / 32;
  const r = Math.round(255 + (40 - 255) * t);
  const g = Math.round(255 + (42 - 255) * t);
  const b = Math.round(255 + (92 - 255) * t);
  TINTS.push(`rgb(${r},${g},${b})`);
}

// M5: cave tint (warm near-black) for mine floors, same 0..32 index
const CAVE_TINTS = [];
for (let k = 0; k <= 32; k++) {
  const t = k / 32;
  CAVE_TINTS.push(`rgb(${Math.round(255 + (34 - 255) * t)},${Math.round(255 + (26 - 255) * t)},${Math.round(255 + (30 - 255) * t)})`);
}

const SKY = {
  rain: 'rgba(40,62,96,0.16)',
  storm: 'rgba(26,34,64,0.28)',
  snow: 'rgba(214,226,244,0.10)',
  fog: 'rgba(214,220,232,0.20)',
  cloudy: 'rgba(60,70,96,0.06)',
};

// light kinds
const LAMP = 0;
const TORCH = 1;
const WINDOW = 2;
const FIRE = 3;
const LED = 4; // electric lamp: cool-white, only while obj.powered === true
const CRYSTAL = 5; // M5 cave crystal / daylight down a ladder shaft: cool, always on
const KILN = 6; // M5 smelting kiln: a fire while obj.working
const LANTERN = 7; // M6 Wayfinder Lantern: warm and strong, only while obj.lit; a wide halo reaches past the screen edge
const HOME_LAMP = 8; // M7 floor/table/garden lamps: warm, only while obj.on !== false, and they light rooms indoors
const LANTERN_HALO = 220; // px radius of the far halo (a lit lantern ~200 px off-screen still warms the edge)

let LIGHT = null; // warm white radial falloff (for the multiply mask)
let GLOW = null; // orange bloom (additive, on the world)
let LED_LIGHT = null; // cooler white falloff for LED lamps
let LED_GLOW = null;

function radial(size, stops) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function ensureSprites() {
  if (LIGHT) return;
  LIGHT = radial(128, [[0, 'rgba(255,236,196,1)'], [0.35, 'rgba(255,214,150,0.75)'], [0.7, 'rgba(240,170,110,0.25)'], [1, 'rgba(240,160,100,0)']]);
  GLOW = radial(64, [[0, 'rgba(255,200,110,0.9)'], [0.4, 'rgba(255,150,60,0.35)'], [1, 'rgba(255,120,40,0)']]);
  LED_LIGHT = radial(128, [[0, 'rgba(244,248,255,1)'], [0.35, 'rgba(226,236,250,0.78)'], [0.7, 'rgba(196,212,236,0.26)'], [1, 'rgba(190,206,232,0)']]);
  LED_GLOW = radial(64, [[0, 'rgba(236,244,255,0.9)'], [0.4, 'rgba(200,220,255,0.3)'], [1, 'rgba(180,200,255,0)']]);
}

/** Tileable noise texture → white/dark alpha blobs (fog banks, cloud shadows). */
function noiseTexture(w, h, scale, seed, color, lo, hi, maxA) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const [cr, cg, cb] = color;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // blend four shifted samples so the texture wraps seamlessly
      const fx = x / w;
      const fy = y / h;
      const n = (sx, sy) => valueNoise(sx, sy, scale, seed) * 0.65 + valueNoise(sx, sy, scale / 2.2, seed + 9) * 0.35;
      const v = n(x, y) * (1 - fx) * (1 - fy) + n(x + w, y) * fx * (1 - fy) + n(x, y + h) * (1 - fx) * fy + n(x + w, y + h) * fx * fy;
      const a = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
      const i = (y * w + x) * 4;
      img.data[i] = cr;
      img.data[i + 1] = cg;
      img.data[i + 2] = cb;
      img.data[i + 3] = Math.round(a * a * (3 - 2 * a) * maxA * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const FOG_LAYERS = [[0.9, 6, 0.5], [0.55, -4, 0.38]]; // [parallax, drift px/s, alpha]

const mod = (a, n) => ((a % n) + n) % n;

export class Atmosphere {
  constructor() {
    this.weather = 'sunny';
    this.indoor = false;
    this.season = 'spring';
    this.t = 0;
    this.w = 480;
    this.h = 270;
    // rain
    this.rx = new Float32Array(MAX_DROPS);
    this.ry = new Float32Array(MAX_DROPS);
    this.rvy = new Float32Array(MAX_DROPS);
    this.rlen = new Float32Array(MAX_DROPS);
    this.rty = new Float32Array(MAX_DROPS);
    this.rsplash = new Float32Array(MAX_DROPS);
    // snow
    this.sx = new Float32Array(MAX_FLAKES);
    this.sy = new Float32Array(MAX_FLAKES);
    this.svy = new Float32Array(MAX_FLAKES);
    this.sph = new Float32Array(MAX_FLAKES);
    this.ssz = new Uint8Array(MAX_FLAKES);
    // wind leaves
    this.lx = new Float32Array(MAX_LEAVES);
    this.ly = new Float32Array(MAX_LEAVES);
    this.lvx = new Float32Array(MAX_LEAVES);
    this.lph = new Float32Array(MAX_LEAVES);
    this.lc = new Uint8Array(MAX_LEAVES);
    // wind streaks
    this.wx = new Float32Array(STREAKS);
    this.wy = new Float32Array(STREAKS);
    this.wl = new Float32Array(STREAKS);
    this.flash = 0;
    this.nextFlash = 5;
    this.seeded = false;
    this.camX = null;
    this.camY = null;
    this.light = null;
    this.lctx = null;
    this.fogTex = null;
    this.cloudTex = null;
    this.lightCache = new WeakMap();
  }

  // ------------------------------------------------------------------ simulation
  seed() {
    const { w, h } = this;
    for (let i = 0; i < MAX_DROPS; i++) this.respawnDrop(i, Math.random() * h);
    for (let i = 0; i < MAX_FLAKES; i++) {
      this.sx[i] = Math.random() * w;
      this.sy[i] = Math.random() * h;
      this.svy[i] = 14 + Math.random() * 22;
      this.sph[i] = Math.random() * 6.28;
      this.ssz[i] = Math.random() < 0.3 ? 2 : 1;
    }
    for (let i = 0; i < MAX_LEAVES; i++) {
      this.lx[i] = Math.random() * w;
      this.ly[i] = Math.random() * h;
      this.lvx[i] = 60 + Math.random() * 70;
      this.lph[i] = Math.random() * 6.28;
      this.lc[i] = (Math.random() * 4) | 0;
    }
    for (let i = 0; i < STREAKS; i++) {
      this.wx[i] = Math.random() * w;
      this.wy[i] = Math.random() * h;
      this.wl[i] = 10 + Math.random() * 14;
    }
    this.seeded = true;
  }

  respawnDrop(i, y) {
    this.rx[i] = Math.random() * (this.w + 60) - 40;
    this.ry[i] = y;
    this.rvy[i] = 250 + Math.random() * 90;
    this.rlen[i] = 4 + ((Math.random() * 4) | 0);
    this.rty[i] = y + 20 + Math.random() * this.h;
    this.rsplash[i] = 0;
  }

  update(dt, { weather = 'sunny', indoor = false, viewW, viewH, season } = {}) {
    dt = Math.min(dt, 0.1);
    this.weather = weather;
    this.indoor = indoor;
    if (season) this.season = season;
    if (viewW && viewH && (viewW !== this.w || viewH !== this.h)) {
      this.w = viewW;
      this.h = viewH;
      this.seeded = false;
    }
    if (!this.seeded) this.seed();
    this.t += dt;
    if (indoor) return;
    const { w, h } = this;
    const wet = weather === 'rain' || weather === 'storm';
    if (wet) {
      const n = weather === 'storm' ? MAX_DROPS : 140;
      const vx = weather === 'storm' ? 80 : 35;
      for (let i = 0; i < n; i++) {
        if (this.rsplash[i] > 0) {
          this.rsplash[i] -= dt;
          if (this.rsplash[i] <= 0) this.respawnDrop(i, -10 - Math.random() * 40);
          continue;
        }
        this.ry[i] += this.rvy[i] * dt;
        this.rx[i] += vx * dt;
        if (this.ry[i] >= this.rty[i]) {
          this.ry[i] = this.rty[i];
          this.rsplash[i] = 0.14;
        }
      }
    }
    if (weather === 'storm') {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) {
        this.flash = 1;
        this.nextFlash = 5 + Math.random() * 10;
      }
    }
    this.flash = Math.max(0, this.flash - dt * 2.6);
    if (weather === 'snow') {
      for (let i = 0; i < MAX_FLAKES; i++) {
        this.sy[i] += this.svy[i] * dt;
        this.sx[i] += (Math.sin(this.t * 1.4 + this.sph[i]) * 10 + 6) * dt;
        if (this.sy[i] > h + 2) {
          this.sy[i] = -2;
          this.sx[i] = Math.random() * w;
        }
      }
    }
    if (weather === 'wind' || weather === 'storm') {
      for (let i = 0; i < MAX_LEAVES; i++) {
        this.lx[i] += this.lvx[i] * dt * (weather === 'storm' ? 1.6 : 1);
        this.ly[i] += Math.sin(this.t * 2.6 + this.lph[i]) * 24 * dt + 6 * dt;
        if (this.lx[i] > w + 8) {
          this.lx[i] = -8;
          this.ly[i] = Math.random() * h;
        }
      }
      for (let i = 0; i < STREAKS; i++) {
        this.wx[i] += 260 * dt;
        if (this.wx[i] > w + 30) {
          this.wx[i] = -30 - Math.random() * 120;
          this.wy[i] = Math.random() * h;
        }
      }
    }
  }

  /** Shift particles so they stay put in the world while the camera moves. */
  follow(cam) {
    if (this.camX === null || !cam) {
      this.camX = cam ? cam.x : 0;
      this.camY = cam ? cam.y : 0;
      return;
    }
    const dx = cam.x - this.camX;
    const dy = cam.y - this.camY;
    this.camX = cam.x;
    this.camY = cam.y;
    if (Math.abs(dx) > this.w / 2 || Math.abs(dy) > this.h / 2 || (dx === 0 && dy === 0)) return; // map change/teleport
    const W = this.w + 60;
    for (let i = 0; i < MAX_DROPS; i++) {
      this.rx[i] = mod(this.rx[i] - dx + 40, W) - 40;
      this.ry[i] -= dy;
      this.rty[i] -= dy;
    }
    for (let i = 0; i < MAX_FLAKES; i++) {
      this.sx[i] = mod(this.sx[i] - dx, this.w);
      this.sy[i] = mod(this.sy[i] - dy + 2, this.h + 4) - 2;
    }
    for (let i = 0; i < MAX_LEAVES; i++) {
      this.lx[i] = mod(this.lx[i] - dx + 8, this.w + 16) - 8;
      this.ly[i] = mod(this.ly[i] - dy + 8, this.h + 16) - 8;
    }
  }

  // ------------------------------------------------------------------ weather
  drawWeather(ctx, cam, w, h) {
    if (this.indoor) {
      this.camX = null;
      return;
    }
    this.follow(cam);
    const wx = this.weather;
    const cx = cam ? cam.x : 0;
    const cy = cam ? cam.y : 0;
    ctx.save();
    if (wx === 'cloudy' || wx === 'rain' || wx === 'storm') this.drawCloudShadows(ctx, cx, cy, w, h, wx === 'cloudy' ? 0.26 : 0.18);
    if (SKY[wx]) {
      ctx.fillStyle = SKY[wx];
      ctx.fillRect(0, 0, w, h);
    }
    if (wx === 'rain' || wx === 'storm') this.drawRain(ctx, wx === 'storm' ? MAX_DROPS : 140);
    if (wx === 'snow') this.drawSnow(ctx);
    if (wx === 'wind' || wx === 'storm') this.drawWind(ctx, wx === 'storm' ? 12 : MAX_LEAVES);
    if (wx === 'fog') this.drawFog(ctx, cx, cy, w, h);
    if (this.flash > 0) {
      const f = this.flash;
      const k = f > 0.78 ? f : f > 0.6 ? 0.15 : f > 0.45 ? f * 0.9 : f * 0.4; // double flicker
      ctx.globalAlpha = Math.min(0.6, k * 0.6);
      ctx.fillStyle = '#eef4ff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  drawCloudShadows(ctx, cx, cy, w, h, alpha) {
    if (!this.cloudTex) this.cloudTex = noiseTexture(256, 256, 48, 911, [24, 30, 48], 0.48, 0.72, 1);
    const S = 256;
    const ox = mod(Math.round(cx + this.t * 7), S);
    const oy = mod(Math.round(cy + this.t * 3), S);
    ctx.globalAlpha = alpha;
    for (let y = -oy; y < h; y += S) for (let x = -ox; x < w; x += S) ctx.drawImage(this.cloudTex, x, y);
    ctx.globalAlpha = 1;
  }

  drawRain(ctx, n) {
    ctx.fillStyle = '#a9c8e6';
    ctx.globalAlpha = 0.7;
    for (let i = 0; i < n; i++) {
      if (this.rsplash[i] > 0) continue;
      const x = Math.round(this.rx[i]);
      const y = Math.round(this.ry[i]);
      const l = this.rlen[i];
      const half = l >> 1;
      ctx.fillRect(x - 1, y - l, 1, half);
      ctx.fillRect(x, y - l + half, 1, l - half);
    }
    ctx.fillStyle = '#dcecff';
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < n; i++) {
      if (this.rsplash[i] <= 0) continue;
      const x = Math.round(this.rx[i]);
      const y = Math.round(this.ry[i]);
      if (this.rsplash[i] > 0.07) {
        ctx.fillRect(x, y - 1, 1, 1);
      } else {
        ctx.fillRect(x - 2, y, 1, 1);
        ctx.fillRect(x + 2, y, 1, 1);
        ctx.fillRect(x - 1, y - 1, 1, 1);
        ctx.fillRect(x + 1, y - 1, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawSnow(ctx) {
    for (let i = 0; i < MAX_FLAKES; i++) {
      const s = this.ssz[i];
      ctx.fillStyle = s === 2 ? '#ffffff' : i % 3 ? '#e6eef8' : '#cfdcec';
      ctx.fillRect(Math.round(this.sx[i]), Math.round(this.sy[i]), s, s);
    }
  }

  drawWind(ctx, n) {
    const cols = LEAF_COLORS[this.season] || LEAF_COLORS.spring;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < STREAKS; i++) ctx.fillRect(Math.round(this.wx[i]), Math.round(this.wy[i]), this.wl[i] | 0, 1);
    ctx.globalAlpha = 1;
    for (let i = 0; i < n; i++) {
      const x = Math.round(this.lx[i]);
      const y = Math.round(this.ly[i]);
      const spin = Math.sin(this.t * 7 + this.lph[i] * 3);
      ctx.fillStyle = cols[this.lc[i]];
      if (spin > 0.3) ctx.fillRect(x, y, 2, 1);
      else if (spin < -0.3) ctx.fillRect(x, y, 1, 2);
      else ctx.fillRect(x, y, 1, 1);
      if (spin > 0.6) {
        ctx.fillStyle = cols[(this.lc[i] + 1) & 3];
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  }

  drawFog(ctx, cx, cy, w, h) {
    if (!this.fogTex) this.fogTex = noiseTexture(256, 128, 40, 517, [232, 236, 244], 0.35, 0.78, 0.85);
    const tex = this.fogTex;
    // two banks drifting at different speeds and parallax depths
    for (const [par, speed, a] of FOG_LAYERS) {
      const ox = mod(Math.round(cx * par + this.t * speed), 256);
      const oy = mod(Math.round(cy * par), 128);
      ctx.globalAlpha = a;
      for (let y = -oy; y < h; y += 128) for (let x = -ox; x < w; x += 256) ctx.drawImage(tex, x, y);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ lighting
  /** Light sources for a map, cached until its object count changes (placing a torch). */
  lightsFor(map) {
    // Entries keep a reference to their object, so draw-time flags (obj.powered) are read live.
    let e = this.lightCache.get(map);
    const objs = map.objects;
    const sig = `${objs.length}:${objs.length ? objs[objs.length - 1].id : ''}`;
    if (e && e.sig === sig) return e;
    const lights = [];
    let fires = false;
    const add = (x, y, r, kind, seed, obj = null) => lights.push({ x, y, r, kind, seed, obj });
    for (const o of map.objects) {
      const bx = o.tx * 16;
      const by = o.ty * 16;
      switch (o.type) {
        case 'lamp': add(bx + 8, by - 19, 56, LAMP, o.tx * 7 + o.ty); break;
        case 'torch': add(bx + 8, by - 8, 48, TORCH, o.tx * 5 + o.ty * 3); break;
        case 'electric_lamp': add(bx + 10, by - 16, 52, LED, o.tx * 3 + o.ty * 5, o); break;
        case 'fireplace': add(bx + 16, by + 4, 40, FIRE, o.tx); fires = true; break;
        case 'forge': add(bx + 16, by - 4, 44, FIRE, o.tx + 3); fires = true; break;
        case 'stove': add(bx + 11, by + 4, 30, FIRE, o.tx + 5); fires = true; break;
        case 'cave_crystal': add(bx + 8, by + 4, 44, CRYSTAL, o.tx * 3 + o.ty); break; // M5
        case 'ladder_up': add(bx + 8, by + 6, 34, CRYSTAL, o.tx + o.ty * 7); break;
        case 'glow_moths': add(bx + 8, by + 2, 40, CRYSTAL, o.tx * 13 + o.ty); break; // Glimmer Dell: only there on summer nights
        case 'tide_chime': add(bx + 8, by - 6, 22, CRYSTAL, o.tx * 3 + o.ty * 11); break; // sea glass catching the light
        case 'mine_entrance': add(bx + 24, by + 22, 26, KILN, o.tx, o); break; // warm glow from the shaft after dusk
        case 'smelting_kiln': add(bx + 8, by + 2, 40, KILN, o.tx * 5 + o.ty, o); break;
        // M6: lanterns (lit flag read live), festival fires, keepsakes that glow
        case 'lantern_post':
        case 'great_lantern': {
          const L = STORY_LIGHTS[o.type];
          add(bx + L.x, by + L.y, L.r, LANTERN, o.tx * 11 + o.ty * 3, o);
          break;
        }
        // M7: lamps you can switch (obj.on read live); they light rooms indoors too
        case 'floor_lamp':
        case 'table_lamp':
        case 'garden_lamp': {
          const L = HOME_LIGHTS[o.type];
          add(bx + L.x, by + L.y, L.r, HOME_LAMP, o.tx * 17 + o.ty * 5, o);
          break;
        }
        case 'bonfire': add(bx + STORY_LIGHTS.bonfire.x, by + STORY_LIGHTS.bonfire.y, STORY_LIGHTS.bonfire.r, FIRE, o.tx * 2 + o.ty); fires = true; break;
        case 'lantern_rack':
        case 'keepers_lantern':
        case 'carved_pumpkin': {
          const L = STORY_LIGHTS[o.type];
          add(bx + L.x, by + L.y, L.r, LAMP, o.tx * 13 + o.ty * 7);
          break;
        }
        case 'building': {
          // mirrors the window slot layout in buildings.js
          const b = BUILDINGS[o.variant];
          if (!b || o.variant === 'lodge') break; // M6: nobody lives in the keepers' lodge
          const x0 = 2;
          const x1 = 2 + b.w * 16;
          const doorX = x0 + b.door * 16 + 2;
          const leftSpace = doorX - 6 - x0;
          const rightStart = doorX + 18;
          const rightSpace = x1 - 6 - rightStart;
          const want = b.windows || 1;
          const perSide = Math.max(1, Math.ceil(want / 2));
          const slots = [];
          for (let i = 0; i < perSide; i++) {
            if (leftSpace >= 28) slots.push(x0 + 8 + i * Math.max(26, (leftSpace - 22) / perSide));
            if (rightSpace >= 28 && slots.length < want + 1) slots.push(rightStart + 6 + i * Math.max(26, (rightSpace - 22) / perSide));
          }
          const wy = (o.ty + b.h) * 16 - 36 + 8 + 6;
          for (const wx of slots.slice(0, Math.max(want, 1))) {
            if (wx + 18 < x1) add(bx - 2 + Math.round(wx) + 7, wy, 30, WINDOW, wx);
          }
          break;
        }
        default:
          break;
      }
    }
    e = { sig, lights, fires };
    this.lightCache.set(map, e);
    return e;
  }

  drawLighting(ctx, map, cam, w, h, darkness = 0, time = 0, extraLights = null) {
    // M5: mine floors are indoor maps but are lit like a moonless night: full darkness (no indoor halving),
    // and torches, crystals and the player's light all cut through it
    const indoor = !!map.indoor && !map.mine;
    if (map.mine && Number.isFinite(map.dark)) darkness = Math.max(darkness, map.dark);
    const eff = Math.max(0, Math.min(1, darkness * (indoor ? 0.5 : 1)));
    const { lights, fires } = this.lightsFor(map);
    if (eff < 0.01 && !(indoor && fires)) return;
    ensureSprites();
    const cx = cam ? Math.round(cam.x) : 0;
    const cy = cam ? Math.round(cam.y) : 0;

    if (eff >= 0.01) {
      if (!this.light || this.light.width !== w || this.light.height !== h) {
        this.light = makeCanvas(w, h);
        this.lctx = this.light.getContext('2d');
      }
      const l = this.lctx;
      l.globalCompositeOperation = 'source-over';
      l.globalAlpha = 1;
      l.fillStyle = (map.mine ? CAVE_TINTS : TINTS)[Math.round(eff * 32)];
      l.fillRect(0, 0, w, h);
      l.globalCompositeOperation = 'lighter';
      l.imageSmoothingEnabled = true;
      for (const s of lights) {
        const on = this.strength(s, darkness, indoor);
        if (on <= 0) continue;
        const r = s.r * this.flicker(s, time);
        const x = s.x - cx;
        const y = s.y - cy;
        if (s.kind === LANTERN) {
          // M6: a faint wide lift of the dark toward a lit lantern, even from beyond the screen edge
          const R = LANTERN_HALO * (s.obj?.type === 'great_lantern' ? 1.3 : 1);
          if (!(x + R < 0 || y + R < 0 || x - R > w || y - R > h)) {
            l.globalAlpha = on * 0.16;
            l.drawImage(LIGHT, x - R, y - R, R * 2, R * 2);
          }
        }
        if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue;
        l.globalAlpha = on;
        l.drawImage(s.kind === LED || s.kind === CRYSTAL ? LED_LIGHT : LIGHT, x - r, y - r, r * 2, r * 2);
      }
      // M5: lights carried by actors (the player's light underground)
      if (Array.isArray(extraLights)) {
        for (const e of extraLights) {
          if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) continue;
          const r = Math.max(4, Number(e.r) || 48) * (1 + 0.02 * Math.sin(time * 7.3 + (e.seed || 0)));
          const x = e.x - cx;
          const y = e.y - cy;
          if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue;
          l.globalAlpha = Math.max(0, Math.min(1, e.a ?? 1));
          l.drawImage(LIGHT, x - r, y - r, r * 2, r * 2);
        }
      }
      l.globalAlpha = 1;
      l.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(this.light, 0, 0);
      ctx.restore();
    }

    // additive bloom around flames and lit windows
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    for (const s of lights) {
      const on = this.strength(s, darkness, indoor);
      if (s.kind === LANTERN && on > 0) {
        // M6: the far halo — a lit lantern on a hill reads from a long way off at night
        const R = LANTERN_HALO * 0.8 * (s.obj?.type === 'great_lantern' ? 1.4 : 1);
        const hx = s.x - cx;
        const hy = s.y - cy;
        const ha = Math.min(0.3, on * 0.18 * Math.min(1, eff * 1.8));
        if (ha > 0.01 && !(hx + R < 0 || hy + R < 0 || hx - R > w || hy - R > h)) {
          ctx.globalAlpha = ha;
          ctx.drawImage(GLOW, hx - R, hy - R, R * 2, R * 2);
        }
      }
      const base = s.kind === FIRE || (s.kind === KILN && on > 0) ? 0.18 : 0;
      const a = Math.min(0.75, base + on * (s.kind === WINDOW ? 0.45 : 0.55) * Math.min(1, eff * 1.8));
      if (a <= 0.01) continue;
      const r = (s.kind === WINDOW ? 11 : s.kind === FIRE ? 18 : s.kind === LANTERN ? 16 : 12) * this.flicker(s, time);
      const x = s.x - cx;
      const y = s.y - cy;
      if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(s.kind === LED || s.kind === CRYSTAL ? LED_GLOW : GLOW, x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  /** 0..1 — lamps come on at dusk, windows a little later; fires are always lit. */
  strength(s, darkness, indoor) {
    if (s.kind === FIRE) return 1;
    if (s.kind === CRYSTAL) return 1; // M5
    if (s.kind === KILN) return s.obj?.type === 'mine_entrance' ? Math.max(0, Math.min(1, (darkness - 0.04) * 5)) * 0.6 : s.obj?.working || s.obj?.data?.working ? 1 : 0;
    if (s.kind === LED && s.obj?.powered !== true) return 0; // dark without power
    if (s.kind === LANTERN && !(s.obj?.lit ?? s.obj?.data?.lit)) return 0; // M6: an unlit lantern gives no light
    if (s.kind === HOME_LAMP) return lampOn(s.obj) ? Math.max(0, Math.min(1, (darkness - 0.04) * 5)) : 0; // M7: indoors too
    if (indoor) return 0;
    const start = s.kind === WINDOW ? 0.18 : 0.04;
    return Math.max(0, Math.min(1, (darkness - start) * 5));
  }

  flicker(s, time) {
    const amp = s.kind === LED ? 0.004 : s.kind === WINDOW ? 0.015 : s.kind === LAMP || s.kind === LANTERN || s.kind === HOME_LAMP ? 0.025 : 0.07;
    return 1 + amp * (Math.sin(time * 9.1 + s.seed) * 0.6 + Math.sin(time * 23.7 + s.seed * 1.7) * 0.4);
  }
}
