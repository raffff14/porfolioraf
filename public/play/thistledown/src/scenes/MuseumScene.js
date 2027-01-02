// M7 Valley Archive donations.
// new MuseumScene(game, world)
//   world.museumDonatable() → [{ id, slot, name, kind: 'artifact'|'mineral', rare }]   (items in the bag)
//   world.museumGrid()      → [{ slot, item|null }]                                    (36 display cases)
//   world.museumProgress()  → { donated, total, next: { at, reward } | null }
//   world.donateToMuseum(id) → { ok, msg, reward? }
// Left: what you can donate (Interact donates). Right: the 6×6 cases, progress and the next reward.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, drawTooltip, GOOD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { getItem } from '../data/items.js';

const PW = 300;
const PH = 196;
const LIST_W = 128;
const ROW = 18;
const COLS = 6;
const CELL = 18;

function call(world, name, fallback, ...args) {
  try {
    const fn = world?.[name];
    if (typeof fn !== 'function') return fallback;
    const r = fn.apply(world, args);
    return r ?? fallback;
  } catch {
    return fallback;
  }
}

export function rewardLabel(reward) {
  if (reward == null) return '';
  if (typeof reward === 'string') return getItem(reward)?.name || reward;
  if (typeof reward === 'number') return `${reward}g`;
  if (typeof reward === 'object') {
    if (reward.label || reward.name) return reward.label || reward.name;
    const parts = [];
    if (reward.gold || reward.money) parts.push(`${reward.gold || reward.money}g`);
    if (reward.item) parts.push(`${reward.qty > 1 ? `${reward.qty}x ` : ''}${getItem(reward.item)?.name || reward.item}`);
    if (reward.recipe) parts.push(`Recipe: ${getItem(reward.recipe)?.name || reward.recipe}`);
    return parts.join(', ');
  }
  return String(reward);
}

