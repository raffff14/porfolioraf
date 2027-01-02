// M6 Restoration Ledger: the 12 village projects; each finished one relights a Wayfinder Lantern.
// new RestorationScene(game, world)
//   world.restorationList() → [{ id, name, place, lantern, desc, state: 'locked'|'open'|'done', hint,
//                                needs: [{ item, label, qty, have, given }], reward }]
//   world.donate(projectId, needIndex) → { ok, msg, done };  world.lanternsLit() → n (0..12)
// Left: the projects (locked ones show ??? and their hint). Right: the selected project's needs; Interact on a
// need donates what you have toward it. Left/Right (or Interact on a project) switches between the two columns.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawSlot, frameCell, CELL } from '../ui/ItemGrid.js';
import { drawHintBar, GOOD } from '../ui/Tooltip.js';
import { getItem } from '../data/items.js';

const PW = 256;
const PH = 200;
const LIST_W = 100;
const ROW = 13;
const NROW = 19;
const LANTERNS = 12;

export class RestorationScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.t = 0;
    this.index = 0;
    this.needIndex = 0;
    this.needScroll = 0;
    this.focus = 'list'; // 'list' | 'needs'
    this.rects = [];
    this.banner = null; // { text, t }
    this.done = false;
  }

  get projects() {
    let list = [];
    try {
      list = typeof this.world?.restorationList === 'function' ? this.world.restorationList() || [] : [];
    } catch {
      list = [];
    }
    return (Array.isArray(list) ? list : []).filter((p) => p && typeof p === 'object');
  }

  get lit() {
    try {
      const n = typeof this.world?.lanternsLit === 'function' ? this.world.lanternsLit() : null;
      if (Number.isFinite(n)) return Math.max(0, Math.min(LANTERNS, n));
    } catch {
      /* fall through */
    }
    return this.projects.filter((p) => p.state === 'done').length;
  }

  close() {
    if (this.done) return;
    this.done = true;
    this.game.pop(this);
  }

  donate(project, i) {
    if (!project || project.state !== 'open') return;
    const need = (project.needs || [])[i];
    if (!need) return;
    const fn = this.world?.donate;
    if (typeof fn !== 'function') {
      this.game.toast?.('The ledger is closed for now.');
      return;
    }
    let r;
    try {
      r = fn.call(this.world, project.id, i) || {};
    } catch {
      r = { ok: false, msg: 'Something went wrong with the ledger.' };
    }
    if (r.msg) this.game.toast?.(r.msg, 2.6);
    if (r.done) {
      this.banner = { text: 'Complete! The crew starts work tonight.', t: 3 };
      this.focus = 'list';
    }
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
    if (blocked || this.done) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const list = this.projects;
    const n = list.length;
    this.index = Math.max(0, Math.min(Math.max(0, n - 1), this.index));
    const cur = list[this.index];
    const needs = cur?.state === 'open' ? cur.needs || [] : [];
    if (this.focus === 'needs' && !needs.length) this.focus = 'list';
    this.needIndex = Math.max(0, Math.min(Math.max(0, needs.length - 1), this.needIndex));

    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.focus === 'needs') this.focus = 'list';
      else this.close();
      return;
    }
    if (this.focus === 'list') {
      if (n) {
        if (input.nav('up')) this.select((this.index - 1 + n) % n);
        if (input.nav('down')) this.select((this.index + 1) % n);
        if (m.wheel) this.select(Math.max(0, Math.min(n - 1, this.index + Math.sign(m.wheel))));
      }
      if ((input.nav('right') || input.confirmPressed()) && needs.length) this.focus = 'needs';
    } else {
      if (input.nav('up')) this.needIndex = (this.needIndex - 1 + needs.length) % needs.length;
      if (input.nav('down')) this.needIndex = (this.needIndex + 1) % needs.length;
      if (input.nav('left')) this.focus = 'list';
      else if (input.confirmPressed()) this.donate(cur, this.needIndex);
    }
    for (const r of this.rects) {
      if (!pointInRect(m.x, m.y, r) || !(m.moved || m.clicked)) continue;
      if (r.kind === 'project' && r.i !== this.index) this.select(r.i);
      if (r.kind === 'project') this.focus = 'list';
      if (r.kind === 'need') {
        this.focus = 'needs';
        this.needIndex = r.i;
        if (m.clicked) this.donate(cur, r.i);
      }
    }
  }

  select(i) {
    this.index = i;
    this.needIndex = 0;
    this.needScroll = 0;
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - PH) / 2) - 6);
    drawPanel(ctx, x, y, PW, PH, 'wood');
    drawText(ctx, 'Restoration Ledger', x + 12, y + 9, { color: P.frame });
    const lit = this.lit;
    const litText = `Lanterns lit: ${lit}/${LANTERNS}`;
    drawText(ctx, litText, x + PW - 12, y + 9, { color: lit >= LANTERNS ? P.goldDark : P.textSoft, align: 'right' });
    this.rects = [];
    const list = this.projects;

    // ------------------------------------------------------------ project list
    const lx = x + 10;
    const ly = y + 21;
    const listH = Math.max(1, Math.min(LANTERNS, list.length)) * ROW + 4;
    drawPanel(ctx, lx, ly, LIST_W, Math.max(listH, LANTERNS * ROW + 4), 'slot');
    if (!list.length) {
      const lines = wrap('The ledger is empty for now.', LIST_W - 10);
      lines.forEach((l, i) => drawText(ctx, l, lx + LIST_W / 2, ly + 30 + i * LINE_HEIGHT, { color: P.textSoft, align: 'center' }));
    }
    list.slice(0, LANTERNS).forEach((p, i) => {
      const r = { x: lx + 2, y: ly + 2 + i * ROW, w: LIST_W - 4, h: ROW, kind: 'project', i };
      this.rects.push(r);
      if (i === this.index) drawPanel(ctx, r.x, r.y, r.w, r.h, 'select');
      const done = p.state === 'done';
      const locked = p.state === 'locked';
      drawLantern(ctx, r.x + 2, r.y + 2, done);
      const name = locked ? '???' : String(p.name || p.id || 'Project');
      drawText(ctx, fit(name, r.w - 16), r.x + 12, r.y + 3, { color: locked ? P.textSoft : done ? GOOD : P.text });
    });
    // lantern pips under the list
    const py = ly + LANTERNS * ROW + 8;
    for (let i = 0; i < LANTERNS; i++) drawLantern(ctx, lx + 4 + i * 8, py, i < lit, true);

    // ------------------------------------------------------------ detail
    const dx = lx + LIST_W + 8;
    const dw = x + PW - 10 - dx;
    const cur = list[this.index];
    drawPanel(ctx, dx, ly, dw, PH - 31, 'paper');
    if (!cur) {
      if (g.top === this) drawHintBar(ctx, g, [['cancel', 'Close']]);
      return;
    }
    let cy = ly + 5;
    const tx = dx + 6;
    const tw = dw - 12;
    if (cur.state === 'locked') {
      drawText(ctx, '???', tx, cy, { color: P.textSoft });
      cy += 13;
      const hint = cur.hint ? String(cur.hint) : 'Not yet. Keep helping around the valley.';
      wrap(hint, tw).slice(0, 6).forEach((l, i) => drawText(ctx, l, tx, cy + i * LINE_HEIGHT, { color: P.textSoft }));
      this.renderBanner(ctx, dx, dw, ly);
      if (g.top === this) drawHintBar(ctx, g, [['up', 'Choose'], ['cancel', 'Close']]);
      return;
    }
    drawText(ctx, fit(String(cur.name || cur.id), tw), tx, cy, { color: P.frame });
    cy += 10;
    const sub = cur.place ? String(cur.place) : ''; // the lantern number is in the reward line
    if (sub) {
      drawText(ctx, fit(sub, tw), tx, cy, { color: P.textSoft });
      cy += 10;
    }
    // as many description lines as the needs leave room for (never fewer than 2; '...' when cut)
    const nNeeds = Array.isArray(cur.needs) ? cur.needs.length : 0;
    const room = ly + PH - 31 - 4 - (cy + 1) - (cur.reward ? 11 : 0) - 6 - (cur.state === 'done' ? 26 : 0) - Math.min(nNeeds, 2) * NROW; // M9: needs scroll, so the story text comes first
    const all = wrap(String(cur.desc || ''), tw);
    const maxLines = Math.max(2, Math.floor(room / LINE_HEIGHT));
    const desc = all.slice(0, maxLines);
    if (all.length > maxLines) desc[maxLines - 1] = fit(`${desc[maxLines - 1]}...`, tw);
    desc.forEach((l, i) => drawText(ctx, l, tx, cy + 1 + i * LINE_HEIGHT, { color: P.text }));
    cy += desc.length * LINE_HEIGHT + 4;
    if (cur.reward) {
      drawText(ctx, fit(`Reward: ${cur.reward}`, tw), tx, cy, { color: P.goldDark });
      cy += 11;
    }
    if (cur.state === 'done') {
      drawText(ctx, 'Restored.', tx, cy + 2, { color: GOOD });
      const line = Number.isFinite(cur.lantern) ? `Lantern ${cur.lantern} burns again.` : 'A lantern burns again.';
      drawText(ctx, fit(line, tw), tx, cy + 13, { color: P.textSoft });
    }
    // needs (open and done projects; done ones show everything given)
    const needs = Array.isArray(cur.needs) ? cur.needs.filter((nd) => nd && typeof nd === 'object') : [];
    if (cur.state === 'open' || cur.state === 'done') {
      const ny = cur.state === 'done' ? cy + 26 : cy + 2;
      const bottom = ly + PH - 31 - 4;
      const fits = Math.max(1, Math.floor((bottom - ny) / NROW));
      if (this.needIndex < this.needScroll) this.needScroll = this.needIndex;
      if (this.needIndex >= this.needScroll + fits) this.needScroll = this.needIndex - fits + 1;
      this.needScroll = Math.max(0, Math.min(this.needScroll, Math.max(0, needs.length - fits)));
      for (let k = 0; k < fits; k++) {
        const i = this.needScroll + k;
        const nd = needs[i];
        if (!nd) break;
        const r = { x: tx - 2, y: ny + k * NROW, w: tw + 4, h: NROW - 1, kind: 'need', i };
        if (cur.state === 'open') this.rects.push(r);
        const qty = Math.max(1, Number(nd.qty) || 1);
        const given = Math.max(0, Math.min(qty, Number(nd.given) || 0));
        const have = Math.max(0, Number(nd.have) || 0);
        const full = given >= qty;
        const sel = this.focus === 'needs' && i === this.needIndex && cur.state === 'open';
        if (sel) drawPanel(ctx, r.x, r.y, r.w, r.h, 'select');
        drawSlot(ctx, tx, r.y, nd.item ? { id: nd.item, qty: 1 } : null, { size: CELL, dim: full, tint: full ? 'rgba(61,122,50,0.25)' : null });
        const label = String(nd.label || getItem(nd.item)?.name || nd.item || '?');
        const count = `${given}/${qty}`;
        const cw = measure(count) + 4;
        drawText(ctx, fit(label, tw - CELL - 6 - cw), tx + CELL + 4, r.y + 2, { color: full ? GOOD : P.text });
        drawText(ctx, count, tx + tw, r.y + 2, { color: full ? GOOD : P.text, align: 'right' });
        if (!full && cur.state === 'open') drawText(ctx, `In bag: ${have}`, tx + CELL + 4, r.y + 10, { color: have > 0 ? P.textSoft : '#b23a2e' });
        if (sel) frameCell(ctx, tx, r.y, CELL, CELL, Math.sin(this.t * 6) > 0 ? P.highlight : P.goldDark);
      }
      if (needs.length > fits) {
        if (this.needScroll > 0) drawText(ctx, '\u25b2', dx + dw - 8, ny, { color: P.frame });
        if (this.needScroll + fits < needs.length) drawText(ctx, '\u25bc', dx + dw - 8, ny + fits * NROW - 8, { color: P.frame });
      }
    }
    this.renderBanner(ctx, dx, dw, ly);
    if (g.top === this) {
      if (this.focus === 'needs') drawHintBar(ctx, g, [['interact', 'Donate'], ['left', 'Projects'], ['cancel', 'Back']]);
      else drawHintBar(ctx, g, [['up', 'Choose'], ['interact', 'Needs'], ['cancel', 'Close']]);
    }
  }

  renderBanner(ctx, dx, dw, ly) {
    if (!this.banner) return;
    const text = this.banner.text;
    const bw = Math.min(dw - 4, measure(text) + 12);
    const lines = wrap(text, bw - 10);
    const bh = 6 + lines.length * LINE_HEIGHT;
    const bx = dx + Math.round((dw - bw) / 2);
    const by = ly + 60;
    ctx.globalAlpha = Math.min(1, this.banner.t * 2);
    drawPanel(ctx, bx, by, bw, bh, 'dark');
    lines.forEach((l, i) => drawText(ctx, l, bx + bw / 2, by + 4 + i * LINE_HEIGHT, { color: P.highlight, align: 'center' }));
    ctx.globalAlpha = 1;
  }
}

