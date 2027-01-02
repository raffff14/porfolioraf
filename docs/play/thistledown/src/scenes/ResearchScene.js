// Research Desk (T7 progression; T6 adds a sixth, Space): branch columns (BRANCHES) of node cards — done (green tick), active (progress),
// available, locked (dim) — and a details panel for the selected node: description, cost (gold + materials with
// have/need), days, prerequisites, the field-data milestone, and Start / Cancel. Reads world.researchList() /
// world.research and acts only through world.startResearch(id) / world.cancelResearch(); every member is optional so
// the screen still draws the tree (all locked) before the research system exists.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, formatMoney, GOOD, BAD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { ITEMS } from '../data/items.js';
import { BRANCHES, RESEARCH } from '../data/research.js';

const AMBER = '#b07a1e';
/** Column headers when the full branch name does not fit (six branches on a narrow screen). */
const SHORT_BRANCH = { automation: 'Auto', robotics: 'Robots', industry: 'Industry', maintenance: 'Upkeep', energy: 'Energy', space: 'Space' };
const CARD_GAP = 3;
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const STATES = new Set(['done', 'active', 'available', 'locked']);

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/** Up to `max` wrapped lines; the last one truncated if the text runs over. */
function clampLines(text, w, max) {
  const lines = wrap(String(text ?? ''), w).map((l) => truncate(l, w)); // M9: a single long word can't spill past the card
  if (lines.length <= max) return lines;
  const out = lines.slice(0, max);
  out[max - 1] = truncate(`${out[max - 1]} ${lines.slice(max).join(' ')}`, w);
  return out;
}

const nameOf = (id) => RESEARCH[id]?.name || String(id ?? '');
const itemName = (id) => ITEMS[id]?.name || String(id ?? '');

/** 7x6 tick. */
function drawTick(ctx, x, y, color) {
  const rows = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];
  ctx.fillStyle = color;
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

/** 5x7 padlock. */
function drawLock(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y, 3, 1);
  ctx.fillRect(x, y + 1, 1, 2);
  ctx.fillRect(x + 4, y + 1, 1, 2);
  ctx.fillRect(x, y + 3, 5, 4);
}

