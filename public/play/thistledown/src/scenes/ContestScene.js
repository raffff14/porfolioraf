// M6 contest entry: pick up to `slots` items from the bag (one per bag slot) for a festival display or contest.
// new ContestScene(game, world, { title, slots, filter(id) -> bool, hint, onSubmit(ids, picks) })
//   ids   = item ids in pick order;  picks = [{ slot (bag index), id, quality }] (quality matters for judging).
// world.previewEntry?.(ids, picks) → { score, notes: [] } is shown live when present.
// Keys: arrows move, Interact picks/unpicks, Use submits (or the Submit button), Esc cancels (nothing submitted).
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawSlot, frameCell, CELL } from '../ui/ItemGrid.js';
import { drawHintBar, GOOD } from '../ui/Tooltip.js';
import { getItem, QUALITY } from '../data/items.js';

const COLS = 10;
const ROWS = 3;
const QUALITY_NAMES = QUALITY.map((q, i) => (i ? q.name : '')); // Fine, Prime, Heirloom (the game's own names)

export class ContestScene {
  constructor(game, world, { title = 'Enter the contest', slots = 1, filter = null, hint = '', onSubmit = null } = {}) {
    this.game = game;
    this.world = world;
    this.title = String(title || 'Enter the contest');
    this.slots = Math.max(1, Math.min(9, Math.floor(Number(slots)) || 1));
    this.filter = typeof filter === 'function' ? filter : () => true;
    this.hint = String(hint || '');
    this.onSubmit = onSubmit;
    this.opaque = false;
    this.picks = []; // bag slot indices
    this.index = 0; // cursor over eligible stacks; === eligible.length → Submit button
    this.scroll = 0;
    this.rects = [];
    this.done = false;
    this.t = 0;
  }

  /** Eligible bag stacks: [{ slot, id, qty, quality }] in bag order. */
  get eligible() {
    const slots = this.world?.inventory?.slots;
    if (!Array.isArray(slots)) return [];
    const out = [];
    slots.forEach((st, i) => {
      if (!st || !st.id || !(st.qty > 0)) return;
      let ok = false;
      try {
        ok = !!this.filter(st.id, st);
      } catch {
        ok = false;
      }
      if (ok) out.push({ slot: i, id: st.id, qty: st.qty, quality: st.quality || 0 });
    });
    return out;
  }

  pickList(list = this.eligible) {
    const by = new Map(list.map((e) => [e.slot, e]));
    this.picks = this.picks.filter((s) => by.has(s)); // a stack that left the bag drops out
    return this.picks.map((s) => by.get(s)).map((e) => ({ slot: e.slot, id: e.id, quality: e.quality }));
  }

  toggle(entry) {
    if (!entry) return;
    const at = this.picks.indexOf(entry.slot);
    if (at >= 0) this.picks.splice(at, 1);
    else if (this.picks.length < this.slots) this.picks.push(entry.slot);
    else this.game.toast?.(`Only ${this.slots} ${this.slots === 1 ? 'item' : 'items'} can be entered.`);
  }

  submit() {
    if (this.done) return;
    const picks = this.pickList();
    if (!picks.length) {
      this.game.toast?.('Pick something to enter first.');
      return;
    }
    this.done = true;
    this.game.pop(this);
    this.onSubmit?.(picks.map((p) => p.id), picks);
  }

  cancel() {
    if (this.done) return;
    this.done = true;
    this.game.pop(this);
  }

