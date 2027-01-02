// Telescope / observatory (T6 space): two pages —
//   Tonight: the night sky (gfx/space.drawSkyView) with what is up tonight, the eyepiece view of the selected sight
//     (drawSkyObject), its name and note, and "Log it" (world.logSky) or a Logged tick; when skyTonight().ok is false
//     the reason ("Come back after dark", "Too cloudy tonight") is shown over a dim sky;
//   Sky log: every SKY entry in data order, "???" until logged.
// Reads world.skyTonight() / world.skyLog() and acts only through world.logSky(id); every member is optional.
// Sets obj.observing while open (the telescope sprite points up) and clears it on close.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, GOOD } from '../ui/Tooltip.js';
import * as SKY_GFX from '../gfx/space.js';
import { SKY } from '../data/space.js';

const ROW_H = 16;
const PAGES = [['tonight', 'Tonight'], ['log', 'Sky log']];
const KIND_LABEL = {
  moon: 'Moon', planet: 'Planet', constellation: 'Constellation', band: 'Milky Way', meteors: 'Meteor shower',
  comet: 'Comet', deep: 'Deep sky', satellite: 'Satellite',
};

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/** 7x6 tick. */
function drawTick(ctx, x, y, color) {
  const rows = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];
  ctx.fillStyle = color;
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

export class ObservatoryScene {
  constructor(game, world, obj = null) {
    this.game = game;
    this.world = world;
    this.obj = obj;
    this.opaque = false;
    this.t = 0;
    this.page = 'tonight';
    this.sel = 0; // tonight's objects
    this.logSel = 0;
    this.logScroll = 0;
    this.rects = {};
    if (this.obj && typeof this.obj === 'object') this.obj.observing = true;
  }

  close() {
    if (this.obj && typeof this.obj === 'object') this.obj.observing = false;
    this.game.pop(this);
  }

  // ---- data --------------------------------------------------------------------
  tonight() {
    let s = null;
    try {
      s = typeof this.world?.skyTonight === 'function' ? this.world.skyTonight() : null;
    } catch {
      s = null;
    }
    if (!s || typeof s !== 'object') return { ok: false, why: 'The telescope is not set up yet.', objects: [] };
    const objects = (Array.isArray(s.objects) ? s.objects : []).filter((o) => o && SKY[o.id]).map((o) => ({
      id: o.id,
      name: o.name || SKY[o.id].name,
      kind: o.kind || SKY[o.id].kind,
      note: o.note ?? SKY[o.id].note,
      logged: !!o.logged,
    }));
    return { ok: !!s.ok, why: s.why ? String(s.why) : s.ok ? null : 'Nothing to see right now.', objects: s.ok ? objects : [] };
  }