function drawStar(ctx, x, y, color = '#e8b84a') {
  const rows = ['..#..', '.###.', '#####', '.###.', '.#.#.'];
  ctx.fillStyle = color;
  rows.forEach((r, j) => {
    for (let i = 0; i < 5; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

export class MuseumScene {
  constructor(game, world) {
    this.game = game;
    uiSound(game, 'ui_open'); // M8
    this.world = world;
    this.opaque = false;
    this.t = 0;
    this.index = 0;
    this.scroll = 0;
    this.cell = 0;
    this.focus = 'list'; // 'list' | 'grid'
    this.rects = [];
    this.hover = null;
    this.banner = null;
    this.closed = false;
  }

  get items() {
    const list = call(this.world, 'museumDonatable', []);
    return (Array.isArray(list) ? list : []).filter((d) => d && d.id);
  }

  get grid() {
    const g = call(this.world, 'museumGrid', []);
    const out = [];
    const list = Array.isArray(g) ? g : [];
    for (let i = 0; i < 36; i++) out.push(list.find((c) => c?.slot === i) || list[i] || { slot: i, item: null });
    return out;
  }

  get progress() {
    const p = call(this.world, 'museumProgress', null) || {};
    const grid = this.grid;
    return {
      donated: Number.isFinite(p.donated) ? p.donated : grid.filter((c) => c.item).length,
      total: Number.isFinite(p.total) && p.total > 0 ? p.total : 36,
      next: p.next || null,
    };
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.game.pop(this);
  }

  donate(entry) {
    if (!entry) return;
    if (typeof this.world?.donateToMuseum !== 'function') {
      this.game.toast?.('The Archive is closed for now.');
      return;
    }
    const r = call(this.world, 'donateToMuseum', { ok: false, msg: 'Something went wrong.' }, entry.id);
    if (r.msg) this.game.toast?.(r.msg, 2.6);
    uiSound(this.game, r.ok ? (r.reward ? 'achievement' : 'place') : 'ui_error'); // M8
    if (r.ok) this.cell = Number.isInteger(entry.slot) ? entry.slot : this.cell;
    if (r.reward) this.banner = { text: `Reward: ${rewardLabel(r.reward)}`, t: 3.2 };
    const n = this.items.length;
    this.index = Math.max(0, Math.min(Math.max(0, n - 1), this.index));
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    if (blocked || this.closed) return;
    const input = this.game.input;
    navSounds(this.game, { select: false }); // M8: donating voices itself
    const m = input.mouse || {};
    const items = this.items;
    const n = items.length;
    this.index = Math.max(0, Math.min(Math.max(0, n - 1), this.index));
    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.focus === 'grid') this.focus = 'list';
      else this.close();
      return;
    }
    if (this.focus === 'list') {
      if (n) {
        if (input.nav('up')) this.index = (this.index - 1 + n) % n;
        if (input.nav('down')) this.index = (this.index + 1) % n;
      }
      if (input.nav('right')) this.focus = 'grid';
      else if (input.confirmPressed()) this.donate(items[this.index]);
      if (m.wheel) this.scroll = Math.max(0, this.scroll + Math.sign(m.wheel));
    } else {
      const c = this.cell;
      if (input.nav('left')) {
        if (c % COLS === 0) this.focus = 'list';
        else this.cell = c - 1;
      }
      if (input.nav('right') && c % COLS < COLS - 1) this.cell = c + 1;
      if (input.nav('up')) this.cell = (c - COLS + 36) % 36;
      if (input.nav('down')) this.cell = (c + COLS) % 36;
    }
    this.hover = null;
    for (const r of this.rects) {
      if (!pointInRect(m.x, m.y, r)) continue;
      if (r.kind === 'item') {
        if (m.moved || m.clicked) {
          this.focus = 'list';
          this.index = r.i;
        }
        if (m.clicked) this.donate(items[r.i]);
      } else if (r.kind === 'case') {
        this.hover = r;
        if (m.clicked) {
          this.focus = 'grid';
          this.cell = r.i;
        }
      }
    }
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - PH) / 2) - 6);
    drawPanel(ctx, x, y, PW, PH, 'wood');
    drawText(ctx, 'Valley Archive', x + 12, y + 9, { color: P.frame });
    const prog = this.progress;
    drawText(ctx, `Donated ${prog.donated}/${prog.total}`, x + PW - 12, y + 9, { color: prog.donated >= prog.total ? P.goldDark : P.textSoft, align: 'right' });
    this.rects = [];

    // ---- left: donatable items
    const lx = x + 10;
    const ly = y + 22;
    const visible = Math.floor((PH - 34) / ROW);
    const items = this.items;
    drawText(ctx, 'In your bag', lx + 2, ly, { color: P.textSoft });
    drawPanel(ctx, lx, ly + 10, LIST_W, visible * ROW - 6, 'slot');
    const rows = visible - 1;
    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + rows) this.scroll = this.index - rows + 1;
    this.scroll = Math.max(0, Math.min(Math.max(0, items.length - rows), this.scroll));
    if (!items.length) {
      wrap('Nothing to donate. Dig spots, fishing treasure, mine crates and geodes turn up finds.', LIST_W - 10).forEach((l, i) =>
        drawText(ctx, l, lx + 5, ly + 16 + i * LINE_HEIGHT, { color: P.textSoft }));
    }
    for (let k = 0; k < rows; k++) {
      const i = this.scroll + k;
      const it = items[i];
      if (!it) break;
      const r = { x: lx + 2, y: ly + 12 + k * ROW, w: LIST_W - 4, h: ROW - 1, kind: 'item', i };
      this.rects.push(r);
      if (i === this.index && this.focus === 'list') drawPanel(ctx, r.x, r.y, r.w, r.h, 'select');
      else if (i === this.index) {
        ctx.fillStyle = 'rgba(255,230,150,0.35)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      try {
        drawItemIcon(ctx, it.id, r.x + 1, r.y);
      } catch {
        /* missing icon */
      }
      let name = it.name || getItem(it.id)?.name || it.id;
      const room = r.w - 22 - (it.rare ? 8 : 0);
      while (name.length > 2 && measure(name) > room) name = `${name.slice(0, -2)}.`;
      drawText(ctx, name, r.x + 19, r.y + 2, { color: P.text });
      drawText(ctx, it.kind === 'mineral' ? 'Mineral' : 'Artifact', r.x + 19, r.y + 10, { color: P.textSoft });
      if (it.rare) drawStar(ctx, r.x + r.w - 7, r.y + 2);
    }
    if (this.scroll > 0) drawText(ctx, '\u25b2', lx + LIST_W + 1, ly + 12, { color: P.frame });
    if (this.scroll + rows < items.length) drawText(ctx, '\u25bc', lx + LIST_W + 1, ly + 4 + rows * ROW, { color: P.frame });

    // ---- right: cases
    const gx = lx + LIST_W + 16;
    const gy = ly + 10;
    const grid = this.grid;
    const cur = this.focus === 'grid' ? grid[this.cell] : null;
    const head = cur ? (cur.item ? getItem(cur.item)?.name || cur.item : `Case ${this.cell + 1} - empty`) : 'Display cases';
    drawText(ctx, head, gx, ly, { color: cur ? P.text : P.textSoft });
    grid.forEach((c, i) => {
      const cx = gx + (i % COLS) * (CELL + 2);
      const cy = gy + Math.floor(i / COLS) * (CELL + 2);
      drawPanel(ctx, cx, cy, CELL, CELL, 'slot');
      if (c.item) {
        try {
          drawItemIcon(ctx, c.item, cx + 1, cy + 1);
        } catch {
          /* missing icon */
        }
      } else {
        ctx.fillStyle = 'rgba(120,90,60,0.35)';
        ctx.fillRect(cx + 4, cy + CELL - 5, CELL - 8, 2);
      }
      if (this.focus === 'grid' && i === this.cell) {
        ctx.strokeStyle = P.highlight;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - 0.5, cy - 0.5, CELL + 1, CELL + 1);
      }
      this.rects.push({ x: cx, y: cy, w: CELL, h: CELL, kind: 'case', i });
    });
    // progress
    const by = gy + 6 * (CELL + 2) + 4;
    const bw = COLS * (CELL + 2) - 2;
    drawPanel(ctx, gx, by, bw, 7, 'slot');
    const frac = Math.max(0, Math.min(1, prog.donated / prog.total));
    ctx.fillStyle = GOOD;
    ctx.fillRect(gx + 1, by + 1, Math.round((bw - 2) * frac), 5);
    const next = prog.next;
    const nextText = next ? `At ${next.at}: ${rewardLabel(next.reward)}` : prog.donated >= prog.total ? 'Every case is full!' : 'All rewards earned';
    wrap(nextText, PW - (gx - x) - 12).slice(0, 2).forEach((l, i) => drawText(ctx, l, gx, by + 10 + i * LINE_HEIGHT, { color: P.text }));

    if (this.hover) {
      const c = grid[this.hover.i];
      const title = c?.item ? getItem(c.item)?.name || c.item : 'Empty case';
      drawTooltip(ctx, title, [], this.hover.x + CELL, this.hover.y, g.width, g.height);
    }

    if (this.banner) {
      const w = measure(this.banner.text) + 16;
      drawPanel(ctx, Math.round((g.width - w) / 2), y + PH - 22, w, 16, 'dark');
      drawText(ctx, this.banner.text, g.width / 2, y + PH - 17, { color: P.gold, align: 'center' });
    }
    drawHintBar(ctx, g, this.focus === 'list'
      ? [['interact', 'donate'], ['right', 'cases'], ['cancel', 'close']]
      : [['left', 'list'], ['cancel', 'back']], { mouse: 'Click to donate' });
  }
}