  preview(picks) {
    const fn = this.world?.previewEntry;
    if (typeof fn !== 'function' || !picks.length) return null;
    try {
      const r = fn.call(this.world, picks.map((p) => p.id), picks);
      return r && typeof r === 'object' ? r : null;
    } catch {
      return null;
    }
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.done) return;
    const input = this.game.input;
    if (input.pressed('cancel') || input.pressed('pause')) return this.cancel();
    const list = this.eligible;
    const n = list.length;
    const m = input.mouse || {};
    this.index = Math.max(0, Math.min(n, this.index));
    if (input.nav('left') && this.index > 0 && this.index < n) this.index -= 1;
    if (input.nav('right') && this.index < n - 1) this.index += 1;
    if (input.nav('up')) this.index = this.index >= n ? Math.max(0, n - 1) : Math.max(0, this.index - COLS);
    if (input.nav('down')) this.index = this.index + COLS < n ? this.index + COLS : n;
    if (m.wheel) this.scroll = Math.max(0, Math.min(Math.max(0, Math.ceil(n / COLS) - ROWS), this.scroll + Math.sign(m.wheel)));
    for (const r of this.rects) {
      if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) {
        if (r.kind === 'cell') this.index = r.i;
        if (r.kind === 'submit') this.index = n;
      }
    }
    // keep the cursor row on screen
    const row = Math.floor(Math.min(this.index, Math.max(0, n - 1)) / COLS);
    if (this.index < n) {
      if (row < this.scroll) this.scroll = row;
      if (row >= this.scroll + ROWS) this.scroll = row - ROWS + 1;
    }
    const hit = m.clicked ? this.rects.find((r) => pointInRect(m.x, m.y, r)) : null;
    if (hit?.kind === 'pick') {
      this.picks.splice(hit.i, 1);
      return;
    }
    if (input.pressed('use') || hit?.kind === 'submit' || (this.index >= n && input.confirmPressed())) return this.submit();
    if ((input.confirmPressed() || hit?.kind === 'cell') && this.index < n) this.toggle(list[this.index]);
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    const list = this.eligible;
    const picks = this.pickList(list);
    const pw = COLS * CELL + 24;
    const hintLines = this.hint ? wrap(this.hint, pw - 20).slice(0, 2) : [];
    const ph = 22 + hintLines.length * LINE_HEIGHT + 30 + ROWS * CELL + 8 + 34;
    const x = Math.round((g.width - pw) / 2);
    const y = Math.max(2, Math.round((g.height - ph) / 2) - 8);
    drawPanel(ctx, x, y, pw, ph, 'wood');
    drawText(ctx, fitText(this.title, pw - 20), x + 10, y + 8, { color: P.frame });
    let cy = y + 20;
    hintLines.forEach((l, i) => drawText(ctx, l, x + 10, cy + i * LINE_HEIGHT, { color: P.textSoft }));
    cy += hintLines.length * LINE_HEIGHT + 2;
    this.rects = [];

    // entry row
    drawText(ctx, `Your entry ${picks.length}/${this.slots}`, x + 10, cy, { color: P.text });
    const ex = x + 12;
    const ey = cy + 10;
    for (let i = 0; i < this.slots; i++) {
      const p = picks[i];
      const sx = ex + i * (CELL + 2);
      drawSlot(ctx, sx, ey, p ? { id: p.id, qty: 1, quality: p.quality } : null, { tint: p ? null : 'rgba(255,255,255,0.15)' });
      if (p) this.rects.push({ x: sx, y: ey, w: CELL, h: CELL, kind: 'pick', i });
    }
    cy = ey + CELL + 6;

    // eligible grid
    const gx = x + 12;
    const gy = cy;
    drawPanel(ctx, gx - 2, gy - 2, COLS * CELL + 4, ROWS * CELL + 4, 'slot');
    if (!list.length) {
      drawText(ctx, 'Nothing in your bag can be entered.', x + pw / 2, gy + (ROWS * CELL) / 2 - 3, { color: P.textSoft, align: 'center' });
    }
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, Math.ceil(list.length / COLS) - ROWS)));
    for (let k = 0; k < ROWS * COLS; k++) {
      const i = this.scroll * COLS + k;
      const e = list[i];
      if (!e) break;
      const sx = gx + (k % COLS) * CELL;
      const sy = gy + Math.floor(k / COLS) * CELL;
      const picked = this.picks.includes(e.slot);
      drawSlot(ctx, sx, sy, { id: e.id, qty: e.qty, quality: e.quality }, { dim: picked, tint: picked ? 'rgba(61,122,50,0.35)' : null });
      if (picked) {
        ctx.fillStyle = GOOD;
        ctx.fillRect(sx + CELL - 5, sy + 1, 4, 4);
      }
      this.rects.push({ x: sx, y: sy, w: CELL, h: CELL, kind: 'cell', i });
      if (i === this.index) frameCell(ctx, sx, sy, CELL, CELL, Math.sin(this.t * 6) > 0 ? P.highlight : P.goldDark);
    }
    if (Math.ceil(list.length / COLS) > ROWS) {
      if (this.scroll > 0) drawText(ctx, '\u25b2', gx + COLS * CELL + 3, gy, { color: P.frame });
      if (this.scroll + ROWS < Math.ceil(list.length / COLS)) drawText(ctx, '\u25bc', gx + COLS * CELL + 3, gy + ROWS * CELL - 7, { color: P.frame });
    }
    cy = gy + ROWS * CELL + 6;

    // cursor item name + preview + submit
    const cur = list[this.index];
    if (cur) {
      const it = getItem(cur.id);
      const q = QUALITY_NAMES[cur.quality] ? ` (${QUALITY_NAMES[cur.quality]})` : '';
      drawText(ctx, fitText(`${it?.name || cur.id}${q}`, pw - 90), x + 12, cy, { color: P.text });
    }
    const pv = this.preview(picks);
    if (pv) {
      const sc = Number.isFinite(pv.score) ? `Judges' eye: ${Math.round(pv.score)}` : '';
      if (sc) drawText(ctx, sc, x + 12, cy + 11, { color: P.goldDark });
      const note = Array.isArray(pv.notes) && pv.notes.length ? String(pv.notes[0]) : '';
      if (note) drawText(ctx, fitText(note, pw - 90 - (sc ? measure(sc) + 8 : 0)), x + 12 + (sc ? measure(sc) + 8 : 0), cy + 11, { color: P.textSoft });
    }
    const bw = 56;
    const br = { x: x + pw - bw - 10, y: cy + 1, w: bw, h: 18, kind: 'submit' };
    this.rects.push(br);
    const sel = this.index >= list.length;
    drawPanel(ctx, br.x, br.y, br.w, br.h, sel ? 'select' : 'paper');
    drawText(ctx, 'Submit', br.x + br.w / 2, br.y + 6, { color: picks.length ? P.text : P.textSoft, align: 'center' });

    if (g.top === this) {
      drawHintBar(ctx, g, [
        ['interact', 'Pick'],
        ['use', 'Submit'],
        ['cancel', 'Back'],
      ]);
    }
  }
}

function fitText(text, w) {
  text = String(text);
  if (measure(text) <= w) return text;
  let s = text;
  while (s.length > 1 && measure(`${s}...`) > w) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}
