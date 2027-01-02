// Energy dashboard (T1): live power-flow diagram, battery gauge, inverter mode + reserve settings,
// equipment summary, 7-day history chart and the season's net-metering account.
// Reads world.power (PowerGrid) and world.powerSetup(); every field is optional so the screen
// still works before any equipment exists.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawItemIcon } from '../gfx/icons.js';
import { drawHintBar, formatMoney, GOOD, BAD } from '../ui/Tooltip.js';
import { drawWeatherIcon } from '../ui/HUD.js';
import { WEATHER } from '../systems/Weather.js';
import { DEVICES, TARIFF, MODES } from '../data/energy.js';

const MODE_KEYS = Object.keys(MODES);
const PAGES = ['Live', 'History & account'];
const COL = {
  pv: '#d9a520',
  load: '#d9733a',
  battery: '#3d8a5a',
  grid: '#6a5ab0',
  line: '#b89a72',
  dim: '#c9b28c',
};

const num = (v) => (Number.isFinite(v) ? v : 0);
const AMBER_NOTE = '#b07a1e';

/** '850 W' below 1 kW, '1.2 kW' above. */
export function fmtKW(v) {
  const a = Math.abs(num(v));
  if (a < 0.0005) return '0 W';
  return a < 1 ? `${Math.round(a * 1000)} W` : `${a.toFixed(1)} kW`;
}

export function fmtKWh(v) {
  const a = num(v);
  return `${Math.abs(a) < 10 ? a.toFixed(1) : Math.round(a)} kWh`;
}

/** 'Spring 3, Year 1' → 'Sp 3'. */
function shortDate(label) {
  const m = /^(\w+)\s+(\d+)/.exec(String(label || ''));
  return m ? `${m[1].slice(0, 2)} ${m[2]}` : String(label || '').slice(0, 5);
}

