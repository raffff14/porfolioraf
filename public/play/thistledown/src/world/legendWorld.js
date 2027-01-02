// Phase 4, World section: the Old Ones, five legendary fish (data/legends.js). Installed onto World.prototype by
// installLegends; methods are wrapped, never replaced.
//   world.legends: { letter, casts, caught: { id: { day, size, quality } }, heard: ['id:n'], held: [stacks] }  (save key `legends`)
// An ordinary cast is always rolled first and unchanged; an Old One then takes its place on its own seeded roll, so the
// fish the valley gives on a given day never move. None of them bites before Corwin's letter.
// A full bag never costs anything: the fish and its mount wait in `held` until there is room.
import { LEGENDS, LEGEND_ORDER, LEGEND_RULES, LEGEND_LETTER, mountOf } from '../data/legends.js';
import { XP } from '../data/skills.js';
import { catchQuality } from '../systems/Fishing.js';
import { SEASON_NAMES, DAYS_PER_SEASON } from '../systems/Clock.js';
import { mulberry32, hashString } from '../core/util.js';

const RUMOURS = LEGEND_ORDER.flatMap((id) => LEGENDS[id].rumours.map(([who, text, fact], n) => ({ key: `${id}:${n}`, id, who, text, fact })));
const blank = () => ({ letter: false, casts: 0, caught: {}, heard: [], held: [] });
const isLegend = (id) => typeof id === 'string' && Object.hasOwn(LEGENDS, id);
const dateOf = (day) => `${SEASON_NAMES[Math.floor((Math.max(1, day) - 1) / DAYS_PER_SEASON) % 4]} ${((Math.max(1, day) - 1) % DAYS_PER_SEASON) + 1}, Year ${Math.floor((Math.max(1, day) - 1) / (DAYS_PER_SEASON * 4)) + 1}`;
const num = (v, d = 0) => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : d);

const LegendMethods = {
  legendState() {
    return (this.legends ||= blank());
  },

  loadLegends(d) {
    const s = blank();
    if (d && typeof d === 'object') {
      s.letter = d.letter === true;
      s.casts = num(d.casts);
      if (d.caught && typeof d.caught === 'object') {
        for (const id of Object.keys(d.caught).filter(isLegend)) { // the saved order is kept, so save -> load -> save is identical
          const c = d.caught[id];
          if (c && typeof c === 'object') s.caught[id] = { day: num(c.day), size: num(c.size, LEGENDS[id].size[0]), quality: Math.min(3, num(c.quality)) };
        }
      }
      if (Array.isArray(d.heard)) s.heard = [...new Set(d.heard)].filter((k) => RUMOURS.some((r) => r.key === k));
      if (Array.isArray(d.held)) s.held = d.held.filter((h) => h && LEGEND_ORDER.some((id) => h.id === id || h.id === mountOf(id))).map((h) => ({ id: h.id, qty: 1, quality: Math.min(3, num(h.quality)) }));
    }
    this.legends = s;
    this._rumourDay = {};
  },

  // ---- in the water --------------------------------------------------------------------------------
  /** Does this Old One keep to this water, at this moment? */
  legendHere(id, water) {
    const f = LEGENDS[id];
    const m = this.clock.minutes;
    return this.map?.id === f.map && water === f.water && f.seasons.includes(this.clock.seasonKey) && m >= f.hours[0] && m < f.hours[1]
      && f.weather.includes(this.weather.today) && (!f.tide || this.tideNow() === f.tide);
  },

  /** The uncaught Old One near your line right now: { id, sign }, or null. */
  legendNear(water) {
    const st = this.legendState();
    if (!st.letter) return null;
    const id = LEGEND_ORDER.find((k) => !st.caught[k] && this.legendHere(k, water));
    return id ? { id, sign: LEGENDS[id].sign } : null;
  },

  legendChance(bait = false) {
    return LEGEND_RULES.chance + (bait ? LEGEND_RULES.bait : 0) + LEGEND_RULES.luck * (this.todayLuck?.().score || 0);
  },

  /** One cast near an Old One. Seeded by the save, the day and the cast, so loading again changes nothing. → id | null */
  rollLegend(water, bait = false) {
    const near = this.legendNear(water);
    if (!near) return null;
    const st = this.legendState();
    st.casts += 1;
    return mulberry32(hashString(`legend|${this.seed}|${this.dayIndex()}|${st.casts}`))() < this.legendChance(bait) ? near.id : null;
  },

  landLegend(id, size, perfect = false) {
    const st = this.legendState();
    const quality = catchQuality(id, size, perfect);
    const out = { item: id, quality, size, record: false, legend: true };
    if (st.caught[id]) return out; // only ever once
    st.caught[id] = { day: this.dayIndex(), size, quality };
    st.held.push({ id, qty: 1, quality }, { id: mountOf(id), qty: 1, quality: 0 });
    out.waiting = this.legendHandOver() > 0;
    this.gainXp('fishing', Math.round(XP.fish(LEGENDS[id].difficulty, perfect)));
    this.game?.bus.emit('fish:caught', { id, size, quality });
    return out;
  },

  /** Move what is waiting into the bag as far as it fits. → how many still wait */
  legendHandOver() {
    const st = this.legendState();
    if (st.held.length) st.held = st.held.filter((h) => !this.inventory.canAdd(h.id, 1, h.quality) || this.giveItem(h.id, 1, h.quality) > 0);
    return st.held.length;
  },

  // ---- rumours and the log -----------------------------------------------------------------------------
  /** A story this villager tells today, or null. One a day at most, never the same twice, never about a fish you have had. */
  legendRumour(npcId) {
    const st = this.legendState();
    const day = this.dayIndex();
    if (!st.letter || (this._rumourDay ||= {})[npcId] === day) return null;
    const r = RUMOURS.find((q) => q.who === npcId && !st.caught[q.id] && !st.heard.includes(q.key));
    if (!r || hashString(`rumour|${this.seed}|${npcId}|${day}`) % 100 >= LEGEND_RULES.rumourOdds) return null;
    this._rumourDay[npcId] = day;
    st.heard.push(r.key);
    return { text: r.text, rumour: r.id };
  },

  legendLog() {
    const st = this.legendState();
    return LEGEND_ORDER.map((id) => {
      const f = LEGENDS[id];
      const c = st.caught[id] || null;
      const facts = RUMOURS.filter((r) => r.id === id && st.heard.includes(r.key)).map((r) => r.fact);
      return { id, name: f.name, caught: c ? 1 : 0, biggest: c?.size || 0, day: c ? dateOf(c.day) : null, facts, hint: facts.length ? facts.join(', ') : f.hint, tale: f.tale };
    });
  },
};

