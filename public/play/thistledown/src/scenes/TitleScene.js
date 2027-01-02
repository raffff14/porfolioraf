// Title screen: animated pixel-art valley at golden hour, logo and main menu.
import { VERSION } from '../core/version.js'; // M9
import { Menu } from '../ui/Menu.js';
import { drawText, drawOutlinedText, measure } from '../gfx/font.js';
import { makeCanvas } from '../gfx/pixel.js';
import { valueNoise, hash2 } from '../gfx/noise.js';
import { P } from '../gfx/palette.js';
import { SaveSlotsScene } from './SaveSlotsScene.js';
import { SettingsScene } from './SettingsScene.js';

/** Controls line at the bottom of the title, longest first; the first one that fits is drawn. */
export const TITLE_HINTS = ['Arrows/WASD move   E/Enter select   Esc back   N mute', 'WASD move   E select   N mute', 'E select   N mute', 'E select'];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const SKY = ['#5b7cce', '#7a9be0', '#a5bfec', '#d3d4e2', '#f2d0a8', '#f6bd86'];
const PETALS = ['#f6c0d0', '#fbf6ea', '#ee8fa8', '#f3d35b'];

function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class TitleScene {
  constructor(game) {
    this.game = game;
    this.opaque = true;
    this.layers = null;
    this.hasSaves = game.saves.anySaves();
    this.menu = new Menu(
      [
        { label: 'Continue', enabled: () => this.hasSaves, reason: 'No saves', onSelect: () => this.game.push(new SaveSlotsScene(this.game, 'load')) },
        { label: 'New Game', onSelect: () => this.game.push(new SaveSlotsScene(this.game, 'new')) },
        { label: 'Settings', onSelect: () => this.game.push(new SettingsScene(this.game)) },
      ],
      { width: 124 },
    );
  }

  resume() {
    this.hasSaves = this.game.saves.anySaves();
    if (!this.menu.isEnabled(this.menu.items[this.menu.index])) this.menu.move(1);
  }

  resize() {
    this.layers = null;
  }

  update(dt, { blocked } = {}) {
    if (blocked) return;
    this.menu.update(this.game.input);
  }

  // ------------------------------------------------------------------ backdrop
  build(W, H) {
    const horizon = Math.round(H * 0.6);
    const sky = makeCanvas(W, H);
    const sctx = sky.getContext('2d');
    const img = sctx.createImageData(W, H);
    const cols = SKY.map(hexRgb);
    for (let y = 0; y < H; y++) {
      const t = Math.min(1, y / horizon);
      const f = t * (cols.length - 1);
      const i = Math.min(cols.length - 2, Math.floor(f));
      const frac = f - i;
      for (let x = 0; x < W; x++) {
        const c = frac > BAYER[(y % 4) * 4 + (x % 4)] ? cols[i + 1] : cols[i];
        const k = (y * W + x) * 4;
        img.data[k] = c[0];
        img.data[k + 1] = c[1];
        img.data[k + 2] = c[2];
        img.data[k + 3] = 255;
      }
    }
    sctx.putImageData(img, 0, 0);
    // sun with dithered glow
    const sx = Math.round(W * 0.72);
    const sy = horizon - 10;
    for (let y = -26; y <= 26; y++) {
      for (let x = -26; x <= 26; x++) {
        const d = Math.sqrt(x * x + y * y);
        const b = BAYER[((y + 64) % 4) * 4 + ((x + 64) % 4)];
        if (d <= 11) sctx.fillStyle = d > 9.5 ? '#ffe6a8' : '#fff4cc';
        else if (d <= 18 && b < (18 - d) / 7) sctx.fillStyle = '#fbe0a6';
        else if (d <= 26 && b < (26 - d) / 16) sctx.fillStyle = '#f8d4a0';
        else continue;
        sctx.fillRect(sx + x, sy + y, 1, 1);
      }
    }

    // hills: far (hazy) → near
    const land = makeCanvas(W, H);
    const l = land.getContext('2d');
    const hill = (base, amp, scale, seed, colour, rim) => {
      const tops = [];
      for (let x = 0; x < W; x++) {
        const top = Math.round(base - valueNoise(x, 0, scale, seed) * amp - valueNoise(x, 0, scale / 3, seed + 1) * amp * 0.25);
        tops.push(top);
        l.fillStyle = colour;
        l.fillRect(x, top, 1, H - top);
        if (rim) {
          l.fillStyle = rim;
          l.fillRect(x, top, 1, 1);
        }
      }
      return tops;
    };
    const far = hill(horizon + 2, 26, 90, 3, '#93acb6', '#a9c0c6');
    // little trees along the far ridge
    for (let x = 4; x < W; x += 5 + Math.floor(hash2(x, 1, 2) * 9)) {
      if (hash2(x, 2, 2) < 0.4) continue;
      const t = far[x];
      l.fillStyle = '#7d98a2';
      l.fillRect(x - 1, t - 4, 3, 4);
      l.fillRect(x, t - 6, 1, 2);
    }
    hill(horizon + 16, 20, 70, 7, '#73a07e', '#86b38c');
    const mid = hill(horizon + 30, 22, 110, 11, '#5c9a54', '#78b462');
    const near = hill(horizon + 58, 18, 140, 17, '#4b8a46', '#64a454');

    // crop rows on the near hill
    for (let x = 0; x < W; x++) {
      for (let y = near[x] + 4; y < H; y++) {
        const row = Math.floor((y - near[x]) / 3);
        if (row % 2 === 0 && x > W * 0.08 && x < W * 0.62) {
          l.fillStyle = (y - near[x]) % 3 === 0 ? '#6cb258' : '#3f7d3c';
          l.fillRect(x, y, 1, 1);
        }
      }
    }
    // path up the hill
    for (let y = 0; y < H; y++) {
      const x0 = Math.round(W * 0.7 + Math.sin(y / 14) * 8 - (H - y) * 0.15);
      const w = Math.max(2, Math.round((y - horizon) * 0.18));
      if (y < near[Math.max(0, Math.min(W - 1, x0))] + 2) continue;
      l.fillStyle = '#c99c63';
      l.fillRect(x0, y, w, 1);
      l.fillStyle = '#a87a4b';
      l.fillRect(x0, y, 1, 1);
    }
    // fence along the near ridge
    for (let x = 6; x < W * 0.66; x += 10) {
      const t = near[x];
      l.fillStyle = '#6e4a2e';
      l.fillRect(x, t - 6, 2, 7);
      l.fillStyle = '#9c6b43';
      l.fillRect(x, t - 6, 1, 6);
      l.fillRect(x, t - 4, 10, 1);
    }

    // farmhouse on the middle hill
    const hx = Math.round(W * 0.78);
    const hy = mid[Math.min(W - 1, hx + 12)];
    this.drawHouse(l, hx, hy);
    this.chimney = { x: hx + 22, y: hy - 27 };

    this.layers = { W, H, sky, land, horizon };
  }

  drawHouse(l, x, ground) {
    const f = (c, a, b, w, h) => {
      l.fillStyle = c;
      l.fillRect(x + a, ground + b, w, h);
    };
    f('#2a1f33', -1, -16, 28, 16);
    f('#c9a26a', 0, -15, 26, 15);
    for (let r = -13; r < 0; r += 3) f('#a8804e', 0, r, 26, 1);
    f('#6e4a2e', 11, -9, 5, 9);
    f('#2a1f33', 3, -11, 6, 5);
    f('#ffd86b', 4, -10, 4, 3);
    f('#2a1f33', 18, -11, 6, 5);
    f('#ffd86b', 19, -10, 4, 3);
    // roof
    for (let i = 0; i < 10; i++) {
      const w = 14 + i * 2; // narrow ridge widening to the eaves
      f(i === 0 ? '#2a1f33' : i < 3 ? '#d0644c' : i % 3 === 0 ? '#9a4232' : '#b8503e', -3 + (9 - i), -26 + i, w, 1);
      f('#2a1f33', -4 + (9 - i), -26 + i, 1, 1);
      f('#2a1f33', -3 + (9 - i) + w, -26 + i, 1, 1);
    }
    f('#2a1f33', -4, -17, 34, 1);
    f('#8a3a2e', -3, -18, 32, 1);
    // chimney
    f('#2a1f33', 20, -28, 6, 8);
    f('#a8503e', 21, -27, 4, 7);
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const g = this.game;
    const W = g.width;
    const H = g.height;
    if (!this.layers || this.layers.W !== W || this.layers.H !== H) this.build(W, H);
    const t = g.time;
    ctx.drawImage(this.layers.sky, 0, 0);

    // clouds drift (time-based so they keep moving under overlays)
    for (let i = 0; i < 5; i++) {
      const speed = 3 + i * 1.6;
      const cw = 40 + i * 9;
      const x = ((hash2(i, 0, 5) * (W + cw) + t * speed) % (W + cw * 2)) - cw;
      const y = 10 + i * 13 + Math.round(hash2(i, 1, 5) * 10);
      this.cloud(ctx, Math.round(x), y, cw, i);
    }

    ctx.drawImage(this.layers.land, 0, 0);

    // chimney smoke
    if (this.chimney) {
      for (let i = 0; i < 6; i++) {
        const p = (t * 0.35 + i / 6) % 1;
        const sx = this.chimney.x + Math.sin(p * 6 + i) * 2 + p * 10;
        const sy = this.chimney.y - p * 28;
        const r = 1 + Math.round(p * 3);
        ctx.globalAlpha = 0.65 * (1 - p);
        ctx.fillStyle = '#ece6f0';
        ctx.fillRect(Math.round(sx - r / 2), Math.round(sy), r, r);
        ctx.globalAlpha = 1;
      }
    }

    // drifting petals
    for (let i = 0; i < 30; i++) {
      const vx = 10 + hash2(i, 3, 9) * 14;
      const vy = 6 + hash2(i, 4, 9) * 8;
      const x = (hash2(i, 5, 9) * W + t * vx + Math.sin(t * 1.3 + i) * 6) % (W + 10);
      const y = (hash2(i, 6, 9) * H + t * vy) % (H + 10);
      ctx.fillStyle = PETALS[i % PETALS.length];
      ctx.fillRect(Math.round(x) - 5, Math.round(y) - 5, Math.floor(t * 4 + i) % 3 === 0 ? 1 : 2, 1);
    }

    // logo
    const title = 'Thistledown Hollow';
    const scale = measure(title, 3) + 16 < W ? 3 : 2;
    const bob = Math.round(Math.sin(t * 1.4) * 1);
    const ly = Math.max(10, Math.round(H * 0.12)) + bob;
    drawOutlinedText(ctx, title, Math.round(W / 2) + scale, ly + scale, { scale, color: P.outline, outline: P.outline, align: 'center' });
    drawOutlinedText(ctx, title, Math.round(W / 2), ly, { scale, color: '#fbefcf', outline: P.frameDark, align: 'center' });
    drawOutlinedText(ctx, 'a farming life in the valley', Math.round(W / 2), ly + 9 * scale + 6, { color: P.highlight, outline: P.outline, align: 'center' });

    // menu
    const mx = Math.round((W - this.menu.width) / 2);
    const my = Math.min(H - this.menu.height - 22, ly + 9 * scale + 24);
    if (this.game.top === this) this.menu.render(ctx, mx, my);

    drawText(ctx, `v${VERSION}`, 6, H - 12, { color: P.parchment, shadow: P.outline });
    // M8: the hint line is the title's own; screens opened on top of it bring their own hint bar
    // A narrow window gets a shorter line, so it never runs into the version number on the left
    const room = W - 12 - measure(`v${VERSION}`) - 10;
    const hint = TITLE_HINTS.find((t) => measure(t) <= room);
    if (this.game.top === this && hint) drawText(ctx, hint, W - 6, H - 12, { color: P.parchment, shadow: P.outline, align: 'right' });
  }

  cloud(ctx, x, y, w, seed) {
    const h = Math.round(w * 0.28);
    const puffs = 4 + (seed % 3);
    for (let p = 0; p < puffs; p++) {
      const cx = x + Math.round(((p + 0.5) / puffs) * w);
      const r = Math.round(h * (0.55 + hash2(p, seed, 11) * 0.45));
      const cy = y + h - r;
      for (let yy = -r; yy <= r; yy++) {
        const span = Math.round(Math.sqrt(r * r - yy * yy));
        ctx.fillStyle = yy > r * 0.35 ? '#e2e4f2' : '#fbfaff';
        ctx.fillRect(cx - span, cy + yy, span * 2 + 1, 1);
      }
    }
    ctx.fillStyle = '#d3d6ea';
    ctx.fillRect(x + 2, y + h, w - 4, 1);
  }
}