/** 7x9 lantern (lit: warm glass and a glow dot; unlit: dark glass). `small` is a 5x7 pip. */
function drawLantern(ctx, x, y, lit, small = false) {
  const f = (c, a, b, w, h) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  if (small) {
    f(P.outline, 2, 0, 1, 1);
    f(P.outline, 0, 1, 5, 1);
    f(P.outline, 0, 2, 1, 4);
    f(P.outline, 4, 2, 1, 4);
    f(P.outline, 0, 6, 5, 1);
    f(lit ? '#ffd36b' : '#4a5a6a', 1, 2, 3, 4);
    if (lit) f('#fff3c0', 2, 3, 1, 2);
    return;
  }
  f(P.outline, 3, 0, 1, 1);
  f(P.outline, 1, 1, 5, 1);
  f(P.outline, 1, 2, 1, 6);
  f(P.outline, 5, 2, 1, 6);
  f(P.outline, 1, 8, 5, 1);
  f(lit ? '#ffd36b' : '#4a5a6a', 2, 2, 3, 6);
  f(lit ? '#f08a3c' : '#5f7080', 2, 6, 3, 2);
  if (lit) f('#fff3c0', 3, 3, 1, 3);
}

function fit(text, w) {
  text = String(text);
  if (measure(text) <= w) return text;
  let s = text;
  while (s.length > 1 && measure(`${s}...`) > w) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}
