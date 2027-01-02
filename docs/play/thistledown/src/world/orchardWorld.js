// Phase 3 crops, World section: fruit trees on the farm, crows and scarecrows, crop crosses (data/orchard.js,
// systems/Orchard.js, systems/Crows.js). Installed onto World.prototype by installOrchard; methods are wrapped, never
// replaced. Every roll uses its own seeded stream, so nothing else in the game moves.
//   world.orchard: { crowWarned, crosses: [ids found] }     (saved under `orchard`)
//   a tree: placed object 'fruit_tree', data { kind, age, fruit }   (saved with MapState.placed)
//   world.crowSit: this morning's crows (cosmetic, never saved)
import { ITEMS } from '../data/items.js';
import { CROPS } from '../data/crops.js';
import { FRUIT_TREES, TREE_DAYS, TREE_HP, TREE_WOOD, CROSSES, CROWS } from '../data/orchard.js';
import { cleanTree, growTree, isGrown, treeSize, rollCrosses } from '../systems/Orchard.js';
import { crowNight } from '../systems/Crows.js';
import { TILE } from '../core/util.js';
import { T } from './tiles.js';
import { invalidate } from './MapState.js';

const GRASS = new Set([T.GRASS, T.DEEP_GRASS]);
const NO_ROOM = new Set([T.WATER, T.VOID, T.WALL]);
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
const crowScare = 3.5 * TILE;
const CROW_FLIGHT = 1.8; // seconds

