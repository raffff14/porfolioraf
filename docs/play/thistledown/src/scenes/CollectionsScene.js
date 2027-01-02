// M7 Collections journal.
// new CollectionsScene(game, world)
//   world.collectionPages() → [{ key, label, entries: [{ id, name, got, count, rare, note, icon? }], done, total }]
//   world.achievementList() → [{ id, name, desc, earned, day, progress: { have, n } }]
//   world.completion()      → 0..100 (overall)
//   world.socialSummary()   → villagers (Friends tab: portraits and hearts)
// Left: the tabs with each one's percentage and the overall bar. Right: icon grids (silhouettes until found,
// a star for rare), the Achievements list, or the Friends cards.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, GOOD } from '../ui/Tooltip.js';
import { itemIcon, drawItemIcon } from '../gfx/icons.js';
import { makeCanvas } from '../gfx/pixel.js';
import { portraitFor } from '../gfx/portraits.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const TAB_W = 96; // fits "Achievements" with its percentage
const TAB_H = 15;
const CELL = 19;
const ACH_H = 22;
const FRIEND_W = 102;
const FRIEND_H = 26;
const EMPTY = '#b59c7a';

function call(world, name, fallback, ...args) {
  try {
    const fn = world?.[name];
    if (typeof fn !== 'function') return fallback;
    return fn.apply(world, args) ?? fallback;
  } catch {
    return fallback;
  }
}

const silCache = new Map();
/** Dark silhouette of an item icon (for entries not found yet). */
function silhouette(id) {
  if (silCache.has(id)) return silCache.get(id);
  let c = null;
  try {
    c = makeCanvas(16, 16);
    const x = c.getContext('2d');
    x.drawImage(itemIcon(id), 0, 0);
    // a picture that fills its whole tile has no outline to hint with: show a question mark instead
    const px = x.getImageData(0, 0, 16, 16).data;
    let solid = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 0) solid++;
    if (solid > 240) throw new Error('no outline');
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#5a4636';
    x.fillRect(0, 0, 16, 16);
    x.globalCompositeOperation = 'source-over';
  } catch {
    c = null;
  }
  silCache.set(id, c);
  return c;
}

