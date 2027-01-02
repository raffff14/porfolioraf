// T5 farm industry: items riding conveyors, sorters, robotic arms and processing machines.
// Pure logic, stepped once per game minute by World.stepMinutes. Placement/config lives on the placed objects
// (data.dir, data.filter); this module only holds what moves: belt items, machine buffers, arm grips.
import { INDUSTRY, DIRS, turn, recipeFor, MACHINE_INPUT_CAP, MACHINE_OUTPUT_CAP } from '../data/industry.js';

const key = (x, y) => `${x},${y}`;
const total = (list) => list.reduce((n, s) => n + s.qty, 0);
function merge(list, s, qty = s.qty) {
  const same = list.find((x) => x.id === s.id && (x.quality || 0) === (s.quality || 0));
  if (same) same.qty += qty;
  else list.push({ id: s.id, qty, quality: s.quality || 0 });
}

export class Factory {
  constructor() {
    this.belts = {}; // 'x,y' -> { id, quality, fromX, fromY }
    this.machines = {}; // 'x,y' -> { type, input, output, job }
    this.arms = {}; // 'x,y' -> { held, did: 'pick'|'drop'|null }
    this.made = {}; // all-time output counts by item id
  }

  /** Keep runtime state in step with what is placed. `layout`: Map 'x,y' -> { type, x, y, dir, filter } */
  sync(layout) {
    for (const [k, d] of layout) {
      const kind = INDUSTRY[d.type]?.kind;
      if (kind === 'machine' && this.machines[k]?.type !== d.type) this.machines[k] = { type: d.type, input: [], output: [], job: null };
      if (kind === 'arm' && !this.arms[k]) this.arms[k] = { held: null, did: null };
    }
    for (const k of Object.keys(this.machines)) if (INDUSTRY[layout.get(k)?.type]?.kind !== 'machine') delete this.machines[k];
    for (const k of Object.keys(this.arms)) if (layout.get(k)?.type !== 'robot_arm') delete this.arms[k];
    for (const k of Object.keys(this.belts)) if (!['belt', 'sorter'].includes(INDUSTRY[layout.get(k)?.type]?.kind)) delete this.belts[k];
  }

  /** Everything a removed piece held, so it can go back to the player. */
  contents(k) {
    const out = [];
    if (this.belts[k]) out.push({ id: this.belts[k].id, qty: 1, quality: this.belts[k].quality || 0 });
    if (this.arms[k]?.held) out.push({ ...this.arms[k].held });
    const m = this.machines[k];
    if (m) out.push(...m.input, ...m.output);
    return out;
  }

  /** Power this minute (kW) for the placed layout. */
  demandKW(layout) {
    let kw = 0;
    for (const [k, d] of layout) {
      const def = INDUSTRY[d.type];
      if (def.kind === 'machine') kw += this.machines[k]?.job ? def.loadKW : def.idleKW;
      else if (def.kind === 'arm') kw += this.arms[k]?.held || this.arms[k]?.did ? def.loadKW : def.idleKW;
      else kw += def.loadKW;
    }
    return kw;
  }

  // ---- where items can go ----------------------------------------------------
  /** What sits at a tile, from the factory's point of view. */
  at(ctx, x, y) {
    const k = key(x, y);
    const d = ctx.layout.get(k);
    if (d) return { k, d, kind: INDUSTRY[d.type].kind };
    const inv = ctx.containers.get(k);
    if (inv) return { k, kind: 'container', inv };
    const b = ctx.bin;
    if (b && x >= b.x && y >= b.y && x < b.x + b.fw && y < b.y + b.fh) return { k, kind: 'bin' };
    return null;
  }

  accepts(t, s) {
    if (!t) return false;
    if (t.kind === 'belt' || t.kind === 'sorter') return !this.belts[t.k];
    if (t.kind === 'machine') return !!recipeFor(t.d.type, s.id) && total(this.machines[t.k]?.input || []) < MACHINE_INPUT_CAP;
    if (t.kind === 'container') return t.inv.canAdd(s.id, 1, s.quality || 0);
    if (t.kind === 'bin') return true;
    return false;
  }

  put(t, s, ctx, from) {
    if (t.kind === 'belt' || t.kind === 'sorter') this.belts[t.k] = { id: s.id, quality: s.quality || 0, fromX: from.x, fromY: from.y };
    else if (t.kind === 'machine') merge(this.machines[t.k].input, s, 1);
    else if (t.kind === 'container') t.inv.add(s.id, 1, s.quality || 0);
    else if (t.kind === 'bin') ctx.ship({ id: s.id, qty: 1, quality: s.quality || 0 });
  }

  /** Where a belt tile sends this item next. */
  outOf(d, item) {
    const dir = d.type === 'sorter' && d.filter && item.id === d.filter ? turn(d.dir, -1) : d.dir;
    const [dx, dy] = DIRS[dir] || DIRS.down;
    return { x: d.x + dx, y: d.y + dy };
  }

  // ---- one minute --------------------------------------------------------------
  step(ctx) {
    this.sync(ctx.layout);
    for (const a of Object.values(this.arms)) a.did = null;
    for (const b of Object.values(this.belts)) {
      b.fromX = null;
      b.fromY = null;
    }
    if (!ctx.running) return;
    this.stepMachines(ctx);
    for (let i = 0; i < (ctx.beltSpeed || 1); i++) this.stepBelts(ctx);
    this.stepArms(ctx);
  }

