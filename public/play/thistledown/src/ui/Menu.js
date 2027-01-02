import { drawText, fitText, measure } from '../gfx/font.js';
import { drawPanel, drawCaret, drawScrollbar, drawMoreArrows } from './frame.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';

/**
 * Vertical menu usable by keyboard, gamepad and mouse.
 * item: { label, onSelect?, enabled? (bool|fn), value?: () => string, onLeft?, onRight?, hint?,
 *         reason?: string|fn (P2-E: why a disabled item is disabled; shown greyed on its row) }
 * M8: plays ui_move / ui_select through `sound` (default Menu.defaultSound: the running game's sfx, if any).
 * P2-E: the highlight glides between rows, the caret bobs, mouse-over rows get a hover wash, and long menus
 * scroll (opts.maxRows, or whatever fits the screen) with a scroll bar and ▲/▼ markers.
 */
export class Menu {
  constructor(items, { rowH = 14, width = 160, title = null, style = 'wood', sound = null, maxRows = 0 } = {}) {
    this.items = items;
    this.sound = typeof sound === 'function' ? sound : (id) => Menu.defaultSound(id);
    this.index = 0;
    this.rowH = rowH;
    this.width = width;
    this.title = title;
    this.style = style;
    this.maxRows = maxRows > 0 ? maxRows : 0;
    this.scroll = 0;
    this.hover = -1;
    this.rects = [];
    this.pool = []; // reused row rects (no per-frame allocation)
    this.x = 0;
    this.y = 0;
    this.selY = null; // eased highlight position (render-only)
    this.lastT = null;
    this.skipToEnabled(1);
  }

  isEnabled(item) {
    return typeof item.enabled === 'function' ? item.enabled() : item.enabled !== false;
  }

  reasonOf(item) {
    const r = typeof item.reason === 'function' ? item.reason() : item.reason;
    return r ? String(r) : '';
  }

  skipToEnabled(dir) {
    for (let i = 0; i < this.items.length; i++) {
      if (this.isEnabled(this.items[this.index])) return;
      this.index = (this.index + dir + this.items.length) % this.items.length;
    }
  }

  move(dir) {
    const n = this.items.length;
    for (let i = 0; i < n; i++) {
      this.index = (this.index + dir + n) % n;
      if (this.isEnabled(this.items[this.index])) return;
    }
  }

  /** Rows shown at once: every row, unless maxRows or the screen height says fewer. */
  get visibleRows() {
    const n = this.items.length;
    let cap = this.maxRows || n;
    const H = Menu.screenHeight();
    if (H > 0) cap = Math.min(cap, Math.max(3, Math.floor((H - 24 - (this.title ? 16 : 0) - 12) / this.rowH)));
    return Math.max(1, Math.min(n, cap));
  }

  get height() {
    return this.visibleRows * this.rowH + 12 + (this.title ? 16 : 0);
  }