const OrchardMethods = {
  orchardState() {
    return (this.orchard ||= { crowWarned: false, crosses: [] });
  },

  loadOrchard(d) {
    const src = d && typeof d === 'object' ? d : {};
    this.orchard = {
      crowWarned: src.crowWarned === true,
      crosses: Array.isArray(src.crosses) ? [...new Set(src.crosses)].filter((id) => typeof id === 'string' && Object.hasOwn(CROSSES, id)) : [],
    };
    this.crowSit = [];
  },

  // ---- fruit trees ---------------------------------------------------------------------------------
  /** Why a sapling can't go on a tile (a sentence for the player), or null if it can. */
  saplingBlock(map, tx, ty) {
    const a = map.farmArea;
    if (map.id !== 'farm' || !a) return 'Fruit trees need open ground. Plant it on your farm.';
    if (tx < a.x || ty < a.y || tx >= a.x + a.w || ty >= a.y + a.h) return 'Too close to the woods. Plant it further in.';
    if (this.farming.soilAt(map.id, tx, ty)) return 'Fruit trees go on grass, not tilled soil.';
    const why = this.mapState.blockReason(map, 'fruit_tree', tx, ty, this.map === map ? this.playerTile() : null, false);
    if (why === 'occupied') return 'Something is already there.';
    if (why === 'door') return 'Keep the doorway clear.';
    if (why === 'player') return 'You are standing on that spot.';
    if (why || !GRASS.has(map.groundAt(tx, ty))) return 'Fruit trees need grass to root in.';
    for (let y = ty - 1; y <= ty + 1; y++) {
      for (let x = tx - 1; x <= tx + 1; x++) {
        if (x === tx && y === ty) continue;
        if (!map.inBounds(x, y) || NO_ROOM.has(map.groundAt(x, y))) return 'Too close to the water. The 8 tiles around a fruit tree must be clear.';
        const o = this.mapState.objectAt(map, x, y);
        if (o?.type === 'fruit_tree') return 'Too close to another fruit tree. Leave a tile between them.';
        if (o) return 'It needs more room. Clear the 8 tiles around it first.';
        if (this.farming.soilAt(map.id, x, y)) return 'Too close to tilled soil. The 8 tiles around a fruit tree must be clear.';
      }
    }
    return null;
  },

  plantSapling(map, slot, tx, ty) {
    const kind = ITEMS[this.inventory.slots[slot]?.id]?.sapling;
    if (!FRUIT_TREES[kind]) return { ok: false };
    const msg = this.saplingBlock(map, tx, ty);
    if (msg) return { ok: false, msg };
    this.mapState.placeObject(map, 'fruit_tree', tx, ty, { data: cleanTree({ kind }) });
    this.inventory.removeAt(slot, 1);
    return { ok: true, placed: 'fruit_tree', msg: `Planted. It will be grown in ${days(TREE_DAYS)}.` };
  },

  /** Interact with a tree: pick what hangs on it, or say how it is doing. → { ok, picked?, item?, msg? } */
  pickFruit(obj, map = this.map) {
    if (obj?.type !== 'fruit_tree') return { ok: false };
    const d = obj.data;
    const t = FRUIT_TREES[d.kind];
    if (!isGrown(d)) return { ok: false, msg: `${t.name} tree: ${days(TREE_DAYS - d.age)} until it is grown.` };
    if (!d.fruit) return { ok: false, msg: this.season === t.season ? `${t.name} tree: more fruit tomorrow.` : `${t.name} tree: it fruits in ${t.season}.` };
    const left = this.giveItem(d.kind, d.fruit);
    const picked = d.fruit - left;
    if (!picked) return { ok: false, msg: 'Your bag is full.' };
    d.fruit = left;
    invalidate(map);
    this.game?.bus.emit('crop:harvested', { crop: d.kind, qty: picked, quality: 0 });
    this.noteHarvest?.(picked, d.kind);
    this.gainXp?.('farming', Math.max(2, Math.round(t.price / 10)));
    return { ok: true, picked, item: d.kind, msg: left ? 'Your bag is full. The rest can stay on the tree.' : null };
  },

  /**
   * An axe on a fruit tree (actions.useTool). `spend` takes the swing's energy, false when too tired.
   * Only the tile you face counts, so a cordless saw's long cut never takes the orchard with it, and the first swing
   * of the day at a grown tree only warns.
   */
  chopFruitTree(map, obj, item, spend) {
    const t = this.targetTile();
    if (item.tool !== 'axe' || t.x !== obj.tx || t.y !== obj.ty) return { ok: true, anim: item.tool, bonk: true };
    const size = treeSize(obj.data.age);
    this.treeWarned ||= new Set();
    if (isGrown(obj.data) && !this.treeWarned.has(obj.id)) {
      this.treeWarned.add(obj.id);
      return { ok: true, anim: 'axe', bonk: true, msg: `This ${FRUIT_TREES[obj.data.kind].name} tree is fully grown. Keep chopping if you really want it gone.` };
    }
    if (!spend()) return { ok: false, msg: "You're too tired. Rest, or eat something." };
    const hits = (this.mapState.hits.get(obj.id) || 0) + 1 + (item.tier || 0);
    if (hits < TREE_HP[size]) {
      this.mapState.hits.set(obj.id, hits);
      return { ok: true, anim: 'axe', hit: obj };
    }
    this.mapState.removeObject(map, obj);
    this.treeWarned.delete(obj.id);
    this.giveItem('wood', TREE_WOOD[size]);
    return { ok: true, anim: 'axe', broke: obj, gained: [['wood', TREE_WOOD[size]]] };
  },

  // ---- the night ------------------------------------------------------------------------------------
  /** After World.endDay: trees grow, crows visit, crops cross. lastSeason: the season of the day that ended. → notes */
  orchardMorning(lastSeason) {
    const notes = [];
    const st = this.orchardState();
    const season = this.clock.seasonKey;
    this.treeWarned = new Set();
    let changed = false;
    for (const p of this.mapState.placed.farm || []) if (p.type === 'fruit_tree') changed = growTree(p.data, season) || changed;
    if (changed && this.maps.has('farm')) invalidate(this.maps.get('farm'));

    const scarecrows = (this.mapState.placed.farm || []).filter((p) => p.type === 'scarecrow').map((p) => ({ x: p.tx, y: p.ty }));
    const night = crowNight({ soil: this.farming.soilIn('farm'), scarecrows, seed: this.seed, day: this.dayIndex(), seasons: [lastSeason, season], warned: st.crowWarned });
    for (const e of night.eat) this.farming.clear('farm', e.x, e.y); // the crop only: the soil stays tilled
    this.crowSit = night.perch.map((p, i) => ({ x: p.x * TILE + 8, y: p.y * TILE + 12, dir: i % 2 ? -1 : 1, flyAt: null }));
    if (night.warn) {
      st.crowWarned = true;
      notes.push(`Crows were eyeing the field at dawn. They took nothing this time, but ${night.unguarded} of your crops are unguarded. A scarecrow keeps every crop within ${CROWS.reach} tiles safe.`);
    } else if (night.eat.length) {
      const n = {};
      for (const e of night.eat) n[CROPS[e.id].name] = (n[CROPS[e.id].name] || 0) + 1;
      notes.push(`Crows ate some of your crops last night: ${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ')}. A scarecrow keeps every crop within ${CROWS.reach} tiles safe.`);
    }

    const luck = this.todayLuck?.().score || 0;
    for (const mapId of this.farming.maps.keys()) {
      for (const c of rollCrosses(this.farming.soilIn(mapId), { seed: this.seed, day: this.dayIndex(), mapId, luck })) {
        if (st.crosses.includes(c.id)) continue;
        st.crosses.push(c.id);
        const [a, b] = CROSSES[c.id].parents.map((id) => CROPS[id].name.toLowerCase());
        notes.push(`Something new grew where your ${a} and ${b} touch: a ${CROSSES[c.id].name}! Pick it like any crop. It leaves no seeds.`);
      }
    }
    return notes;
  },

  // ---- drawing helpers --------------------------------------------------------------------------------
  /** The prompt over a tree you face: Pick or Look. Set every frame, like the crafts. */
  orchardRender() {
    if (this.map?.id !== 'farm') return;
    for (const o of this.map.objects) if (o.type === 'fruit_tree' && o.interact) o.interact.label = o.data.fruit ? 'Pick' : 'Look';
  },

  /** This morning's crows on a map: [{ x, y, dir, fly: null | 0..1 }]. They leave when you come near, or by noon. */
  crowsOn(mapId, time) {
    if (mapId !== 'farm' || !this.crowSit?.length) return [];
    const late = this.clock.minutes >= CROWS.leaveAt;
    for (const c of this.crowSit) {
      if (c.flyAt == null && (late || Math.hypot(this.player.x - c.x, this.player.y - c.y) < crowScare)) {
        c.flyAt = time;
        c.dir = c.x >= this.player.x ? 1 : -1;
      }
    }
    this.crowSit = this.crowSit.filter((c) => c.flyAt == null || time - c.flyAt < CROW_FLIGHT);
    return this.crowSit.map((c) => ({ x: c.x, y: c.y, dir: c.dir, fly: c.flyAt == null ? null : Math.max(0, (time - c.flyAt) / CROW_FLIGHT) }));
  },
};

