// Smart hub (T2): automation rules list + inline rule editor, live device readings with lamp mode and
// "Water now", and the event log. Reads world.automation (systems/Automation.js), world.smartStatus()
// and world.runAction(); every field is optional so the screen works before any equipment exists.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, GOOD, BAD } from '../ui/Tooltip.js';
import { describeRule, formatTime } from '../systems/Automation.js';
import { TRIGGERS, CONDITIONS, ACTIONS, SUGGESTED_RULES, MAX_RULES, SMART_DEVICES } from '../data/smarthome.js';
import { DEVICES, MODES } from '../data/energy.js';
import { WEATHER } from '../systems/Weather.js';
import { ConfirmScene } from './ConfirmScene.js';

const PAGES = ['Rules', 'Devices', 'Log'];
const TRIGGER_KEYS = Object.keys(TRIGGERS);
const CONDITION_KEYS = Object.keys(CONDITIONS);
const ACTION_KEYS = Object.keys(ACTIONS);
const MODE_KEYS = Object.keys(MODES);
const TEXT_PRESETS = ['Hub alert', 'Crops need water', 'Battery is full', 'Battery is low', 'Someone is at the gate'];
const LAMP_MODES = ['auto', 'on', 'off'];
const LAMP_LABEL = { auto: 'Auto (dusk-dawn)', on: 'Always on', off: 'Off' };
const NEED_NAMES = {
  hub: 'smart hub', soil: 'soil sensor', light: 'light sensor', motion: 'motion sensor', weather: 'weather station',
  battery: 'battery', inverter: 'inverter', pump: 'irrigation pump',
};
const ROW_H = 14;
// Rule-row columns: 0 = enable box, 1 = edit (the text), 2 = up, 3 = down, 4 = delete
const ROW_BTNS = [
  { col: 2, label: '▲' },
  { col: 3, label: '▼' },
  { col: 4, label: 'x' },
];

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const cycle = (list, cur, d) => list[(Math.max(0, list.indexOf(cur)) + d + list.length) % list.length];

function valueText(spec, v) {
  if (!spec) return '';
  if (spec.type === 'time') return formatTime(num(v, spec.default));
  if (spec.type === 'percent') return `${Math.round(num(v, spec.default) * 100)}%`;
  if (spec.type === 'kw') return `${num(v, spec.default).toFixed(1)} kW`;
  if (spec.type === 'mode') return MODES[v]?.name || String(v ?? '');
  if (spec.type === 'text') return `"${v ?? spec.default}"`;
  return String(v ?? '');
}

/** Step a rule value of the given spec by d (±1). */
function stepValue(spec, v, d) {
  if (!spec) return undefined;
  if (spec.type === 'time') return ((Math.round(num(v, spec.default) / 10) * 10 + d * 10) % 1440 + 1440) % 1440;
  if (spec.type === 'percent') return Math.max(0.1, Math.min(0.9, Math.round((num(v, spec.default) + d * 0.1) * 10) / 10));
  if (spec.type === 'kw') return Math.max(0.5, Math.min(5, Math.round((num(v, spec.default) + d * 0.5) * 2) / 2));
  if (spec.type === 'mode') return cycle(MODE_KEYS, v, d);
  if (spec.type === 'text') return cycle(TEXT_PRESETS, v, d);
  return v;
}

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

function deviceName(type, fallback) {
  return SMART_DEVICES[type]?.short || DEVICES[type]?.short || fallback || type || 'Device';
}

/** Human reading for a device row on the Devices page. */
export function readingText(d) {
  const r = d?.reading;
  switch (d?.type) {
    case 'soil_sensor': return Number.isFinite(r) ? `dry ${Math.round(r * 100)}%` : 'no planted soil';
    case 'light_sensor':
      if (typeof r === 'boolean') return r ? 'dark' : 'bright';
      if (typeof r === 'string') return r;
      return Number.isFinite(r) ? (r > 0.15 ? 'bright' : 'dark') : '-';
    case 'motion_sensor': return r ? 'movement' : 'quiet';
    case 'weather_station': return WEATHER[r]?.name || (r ? String(r) : '-');
    case 'irrigation_pump': return r ? 'running' : 'idle';
    case 'smart_sprinkler': return r ? 'spraying' : 'ready';
    case 'smart_hub': return d.active ? 'running rules' : 'no power';
    default:
      if (r === undefined || r === null) return d?.active ? 'on' : 'off';
      if (typeof r === 'boolean') return r ? 'on' : 'off';
      if (Number.isFinite(r)) return `${Math.round(r * 100)}%`;
      return String(r);
  }
}

