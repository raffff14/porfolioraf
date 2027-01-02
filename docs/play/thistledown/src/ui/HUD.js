// In-world HUD: location banner, interaction prompt, minimap, and (Stage 1) the clock/date/weather/money
// panel, energy bar, 12-slot hotbar and item-gained feed. Every Stage 1 part is skipped when the world
// does not provide its data yet (no clock, no inventory...).
// M5: health bar beside the energy bar (in the mines, or when hurt), a floor label under the clock panel in the
// mines, and a red edge vignette while world.player.hurtT > 0.
// P2-E polish: season icon and today's luck star in the clock panel (full date on mouse-over), energy/health
// numbers on mouse-over, quarter ticks on the bars, a bobbing caret over the selected hotbar slot and the item
// name in a small card when the slot changes. Labels are cached so the HUD builds no strings per frame.
import { drawText, measure, fitText } from '../gfx/font.js';
import { drawPanel, drawDownCaret } from './frame.js';
import { drawMinimap } from './Minimap.js';
import { keyLabel } from '../core/bindings.js';
import { P } from '../gfx/palette.js';
import { drawItemIcon } from '../gfx/icons.js';
import { drawBatteryPip } from '../gfx/modernIcons.js'; // Phase 2: cordless tool batteries on the hotbar
import { getItem } from '../data/items.js';
import { drawSlot, frameCell } from './ItemGrid.js';
import { formatMoney, qualityTextColor } from './Tooltip.js';
import { bandFor, HURT_INVULN } from '../data/mines.js';

const BANNER_TIME = 2.6;
const FEED_TIME = 3.2;
const FEED_MAX = 5;
const NAME_TIME = 1.6;
export const HOTBAR_SLOTS = 12;
const HB_CELL = 18;
const HB_GAP = 1;
const SEL_SLOT = { tint: 'rgba(247,215,116,0.4)' }; // P2-E: the selected hotbar slot's well is lit

export class HUD {
  constructor(game) {
    this.game = game;
    this.banner = null;
    this.feed = []; // { id, qty, t }
    this.lastHotbar = null;
    this.lastHotbarId = null;
    this.nameT = 0;
    this.hotbarRects = [];
    this.cache = { dayKey: -1, date: '', full: '', luckTip: '', minute: -1, time: '', money: NaN, moneyText: '', luckDay: NaN, luck: null };
    this.barRects = { energy: null, health: null, clock: null };
    this.tip = { text: '', x: 0, y: 0, align: 'right' }; // P2-E mouse-over readout, drawn after everything
  }

  showLocation(name) {
    if (!name) return;
    this.banner = { name, t: 0 };
  }

  /** "+3 Wood" pill in the bottom-left; repeated gains of one item merge into one line. */
  notifyItem(id, qty = 1) {
    if (!getItem(id) || !(qty > 0)) return;
    const hit = this.feed.find((f) => f.id === id);
    if (hit) {
      hit.qty += qty;
      hit.t = 0;
      hit.pop = 0.15;
      return;
    }
    this.feed.push({ id, qty, t: 0, pop: 0.15 });
    while (this.feed.length > FEED_MAX) this.feed.shift();
  }