  log() {
    let list = null;
    try {
      list = typeof this.world?.skyLog === 'function' ? this.world.skyLog() : null;
    } catch {
      list = null;
    }
    const byId = new Map((Array.isArray(list) ? list : []).filter((e) => e && SKY[e.id]).map((e) => [e.id, e]));
    return Object.entries(SKY).map(([id, d]) => {
      const e = byId.get(id);
      const logged = !!e?.logged;
      return { id, name: e?.name || d.name, kind: e?.kind || d.kind, logged, note: logged ? e?.note ?? d.note : null };
    });
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  logIt(o) {
    if (!o) return;
    if (o.logged) {
      this.toast(`${o.name} is already in your sky log.`);
      return;
    }
    const w = this.world;
    let res;
    try {
      res = typeof w?.logSky === 'function' ? w.logSky(o.id) || { ok: false, msg: 'No response.' } : { ok: false, msg: 'The telescope is not set up yet.' };
    } catch {
      res = { ok: false, msg: 'That did not work.' };
    }
    this.toast(res.msg || (res.ok ? `Logged ${o.name}.` : 'That did not work.'));
  }

  sceneSeason() {
    const w = this.world;
    return w?.season ?? w?.clock?.seasonKey ?? 'spring';
  }

  // ---- input -------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);

    if (input.pressed('cancel') || input.pressed('pause')) {
      this.close();
      return;
    }
    if (m.clicked && hit(this.rects.close)) {
      this.close();
      return;
    }
    if (m.clicked) {
      const tab = (this.rects.tabs || []).find((t) => hit(t));
      if (tab) {
        this.page = tab.page;
        return;
      }
    }
    if (input.pressed('hotbarPrev') || input.pressed('hotbarNext')) {
      this.page = this.page === 'tonight' ? 'log' : 'tonight';
      return;
    }

    if (this.page === 'log') {
      const n = this.log().length;
      if (input.nav('up')) this.logSel = (this.logSel + n - 1) % n;
      if (input.nav('down')) this.logSel = (this.logSel + 1) % n;
      if (m.wheel) this.logScroll = Math.max(0, this.logScroll + Math.sign(m.wheel) * 2);
      if (m.moved || m.clicked) {
        const r = (this.rects.logRows || []).find((x) => hit(x));
        if (r) this.logSel = r.idx;
      }
      return;
    }

    const sky = this.tonight();
    const objs = sky.objects;
    const n = objs.length;
    if (n) {
      this.sel = Math.max(0, Math.min(n - 1, this.sel));
      if (input.nav('left') || input.nav('up')) this.sel = (this.sel + n - 1) % n;
      if (input.nav('right') || input.nav('down')) this.sel = (this.sel + 1) % n;
      if (m.clicked && hit(this.rects.view)) {
        // nearest object to the click, within 14 px
        const v = this.rects.view;
        let best = -1;
        let bestD = 14 * 14;
        objs.forEach((o, i) => {
          const p = typeof SKY_GFX.skyPosition === 'function' ? SKY_GFX.skyPosition(o.id, v.w, v.h, this.t) : null; // M9: moving objects need the draw time
          if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
          const d = (v.x + p.x - m.x) ** 2 + (v.y + p.y - m.y) ** 2;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        if (best >= 0) this.sel = best;
        return;
      }
      if (m.clicked && hit(this.rects.prev)) {
        this.sel = (this.sel + n - 1) % n;
        return;
      }
      if (m.clicked && hit(this.rects.next)) {
        this.sel = (this.sel + 1) % n;
        return;
      }
      if (m.clicked && hit(this.rects.button)) {
        this.logIt(objs[this.sel]);
        return;
      }
      if (input.confirmPressed()) this.logIt(objs[this.sel]);
    } else if (input.confirmPressed()) this.toast(sky.why);
  }

  // ---- render --------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    const PW = Math.min(g.width - 8, 420);
    const PH = Math.min(g.height - 22, 240);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - 16 - PH) / 2));
    drawPanel(ctx, x, y, PW, PH, 'wood');
    this.rects = {};

    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    this.rects.tabs = [];
    let tx = x + 8;
    for (const [page, label] of PAGES) {
      const tw = measure(label) + 12;
      const tab = { x: tx, y: y + 5, w: tw, h: 15, page };
      this.rects.tabs.push(tab);
      drawPanel(ctx, tab.x, tab.y, tab.w, tab.h, page === this.page ? 'select' : 'slot');
      drawText(ctx, label, tab.x + 6, tab.y + 4, { color: page === this.page ? P.text : P.textSoft });
      tx += tw + 3;
    }
    const room = close.x - 6 - tx;
    if (room > 50) drawText(ctx, truncate('Larkspur Optics Telescope', room), close.x - 6, y + 9, { color: P.frame, align: 'right' });

    const ix = x + 9;
    const iw = PW - 18;
    const iy = y + 24;
    const ih = y + PH - 7 - iy;
    if (this.page === 'log') this.drawLog(ctx, ix, iy, iw, ih);
    else this.drawTonight(ctx, ix, iy, iw, ih);

    if (g.top === this) {
      const hints = this.page === 'log'
        ? [['up', 'Scroll'], ['hotbarNext', 'Page'], ['cancel', 'Close']]
        : [['left', 'Sight'], ['interact', 'Log it'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
      drawHintBar(ctx, g, hints, { mouse: null });
    }
  }

  drawTonight(ctx, x, y, w, h) {
    const sky = this.tonight();
    const objs = sky.objects;
    this.sel = Math.max(0, Math.min(Math.max(0, objs.length - 1), this.sel));
    const sel = objs[this.sel] || null;

    // left: the sky
    const vw = Math.round(w * 0.56);
    const vh = h;
    const view = { x, y, w: vw, h: vh };
    this.rects.view = view;
    drawPanel(ctx, x - 1, y - 1, vw + 2, vh + 2, 'slot');
    const w0 = this.world;
    const opts = {
      season: this.sceneSeason(),
      minutes: Number.isFinite(w0?.clock?.minutes) ? w0.clock.minutes : 22 * 60,
      day: Number.isFinite(w0?.clock?.day) ? w0.clock.day : 1,
      seed: w0?.seed ?? 0,
      objects: objs.map((o) => o.id),
      selected: sel?.id ?? null,
      time: this.t,
    };
    ctx.save?.();
    if (typeof SKY_GFX.drawSkyView === 'function') {
      try {
        SKY_GFX.drawSkyView(ctx, x, y, vw, vh, opts);
      } catch {
        ctx.fillStyle = '#10142a';
        ctx.fillRect(x, y, vw, vh);
      }
    } else {
      ctx.fillStyle = '#10142a';
      ctx.fillRect(x, y, vw, vh);
    }
    ctx.restore?.();
    if (!sky.ok) {
      // dim the sky and say why
      ctx.fillStyle = 'rgba(10,8,20,0.55)';
      ctx.fillRect(x, y, vw, vh);
      const lines = wrap(sky.why || 'Nothing to see right now.', vw - 24).slice(0, 4);
      const bh = lines.length * LINE_HEIGHT + 10;
      const by = y + Math.round((vh - bh) / 2);
      drawPanel(ctx, x + 6, by, vw - 12, bh, 'dark');
      lines.forEach((l, i) => drawText(ctx, l, x + Math.round(vw / 2), by + 5 + i * LINE_HEIGHT, { color: P.parchment, align: 'center' }));
    } else if (!objs.length) {
      drawPanel(ctx, x + 6, y + vh - 20, vw - 12, 14, 'dark');
      drawText(ctx, truncate('A clear sky, but nothing new up yet.', vw - 24), x + Math.round(vw / 2), y + vh - 16, { color: P.parchment, align: 'center' });
    } else {
      // n of m label
      const tag = `${this.sel + 1}/${objs.length} tonight`;
      const tw = measure(tag) + 8;
      drawPanel(ctx, x + vw - tw - 3, y + 3, tw, 13, 'dark');
      drawText(ctx, tag, x + vw - 7, y + 6, { color: P.parchment, align: 'right' });
    }

    // right: eyepiece + details
    const dx = x + vw + 5;
    const dw = w - vw - 5;
    drawPanel(ctx, dx, y, dw, h, 'paper');
    this.rects.button = null;
    this.rects.prev = null;
    this.rects.next = null;
    const px = dx + 6;
    const pw = dw - 12;
    const btnY = y + h - 18;
    const r = Math.max(14, Math.min(Math.floor((pw - 30) / 2), Math.floor(h * 0.24), 44));
    const ecx = dx + Math.round(dw / 2);
    const ecy = y + 6 + r;
    // eyepiece ring
    ctx.fillStyle = P.outline;
    ctx.fillRect(ecx - r - 2, ecy - r - 2, 2 * r + 4, 2 * r + 4);
    if (sel && typeof SKY_GFX.drawSkyObject === 'function') {
      try {
        SKY_GFX.drawSkyObject(ctx, sel.id, ecx, ecy, r, this.t);
      } catch {
        ctx.fillStyle = '#05060c';
        ctx.fillRect(ecx - r, ecy - r, 2 * r, 2 * r);
      }
    } else {
      ctx.fillStyle = '#05060c';
      ctx.fillRect(ecx - r, ecy - r, 2 * r, 2 * r);
    }
    // prev / next arrows beside the eyepiece
    if (objs.length > 1) {
      const ay = ecy - 6;
      this.rects.prev = { x: dx + 3, y: ay, w: 12, h: 13 };
      this.rects.next = { x: dx + dw - 15, y: ay, w: 12, h: 13 };
      for (const [rr, ch] of [[this.rects.prev, '<'], [this.rects.next, '>']]) {
        drawPanel(ctx, rr.x, rr.y, rr.w, rr.h, 'slot');
        drawText(ctx, ch, rr.x + 6, rr.y + 3, { color: P.text, align: 'center' });
      }
    }
    let py = ecy + r + 6;
    if (!sel) {
      const msg = sky.ok ? 'Pick a sight in the sky to look at it closely.' : 'Use the Sky log page to read what you have seen.';
      wrap(msg, pw).slice(0, Math.max(1, Math.floor((y + h - 4 - py) / LINE_HEIGHT))).forEach((l) => {
        drawText(ctx, l, px, py, { color: P.textSoft });
        py += LINE_HEIGHT;
      });
      return;
    }
    const kind = KIND_LABEL[sel.kind] || '';
    drawText(ctx, truncate(sel.name, pw - (kind ? measure(kind) + 6 : 0)), px, py, { color: P.text });
    if (kind) drawText(ctx, kind, px + pw, py, { color: P.textSoft, align: 'right' });
    py += LINE_HEIGHT + 1;
    const noteLines = wrap(String(sel.note ?? ''), pw);
    for (const l of noteLines) {
      if (py + LINE_HEIGHT > btnY - 2) break;
      drawText(ctx, l, px, py, { color: P.textSoft });
      py += LINE_HEIGHT;
    }
    // button
    if (sel.logged) {
      drawTick(ctx, px + pw - measure('Logged') - 10, btnY + 4, GOOD);
      drawText(ctx, 'Logged', px + pw, btnY + 3, { color: GOOD, align: 'right' });
    } else {
      const label = 'Log it';
      const bw = measure(label) + 16;
      const rr = { x: px + pw - bw, y: btnY, w: bw, h: 14 };
      this.rects.button = rr;
      drawPanel(ctx, rr.x, rr.y, rr.w, rr.h, 'select');
      drawText(ctx, label, rr.x + Math.round(bw / 2), rr.y + 3, { color: P.text, align: 'center' });
    }
  }

  drawLog(ctx, x, y, w, h) {
    drawPanel(ctx, x, y, w, h, 'paper');
    const list = this.log();
    const logged = list.filter((e) => e.logged).length;
    const px = x + 6;
    const pw = w - 12;
    drawText(ctx, `Sky log  ${logged}/${list.length}`, px, y + 5, { color: P.text });
    if (!logged) drawText(ctx, truncate('Look through the telescope on a clear night.', pw - 80), px + pw, y + 5, { color: P.textSoft, align: 'right' });
    const top = y + 5 + LINE_HEIGHT + 3;
    // each row: name + kind; the selected logged row shows its note underneath (in a footer box)
    const footH = LINE_HEIGHT * 2 + 6;
    const listH = y + h - 4 - footH - top;
    const visible = Math.max(1, Math.floor(listH / ROW_H));
    const n = list.length;
    this.logSel = Math.max(0, Math.min(n - 1, this.logSel));
    if (this.logSel < this.logScroll) this.logScroll = this.logSel;
    if (this.logSel >= this.logScroll + visible) this.logScroll = this.logSel - visible + 1;
    this.logScroll = Math.max(0, Math.min(this.logScroll, Math.max(0, n - visible)));
    this.rects.logRows = [];
    const iconR = 6;
    for (let k = 0; k < visible && this.logScroll + k < n; k++) {
      const idx = this.logScroll + k;
      const e = list[idx];
      const ry = top + k * ROW_H;
      const row = { x: px - 2, y: ry, w: pw + 4, h: ROW_H - 1, idx };
      this.rects.logRows.push(row);
      if (idx === this.logSel) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      // tiny eyepiece thumbnail for logged entries
      const cx = row.x + 3 + iconR;
      const cy = ry + Math.round((ROW_H - 1) / 2);
      ctx.fillStyle = P.outline;
      ctx.fillRect(cx - iconR - 1, cy - iconR - 1, 2 * iconR + 2, 2 * iconR + 2);
      if (e.logged && typeof SKY_GFX.drawSkyObject === 'function') {
        try {
          SKY_GFX.drawSkyObject(ctx, e.id, cx, cy, iconR, 0);
        } catch {
          ctx.fillStyle = '#05060c';
          ctx.fillRect(cx - iconR, cy - iconR, 2 * iconR, 2 * iconR);
        }
      } else {
        ctx.fillStyle = '#05060c';
        ctx.fillRect(cx - iconR, cy - iconR, 2 * iconR, 2 * iconR);
      }
      const nx = row.x + 2 * iconR + 9;
      const kind = e.logged ? KIND_LABEL[e.kind] || '' : '';
      const kw = kind ? measure(kind) + 8 : 0;
      drawText(ctx, truncate(e.logged ? e.name : '???', row.w - (nx - row.x) - kw - 12), nx, ry + 4, { color: e.logged ? P.text : P.textSoft });
      if (kind) drawText(ctx, kind, row.x + row.w - 12, ry + 4, { color: P.textSoft, align: 'right' });
      if (e.logged) drawTick(ctx, row.x + row.w - 9, ry + 5, GOOD);
    }
    if (n > visible) {
      const pct = this.logScroll / Math.max(1, n - visible);
      ctx.fillStyle = P.textSoft;
      ctx.fillRect(x + w - 4, top + Math.round((listH - 8) * pct), 2, 8);
    }
    // footer: the selected entry's note
    const fy = y + h - 4 - footH;
    drawPanel(ctx, px - 2, fy, pw + 4, footH, 'slot');
    const e = list[this.logSel];
    const text = e?.logged ? e.note || '' : 'Not seen yet. Some sights only show in one season, on moonless nights, or with a tracking mount.';
    wrap(String(text), pw - 4).slice(0, 2).forEach((l, i) => drawText(ctx, i === 1 ? truncate(l, pw - 4) : l, px + 1, fy + 3 + i * LINE_HEIGHT, { color: e?.logged ? P.text : P.textSoft }));
  }
}