  stepMachines(ctx) {
    for (const [k, m] of Object.entries(this.machines)) {
      if (m.job) {
        if (m.job.left > 0) {
          m.job.left = Math.max(0, m.job.left - (ctx.speedOf ? ctx.speedOf(k) : 1)); // T7: tuning + wear
          m.worked = true;
        }
        if (m.job.left <= 0 && total(m.output) + m.job.out.qty <= MACHINE_OUTPUT_CAP) {
          merge(m.output, m.job.out);
          this.made[m.job.out.id] = (this.made[m.job.out.id] || 0) + m.job.out.qty;
          m.job = null;
        }
      }
      if (m.job || total(m.output) >= MACHINE_OUTPUT_CAP) continue;
      const counts = {};
      for (const s of m.input) counts[s.id] = (counts[s.id] || 0) + s.qty;
      for (const [id, n] of Object.entries(counts)) {
        const r = recipeFor(m.type, id);
        if (!r || n < r.need) continue;
        let left = r.need;
        for (const s of m.input) {
          if (s.id !== id || left <= 0) continue;
          const take = Math.min(s.qty, left);
          s.qty -= take;
          left -= take;
        }
        m.input = m.input.filter((s) => s.qty > 0);
        m.job = { from: id, out: r.out(ctx.rng), left: r.minutes, total: r.minutes };
        break;
      }
    }
  }

  stepBelts(ctx) {
    const moved = new Set();
    for (let pass = 0; pass < 64; pass++) {
      let any = false;
      for (const [k, item] of Object.entries(this.belts)) {
        if (moved.has(k)) continue;
        const d = ctx.layout.get(k);
        const to = this.outOf(d, item);
        const t = this.at(ctx, to.x, to.y);
        if (!this.accepts(t, item)) continue;
        delete this.belts[k];
        this.put(t, item, ctx, { x: d.x, y: d.y });
        if (t.kind === 'belt' || t.kind === 'sorter') moved.add(t.k);
        moved.add(k);
        any = true;
      }
      if (!any) break;
    }
  }

  stepArms(ctx) {
    for (const [k, arm] of Object.entries(this.arms)) {
      const d = ctx.layout.get(k);
      const [dx, dy] = DIRS[d.dir] || DIRS.down;
      const front = this.at(ctx, d.x + dx, d.y + dy);
      if (arm.held) {
        if (this.accepts(front, arm.held)) {
          this.put(front, arm.held, ctx, { x: d.x, y: d.y });
          arm.held = null;
          arm.did = 'drop';
        }
        continue;
      }
      const back = this.at(ctx, d.x - dx, d.y - dy);
      const got = this.takeFrom(back, (s) => this.accepts(front, s));
      if (got) {
        arm.held = got;
        arm.did = 'pick';
      }
    }
  }

  /** Take one item out of a tile, if `ok(stack)` says it can go somewhere. */
  takeFrom(t, ok) {
    if (!t) return null;
    if ((t.kind === 'belt' || t.kind === 'sorter') && this.belts[t.k] && ok(this.belts[t.k])) {
      const b = this.belts[t.k];
      delete this.belts[t.k];
      return { id: b.id, qty: 1, quality: b.quality || 0 };
    }
    let list = null;
    if (t.kind === 'machine') list = this.machines[t.k]?.output;
    if (list) {
      const s = list.find(ok);
      if (!s) return null;
      s.qty -= 1;
      this.machines[t.k].output = list.filter((x) => x.qty > 0);
      return { id: s.id, qty: 1, quality: s.quality || 0 };
    }
    if (t.kind === 'container') {
      const i = t.inv.slots.findIndex((s) => s && ok(s));
      if (i < 0) return null;
      const s = t.inv.slots[i];
      t.inv.removeAt(i, 1);
      return { id: s.id, qty: 1, quality: s.quality || 0 };
    }
    return null;
  }

  serialize() {
    return JSON.parse(JSON.stringify({ belts: this.belts, machines: this.machines, arms: this.arms, made: this.made }));
  }

  static from(data) {
    const f = new Factory();
    if (!data || typeof data !== 'object') return f;
    const okStack = (s) => s && typeof s.id === 'string' && Number.isFinite(s.qty) && s.qty > 0;
    for (const [k, b] of Object.entries(data.belts || {})) if (b && typeof b.id === 'string') f.belts[k] = { id: b.id, quality: b.quality || 0, fromX: null, fromY: null };
    for (const [k, m] of Object.entries(data.machines || {})) {
      if (!m || !INDUSTRY[m.type]) continue;
      const job = m.job && m.job.out && okStack(m.job.out) ? { from: m.job.from, out: { ...m.job.out }, left: +m.job.left || 0, total: +m.job.total || 1 } : null;
      f.machines[k] = { type: m.type, input: (m.input || []).filter(okStack), output: (m.output || []).filter(okStack), job, worked: !!m.worked }; // M9: keep today's "worked" so a reload doesn't skip the night's wear
    }
    for (const [k, a] of Object.entries(data.arms || {})) f.arms[k] = { held: okStack(a?.held) ? { ...a.held } : null, did: null };
    f.made = { ...(data.made || {}) };
    return f;
  }
}