export class ResearchScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.col = 0;
    this.row = 0;
    this.t = 0;
    this.rects = {};
    this.picked = false;
    // open on the active project, else the first available node
    const list = this.entries();
    const start = list.find((e) => e.state === 'active') || list.find((e) => e.state === 'available');
    if (start) this.select(start.id);
  }

  // ---- data ------------------------------------------------------------------
  /** world.researchList() normalised; falls back to the data table (all locked) when the system is missing. */
  entries() {
    const w = this.world;
    let list = null;
    try {
      list = typeof w?.researchList === 'function' ? w.researchList() : null;
    } catch {
      list = null;
    }
    const byId = new Map((Array.isArray(list) ? list : []).filter((e) => e && RESEARCH[e.id]).map((e) => [e.id, e]));
    const out = [];
    for (const [id, d] of Object.entries(RESEARCH)) {
      const e = byId.get(id) || {};
      out.push({
        id,
        branch: e.branch || d.branch,
        name: e.name || d.name,
        desc: e.desc ?? d.desc,
        cost: num(e.cost, num(d.cost)),
        mats: Array.isArray(e.mats) ? e.mats : (d.mats || []).map(([mid, q]) => [mid, q, null]),
        days: num(e.days, num(d.days, 1)),
        requires: Array.isArray(e.requires) ? e.requires : d.requires || [],
        state: STATES.has(e.state) ? e.state : 'locked',
        why: byId.has(id) ? e.why ?? null : 'The research desk is not ready yet.',
        needs: e.needs && typeof e.needs === 'object' ? e.needs : d.needs ? { label: d.needs.label, have: null, n: d.needs.n } : null,
        daysLeft: Number.isFinite(e.daysLeft) ? e.daysLeft : null,
      });
    }
    return out;
  }

  /** Branch columns, in BRANCHES order; each a list of entries in data order. */
  columns(list = this.entries()) {
    return BRANCHES.map((b) => ({ branch: b, nodes: list.filter((e) => e.branch === b.id) }));
  }

  selected(cols = this.columns()) {
    this.col = Math.max(0, Math.min(cols.length - 1, this.col));
    const nodes = cols[this.col]?.nodes || [];
    this.row = Math.max(0, Math.min(nodes.length - 1, this.row));
    return nodes[this.row] || null;
  }

  select(id) {
    const cols = this.columns();
    cols.forEach((c, ci) => c.nodes.forEach((n, ri) => {
      if (n.id === id) {
        this.col = ci;
        this.row = ri;
      }
    }));
  }

  /** The running project: { id, name, daysLeft, days } or null. */
  active(list = this.entries()) {
    const e = list.find((x) => x.state === 'active');
    const a = this.world?.research?.active;
    const id = e?.id || (a && RESEARCH[a.id] ? a.id : null);
    if (!id) return null;
    const left = e?.daysLeft ?? (Number.isFinite(a?.daysLeft) ? a.daysLeft : null);
    return { id, name: nameOf(id), daysLeft: left, days: e?.days ?? num(RESEARCH[id]?.days, 1) };
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  /** The detail panel's button for a node: { key, label, dim, why }. */
  action(e) {
    if (!e) return null;
    if (e.state === 'done') return { key: null, label: 'Researched', dim: true };
    if (e.state === 'active') return { key: 'cancel', label: 'Cancel (full refund)', dim: false };
    const busy = this.active();
    const why = e.state === 'locked' ? e.why || 'Locked' : e.why || (busy ? `Busy with ${busy.name}` : null);
    return { key: 'start', label: 'Start research', dim: !!why, why };
  }

  press(e) {
    const a = this.action(e);
    if (!a || !a.key) {
      if (e?.state === 'done') this.toast(`${e.name} is already researched.`);
      return;
    }
    const w = this.world;
    let res;
    if (a.key === 'start') {
      res = typeof w?.startResearch === 'function' ? w.startResearch(e.id) || { ok: false, msg: 'No response.' } : { ok: false, msg: a.why || 'The research desk is not ready yet.' };
    } else {
      res = typeof w?.cancelResearch === 'function' ? w.cancelResearch() || { ok: false, msg: 'No response.' } : { ok: false, msg: 'The research desk is not ready yet.' };
    }
    this.toast(res.msg || (res.ok ? 'Done.' : 'That did not work.'));
  }

  // ---- input -------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);
    if (input.pressed('cancel') || input.pressed('pause')) {
      this.game.pop(this);
      return;
    }
    if (m.clicked && hit(this.rects.close)) {
      this.game.pop(this);
      return;
    }
    const cols = this.columns();
    if (input.nav('left')) {
      this.col = (this.col + cols.length - 1) % cols.length;
      this.row = Math.min(this.row, Math.max(0, cols[this.col].nodes.length - 1));
    }
    if (input.nav('right')) {
      this.col = (this.col + 1) % cols.length;
      this.row = Math.min(this.row, Math.max(0, cols[this.col].nodes.length - 1));
    }
    const n = cols[this.col]?.nodes.length || 0;
    if (n) {
      if (input.nav('up')) this.row = (this.row + n - 1) % n;
      if (input.nav('down')) this.row = (this.row + 1) % n;
    }
    if (m.moved || m.clicked) {
      const card = (this.rects.cards || []).find((c) => hit(c));
      if (card) {
        this.col = card.col;
        this.row = card.row;
      }
    }
    if (m.clicked && hit(this.rects.button)) {
      this.press(this.selected());
      return;
    }
    if (input.confirmPressed()) this.press(this.selected());
  }

  // ---- render --------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    const PW = Math.min(g.width - 8, 440);
    const PH = Math.min(g.height - 22, 240);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - 16 - PH) / 2));
    drawPanel(ctx, x, y, PW, PH, 'wood');
    this.rects = { cards: [] };

    const list = this.entries();
    const cols = this.columns(list);
    const sel = this.selected(cols);

    // header: title, active project, close
    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    if (ITEMS.research_desk) drawItemIcon(ctx, 'research_desk', x + 7, y + 5);
    const tx = x + (ITEMS.research_desk ? 26 : 9);
    drawText(ctx, 'Research Desk', tx, y + 9, { color: P.frame });
    const act = this.active(list);
    const done = list.filter((e) => e.state === 'done').length;
    const head = act
      ? `Researching ${act.name}${act.daysLeft != null ? ` - ${act.daysLeft} day${act.daysLeft === 1 ? '' : 's'} left` : ''}`
      : `${done}/${list.length} researched - no project running`;
    const hx = tx + measure('Research Desk') + 10;
    if (close.x - 6 - hx > 30) drawText(ctx, truncate(head, close.x - 6 - hx), close.x - 6, y + 9, { color: act ? AMBER : P.textSoft, align: 'right' });

    const ix = x + 9;
    const iw = PW - 18;
    const iy = y + 24;
    const bottom = y + PH - 7;

    // tree: one column per branch
    const maxNodes = Math.max(1, ...cols.map((c) => c.nodes.length));
    const detailMin = 74;
    const treeRoom = bottom - iy - detailMin - 4 - 12;
    const cardH = Math.max(13, Math.min(24, Math.floor((treeRoom - (maxNodes - 1) * CARD_GAP) / maxNodes)));
    const twoLine = cardH >= 22;
    const treeH = 12 + maxNodes * cardH + (maxNodes - 1) * CARD_GAP + 4;
    drawPanel(ctx, ix, iy, iw, treeH, 'slot');
    const colW = Math.floor((iw - 6 - (cols.length - 1) * 3) / cols.length);
    cols.forEach((c, ci) => {
      const cx = ix + 3 + ci * (colW + 3);
      const head = measure(c.branch.name) <= colW ? c.branch.name : SHORT_BRANCH[c.branch.id] || c.branch.name;
      drawText(ctx, truncate(head, colW), cx + Math.floor(colW / 2), iy + 3, { color: P.frame, align: 'center' });
      c.nodes.forEach((e, ri) => {
        const cy = iy + 13 + ri * (cardH + CARD_GAP);
        // connector to the node above when it is a prerequisite
        const above = c.nodes[ri - 1];
        if (above && e.requires.includes(above.id)) {
          ctx.fillStyle = above.state === 'done' ? GOOD : P.textSoft;
          ctx.fillRect(cx + Math.floor(colW / 2), cy - CARD_GAP, 1, CARD_GAP);
        }
        this.drawCard(ctx, e, cx, cy, colW, cardH, twoLine, e === sel);
        this.rects.cards.push({ x: cx, y: cy, w: colW, h: cardH, col: ci, row: ri });
      });
    });

    // details
    const dy = iy + treeH + 4;
    this.drawDetail(ctx, ix, dy, iw, bottom - dy, sel);

    if (g.top === this) drawHintBar(ctx, g, [['left', 'Choose'], ['interact', sel?.state === 'active' ? 'Cancel' : 'Start'], ['cancel', 'Close']], { mouse: null });
  }

  drawCard(ctx, e, x, y, w, h, twoLine, isSel) {
    const a = ctx.globalAlpha;
    drawPanel(ctx, x, y, w, h, isSel ? 'select' : e.state === 'locked' ? 'slot' : 'paper');
    if (e.state === 'locked') ctx.globalAlpha = 0.55;
    const mark = e.state === 'done' || e.state === 'locked' ? 9 : 0;
    if (e.state === 'done') drawTick(ctx, x + 3, y + 4, GOOD);
    if (e.state === 'locked') drawLock(ctx, x + 3, y + 3, P.textSoft);
    const tw = w - 6 - mark;
    const color = e.state === 'done' ? GOOD : e.state === 'active' ? AMBER : e.state === 'locked' ? P.textSoft : P.text;
    let lines = twoLine ? clampLines(e.name, tw, 2) : [truncate(e.name, tw)];
    if (e.state === 'active') lines = [truncate(e.name, tw)];
    lines.forEach((l, i) => drawText(ctx, l, x + 3 + mark, y + 3 + i * (LINE_HEIGHT - 1), { color }));
    if (e.state === 'active') {
      // progress through the days
      const days = Math.max(1, num(e.days, 1));
      const left = Math.max(0, num(e.daysLeft, days));
      const pct = Math.max(0, Math.min(1, 1 - left / days));
      const by = y + h - 6;
      if (by > y + 3 + LINE_HEIGHT - 2) {
        ctx.fillStyle = P.textSoft;
        ctx.fillRect(x + 3, by, w - 6, 3);
        ctx.fillStyle = AMBER;
        ctx.fillRect(x + 3, by, Math.max(1, Math.round((w - 6) * pct)), 3);
      }
    }
    ctx.globalAlpha = a;
  }

  drawDetail(ctx, x, y, w, h, e) {
    drawPanel(ctx, x, y, w, h, 'paper');
    this.rects.button = null;
    if (!e) {
      drawText(ctx, 'Nothing to research.', x + 6, y + 5, { color: P.textSoft });
      return;
    }
    const px = x + 6;
    const pw = w - 12;
    let py = y + 4;
    const btnY = y + h - 17;

    // name + state
    const stateText = e.state === 'done' ? 'Researched'
      : e.state === 'active' ? `In progress${e.daysLeft != null ? ` - ${e.daysLeft} day${e.daysLeft === 1 ? '' : 's'} left` : ''}`
        : e.state === 'available' ? 'Available' : 'Locked';
    const stateColor = e.state === 'done' ? GOOD : e.state === 'active' ? AMBER : e.state === 'available' ? P.text : P.textSoft;
    const sw = measure(stateText);
    drawText(ctx, truncate(e.name, pw - sw - 8), px, py, { color: P.text });
    drawText(ctx, stateText, px + pw, py, { color: stateColor, align: 'right' });
    py += LINE_HEIGHT + 1;

    // description (up to 2 lines if there is room)
    const descRoom = Math.max(1, Math.min(2, Math.floor((btnY - py - 18 - LINE_HEIGHT) / LINE_HEIGHT)));
    clampLines(e.desc || '', pw, descRoom).forEach((l) => {
      drawText(ctx, l, px, py, { color: P.textSoft });
      py += LINE_HEIGHT;
    });
    py += 2;

    // cost: gold, materials (have/need), days
    if (e.state !== 'done') {
      let cx = px;
      const money = num(this.world?.money, NaN);
      const gold = formatMoney(e.cost);
      drawText(ctx, gold, cx, py + 4, { color: Number.isFinite(money) && money < e.cost ? BAD : P.goldDark });
      cx += measure(gold) + 8;
      for (const [id, need, have0] of e.mats) {
        const have = Number.isFinite(have0) ? have0 : this.haveItem(id);
        const label = have == null ? `x${need}` : `${Math.min(have, 999)}/${need}`;
        if (cx + 18 + measure(label) > px + pw - 50) break;
        if (ITEMS[id]) drawItemIcon(ctx, id, cx, py);
        else drawText(ctx, truncate(itemName(id), 40), cx, py + 4, { color: P.text });
        cx += ITEMS[id] ? 17 : 42;
        drawText(ctx, label, cx, py + 4, { color: have == null ? P.text : have >= need ? GOOD : BAD });
        cx += measure(label) + 6;
      }
      const days = `${e.days} day${e.days === 1 ? '' : 's'}`;
      drawText(ctx, days, px + pw, py + 4, { color: P.textSoft, align: 'right' });
      py += 18;
    }

    // prerequisites + field data + why (only what fits above the button)
    const lines = [];
    if (e.requires.length) {
      const doneIds = new Set(this.entries().filter((x) => x.state === 'done').map((x) => x.id));
      const ok = e.requires.every((r) => doneIds.has(r));
      lines.push({ text: `After: ${e.requires.map(nameOf).join(', ')}`, color: ok ? GOOD : BAD });
    }
    if (e.needs && e.state !== 'done') {
      const n = num(e.needs.n);
      const have = Number.isFinite(e.needs.have) ? e.needs.have : null;
      const met = have != null && have >= n;
      const tail = have != null ? `  ${Math.min(Math.round(have), n)}/${n}` : '';
      lines.push({ text: `Field data: ${e.needs.label}${tail}`, color: met ? GOOD : P.text });
    }
    const a = this.action(e);
    if (a?.why && e.state !== 'done' && !lines.some((l) => l.text.includes(a.why))) lines.push({ text: a.why, color: BAD });
    const bw = a ? measure(a.label) + 16 : 0;
    for (const l of lines) {
      if (py + LINE_HEIGHT > y + h - 2) break;
      // lines that reach the button row stop short of it
      const lw = py + LINE_HEIGHT > btnY ? pw - bw - 8 : pw;
      if (lw < 40) break;
      drawText(ctx, truncate(l.text, lw), px, py, { color: l.color });
      py += LINE_HEIGHT;
    }

    // button
    if (a) {
      const r = { x: px + pw - bw, y: btnY, w: bw, h: 14 };
      this.rects.button = a.key ? r : null;
      drawPanel(ctx, r.x, r.y, r.w, r.h, a.key && !a.dim ? 'select' : 'slot');
      drawText(ctx, a.label, r.x + Math.round(bw / 2), r.y + 3, { color: a.dim ? P.textSoft : P.text, align: 'center' });
    }
  }

  /** Bag count for an item (null when there is no bag). */
  haveItem(id) {
    const inv = this.world?.inventory;
    if (typeof inv?.count === 'function') {
      const n = inv.count(id);
      return Number.isFinite(n) ? n : null;
    }
    if (!Array.isArray(inv?.slots)) return null;
    return inv.slots.reduce((a, s) => a + (s?.id === id ? num(s.qty, 1) : 0), 0);
  }
}