export class EnergyDashboardScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.page = 0;
    this.focus = 0; // Live page: 0 = mode, 1 = reserve
    this.t = 0;
    this.rects = {};
  }

  get power() {
    return this.world?.power || null;
  }

  get setup() {
    const s = typeof this.world?.powerSetup === 'function' ? this.world.powerSetup() : null;
    return {
      panels: num(s?.panels),
      inverters: num(s?.inverters),
      batteryIds: Array.isArray(s?.batteryIds) ? s.batteryIds : [],
      meter: !!s?.meter,
      monitors: num(s?.monitors),
      lamps: num(s?.lamps),
      wired: !!s?.wired,
    };
  }

  hasEquipment(s = this.setup) {
    return s.panels + s.inverters + s.batteryIds.length + s.monitors + s.lamps > 0 || s.meter;
  }

  // ---- settings ------------------------------------------------------------
  cycleMode(d) {
    const pw = this.power;
    if (!pw) return;
    const i = Math.max(0, MODE_KEYS.indexOf(pw.mode));
    pw.mode = MODE_KEYS[(i + d + MODE_KEYS.length) % MODE_KEYS.length];
    this.game.bus?.emit?.('power:mode', { mode: pw.mode });
  }

  stepReserve(d) {
    const pw = this.power;
    if (!pw) return;
    const r = Math.round((num(pw.reserve ?? 0.3) + d * 0.1) * 10) / 10;
    pw.reserve = Math.max(0.1, Math.min(0.9, r));
  }

  // ---- input ---------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('cancel') || input.pressed('pause')) {
      this.game.pop(this);
      return;
    }
    if (input.pressed('hotbarPrev')) this.page = (this.page + PAGES.length - 1) % PAGES.length;
    if (input.pressed('hotbarNext')) this.page = (this.page + 1) % PAGES.length;
    if (input.codePressed?.('Digit1')) this.page = 0;
    if (input.codePressed?.('Digit2')) this.page = 1;

    const m = input.mouse;
    if (m.clicked) {
      const hit = (r) => r && pointInRect(m.x, m.y, r);
      (this.rects.tabs || []).forEach((r, i) => {
        if (hit(r)) this.page = i;
      });
      if (this.page === 0) {
        if (hit(this.rects.modeL)) this.cycleMode(-1);
        if (hit(this.rects.modeR)) this.cycleMode(1);
        if (hit(this.rects.resL)) this.stepReserve(-1);
        if (hit(this.rects.resR)) this.stepReserve(1);
        if (hit(this.rects.modeRow)) this.focus = 0;
        if (hit(this.rects.resRow)) this.focus = 1;
      }
      if (hit(this.rects.close)) {
        this.game.pop(this);
        return;
      }
    }

    if (this.page === 0 && this.power) {
      if (input.nav('up') || input.nav('down')) this.focus = 1 - this.focus;
      const d = input.nav('left') ? -1 : input.nav('right') ? 1 : 0;
      if (d) {
        if (this.focus === 0) this.cycleMode(d);
        else this.stepReserve(d);
      }
      if (input.confirmPressed() && this.focus === 0) this.cycleMode(1);
    } else if (input.confirmPressed()) {
      this.page = (this.page + 1) % PAGES.length;
    }
  }

  // ---- render --------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);

    const PW = Math.min(g.width - 8, 360);
    const PH = Math.min(g.height - 22, 236);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - 16 - PH) / 2));
    drawPanel(ctx, x, y, PW, PH, 'wood');

    // header: tabs on the left, title + close on the right
    this.rects.tabs = [];
    let tx = x + 8;
    PAGES.forEach((name, i) => {
      const w = measure(name) + 12;
      const r = { x: tx, y: y + 6, w, h: 13 };
      this.rects.tabs.push(r);
      drawPanel(ctx, r.x, r.y, r.w, r.h, i === this.page ? 'select' : 'slot');
      drawText(ctx, name, r.x + 6, r.y + 3, { color: i === this.page ? P.text : P.textSoft });
      tx += w + 3;
    });
    const title = PW > 300 ? 'Hearthline Energy Monitor' : 'Energy';
    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    if (tx + measure(title) + 8 < close.x - 4) drawText(ctx, title, close.x - 6, y + 9, { color: P.frame, align: 'right' });

    const ix = x + 9;
    const iw = PW - 18;
    const iy = y + 24;
    const ih = PH - 30;
    const s = this.setup;
    const pw = this.power;
    if (!pw || !this.hasEquipment(s)) {
      this.drawEmpty(ctx, ix, iy, iw, ih, s);
    } else if (this.page === 0) {
      this.drawLive(ctx, ix, iy, iw, ih, pw, s);
    } else {
      this.drawHistory(ctx, ix, iy, iw, ih, pw, s);
    }

    if (g.top === this) {
      const pairs = this.page === 0 && pw ? [['left', 'Change'], ['hotbarNext', 'Page'], ['cancel', 'Close']] : [['hotbarNext', 'Page'], ['cancel', 'Close']];
      drawHintBar(ctx, g, pairs);
    }
  }

  drawEmpty(ctx, x, y, w, h, s) {
    drawPanel(ctx, x, y, w, h, 'slot');
    let cy = y + 10;
    drawText(ctx, 'No energy equipment yet', x + w / 2, cy, { color: P.text, align: 'center' });
    cy += 16;
    const ids = ['solar_panel', 'hybrid_inverter', 'battery_bank', 'grid_meter'];
    const gap = Math.min(70, Math.floor((w - 20) / ids.length));
    const sx = Math.round(x + (w - gap * ids.length) / 2);
    ids.forEach((id, i) => {
      const cx = sx + i * gap + Math.floor(gap / 2);
      drawItemIcon(ctx, id, cx - 8, cy, {});
      for (const [k, line] of wrap(DEVICES[id]?.short || id, gap - 4).entries()) {
        drawText(ctx, line, cx, cy + 20 + k * LINE_HEIGHT, { color: P.textSoft, align: 'center' });
      }
    });
    cy += 48;
    const tips = [
      'Order equipment from the energy catalogue at the general store.',
      'A hybrid inverter is needed for panels and batteries to work.',
      'A grid connection lets you buy power when short and earn net-metering credit for surplus.',
    ];
    for (const t of tips) {
      for (const line of wrap(t, w - 20)) {
        drawText(ctx, line, x + 10, cy, { color: P.text });
        cy += LINE_HEIGHT;
      }
      cy += 3;
    }
  }

  // ---- live page -------------------------------------------------------------
  drawLive(ctx, x, y, w, h, pw, s) {
    const last = pw.last || {};
    const pv = Math.max(0, num(last.pv));
    const load = Math.max(0, num(last.load));
    const batt = num(last.battery);
    const grid = num(last.grid);
    const unmet = Math.max(0, num(last.unmet));
    const clipped = Math.max(0, num(last.clipped));
    const soc = Math.max(0, Math.min(1, num(last.soc)));
    const cap = Math.max(0, num(last.capacityKWh));
    const hasBatt = s.batteryIds.length > 0;

    // Flow diagram
    const dh = 92;
    drawPanel(ctx, x, y, w, dh, 'slot');
    const bw = 62;
    const bh = 38;
    const colX = [x + Math.round(w * 0.17), x + Math.round(w * 0.5), x + Math.round(w * 0.83)];
    const top = y + 6;
    const bot = y + dh - bh - 6;
    const mid = Math.round((top + bot) / 2);
    const nodes = {
      pv: { cx: colX[0], y: top, on: s.panels > 0 },
      inv: { cx: colX[1], y: mid, on: s.inverters > 0 },
      house: { cx: colX[2], y: top, on: s.wired || load > 0 },
      batt: { cx: colX[0], y: bot, on: hasBatt },
      grid: { cx: colX[2], y: bot, on: s.meter },
    };
    const centre = (n) => ({ x: n.cx, y: n.y + Math.round(bh / 2) });
    const links = [
      { a: 'pv', b: 'inv', kw: pv, col: COL.pv },
      { a: 'inv', b: 'house', kw: load, col: COL.load },
      { a: 'inv', b: 'batt', kw: batt, col: COL.battery },
      { a: 'grid', b: 'inv', kw: grid, col: COL.grid },
    ];
    for (const l of links) {
      const A = centre(nodes[l.a]);
      const B = centre(nodes[l.b]);
      const live = nodes[l.a].on && nodes[l.b].on;
      this.line(ctx, A, B, live ? COL.line : COL.dim);
      if (live && Math.abs(l.kw) > 0.005) this.dots(ctx, l.kw > 0 ? A : B, l.kw > 0 ? B : A, Math.abs(l.kw), l.col);
    }

    const battVal = Math.abs(batt) < 0.005 ? 'idle' : `${batt > 0 ? '+' : '-'}${fmtKW(batt)}`;
    const gridVal = Math.abs(grid) < 0.005 ? 'idle' : `${grid > 0 ? 'in' : 'out'} ${fmtKW(grid)}`;
    this.node(ctx, nodes.pv, bw, bh, 'solar_panel', s.panels ? `Panels x${s.panels}` : 'No panels', s.panels ? fmtKW(pv) : '-', COL.pv);
    this.node(ctx, nodes.inv, bw, bh, 'hybrid_inverter', s.inverters ? (s.inverters > 1 ? `Inverter x${s.inverters}` : 'Inverter') : 'No inverter', s.inverters ? (clipped > 0.005 ? 'clipping' : 'on') : 'missing', clipped > 0.005 ? BAD : P.textSoft);
    this.node(ctx, nodes.house, bw, bh, null, s.lamps ? `House+${s.lamps} lamp${s.lamps > 1 ? 's' : ''}` : 'House', fmtKW(load), COL.load, { lampsOn: !!last.lampsOn, lamps: s.lamps });
    this.node(ctx, nodes.batt, bw, bh, 'battery_bank', hasBatt ? `Battery ${Math.round(soc * 100)}%` : 'No battery', hasBatt ? battVal : '-', COL.battery);
    this.node(ctx, nodes.grid, bw, bh, 'grid_meter', s.meter ? 'Grid' : 'No grid', s.meter ? gridVal : '-', COL.grid);

    let cy = y + dh + 4;

    // Battery gauge
    if (hasBatt) {
      drawText(ctx, 'Battery', x, cy, { color: P.text });
      const gx = x + 44;
      const gw = Math.max(40, w - 44 - 80);
      this.gauge(ctx, gx, cy - 1, gw, 9, soc, pw.mode === 'backup' ? num(pw.reserve ?? 0.3) : null);
      drawText(ctx, `${(soc * cap).toFixed(1)}/${cap.toFixed(1)} kWh`, x + w, cy, { color: P.textSoft, align: 'right' });
      cy += 12;
    }

    // Status + weather/sun
    const status = this.status(last, s);
    drawText(ctx, status.text, x, cy, { color: status.color });
    const wKey = this.world.weather?.today;
    const ratedKW = s.panels * num(DEVICES.solar_panel?.ratedKW);
    const sunPct = ratedKW > 0 ? Math.round(Math.min(1, pv / ratedKW) * 100) : null;
    const right = [WEATHER[wKey]?.name, sunPct != null ? `panels ${sunPct}%` : null].filter(Boolean).join(' - ');
    if (right) {
      const rw = measure(right);
      if (measure(status.text) + rw + 26 < w) {
        drawText(ctx, right, x + w, cy, { color: P.textSoft, align: 'right' });
        if (wKey) drawWeatherIcon(ctx, wKey, x + w - rw - 17, cy - 3);
      }
    }
    cy += 13;

    // Settings: mode + reserve
    const mode = MODES[pw.mode] ? pw.mode : 'self_use';
    cy = this.settingRow(ctx, x, cy, w, 0, 'Inverter mode', MODES[mode].name, 'mode');
    for (const line of wrap(MODES[mode].desc, w - 8).slice(0, 2)) {
      drawText(ctx, line, x + 4, cy, { color: P.textSoft });
      cy += LINE_HEIGHT;
    }
    cy += 2;
    const resActive = mode === 'backup';
    cy = this.settingRow(ctx, x, cy, w, 1, 'Battery reserve', `${Math.round(num(pw.reserve ?? 0.3) * 100)}%`, 'res', !resActive);
    cy += 2;

    // Equipment line + guidance
    const kWp = s.panels * num(DEVICES.solar_panel?.ratedKW);
    const invMax = s.inverters * num(DEVICES.hybrid_inverter?.pvMaxKW);
    const parts = [
      `${s.panels} panel${s.panels === 1 ? '' : 's'} (${kWp.toFixed(1)} kWp)`,
      `${s.inverters} inverter${s.inverters === 1 ? '' : 's'}${s.inverters ? ` (${invMax.toFixed(1)} kW PV max)` : ''}`,
      `${s.batteryIds.length} batter${s.batteryIds.length === 1 ? 'y' : 'ies'}`,
      s.meter ? 'grid: connected' : 'grid: none',
    ];
    const notes = [];
    // T7: panel cleanliness (world.panelCondition: { panels, avg, dirty })
    const pc = typeof this.world?.panelCondition === 'function' ? this.world.panelCondition() : null;
    if (pc && num(pc.panels) > 0) {
      const avg = Math.max(0, Math.min(1, Number.isFinite(pc.avg) ? pc.avg : 1));
      const dirty = Math.max(0, Math.round(num(pc.dirty)));
      const tail = dirty ? ` (${dirty} dusty) - rain or a watering can cleans them` : '';
      notes.push({ text: `Panels: ${Math.round(avg * 100)}% clean${tail}`, color: avg < 0.9 ? AMBER_NOTE : P.textSoft });
    }
    if (!s.inverters && (s.panels || hasBatt)) notes.push({ text: 'Place a Tidewell H3 Hybrid Inverter to use panels and batteries.', color: BAD });
    else if (s.inverters && kWp > invMax + 1e-6) notes.push({ text: `Panels exceed the inverter's ${invMax.toFixed(1)} kW PV input: extra sun is clipped.`, color: BAD });
    if (!s.meter) notes.push({ text: 'No grid connection: surplus is wasted and shortfalls turn lamps off.', color: P.textSoft });
    const lines = [...wrap(parts.join(', '), w).map((t) => ({ text: t, color: P.text })), ...notes.flatMap((n) => wrap(n.text, w).map((t) => ({ text: t, color: n.color })))];
    for (const l of lines) {
      if (cy + LINE_HEIGHT > y + h + 2) break;
      drawText(ctx, l.text, x, cy, { color: l.color });
      cy += LINE_HEIGHT;
    }
  }

  status(last, s) {
    const unmet = num(last.unmet);
    const grid = num(last.grid);
    const batt = num(last.battery);
    const pv = num(last.pv);
    if (unmet > 0.001) return { text: s.lamps ? 'Not enough power: lamps off' : 'Not enough power', color: BAD };
    if (grid < -0.005) return { text: `Exporting ${fmtKW(grid)}`, color: GOOD };
    if (grid > 0.005) return { text: batt < -0.005 ? 'Battery and grid supplying' : `Running on grid (${fmtKW(grid)})`, color: P.text };
    if (batt < -0.005) return { text: 'Battery discharging', color: P.text };
    if (batt > 0.005) return { text: `Charging battery ${fmtKW(batt)}`, color: GOOD };
    if (pv > 0.005) return { text: 'Sun powering the farm', color: GOOD };
    return { text: 'Idle', color: P.textSoft };
  }

  settingRow(ctx, x, y, w, idx, label, value, key, disabled = false) {
    const focused = this.focus === idx && this.game.top === this;
    const row = { x, y: y - 2, w, h: 13 };
    this.rects[`${key}Row`] = row;
    if (focused) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
    drawText(ctx, label, x + 4, y + 1, { color: disabled ? P.textSoft : P.text });
    const vw = Math.max(70, measure(value) + 8);
    const right = x + w - 4;
    const R = { x: right - 11, y: y - 1, w: 11, h: 11 };
    const L = { x: right - 11 - vw - 13, y: y - 1, w: 11, h: 11 };
    this.rects[`${key}L`] = L;
    this.rects[`${key}R`] = R;
    const arrowCol = disabled ? P.textSoft : P.frame;
    drawText(ctx, '\u25c0', L.x + 3, L.y + 2, { color: arrowCol });
    drawText(ctx, '\u25b6', R.x + 4, R.y + 2, { color: arrowCol });
    drawText(ctx, value, L.x + 11 + 1 + Math.round((vw + 1) / 2), y + 1, { color: disabled ? P.textSoft : P.text, align: 'center' });
    return y + 13;
  }

  node(ctx, n, bw, bh, icon, label, value, valueColor, extra = {}) {
    const x = Math.round(n.cx - bw / 2);
    const y = n.y;
    drawPanel(ctx, x, y, bw, bh, 'paper');
    if (!n.on) {
      ctx.fillStyle = 'rgba(244,230,198,0.55)';
      ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
    }
    const ix = n.cx - 8;
    if (icon) drawItemIcon(ctx, icon, ix, y + 2, {});
    else this.houseGlyph(ctx, ix, y + 2, extra);
    const lbl = measure(label) > bw - 4 ? wrap(label, bw - 4)[0] : label;
    drawText(ctx, lbl, n.cx, y + 19, { color: n.on ? P.text : P.textSoft, align: 'center' });
    drawText(ctx, value, n.cx, y + 28, { color: n.on ? valueColor : P.textSoft, align: 'center' });
  }

  /** 16×16 farmhouse with a lamp beside it; the lamp glows when lamps are powered. */
  houseGlyph(ctx, x, y, { lampsOn = false, lamps = 0 } = {}) {
    const f = (c, a, b, w = 1, h = 1) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + a, y + b, w, h);
    };
    // roof
    for (let i = 0; i < 6; i++) f(P.roofRed, 6 - i, 2 + i, 2 + i * 2, 1);
    f(P.outline, 0, 8, 14, 1);
    // walls + door + window
    f(P.wood, 1, 9, 12, 6);
    f(P.woodDark, 1, 14, 12, 1);
    f(P.woodDeep, 3, 11, 3, 4);
    f(lampsOn ? P.fireLight : P.glassDark, 8, 10, 3, 3);
    if (lamps) {
      f(P.metalDark, 15, 7, 1, 8);
      f(lampsOn ? P.fireLight : P.metal, 14, 5, 2, 2);
      if (lampsOn && Math.sin(this.t * 6) > -0.6) f('rgba(255,211,107,0.45)', 13, 4, 3, 1);
    }
  }

  gauge(ctx, x, y, w, h, frac, reserve) {
    drawPanel(ctx, x, y, w, h, 'slot');
    const fw = Math.round((w - 2) * Math.max(0, Math.min(1, frac)));
    const col = frac < 0.15 ? BAD : frac < 0.35 ? P.goldDark : COL.battery;
    ctx.fillStyle = col;
    ctx.fillRect(x + 1, y + 1, fw, h - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x + 1, y + 1, fw, 1);
    if (reserve != null) {
      const rx = x + 1 + Math.round((w - 2) * reserve);
      ctx.fillStyle = P.frameDark;
      ctx.fillRect(rx, y - 1, 1, h + 2);
    }
  }

  line(ctx, A, B, col) {
    ctx.fillStyle = col;
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(A.x + (dx * i) / n), Math.round(A.y + (dy * i) / n), 1, 1);
  }

  /** Dots travelling from A to B; speed grows with power. */
  dots(ctx, A, B, kw, col) {
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const spacing = 9;
    const speed = 8 + 26 * Math.min(1, kw / 3);
    const off = (this.t * speed) % spacing;
    ctx.fillStyle = col;
    for (let d = off; d < len; d += spacing) {
      const px = Math.round(A.x + (dx * d) / len) - 1;
      const py = Math.round(A.y + (dy * d) / len) - 1;
      ctx.fillRect(px, py, 2, 2);
    }
  }

  // ---- history page ----------------------------------------------------------
  drawHistory(ctx, x, y, w, h, pw, s) {
    const today = pw.today || {};
    const hist = Array.isArray(pw.history) ? pw.history : [];
    const days = [...hist.slice(-6), { ...today, date: 'Today', today: true }];

    // Today's totals
    drawText(ctx, 'Today', x, y, { color: P.frame });
    const totals = [
      ['Sun', today.pv, COL.pv],
      ['Used', today.load, COL.load],
      ['Bought', today.import, COL.grid],
      ['Sold', today.export, GOOD],
    ];
    const tw = Math.floor((w - 40) / totals.length);
    totals.forEach(([label, v, col], i) => {
      const tx = x + 40 + i * tw;
      ctx.fillStyle = col;
      ctx.fillRect(tx, y + 2, 4, 4);
      drawText(ctx, `${label} ${num(v).toFixed(1)}`, tx + 7, y, { color: P.text });
    });
    let cy = y + 12;

    // 7-day chart: four bars per day
    const ch = Math.max(46, Math.min(78, h - 108));
    drawPanel(ctx, x, cy, w, ch + 14, 'slot');
    const series = [
      ['pv', COL.pv],
      ['load', COL.load],
      ['import', COL.grid],
      ['export', GOOD],
    ];
    let max = 1;
    for (const d of days) for (const [k] of series) max = Math.max(max, num(d[k]));
    const base = cy + ch + 1;
    const gw = Math.floor((w - 8) / 7);
    // grid lines
    ctx.fillStyle = 'rgba(122,90,64,0.25)';
    for (let k = 1; k <= 3; k++) ctx.fillRect(x + 3, base - Math.round(((ch - 6) * k) / 4), w - 6, 1);
    drawText(ctx, `${max < 10 ? max.toFixed(1) : Math.round(max)} kWh`, x + w - 4, cy + 3, { color: P.textSoft, align: 'right' });
    days.forEach((d, i) => {
      const gx = x + 4 + i * gw + Math.floor((gw - 4 * 5) / 2);
      series.forEach(([k, col], j) => {
        const v = Math.max(0, num(d[k]));
        const bh = Math.round(((ch - 6) * v) / max);
        ctx.fillStyle = col;
        ctx.fillRect(gx + j * 5, base - bh, 4, bh);
      });
      if (d.today) {
        ctx.fillStyle = P.frame;
        ctx.fillRect(x + 4 + i * gw, base + 1, gw - 2, 1);
      }
      drawText(ctx, d.today ? 'Today' : shortDate(d.date), x + 4 + i * gw + Math.floor(gw / 2), base + 3, { color: d.today ? P.text : P.textSoft, align: 'center' });
    });
    cy += ch + 18;

    // legend
    let lx = x;
    for (const [label, col] of [['Sun', COL.pv], ['Used', COL.load], ['Bought', COL.grid], ['Sold', GOOD]]) {
      ctx.fillStyle = col;
      ctx.fillRect(lx, cy + 2, 4, 4);
      drawText(ctx, label, lx + 7, cy, { color: P.textSoft });
      lx += measure(label) + 16;
    }
    cy += 13;

    // Net-metering account for the season
    const season = pw.season || {};
    const imp = num(season.import);
    const exp = num(season.export);
    const net = imp - exp;
    const rows = [];
    rows.push({ text: 'This season (net metering)', color: P.frame });
    if (!s.meter) rows.push({ text: 'Not connected to the grid. Place a Valley Co-op Net Meter to buy and sell power.', color: P.textSoft });
    else {
      rows.push({ text: `Bought ${fmtKWh(imp)}   Sold ${fmtKWh(exp)}   Net ${net >= 0 ? '' : '-'}${fmtKWh(Math.abs(net))}`, color: P.text });
      if (net > 0.0005) rows.push({ text: `Projected bill at season end: ${formatMoney(net * TARIFF.importPrice)} (${TARIFF.importPrice}g/kWh)`, color: BAD });
      else if (net < -0.0005) rows.push({ text: `Projected payout at season end: ${formatMoney(-net * TARIFF.surplusRate)} (${TARIFF.surplusRate}g/kWh surplus)`, color: GOOD });
      else rows.push({ text: 'Balanced: nothing owed this season so far.', color: P.text });
      rows.push({ text: `Plus ${TARIFF.dailyFee}g per day while connected.`, color: P.textSoft });
    }
    const acc = pw.account || {};
    rows.push({ text: `Lifetime: paid ${formatMoney(acc.paid)}, earned ${formatMoney(acc.earned)}`, color: P.textSoft });
    for (const r of rows) {
      for (const line of wrap(r.text, w)) {
        if (cy + LINE_HEIGHT > y + h + 2) return;
        drawText(ctx, line, x, cy, { color: r.color });
        cy += LINE_HEIGHT;
      }
    }
  }
}
