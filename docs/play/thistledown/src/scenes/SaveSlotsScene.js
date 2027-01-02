// Save slot picker for "Continue" (load) and "New Game" (new). Handles empty, damaged and recovered slots.
// M8: Use (C / pad X) or right-click on a slot opens its options: Export to a .json file on your own disk, or
// Import a .json file into the slot (asks before replacing a save). Files go through game.saves.exportSlot/importSlot.
import { Menu } from '../ui/Menu.js';
import { drawPanel } from '../ui/frame.js';
import { drawText, measure } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { formatPlayTime, pointInRect } from '../core/util.js';
import { SLOT_COUNT } from '../core/SaveManager.js';
import { PlayScene } from './PlayScene.js';
import { CharacterScene } from './CharacterScene.js';
import { DEFAULT_PROFILE, STARTER_OWNED } from '../data/wardrobe.js';
import { uiSound } from '../ui/sounds.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

function formatDate(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Save text to a file on the player's own disk (a download the player asked for). */
export function downloadText(filename, text) {
  const doc = globalThis.document;
  if (!doc || typeof Blob === 'undefined' || !globalThis.URL?.createObjectURL) return false;
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = doc.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** Ask the player to pick a .json file; calls onText(text) with its contents, or onError(msg). */
export function pickTextFile(onText, onError) {
  const doc = globalThis.document;
  if (!doc) return false;
  const input = doc.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.style.display = 'none';
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return onError?.('That file is too big to be a save.');
    file.text().then(onText, () => onError?.('That file could not be read.'));
  });
  doc.body.appendChild(input);
  input.click();
  return true;
}

export class SaveSlotsScene {
  constructor(game, mode = 'load') {
    this.game = game;
    this.mode = mode;
    this.opaque = false;
    this.index = 0;
    this.confirm = null;
    this.rects = [];
    this.refresh();
    if (mode === 'load') {
      const first = this.slots.findIndex((s) => !s.empty && !s.corrupt);
      if (first >= 0) this.index = first;
    } else {
      const firstEmpty = this.slots.findIndex((s) => s.empty);
      if (firstEmpty >= 0) this.index = firstEmpty;
    }
  }

  refresh() {
    this.slots = [];
    for (let i = 1; i <= SLOT_COUNT; i++) this.slots.push(this.game.saves.summary(i));
  }

  resume() {
    this.refresh();
  }

  start(slot, state) {
    this.game.transition(() => this.game.setScene(new PlayScene(this.game, { slot, state })));
  }

  /** M7: a new farm starts in the character creator; Esc there comes back to the slots. */
  create(slot) {
    this.confirm = null;
    const game = this.game;
    game.push(
      new CharacterScene(game, {
        mode: 'create',
        profile: DEFAULT_PROFILE,
        owned: STARTER_OWNED,
        onDone: (profile) => {
          if (profile) game.transition(() => game.setScene(new PlayScene(game, { slot, state: null, profile })));
        },
      }),
    );
  }

  select(i) {
    const s = this.slots[i];
    if (!s) return;
    if (this.mode === 'load') {
      if (s.empty) return uiSound(this.game, 'ui_error'), this.game.toast('That slot is empty.');
      if (s.corrupt) return uiSound(this.game, 'ui_error'), this.game.toast('That save is damaged and cannot be loaded.');
      const res = this.game.saves.read(s.slot);
      if (!res) {
        this.refresh();
        return this.game.toast('That save could not be read.');
      }
      if (res.recovered) this.game.toast('Restored from the backup copy.');
      return this.start(s.slot, res.envelope.state);
    }
    // new game
    if (s.empty) return this.create(s.slot);
    if (s.corrupt) {
      this.confirm = new Menu(
        [
          {
            label: 'Delete damaged save',
            onSelect: () => {
              this.game.saves.remove(s.slot);
              this.confirm = null;
              this.refresh();
              this.game.toast(`Slot ${s.slot} cleared.`);
            },
          },
          { label: 'Cancel', onSelect: () => (this.confirm = null) },
        ],
        { width: 190, title: `Slot ${s.slot} is damaged` },
      );
      this.confirm.index = 1;
      return;
    }
    this.confirm = new Menu(
      [
        { label: 'Start new game here', onSelect: () => this.create(s.slot) },
        { label: 'Cancel', onSelect: () => (this.confirm = null) },
      ],
      { width: 200, title: `Overwrite slot ${s.slot}?` },
    );
    this.confirm.index = 1;
  }

