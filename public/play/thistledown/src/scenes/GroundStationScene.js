// Ground station (T6 space): three pages —
//   Satellites: your CubeSats (registered / commissioning / active) with launch date, next pass, last contact and
//     contact count, a "Register a kit" picker (kits in the bag, disabled with a reason) and "Cancel launch";
//   Forecast: the weather satellite's day cards (5, or 7 with the low-noise amplifier);
//   Reports: satellite reports (world.droneReports entries with source 'sat'), newest first.
// Reads world.spaceStatus() / world.forecast() / world.droneReports and acts only through world.spaceCommand(cmd, arg);
// every member is optional so the screen still draws before the space system exists.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, formatMoney, GOOD, BAD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { drawWeatherIcon } from '../ui/HUD.js';
import { ITEMS } from '../data/items.js';
import { WEATHER } from '../systems/Weather.js';
import { formatTime } from '../systems/Automation.js';
import { SATELLITES, LAUNCH_FEE } from '../data/space.js';

const AMBER = '#b07a1e';
const ROW_H = 18;
const PAGES = [['sats', 'Satellites'], ['forecast', 'Forecast'], ['reports', 'Reports']];
const STATE_LABEL = { registered: 'Waiting for launch', commissioning: 'Commissioning', active: 'In orbit' };
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

function stateColor(state) {
  return state === 'active' ? GOOD : state === 'commissioning' ? AMBER : P.textSoft;
}

/** The kit item id a satellite type is built from (for icons). */
const kitOf = (type) => SATELLITES[type]?.kit || null;