  update(dt) {
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t >= BANNER_TIME) this.banner = null;
    }
    for (const f of this.feed) {
      f.t += dt;
      f.pop = Math.max(0, (f.pop || 0) - dt);
    }
    this.feed = this.feed.filter((f) => f.t < FEED_TIME);
    this.nameT = Math.max(0, this.nameT - dt);
  }

  interactKeyLabel() {
    const g = this.game;
    if (g.input.lastDevice === 'gamepad') return 'A';
    return keyLabel(g.settings.data.keys.interact?.[0]);
  }

  /** Hotbar slot (0..11) under a screen point, or -1. Valid after the first render. */
  hotbarHit(mx, my) {
    return this.hotbarRects.findIndex((r) => mx >= r.x && my >= r.y && mx < r.x + r.w && my < r.y + r.h);
  }

  render(ctx, { world, prompt } = {}) {
    const g = this.game;
    const W = g.width;
    const H = g.height;
    const hasClock = !!world?.clock;
    const hasInv = !!world?.inventory?.slots;

    this.tip.text = '';
    // M5: hurt vignette first, so every panel sits on top of it
    const hurtT = world?.player?.hurtT;
    if (Number.isFinite(hurtT) && hurtT > 0) drawHurtVignette(ctx, W, H, Math.min(1, hurtT / (HURT_INVULN || 1)));

    // Clock / date / weather / money
    let topRightBottom = 6;
    if (hasClock) topRightBottom = this.renderClock(ctx, world, W) + 3;
    const mine = world?.map?.mine;
    if (mine && Number.isFinite(mine.floor)) topRightBottom = this.renderFloor(ctx, mine.floor, W, topRightBottom) + 3;

    if (g.settings.data.minimap && world?.map && world.player) {
      const mw = 72;
      const mh = 56;
      const mx = hasClock ? W - 86 + Math.round((82 - mw) / 2) : W - mw - 6;
      drawMinimap(ctx, world.map, world.player, mx, topRightBottom, mw, mh, g.time);
    }

    if (this.banner) {
      const { name, t } = this.banner;
      const p = t < 0.35 ? t / 0.35 : t > BANNER_TIME - 0.5 ? (BANNER_TIME - t) / 0.5 : 1;
      const ease = 1 - (1 - Math.max(0, Math.min(1, p))) ** 3;
      const bw = measure(name) + 34;
      const bx = Math.round((W - bw) / 2);
      const by = Math.round(-26 + ease * 50);
      ctx.globalAlpha = Math.max(0, Math.min(1, p * 1.5));
      drawPanel(ctx, bx, by, bw, 22, 'wood');
      drawText(ctx, '\u2605', bx + 8, by + 8, { color: P.goldDark });
      drawText(ctx, '\u2605', bx + bw - 13, by + 8, { color: P.goldDark });
      drawText(ctx, name, Math.round(W / 2), by + 8, { color: P.text, align: 'center' });
      ctx.globalAlpha = 1;
    }

    // Energy
    const hasEnergy = !!world?.player && Number.isFinite(world.player.energy) && world.player.maxEnergy > 0;
    if (hasEnergy) {
      this.renderEnergy(ctx, world.player.energy, world.player.maxEnergy, W, H, g.time);
    }
    // M5: health, left of the energy bar (or in its place when there's no energy bar)
    const pl = world?.player;
    if (pl && Number.isFinite(pl.health) && pl.maxHealth > 0 && (mine || pl.health < pl.maxHealth)) {
      this.renderHealth(ctx, pl.health, pl.maxHealth, W, H, g.time, hasEnergy ? 18 : 0);
    }

    // Hotbar
    let promptY = H - 26;
    if (hasInv) {
      const top = this.renderHotbar(ctx, world, W, H);
      promptY = top - 22;
    }

    // Item feed
    if (this.feed.length) this.renderFeed(ctx, H);

    if (prompt?.label) {
      const key = this.interactKeyLabel();
      const keyText = `[${key}]`;
      const kw = measure(keyText);
      const lw = measure(prompt.label);
      const pw = kw + lw + 18;
      const px = Math.round((W - pw) / 2);
      drawPanel(ctx, px, promptY, pw, 18, 'dark');
      drawText(ctx, keyText, px + 7, promptY + 6, { color: P.highlight });
      drawText(ctx, prompt.label, px + 11 + kw, promptY + 6, { color: P.parchment });
    }
    // P2-E: mouse-over readouts last, above every panel
    const tip = this.tip;
    if (tip.text) {
      drawHoverTag(ctx, tip.text, tip.x, tip.y, tip.align, W);
      tip.text = '';
    }
  }

  /** Strings for the clock panel, rebuilt only when the day, the ten-minute or the money changes. */
  clockLabels(world) {
    const c = world.clock;
    const k = this.cache;
    const dayKey = c.year * 1000 + c.season * 100 + c.day;
    if (k.dayKey !== dayKey) {
      k.dayKey = dayKey;
      k.date = c.shortDate?.() ?? '';
      k.full = c.dateLabel?.() ?? '';
    }
    const minute = Math.floor((c.minutes || 0) / 10);
    if (k.minute !== minute) {
      k.minute = minute;
      k.time = c.timeLabel?.() ?? '';
    }
    if (k.money !== world.money) {
      k.money = world.money;
      k.moneyText = formatMoney(world.money);
    }
    let day = NaN;
    try {
      day = typeof world.dayIndex === 'function' ? world.dayIndex() : NaN;
    } catch {
      day = NaN;
    }
    if (k.luckDay !== day) {
      k.luckDay = day;
      try {
        k.luck = typeof world.todayLuck === 'function' ? world.todayLuck() : null;
      } catch {
        k.luck = null;
      }
      k.luckTip = k.luck?.name ? `${k.full}  \u2022  ${k.luck.name}` : k.full;
    }
    return k;
  }

  /** Returns the panel's bottom y. */
  renderClock(ctx, world, W) {
    const c = world.clock;
    const L = this.clockLabels(world);
    const x = W - 86;
    const y = 4;
    const w = 82;
    const h = 44; // the money line's descender needs to clear the frame
    drawPanel(ctx, x, y, w, h, 'wood');
    drawSeasonIcon(ctx, c.season, x + 7, y + 7);
    drawText(ctx, L.date, x + 17, y + 7, { color: P.text });
    const wtype = world.weather?.today;
    if (wtype) drawWeatherIcon(ctx, wtype, x + w - 20, y + 5);
    // time, with a sun/moon pip that tracks the hour
    const night = (c.darkness?.() ?? 0) > 0.3;
    ctx.fillStyle = night ? '#cfd7ff' : P.gold;
    ctx.fillRect(x + 8, y + 18, 5, 5);
    ctx.fillStyle = night ? '#8f99d6' : P.goldDark;
    ctx.fillRect(x + (night ? 10 : 12), y + 18, 1, 5);
    drawText(ctx, L.time, x + 17, y + 17, { color: P.text });
    if (L.luck?.color) drawLuckStar(ctx, x + w - 15, y + 17, L.luck.color);
    ctx.fillStyle = P.parchmentDark;
    ctx.fillRect(x + 7, y + 26, w - 14, 1);
    drawCoin(ctx, x + 8, y + 29);
    drawText(ctx, L.moneyText, x + w - 8, y + 29, { color: P.goldText, align: 'right' });
    this.barRects.clock = this.barRects.clock || { x: 0, y: 0, w: 0, h: 0 };
    setRect(this.barRects.clock, x, y, w, h);
    if (this.hovered(this.barRects.clock)) this.setTip(L.luckTip || L.full, x + w, y + h + 2);
    return y + h;
  }

  setTip(text, x, y, align = 'right') {
    const t = this.tip;
    t.text = text;
    t.x = x;
    t.y = y;
    t.align = align;
  }

  /** True while the mouse (last used) is over r. */
  hovered(r) {
    const input = this.game.input;
    const m = input?.mouse;
    return !!(r && m && input.lastDevice === 'mouse' && m.x >= r.x && m.y >= r.y && m.x < r.x + r.w && m.y < r.y + r.h);
  }

  renderEnergy(ctx, energy, max, W, H, time) {
    const bw = 10;
    const bh = 64;
    const x = W - bw - 6;
    const y = H - bh - 6;
    const frac = Math.max(0, Math.min(1, energy / max));
    drawPanel(ctx, x - 2, y - 12, bw + 4, bh + 14, 'dark');
    drawText(ctx, 'E', x + bw / 2, y - 9, { color: P.highlight, align: 'center' });
    ctx.fillStyle = '#1a1322';
    ctx.fillRect(x, y, bw, bh);
    const fh = Math.round((bh - 2) * frac);
    const col = frac > 0.5 ? '#6cc04a' : frac > 0.2 ? '#e6c14a' : '#d6534a';
    const low = frac <= 0.2 && Math.sin(time * 8) > 0;
    ctx.fillStyle = low ? '#ff9a8a' : col;
    ctx.fillRect(x + 1, y + bh - 1 - fh, bw - 2, fh);
    if (fh > 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + 2, y + bh - 1 - fh, 2, fh);
    }
    drawBarTicks(ctx, x, y, bw, bh);
    const r = (this.barRects.energy = this.barRects.energy || { x: 0, y: 0, w: 0, h: 0 });
    setRect(r, x - 2, y - 12, bw + 4, bh + 14);
    if (this.hovered(r)) this.setTip(`Energy ${Math.max(0, Math.round(energy))}/${Math.round(max)}`, x - 4, y + bh - 12);
  }

  /** "Floor 12" + band name under the clock panel (M5). Returns the panel's bottom y. */
  renderFloor(ctx, floor, W, y) {
    const x = W - 86;
    const w = 82;
    const h = 24;
    drawPanel(ctx, x, y, w, h, 'dark');
    const f = Math.max(0, Math.round(floor));
    drawText(ctx, `Floor ${f}`, x + w / 2, y + 4, { color: P.highlight, align: 'center' });
    let band = '';
    try {
      band = bandFor(f)?.name || '';
    } catch {
      band = '';
    }
    if (band) drawText(ctx, band, x + w / 2, y + 13, { color: P.parchment, align: 'center' });
    return y + h;
  }

  /** Red health bar, same frame as the energy bar; `shift` px further left (M5). */
  renderHealth(ctx, health, max, W, H, time, shift) {
    const bw = 10;
    const bh = 64;
    const x = W - bw - 6 - shift;
    const y = H - bh - 6;
    const frac = Math.max(0, Math.min(1, health / max));
    drawPanel(ctx, x - 2, y - 12, bw + 4, bh + 14, 'dark');
    drawHeart(ctx, x + 2, y - 9);
    ctx.fillStyle = '#1a1322';
    ctx.fillRect(x, y, bw, bh);
    const fh = Math.round((bh - 2) * frac);
    const low = frac <= 0.25 && Math.sin(time * 9) > 0;
    ctx.fillStyle = low ? '#ff9a8a' : frac > 0.25 ? '#d6455a' : '#b02a3a';
    ctx.fillRect(x + 1, y + bh - 1 - fh, bw - 2, fh);
    if (fh > 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(x + 2, y + bh - 1 - fh, 2, fh);
    }
    drawBarTicks(ctx, x, y, bw, bh);
    const r = (this.barRects.health = this.barRects.health || { x: 0, y: 0, w: 0, h: 0 });
    setRect(r, x - 2, y - 12, bw + 4, bh + 14);
    if (this.hovered(r)) this.setTip(`Health ${Math.max(0, Math.round(health))}/${Math.round(max)}`, x - 4, y + bh - 26);
  }

  /** Returns the hotbar's top y. */
  renderHotbar(ctx, world, W, H) {
    const inv = world.inventory;
    const n = Math.min(HOTBAR_SLOTS, inv.slots.length);
    const sel = Number.isInteger(world.hotbar) ? world.hotbar : 0;
    const inner = n * (HB_CELL + HB_GAP) - HB_GAP;
    const pw = inner + 6;
    const ph = HB_CELL + 6;
    const px = Math.round((W - pw) / 2);
    const py = H - ph - 4;
    drawPanel(ctx, px, py, pw, ph, 'dark');
    this.hotbarRects = [];
    for (let i = 0; i < n; i++) {
      const cx = px + 3 + i * (HB_CELL + HB_GAP);
      const cy = py + 3;
      this.hotbarRects.push({ x: cx, y: cy, w: HB_CELL, h: HB_CELL });
      drawSlot(ctx, cx, cy, inv.slots[i], i === sel ? SEL_SLOT : undefined);
      if (inv.slots[i] && world.batteryFrac) drawBatteryPip(ctx, cx, cy, HB_CELL, world.batteryFrac(inv.slots[i].id)); // P2-D
    }
    const r = this.hotbarRects[sel];
    if (r) {
      frameCell(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, P.outline);
      frameCell(ctx, r.x, r.y, r.w, r.h, P.highlight);
      drawDownCaret(ctx, r.x + Math.floor(r.w / 2), py - 5, this.game.time || 0);
    }

    // selected item's name flashes above the bar when the selection or the item changes
    const stack = inv.slots[sel];
    const id = stack?.id || null;
    if (sel !== this.lastHotbar || id !== this.lastHotbarId) {
      if (this.lastHotbar !== null && id) this.nameT = NAME_TIME;
      this.lastHotbar = sel;
      this.lastHotbarId = id;
    }
    if (this.nameT > 0 && id) {
      const name = getItem(id)?.name || id;
      const q = stack?.quality || 0;
      const nw = Math.min(W - 8, measure(name) + 12 + (q ? q * 6 + 3 : 0));
      const nx = Math.round((W - nw) / 2);
      const ny = py - 20;
      ctx.globalAlpha = Math.min(1, this.nameT / 0.3);
      drawPanel(ctx, nx, ny, nw, 13, 'paper');
      drawText(ctx, q ? fitText(name, nw - 12 - q * 6 - 2) : fitText(name, nw - 12), nx + 6, ny + 3, { color: q ? qualityTextColor(q) : P.text });
      for (let i = 0; i < q; i++) drawText(ctx, '\u2605', nx + nw - 6 - (q - i) * 6 + 1, ny + 3, { color: ['', '#7d8a98', '#c8920f', '#8a5cc4'][q] });
      ctx.globalAlpha = 1;
      return ny - 2;
    }
    return py - 6;
  }

  renderFeed(ctx, H) {
    // Top-left corner, newest first: the bottom is shared by toasts, the prompt and the hotbar
    let y = 6 - 20;
    for (let i = this.feed.length - 1; i >= 0; i--) {
      const f = this.feed[i];
      if (f.textQty !== f.qty) {
        f.textQty = f.qty;
        f.text = `+${f.qty} ${getItem(f.id)?.name || f.id}`;
      }
      const text = f.text;
      const w = measure(text) + 26;
      const h = 18;
      y += h + 2;
      const fadeIn = Math.min(1, f.t / 0.15);
      const fadeOut = Math.min(1, (FEED_TIME - f.t) / 0.5);
      ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
      const slide = Math.round((1 - fadeIn) * -12);
      const x = 6 + slide;
      drawPanel(ctx, x, y, w, h, 'dark');
      drawItemIcon(ctx, f.id, x + 2, y + 1, {});
      drawText(ctx, text, x + 20, y + 6 - (f.pop > 0 ? 1 : 0), { color: P.parchment });
      ctx.globalAlpha = 1;
    }
  }
}