/** A save's mapState with every fruit tree's data made safe (the save object itself is left alone). */
function safeTrees(mapState) {
  const placed = mapState?.placed;
  if (!placed || typeof placed !== 'object') return mapState;
  const fix = (p) => (p?.type === 'fruit_tree' ? { ...p, data: cleanTree(p.data) } : p);
  return { ...mapState, placed: Object.fromEntries(Object.entries(placed).map(([k, v]) => [k, Array.isArray(v) ? v.map(fix) : v])) };
}

export function installOrchard(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(OrchardMethods)) W[k] = fn;
  const wrap = (name, make) => {
    W[name] = make(W[name]);
  };
  wrap('endDay', (base) => function endDay(opts) {
    const lastSeason = this.clock.seasonKey;
    const r = base.call(this, opts);
    const notes = this.orchardMorning(lastSeason);
    if (notes.length && r) r.notes = [...(r.notes || []), ...notes];
    return r;
  });
  wrap('minesRender', (base) => function minesRender() {
    const r = base.call(this);
    this.orchardRender();
    return r;
  });
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    const o = this.orchardState();
    s.orchard = { crowWarned: o.crowWarned, crosses: [...o.crosses] };
    return s;
  });
  wrap('load', (base) => function load(state) {
    this.loadOrchard(state?.orchard);
    return base.call(this, state?.mapState ? { ...state, mapState: safeTrees(state.mapState) } : state);
  });
}
