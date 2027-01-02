// Quest book: offers by letter, tracks goals, hands out rewards. Shared by T7 tech quests and M6 story,
// villager, request, festival, hidden and achievement quests.
// Pure logic: the caller passes a context
//   { offer(cond) -> bool, stat(name) -> n, have(goal) -> n, flag(name) -> bool }   (flag optional)
// M6 adds: several objectives per quest (`goals`), deadlines (`days` -> due day, then failed), relative stat
// goals (counted from the offer day), talk/flag/have objectives, and generated quests whose definition is
// stored with the entry (daily/weekly/seasonal requests).
import { QUESTS } from '../data/quests.js';

const goalsOf = (q) => (q ? q.goals || (q.goal ? [q.goal] : []) : []);

export class QuestBook {
  constructor() {
    this.active = {}; // id -> { day, due, base: { i: n }, marks: { i: true }, def? }
    this.done = []; // ids, oldest first
    this.failed = []; // ids that ran past their deadline (M6)
    this.archive = {}; // generated quest defs kept for the journal after they end (M6)
  }

  def(id) {
    return QUESTS[id] || this.active[id]?.def || this.archive[id] || null;
  }

  goals(id) {
    return goalsOf(this.def(id));
  }

  isKnown(id) {
    return !!this.active[id] || this.done.includes(id) || this.failed.includes(id);
  }

  /** Start tracking a quest (table or generated). Relative stat goals remember today's value. */
  add(id, def, day, ctx) {
    const entry = { day, due: def.days ? day + def.days : null, base: {}, marks: {} };
    if (!QUESTS[id]) entry.def = def;
    goalsOf(def).forEach((g, i) => {
      if (g.type === 'stat' && g.relative && ctx) entry.base[i] = ctx.stat(g.stat) || 0;
    });
    this.active[id] = entry;
    return id;
  }

  /** New quests whose offer condition holds today. Returns their ids (already added to `active`). */
  offers(ctx, day, only = null) {
    const out = [];
    for (const [id, q] of Object.entries(QUESTS)) {
      if (this.isKnown(id)) continue;
      if (only && !only(q)) continue;
      if ((q.after || []).some((a) => !this.done.includes(a))) continue;
      if (!ctx.offer(q.offer)) continue;
      this.add(id, q, day, ctx);
      out.push(id);
    }
    return out;
  }

  /** Objective-by-objective progress: [{ label, have, n, done, type }]. */
  objectives(id, ctx) {
    const a = this.active[id];
    const gs = this.goals(id);
    if (!a) {
      const fin = this.done.includes(id);
      return gs.map((g) => ({ label: g.label, type: g.type, n: g.n ?? g.qty ?? 1, have: fin ? g.n ?? g.qty ?? 1 : 0, done: fin }));
    }
    return gs.map((g, i) => {
      const n = g.n ?? g.qty ?? 1;
      let have = 0;
      if (g.type === 'deliver') have = a.marks[i] ? n : Math.min(n, Math.floor(ctx.have(g) || 0));
      else if (g.type === 'stat') have = (ctx.stat(g.stat) || 0) - (g.relative ? a.base[i] || 0 : 0);
      else if (g.type === 'talk') have = a.marks[i] ? 1 : 0;
      else if (g.type === 'flag') have = ctx.flag?.(g.flag) ? 1 : 0;
      else if (g.type === 'have') have = ctx.have(g) || 0;
      have = Math.max(0, Math.min(n, Math.floor(have)));
      const done = g.type === 'deliver' || g.type === 'talk' ? !!a.marks[i] : have >= n;
      return { label: g.label, type: g.type, have, n, done };
    });
  }

  /** First objective's progress (the T7 shape: { have, n }). */
  progress(id, ctx) {
    const o = this.objectives(id, ctx)[0] || { have: 0, n: 1 };
    return { have: o.have, n: o.n };
  }

  /** Quests whose every objective is met right now. Returns their ids (moved to `done`); the caller pays. */
  completeStats(ctx) {
    const out = [];
    for (const id of Object.keys(this.active)) {
      const os = this.objectives(id, ctx);
      if (os.length && os.every((o) => o.done)) out.push(this.finish(id));
    }
    return out;
  }

  /** Deliver quests open for this villager (ids; T7 shape). */
  deliveriesFor(npcId) {
    return [...new Set(this.deliveryGoals(npcId).map((d) => d.id))];
  }

  /** Every open deliver objective for this villager: [{ id, index, goal }]. */
  deliveryGoals(npcId) {
    const out = [];
    for (const [id, a] of Object.entries(this.active)) {
      this.goals(id).forEach((g, i) => {
        if (g.type === 'deliver' && g.to === npcId && !a.marks[i]) out.push({ id, index: i, goal: g });
      });
    }
    return out;
  }

  /** Talk objectives this villager can tick now (an `after: n` objective waits for n others). */
  talkGoals(npcId, ctx) {
    const out = [];
    for (const [id, a] of Object.entries(this.active)) {
      const os = ctx ? this.objectives(id, ctx) : null;
      this.goals(id).forEach((g, i) => {
        if (g.type !== 'talk' || g.to !== npcId || a.marks[i]) return;
        if (g.after && os && os.filter((o, j) => j !== i && o.done).length < g.after) return;
        out.push({ id, index: i, goal: g });
      });
    }
    return out;
  }

  mark(id, index) {
    if (this.active[id]) this.active[id].marks[index] = true;
  }

  /** Quests past their due day. Returns the ids (moved to `failed`). */
  expire(day) {
    const out = [];
    for (const [id, a] of Object.entries(this.active)) {
      if (a.due == null || day <= a.due) continue;
      if (a.def) this.archive[id] = a.def;
      delete this.active[id];
      this.failed.push(id);
      out.push(id);
    }
    return out;
  }

  /** Active generated quests of a kind (e.g. 'daily'). */
  activeOfKind(kind) {
    return Object.keys(this.active).filter((id) => this.def(id)?.kind === kind);
  }

  finish(id) {
    const a = this.active[id];
    if (a?.def) this.archive[id] = a.def;
    delete this.active[id];
    if (!this.done.includes(id)) this.done.push(id);
    return id;
  }

  serialize() {
    return {
      active: JSON.parse(JSON.stringify(this.active)),
      done: [...this.done],
      failed: [...this.failed],
      archive: JSON.parse(JSON.stringify(this.archive)),
    };
  }

  static from(data) {
    const b = new QuestBook();
    if (!data || typeof data !== 'object') return b;
    for (const [id, a] of Object.entries(data.archive || {})) if (a && typeof a === 'object') b.archive[id] = a;
    for (const [id, a] of Object.entries(data.active || {})) {
      if (!QUESTS[id] && !(a?.def && typeof a.def === 'object')) continue;
      b.active[id] = { day: +a?.day || 0, due: a?.due == null ? null : +a.due, base: { ...(a?.base || {}) }, marks: { ...(a?.marks || {}) } };
      if (!QUESTS[id]) b.active[id].def = a.def;
    }
    const known = (id) => !!QUESTS[id] || !!b.archive[id];
    b.done = Array.isArray(data.done) ? data.done.filter(known) : [];
    b.failed = Array.isArray(data.failed) ? data.failed.filter(known) : [];
    for (const id of [...b.done, ...b.failed]) delete b.active[id];
    return b;
  }
}