function setRect(r, x, y, w, h) {
  r.x = x;
  r.y = y;
  r.w = w;
  r.h = h;
}

/** Quarter marks along a vertical bar (P2-E), so "about half left" reads at a glance. */
function drawBarTicks(ctx, x, y, bw, bh) {
  ctx.fillStyle = 'rgba(18,12,24,0.35)';
  for (let i = 1; i < 4; i++) ctx.fillRect(x + 1, y + Math.round((bh * i) / 4), bw - 2, 1);
}

/** Small dark label (mouse-over readouts). align 'right' puts its right edge at x. */
function drawHoverTag(ctx, text, x, y, align, screenW) {
  if (!text) return;
  const w = measure(text) + 10;
  let tx = Math.round(align === 'right' ? x - w : x);
  tx = Math.max(2, Math.min(screenW - w - 2, tx));
  drawPanel(ctx, tx, Math.round(y), w, 13, 'dark');
  drawText(ctx, text, tx + 5, Math.round(y) + 3, { color: P.parchment });
}

/** 7x7 season glyph: spring blossom, summer sun, fall leaf, winter snowflake (P2-E). */
function drawSeasonIcon(ctx, season, x, y) {
  const f = (c, a, b, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  if (season === 0) {
    f('#c25a7c', 2, 0, 3, 1); f('#c25a7c', 0, 2, 1, 3); f('#c25a7c', 6, 2, 1, 3); f('#c25a7c', 2, 6, 3, 1);
    f('#f2a7bf', 1, 1, 5, 5); f('#f2a7bf', 2, 0, 3, 1);
    f('#fff1c4', 3, 3, 1, 1); f('#e57fa2', 1, 3, 1, 1); f('#e57fa2', 5, 3, 1, 1); f('#e57fa2', 3, 1, 1, 1); f('#e57fa2', 3, 5, 1, 1);
  } else if (season === 1) {
    f('#f08a3c', 3, 0, 1, 1); f('#f08a3c', 3, 6, 1, 1); f('#f08a3c', 0, 3, 1, 1); f('#f08a3c', 6, 3, 1, 1);
    f('#f08a3c', 2, 1, 3, 5); f('#f08a3c', 1, 2, 5, 3);
    f(P.yellow, 2, 2, 3, 3); f('#fff3b0', 2, 2, 1, 1);
  } else if (season === 2) {
    f('#8a3d1c', 3, 0, 1, 1); f('#8a3d1c', 1, 1, 5, 1); f('#8a3d1c', 0, 2, 7, 3); f('#8a3d1c', 1, 5, 5, 1);
    f('#d9692a', 1, 2, 5, 3); f('#d9692a', 2, 1, 3, 1); f('#f0a040', 2, 2, 1, 1);
    f('#6b3a1e', 3, 2, 1, 4); f('#6b3a1e', 3, 6, 1, 1);
  } else {
    f('#5b88c4', 3, 0, 1, 7); f('#5b88c4', 0, 3, 7, 1); f('#5b88c4', 1, 1, 1, 1); f('#5b88c4', 5, 1, 1, 1); f('#5b88c4', 1, 5, 1, 1); f('#5b88c4', 5, 5, 1, 1);
    f('#cfe4ff', 3, 3, 1, 1);
  }
}

/** 7x7 outlined star in today's luck colour (P2-E). */
function drawLuckStar(ctx, x, y, color) {
  const f = (c, a, b, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  f(P.outline, 3, 0, 1, 1); f(P.outline, 2, 1, 3, 1); f(P.outline, 0, 2, 7, 1); f(P.outline, 1, 3, 5, 1);
  f(P.outline, 1, 4, 5, 1); f(P.outline, 0, 5, 3, 1); f(P.outline, 4, 5, 3, 1); f(P.outline, 0, 6, 1, 1); f(P.outline, 6, 6, 1, 1);
  f(color, 3, 1, 1, 1); f(color, 1, 2, 5, 1); f(color, 2, 3, 3, 1); f(color, 2, 4, 1, 1); f(color, 4, 4, 1, 1); f(color, 1, 5, 1, 1); f(color, 5, 5, 1, 1);
  f('#ffffff', 3, 2, 1, 1);
}

/** 6x5 pixel heart (M5 health bar cap). */
function drawHeart(ctx, x, y) {
  ctx.fillStyle = '#7a1e2c';
  ctx.fillRect(x, y + 1, 6, 2);
  ctx.fillRect(x + 1, y, 1, 1);
  ctx.fillRect(x + 4, y, 1, 1);
  ctx.fillRect(x + 1, y + 3, 4, 1);
  ctx.fillRect(x + 2, y + 4, 2, 1);
  ctx.fillStyle = '#e8506a';
  ctx.fillRect(x + 1, y + 1, 1, 1);
  ctx.fillRect(x + 4, y + 1, 1, 1);
  ctx.fillRect(x + 1, y + 2, 4, 1);
  ctx.fillRect(x + 2, y + 3, 2, 1);
  ctx.fillStyle = '#ffd0d8';
  ctx.fillRect(x + 1, y + 1, 1, 1);
}

/** Pixel-stepped red edges; k 0..1 fades it out as the hurt timer runs down (M5). */
function drawHurtVignette(ctx, W, H, k) {
  const steps = 4;
  const band = 5;
  for (let i = 0; i < steps; i++) {
    const a = (0.34 - i * 0.075) * k;
    if (a <= 0) continue;
    ctx.fillStyle = `rgba(190,24,40,${a.toFixed(3)})`;
    const o = i * band;
    ctx.fillRect(o, o, W - o * 2, band); // top
    ctx.fillRect(o, H - o - band, W - o * 2, band); // bottom
    ctx.fillRect(o, o + band, band, H - o * 2 - band * 2); // left
    ctx.fillRect(W - o - band, o + band, band, H - o * 2 - band * 2); // right
  }
}

function drawCoin(ctx, x, y) {
  ctx.fillStyle = P.goldDark;
  ctx.fillRect(x + 1, y, 5, 7);
  ctx.fillRect(x, y + 1, 7, 5);
  ctx.fillStyle = P.gold;
  ctx.fillRect(x + 1, y + 1, 5, 5);
  ctx.fillStyle = '#fff1b0';
  ctx.fillRect(x + 2, y + 2, 1, 2);
  ctx.fillStyle = P.goldDark;
  ctx.fillRect(x + 3, y + 2, 1, 3);
}

/** 14x11 procedural weather glyph. type: sunny|cloudy|rain|storm|wind|fog|snow. */
export function drawWeatherIcon(ctx, type, x, y) {
  x = Math.round(x);
  y = Math.round(y);
  const f = (c, a, b, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  const cloud = (body, shade, oy = 0) => {
    f(P.outline, 3, 1 + oy, 5, 1);
    f(P.outline, 1, 3 + oy, 1, 3);
    f(P.outline, 2, 2 + oy, 1, 1);
    f(P.outline, 8, 2 + oy, 3, 1);
    f(P.outline, 11, 3 + oy, 1, 1);
    f(P.outline, 12, 4 + oy, 1, 2);
    f(P.outline, 2, 6 + oy, 10, 1);
    f(body, 3, 2 + oy, 5, 4);
    f(body, 2, 3 + oy, 1, 3);
    f(body, 8, 3 + oy, 3, 3);
    f(body, 11, 4 + oy, 1, 2);
    f(shade, 3, 5 + oy, 8, 1);
    f('#ffffff', 4, 2 + oy, 2, 1);
  };
  switch (type) {
    case 'sunny': {
      f('#f08a3c', 4, 2, 5, 7);
      f('#f08a3c', 3, 3, 7, 5);
      f(P.yellow, 4, 3, 5, 5);
      f('#fff3b0', 5, 4, 2, 2);
      for (const [a, b] of [[6, 0], [6, 10], [1, 5], [11, 5], [2, 1], [10, 1], [2, 9], [10, 9]]) f('#f08a3c', a, b);
      break;
    }
    case 'cloudy':
      f(P.yellow, 8, 0, 4, 3);
      cloud('#e6e9f0', '#b9bfcc', 2);
      break;
    case 'rain':
      cloud('#c9d0dc', '#9aa3b4');
      for (const [a, b] of [[3, 8], [6, 9], [9, 8], [4, 10], [10, 10]]) f(P.waterLight, a, b, 1, 1);
      f(P.water, 6, 10);
      break;
    case 'storm':
      cloud('#8f95a8', '#6d7286');
      f(P.yellow, 6, 7, 2, 1);
      f(P.yellow, 5, 8, 2, 1);
      f(P.yellow, 6, 9, 2, 1);
      f(P.yellow, 5, 10, 1, 1);
      f(P.waterLight, 3, 9);
      f(P.waterLight, 10, 8);
      break;
    case 'wind':
      f('#dfe8ef', 1, 2, 8, 1);
      f('#dfe8ef', 9, 1, 2, 1);
      f('#dfe8ef', 3, 5, 9, 1);
      f('#dfe8ef', 12, 4, 1, 1);
      f('#dfe8ef', 0, 8, 7, 1);
      f('#dfe8ef', 7, 9, 2, 1);
      f('#3f9049', 10, 8, 2, 1);
      f('#62b257', 11, 7, 1, 1);
      break;
    case 'fog':
      for (const [a, b, w] of [[1, 2, 10], [3, 4, 10], [0, 6, 11], [2, 8, 10]]) f('#c9ccd6', a, b, w, 1);
      f('#e9ebf0', 4, 2, 4, 1);
      f('#e9ebf0', 2, 6, 3, 1);
      break;
    case 'snow':
      cloud('#eef2f8', '#c6cfdc');
      for (const [a, b] of [[3, 8], [7, 9], [10, 8], [5, 10]]) {
        f('#ffffff', a, b);
        f('#cfe4ff', a + 1, b);
      }
      break;
    default:
      f(P.textSoft, 5, 3, 3, 5);
  }
}
