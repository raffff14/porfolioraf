// End-of-day earnings sheet (opaque). Lines tick in one by one and the total counts up;
// confirm skips the animation, then closes and calls onDone().
// new ShippingSummaryScene(game, { lines: [{id, qty, quality, value}], total, onDone, title? })
import { drawPanel } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { drawItemIcon } from '../gfx/icons.js';
import { getItem, QUALITY } from '../data/items.js';
import { drawHintBar, formatMoney } from '../ui/Tooltip.js';
import { hashString } from '../core/util.js';

const PW = 260;
const ROW = 18;
const ROWS = 8;
const LINE_DELAY = 0.12;
const COUNT_TIME = 0.9;

export class ShippingSummaryScene {
  constructor(game, { lines = [], total = 0, onDone = null, title = 'Shipped today' } = {}) {
    this.game = game;
    this.opaque = true;
    this.lines = lines;
    this.total = total;
    this.onDone = onDone;
    this.title = title;
    this.t = 0;
    this.scroll = 0;
    this.closed = false;
  }

  get revealEnd() {
    return this.lines.length * LINE_DELAY;
  }
  get done() {
    return this.t >= this.revealEnd + COUNT_TIME;
  }

  finish() {
    if (this.closed) return;
    this.closed = true;
    this.game.pop(this);
    this.onDone?.();
  }

  /** The total as it counts up (ease-out over COUNT_TIME once every line is in). */
  get shownTotal() {
    const p = Math.max(0, Math.min(1, (this.t - this.revealEnd) / COUNT_TIME));
    return Math.round(this.total * (1 - (1 - p) ** 3));
  }

  /** A soft tick while the total climbs, rising in pitch, and a coin when it lands. */
  tickSound() {
    const shown = this.shownTotal;
    if (this.lastShown == null) this.lastShown = shown;
    if (shown !== this.lastShown && this.t - (this.lastTick ?? -1) >= 0.06) {
      this.lastTick = this.t;
      const p = this.total > 0 ? shown / this.total : 1;
      this.game.sfx?.('ui_move', { volume: 0.35, pitch: 0.85 + p * 0.5 });
    }
    if (shown !== this.lastShown && shown === this.total && this.total > 0) this.game.sfx?.('coin');
    this.lastShown = shown;
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    this.tickSound();
    if (blocked) return;
    const input = this.game.input;
    const shown = Math.min(this.lines.length, Math.floor(this.t / LINE_DELAY) + 1);
    if (!this.done) this.scroll = Math.max(0, shown - ROWS);
    else {
      const maxScroll = Math.max(0, this.lines.length - ROWS);
      if (input.nav('up')) this.scroll = Math.max(0, this.scroll - 1);
      if (input.nav('down')) this.scroll = Math.min(maxScroll, this.scroll + 1);
      if (input.mouse.wheel) this.scroll = Math.max(0, Math.min(maxScroll, this.scroll + input.mouse.wheel));
    }
    if (input.confirmPressed() || input.pressed('cancel') || input.mouse.clicked) {
      if (!this.done) this.t = this.revealEnd + COUNT_TIME;
      else this.finish();
    }
  }

  render(ctx) {
    const g = this.game;
    // night sky backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, g.height);
    grad.addColorStop(0, '#141026');
    grad.addColorStop(1, '#2b2147');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, g.width, g.height);
    for (let i = 0; i < 60; i++) {
      const h = hashString(`star${i}`);
      const sx = h % g.width;
      const sy = (h >>> 9) % Math.floor(g.height * 0.8);
      const tw = Math.sin(this.t * 2 + i) > 0.6 ? '#fff6d8' : '#8f86b8';
      ctx.fillStyle = tw;
      ctx.fillRect(sx, sy, 1, 1);
    }

    const rows = Math.min(ROWS, Math.max(1, this.lines.length));
    const PH = 30 + rows * ROW + 34;
    const x = Math.round((g.width - PW) / 2);
    const y = Math.round((g.height - PH) / 2) - 8;
    drawPanel(ctx, x, y, PW, PH, 'wood');
    drawText(ctx, this.title, x + PW / 2, y + 10, { color: P.frame, align: 'center' });

    const lx = x + 14;
    const ly = y + 24;
    const lw = PW - 28;
    if (!this.lines.length) {
      drawText(ctx, 'Nothing was shipped today.', x + PW / 2, ly + 5, { color: P.textSoft, align: 'center' });
    }
    const shown = Math.min(this.lines.length, Math.floor(this.t / LINE_DELAY) + 1);
    for (let k = 0; k < ROWS; k++) {
      const i = this.scroll + k;
      if (i >= shown) break;
      const l = this.lines[i];
      const ry = ly + k * ROW;
      if (k % 2 === 0) {
        ctx.fillStyle = 'rgba(227,204,158,0.55)';
        ctx.fillRect(lx, ry, lw, ROW);
      }
      drawItemIcon(ctx, l.id, lx + 1, ry + 1, { quality: l.quality });
      const q = l.quality ? `${QUALITY[l.quality]?.name || ''} ` : '';
      drawText(ctx, l.label || `${q}${getItem(l.id)?.name || l.id}`, lx + 20, ry + 6, { color: P.text }); // label: e.g. the market stall line
      drawText(ctx, `x${l.qty}`, lx + lw - 58, ry + 6, { color: P.textSoft, align: 'right' });
      drawText(ctx, formatMoney(l.value), lx + lw - 2, ry + 6, { color: P.goldDark, align: 'right' });
    }
    if (this.done && this.lines.length > ROWS) {
      if (this.scroll > 0) drawText(ctx, '\u25b2', x + PW - 10, ly - 8, { color: P.frame });
      if (this.scroll + ROWS < this.lines.length) drawText(ctx, '\u25bc', x + PW - 10, ly + ROWS * ROW + 1, { color: P.frame });
    }

    // total
    const ty = ly + rows * ROW + 8;
    ctx.fillStyle = P.frame;
    ctx.fillRect(lx, ty - 3, lw, 1);
    const shownTotal = this.shownTotal;
    drawText(ctx, 'Total', lx + 2, ty + 4, { color: P.text });
    drawText(ctx, formatMoney(shownTotal), lx + lw - 2, ty + 4, { color: P.goldDark, align: 'right', scale: 1 });

    if (g.top === this) drawHintBar(ctx, g, [['interact', this.done ? 'Continue' : 'Skip']]);
  }
}