  /** M8: per-slot options (export / import). */
  options(i) {
    const s = this.slots[i];
    if (!s) return;
    const items = [];
    if (!s.empty && !s.corrupt) items.push({ label: 'Export to a file', onSelect: () => this.exportSlot(s) });
    items.push({ label: s.empty ? 'Import a save file here' : 'Import a file into this slot', onSelect: () => this.importInto(s) });
    items.push({ label: 'Cancel', onSelect: () => (this.confirm = null) });
    this.confirm = new Menu(items, { width: 210, title: `Slot ${s.slot}` });
    uiSound(this.game, 'ui_open');
  }

  exportSlot(s) {
    this.confirm = null;
    const r = this.game.saves.exportSlot?.(s.slot);
    if (!r?.ok) {
      uiSound(this.game, 'ui_error');
      return this.game.toast(r?.msg || 'Exporting is not available here.', 2.6);
    }
    if (!downloadText(r.filename, r.text)) {
      uiSound(this.game, 'ui_error');
      return this.game.toast('This browser cannot save files.', 2.6);
    }
    this.game.toast(`Exported slot ${s.slot} to ${r.filename}`, 3);
  }

  importInto(s) {
    const go = () => {
      this.confirm = null;
      const fail = (msg) => {
        uiSound(this.game, 'ui_error');
        this.game.toast(msg, 3);
      };
      const ok = pickTextFile((text) => {
        const r = this.game.saves.importSlot?.(s.slot, text);
        if (!r) return fail('Importing is not available here.');
        if (!r.ok) return fail(r.msg || 'That file is not a Thistledown Hollow save.');
        this.refresh();
        uiSound(this.game, 'ui_select');
        this.game.toast(r.msg || `Imported into slot ${s.slot}.`, 3);
      }, fail);
      if (!ok) fail('This browser cannot open files.');
    };
    if (s.empty) return go();
    this.confirm = new Menu(
      [
        { label: 'Replace it with a file', onSelect: go },
        { label: 'Cancel', onSelect: () => (this.confirm = null) },
      ],
      { width: 210, title: `Replace the save in slot ${s.slot}?` },
    );
    this.confirm.index = 1;
  }

  update(dt, { blocked } = {}) {
    if (blocked) return;
    const input = this.game.input;
    if (this.confirm) {
      if (input.pressed('cancel')) {
        uiSound(this.game, 'ui_back');
        this.confirm = null;
      } else this.confirm.update(input);
      return;
    }
    if (input.pressed('cancel')) {
      uiSound(this.game, 'ui_back');
      closeScene(this.game, this);
      return;
    }
    const n = this.slots.length;
    const before = this.index;
    if (input.nav('up')) this.index = (this.index - 1 + n) % n;
    if (input.nav('down')) this.index = (this.index + 1) % n;
    if (input.pressed('use')) return void this.options(this.index);
    const m = input.mouse;
    if (m.moved || m.clicked || m.rightClicked) {
      this.rects.forEach((r, i) => {
        if (!pointInRect(m.x, m.y, r)) return;
        this.index = i;
        if (m.rightClicked) this.options(i);
        else if (m.clicked) {
          uiSound(this.game, 'ui_select');
          this.select(i);
        }
      });
      if (m.clicked || m.rightClicked) return;
    }
    if (this.index !== before) uiSound(this.game, 'ui_move');
    if (input.confirmPressed()) {
      uiSound(this.game, 'ui_select');
      this.select(this.index);
    }
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.6)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in

