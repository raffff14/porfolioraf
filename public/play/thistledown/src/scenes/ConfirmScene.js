// Small yes/no (or n-way) question overlay.
// new ConfirmScene(game, { title, message?, options: [{label, value}], onChoose(value), cancelValue?, index? })
// Cancel chooses `cancelValue` (default: the last option's value).
import { Menu } from '../ui/Menu.js';
import { drawPanel } from '../ui/frame.js';
import { drawText, wrap, measure, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { uiSound } from '../ui/sounds.js';

export class ConfirmScene {
  constructor(game, { title = null, message = null, options = [], onChoose = null, cancelValue, index = 0 } = {}) {
    this.game = game;
    this.opaque = false;
    this.message = message;
    this.onChoose = onChoose;
    const opts = options.length ? options : [{ label: 'OK', value: true }];
    this.cancelValue = cancelValue !== undefined ? cancelValue : opts[opts.length - 1].value;
    const width = Math.max(120, ...opts.map((o) => measure(o.label) + 40), title ? measure(title) + 30 : 0);
    this.menu = new Menu(
      opts.map((o) => ({ label: o.label, enabled: o.enabled, onSelect: () => this.choose(o.value) })),
      { width, title },
    );
    this.menu.index = Math.min(opts.length - 1, Math.max(0, index));
    this.done = false;
  }

  choose(value) {
    if (this.done) return;
    this.done = true;
    this.game.pop(this);
    this.onChoose?.(value);
  }

  update(dt, { blocked } = {}) {
    if (blocked || this.done) return;
    const input = this.game.input;
    if (input.pressed('cancel')) {
      uiSound(this.game, 'ui_back');
      this.choose(this.cancelValue);
      return;
    }
    this.menu.update(input);
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.45)';
    ctx.fillRect(0, 0, g.width, g.height);
    let lines = [];
    let bh = 0;
    const bw = Math.min(g.width - 20, 230);
    if (this.message) {
      lines = wrap(this.message, bw - 20);
      bh = lines.length * LINE_HEIGHT + 12;
    }
    const total = bh + (bh ? 4 : 0) + this.menu.height;
    const top = Math.round((g.height - total) / 2);
    if (bh) {
      const bx = Math.round((g.width - bw) / 2);
      drawPanel(ctx, bx, top, bw, bh, 'wood');
      lines.forEach((l, i) => drawText(ctx, l, g.width / 2, top + 7 + i * LINE_HEIGHT, { color: P.text, align: 'center' }));
    }
    this.menu.render(ctx, Math.round((g.width - this.menu.width) / 2), top + bh + (bh ? 4 : 0));
  }
}
