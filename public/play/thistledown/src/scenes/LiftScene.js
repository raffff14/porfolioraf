// M5 lift: pick a floor you have reached (every 5th floor, plus 0 = the Ridge entrance).
// new LiftScene(game, world). Reads world.liftFloors() → [0, 5, 10, ...]; picking calls world.takeLift(n),
// which may return { ok, msg }. Arrows/mouse to choose, Interact or click to ride, Esc to close.
import { drawPanel } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { bandFor } from '../data/mines.js';

const COLS = 5;
const BW = 38;
const BH = 22;
const GAP = 4;

export class LiftScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.t = 0;
    this.floors = readFloors(world);
    const here = currentFloor(world);
    const at = this.floors.indexOf(here);
    this.index = at >= 0 ? at : Math.max(0, this.floors.length - 1);
    this.here = here;
    this.rects = [];
    this.done = false;
  }

  close() {
    if (this.done) return;
    this.done = true;
    this.game.pop(this);
  }

  ride(floor) {
    if (this.done) return;
    if (floor === this.here) {
      this.game.toast?.(floor === 0 ? "You're already at the Ridge." : `You're already on floor ${floor}.`);
      return;
    }
    const fn = this.world?.takeLift;
    if (typeof fn !== 'function') {
      this.game.toast?.("The lift isn't working.");
      return;
    }
    this.close();
    let r;
    try {
      r = fn.call(this.world, floor);
    } catch {
      r = { ok: false, msg: "The lift isn't working." };
    }
    if (r && r.ok === false && r.msg) this.game.toast?.(r.msg);
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.done) return;
    const input = this.game.input;
    if (input.pressed('cancel') || input.pressed('pause')) {
      this.close();
      return;
    }
    const n = this.floors.length;
    if (!n) {
      if (input.confirmPressed?.() || input.mouse?.clicked) this.close();
      return;
    }
    const m = input.mouse || {};
    if (input.nav('left')) this.index = (this.index - 1 + n) % n;
    if (input.nav('right')) this.index = (this.index + 1) % n;
    if (input.nav('up') && this.index - COLS >= 0) this.index -= COLS;
    if (input.nav('down') && this.index + COLS < n) this.index += COLS;
    if (m.wheel) this.index = Math.max(0, Math.min(n - 1, this.index + Math.sign(m.wheel)));
    for (const r of this.rects) {
      if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) this.index = r.i;
    }
    const clicked = m.clicked && this.rects.some((r) => r.i === this.index && pointInRect(m.x, m.y, r));
    if (input.confirmPressed() || input.pressed('interact') || clicked) this.ride(this.floors[this.index]);
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    const n = this.floors.length;
    const cols = Math.max(1, Math.min(COLS, n));
    const rows = Math.max(1, Math.ceil(n / COLS));
    const pw = Math.max(150, cols * BW + (cols - 1) * GAP + 24);
    const ph = 30 + rows * BH + (rows - 1) * GAP + 22;
    const x = Math.round((g.width - pw) / 2);
    const y = Math.round((g.height - ph) / 2) - 6;
    drawPanel(ctx, x, y, pw, ph, 'wood');
    drawText(ctx, 'Lift', x + 10, y + 8, { color: P.frame });
    drawText(ctx, 'Where to?', x + pw - 10, y + 8, { color: P.textSoft, align: 'right' });
    this.rects = [];
    if (!n) {
      drawText(ctx, 'No floors reached yet.', x + pw / 2, y + 30, { color: P.textSoft, align: 'center' });
    }
    const gridW = cols * BW + (cols - 1) * GAP;
    const gx = x + Math.round((pw - gridW) / 2);
    const gy = y + 24;
    this.floors.forEach((f, i) => {
      const r = { x: gx + (i % COLS) * (BW + GAP), y: gy + Math.floor(i / COLS) * (BH + GAP), w: BW, h: BH, i };
      this.rects.push(r);
      const sel = i === this.index;
      const here = f === this.here;
      drawPanel(ctx, r.x, r.y, r.w, r.h, sel ? 'select' : 'paper');
      drawText(ctx, f === 0 ? 'Ridge' : String(f), r.x + r.w / 2, r.y + 4, { color: here ? P.textSoft : P.text, align: 'center' });
      if (f > 0) {
        const tier = safeBand(f)?.tier ?? 0;
        ctx.fillStyle = ['#8a6a48', '#6aa6c8', '#d0603a'][tier] || P.textSoft;
        ctx.fillRect(r.x + 6, r.y + r.h - 6, r.w - 12, 2);
      } else {
        ctx.fillStyle = '#5c9a4a';
        ctx.fillRect(r.x + 6, r.y + r.h - 6, r.w - 12, 2);
      }
      if (here) {
        // a small 'you are here' pip
        ctx.fillStyle = P.outline;
        ctx.fillRect(r.x + 3, r.y + 3, 4, 4);
        ctx.fillStyle = P.highlight;
        ctx.fillRect(r.x + 4, r.y + 4, 2, 2);
      }
    });
    // footer: the band of the selected floor
    const f = this.floors[this.index];
    const label = f === undefined ? '' : f === 0 ? 'Greystone Ridge - the mine entrance' : `Floor ${f}: ${safeBand(f)?.name || ''}`;
    if (label) drawText(ctx, label, x + pw / 2, y + ph - 14, { color: P.text, align: 'center' });
    if (g.top === this) {
      drawHintBar(ctx, g, [
        ['interact', 'Ride'],
        ['cancel', 'Close'],
      ]);
    }
  }
}

function readFloors(world) {
  let list = [];
  try {
    list = typeof world?.liftFloors === 'function' ? world.liftFloors() || [] : [];
  } catch {
    list = [];
  }
  const seen = new Set();
  const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0 || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }
  return out.sort((a, b) => a - b);
}

function currentFloor(world) {
  const f = world?.map?.mine?.floor;
  if (Number.isFinite(f)) return f;
  return world?.map?.id === 'ridge' ? 0 : -1;
}

function safeBand(f) {
  try {
    return bandFor(f);
  } catch {
    return null;
  }
}
