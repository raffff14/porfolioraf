// M6 Restoration Ledger: twelve village works. Donations fill each work's needs; a filled work is built
// overnight, then its `restored.<id>` flag is set and one lantern relights. Pure logic.
import { PROJECTS, PROJECT_ORDER, NEED_TAGS } from '../data/story.js';
import { ITEMS } from '../data/items.js';

/** Does item `id` satisfy need `need` (an item id or a NEED_TAGS tag)? */
export function needMatches(need, id) {
  if (need === id) return true;
  const tag = NEED_TAGS[need];
  return !!tag && !!ITEMS[id] && tag.match(ITEMS[id], id);
}

export function needLabel(need) {
  return NEED_TAGS[need]?.label || ITEMS[need]?.name || need;
}

export class Ledger {
  constructor() {
    this.given = {}; // projectId -> [qty given per need]
    this.done = []; // finished and built
    this.building = []; // filled, built overnight
  }

  givenFor(id) {
    return this.given[id] || (this.given[id] = PROJECTS[id].needs.map(() => 0));
  }

  /** ctx: { lanterns, flag(name) } */
  unlocked(id, ctx) {
    const u = PROJECTS[id].unlock;
    if (!u) return true;
    if (u.lanterns != null && (ctx.lanterns || 0) < u.lanterns) return false;
    if (u.flag && !ctx.flag(u.flag)) return false;
    return true;
  }

  state(id, ctx) {
    if (this.done.includes(id)) return 'done';
    if (this.building.includes(id)) return 'building';
    return this.unlocked(id, ctx) ? 'open' : 'locked';
  }

  hint(id) {
    const u = PROJECTS[id].unlock || {};
    const parts = [];
    if (u.lanterns) parts.push(`${u.lanterns} lantern${u.lanterns > 1 ? 's' : ''} lit`);
    if (u.flag === 'visited.rise') parts.push("reach Keepers' Rise");
    if (u.flag === 'story.tongs') parts.push("find the keepers' tongs");
    return parts.length ? `Opens with: ${parts.join(', ')}` : '';
  }

  /** Is every need filled? */
  filled(id) {
    const g = this.givenFor(id);
    return PROJECTS[id].needs.every(([, qty], i) => g[i] >= qty);
  }

  /**
   * Give items toward need `index`. `take(need, max)` removes up to max matching items from the bag and
   * returns how many it took. `hasKey(itemId)` checks a key item that must be held (not given).
   * Returns { ok, msg, took, done }.
   */
  donate(id, index, ctx, take, hasKey) {
    const p = PROJECTS[id];
    if (!p) return { ok: false, msg: 'No such work.' };
    const st = this.state(id, ctx);
    if (st === 'locked') return { ok: false, msg: 'That work is not open yet.' };
    if (st !== 'open') return { ok: false, msg: 'That work is already finished.' };
    const need = p.needs[index];
    if (!need) return { ok: false, msg: 'Nothing to give there.' };
    const g = this.givenFor(id);
    const want = need[1] - g[index];
    if (want <= 0) return { ok: false, msg: 'That part is already done.' };
    const took = take(need[0], want);
    if (took <= 0) return { ok: false, msg: `You have no ${needLabel(need[0]).toLowerCase()}.` };
    g[index] += took;
    if (this.filled(id)) {
      if (p.keyItem && !hasKey(p.keyItem)) return { ok: true, took, done: false, msg: `Given ${took}. Everything is here - but it needs the ${ITEMS[p.keyItem]?.name || p.keyItem}.` };
      this.building.push(id);
      return { ok: true, took, done: true, msg: `${p.name}: complete! The crew starts work tonight.` };
    }
    return { ok: true, took, done: false, msg: `Given ${took} ${needLabel(need[0])}.` };
  }

  /** A filled work whose key item arrived later (checked each time the Ledger opens). */
  recheck(id, hasKey) {
    const p = PROJECTS[id];
    if (this.done.includes(id) || this.building.includes(id) || !this.filled(id)) return false;
    if (p.keyItem && !hasKey(p.keyItem)) return false;
    this.building.push(id);
    return true;
  }

  /** Overnight: works being built are finished. Returns their ids. */
  morning() {
    const out = [...this.building];
    this.building = [];
    for (const id of out) if (!this.done.includes(id)) this.done.push(id);
    return out;
  }

  list(ctx, have) {
    return PROJECT_ORDER.map((id) => {
      const p = PROJECTS[id];
      const g = this.givenFor(id);
      const state = this.state(id, ctx);
      return {
        id, name: p.name, place: p.place, lantern: p.lantern, desc: p.desc, state, hint: this.hint(id),
        keyItem: p.keyItem || null,
        needs: p.needs.map(([need, qty], i) => ({ item: need, label: needLabel(need), qty, given: g[i], have: have(need) })),
        reward: `Lantern ${p.lantern}`,
      };
    });
  }

  serialize() {
    return { given: JSON.parse(JSON.stringify(this.given)), done: [...this.done], building: [...this.building] };
  }

  static from(data) {
    const l = new Ledger();
    if (!data || typeof data !== 'object') return l;
    for (const [id, arr] of Object.entries(data.given || {})) {
      if (!PROJECTS[id] || !Array.isArray(arr)) continue;
      l.given[id] = PROJECTS[id].needs.map(([, qty], i) => Math.max(0, Math.min(qty, +arr[i] || 0)));
    }
    l.done = (data.done || []).filter((id) => PROJECTS[id]);
    l.building = (data.building || []).filter((id) => PROJECTS[id] && !l.done.includes(id));
    return l;
  }
}