export class GroundStationScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.t = 0;
    this.page = 'sats';
    this.mode = 'main'; // 'main' | 'pick'
    this.sel = 0; // satellites list (last row = "Register a kit")
    this.scroll = 0;
    this.pickSel = 0;
    this.pickScroll = 0;
    this.repScroll = 0;
    this.rects = {};
  }

  // ---- data --------------------------------------------------------------------
  status() {
    let s = null;
    try {
      s = typeof this.world?.spaceStatus === 'function' ? this.world.spaceStatus() : null;
    } catch {
      s = null;
    }
    const ok = s && typeof s === 'object';
    return {
      known: !!ok,
      station: ok ? !!s.station : false,
      powered: ok ? !!s.powered : false,
      link: ok ? !!s.link : false,
      launchFee: ok && Number.isFinite(s.launchFee) ? s.launchFee : LAUNCH_FEE,
      nextLaunchLabel: ok && s.nextLaunchLabel ? String(s.nextLaunchLabel) : null,
      sats: ok && Array.isArray(s.sats) ? s.sats.filter((x) => x && typeof x === 'object') : [],
      kits: ok && Array.isArray(s.kits) ? s.kits.filter((x) => x && typeof x === 'object') : [],
    };
  }

  forecast() {
    let f = null;
    try {
      f = typeof this.world?.forecast === 'function' ? this.world.forecast() : null;
    } catch {
      f = null;
    }
    return Array.isArray(f) ? f.filter((d) => d && typeof d === 'object') : null;
  }

  reports() {
    const list = this.world?.droneReports;
    return Array.isArray(list) ? list.filter((e) => e && e.text != null && e.source === 'sat').slice().reverse() : [];
  }

  /** Satellites list rows: every satellite, then the "Register a kit" action row. */
  rows(st = this.status()) {
    return [...st.sats.map((s) => ({ sat: s })), { register: true }];
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  command(cmd, arg) {
    const w = this.world;
    let res;
    try {
      res = typeof w?.spaceCommand === 'function' ? w.spaceCommand(cmd, arg) || { ok: false, msg: 'No response.' } : { ok: false, msg: 'The ground station is offline.' };
    } catch {
      res = { ok: false, msg: 'That did not work.' };
    }
    this.toast(res.msg || (res.ok ? 'Done.' : 'That did not work.'));
    return res;
  }

  /** The details-panel button for the selected row: { key, label, dim, why }. */
  action(row, st) {
    if (!row) return null;
    if (row.register) {
      if (!st.known) return { key: 'pick', label: 'Register a kit', dim: true, why: 'The ground station is offline.' };
      if (!st.station) return { key: 'pick', label: 'Register a kit', dim: true, why: 'Place a ground station on the farm first.' };
      if (!st.kits.length) return { key: 'pick', label: 'Register a kit', dim: true, why: 'No satellite kits in your bag.' };
      return { key: 'pick', label: 'Register a kit', dim: false };
    }
    if (row.sat.state === 'registered') return { key: 'cancel', label: 'Cancel launch', dim: false };
    return null;
  }

  press(row, st) {
    const a = this.action(row, st);
    if (!a) return;
    if (a.dim) {
      this.toast(a.why);
      return;
    }
    if (a.key === 'pick') {
      this.mode = 'pick';
      this.pickSel = 0;
      this.pickScroll = 0;
    } else if (a.key === 'cancel') this.command('cancel', row.sat.id);
  }

  pick(kit) {
    if (!kit) {
      this.mode = 'main';
      return;
    }
    if (kit.allowed === false) {
      this.toast(kit.why || 'That kit cannot be registered.');
      return;
    }
    const res = this.command('register', kit.slot);
    if (res.ok) this.mode = 'main';
  }

  setPage(page) {
    this.page = page;
    this.mode = 'main';
  }

  // ---- input -------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);

    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.mode !== 'main') this.mode = 'main';
      else this.game.pop(this);
      return;
    }
    if (m.clicked && hit(this.rects.close)) {
      this.game.pop(this);
      return;
    }
    if (m.clicked) {
      const tab = (this.rects.tabs || []).find((t) => hit(t));
      if (tab) {
        this.setPage(tab.page);
        return;
      }
    }
    if (this.mode === 'main' && (input.pressed('hotbarPrev') || input.pressed('hotbarNext'))) {
      const i = PAGES.findIndex(([p]) => p === this.page);
      const d = input.pressed('hotbarPrev') ? -1 : 1;
      this.setPage(PAGES[(i + d + PAGES.length) % PAGES.length][0]);
      return;
    }
    if (this.page === 'reports') {
      if (input.nav('up')) this.repScroll = Math.max(0, this.repScroll - 1);
      if (input.nav('down')) this.repScroll += 1;
      if (m.wheel) this.repScroll = Math.max(0, this.repScroll + Math.sign(m.wheel) * 2);
      return;
    }
    if (this.page === 'forecast') return;

    const st = this.status();
    if (this.mode === 'pick') {
      const n = st.kits.length + 1; // + Back
      this.pickSel = Math.max(0, Math.min(n - 1, this.pickSel));
      if (input.nav('up')) this.pickSel = (this.pickSel + n - 1) % n;
      if (input.nav('down')) this.pickSel = (this.pickSel + 1) % n;
      if (m.wheel) this.pickScroll = Math.max(0, this.pickScroll + Math.sign(m.wheel));
      if (m.moved || m.clicked) {
        const r = (this.rects.pick || []).find((x) => hit(x));
        if (r) {
          this.pickSel = r.idx;
          if (m.clicked) {
            this.pick(st.kits[r.idx] || null);
            return;
          }
        }
      }
      if (input.confirmPressed()) this.pick(st.kits[this.pickSel] || null);
      return;
    }

    const rows = this.rows(st);
    const n = rows.length;
    this.sel = Math.max(0, Math.min(n - 1, this.sel));
    if (input.nav('up')) this.sel = (this.sel + n - 1) % n;
    if (input.nav('down')) this.sel = (this.sel + 1) % n;
    if (m.wheel) this.scroll = Math.max(0, this.scroll + Math.sign(m.wheel));
    if (m.moved || m.clicked) {
      const r = (this.rects.rows || []).find((x) => hit(x));
      if (r) this.sel = r.idx;
    }
    if (m.clicked && hit(this.rects.button)) {
      this.press(rows[this.sel], st);
      return;
    }
    if (input.confirmPressed()) this.press(rows[this.sel], st);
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

    // header: tabs, title, close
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
    if (room > 50) drawText(ctx, truncate('Skyward Ground Station', room), close.x - 6, y + 9, { color: P.frame, align: 'right' });

    const st = this.status();
    const ix = x + 9;
    const iw = PW - 18;
    // status line: power, link, next launch, fee
    const sy = y + 24;
    this.drawStatus(ctx, ix, sy, iw, st);
    const iy = sy + LINE_HEIGHT + 3;
    const ih = y + PH - 7 - iy;

    if (this.page === 'forecast') this.drawForecast(ctx, ix, iy, iw, ih);
    else if (this.page === 'reports') this.drawReports(ctx, ix, iy, iw, ih);
    else this.drawSats(ctx, ix, iy, iw, ih, st);

    if (g.top === this) drawHintBar(ctx, g, this.hints(), { mouse: null });
  }

  hints() {
    if (this.page === 'reports') return [['up', 'Scroll'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
    if (this.page === 'forecast') return [['hotbarNext', 'Page'], ['cancel', 'Close']];
    if (this.mode === 'pick') return [['up', 'Choose'], ['interact', 'Register'], ['cancel', 'Back']];
    return [['up', 'Satellite'], ['interact', 'OK'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
  }

  drawStatus(ctx, x, y, w, st) {
    const parts = [];
    if (!st.known) parts.push({ text: 'Station offline', color: BAD });
    else if (!st.station) parts.push({ text: 'No ground station on the farm', color: BAD });
    else {
      parts.push({ text: st.powered ? 'Power on' : 'No power', color: st.powered ? GOOD : BAD });
      parts.push({ text: st.link ? 'Relay link up' : 'No relay link', color: st.link ? GOOD : P.textSoft });
    }
    if (st.nextLaunchLabel) parts.push({ text: `Next launch ${st.nextLaunchLabel}`, color: P.text });
    parts.push({ text: `Fee ${formatMoney(st.launchFee)}`, color: P.goldDark });
    let cx = x;
    for (const p of parts) {
      const t = truncate(p.text, x + w - cx);
      if (x + w - cx < 24) break;
      drawText(ctx, t, cx, y, { color: p.color });
      cx += measure(t) + 10;
    }
  }

  // ---- satellites ----------------------------------------------------------------
  drawSats(ctx, x, y, w, h, st) {
    const rows = this.rows(st);
    this.sel = Math.max(0, Math.min(rows.length - 1, this.sel));
    const LW = Math.min(130, Math.round(w * 0.38));
    // list
    drawPanel(ctx, x, y, LW, h, 'slot');
    const visible = Math.max(1, Math.floor((h - 4) / ROW_H));
    if (this.sel < this.scroll) this.scroll = this.sel;
    if (this.sel >= this.scroll + visible) this.scroll = this.sel - visible + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, rows.length - visible)));
    this.rects.rows = [];
    for (let k = 0; k < visible && this.scroll + k < rows.length; k++) {
      const idx = this.scroll + k;
      const r = rows[idx];
      const ry = y + 2 + k * ROW_H;
      const row = { x: x + 2, y: ry, w: LW - 4, h: ROW_H - 1, idx };
      this.rects.rows.push(row);
      if (idx === this.sel) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      const textColor = idx === this.sel ? P.text : P.textSoft;
      if (r.register) {
        drawText(ctx, '+', row.x + 6, ry + 5, { color: textColor });
        drawText(ctx, truncate('Register a kit', row.w - 22), row.x + 20, ry + 5, { color: textColor });
        continue;
      }
      const kit = kitOf(r.sat.type);
      if (kit && ITEMS[kit]) drawItemIcon(ctx, kit, row.x + 1, ry);
      ctx.fillStyle = stateColor(r.sat.state);
      ctx.fillRect(row.x + row.w - 7, ry + 6, 4, 4);
      const name = r.sat.name || SATELLITES[r.sat.type]?.name || 'Satellite';
      drawText(ctx, truncate(name, row.w - 30), row.x + 20, ry + 5, { color: textColor });
    }
    if (rows.length > visible) drawText(ctx, `${this.sel + 1}/${rows.length}`, x + LW - 4, y + h - 10, { color: P.textSoft, align: 'right' });

    const dx = x + LW + 4;
    const dw = w - LW - 4;
    if (this.mode === 'pick') this.drawPicker(ctx, dx, y, dw, h, st);
    else this.drawDetail(ctx, dx, y, dw, h, rows[this.sel], st);
  }

  drawDetail(ctx, x, y, w, h, row, st) {
    drawPanel(ctx, x, y, w, h, 'paper');
    this.rects.button = null;
    const px = x + 6;
    const pw = w - 12;
    let py = y + 5;
    const btnY = y + h - 18;
    const para = (text, color = P.textSoft, max = 99) => {
      const lines = wrap(String(text ?? ''), pw);
      for (const l of lines.slice(0, max)) {
        if (py + LINE_HEIGHT > btnY - 2) return;
        drawText(ctx, l, px, py, { color });
        py += LINE_HEIGHT;
      }
    };
    if (!row) return;
    if (row.register) {
      drawText(ctx, 'Register a CubeSat kit', px, py, { color: P.text });
      py += LINE_HEIGHT + 2;
      if (!st.station) para('Place a Skyward ground station on the farm. It talks to your satellites as they pass overhead - and it needs power at pass time.');
      else {
        para(`Rideshare launches leave on Sundays${st.nextLaunchLabel ? ` (next: ${st.nextLaunchLabel})` : ''}. Register a kit by Saturday night. The launch fee is ${formatMoney(st.launchFee)}; cancel before launch for a full refund.`);
        py += 2;
        if (!st.kits.length) para('No satellite kits in your bag. The Skyward Orbital catalogue at the general store sells them.', P.text);
        else para(`${st.kits.length} kit${st.kits.length === 1 ? '' : 's'} in your bag.`, P.text);
      }
    } else {
      const s = row.sat;
      const def = SATELLITES[s.type] || {};
      const name = s.name || def.name || 'Satellite';
      const stateText = STATE_LABEL[s.state] || String(s.state || 'Unknown');
      const sw = measure(stateText);
      drawText(ctx, truncate(name, pw - sw - 8), px, py, { color: P.text });
      drawText(ctx, stateText, px + pw, py, { color: stateColor(s.state), align: 'right' });
      py += LINE_HEIGHT + 2;
      para(s.desc || def.desc || '', P.textSoft, 3);
      py += 3;
      const facts = [];
      if (s.launchLabel) facts.push([s.state === 'registered' ? 'Launch' : 'Launched', s.launchLabel]);
      if (s.state === 'active' || s.nextPassLabel) facts.push(['Next pass', s.nextPassLabel || '-']);
      if (s.state !== 'registered') facts.push(['Last contact', s.lastContactLabel || 'not yet']);
      if (s.state !== 'registered') facts.push(['Contacts', String(Math.max(0, Math.floor(num(s.contacts))))]);
      for (const [k, v] of facts) {
        if (py + LINE_HEIGHT > btnY - 2) break;
        drawText(ctx, k, px, py, { color: P.textSoft });
        drawText(ctx, truncate(v, pw - 70), px + pw, py, { color: P.text, align: 'right' });
        py += LINE_HEIGHT;
      }
      if (s.state === 'active' && st.station && !st.powered && py + LINE_HEIGHT <= btnY - 2) {
        drawText(ctx, truncate('The station has no power - passes are being missed.', pw), px, py, { color: BAD });
        py += LINE_HEIGHT;
      }
    }

    const a = this.action(row, st);
    if (a) {
      const bw = measure(a.label) + 16;
      const r = { x: px + pw - bw, y: btnY, w: bw, h: 14 };
      this.rects.button = r;
      drawPanel(ctx, r.x, r.y, r.w, r.h, a.dim ? 'slot' : 'select');
      drawText(ctx, a.label, r.x + Math.round(bw / 2), r.y + 3, { color: a.dim ? P.textSoft : P.text, align: 'center' });
      if (a.dim && a.why) drawText(ctx, truncate(a.why, pw - bw - 8), px, btnY + 3, { color: BAD });
    }
  }

  drawPicker(ctx, x, y, w, h, st) {
    drawPanel(ctx, x, y, w, h, 'paper');
    const px = x + 6;
    const pw = w - 12;
    drawText(ctx, 'Which kit?', px, y + 5, { color: P.text });
    const list = [...st.kits, null]; // + Back
    const top = y + 5 + LINE_HEIGHT + 3;
    const visible = Math.max(1, Math.floor((y + h - 4 - top) / ROW_H));
    this.pickSel = Math.max(0, Math.min(list.length - 1, this.pickSel));
    if (this.pickSel < this.pickScroll) this.pickScroll = this.pickSel;
    if (this.pickSel >= this.pickScroll + visible) this.pickScroll = this.pickSel - visible + 1;
    this.pickScroll = Math.max(0, Math.min(this.pickScroll, Math.max(0, list.length - visible)));
    this.rects.pick = [];
    for (let k = 0; k < visible && this.pickScroll + k < list.length; k++) {
      const idx = this.pickScroll + k;
      const kit = list[idx];
      const ry = top + k * ROW_H;
      const row = { x: px - 2, y: ry, w: pw + 4, h: ROW_H - 1, idx };
      this.rects.pick.push(row);
      if (idx === this.pickSel) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      if (!kit) {
        drawText(ctx, 'Back', row.x + 20, ry + 5, { color: P.textSoft });
        continue;
      }
      const dim = kit.allowed === false;
      const a = ctx.globalAlpha;
      if (dim) ctx.globalAlpha = 0.5;
      if (kit.id && ITEMS[kit.id]) drawItemIcon(ctx, kit.id, row.x + 1, ry);
      ctx.globalAlpha = a;
      const name = kit.name || ITEMS[kit.id]?.name || 'Kit';
      if (dim && kit.why) {
        const nw = Math.min(measure(name), Math.round((row.w - 26) * 0.45));
        drawText(ctx, truncate(name, nw), row.x + 20, ry + 5, { color: P.textSoft });
        drawText(ctx, truncate(kit.why, row.w - 30 - nw), row.x + row.w - 4, ry + 5, { color: BAD, align: 'right' });
      } else drawText(ctx, truncate(name, row.w - 24), row.x + 20, ry + 5, { color: dim ? P.textSoft : P.text });
    }
    if (list.length > visible) drawText(ctx, `${this.pickSel + 1}/${list.length}`, x + w - 4, y + 5, { color: P.textSoft, align: 'right' });
  }

  // ---- forecast ------------------------------------------------------------------
  drawForecast(ctx, x, y, w, h) {
    drawPanel(ctx, x, y, w, h, 'paper');
    const f = this.forecast();
    const px = x + 6;
    const pw = w - 12;
    if (!f || !f.length) {
      wrap('No weather satellite yet. Launch a Weather CubeSat to see the valley\'s weather 5 days ahead (7 with a low-noise amplifier).', pw - 4)
        .forEach((l, i) => drawText(ctx, l, px, y + 8 + i * LINE_HEIGHT, { color: P.textSoft }));
      return;
    }
    drawText(ctx, `${f.length}-day forecast from your weather satellite`, px, y + 5, { color: P.text });
    const days = f.slice(0, 7);
    const gap = 3;
    const cw = Math.floor((pw - gap * (days.length - 1)) / days.length);
    const ch = Math.min(58, h - 24);
    const cy = y + 5 + LINE_HEIGHT + 4;
    days.forEach((d, i) => {
      const cx = px + i * (cw + gap);
      drawPanel(ctx, cx, cy, cw, ch, 'slot');
      const label = truncate(d.label != null ? String(d.label) : `Day ${num(d.day, i + 1)}`, cw - 4);
      drawText(ctx, label, cx + Math.round(cw / 2), cy + 4, { color: P.text, align: 'center' });
      const key = WEATHER[d.weather] ? d.weather : null;
      if (key) drawWeatherIcon(ctx, key, cx + Math.round(cw / 2) - 7, cy + 16);
      const wname = key ? WEATHER[key].name : '?';
      drawText(ctx, truncate(wname, cw - 4), cx + Math.round(cw / 2), cy + 36, { color: WEATHER[key]?.waters ? '#3c6fa8' : P.textSoft, align: 'center' });
    });
    const rainy = days.filter((d) => WEATHER[d.weather]?.waters).length;
    const note = rainy ? `${rainy} wet day${rainy === 1 ? '' : 's'} ahead - the sky will water your crops.` : 'No rain ahead - keep the watering can handy.';
    const ny = cy + ch + 6;
    if (ny + LINE_HEIGHT <= y + h - 2) drawText(ctx, truncate(note, pw), px, ny, { color: P.textSoft });
  }

  // ---- reports -------------------------------------------------------------------
  drawReports(ctx, x, y, w, h) {
    drawPanel(ctx, x, y, w, h, 'paper');
    const list = this.reports();
    const px = x + 6;
    const pw = w - 12;
    if (!list.length) {
      wrap('No satellite reports yet. Your satellites report here after each pass the station catches.', pw - 4)
        .forEach((l, i) => drawText(ctx, l, px, y + 8 + i * LINE_HEIGHT, { color: P.textSoft }));
      return;
    }
    const stampOf = (e) => `Day ${num(e.day, 1)} ${Number.isFinite(e.minutes) ? formatTime(e.minutes) : ''}`.trim();
    const stampW = Math.min(Math.round(pw * 0.4), Math.max(...list.map((e) => measure(stampOf(e)))));
    const textW = Math.max(40, pw - stampW - 8);
    const lines = [];
    for (const e of list) {
      wrap(String(e.text), textW).forEach((b, i) => lines.push({ stamp: i === 0 ? stampOf(e) : '', text: b }));
      lines.push(null);
    }
    const visible = Math.max(1, Math.floor((h - 8) / LINE_HEIGHT));
    this.repScroll = Math.max(0, Math.min(this.repScroll, Math.max(0, lines.length - visible)));
    for (let k = 0; k < visible && this.repScroll + k < lines.length; k++) {
      const l = lines[this.repScroll + k];
      if (!l) continue;
      const ly = y + 5 + k * LINE_HEIGHT;
      if (l.stamp) drawText(ctx, truncate(l.stamp, stampW), px, ly, { color: P.textSoft });
      drawText(ctx, truncate(l.text, textW), px + stampW + 8, ly, { color: P.text });
    }
    if (lines.length > visible) {
      const pct = this.repScroll / Math.max(1, lines.length - visible);
      ctx.fillStyle = P.textSoft;
      ctx.fillRect(x + w - 4, y + 4 + Math.round((h - 16) * pct), 2, 8);
    }
  }
}