function drawStar(ctx, x, y, color = '#e8b84a') {
  const rows = ['..#..', '.###.', '#####', '.###.', '.#.#.'];
  ctx.fillStyle = P.outline;
  rows.forEach((r, j) => {
    for (let i = 0; i < 5; i++) if (r[i] === '#') ctx.fillRect(x + i + 1, y + j + 1, 1, 1);
  });
  ctx.fillStyle = color;
  rows.forEach((r, j) => {
    for (let i = 0; i < 5; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

function drawHeart(ctx, x, y, full) {
  const rows = ['##.##', '#####', '.###.', '..#..'];
  ctx.fillStyle = full ? '#d8504a' : EMPTY;
  rows.forEach((r, j) => {
    for (let i = 0; i < 5; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

function drawCheck(ctx, x, y) {
  const rows = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];
  ctx.fillStyle = GOOD;
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

function bar(ctx, x, y, w, frac, color = GOOD) {
  drawPanel(ctx, x, y, w, 5, 'slot');
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.round((w - 2) * Math.max(0, Math.min(1, frac))), 3);
}

const fit = (text, w) => {
  let s = String(text);
  while (s.length > 2 && measure(s) > w) s = `${s.slice(0, -2)}.`;
  return s;
};

export class CollectionsScene {
  constructor(game, world) {
    this.game = game;
    uiSound(game, 'ui_open'); // M8
    this.world = world;
    this.opaque = false;
    this.t = 0;
    this.tab = 0;
    this.focus = 'tabs'; // 'tabs' | 'content'
    this.cursor = 0;
    this.scroll = 0; // in rows
    this.rects = [];
    this.closed = false;
    this.refresh();
  }

  /** Pages from the world, plus Achievements and (if no page has it) Friends. */
  refresh() {
    const pages = call(this.world, 'collectionPages', []);
    const extra = call(this.world, 'extraCollectionPages', []); // Phase 4: shown here, never counted in completion()
    const list = [...(Array.isArray(pages) ? pages : []), ...(Array.isArray(extra) ? extra : [])].filter((p) => p && p.key).map((p) => ({
      ...p,
      kind: p.key === 'friends' ? 'friends' : 'grid',
      entries: Array.isArray(p.entries) ? p.entries.filter(Boolean) : [],
    }));
    const friends = call(this.world, 'socialSummary', null);
    this.friends = Array.isArray(friends) ? friends.filter(Boolean) : [];
    if (!list.some((p) => p.kind === 'friends') && this.friends.length) {
      const done = this.friends.filter((v) => (v.hearts || 0) >= 4).length;
      list.push({ key: 'friends', label: 'Friends', kind: 'friends', entries: [], done, total: this.friends.length });
    }
    const ach = call(this.world, 'achievementList', []);
    this.achievements = (Array.isArray(ach) ? ach : []).filter(Boolean);
    list.push({
      key: 'achievements', label: 'Achievements', kind: 'achievements', entries: [],
      done: this.achievements.filter((a) => a.earned).length, total: this.achievements.length,
    });
    this.pages = list;
    const c = call(this.world, 'completion', null);
    if (Number.isFinite(c)) this.overall = Math.max(0, Math.min(100, c));
    else {
      const grids = list.filter((p) => p.kind === 'grid');
      const done = grids.reduce((s, p) => s + (p.done || 0), 0);
      const total = grids.reduce((s, p) => s + (p.total || 0), 0);
      this.overall = total ? Math.round((done / total) * 100) : 0;
    }
    this.tab = Math.max(0, Math.min(this.pages.length - 1, this.tab));
  }

  get page() {
    return this.pages[this.tab];
  }

  /** Count of selectable items on the current page. */
  itemCount(page = this.page) {
    if (!page) return 0;
    if (page.kind === 'friends') return this.friendList(page).length;
    if (page.kind === 'achievements') return this.achievements.length;
    return page.entries.length;
  }

  friendList(page) {
    if (this.friends.length) return this.friends;
    return (page?.entries || []).map((e) => ({ id: e.id, name: e.name, hearts: e.count || 0, met: e.got }));
  }

  layout() {
    const g = this.game;
    const w = Math.min(g.width - 12, 420);
    const h = Math.min(g.height - 24, 232);
    const x = Math.round((g.width - w) / 2);
    const y = Math.max(2, Math.round((g.height - h) / 2) - 6);
    const cx = x + TAB_W + 16;
    const cw = w - TAB_W - 28;
    const cy = y + 24;
    const ch = h - 58; // leaves room for the detail strip
    const page = this.page;
    let cols = 1;
    let rowH = ACH_H;
    if (page?.kind === 'grid') {
      cols = Math.max(1, Math.floor(cw / CELL));
      rowH = CELL;
    } else if (page?.kind === 'friends') {
      cols = Math.max(1, Math.floor(cw / FRIEND_W));
      rowH = FRIEND_H;
    }
    const rows = Math.max(1, Math.floor(ch / rowH));
    return { x, y, w, h, cx, cy, cw, ch, cols, rowH, rows };
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    closeScene(this.game, this);
  }

  setTab(i) {
    const n = this.pages.length;
    if (!n) return;
    this.tab = (i + n) % n;
    this.cursor = 0;
    this.scroll = 0;
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.closed) return;
    const input = this.game.input;
    if (input.pressed('inventory')) uiSound(this.game, 'ui_close');
    else navSounds(this.game); // M8
    const m = input.mouse || {};
    if (input.pressed('cancel') || input.pressed('pause') || input.pressed('inventory')) {
      if (this.focus === 'content' && !input.pressed('inventory')) this.focus = 'tabs';
      else this.close();
      return;
    }
    if (input.pressed('hotbarPrev')) this.setTab(this.tab - 1);
    if (input.pressed('hotbarNext')) this.setTab(this.tab + 1);
    const L = this.layout();
    const count = this.itemCount();
    if (this.focus === 'tabs') {
      if (input.nav('up')) this.setTab(this.tab - 1);
      if (input.nav('down')) this.setTab(this.tab + 1);
      if ((input.nav('right') || input.confirmPressed()) && count) this.focus = 'content';
    } else if (count) {
      const c = this.cursor;
      if (input.nav('left')) {
        if (c % L.cols === 0) this.focus = 'tabs';
        else this.cursor = c - 1;
      }
      if (input.nav('right') && c % L.cols < L.cols - 1 && c + 1 < count) this.cursor = c + 1;
      if (input.nav('up') && c - L.cols >= 0) this.cursor = c - L.cols;
      if (input.nav('down') && c + L.cols < count) this.cursor = c + L.cols;
      if (input.nav('down') && c + L.cols >= count && Math.floor(c / L.cols) < Math.floor((count - 1) / L.cols)) this.cursor = count - 1;
    } else this.focus = 'tabs';
    const totalRows = Math.ceil(count / L.cols);
    if (m.wheel) this.scroll = Math.max(0, Math.min(Math.max(0, totalRows - L.rows), this.scroll + Math.sign(m.wheel)));
    if (m.moved || m.clicked) {
      for (const r of this.rects) {
        if (!pointInRect(m.x, m.y, r)) continue;
        if (r.kind === 'tab' && m.clicked) {
          this.setTab(r.i);
          this.focus = 'tabs';
        } else if (r.kind === 'entry') {
          this.cursor = r.i;
          this.focus = 'content';
        }
      }
    }
    // keep the cursor row in view (keyboard)
    const row = Math.floor(this.cursor / L.cols);
    if (this.focus === 'content') {
      if (row < this.scroll) this.scroll = row;
      if (row >= this.scroll + L.rows) this.scroll = row - L.rows + 1;
    }
  }

  // ---- render -------------------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.55)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in
    const L = this.layout();
    drawPanel(ctx, L.x, L.y, L.w, L.h, 'wood');
    drawText(ctx, 'Collections', L.x + 12, L.y + 9, { color: P.frame });
    this.rects = [];
    this.renderTabs(ctx, L);
    const page = this.page;
    if (page) {
      const pct = page.total ? Math.round(((page.done || 0) / page.total) * 100) : 0;
      drawText(ctx, `${page.label || page.key}  ${page.done || 0}/${page.total || 0}  (${pct}%)`, L.x + L.w - 12, L.y + 9, { color: P.textSoft, align: 'right' });
      drawPanel(ctx, L.cx - 3, L.cy - 3, L.cw + 6, L.ch + 4, 'slot');
      if (page.kind === 'grid') this.renderGrid(ctx, L, page);
      else if (page.kind === 'friends') this.renderFriends(ctx, L, page);
      else this.renderAchievements(ctx, L);
      const count = this.itemCount(page);
      const totalRows = Math.ceil(count / L.cols);
      if (this.scroll > 0) drawText(ctx, '\u25b2', L.cx + L.cw + 2, L.cy, { color: P.frame });
      if (this.scroll + L.rows < totalRows) drawText(ctx, '\u25bc', L.cx + L.cw + 2, L.cy + L.ch - 10, { color: P.frame });
      this.renderDetail(ctx, L, page);
    }
    drawHintBar(ctx, g, this.focus === 'tabs'
      ? [['up', 'page'], ['right', 'browse'], ['cancel', 'close']]
      : [['up', 'move'], ['hotbarNext', 'next page'], ['cancel', 'back']]);
    panelOutro(ctx);
  }

  renderTabs(ctx, L) {
    const tx = L.x + 10;
    let ty = L.y + 22;
    const maxTabs = Math.floor((L.h - 60) / TAB_H);
    const first = Math.max(0, this.tab - maxTabs + 1); // Phase 4: with more pages, the open one always stays in the list
    this.pages.slice(first, first + maxTabs).forEach((p, k) => {
      const i = first + k;
      const r = { x: tx, y: ty, w: TAB_W, h: TAB_H - 2, kind: 'tab', i };
      this.rects.push(r);
      const sel = i === this.tab;
      drawPanel(ctx, r.x, r.y, r.w, r.h, sel ? (this.focus === 'tabs' ? 'select' : 'paper') : 'slot');
      const pct = p.total ? Math.round(((p.done || 0) / p.total) * 100) : 0;
      drawText(ctx, fit(p.short || p.label || p.key, TAB_W - 26), r.x + 4, r.y + 3, { color: P.text });
      drawText(ctx, `${pct}%`, r.x + r.w - 3, r.y + 3, { color: pct >= 100 ? P.goldDark : P.textSoft, align: 'right' });
      ty += TAB_H;
    });
    // overall
    const oy = L.y + L.h - 32;
    drawText(ctx, 'Overall', tx, oy, { color: P.textSoft });
    drawText(ctx, `${Math.round(this.overall)}%`, tx + TAB_W, oy, { color: this.overall >= 100 ? P.goldDark : P.text, align: 'right' });
    bar(ctx, tx, oy + 10, TAB_W, this.overall / 100, P.gold);
  }

  renderGrid(ctx, L, page) {
    const entries = page.entries;
    const start = this.scroll * L.cols;
    for (let k = 0; k < L.rows * L.cols; k++) {
      const i = start + k;
      const e = entries[i];
      if (!e) break;
      const x = L.cx + (k % L.cols) * CELL;
      const y = L.cy + Math.floor(k / L.cols) * CELL;
      const sel = this.focus === 'content' && i === this.cursor;
      drawPanel(ctx, x, y, CELL - 1, CELL - 1, sel ? 'select' : 'slot');
      const icon = e.icon || e.id;
      if (e.got) {
        try {
          drawItemIcon(ctx, icon, x + 1, y + 1);
        } catch {
          /* missing icon */
        }
      } else {
        const sil = silhouette(icon);
        if (sil) {
          ctx.globalAlpha = 0.55;
          ctx.drawImage(sil, x + 1, y + 1);
          ctx.globalAlpha = 1;
        } else drawText(ctx, '?', x + 9, y + 5, { color: P.textSoft, align: 'center' });
      }
      if (e.rare) drawStar(ctx, x + CELL - 7, y, e.got ? '#e8b84a' : '#c8b08a');
      this.rects.push({ x, y, w: CELL - 1, h: CELL - 1, kind: 'entry', i });
    }
  }

  renderFriends(ctx, L, page) {
    const list = this.friendList(page);
    const start = this.scroll * L.cols;
    for (let k = 0; k < L.rows * L.cols; k++) {
      const i = start + k;
      const v = list[i];
      if (!v) break;
      const x = L.cx + (k % L.cols) * FRIEND_W;
      const y = L.cy + Math.floor(k / L.cols) * FRIEND_H;
      const r = { x, y, w: FRIEND_W - 2, h: FRIEND_H - 2, kind: 'entry', i };
      this.rects.push(r);
      const sel = this.focus === 'content' && i === this.cursor;
      drawPanel(ctx, r.x, r.y, r.w, r.h, sel ? 'select' : 'paper');
      const met = v.met !== false;
      if (v.look && met) {
        try {
          const cropY = 9 + (v.look.build === 'child' ? 3 : v.look.build === 'elder' ? 1 : 0);
          ctx.drawImage(portraitFor(v.look, 'neutral'), 10, cropY, 20, 20, r.x + 2, r.y + 2, 20, 20);
        } catch {
          /* no portrait */
        }
      } else drawText(ctx, '?', r.x + 12, r.y + 8, { color: P.textSoft, align: 'center' });
      drawText(ctx, fit(met ? v.short || v.name || v.id : '???', r.w - 28), r.x + 25, r.y + 3, { color: met ? P.text : P.textSoft });
      const max = Math.max(1, Math.min(10, v.maxHearts || 10));
      const hearts = Math.max(0, Math.min(max, Math.floor(v.hearts || 0)));
      for (let h = 0; h < max; h++) drawHeart(ctx, r.x + 25 + h * 7, r.y + 15, h < hearts);
    }
    if (!list.length) drawText(ctx, 'No one met yet.', L.cx + 4, L.cy + 4, { color: P.textSoft });
  }

  renderAchievements(ctx, L) {
    const list = this.achievements;
    for (let k = 0; k < L.rows; k++) {
      const i = this.scroll + k;
      const a = list[i];
      if (!a) break;
      const x = L.cx;
      const y = L.cy + k * ACH_H;
      const r = { x, y, w: L.cw, h: ACH_H - 2, kind: 'entry', i };
      this.rects.push(r);
      const sel = this.focus === 'content' && i === this.cursor;
      drawPanel(ctx, r.x, r.y, r.w, r.h, sel ? 'select' : a.earned ? 'paper' : 'slot');
      if (a.earned) drawCheck(ctx, r.x + 4, r.y + 6);
      else drawStar(ctx, r.x + 5, r.y + 6, '#c8b08a');
      drawText(ctx, fit(a.name || a.id, r.w - 70), r.x + 15, r.y + 2, { color: a.earned ? P.text : P.textSoft });
      drawText(ctx, fit(a.desc || '', r.w - 20), r.x + 15, r.y + 11, { color: P.textSoft });
      const pr = a.progress;
      if (a.earned) drawText(ctx, Number.isFinite(a.day) ? `Day ${a.day}` : 'Earned', r.x + r.w - 4, r.y + 2, { color: P.goldDark, align: 'right' });
      else if (pr && Number.isFinite(pr.n) && pr.n > 0) {
        const have = Math.max(0, Math.min(pr.n, pr.have || 0));
        drawText(ctx, `${have}/${pr.n}`, r.x + r.w - 4, r.y + 2, { color: P.textSoft, align: 'right' });
        bar(ctx, r.x + r.w - 52, r.y + 11, 48, have / pr.n);
      }
    }
    if (!list.length) drawText(ctx, 'No achievements yet.', L.cx + 4, L.cy + 4, { color: P.textSoft });
  }

  renderDetail(ctx, L, page) {
    const dy = L.cy + L.ch + 4;
    const dw = L.cw;
    let title = '';
    let line = '';
    if (this.focus === 'content') {
      if (page.kind === 'grid') {
        const e = page.entries[this.cursor];
        if (e) {
          title = e.got ? e.name || e.id : '???';
          if (e.rare) title += '  (rare)';
          line = e.got ? [e.count > 1 ? `x${e.count}` : null, e.note].filter(Boolean).join('  ') : e.note || 'Not found yet.';
        }
      } else if (page.kind === 'friends') {
        const v = this.friendList(page)[this.cursor];
        if (v) {
          title = v.met === false ? '???' : v.name || v.id;
          line = v.met === false ? 'Not met yet.' : [v.role, `${Math.floor(v.hearts || 0)} hearts`].filter(Boolean).join(' - ');
        }
      } else {
        const a = this.achievements[this.cursor];
        if (a) {
          title = a.name || a.id;
          line = a.desc || '';
        }
      }
    } else {
      title = page.label || page.key;
      line = 'Browse with the arrows. Stars mark rare finds.';
    }
    if (title) drawText(ctx, fit(title, dw), L.cx, dy, { color: P.text });
    wrap(line, dw).slice(0, 1).forEach((l, i) => drawText(ctx, l, L.cx, dy + LINE_HEIGHT + i * LINE_HEIGHT, { color: P.textSoft }));
  }
}