/** Install onto World.prototype, wrapping a few existing methods. */
export function installLegends(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(LegendMethods)) W[k] = fn;
  const wrap = (name, make) => {
    W[name] = make(W[name]);
  };
  wrap('useBait', (base) => function useBait() {
    return (this._legendBait = base.call(this));
  });
  wrap('hookFish', (base) => function hookFish(water, rng = this.rng()) {
    const usual = base.call(this, water, rng);
    const bait = !!this._legendBait;
    this._legendBait = false;
    return this.rollLegend(water, bait) || usual;
  });
  wrap('landFish', (base) => function landFish(id, size, perfect) {
    return isLegend(id) ? this.landLegend(id, size, perfect) : base.call(this, id, size, perfect);
  });
  wrap('tick', (base) => function tick(dt) {
    const r = base.call(this, dt);
    if (this.legends?.held.length) this.legendHandOver();
    return r;
  });
  wrap('talkTo', (base) => function talkTo(id) {
    const out = base.call(this, id);
    // an ordinary chat only: not a first meeting, a heart event, a question or a festival
    if (!out || !Array.isArray(out.lines) || out.intro || out.event !== null || out.lines.some((l) => l?.choices) || this.festivalToday?.()) return out;
    const r = this.legendRumour(id);
    return r ? { ...out, lines: [...out.lines, r] } : out;
  });
  wrap('endDay', (base) => function endDay(opts) {
    const r = base.call(this, opts);
    const st = this.legendState();
    if (r && !st.letter && Object.values(this.fishRecord).reduce((n, f) => n + f.caught, 0) >= LEGEND_RULES.letterAt) {
      st.letter = true;
      r.notes = [...(r.notes || []), LEGEND_LETTER];
    }
    return r;
  });
  /** Journal pages shown next to the ordinary ones but never counted in completion() (CollectionsScene). */
  const pages = W.extraCollectionPages;
  W.extraCollectionPages = function extraCollectionPages() {
    const entries = this.legendLog().map((f) => ({ id: f.id, name: f.name, got: !!f.caught, count: f.caught, rare: true, note: f.caught ? `${f.biggest} cm, ${f.day}` : f.hint }));
    return [...(pages ? pages.call(this) : []), { key: 'legends', label: 'Old Ones', entries, done: entries.filter((e) => e.got).length, total: entries.length }];
  };
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.legends = JSON.parse(JSON.stringify(this.legendState()));
    return s;
  });
  wrap('load', (base) => function load(state) {
    this.loadLegends(state?.legends);
    return base.call(this, state);
  });
}
