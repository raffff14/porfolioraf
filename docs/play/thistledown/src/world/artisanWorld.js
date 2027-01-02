// Phase 1 World section: the traditional artisan crafts (data/artisan.js) - Preserves Jar, Cheese Press,
// Whisking Crock, Spinning Wheel. Built like the Smelting Kiln: everything lives on the placed object's data
// (saved with MapState.placed), timed by World.absMinutes(). One command for all four crafts.
//   obj.data: { input: itemId, q: quality, out: goodId, readyAt: absMinutes } (empty: none of these)
// Installed onto World.prototype by installArtisan (World.js); minesRender is wrapped, never replaced.
import { CRAFTS, craftRecipe } from '../data/artisan.js';
import { ITEMS, QUALITY } from '../data/items.js';

/** '1d 4h', '3h 20m', '45m'. */
export function timeLeftLabel(min) {
  const m = Math.max(0, Math.ceil(min));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const r = m % 60;
  if (d) return `${d}d${h ? ` ${h}h` : ''}`;
  if (h) return `${h}h${r ? ` ${r}m` : ''}`;
  return `${r}m`;
}

const named = (id, q = 0) => `${q > 0 && QUALITY[q] ? `${QUALITY[q].name} ` : ''}${ITEMS[id]?.name || id}`;

const ArtisanMethods = {
  /** 'empty' | 'working' | 'ready' for a craft object. */
  artisanState(obj) {
    const d = obj?.data || {};
    if (!d.out || !ITEMS[d.out]) return 'empty';
    return this.absMinutes() < (+d.readyAt || 0) ? 'working' : 'ready';
  },

  /** Does this craft take the item? */
  artisanTakes(obj, itemId) {
    return !!craftRecipe(obj?.type, itemId);
  },

  /** Bag slots holding something this craft takes (one per item + quality). */
  artisanInputs(obj) {
    const out = [];
    const seen = new Set();
    this.inventory.slots.forEach((st, i) => {
      if (!st || !craftRecipe(obj.type, st.id)) return;
      const k = `${st.id}:${st.quality || 0}`;
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ slot: i, id: st.id, quality: st.quality || 0, label: named(st.id, st.quality || 0) });
    });
    return out;
  },

  /** One-line status for the craft's menu title. */
  artisanStatus(obj) {
    const c = CRAFTS[obj.type];
    const d = obj.data || {};
    const st = this.artisanState(obj);
    if (st === 'working') return `${c.name}: ${ITEMS[d.out].name}, ${timeLeftLabel(d.readyAt - this.absMinutes())} left`;
    if (st === 'ready') return `${c.name}: ${named(d.out, d.q)} is ready`;
    return `${c.name}: empty (takes ${c.takes})`;
  },

  /**
   * cmd 'use' (collect if ready, else load the held item), 'load' (arg = bag slot), 'collect', 'pickup'.
   * → { ok, msg, gained? }
   */
  artisanCommand(obj, cmd = 'use', arg = null, map = this.map) {
    const c = CRAFTS[obj?.type];
    if (!c) return { ok: false, msg: 'Nothing to do here.' };
    const d = (obj.data ||= {});
    const st = this.artisanState(obj);
    if (cmd === 'use') {
      if (st === 'ready') return this.artisanCommand(obj, 'collect', null, map);
      if (st === 'working') return { ok: false, msg: `${ITEMS[d.out].name}: ${timeLeftLabel(d.readyAt - this.absMinutes())} left.` };
      if (this.heldStack && craftRecipe(obj.type, this.heldStack.id)) return this.artisanCommand(obj, 'load', this.hotbar, map);
      return { ok: false, msg: `The ${c.name} takes ${c.takes}.` };
    }
    if (cmd === 'load') {
      if (st !== 'empty') return { ok: false, msg: st === 'ready' ? 'Take out what is in there first.' : `The ${c.name} is busy.` };
      const s = this.inventory.slots[arg];
      const r = s && craftRecipe(obj.type, s.id);
      if (!r) return { ok: false, msg: `The ${c.name} takes ${c.takes}.` };
      const q = s.quality || 0;
      this.inventory.removeAt(arg, 1);
      d.input = s.id;
      d.q = q;
      d.out = r.out;
      d.readyAt = this.absMinutes() + r.minutes;
      return { ok: true, loaded: true, msg: `${c.verb} your ${named(s.id, q)}. ${ITEMS[r.out].name} in ${timeLeftLabel(r.minutes)}.` };
    }
    if (cmd === 'collect') {
      if (st !== 'ready') return { ok: false, msg: st === 'working' ? `Not yet: ${timeLeftLabel(d.readyAt - this.absMinutes())} left.` : 'It is empty.' };
      const q = d.q || 0;
      if (!this.inventory.canAdd(d.out, 1, q)) return { ok: false, msg: 'Your bag is full.' };
      const out = d.out;
      this.giveItem(out, 1, q);
      clear(d);
      this.gainXp?.('farming', 2);
      return { ok: true, gained: [[out, 1, q]], msg: `Took the ${named(out, q)}.` };
    }
    if (cmd === 'pickup') {
      // contents first (the finished good, or the input back if it was still working), then the craft itself
      if (st !== 'empty') {
        const id = st === 'ready' ? d.out : ITEMS[d.input] ? d.input : null;
        const q = d.q || 0;
        if (id) {
          if (!this.inventory.canAdd(id, 1, q)) return { ok: false, msg: 'No room in your bag.' };
          this.giveItem(id, 1, q);
        }
        clear(d);
      }
      if (!this.inventory.canAdd(obj.type, 1)) return { ok: false, msg: `Took what was inside. No room for the ${c.name} itself.` };
      this.giveItem(obj.type, 1);
      this.mapState.removeObject(map, obj);
      return { ok: true, msg: `Packed up the ${c.name}.` };
    }
    return { ok: false, msg: 'Unknown command.' };
  },

  /** Flags for the craft sprites (working, ready, what is inside), set every frame like minesRender. */
  artisanRender() {
    const m = this.map;
    if (!m) return;
    for (const o of m.objects) {
      if (!CRAFTS[o.type]) continue;
      const st = this.artisanState(o);
      o.working = st === 'working';
      o.ready = st === 'ready';
      o.out = st === 'empty' ? null : o.data.out;
      o.progress = st === 'working' ? 1 - (o.data.readyAt - this.absMinutes()) / CRAFTS[o.type].minutes : st === 'ready' ? 1 : 0;
    }
  },
};

function clear(d) {
  delete d.input;
  delete d.q;
  delete d.out;
  delete d.readyAt;
}

export function installArtisan(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(ArtisanMethods)) W[k] = fn;
  const base = W.minesRender;
  W.minesRender = function minesRender() {
    base.call(this);
    this.artisanRender();
  };
}