    const title = this.mode === 'load' ? 'Continue' : 'New Game - choose a slot';
    const w = Math.min(g.width - 24, 300);
    const rowH = 50;
    const gap = 6;
    const totalH = 22 + SLOT_COUNT * (rowH + gap);
    const x = Math.round((g.width - w) / 2);
    let y = Math.max(6, Math.round((g.height - totalH) / 2));
    const tw = measure(title) + 24;
    drawPanel(ctx, Math.round((g.width - tw) / 2), y, tw, 18, 'wood');
    drawText(ctx, title, g.width / 2, y + 6, { color: P.frame, align: 'center' });
    y += 24;

    this.rects = [];
    this.slots.forEach((s, i) => {
      const r = { x, y, w, h: rowH };
      this.rects.push(r);
      const selected = i === this.index;
      drawPanel(ctx, x, y, w, rowH, 'wood');
      if (selected) {
        ctx.fillStyle = P.highlight;
        ctx.fillRect(x + 5, y + 5, 3, rowH - 10);
        drawText(ctx, '\u25b6', x - 8, y + rowH / 2 - 4, { color: P.highlight, shadow: P.outline });
      }
      const tx = x + 14;
      drawText(ctx, `Slot ${s.slot}`, tx, y + 9, { color: P.frame });
      if (s.empty) {
        drawText(ctx, 'Empty', tx, y + 24, { color: P.textSoft });
        if (this.mode === 'new') drawText(ctx, 'Start a new farm here', x + w - 12, y + 24, { color: P.textSoft, align: 'right' });
      } else if (s.corrupt) {
        drawText(ctx, 'Damaged save', tx, y + 24, { color: P.red });
        drawText(ctx, this.mode === 'new' ? 'Select to delete' : 'Cannot be loaded', x + w - 12, y + 24, { color: P.textSoft, align: 'right' });
      } else {
        const meta = s.meta || {};
        drawText(ctx, [meta.date, meta.location || 'Thistledown Hollow'].filter(Boolean).join('  -  '), tx, y + 22, { color: P.text });
        const topRight = [Number.isFinite(meta.money) ? `${meta.money}g` : null, formatPlayTime(meta.playTime || 0)].filter(Boolean).join('   ');
        drawText(ctx, topRight, x + w - 12, y + 9, { color: P.text, align: 'right' });
        // M7: who and which farm (absent on older saves)
        if (meta.name || meta.farm) {
          let who = [meta.name, meta.farm ? `${meta.farm} Farm` : null].filter(Boolean).join(' - ');
          const wx = tx + measure(`Slot ${s.slot}`) + 8;
          const room = x + w - 12 - measure(topRight) - 8 - wx;
          while (who.length > 1 && measure(who) > room) who = `${who.slice(0, -2)}.`;
          drawText(ctx, who, wx, y + 9, { color: P.goldDark });
        }
        drawText(ctx, formatDate(s.savedAt), x + w - 12, y + 22, { color: P.textSoft, align: 'right' });
        if (s.recovered) drawText(ctx, 'Recovered from backup', tx, y + 35, { color: P.goldDark });
      }
      y += rowH + gap;
    });

    drawText(ctx, 'Enter / E select    C options    Esc back', g.width / 2, Math.min(g.height - 12, y + 2), { color: P.parchment, align: 'center', shadow: P.outline });

    if (this.confirm) {
      ctx.fillStyle = 'rgba(18,12,24,0.45)';
      ctx.fillRect(0, 0, g.width, g.height);
      this.confirm.render(ctx, Math.round((g.width - this.confirm.width) / 2), Math.round((g.height - this.confirm.height) / 2));
    }
    panelOutro(ctx);
  }
}
