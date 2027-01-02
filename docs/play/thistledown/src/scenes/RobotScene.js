// Robot control panel (T3 + T4 drones): list of farm robots (or one dock's / pad's robots) with live status —
// battery, tank or hopper, upgrades, today's work, a drone's mission — and commands: pause/resume, recall,
// install an upgrade, load (tractor seeds / crop-drone fertilizer), survey now, deliver a gift, explore,
// unload, pick up. A Reports page lists what the drones found. Reads world.robots / world.dockRobots /
// world.droneReports / world.villagersForDelivery / world.exploreSites and acts only through
// world.robotCommand(id, cmd, arg); every member is optional so the screen works before robots exist.
// T7: condition on the upgrades row (amber below 50%) and a "Repair (1 kit)" button (robotCommand(id, 'repair'))
// when the robot is worn (not while away) and the bag holds a repair kit.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, GOOD, BAD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { ITEMS } from '../data/items.js';
import { ROBOTS, UPGRADES } from '../data/robots.js';
import { giftable } from '../systems/Relationships.js';
import { formatTime } from '../systems/Automation.js';
import { ConfirmScene } from './ConfirmScene.js';

const AMBER = '#b07a1e';
const ROW_H = 18;
const KIND_LABEL = {
  water: 'Watering', harvest: 'Harvest', haul: 'Transport', plant: 'Tractor',
  spread: 'Crop drone', survey: 'Inspection', deliver: 'Delivery', explore: 'Exploration',
};
const STAT_WORD = {
  water: 'watered', harvest: 'harvested', haul: 'shipped', plant: 'planted',
  spread: 'spread', survey: 'surveys', deliver: 'delivered', explore: 'trips',
};
// stat keys to try, first defined wins (drone stat names are the main thread's choice)
const STAT_KEYS = {
  water: ['watered'], harvest: ['harvested'], haul: ['shipped'], plant: ['planted'],
  spread: ['spread', 'fertilized'], survey: ['surveys', 'surveyed'], deliver: ['delivered', 'deliveries'], explore: ['explored', 'trips'],
};
const STATE_LABEL = {
  idle: 'Idle', moving: 'On the move', working: 'Working', charging: 'Charging', returning: 'Heading home',
  flat: 'Battery flat', paused: 'Paused', away: 'Away',
};
const HOPPER_WORD = { plant: 'Seeds', spread: 'Fertilizer', deliver: 'Parcel', explore: 'Finds' };
const LOAD_LABEL = { plant: 'Load seeds', spread: 'Load fertilizer' };
const UPGRADE_ORDER = ['battery', 'motor', 'range'];
const UPGRADE_BY_SLOT = Object.fromEntries(Object.entries(UPGRADES).map(([id, u]) => [u.slot, id]));
const PICKER_MODES = ['upgrade', 'load', 'gift', 'villager', 'explore'];

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const condOf = (r) => Math.max(0, Math.min(1, num(r?.cond, 1)));
function kitCount(world) {
  const inv = world?.inventory;
  if (typeof inv?.count === 'function') {
    const n = inv.count('repair_kit');
    if (Number.isFinite(n)) return n;
  }
  const slots = Array.isArray(inv?.slots) ? inv.slots : [];
  return slots.reduce((a, st) => a + (st?.id === 'repair_kit' ? num(st.qty, 1) : 0), 0);
}

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

function stateColor(state) {
  if (state === 'flat') return BAD;
  if (state === 'charging' || state === 'returning' || state === 'away') return AMBER;
  if (state === 'moving' || state === 'working') return GOOD;
  return P.textSoft;
}

function robotName(r) {
  return r?.name || ROBOTS[r?.type]?.short || 'Robot';
}

function kindOf(r) {
  return r?.kind || ROBOTS[r?.type]?.kind || 'water';
}

function statOf(stats, kind) {
  for (const k of STAT_KEYS[kind] || []) if (Number.isFinite(stats?.[k])) return stats[k];
  return 0;
}

