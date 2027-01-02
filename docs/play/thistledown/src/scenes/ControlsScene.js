// Key remapping screen. Gamepad layout is fixed and shown as a note.
import { Menu } from '../ui/Menu.js';
import { drawPanel } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { REMAPPABLE, ACTION_LABELS, keyLabel, rebind, defaultKeys } from '../core/bindings.js';

export class ControlsScene {
  constructor(game) {
    this.game = game;
    this.opaque = false;
    this.waiting = null;
    const keys = () => this.game.settings.data.keys;
    const items = REMAPPABLE.map((action) => ({
      label: ACTION_LABELS[action],
      value: () => {
        const [a, b] = keys()[action] || [];
        return b ? `${keyLabel(a)} / ${keyLabel(b)}` : keyLabel(a);
      },
      onSelect: () => this.capture(action),
    }));
    items.push({
      label: 'Reset to defaults',
      onSelect: () => {
        this.game.settings.set('keys', defaultKeys());
        this.game.toast('Controls reset to defaults');
      },
    });
    items.push({ label: 'Back', onSelect: () => this.game.pop(this) });
    this.menu = new Menu(items, { width: 250, title: 'Controls', rowH: 13 });
  }

  capture(action) {
    this.waiting = action;
    this.game.input.captureNextKey((code) => {
      if (this.waiting !== action) return;
      this.waiting = null;
      if (code === 'Escape') return; // cancelled
      const next = rebind(this.game.settings.data.keys, action, code);
      this.game.settings.set('keys', next);
      this.game.toast(`${ACTION_LABELS[action]}: ${keyLabel(code)}`);
    });
  }

  update(dt, { blocked } = {}) {
    if (blocked) return;
    const input = this.game.input;
    if (this.waiting) {
      // Gamepad B (or a mouse click) also cancels a pending capture.
      if (input.pressed('cancel') || input.mouse.clicked) {
        input.capture = null;
        this.waiting = null;
      }
      return;
    }
    if (input.pressed('cancel')) {
      this.game.pop(this);
      return;
    }
    this.menu.update(input);
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.55)';
    ctx.fillRect(0, 0, g.width, g.height);
    const mx = Math.round((g.width - this.menu.width) / 2);
    const my = Math.max(4, Math.round((g.height - this.menu.height - 34) / 2));
    this.menu.render(ctx, mx, my);

    const ny = my + this.menu.height + 4;
    const nw = Math.min(g.width - 8, 340);
    drawPanel(ctx, Math.round((g.width - nw) / 2), ny, nw, 28, 'dark');
    drawText(ctx, 'Pad: A interact  X use  Y bag  B back  RT run', g.width / 2, ny + 5, { color: P.parchment, align: 'center' });
    drawText(ctx, 'LB/RB item  Start pause  Select map  Stick move', g.width / 2, ny + 16, { color: P.parchment, align: 'center' });

    if (this.waiting) {
      const text = `Press a key for "${ACTION_LABELS[this.waiting]}"...`;
      const w = Math.min(g.width - 16, 300);
      const x = Math.round((g.width - w) / 2);
      const y = Math.round(g.height / 2 - 22);
      drawPanel(ctx, x, y, w, 44, 'wood');
      drawText(ctx, text, g.width / 2, y + 11, { color: P.text, align: 'center' });
      drawText(ctx, '(Esc cancels)', g.width / 2, y + 25, { color: P.textSoft, align: 'center' });
    }
  }
}