function blankDraft() {
  return {
    id: null,
    name: null,
    enabled: true,
    trigger: { type: 'time', value: TRIGGERS.time.value.default },
    condition: 'none',
    action: { type: 'irrigate', value: undefined },
    oncePerDay: true,
  };
}

export class SmartHubScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.page = 0;
    this.mode = 'list'; // rules page: 'list' | 'suggest' | 'edit'
    this.sel = 0; // selected row on the rules page (rules, then 2 buttons)
    this.col = 1; // column on a rule row
    this.scroll = 0;
    this.sugSel = 0;
    this.draft = null;
    this.field = 0;
    this.devFocus = 0; // 0 = lamp mode, 1 = water now
    this.devScroll = 0;
    this.logScroll = 0;
    this.t = 0;
    this.rects = {};
  }

  // ---- data ------------------------------------------------------------------
  get auto() {
    return this.world?.automation || null;
  }

  get rules() {
    return Array.isArray(this.auto?.rules) ? this.auto.rules : [];
  }

  status() {
    const s = typeof this.world?.smartStatus === 'function' ? this.world.smartStatus() : null;
    return {
      has: s?.has || {},
      sensors: s?.sensors || {},
      devices: Array.isArray(s?.devices) ? s.devices : [],
    };
  }

  missing(rule, has) {
    try {
      return typeof this.auto?.missing === 'function' ? this.auto.missing(rule, has) || [] : [];
    } catch {
      return [];
    }
  }

  describe(rule) {
    try {
      return describeRule(rule);
    } catch {
      return 'Broken rule';
    }
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  /** Rules-page rows: each rule, then the two add buttons. */
  rows() {
    return [...this.rules.map((r) => ({ kind: 'rule', rule: r })), { kind: 'add' }, { kind: 'suggest' }];
  }

  suggestions() {
    const names = new Set(this.rules.map((r) => r.name));
    return SUGGESTED_RULES.filter((s) => !names.has(s.name));
  }

  // ---- rule operations --------------------------------------------------------
  toggleRule(rule) {
    if (!rule) return;
    const a = this.auto;
    if (typeof a?.updateRule === 'function') a.updateRule(rule.id, { enabled: !rule.enabled });
    else rule.enabled = !rule.enabled;
  }

  moveRule(rule, d) {
    const a = this.auto;
    if (!rule || typeof a?.moveRule !== 'function') return;
    const before = this.rules.indexOf(rule);
    a.moveRule(rule.id, d);
    const after = this.rules.indexOf(rule);
    if (after >= 0 && after !== before) this.sel = after;
  }

  deleteRule(rule) {
    if (!rule) return;
    this.game.push(new ConfirmScene(this.game, {
      title: `Delete "${truncate(rule.name || 'rule', 140)}"?`,
      options: [{ label: 'Delete', value: true }, { label: 'Keep', value: false }],
      onChoose: (v) => {
        if (!v) return;
        this.auto?.removeRule?.(rule.id);
        this.sel = Math.min(this.sel, this.rows().length - 1);
      },
    }));
  }

  openEditor(rule) {
    if (!rule && this.rules.length >= MAX_RULES) {
      this.toast(`The hub holds ${MAX_RULES} rules. Delete one first.`);
      return;
    }
    this.draft = rule
      ? {
        id: rule.id,
        name: rule.name,
        enabled: rule.enabled !== false,
        trigger: { ...rule.trigger },
        condition: rule.condition || 'none',
        action: { ...rule.action },
        oncePerDay: !!rule.oncePerDay,
      }
      : blankDraft();
    this.draft.autoName = !rule;
    this.field = 0;
    this.mode = 'edit';
  }

  /** Editor field list for the current draft. */
  fields() {
    const d = this.draft;
    if (!d) return [];
    const f = ['trigger'];
    if (TRIGGERS[d.trigger.type]?.value) f.push('tvalue');
    f.push('condition', 'action');
    if (ACTIONS[d.action.type]?.value) f.push('avalue');
    f.push('once', 'save', 'cancel');
    return f;
  }

  changeField(key, d) {
    const r = this.draft;
    if (!r) return;
    if (key === 'trigger') {
      const t = cycle(TRIGGER_KEYS, r.trigger.type, d);
      r.trigger = { type: t, value: TRIGGERS[t].value ? TRIGGERS[t].value.default : undefined };
    } else if (key === 'tvalue') {
      r.trigger.value = stepValue(TRIGGERS[r.trigger.type]?.value, r.trigger.value, d);
    } else if (key === 'condition') {
      r.condition = cycle(CONDITION_KEYS, r.condition, d);
    } else if (key === 'action') {
      const a = cycle(ACTION_KEYS, r.action.type, d);
      r.action = { type: a, value: ACTIONS[a].value ? ACTIONS[a].value.default : undefined };
    } else if (key === 'avalue') {
      r.action.value = stepValue(ACTIONS[r.action.type]?.value, r.action.value, d);
    } else if (key === 'once') {
      r.oncePerDay = !r.oncePerDay;
    }
    const n = this.fields().length;
    if (this.field >= n) this.field = n - 1;
  }

  saveDraft() {
    const d = this.draft;
    const a = this.auto;
    if (!d || !a) {
      this.mode = 'list';
      return;
    }
    const rule = {
      name: d.autoName ? `${TRIGGERS[d.trigger.type]?.label || 'Rule'}: ${ACTIONS[d.action.type]?.label || ''}`.slice(0, 32) : d.name,
      enabled: d.enabled,
      trigger: { ...d.trigger },
      condition: d.condition,
      action: { ...d.action },
      oncePerDay: d.oncePerDay,
    };
    if (d.id != null && typeof a.updateRule === 'function') {
      a.updateRule(d.id, rule);
      const i = this.rules.findIndex((r) => r.id === d.id);
      if (i >= 0) this.sel = i;
    } else {
      const added = typeof a.addRule === 'function' ? a.addRule(rule) : null;
      if (!added) this.toast(`The hub holds ${MAX_RULES} rules. Delete one first.`);
      else this.sel = this.rules.indexOf(added);
    }
    this.draft = null;
    this.mode = 'list';
  }

  addSuggested(s) {
    if (!s) return;
    const a = this.auto;
    const added = typeof a?.addRule === 'function' ? a.addRule(JSON.parse(JSON.stringify({ ...s, enabled: true }))) : null;
    if (!added) {
      this.toast(this.rules.length >= MAX_RULES ? `The hub holds ${MAX_RULES} rules. Delete one first.` : 'Could not add that rule.');
      return;
    }
    this.toast(`Added "${added.name}"`);
    this.sel = this.rules.indexOf(added);
    this.mode = 'list';
  }

  setLampMode(d) {
    const a = this.auto;
    if (!a) return;
    a.lampMode = cycle(LAMP_MODES, a.lampMode || 'auto', d);
  }

  waterNow() {
    if (typeof this.world?.runAction !== 'function') {
      this.toast('The hub cannot reach the irrigation system.');
      return;
    }
    const res = this.world.runAction({ type: 'irrigate' }) || {};
    this.toast(res.msg || (res.ok ? 'Irrigation started.' : 'Irrigation could not start.'));
  }

  // ---- input -------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);

    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.page === 0 && this.mode !== 'list') {
        this.mode = 'list';
        this.draft = null;
      } else this.game.pop(this);
      return;
    }

    if (m.clicked) {
      if (hit(this.rects.close)) {
        this.game.pop(this);
        return;
      }
      const tab = (this.rects.tabs || []).findIndex((r) => hit(r));
      if (tab >= 0) {
        this.setPage(tab);
        return;
      }
    }
    const inEditor = this.page === 0 && this.mode === 'edit';
    if (!inEditor) {
      if (input.pressed('hotbarPrev')) this.setPage((this.page + PAGES.length - 1) % PAGES.length);
      if (input.pressed('hotbarNext')) this.setPage((this.page + 1) % PAGES.length);
    }

    if (this.page === 0) {
      if (this.mode === 'edit') this.updateEditor(input, m, hit);
      else if (this.mode === 'suggest') this.updateSuggest(input, m, hit);
      else this.updateRules(input, m, hit);
    } else if (this.page === 1) this.updateDevices(input, m, hit);
    else this.updateLog(input, m);
  }

  setPage(i) {
    this.page = i;
    this.mode = 'list';
    this.draft = null;
  }

  updateRules(input, m, hit) {
    const rows = this.rows();
    this.sel = Math.max(0, Math.min(rows.length - 1, this.sel));
    if (input.nav('up')) this.sel = (this.sel + rows.length - 1) % rows.length;
    if (input.nav('down')) this.sel = (this.sel + 1) % rows.length;
    const row = rows[this.sel];
    if (row.kind === 'rule') {
      if (input.nav('left')) this.col = Math.max(0, this.col - 1);
      if (input.nav('right')) this.col = Math.min(4, this.col + 1);
    }
    if (m.wheel) this.scroll = Math.max(0, this.scroll + Math.sign(m.wheel));

    if (m.moved || m.clicked) {
      for (const rr of this.rects.rows || []) if (hit(rr)) this.sel = rr.idx;
    }
    if (m.clicked) {
      for (const b of this.rects.rowBtns || []) {
        if (hit(b)) {
          this.sel = b.idx;
          this.col = b.col;
          this.activate(rows[b.idx], b.col);
          return;
        }
      }
      const rr = (this.rects.rows || []).find((r) => hit(r));
      if (rr) {
        const r = rows[rr.idx];
        this.activate(r, r.kind === 'rule' ? 1 : 0);
        return;
      }
    }
    if (input.pressed('use') && row.kind === 'rule') this.toggleRule(row.rule);
    if (input.confirmPressed()) this.activate(row, this.col);
  }

  activate(row, col) {
    if (!row) return;
    if (row.kind === 'add') return this.openEditor(null);
    if (row.kind === 'suggest') {
      this.mode = 'suggest';
      this.sugSel = 0;
      return;
    }
    const r = row.rule;
    if (col === 0) this.toggleRule(r);
    else if (col === 1) this.openEditor(r);
    else if (col === 2) this.moveRule(r, -1);
    else if (col === 3) this.moveRule(r, 1);
    else if (col === 4) this.deleteRule(r);
  }

  updateSuggest(input, m, hit) {
    const list = this.suggestions();
    const n = list.length + 1; // + Back
    this.sugSel = Math.max(0, Math.min(n - 1, this.sugSel));
    if (input.nav('up')) this.sugSel = (this.sugSel + n - 1) % n;
    if (input.nav('down')) this.sugSel = (this.sugSel + 1) % n;
    if (m.moved || m.clicked) for (const rr of this.rects.sugRows || []) if (hit(rr)) this.sugSel = rr.idx;
    const pick = () => {
      if (this.sugSel >= list.length) this.mode = 'list';
      else this.addSuggested(list[this.sugSel]);
    };
    if (m.clicked && (this.rects.sugRows || []).some((r) => hit(r))) return pick();
    if (input.confirmPressed()) pick();
  }

  updateEditor(input, m, hit) {
    const f = this.fields();
    if (input.nav('up')) this.field = (this.field + f.length - 1) % f.length;
    if (input.nav('down')) this.field = (this.field + 1) % f.length;
    const key = f[this.field];
    const d = input.nav('left') ? -1 : input.nav('right') ? 1 : 0;
    if (d) {
      if (key === 'save' || key === 'cancel') this.field = f.indexOf(key === 'save' ? 'cancel' : 'save');
      else this.changeField(key, d);
    }
    if (m.moved || m.clicked) for (const fr of this.rects.fields || []) if (hit(fr.row)) this.field = fr.i;
    if (m.clicked) {
      for (const fr of this.rects.fields || []) {
        if (hit(fr.left)) return this.changeField(fr.key, -1);
        if (hit(fr.right)) return this.changeField(fr.key, 1);
        if (hit(fr.row)) {
          if (fr.key === 'save') return this.saveDraft();
          if (fr.key === 'cancel') {
            this.mode = 'list';
            this.draft = null;
            return;
          }
          return this.changeField(fr.key, 1);
        }
      }
    }
    if (input.confirmPressed()) {
      if (key === 'save') this.saveDraft();
      else if (key === 'cancel') {
        this.mode = 'list';
        this.draft = null;
      } else this.changeField(key, 1);
    }
  }

  updateDevices(input, m, hit) {
    if (input.nav('up') || input.nav('down')) this.devFocus = 1 - this.devFocus;
    const d = input.nav('left') ? -1 : input.nav('right') ? 1 : 0;
    if (d && this.devFocus === 0) this.setLampMode(d);
    if (m.wheel) this.devScroll = Math.max(0, this.devScroll + Math.sign(m.wheel));
    if (m.moved || m.clicked) {
      if (hit(this.rects.lampRow)) this.devFocus = 0;
      if (hit(this.rects.waterBtn)) this.devFocus = 1;
    }
    if (m.clicked) {
      if (hit(this.rects.lampL)) return this.setLampMode(-1);
      if (hit(this.rects.lampR) || hit(this.rects.lampRow)) return this.setLampMode(1);
      if (hit(this.rects.waterBtn)) return this.waterNow();
    }
    if (input.confirmPressed()) {
      if (this.devFocus === 0) this.setLampMode(1);
      else this.waterNow();
    }
  }

  updateLog(input, m) {
    if (input.nav('up')) this.logScroll = Math.max(0, this.logScroll - 1);
    if (input.nav('down')) this.logScroll += 1;
    if (m.wheel) this.logScroll = Math.max(0, this.logScroll + Math.sign(m.wheel));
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

    // header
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
    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    const title = PW > 320 ? 'Hearthline Smart Hub' : 'Smart Hub';
    if (tx + measure(title) + 8 < close.x - 4) drawText(ctx, title, close.x - 6, y + 9, { color: P.frame, align: 'right' });

    const st = this.status();
    const ix = x + 9;
    const iw = PW - 18;
    let iy = y + 24;
    // hub status line
    const ruleCount = this.rules.filter((r) => r.enabled).length;
    if (!this.auto) {
      drawText(ctx, 'Hub is starting up...', ix, iy, { color: P.textSoft });
    } else if (!st.has.hub) {
      drawText(ctx, truncate('Place and power a smart hub to run rules', iw), ix, iy, { color: BAD });
    } else {
      drawText(ctx, truncate(`Hub online - ${ruleCount} rule${ruleCount === 1 ? '' : 's'} active`, iw), ix, iy, { color: GOOD });
    }
    iy += 12;
    const ih = y + PH - 7 - iy;

    if (this.page === 0) {
      if (this.mode === 'edit') this.drawEditor(ctx, ix, iy, iw, ih, st);
      else if (this.mode === 'suggest') this.drawSuggest(ctx, ix, iy, iw, ih);
      else this.drawRules(ctx, ix, iy, iw, ih, st);
    } else if (this.page === 1) this.drawDevices(ctx, ix, iy, iw, ih, st);
    else this.drawLog(ctx, ix, iy, iw, ih);

    if (g.top === this) drawHintBar(ctx, g, this.hints(), { mouse: null });
  }

  hints() {
    if (this.page === 0) {
      if (this.mode === 'edit') return [['up', 'Field'], ['left', 'Change'], ['interact', 'OK'], ['cancel', 'Back']];
      if (this.mode === 'suggest') return [['interact', 'Add'], ['cancel', 'Back']];
      return [['interact', 'Select'], ['use', 'On/off'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
    }
    if (this.page === 1) return [['left', 'Change'], ['interact', 'OK'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
    return [['up', 'Scroll'], ['hotbarNext', 'Page'], ['cancel', 'Close']];
  }

  drawRules(ctx, x, y, w, h, st) {
    const rows = this.rows();
    this.sel = Math.max(0, Math.min(rows.length - 1, this.sel));
    const detailH = 3 * LINE_HEIGHT + 6;
    const listH = h - detailH - 3;
    drawPanel(ctx, x, y, w, listH, 'slot');
    const visible = Math.max(1, Math.floor((listH - 4) / ROW_H));
    if (this.sel < this.scroll) this.scroll = this.sel;
    if (this.sel >= this.scroll + visible) this.scroll = this.sel - visible + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, rows.length - visible)));
    this.rects.rows = [];
    this.rects.rowBtns = [];

    for (let k = 0; k < visible && this.scroll + k < rows.length; k++) {
      const idx = this.scroll + k;
      const row = rows[idx];
      const ry = y + 2 + k * ROW_H;
      const selected = idx === this.sel;
      const rr = { x: x + 2, y: ry, w: w - 4, h: ROW_H - 1, idx };
      this.rects.rows.push(rr);
      if (selected) drawPanel(ctx, rr.x, rr.y, rr.w, rr.h, 'select');

      if (row.kind !== 'rule') {
        const full = this.rules.length >= MAX_RULES;
        const label = row.kind === 'add' ? '+ Add rule' : '+ Add suggested rule';
        const dim = row.kind === 'add' ? full : full || !this.suggestions().length;
        drawText(ctx, label, rr.x + 6, ry + 3, { color: dim ? P.textSoft : P.text });
        continue;
      }
      const rule = row.rule;
      // enable box
      const bx = rr.x + 3;
      const by = ry + 2;
      ctx.fillStyle = selected && this.col === 0 ? P.goldDark : P.frame;
      ctx.fillRect(bx, by, 9, 9);
      ctx.fillStyle = P.parchment;
      ctx.fillRect(bx + 1, by + 1, 7, 7);
      if (rule.enabled) {
        ctx.fillStyle = GOOD;
        ctx.fillRect(bx + 2, by + 2, 5, 5);
      }
      const need = this.missing(rule, st.has);
      const btnW = 12;
      const btnArea = selected ? ROW_BTNS.length * (btnW + 2) + 2 : 0;
      const warnW = need.length ? measure('!') + 6 : 0;
      const textX = bx + 14;
      const textW = rr.x + rr.w - btnArea - warnW - textX - 3;
      const text = rule.name ? `${rule.name}` : this.describe(rule);
      const textCol = !rule.enabled ? P.textSoft : P.text;
      drawText(ctx, truncate(text, Math.max(10, textW)), textX, ry + 3, { color: textCol });
      if (selected && this.col === 1) {
        ctx.fillStyle = P.goldDark;
        ctx.fillRect(textX, ry + ROW_H - 3, Math.min(textW, measure(truncate(text, Math.max(10, textW)))), 1);
      }
      if (need.length) drawText(ctx, '!', rr.x + rr.w - btnArea - warnW + 2, ry + 3, { color: BAD });
      if (selected) {
        let bxx = rr.x + rr.w - btnArea + 2;
        for (const b of ROW_BTNS) {
          const r = { x: bxx, y: ry + 1, w: btnW, h: ROW_H - 3, idx, col: b.col };
          this.rects.rowBtns.push(r);
          drawPanel(ctx, r.x, r.y, r.w, r.h, this.col === b.col ? 'select' : 'paper');
          drawText(ctx, b.label, r.x + Math.round(r.w / 2), r.y + 2, { color: b.col === 4 ? BAD : P.frame, align: 'center' });
          bxx += btnW + 2;
        }
      }
    }
    if (rows.length > visible) {
      const more = `${this.scroll + 1}-${Math.min(rows.length, this.scroll + visible)} of ${rows.length}`;
      drawText(ctx, more, x + w - 4, y + listH - 9, { color: P.textSoft, align: 'right' });
    }

    // detail strip
    const dy = y + listH + 3;
    drawPanel(ctx, x, dy, w, detailH, 'paper');
    const row = rows[this.sel];
    const lines = [];
    if (row?.kind === 'rule') {
      for (const l of wrap(this.describe(row.rule), w - 10)) lines.push({ text: l, color: row.rule.enabled ? P.text : P.textSoft });
      const need = this.missing(row.rule, st.has);
      if (need.length) lines.push({ text: `Needs: ${need.map((n) => NEED_NAMES[n] || n).join(', ')}`, color: BAD });
      else if (!row.rule.enabled) lines.push({ text: 'Switched off', color: P.textSoft });
    } else if (row?.kind === 'add') {
      const full = this.rules.length >= MAX_RULES;
      lines.push({ text: full ? `The hub holds ${MAX_RULES} rules. Delete one to add another.` : 'Build a rule: when something happens, the hub acts.', color: full ? BAD : P.text });
    } else if (row) {
      const n = this.suggestions().length;
      lines.push({ text: n ? `${n} ready-made rule${n === 1 ? '' : 's'} to start from.` : 'All suggested rules are already on the hub.', color: P.text });
    }
    if (!this.rules.length && row?.kind !== 'rule') lines.push({ text: 'No rules yet.', color: P.textSoft });
    lines.slice(0, 3).forEach((l, i) => drawText(ctx, l.text, x + 5, dy + 4 + i * LINE_HEIGHT, { color: l.color }));
  }

  drawSuggest(ctx, x, y, w, h) {
    const list = this.suggestions();
    const detailH = 2 * LINE_HEIGHT + 6;
    const listH = h - detailH - 3;
    drawPanel(ctx, x, y, w, listH, 'slot');
    drawText(ctx, 'Suggested rules', x + 5, y + 3, { color: P.frame });
    const items = [...list.map((s) => s.name), '< Back'];
    this.sugSel = Math.max(0, Math.min(items.length - 1, this.sugSel));
    const visible = Math.max(1, Math.floor((listH - 16) / ROW_H));
    const start = Math.max(0, Math.min(this.sugSel - visible + 1, items.length - visible));
    this.rects.sugRows = [];
    for (let k = 0; k < visible && start + k < items.length; k++) {
      const idx = start + k;
      const ry = y + 14 + k * ROW_H;
      const r = { x: x + 2, y: ry, w: w - 4, h: ROW_H - 1, idx };
      this.rects.sugRows.push(r);
      if (idx === this.sugSel) drawPanel(ctx, r.x, r.y, r.w, r.h, 'select');
      drawText(ctx, truncate(items[idx], r.w - 12), r.x + 6, ry + 3, { color: idx < list.length ? P.text : P.textSoft });
    }
    if (!list.length) drawText(ctx, 'All suggestions are already on the hub.', x + 6, y + 14 + ROW_H + 3, { color: P.textSoft });
    const dy = y + listH + 3;
    drawPanel(ctx, x, dy, w, detailH, 'paper');
    const s = list[this.sugSel];
    const text = s ? this.describe(s) : 'Return to your rules.';
    wrap(text, w - 10).slice(0, 2).forEach((l, i) => drawText(ctx, l, x + 5, dy + 4 + i * LINE_HEIGHT, { color: P.text }));
  }

  drawEditor(ctx, x, y, w, h, st) {
    const d = this.draft;
    if (!d) return;
    const f = this.fields();
    this.field = Math.max(0, Math.min(f.length - 1, this.field));
    const previewH = 3 * LINE_HEIGHT + 6;
    const bodyH = h - previewH - 3;
    drawPanel(ctx, x, y, w, bodyH, 'slot');
    drawText(ctx, d.id != null ? 'Edit rule' : 'New rule', x + 5, y + 3, { color: P.frame });

    const labels = {
      trigger: ['When', TRIGGERS[d.trigger.type]?.label || '?'],
      tvalue: ['Value', valueText(TRIGGERS[d.trigger.type]?.value, d.trigger.value)],
      condition: ['Only if', CONDITIONS[d.condition]?.label || 'Always'],
      action: ['Do', ACTIONS[d.action.type]?.label || '?'],
      avalue: ['Setting', valueText(ACTIONS[d.action.type]?.value, d.action.value)],
      once: ['Once a day', d.oncePerDay ? 'Yes' : 'No'],
    };
    this.rects.fields = [];
    const rowH = Math.max(11, Math.min(ROW_H, Math.floor((bodyH - 30) / (f.length - 1))));
    let ry = y + 14;
    const labelW = Math.min(64, Math.round(w * 0.24));
    const btnRow = { y: 0 };
    f.forEach((key, i) => {
      const selected = i === this.field;
      if (key === 'save' || key === 'cancel') {
        if (key === 'save') btnRow.y = ry + 2;
        const bw = 56;
        const bx = key === 'save' ? x + Math.round(w / 2) - bw - 4 : x + Math.round(w / 2) + 4;
        const r = { x: bx, y: btnRow.y, w: bw, h: 13 };
        this.rects.fields.push({ key, i, row: r });
        drawPanel(ctx, r.x, r.y, r.w, r.h, selected ? 'select' : 'paper');
        drawText(ctx, key === 'save' ? 'Save' : 'Cancel', r.x + Math.round(r.w / 2), r.y + 3, { color: key === 'save' ? GOOD : P.text, align: 'center' });
        return;
      }
      const row = { x: x + 2, y: ry, w: w - 4, h: rowH - 1 };
      if (selected) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      const ty = ry + Math.max(1, Math.floor((rowH - 8) / 2));
      drawText(ctx, labels[key][0], row.x + 5, ty, { color: P.textSoft });
      const vx = row.x + labelW;
      const vw = row.x + row.w - vx;
      const left = { x: vx, y: ry, w: 10, h: rowH - 1 };
      const right = { x: vx + vw - 12, y: ry, w: 10, h: rowH - 1 };
      drawText(ctx, '◀', left.x + 2, ty, { color: selected ? P.frame : P.textSoft });
      drawText(ctx, '▶', right.x + 2, ty, { color: selected ? P.frame : P.textSoft });
      drawText(ctx, truncate(labels[key][1], vw - 28), vx + Math.round(vw / 2), ty, { color: P.text, align: 'center' });
      this.rects.fields.push({ key, i, row, left, right });
      ry += rowH;
    });

    // preview
    const py = y + bodyH + 3;
    drawPanel(ctx, x, py, w, previewH, 'paper');
    const lines = wrap(this.describe(d), w - 10).map((t) => ({ text: t, color: P.text }));
    const need = this.missing(d, st.has);
    if (need.length) lines.push({ text: `Needs: ${need.map((n) => NEED_NAMES[n] || n).join(', ')}`, color: BAD });
    lines.slice(0, 3).forEach((l, i) => drawText(ctx, l.text, x + 5, py + 4 + i * LINE_HEIGHT, { color: l.color }));
  }

  drawDevices(ctx, x, y, w, h, st) {
    const ctrlH = 34;
    const listH = h - ctrlH - 3;
    drawPanel(ctx, x, y, w, listH, 'slot');
    const devs = st.devices;
    const rowH = 12;
    const visible = Math.max(1, Math.floor((listH - 4) / rowH));
    this.devScroll = Math.max(0, Math.min(this.devScroll, Math.max(0, devs.length - visible)));
    if (!devs.length) {
      const msg = wrap('No smart devices yet. Order sensors, a pump and smart sprinklers from the energy catalogue.', w - 16);
      msg.forEach((l, i) => drawText(ctx, l, x + 8, y + 6 + i * LINE_HEIGHT, { color: P.textSoft }));
    }
    for (let k = 0; k < visible && this.devScroll + k < devs.length; k++) {
      const dv = devs[this.devScroll + k];
      const ry = y + 2 + k * rowH;
      ctx.fillStyle = dv.active ? GOOD : '#9a8f84';
      ctx.fillRect(x + 6, ry + 3, 5, 5);
      const reading = readingText(dv);
      const rw = measure(reading);
      drawText(ctx, truncate(deviceName(dv.type, dv.name), w - rw - 30), x + 15, ry + 2, { color: dv.active ? P.text : P.textSoft });
      drawText(ctx, reading, x + w - 6, ry + 2, { color: dv.active ? P.frame : P.textSoft, align: 'right' });
    }
    if (devs.length > visible) {
      drawText(ctx, `+${devs.length - visible - this.devScroll > 0 ? devs.length - visible - this.devScroll : 0} more`, x + w - 6, y + listH - 9, { color: P.textSoft, align: 'right' });
    }

    // controls
    const cy = y + listH + 3;
    const lampMode = this.auto?.lampMode || 'auto';
    const lampRow = { x, y: cy, w, h: 15 };
    this.rects.lampRow = lampRow;
    drawPanel(ctx, lampRow.x, lampRow.y, lampRow.w, lampRow.h, this.devFocus === 0 ? 'select' : 'paper');
    drawText(ctx, 'Lamps', x + 6, cy + 4, { color: P.text });
    const val = LAMP_LABEL[lampMode] || lampMode;
    const vx = x + w - 10 - Math.max(100, measure(val) + 24);
    this.rects.lampL = { x: vx, y: cy, w: 12, h: 15 };
    this.rects.lampR = { x: x + w - 16, y: cy, w: 12, h: 15 };
    drawText(ctx, '◀', vx + 2, cy + 4, { color: P.frame });
    drawText(ctx, '▶', x + w - 13, cy + 4, { color: P.frame });
    drawText(ctx, val, Math.round((vx + 12 + x + w - 16) / 2), cy + 4, { color: P.text, align: 'center' });

    const wy = cy + 18;
    const hasPump = !!st.has.pump;
    const label = hasPump ? 'Water now' : 'Water now (needs a pump)';
    const bw = Math.min(w, measure(label) + 20);
    const btn = { x: x + Math.round((w - bw) / 2), y: wy, w: bw, h: 14 };
    this.rects.waterBtn = btn;
    drawPanel(ctx, btn.x, btn.y, btn.w, btn.h, this.devFocus === 1 ? 'select' : 'paper');
    drawText(ctx, label, btn.x + Math.round(bw / 2), btn.y + 3, { color: hasPump ? P.text : P.textSoft, align: 'center' });
  }

  drawLog(ctx, x, y, w, h) {
    drawPanel(ctx, x, y, w, h, 'slot');
    const log = Array.isArray(this.auto?.log) ? this.auto.log.slice().reverse() : [];
    if (!log.length) {
      drawText(ctx, 'Nothing has happened yet.', x + 8, y + 6, { color: P.textSoft });
      return;
    }
    // Flatten entries into wrapped lines
    const lines = [];
    for (const e of log) {
      const stamp = `Day ${num(e.day, 0)} ${formatTime(num(e.minutes, 0))}`;
      const body = wrap(String(e.text ?? ''), Math.max(40, w - 16 - measure(stamp) - 8));
      body.forEach((t, i) => lines.push({ stamp: i === 0 ? stamp : '', text: t }));
    }
    const visible = Math.max(1, Math.floor((h - 6) / LINE_HEIGHT));
    this.logScroll = Math.max(0, Math.min(this.logScroll, Math.max(0, lines.length - visible)));
    const sw = Math.max(...lines.map((l) => measure(l.stamp)), 0);
    for (let k = 0; k < visible && this.logScroll + k < lines.length; k++) {
      const l = lines[this.logScroll + k];
      const ly = y + 4 + k * LINE_HEIGHT;
      if (l.stamp) drawText(ctx, l.stamp, x + 6, ly, { color: P.textSoft });
      drawText(ctx, l.text, x + 6 + sw + 8, ly, { color: P.text });
    }
    if (lines.length > visible) drawText(ctx, `${this.logScroll + 1}/${lines.length - visible + 1}`, x + w - 5, y + h - 10, { color: P.textSoft, align: 'right' });
  }
}