/** '1 h 20 min' / '35 min'. */
export function formatDuration(minutes) {
  const m = Math.max(0, Math.round(num(minutes)));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

function missionText(r) {
  const m = r?.mission;
  if (!m) return 'Away from the farm';
  const name = m.name || m.target || '';
  if (m.kind === 'deliver') return `Delivering to ${name || 'the village'}`;
  if (m.kind === 'explore') return `Exploring ${name || 'the valley'}`;
  if (m.kind === 'survey') return 'Surveying the farm';
  return name || 'On a mission';
}

/** Tiny birthday cake (8×7). */
function drawCake(ctx, x, y) {
  ctx.fillStyle = '#e8c64a';
  ctx.fillRect(x + 3, y, 1, 2);
  ctx.fillStyle = '#f4f0e6';
  ctx.fillRect(x + 1, y + 2, 6, 2);
  ctx.fillStyle = '#d0607a';
  ctx.fillRect(x, y + 4, 8, 3);
  ctx.fillStyle = '#f4f0e6';
  ctx.fillRect(x + 1, y + 5, 1, 1);
  ctx.fillRect(x + 4, y + 5, 1, 1);
}

export class RobotScene {
  /** opts: { robotId?, dockKey? } — from a dock/pad: its robots; from a robot: every farm robot, that one selected. */
  constructor(game, world, { robotId = null, dockKey = null } = {}) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.dockKey = dockKey;
    this.page = 'robots'; // 'robots' | 'reports'
    this.sel = 0;
    this.scroll = 0;
    this.btn = 0; // focused button
    this.mode = 'main'; // 'main' | 'upgrade' | 'load' | 'gift' | 'villager' | 'explore'
    this.pickSel = 0;
    this.pickScroll = 0;
    this.giftSlot = null; // bag slot chosen in the gift step of Deliver
    this.repScroll = 0; // reports page, in lines
    this.t = 0;
    this.rects = {};
    if (robotId != null) {
      const i = this.robots().findIndex((r) => r.id === robotId);
      if (i >= 0) this.sel = i;
    }
  }

  // ---- data ------------------------------------------------------------------
  robots() {
    const w = this.world;
    if (this.dockKey != null) {
      if (typeof w?.dockRobots === 'function') {
        const list = w.dockRobots(this.dockKey);
        if (Array.isArray(list)) return list;
      }
      return (w?.robots?.list ?? []).filter((r) => r.dockId === this.dockKey);
    }
    return Array.isArray(w?.robots?.list) ? w.robots.list : [];
  }

  selected() {
    const list = this.robots();
    this.sel = Math.max(0, Math.min(list.length - 1, this.sel));
    return list[this.sel] || null;
  }

  reports() {
    const list = this.world?.droneReports;
    return Array.isArray(list) ? list.filter((e) => e && e.text != null && e.source !== 'sat').slice().reverse() : []; // satellite reports live on the ground station
  }

  villagers() {
    const list = typeof this.world?.villagersForDelivery === 'function' ? this.world.villagersForDelivery() : null;
    return Array.isArray(list) ? list.filter(Boolean) : [];
  }

  sites(r) {
    const list = r && typeof this.world?.exploreSites === 'function' ? this.world.exploreSites(r.id) : null;
    return Array.isArray(list) ? list.filter(Boolean) : [];
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  command(cmd, arg) {
    const r = this.selected();
    if (!r) return null;
    const w = this.world;
    const res = typeof w?.robotCommand === 'function' ? w.robotCommand(r.id, cmd, arg) || { ok: false, msg: 'No response.' } : { ok: false, msg: 'Robots offline' };
    this.toast(res.msg || (res.ok ? 'Done.' : 'That did not work.'));
    return res;
  }

  /** Buttons for a robot, in display order. Away drones keep only Pause/Resume. */
  buttons(r) {
    if (!r) return [];
    const kind = kindOf(r);
    const paused = r.enabled === false || r.state === 'paused';
    const toggle = { key: 'toggle', label: paused ? 'Resume' : 'Pause' };
    if (r.away) return [toggle];
    const list = [toggle, { key: 'recall', label: 'Recall' }, { key: 'upgrade', label: 'Upgrade' }];
    if (LOAD_LABEL[kind]) list.push({ key: 'load', label: LOAD_LABEL[kind] });
    if (kind === 'survey') list.push({ key: 'survey', label: 'Survey now' });
    if (kind === 'deliver') list.push({ key: 'deliver', label: 'Deliver' });
    if (kind === 'explore') list.push({ key: 'explore', label: 'Explore' });
    if (kind !== 'water' && kind !== 'survey') list.push({ key: 'unload', label: 'Unload', dim: !(num(r.carrying) > 0) });
    if (condOf(r) < 1 && kitCount(this.world) > 0) list.push({ key: 'repair', label: 'Repair (1 kit)' });
    list.push({ key: 'pickup', label: 'Pick up' });
    return list;
  }

  /** Entries for the current picker. Stacks: { slot, stack }; villagers: { villager }; sites: { site }. */
  pickList() {
    const mode = this.mode;
    if (mode === 'villager') return this.villagers().map((v) => ({ villager: v }));
    if (mode === 'explore') return this.sites(this.selected()).map((s) => ({ site: s }));
    const slots = this.world?.inventory?.slots;
    if (!Array.isArray(slots)) return [];
    const kind = kindOf(this.selected());
    const want = (id) => {
      if (mode === 'upgrade') return !!UPGRADES[id];
      if (mode === 'gift') return giftable(id);
      if (mode === 'load') return kind === 'spread' ? ITEMS[id]?.category === 'fertilizer' : ITEMS[id]?.category === 'seed';
      return false;
    };
    const out = [];
    slots.forEach((s, i) => {
      if (s && want(s.id)) out.push({ slot: i, stack: s });
    });
    return out;
  }

  openPicker(mode) {
    this.mode = mode;
    this.pickSel = 0;
    this.pickScroll = 0;
  }

  press(key) {
    const r = this.selected();
    if (!r) return;
    if (key === 'toggle') this.command('toggle');
    else if (key === 'recall') this.command('recall');
    else if (key === 'unload') this.command('unload');
    else if (key === 'survey') this.command('survey');
    else if (key === 'repair') this.command('repair');
    else if (key === 'upgrade' || key === 'load' || key === 'explore') this.openPicker(key);
    else if (key === 'deliver') {
      this.giftSlot = null;
      this.openPicker('gift');
    } else if (key === 'pickup') {
      const name = robotName(r);
      this.game.push(new ConfirmScene(this.game, {
        title: `Pick up ${name}?`,
        options: [{ label: 'Pick up', value: true }, { label: 'Cancel', value: false }],
        onChoose: (v) => {
          if (!v) return;
          const res = this.command('pickup');
          if (res?.ok) this.selected(); // clamp selection to the shorter list
        },
      }));
    }
  }

  /** Back out of a picker one step (villager → gift → main). */
  back() {
    if (this.mode === 'villager') {
      this.openPicker('gift');
      const i = this.pickList().findIndex((e) => e.slot === this.giftSlot);
      if (i >= 0) this.pickSel = i;
    } else this.mode = 'main';
  }

  pick(entry) {
    if (!entry) return this.back();
    const mode = this.mode;
    if (mode === 'gift') {
      this.giftSlot = entry.slot;
      this.openPicker('villager');
      return;
    }
    if (mode === 'villager') {
      const res = this.command('deliver', { slot: this.giftSlot, npcId: entry.villager.id });
      if (res?.ok) this.mode = 'main';
      return;
    }
    if (mode === 'explore') {
      const s = entry.site;
      if (s.ok === false) {
        this.toast(s.why ? `${s.name || 'That trip'}: ${s.why}` : 'The drone cannot go there yet.');
        return;
      }
      const res = this.command('explore', s.id);
      if (res?.ok) this.mode = 'main';
      return;
    }
    const res = this.command(mode === 'upgrade' ? 'install' : 'load', entry.slot);
    if (res?.ok || !this.pickList().length) this.mode = 'main';
  }

  // ---- input -------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);

    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.mode !== 'main') this.back();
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
      this.setPage(this.page === 'robots' ? 'reports' : 'robots');
      return;
    }
    if (this.page === 'reports') return this.updateReports(input, m);
    if (this.mode !== 'main') return this.updatePicker(input, m, hit);

    const list = this.robots();
    const n = list.length;
    if (n) {
      if (input.nav('up')) this.sel = (this.sel + n - 1) % n;
      if (input.nav('down')) this.sel = (this.sel + 1) % n;
    }
    if (m.wheel) this.scroll = Math.max(0, this.scroll + Math.sign(m.wheel));
    const r = this.selected();
    const btns = this.buttons(r);
    if (btns.length) {
      this.btn = Math.max(0, Math.min(btns.length - 1, this.btn));
      if (input.nav('left')) this.btn = (this.btn + btns.length - 1) % btns.length;
      if (input.nav('right')) this.btn = (this.btn + 1) % btns.length;
    }
    if (m.moved || m.clicked) {
      for (const b of this.rects.btns || []) if (hit(b)) this.btn = b.idx;
    }
    if (m.clicked) {
      const row = (this.rects.rows || []).find((rr) => hit(rr));
      if (row) {
        this.sel = row.idx;
        return;
      }
      const b = (this.rects.btns || []).find((bb) => hit(bb));
      if (b) {
        this.btn = b.idx;
        this.press(btns[b.idx]?.key);
        return;
      }
    }
    if (!r) return;
    if (input.pressed('use')) {
      this.press('toggle');
      return;
    }
    if (input.confirmPressed()) this.press(btns[this.btn]?.key);
  }

  setPage(page) {
    if (page === this.page) return;
    this.page = page;
    this.mode = 'main';
    this.repScroll = 0;
  }

  updateReports(input, m) {
    if (input.nav('up')) this.repScroll = Math.max(0, this.repScroll - 1);
    if (input.nav('down')) this.repScroll += 1;
    if (m.wheel) this.repScroll = Math.max(0, this.repScroll + Math.sign(m.wheel) * 2);
  }

  updatePicker(input, m, hit) {
    const list = this.pickList();
    const n = list.length + 1; // + Back
    this.pickSel = Math.max(0, Math.min(n - 1, this.pickSel));
    if (input.nav('up')) this.pickSel = (this.pickSel + n - 1) % n;
    if (input.nav('down')) this.pickSel = (this.pickSel + 1) % n;
    if (m.wheel) this.pickScroll = Math.max(0, this.pickScroll + Math.sign(m.wheel));
    if (m.moved || m.clicked) for (const rr of this.rects.pickRows || []) if (hit(rr)) this.pickSel = rr.idx;
    if (m.clicked) {
      const rr = (this.rects.pickRows || []).find((x) => hit(x));
      if (rr) return this.pick(list[rr.idx] || null);
    }
    if (input.confirmPressed()) this.pick(list[this.pickSel] || null);
  }

  // ---- render --------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);

    const PW = Math.min(g.width - 8, 380);
    const PH = Math.min(g.height - 22, 240);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - 16 - PH) / 2));
    drawPanel(ctx, x, y, PW, PH, 'wood');
    this.rects = {};

    // header: page tabs, title, close
    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    this.rects.tabs = [];
    let tx = x + 8;
    for (const [page, label] of [['robots', this.dockKey != null ? 'Dock' : 'Robots'], ['reports', 'Reports']]) {
      const tw = measure(label) + 12;
      const tab = { x: tx, y: y + 5, w: tw, h: 15, page };
      this.rects.tabs.push(tab);
      drawPanel(ctx, tab.x, tab.y, tab.w, tab.h, page === this.page ? 'select' : 'slot');
      drawText(ctx, label, tab.x + 6, tab.y + 4, { color: page === this.page ? P.text : P.textSoft });
      tx += tw + 3;
    }
    const title = this.dockKey != null ? 'Charging Dock' : 'Tinkerfield Robotics';
    const room = close.x - 6 - tx;
    if (room > 60) drawText(ctx, truncate(title, room), close.x - 6, y + 9, { color: P.frame, align: 'right' });

    const ix = x + 9;
    const iw = PW - 18;
    const iy = y + 24;
    const ih = y + PH - 7 - iy;
    const list = this.robots();

    if (this.page === 'reports') {
      this.drawReports(ctx, ix, iy, iw, ih);
    } else if (!list.length) {
      drawPanel(ctx, ix, iy, iw, ih, 'slot');
      const msg = this.dockKey != null
        ? 'No robots at this dock yet. Place a robot within 3 tiles of a dock with a free slot.'
        : 'No robots on the farm yet. Order one from the Tinkerfield Robotics catalogue at the general store, then place it near a charging dock or landing pad.';
      wrap(msg, iw - 16).forEach((l, i) => drawText(ctx, l, ix + 8, iy + 8 + i * LINE_HEIGHT, { color: P.textSoft }));
    } else {
      const LW = Math.min(122, Math.round(iw * 0.36));
      this.drawList(ctx, ix, iy, LW, ih, list);
      const dx = ix + LW + 4;
      const dw = iw - LW - 4;
      const r = this.selected();
      if (this.mode === 'main') this.drawDetail(ctx, dx, iy, dw, ih, r);
      else this.drawPicker(ctx, dx, iy, dw, ih, r);
    }

    if (g.top === this) drawHintBar(ctx, g, this.hints(list.length > 0), { mouse: null });
  }

  hints(any) {
    if (this.page === 'reports') return [['up', 'Scroll'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
    if (this.mode !== 'main') return [['up', 'Choose'], ['interact', 'OK'], ['cancel', 'Back']];
    if (!any) return [['hotbarNext', 'Page'], ['cancel', 'Close']];
    return [['up', 'Robot'], ['left', 'Button'], ['interact', 'OK'], ['use', 'Pause'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
  }

  drawList(ctx, x, y, w, h, list) {
    drawPanel(ctx, x, y, w, h, 'slot');
    const visible = Math.max(1, Math.floor((h - 4) / ROW_H));
    if (this.sel < this.scroll) this.scroll = this.sel;
    if (this.sel >= this.scroll + visible) this.scroll = this.sel - visible + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, list.length - visible)));
    this.rects.rows = [];
    for (let k = 0; k < visible && this.scroll + k < list.length; k++) {
      const idx = this.scroll + k;
      const r = list[idx];
      const ry = y + 2 + k * ROW_H;
      const row = { x: x + 2, y: ry, w: w - 4, h: ROW_H - 1, idx };
      this.rects.rows.push(row);
      if (idx === this.sel) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      const a = ctx.globalAlpha;
      if (r.away) ctx.globalAlpha = 0.45; // off the farm
      drawItemIcon(ctx, r.type, row.x + 1, ry);
      ctx.globalAlpha = a;
      ctx.fillStyle = stateColor(r.away ? 'away' : r.state);
      ctx.fillRect(row.x + row.w - 7, ry + 6, 4, 4);
      drawText(ctx, truncate(robotName(r), row.w - 30), row.x + 20, ry + 5, { color: idx === this.sel ? P.text : P.textSoft });
    }
    if (list.length > visible) drawText(ctx, `${this.sel + 1}/${list.length}`, x + w - 4, y + h - 10, { color: P.textSoft, align: 'right' });
  }

  drawDetail(ctx, x, y, w, h, r) {
    drawPanel(ctx, x, y, w, h, 'paper');
    if (!r) return;
    const kind = kindOf(r);
    const px = x + 6;
    const pw = w - 12;
    let py = y + 5;
    this.detailRight = px + pw;

    // name + kind
    const kindLabel = KIND_LABEL[kind] || kind;
    const kw = measure(kindLabel);
    drawText(ctx, truncate(robotName(r), pw - kw - 8), px, py, { color: P.text });
    drawText(ctx, kindLabel, px + pw, py, { color: P.textSoft, align: 'right' });
    py += LINE_HEIGHT + 1;

    // state / note
    const paused = r.enabled === false || r.state === 'paused';
    const stateText = r.away ? missionText(r) : r.note || STATE_LABEL[r.state] || (paused ? 'Paused' : 'Idle');
    const blink = r.state === 'flat' && Math.floor(this.t * 3) % 2 === 0;
    drawText(ctx, truncate(paused && !r.note && !r.away ? 'Paused' : stateText, pw), px, py, { color: blink ? P.textSoft : stateColor(r.away ? 'away' : paused ? 'paused' : r.state) });
    py += LINE_HEIGHT + 4;

    // battery bar
    const cap = num(r.capacity);
    const bat = Math.max(0, num(r.battery));
    const pct = cap > 0 ? Math.max(0, Math.min(1, bat / cap)) : 0;
    const label = `${bat.toFixed(2)}/${cap.toFixed(2)} kWh  ${Math.round(pct * 100)}%`;
    drawText(ctx, 'Battery', px, py + 2, { color: P.textSoft });
    const bx = px + measure('Battery') + 6;
    const bw = Math.max(20, pw - (bx - px) - measure(label) - 6);
    drawPanel(ctx, bx, py, bw, 11, 'slot');
    ctx.fillStyle = pct < 0.2 ? BAD : pct < 0.5 ? AMBER : GOOD;
    ctx.fillRect(bx + 2, py + 2, Math.max(0, Math.round((bw - 4) * pct)), 7);
    drawText(ctx, label, px + pw, py + 2, { color: P.text, align: 'right' });
    py += 15;

    if (r.away) {
      // mission block replaces the hopper, upgrades and stats while off the farm
      drawPanel(ctx, px, py + 2, pw, LINE_HEIGHT * 3 + 8, 'slot');
      const lines = [missionText(r)];
      const left = r.mission?.left;
      lines.push(Number.isFinite(left) ? `Back in ${formatDuration(left)}` : 'Back later today');
      if (num(r.carrying) > 0) lines.push(`Carrying ${Math.round(num(r.carrying))} item${Math.round(num(r.carrying)) === 1 ? '' : 's'}`);
      lines.forEach((l, i) => drawText(ctx, truncate(l, pw - 10), px + 5, py + 7 + i * LINE_HEIGHT, { color: i === 0 ? P.text : P.textSoft }));
    } else {
      py = this.drawLoad(ctx, r, kind, px, pw, py);
      py = this.drawUpgrades(ctx, r, px, py);

      // stats
      const word = STAT_WORD[kind] || 'jobs';
      const today = r.stats?.today || {};
      const total = r.stats?.total || {};
      drawText(ctx, truncate(`Today: ${Math.round(statOf(today, kind))} ${word}, ${num(today.kwh).toFixed(2)} kWh`, pw), px, py, { color: P.text });
      py += LINE_HEIGHT;
      drawText(ctx, truncate(`All time: ${Math.round(statOf(total, kind))} ${word}, ${num(total.kwh).toFixed(2)} kWh`, pw), px, py, { color: P.textSoft });
    }

    this.drawButtons(ctx, x, y, w, h, pw, r);
  }

  /** Tank (watering robot), caches (inspection drone) or hopper icons. Returns the next y. */
  drawLoad(ctx, r, kind, px, pw, py) {
    const spec = ROBOTS[r.type] || {};
    if (kind === 'water') {
      const tank = num(spec.tank, 30);
      const left = Math.max(0, num(r.water));
      const tl = `${Math.round(left)}/${tank}`;
      drawText(ctx, 'Tank', px, py + 2, { color: P.textSoft });
      const tx = px + measure('Battery') + 6;
      const tw = Math.max(20, pw - (tx - px) - measure(tl) - 6);
      drawPanel(ctx, tx, py, tw, 11, 'slot');
      ctx.fillStyle = '#4a86c8';
      ctx.fillRect(tx + 2, py + 2, Math.max(0, Math.round((tw - 4) * Math.min(1, tank > 0 ? left / tank : 0))), 7);
      drawText(ctx, tl, px + pw, py + 2, { color: P.text, align: 'right' });
      return py + 15;
    }
    if (kind === 'survey') {
      const caches = Array.isArray(this.world?.caches) ? this.world.caches.length : 0;
      drawText(ctx, 'Caches', px, py + 2, { color: P.textSoft });
      drawText(ctx, caches ? `${caches} marked on the farm - dig with the hoe` : 'none marked', px + measure('Battery') + 6, py + 2, { color: caches ? P.text : P.textSoft });
      return py + 15;
    }
    const capItems = num(spec.hopper, 0);
    const word = HOPPER_WORD[kind] || 'Load';
    const count = `${Math.round(num(r.carrying))}${capItems ? `/${capItems}` : ''}`;
    drawText(ctx, word, px, py + 4, { color: P.textSoft });
    drawText(ctx, count, px + pw, py + 4, { color: P.text, align: 'right' });
    const hx = px + Math.max(measure('Battery'), measure(word)) + 6;
    const room = pw - (hx - px) - measure(count) - 6;
    const stacks = Array.isArray(r.hopper) ? r.hopper.filter((s) => s && s.id) : [];
    const fit = Math.max(0, Math.floor((room + 2) / 18));
    if (!stacks.length) drawText(ctx, 'empty', hx, py + 4, { color: P.textSoft });
    stacks.slice(0, fit).forEach((s, i) => drawItemIcon(ctx, s.id, hx + i * 18, py, { quality: s.quality || 0, qty: s.qty || 1 }));
    if (stacks.length > fit && fit > 0) drawText(ctx, '+', hx + fit * 18 - 4, py + 4, { color: P.textSoft });
    return py + 19;
  }

  drawUpgrades(ctx, r, px, py) {
    drawText(ctx, 'Upgrades', px, py + 4, { color: P.textSoft });
    const ux = px + measure('Upgrades') + 6;
    const ups = r.upgrades || {};
    UPGRADE_ORDER.forEach((slot, i) => {
      const sx = ux + i * 20;
      drawPanel(ctx, sx, py, 18, 18, 'slot');
      const id = UPGRADE_BY_SLOT[slot];
      if (!id) return;
      if (ups[slot]) drawItemIcon(ctx, id, sx + 1, py + 1);
      else {
        const a = ctx.globalAlpha;
        ctx.globalAlpha = 0.25;
        drawItemIcon(ctx, id, sx + 1, py + 1);
        ctx.globalAlpha = a;
      }
    });
    const have = UPGRADE_ORDER.filter((s) => ups[s]).length;
    drawText(ctx, `${have}/3`, ux + 62, py + 4, { color: P.textSoft });
    // condition (T7 wear), right-aligned on the same row
    const cond = condOf(r);
    const pct = Math.round(cond * 100);
    const room = this.detailRight - (ux + 62 + measure('3/3') + 8);
    const long = `Condition ${pct}%`;
    const text = measure(long) <= room ? long : `${pct}% cond.`;
    if (measure(text) <= room) drawText(ctx, text, this.detailRight, py + 4, { color: cond < 0.5 ? AMBER : P.textSoft, align: 'right' });
    return py + 21;
  }

  /** Buttons, flow layout from the bottom of the detail panel. */
  drawButtons(ctx, x, y, w, h, pw, r) {
    const btns = this.buttons(r);
    this.btn = Math.max(0, Math.min(btns.length - 1, this.btn));
    const rows = [];
    let line = [];
    let lw = 0;
    for (let i = 0; i < btns.length; i++) {
      const bw2 = measure(btns[i].label) + 12;
      if (line.length && lw + bw2 > pw) {
        rows.push(line);
        line = [];
        lw = 0;
      }
      line.push({ i, bw: bw2 });
      lw += bw2 + 3;
    }
    if (line.length) rows.push(line);
    this.rects.btns = [];
    let by = y + h - 6 - rows.length * 17 + 3;
    for (const rowB of rows) {
      const total = rowB.reduce((a, b) => a + b.bw, 0) + (rowB.length - 1) * 3;
      let bx2 = x + Math.round((w - total) / 2);
      for (const { i, bw: bw2 } of rowB) {
        const b = btns[i];
        const rect = { x: bx2, y: by, w: bw2, h: 14, idx: i };
        this.rects.btns.push(rect);
        drawPanel(ctx, rect.x, rect.y, rect.w, rect.h, i === this.btn ? 'select' : 'slot');
        const color = b.key === 'pickup' ? BAD : b.dim ? P.textSoft : P.text;
        drawText(ctx, b.label, rect.x + Math.round(bw2 / 2), rect.y + 3, { color, align: 'center' });
        bx2 += bw2 + 3;
      }
      by += 17;
    }
  }

  pickerHead(r) {
    const name = robotName(r);
    switch (this.mode) {
      case 'upgrade': return `Install an upgrade on ${name}`;
      case 'load': return kindOf(r) === 'spread' ? `Load fertilizer into ${name}` : `Load seeds into ${name}`;
      case 'gift': return 'Deliver: choose a gift';
      case 'villager': {
        const s = this.world?.inventory?.slots?.[this.giftSlot];
        return `Deliver ${ITEMS[s?.id]?.name || 'the gift'} to...`;
      }
      case 'explore': return `Send ${name} to explore`;
      default: return name;
    }
  }

  pickerEmpty(r) {
    switch (this.mode) {
      case 'upgrade': return 'No robot upgrades in your bag. They are sold in the Tinkerfield catalogue.';
      case 'load': return kindOf(r) === 'spread' ? 'No fertilizer in your bag.' : 'No seeds in your bag.';
      case 'gift': return 'Nothing in your bag a villager would take as a gift.';
      case 'villager': return 'You have no one to deliver to yet.';
      case 'explore': return 'No places to explore right now.';
      default: return '';
    }
  }

  drawPicker(ctx, x, y, w, h, r) {
    drawPanel(ctx, x, y, w, h, 'paper');
    drawText(ctx, truncate(this.pickerHead(r), w - 12), x + 6, y + 5, { color: P.text });
    const list = this.pickList();
    const ly = y + 18;
    const lh = h - 22;
    const rowH = 18;
    const visible = Math.max(1, Math.floor(lh / rowH));
    const n = list.length + 1;
    if (this.pickSel < this.pickScroll) this.pickScroll = this.pickSel;
    if (this.pickSel >= this.pickScroll + visible) this.pickScroll = this.pickSel - visible + 1;
    this.pickScroll = Math.max(0, Math.min(this.pickScroll, Math.max(0, n - visible)));
    this.rects.pickRows = [];
    if (!list.length) wrap(this.pickerEmpty(r), w - 16).forEach((l, i) => drawText(ctx, l, x + 8, ly + 22 + i * LINE_HEIGHT, { color: P.textSoft }));
    for (let k = 0; k < visible && this.pickScroll + k < n; k++) {
      const idx = this.pickScroll + k;
      const ry = ly + k * rowH;
      const row = { x: x + 3, y: ry, w: w - 6, h: rowH - 1, idx };
      this.rects.pickRows.push(row);
      if (idx === this.pickSel) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      const e = list[idx];
      if (!e) drawText(ctx, 'Back', row.x + 20, ry + 5, { color: P.textSoft });
      else if (e.villager) this.drawVillagerRow(ctx, row, e.villager);
      else if (e.site) this.drawSiteRow(ctx, row, e.site, r);
      else this.drawStackRow(ctx, row, e, r);
    }
  }

  drawStackRow(ctx, row, e, r) {
    const ry = row.y;
    drawItemIcon(ctx, e.stack.id, row.x + 1, ry, { quality: e.stack.quality || 0 });
    const it = ITEMS[e.stack.id] || UPGRADES[e.stack.id];
    const qty = `x${e.stack.qty || 1}`;
    let name = it?.name || e.stack.id;
    if (this.mode === 'upgrade') {
      const slot = UPGRADES[e.stack.id]?.slot;
      if (slot && r?.upgrades?.[slot]) name += ' (fitted)';
    }
    drawText(ctx, truncate(name, row.w - measure(qty) - 30), row.x + 20, ry + 5, { color: P.text });
    drawText(ctx, qty, row.x + row.w - 4, ry + 5, { color: P.textSoft, align: 'right' });
  }

  drawVillagerRow(ctx, row, v) {
    const ry = row.y;
    const given = Math.max(0, Math.min(2, Math.round(num(v.giftsThisWeek))));
    // two gift dots on the right; a cake before them on birthdays
    const dotsX = row.x + row.w - 16;
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = P.frame;
      ctx.fillRect(dotsX + i * 7, ry + 6, 5, 5);
      ctx.fillStyle = i < given ? '#c9534f' : '#e8dcc0';
      ctx.fillRect(dotsX + i * 7 + 1, ry + 7, 3, 3);
    }
    let right = dotsX - 4;
    if (v.birthdayToday) {
      drawCake(ctx, right - 8, ry + 4);
      right -= 12;
    }
    const name = v.short || v.name || v.id;
    const color = v.met === false ? P.textSoft : given >= 2 && !v.birthdayToday ? P.textSoft : P.text;
    drawText(ctx, truncate(v.met === false ? `${name} (not met)` : name, right - row.x - 8), row.x + 5, ry + 5, { color });
  }

  drawSiteRow(ctx, row, s, r) {
    const ry = row.y;
    const ok = s.ok !== false;
    const right = ok ? `${formatDuration(s.minutes)}, ${num(s.kwh).toFixed(1)} kWh` : s.why || 'not available';
    const rw = Math.min(measure(right), Math.round(row.w * 0.55));
    drawText(ctx, truncate(s.name || s.id, row.w - rw - 14), row.x + 5, ry + 5, { color: ok ? P.text : P.textSoft });
    drawText(ctx, truncate(right, rw), row.x + row.w - 4, ry + 5, { color: ok ? P.textSoft : BAD, align: 'right' });
  }

  drawReports(ctx, x, y, w, h) {
    drawPanel(ctx, x, y, w, h, 'paper');
    const list = this.reports();
    const px = x + 6;
    const pw = w - 12;
    if (!list.length) {
      wrap('No drone reports yet. Inspection, delivery and exploration drones write here when they finish a job.', pw - 4)
        .forEach((l, i) => drawText(ctx, l, px, y + 8 + i * LINE_HEIGHT, { color: P.textSoft }));
      return;
    }
    // flatten into lines: a date/time stamp column + the wrapped text
    const stampOf = (e) => `Day ${num(e.day, 1)} ${Number.isFinite(e.minutes) ? formatTime(e.minutes) : ''}`.trim();
    const stampW = Math.min(Math.round(pw * 0.4), Math.max(...list.map((e) => measure(stampOf(e)))));
    const textW = Math.max(40, pw - stampW - 8);
    const lines = [];
    for (const e of list) {
      wrap(String(e.text), textW).forEach((b, i) => lines.push({ stamp: i === 0 ? stampOf(e) : '', text: b }));
      lines.push(null); // gap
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