  /** Keep the selected row inside the visible window. */
  clampScroll() {
    const vis = this.visibleRows;
    const n = this.items.length;
    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + vis) this.scroll = this.index - vis + 1;
    this.scroll = Math.max(0, Math.min(Math.max(0, n - vis), this.scroll));
  }

  play(id) {
    try {
      this.sound?.(id);
    } catch {
      /* audio never breaks a menu */
    }
  }

  /** Returns true if the menu consumed an action this tick. */
  update(input) {
    const before = this.index;
    if (input.nav('up')) this.move(-1);
    if (input.nav('down')) this.move(1);
    const item = this.items[this.index];
    if (item && this.isEnabled(item)) {
      if (input.nav('left') && item.onLeft) {
        item.onLeft();
        this.play('ui_move');
      }
      if (input.nav('right') && item.onRight) {
        item.onRight();
        this.play('ui_move');
      }
    }
    // Mouse
    const m = input.mouse;
    if (m.wheel && this.items.length > this.visibleRows) {
      this.scroll = Math.max(0, Math.min(this.items.length - this.visibleRows, this.scroll + Math.sign(m.wheel)));
    }
    if (m.moved || m.clicked) {
      this.hover = -1;
      this.rects.forEach((r, i) => {
        if (!r || !pointInRect(m.x, m.y, r)) return;
        this.hover = i;
        if (!this.isEnabled(this.items[i])) return;
        this.index = i;
        if (m.clicked) {
          this.play('ui_select');
          const it = this.items[i];
          if (it.onRight && it.value && m.x > r.x + r.w / 2) it.onRight();
          else if (it.onLeft && it.value && m.x <= r.x + r.w / 2 && !it.onSelect) it.onLeft();
          else it.onSelect?.();
        }
      });
    }
    if (this.index !== before) {
      this.play('ui_move');
      if (!m.wheel) this.clampScroll();
    }
    if (input.confirmPressed() && item && this.isEnabled(item)) {
      this.play('ui_select');
      if (item.onSelect) item.onSelect();
      else item.onRight?.();
      return true;
    }
    return false;
  }

  render(ctx, x, y) {
    this.x = Math.round(x);
    this.y = Math.round(y);
    const t = Menu.clock();
    const dt = this.lastT == null ? 1 : Math.max(0, Math.min(0.1, t - this.lastT));
    this.lastT = t;
    if (this.hover < 0) this.clampScroll(); // keyboard/pad users always see the selected row
    drawPanel(ctx, this.x, this.y, this.width, this.height, this.style);
    let cy = this.y + 8;
    const dark = this.style === 'dark';
    if (this.title) {
      drawText(ctx, fitText(this.title, this.width - 16), this.x + this.width / 2, cy + 1, { color: dark ? P.highlight : P.frame, align: 'center' });
      cy += 16;
      ctx.fillStyle = dark ? P.uiDarkEdge : P.parchmentDark;
      ctx.fillRect(this.x + 10, cy - 5, this.width - 20, 1);
    }
    const vis = this.visibleRows;
    const scrolls = this.items.length > vis;
    const rowW = this.width - 12 - (scrolls ? 5 : 0);
    const listTop = cy;
    // the highlight glides to the selected row (a few frames), then sits on it
    const targetY = listTop + (this.index - this.scroll) * this.rowH;
    const selVisible = this.index >= this.scroll && this.index < this.scroll + vis;
    if (this.selY == null || !selVisible || Math.abs(this.selY - targetY) > this.rowH * 4) this.selY = targetY;
    else this.selY += (targetY - this.selY) * Math.min(1, dt * 22);
    if (Math.abs(this.selY - targetY) < 0.5) this.selY = targetY;
    this.rects.length = this.items.length;
    for (let i = 0; i < this.items.length; i++) this.rects[i] = null;
    if (selVisible && this.items[this.index]) drawPanel(ctx, this.x + 6, Math.round(this.selY), rowW, this.rowH - 1, 'select');
    for (let k = 0; k < vis; k++) {
      const i = this.scroll + k;
      const item = this.items[i];
      if (!item) break;
      const r = this.pool[k] || (this.pool[k] = { x: 0, y: 0, w: 0, h: 0 });
      r.x = this.x + 6;
      r.y = cy;
      r.w = rowW;
      r.h = this.rowH;
      this.rects[i] = r;
      const enabled = this.isEnabled(item);
      const selected = i === this.index;
      if (!selected && i === this.hover) drawPanel(ctx, r.x, r.y, r.w, r.h - 1, dark ? 'select' : 'hover');
      const ty = r.y + Math.floor((this.rowH - 7) / 2);
      const color = !enabled ? (dark ? '#7d6f8a' : P.textDisabled) : selected ? P.text : dark ? P.parchment : P.text;
      if (selected && Math.abs(this.selY - r.y) < 1) drawCaret(ctx, r.x + 3, ty + 1, t, P.frame);
      let right = 0;
      if (item.value) {
        const v = item.value();
        const arrows = item.onLeft || item.onRight;
        right = drawText(ctx, arrows ? `\u25c0 ${v} \u25b6` : v, r.x + r.w - 4, ty, { color, align: 'right' }) + 6;
      } else if (!enabled) {
        const why = this.reasonOf(item);
        if (why) {
          const room = Math.max(0, r.w - 16 - measure(item.label) - 8);
          const s = fitText(why, room);
          if (s) right = drawText(ctx, s, r.x + r.w - 4, ty, { color: dark ? '#6d6078' : '#b8a07a', align: 'right' }) + 6;
        }
      }
      drawText(ctx, fitText(item.label, r.w - 16 - right), r.x + 12, ty, { color });
      cy += this.rowH;
    }
    if (scrolls) {
      drawScrollbar(ctx, this.x + this.width - 10, listTop + 1, vis * this.rowH - 2, this.scroll, vis, this.items.length);
      drawMoreArrows(ctx, this.x + this.width / 2, listTop - 1, listTop + vis * this.rowH + 4, this.scroll > 0, this.scroll + vis < this.items.length, t, dark ? P.highlight : P.frame);
    }
  }

  get hint() {
    const it = this.items[this.hover >= 0 ? this.hover : this.index];
    if (it && !this.isEnabled(it)) return this.reasonOf(it) || it.hint || null;
    return this.items[this.index]?.hint || null;
  }
}

/** The running game's sound hook (main.js sets window.__game); a no-op without audio. */
Menu.defaultSound = (id) => globalThis.__game?.sfx?.(id);
/** Animation clock (the running game's time; 0 in tests). */
Menu.clock = () => (Number.isFinite(globalThis.__game?.time) ? globalThis.__game.time : 0);
/** Screen height for the auto row limit (0 = unknown: no limit). */
Menu.screenHeight = () => (Number.isFinite(globalThis.__game?.height) ? globalThis.__game.height : 0);
