// M8 audio settings: Master, Music, Sound effects and Ambience sliders (0-100 in steps of 10) and Mute.
// Keyboard/pad: up/down choose, left/right change, Interact toggles Mute or goes Back. Mouse: click or drag a bar.
// Writes settings.volume = { master, music, sfx, ambience } (0..1) and settings.muted, and tells game.audio.
import { drawPanel } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { navSounds, uiSound } from '../ui/sounds.js';

export const VOLUME_DEFAULTS = { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6 };
const CHANNELS = [
  { key: 'master', label: 'Master' },
  { key: 'music', label: 'Music' },
  { key: 'sfx', label: 'Sound effects' },
  { key: 'ambience', label: 'Ambience' },
];
const STEP = 0.1;
const ROW = 16;
const W = 236;
const BAR_W = 100;

const clamp01 = (v) => Math.max(0, Math.min(1, Math.round((Number.isFinite(+v) ? +v : 0) * 10) / 10));

/** The saved volumes, filled with defaults and clamped. */
export function readVolumes(settings) {
  const v = settings?.data?.volume || {};
  const out = {};
  for (const c of CHANNELS) out[c.key] = clamp01(v[c.key] ?? VOLUME_DEFAULTS[c.key]);
  return out;
}

export class AudioSettingsScene {
  constructor(game) {
    this.game = game;
    this.opaque = false;
    this.index = 0;
    this.rects = [];
    this.drag = null; // channel key being dragged with the mouse
    this.rows = [...CHANNELS.map((c) => ({ kind: 'slider', ...c })), { kind: 'mute', label: 'Mute all' }, { kind: 'back', label: 'Back' }];
  }

  get volumes() {
    return readVolumes(this.game.settings);
  }

  get muted() {
    return !!this.game.settings?.data?.muted;
  }

  setVolume(key, value) {
    const v = { ...this.volumes, [key]: clamp01(value) };
    if (v[key] === this.volumes[key]) return false;
    this.game.settings?.set?.('volume', v);
    try {
      this.game.audio?.setVolumes?.(v);
    } catch {
      /* no audio yet */
    }
    if (key === 'sfx' || key === 'master') uiSound(this.game, 'ui_select'); // hear the new level
    return true;
  }

  toggleMute() {
    const m = !this.muted;
    this.game.settings?.set?.('muted', m);
    try {
      this.game.audio?.setMuted?.(m);
    } catch {
      /* no audio yet */
    }
    if (!m) uiSound(this.game, 'ui_select');
  }

  close() {
    uiSound(this.game, 'ui_back');
    this.game.pop(this);
  }

  activate(row) {
    if (row.kind === 'mute') this.toggleMute();
    else if (row.kind === 'back') this.close();
  }

  update(dt, { blocked } = {}) {
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('cancel') || input.pressed('pause')) return this.close();
    const n = this.rows.length;
    const before = this.index;
    if (input.nav('up')) this.index = (this.index - 1 + n) % n;
    if (input.nav('down')) this.index = (this.index + 1) % n;
    if (this.index !== before) uiSound(this.game, 'ui_move');
    const row = this.rows[this.index];
    if (row.kind === 'slider') {
      if (input.nav('left') && this.setVolume(row.key, this.volumes[row.key] - STEP) && row.key !== 'sfx' && row.key !== 'master') uiSound(this.game, 'ui_move');
      if (input.nav('right') && this.setVolume(row.key, this.volumes[row.key] + STEP) && row.key !== 'sfx' && row.key !== 'master') uiSound(this.game, 'ui_move');
    } else if (row.kind === 'mute' && (input.nav('left') || input.nav('right'))) this.toggleMute();

    const m = input.mouse || {};
    if (this.drag) {
      if (!m.down) this.drag = null;
      else this.setFromMouse(this.drag, m.x);
    }
    if (m.moved || m.clicked) {
      for (const r of this.rects) {
        if (!pointInRect(m.x, m.y, r)) continue;
        if (this.index !== r.i) {
          this.index = r.i;
          uiSound(this.game, 'ui_move');
        }
        if (m.clicked) {
          const target = this.rows[r.i];
          if (r.kind === 'bar') {
            this.drag = target.key;
            this.setFromMouse(target.key, m.x);
          } else if (target.kind !== 'slider') {
            uiSound(this.game, 'ui_select');
            this.activate(target);
          }
        }
        break;
      }
      if (m.clicked) return;
    }
    if (input.confirmPressed()) {
      if (row.kind !== 'slider') {
        navSounds(this.game, { move: false, back: false, click: false });
        this.activate(row);
      }
    }
  }

  setFromMouse(key, mx) {
    const bar = this.rects.find((r) => r.kind === 'bar' && this.rows[r.i].key === key);
    if (!bar) return;
    this.setVolume(key, (mx - bar.x - 2) / (bar.w - 4));
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.55)';
    ctx.fillRect(0, 0, g.width, g.height);
    const h = 24 + this.rows.length * ROW + 10;
    const x = Math.round((g.width - W) / 2);
    const y = Math.round((g.height - h) / 2) - 6;
    drawPanel(ctx, x, y, W, h, 'wood');
    drawText(ctx, 'Audio', x + W / 2, y + 9, { color: P.frame, align: 'center' });
    const vols = this.volumes;
    const muted = this.muted;
    this.rects = [];
    this.rows.forEach((row, i) => {
      const ry = y + 24 + i * ROW;
      const rx = x + 8;
      const rw = W - 16;
      const sel = i === this.index;
      if (sel) drawPanel(ctx, rx, ry, rw, ROW - 2, 'select');
      if (sel) drawText(ctx, '\u25b6', rx + 3, ry + 3, { color: P.frame });
      this.rects.push({ x: rx, y: ry, w: rw, h: ROW - 2, kind: 'row', i });
      if (row.kind === 'back') {
        drawText(ctx, row.label, rx + 12, ry + 3, { color: P.text });
        return;
      }
      drawText(ctx, row.label, rx + 12, ry + 3, { color: P.text });
      if (row.kind === 'mute') {
        drawText(ctx, muted ? '\u25c0 On \u25b6' : '\u25c0 Off \u25b6', rx + rw - 4, ry + 3, { color: muted ? P.red : P.text, align: 'right' });
        return;
      }
      const v = vols[row.key];
      const bx = rx + rw - BAR_W - 34;
      const by = ry + 4;
      ctx.fillStyle = P.outline;
      ctx.fillRect(bx - 1, by - 1, BAR_W + 2, 7);
      ctx.fillStyle = P.parchmentDark;
      ctx.fillRect(bx, by, BAR_W, 5);
      ctx.fillStyle = muted ? P.textSoft : P.goldDark;
      ctx.fillRect(bx, by, Math.round(BAR_W * v), 5);
      for (let k = 1; k < 10; k++) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(bx + Math.round((BAR_W * k) / 10), by, 1, 5);
      }
      ctx.fillStyle = P.white;
      ctx.fillRect(bx + Math.round(BAR_W * v) - 1, by - 2, 3, 9);
      drawText(ctx, `${Math.round(v * 100)}%`, rx + rw - 4, ry + 3, { color: muted ? P.textSoft : P.text, align: 'right' });
      // the bar is listed before the row so a click on it lands on the bar
      this.rects.splice(this.rects.length - 1, 0, { x: bx - 2, y: ry, w: BAR_W + 4, h: ROW - 2, kind: 'bar', i });
    });
    if (g.top === this) drawHintBar(ctx, g, [['up', 'choose'], ['left', 'change'], ['cancel', 'back']], { mouse: 'Click or drag a bar' });
  }
}
