// T7 research: one project at a time at the Research Desk; pay gold + materials, done after N mornings.
// Pure logic: the caller passes a context { money, have(id) -> n, stat(name) -> n }.
import { RESEARCH, BRANCHES, techMods } from '../data/research.js';

export class ResearchLab {
  constructor() {
    this.done = [];
    this.active = null; // { id, daysLeft }
  }

  has(id) {
    return this.done.includes(id);
  }

  mods() {
    return techMods(this.done);
  }

  /** 'done' | 'active' | 'available' | 'locked', with the reason it can't start yet. */
  status(id, ctx) {
    const r = RESEARCH[id];
    if (this.has(id)) return { state: 'done', why: null };
    if (this.active?.id === id) return { state: 'active', why: null };
    const missingReq = r.requires.find((q) => !this.has(q));
    if (missingReq) return { state: 'locked', why: `Needs ${RESEARCH[missingReq].name}` };
    if (r.needs && ctx.stat(r.needs.stat) < r.needs.n) return { state: 'locked', why: `Needs field data: ${r.needs.label}` };
    if (this.active) return { state: 'available', why: `Busy with ${RESEARCH[this.active.id].name}` };
    if (ctx.money < r.cost) return { state: 'available', why: `Needs ${r.cost}g` };
    for (const [m, q] of r.mats) if (ctx.have(m) < q) return { state: 'available', why: `Needs ${q} ${ctx.itemName ? ctx.itemName(m) : m}` };
    return { state: 'available', why: null };
  }

  list(ctx) {
    const out = [];
    for (const b of BRANCHES) {
      for (const [id, r] of Object.entries(RESEARCH)) {
        if (r.branch !== b.id) continue;
        const st = this.status(id, ctx);
        out.push({
          id, branch: r.branch, name: r.name, desc: r.desc, cost: r.cost, days: r.days, requires: [...r.requires],
          mats: r.mats.map(([m, q]) => [m, q, ctx.have(m)]),
          state: st.state, why: st.why,
          needs: r.needs ? { label: r.needs.label, have: Math.min(r.needs.n, Math.floor(ctx.stat(r.needs.stat))), n: r.needs.n } : null,
          daysLeft: this.active?.id === id ? this.active.daysLeft : null,
        });
      }
    }
    return out;
  }

  /** Check and start; the caller takes the payment returned in `pay`. */
  start(id, ctx) {
    const r = RESEARCH[id];
    if (!r) return { ok: false, msg: 'Unknown project.' };
    const st = this.status(id, ctx);
    if (st.state !== 'available' || st.why) return { ok: false, msg: st.why || (st.state === 'done' ? 'Already researched.' : 'Already in progress.') };
    this.active = { id, daysLeft: r.days };
    return { ok: true, msg: `Started ${r.name}. Ready in ${r.days} day${r.days === 1 ? '' : 's'}.`, pay: { gold: r.cost, mats: r.mats } };
  }

  cancel() {
    if (!this.active) return { ok: false, msg: 'Nothing in progress.' };
    const r = RESEARCH[this.active.id];
    this.active = null;
    return { ok: true, msg: `Shelved ${r.name}. Everything was refunded.`, refund: { gold: r.cost, mats: r.mats } };
  }

  /** A morning passed. Returns the finished project id, or null. */
  newDay() {
    if (!this.active) return null;
    this.active.daysLeft -= 1;
    if (this.active.daysLeft > 0) return null;
    const id = this.active.id;
    this.active = null;
    if (!this.has(id)) this.done.push(id);
    return id;
  }

  serialize() {
    return { done: [...this.done], active: this.active ? { ...this.active } : null };
  }

  static from(data) {
    const lab = new ResearchLab();
    if (!data || typeof data !== 'object') return lab;
    lab.done = Array.isArray(data.done) ? data.done.filter((id) => RESEARCH[id]) : [];
    if (data.active && RESEARCH[data.active.id] && !lab.has(data.active.id)) lab.active = { id: data.active.id, daysLeft: Math.max(1, Math.floor(+data.active.daysLeft || 1)) };
    return lab;
  }
}
