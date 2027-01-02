// Smart-home rules: "when <trigger> [only if <condition>] do <action>". Pure logic, evaluated once per
// game minute by World. Actions are carried out by World.runAction (this module only decides).
import { TRIGGERS, CONDITIONS, ACTIONS, MAX_RULES } from '../data/smarthome.js';
import { MODES } from '../data/energy.js';

const LOG_MAX = 40;
const LAMP_MODES = ['auto', 'on', 'off'];

export function formatTime(minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${h < 12 ? 'am' : 'pm'}`;
}

function valueText(spec, v) {
  if (!spec) return '';
  if (spec.type === 'time') return formatTime(v);
  if (spec.type === 'percent') return `${Math.round(v * 100)}%`;
  if (spec.type === 'kw') return `${(+v).toFixed(1)} kW`;
  if (spec.type === 'mode') return MODES[v]?.name || v;
  if (spec.type === 'text') return `"${v}"`;
  return String(v);
}

/** Plain-language summary of a rule. */
export function describeRule(rule) {
  const t = TRIGGERS[rule.trigger?.type];
  const a = ACTIONS[rule.action?.type];
  if (!t || !a) return 'Broken rule';
  const tv = t.value ? ` ${valueText(t.value, rule.trigger.value)}` : '';
  const c = rule.condition && rule.condition !== 'none' ? `, ${CONDITIONS[rule.condition]?.label}` : '';
  const av = a.value ? ` ${valueText(a.value, rule.action.value)}` : '';
  return `When ${t.label.toLowerCase()}${tv}${c}: ${a.label}${av}${rule.oncePerDay ? ' (once a day)' : ''}`;
}

function clampValue(spec, v) {
  if (!spec) return undefined;
  if (spec.type === 'time') return Number.isFinite(v) ? ((Math.round(v / 10) * 10) % 1440 + 1440) % 1440 : spec.default;
  if (spec.type === 'percent') return Number.isFinite(v) ? Math.max(0.05, Math.min(0.95, v)) : spec.default;
  if (spec.type === 'kw') return Number.isFinite(v) ? Math.max(0.1, Math.min(20, v)) : spec.default;
  if (spec.type === 'mode') return MODES[v] ? v : spec.default;
  if (spec.type === 'text') return typeof v === 'string' && v.length ? v.slice(0, 40) : spec.default;
  return spec.default;
}

/** Normalise any rule-ish object into a valid rule (unknown types fall back to safe defaults). */
function sanitize(r, id) {
  const tType = TRIGGERS[r?.trigger?.type] ? r.trigger.type : 'time';
  const aType = ACTIONS[r?.action?.type] ? r.action.type : 'notify';
  const rule = {
    id,
    name: typeof r?.name === 'string' && r.name ? r.name.slice(0, 32) : null,
    enabled: r?.enabled !== false,
    trigger: { type: tType, value: clampValue(TRIGGERS[tType].value, r?.trigger?.value) },
    condition: CONDITIONS[r?.condition] ? r.condition : 'none',
    action: { type: aType, value: clampValue(ACTIONS[aType].value, r?.action?.value) },
    oncePerDay: !!r?.oncePerDay,
    lastFiredDay: Number.isFinite(r?.lastFiredDay) ? r.lastFiredDay : -1,
  };
  if (!rule.name) rule.name = ACTIONS[aType].label;
  return rule;
}

export class Automation {
  constructor(state = {}) {
    this.nextId = Number.isFinite(state.nextId) ? state.nextId : 1;
    this.rules = [];
    for (const r of Array.isArray(state.rules) ? state.rules.slice(0, MAX_RULES + 8) : []) {
      const id = Number.isFinite(r?.id) ? r.id : this.nextId++;
      this.nextId = Math.max(this.nextId, id + 1);
      this.rules.push(sanitize(r, id));
    }
    this.log = Array.isArray(state.log) ? state.log.slice(-LOG_MAX).filter((e) => e && typeof e.text === 'string') : [];
    this.lampMode = LAMP_MODES.includes(state.lampMode) ? state.lampMode : 'auto';
    this.armed = new Map(); // rule id -> last observed trigger state (edge detection; not saved)
  }

  addRule(r) {
    if (this.rules.length >= (this.maxRules || MAX_RULES)) return null; // T7 hub memory raises it
    const rule = sanitize(r, this.nextId++);
    this.rules.push(rule);
    return rule;
  }

  updateRule(id, patch) {
    const i = this.rules.findIndex((r) => r.id === id);
    if (i < 0) return null;
    const merged = { ...this.rules[i], ...patch, trigger: { ...this.rules[i].trigger, ...(patch.trigger || {}) }, action: { ...this.rules[i].action, ...(patch.action || {}) } };
    if (patch.trigger?.type && patch.trigger.type !== this.rules[i].trigger.type && patch.trigger.value === undefined) merged.trigger.value = undefined;
    if (patch.action?.type && patch.action.type !== this.rules[i].action.type && patch.action.value === undefined) merged.action.value = undefined;
    this.rules[i] = sanitize(merged, id);
    this.armed.delete(id);
    return this.rules[i];
  }

  removeRule(id) {
    this.rules = this.rules.filter((r) => r.id !== id);
    this.armed.delete(id);
  }

  moveRule(id, delta) {
    const i = this.rules.findIndex((r) => r.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= this.rules.length) return;
    [this.rules[i], this.rules[j]] = [this.rules[j], this.rules[i]];
  }

  /** Devices a rule needs that the farm lacks (empty = runnable). */
  missing(rule, has = {}) {
    const needs = [TRIGGERS[rule.trigger.type]?.needs, CONDITIONS[rule.condition]?.needs, ACTIONS[rule.action.type]?.needs].filter(Boolean);
    return [...new Set(needs)].filter((n) => !has[n]);
  }

  note(day, minutes, text) {
    this.log.push({ day, minutes, text });
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
  }

  /** Is the trigger's condition true right now? */
  static triggerState(rule, ctx) {
    const s = ctx.sensors || {};
    const v = rule.trigger.value;
    switch (rule.trigger.type) {
      case 'time': return ((ctx.minutes % 1440) + 1440) % 1440 === v;
      case 'soil_dry': return Number.isFinite(s.soilDry) && s.soilDry > v;
      case 'raining': return !!s.raining;
      case 'rain_tomorrow': return !!s.rainTomorrow;
      case 'dusk': return !!s.dark;
      case 'dawn': return !s.dark;
      case 'battery_below': return Number.isFinite(s.soc) && s.soc < v;
      case 'battery_above': return Number.isFinite(s.soc) && s.soc > v;
      case 'surplus_above': return (s.surplusKW || 0) > v;
      case 'motion': return !!s.motion;
      case 'motion_clear': return (s.quietMinutes ?? 0) >= 10;
      default: return false;
    }
  }

  static conditionOk(rule, ctx) {
    const s = ctx.sensors || {};
    switch (rule.condition) {
      case 'not_raining': return !s.raining;
      case 'no_rain_tomorrow': return !s.rainTomorrow;
      case 'is_dark': return !!s.dark;
      case 'battery_ok': return Number.isFinite(s.soc) && s.soc > 0.3;
      default: return true;
    }
  }

  /**
   * Evaluate all rules for one game minute. Returns the actions to carry out, in rule order.
   * Edge-triggered: a rule fires when its trigger turns true (never on the first look after load/edit,
   * except time triggers, which are exact minutes).
   */
  evaluate(ctx) {
    const out = [];
    if (!ctx.has?.hub) return out;
    for (const rule of this.rules) {
      if (!rule.enabled) continue;
      if (this.missing(rule, ctx.has).length) {
        this.armed.set(rule.id, false);
        continue;
      }
      const now = Automation.triggerState(rule, ctx);
      const before = this.armed.get(rule.id);
      this.armed.set(rule.id, now);
      if (!now) continue;
      if (before === undefined && rule.trigger.type !== 'time') continue; // first observation
      if (before === true) continue; // still true since last minute
      if (!Automation.conditionOk(rule, ctx)) continue;
      if (rule.oncePerDay && rule.lastFiredDay === ctx.day) continue;
      rule.lastFiredDay = ctx.day;
      out.push({ rule, action: rule.action });
    }
    return out;
  }

  serialize() {
    return { nextId: this.nextId, rules: this.rules.map((r) => ({ ...r })), log: this.log.slice(), lampMode: this.lampMode };
  }

  static from(obj) {
    return new Automation(obj || {});
  }
}
