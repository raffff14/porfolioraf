// Phase 3 World section: animals out on the grass, families in the barn, the incubator, and finding an animal a new
// home. Numbers in data/pasture.js, rules in systems/Breeding.js.
// State: world.pasture (saved under its own key)
//   stay:   { coop, barn }  true = the player keeps them in
//   out:    { animalId: { tx, ty, dir, since } }  who is on the farm now. Their indoor tx/ty never change for it, so a
//           save made while they are out still loads with everyone inside if this key is missing or damaged.
//   grazed: { day, min: { animalId: minutes } }  today's time on the grass
//   pairs:  { barn: { a, b, type, due } }
// Incubator eggs live on the placed object's data: { egg, q, due, told }.
// Installed onto World.prototype by installPasture (World.js); existing methods are wrapped, never replaced.
// All randomness comes from its own seeded streams, never from world.rng().
import { BUILDINGS, ANIMALS } from '../data/animals.js';
import { ITEMS, QUALITY } from '../data/items.js';
import { WEATHER } from '../systems/Weather.js';
import { TILE, mulberry32, hashString } from '../core/util.js';
import { T } from './tiles.js';
import { PASTURE, FAMILY, INCUBATE, INCUBATOR, HOME_BORN_FRIENDSHIP } from '../data/pasture.js';
import { parentBlock, mates, cleanPair, cleanEgg, clearEgg, rehomePay } from '../systems/Breeding.js';

const GRASS = new Set([T.GRASS, T.DEEP_GRASS]);
const DIRS = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
const key = (x, y) => `${x},${y}`;
const blank = () => ({ stay: { coop: false, barn: false }, out: {}, grazed: { day: 0, min: {} }, pairs: {}, told: false });
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
const named = (id, q = 0) => `${q > 0 && QUALITY[q] ? `${QUALITY[q].name} ` : ''}${ITEMS[id]?.name || id}`;

const PastureMethods = {
  past() {
    return (this.pasture ||= blank());
  },

  serializePasture() {
    const p = this.past();
    return {
      stay: { ...p.stay },
      out: Object.fromEntries(Object.entries(p.out).map(([id, o]) => [id, { tx: o.tx, ty: o.ty, dir: o.dir, since: o.since }])),
      grazed: { day: p.grazed.day, min: { ...p.grazed.min } },
      pairs: Object.fromEntries(Object.entries(p.pairs).map(([b, x]) => [b, { ...x }])),
      told: p.told,
    };
  },

  /** Runs once the herd and the clock are loaded: anything missing or odd falls back to "everyone is inside". */
  loadPasture(raw) {
    const d = obj(raw);
    const p = (this.pasture = blank());
    const now = this.clock.minutes;
    const today = this.dayIndex();
    for (const b of Object.keys(BUILDINGS)) {
      p.stay[b] = obj(d.stay)[b] === true;
      const pair = cleanPair(obj(d.pairs)[b], b, this.herd.list, today);
      if (pair) p.pairs[b] = pair;
    }
    for (const [id, o] of Object.entries(obj(d.out))) {
      if (!this.herd.get(id) || !Number.isInteger(o?.tx) || !Number.isInteger(o?.ty)) continue;
      const since = Number.isFinite(o.since) ? Math.max(PASTURE.out, Math.min(now, o.since)) : now;
      p.out[id] = outing(o.tx, o.ty, since, DIRS.some(([n]) => n === o.dir) ? o.dir : 'down');
    }
    if (obj(d.grazed).day === today) {
      p.grazed.day = today;
      for (const [id, n] of Object.entries(obj(d.grazed.min))) if (this.herd.get(id) && n > 0) p.grazed.min[id] = Math.min(PASTURE.home - PASTURE.out, +n);
    }
    p.told = d.told === true;
    this.holdPlaces();
  },

  /** Keep a barn place free for each little one on the way (Herd.room counts it as taken). */
  holdPlaces() {
    this.herd.held = {};
    for (const b of Object.keys(this.past().pairs)) this.herd.held[b] = 1;
  },

  // ---- grazing ---------------------------------------------------------------
  grazingWeather() {
    return this.season !== 'winter' && !WEATHER[this.weather.today]?.waters;
  },

  letsOut(building) {
    return !this.past().stay[building];
  },

  /** The switch by the trough. → { ok, msg } */
  setLetOut(building, on) {
    if (!BUILDINGS[building]) return { ok: false, msg: 'Nothing to do here.' };
    this.past().stay[building] = !on;
    this.pastureTick();
    return { ok: true, msg: on ? 'They will go out to graze on fair days.' : 'They will stay in and eat hay.' };
  },

  isGrazing(id) {
    return !!this.past().out[id];
  },

  /**
   * The grass near a building's door: Map "x,y" -> { x, y, d } (d = steps from the door), nearest first.
   * Walks out from the doorway, so fences keep animals in or out. Paving may be crossed to reach grass, but only bare
   * grass counts: no soil or its edge, no objects, no warps, no doorways, nothing right beside something you use.
   */
  pastureGround(building) {
    const out = new Map();
    const p = this.isBuilt(building) && (this.mapState.placed.farm || []).find((q) => q.type === building);
    if (!p) return out;
    const map = this.getMap('farm');
    const def = BUILDINGS[building];
    const door = { x: p.tx + def.door, y: p.ty + def.fh };
    const taken = new Set(); // any object
    const clear = new Set(); // keep these free for the player
    for (const o of map.objects) {
      for (let y = o.ty; y < o.ty + o.fh; y++) {
        for (let x = o.tx; x < o.tx + o.fw; x++) {
          taken.add(key(x, y));
          if (o.interact) for (const [, dx, dy] of DIRS) clear.add(key(x + dx, y + dy));
        }
      }
    }
    const around = (r) => {
      for (let y = r.y - 1; y <= r.y + (r.h || 1); y++) for (let x = r.x - 1; x <= r.x + (r.w || 1); x++) clear.add(key(x, y));
    };
    for (const s of Object.values(map.spawns)) if (s) around({ x: s.x, y: s.y });
    for (const w of map.warps) around(w);
    const soil = (x, y) => !!this.farming.soilAt('farm', x, y);
    const warp = (x, y) => map.warps.some((w) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h);
    const seen = new Set([key(door.x, door.y)]);
    const queue = [{ ...door, d: 0 }];
    for (let i = 0; i < queue.length; i++) {
      const t = queue[i];
      const k = key(t.x, t.y);
      if (GRASS.has(map.groundAt(t.x, t.y)) && !taken.has(k) && !clear.has(k) && !soil(t.x, t.y) && !DIRS.some(([, dx, dy]) => soil(t.x + dx, t.y + dy))) out.set(k, t);
      if (t.d >= PASTURE.steps) continue;
      for (const [, dx, dy] of DIRS) {
        const x = t.x + dx;
        const y = t.y + dy;
        if (seen.has(key(x, y)) || Math.abs(x - door.x) > PASTURE.reach || Math.abs(y - door.y) > PASTURE.reach) continue;
        seen.add(key(x, y));
        if (map.isSolid(x, y) || soil(x, y) || warp(x, y)) continue;
        queue.push({ x, y, d: t.d + 1 });
      }
    }
    return out;
  },

  /** Is somebody (or the player) on this farm tile? */
  pastureBusy(x, y, but = null) {
    if (this.map?.id === 'farm') {
      const pt = this.playerTile();
      if (pt.x === x && pt.y === y) return true;
    }
    return Object.entries(this.past().out).some(([id, o]) => id !== but && o.tx === x && o.ty === y);
  },

  /** One animal comes in; its time on the grass counts. */
  bringIn(id) {
    const p = this.past();
    const o = p.out[id];
    if (!o) return;
    delete p.out[id];
    const n = Math.min(this.clock.minutes, PASTURE.home) - o.since;
    if (n > 0) p.grazed.min[id] = (p.grazed.min[id] || 0) + n;
  },

  /** Send out or bring in whoever should be, for the time, the weather, the switch and the grass there is. */
  pastureTick() {
    const p = this.past();
    const today = this.dayIndex();
    if (p.grazed.day !== today) p.grazed = { day: today, min: {} };
    for (const id of Object.keys(p.out)) if (!this.herd.get(id)) delete p.out[id];
    if (!this.herd.list.length) return;
    const now = this.clock.minutes;
    const open = now >= PASTURE.out && now < PASTURE.home && this.grazingWeather();
    for (const b of Object.keys(BUILDINGS)) {
      const here = this.herd.in(b);
      const outside = here.filter((a) => p.out[a.id]);
      if (!open || p.stay[b] || !this.isBuilt(b)) {
        for (const a of outside) this.bringIn(a.id);
        if (outside.length && this.map?.id === b) this.game?.toast?.('Everyone is back from the grass.', 2.4);
        continue;
      }
      const waiting = here.filter((a) => !p.out[a.id] && a.age >= PASTURE.settle);
      const watch = outside.length && this.map?.id === 'farm'; // the farm only changes under them while you are on it
      if (!waiting.length && !watch) continue;
      const ground = this.pastureGround(b);
      if (watch) for (const a of outside) this.keepOnGrass(a.id, ground);
      let went = 0;
      for (const a of waiting) if (this.sendOut(a, ground)) went += 1;
      if (went && this.map?.id === b) this.game?.toast?.('The animals head out to graze.', 2.4);
    }
  },

  sendOut(a, ground) {
    const free = [...ground.values()].filter((t) => !this.pastureBusy(t.x, t.y));
    if (!free.length) return false;
    const rng = mulberry32(hashString(`pasture|${this.seed}|${this.dayIndex()}|${a.id}`));
    const t = free[Math.floor(rng() * Math.min(free.length, 10))];
    this.past().out[a.id] = outing(t.x, t.y, this.clock.minutes);
    return true;
  },

  /** Dug up, built over or fenced off under an animal: it moves to the nearest free grass, or goes in. */
  keepOnGrass(id, ground) {
    const o = this.past().out[id];
    if (ground.has(key(o.tx, o.ty))) return;
    const near = [...ground.values()].filter((t) => !this.pastureBusy(t.x, t.y, id))
      .sort((a, b) => Math.abs(a.x - o.tx) + Math.abs(a.y - o.ty) - Math.abs(b.x - o.tx) - Math.abs(b.y - o.ty))[0];
    if (near) Object.assign(o, { tx: near.x, ty: near.y, fromX: near.x, fromY: near.y, moving: false });
    else this.bringIn(id);
  },

  /** A slow wander, one tile at a time, drifting home late in the afternoon. */
  pastureStep(minutes) {
    const p = this.past();
    if (this.map?.id !== 'farm' || !Object.keys(p.out).length) return;
    const rng = mulberry32(hashString(`pasture|${this.seed}|${this.dayIndex()}|${this.clock.minutes}`));
    for (const b of Object.keys(BUILDINGS)) {
      const list = this.herd.in(b).filter((a) => p.out[a.id]);
      if (!list.length) continue;
      const ground = this.pastureGround(b);
      const homeward = this.clock.minutes >= PASTURE.turnBack;
      for (let i = 0; i < Math.min(minutes, 5); i++) {
        for (const a of list) {
          const o = p.out[a.id];
          o.fromX = o.tx;
          o.fromY = o.ty;
          o.moving = false;
          const roll = rng();
          const pick = Math.floor(rng() * 4);
          if (roll >= (homeward ? PASTURE.pace * 2 : PASTURE.pace)) {
            o.eating = roll > 0.55;
            continue;
          }
          o.eating = false;
          const here = ground.get(key(o.tx, o.ty))?.d ?? 0;
          const steps = [0, 1, 2, 3].map((k) => DIRS[(pick + k) % 4])
            .map(([dir, dx, dy]) => ({ dir, t: ground.get(key(o.tx + dx, o.ty + dy)) }))
            .filter((s) => s.t && !this.pastureBusy(s.t.x, s.t.y, a.id));
          const s = homeward ? steps.find((x) => x.t.d < here) : steps[0];
          if (!s) continue;
          Object.assign(o, { dir: s.dir, tx: s.t.x, ty: s.t.y, moving: true });
        }
      }
    }
  },

  /** The day is over (read before the clock moves on): everyone in. → Set of ids that ate their fill of grass */
  pastureClose() {
    const p = this.past();
    for (const id of Object.keys(p.out)) this.bringIn(id);
    if (p.grazed.day !== this.dayIndex()) return new Set();
    return new Set(Object.entries(p.grazed.min).filter(([, n]) => n >= PASTURE.enough).map(([id]) => id));
  },

  /** The animals on the farm, for drawing and petting: the same animal at its place outside. */
  animalsOut() {
    const fr = Math.min(1, this.minuteAcc || 0);
    const out = [];
    for (const [id, o] of Object.entries(this.past().out)) {
      const a = this.herd.get(id);
      if (!a) continue;
      if (a.mood && this.clock.minutes > a.moodUntil) a.mood = null;
      out.push({
        id, type: a.type, name: a.name, def: a.def, baby: a.baby, ready: a.ready, hearts: a.hearts, friendship: a.friendship,
        fedToday: a.fedToday, pettedToday: a.pettedToday, mood: a.mood || (o.eating ? 'eat' : null),
        tx: o.tx, ty: o.ty, dir: o.dir, moving: o.moving, outside: true,
        x: (o.fromX + (o.tx - o.fromX) * fr) * TILE + 8,
        y: (o.fromY + (o.ty - o.fromY) * fr) * TILE + 12,
      });
    }
    return out;
  },

  // ---- families ----------------------------------------------------------------
  pairOf(id) {
    return Object.values(this.past().pairs).find((p) => p.a === id || p.b === id) || null;
  },

  /** For the animal menu. → { barn, ok, msg, mates: [{ id, name }] } (msg says why not) */
  familyInfo(id) {
    const a = this.herd.get(id);
    const no = (msg) => ({ barn: !!FAMILY.days[a?.type], ok: false, msg, mates: [] });
    if (!a) return no('Nobody here.');
    const why = parentBlock(a);
    if (why && !FAMILY.days[a.type]) return no(why);
    const b = a.def.building;
    const pair = this.past().pairs[b];
    if (pair) return no(`${this.herd.get(pair.a).name} and ${this.herd.get(pair.b).name} are already expecting. One family at a time.`);
    if (why) return no(why);
    const list = mates(this.herd.list, a);
    if (!list.length) return no(`${a.name} needs a grown-up ${a.def.name.toLowerCase()} friend with ${FAMILY.hearts} hearts too.`);
    if (!this.isBuilt(b) || this.herd.room(b) <= 0) return no(`Your ${b} has no free place for a little one.`);
    return { barn: true, ok: true, msg: '', mates: list.map((m) => ({ id: m.id, name: m.name })) };
  },

  startFamily(id, mateId) {
    const info = this.familyInfo(id);
    if (!info.ok) return { ok: false, msg: info.msg };
    const mate = info.mates.find((m) => m.id === mateId);
    if (!mate) return { ok: false, msg: 'Pick a partner first.' };
    const a = this.herd.get(id);
    const n = FAMILY.days[a.type];
    this.past().pairs[a.def.building] = { a: id, b: mateId, type: a.type, due: this.dayIndex() + n };
    this.holdPlaces();
    return { ok: true, msg: `${a.name} and ${mate.name} have settled in together. A little one arrives in ${days(n)}.` };
  },

  // ---- a new home ---------------------------------------------------------------
  /** → { ok, pay, last, msg } (msg: the question to confirm, or why not) */
  rehomeQuote(id) {
    const a = this.herd.get(id);
    if (!a) return { ok: false, msg: 'Nobody here.' };
    if (this.pairOf(id)) return { ok: false, msg: `${a.name} has a little one on the way. Wait until it is born.` };
    const pay = rehomePay(a);
    const last = this.herd.list.length === 1;
    return { ok: true, pay, last, msg: `Theo has room for ${a.name} at Hollowbrook and will pay you ${pay}g.${last ? ` ${a.name} is your last animal.` : ''} This cannot be undone.` };
  },

  /** Nothing happens until `sure` is true (the menu asks first, every time). */
  rehomeAnimal(id, sure = false) {
    const q = this.rehomeQuote(id);
    if (!q.ok) return q;
    if (sure !== true) return { ok: false, confirm: true, pay: q.pay, last: q.last, msg: q.msg };
    const a = this.herd.get(id);
    this.herd.remove(id);
    delete this.past().out[id];
    delete this.past().grazed.min[id];
    this.money += q.pay;
    return { ok: true, pay: q.pay, msg: `${a.name} has gone to live with Theo. He paid you ${q.pay}g.` };
  },

  // ---- incubator ------------------------------------------------------------------
  /** The object's data, tidied and tied to its save entry. */
  eggData(o) {
    const d = (o.data = obj(o.data));
    const p = (this.mapState.placed.coop || []).find((q) => q.type === 'incubator' && q.tx === o.tx && q.ty === o.ty);
    if (p) p.data = d;
    cleanEgg(d, this.dayIndex());
    return d;
  },

  incubatorStatus(o) {
    const d = this.eggData(o);
    if (!d.egg) return `${INCUBATOR.name}: empty`;
    const left = d.due - this.dayIndex();
    return `${named(d.egg, d.q)}: ${left > 0 ? `${days(left)} to go` : 'ready, waiting for a free place'}`;
  },

  /** Bag slots with an egg it takes (one per kind and quality). */
  incubatorInputs() {
    const seen = new Set();
    return this.inventory.slots.flatMap((s, slot) => {
      const k = s && `${s.id}:${s.quality || 0}`;
      if (!s || !Object.hasOwn(INCUBATE, s.id) || seen.has(k)) return [];
      seen.add(k);
      return [{ slot, id: s.id, quality: s.quality || 0, label: named(s.id, s.quality || 0) }];
    });
  },

  /** cmd 'load' (arg = bag slot), 'empty' (the egg back), 'pickup' (egg first, then the box). → { ok, msg } */
  incubatorCommand(o, cmd, arg = null, map = this.map) {
    if (o?.type !== 'incubator') return { ok: false, msg: 'Nothing to do here.' };
    const d = this.eggData(o);
    if (cmd === 'load') {
      if (d.egg) return { ok: false, msg: 'There is an egg in it already.' };
      const s = this.inventory.slots[arg];
      const row = s && Object.hasOwn(INCUBATE, s.id) ? INCUBATE[s.id] : null;
      if (!row) return { ok: false, msg: 'It takes one egg or duck egg.' };
      d.egg = s.id;
      d.q = s.quality || 0;
      d.due = this.dayIndex() + row.days;
      this.inventory.removeAt(arg, 1);
      return { ok: true, msg: `Tucked in the ${ITEMS[d.egg].name.toLowerCase()}. A ${row.baby} should hatch in ${days(row.days)}.` };
    }
    if (cmd === 'empty' || cmd === 'pickup') {
      let took = '';
      if (d.egg) {
        if (!this.inventory.canAdd(d.egg, 1, d.q)) return { ok: false, msg: 'No room in your bag for the egg.' };
        took = named(d.egg, d.q);
        this.giveItem(d.egg, 1, d.q);
        clearEgg(d);
      }
      if (cmd === 'empty') return took ? { ok: true, msg: `Took back the ${took}.` } : { ok: false, msg: 'It is empty.' };
      if (!this.inventory.canAdd('incubator', 1)) return { ok: false, msg: `${took ? 'Took back the egg. ' : ''}No room for the ${INCUBATOR.name}.` };
      this.giveItem('incubator', 1);
      this.mapState.removeObject(map, o);
      return { ok: true, msg: `Packed up the ${INCUBATOR.name}.` };
    }
    return { ok: false, msg: 'Unknown command.' };
  },

  // ---- mornings ---------------------------------------------------------------------
  /** A free indoor tile, nearest to (x, y). */
  indoorSpot(building, x, y) {
    const m = this.getMap(building);
    const area = m.animalArea || { x: 1, y: 2, w: m.w - 2, h: m.h - 3 };
    let best = null;
    let bestD = 1e9;
    for (let ty = area.y; ty < area.y + area.h; ty++) {
      for (let tx = area.x; tx < area.x + area.w; tx++) {
        const d = Math.abs(tx - x) + Math.abs(ty - y);
        if (d >= bestD || m.isSolid(tx, ty) || this.herd.in(building).some((a) => a.tx === tx && a.ty === ty)) continue;
        best = { tx, ty };
        bestD = d;
      }
    }
    return best || {};
  },

  /** Somebody new, born here. */
  welcome(type, x, y) {
    const a = this.herd.add(type, this.indoorSpot(ANIMALS[type].building, x, y));
    if (a) a.friendship = HOME_BORN_FRIENDSHIP;
    return a;
  },

  /** After the night: births, hatchings, and a word the first time they can go out. → notes */
  pastureMorning() {
    const notes = [];
    const p = this.past();
    const today = this.dayIndex();
    for (const [b, pair] of Object.entries(p.pairs)) {
      if (today < pair.due || !this.isBuilt(b)) continue;
      const ma = this.herd.get(pair.a);
      const pa = this.herd.get(pair.b);
      delete p.pairs[b];
      this.holdPlaces();
      const baby = ma && pa && this.welcome(pair.type, ma.tx, ma.ty);
      if (baby) notes.push(`${ma.name} and ${pa.name} have a little one! Say hello to ${baby.name}. You can pick another name in the ${b}.`);
    }
    if (this.isBuilt('coop')) {
      for (const o of this.mapState.placed.coop || []) {
        if (o.type !== 'incubator') continue;
        const d = (o.data = obj(o.data));
        const row = cleanEgg(d, today);
        if (!row || today < d.due) continue;
        const baby = this.welcome(row.type, o.tx, o.ty + 1);
        if (baby) {
          clearEgg(d);
          notes.push(`A ${row.baby} hatched in the incubator! Say hello to ${baby.name}. You can pick another name in the coop.`);
        } else if (!d.told) {
          d.told = true;
          notes.push(`The ${ITEMS[d.egg].name.toLowerCase()} in your incubator is ready to hatch, but your coop is full. It will wait.`);
        }
      }
    }
    if (!p.told && this.grazingWeather() && this.herd.list.some((a) => this.isBuilt(a.def.building))) {
      p.told = true;
      notes.push('On fair days your animals now go out to graze, 8 am to 5 pm. A day on the grass saves hay. The switch is at their trough.');
    }
    return notes;
  },
};

function outing(tx, ty, since, dir = 'down') {
  return { tx, ty, fromX: tx, fromY: ty, dir, moving: false, eating: false, since };
}

export function installPasture(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(PastureMethods)) W[k] = fn;
  const wrap = (name, make) => {
    const base = W[name];
    W[name] = make(base);
  };
  wrap('farmLifeMinutes', (base) => function farmLifeMinutes(minutes) {
    const r = base.call(this, minutes);
    if (minutes > 0) {
      this.pastureTick();
      this.pastureStep(minutes);
    }
    return r;
  });
  wrap('enter', (base) => function enter(mapId, where) {
    const map = base.call(this, mapId, where);
    this.pastureTick();
    return map;
  });
  wrap('animalsIn', (base) => function animalsIn(mapId) {
    if (mapId === 'farm') return this.animalsOut();
    const out = this.past().out;
    return base.call(this, mapId).filter((a) => !out[a.id]);
  });
  wrap('animalAt', (base) => function animalAt(map, tx, ty) {
    const out = this.past().out;
    if (map.id === 'farm') {
      const hit = Object.entries(out).find(([, o]) => o.tx === tx && o.ty === ty) || Object.entries(out).find(([, o]) => o.moving && o.fromX === tx && o.fromY === ty);
      return hit ? this.herd.get(hit[0]) : null;
    }
    const a = base.call(this, map, tx, ty);
    if (!a || !out[a.id]) return a;
    return this.herd.in(map.id).find((b) => b.tx === tx && b.ty === ty && !out[b.id]) || null;
  });
  wrap('animalInfo', (base) => function animalInfo(id) {
    const i = base.call(this, id);
    if (!i) return i;
    const pair = this.pairOf(id);
    i.status = pair ? `A little one in ${days(Math.max(1, pair.due - this.dayIndex()))}` : this.isGrazing(id) ? 'Out on the grass' : null;
    return i;
  });
  wrap('releaseAnimal', (base) => function releaseAnimal(map, slot, tx, ty) {
    const r = base.call(this, map, slot, tx, ty);
    const b = map.id;
    if (!r.ok && this.herd.held[b] && BUILDINGS[b] && this.herd.in(b).length < BUILDINGS[b].capacity && this.herd.room(b) <= 0
      && ANIMALS[ITEMS[this.inventory.slots[slot]?.id]?.animalCrate]?.building === b) return { ok: false, msg: `The last place in your ${b} is kept for the little one on the way.` };
    return r;
  });
  wrap('farmLifeRender', (base) => function farmLifeRender() {
    base.call(this);
    if (this.map?.id !== 'coop') return;
    for (const o of this.map.objects) {
      if (o.type !== 'incubator') continue;
      o.egg = o.data?.egg || null;
      o.due = !!o.egg && o.data.due - this.dayIndex() <= 1;
    }
  });
  wrap('endDay', (base) => function endDay(opts) {
    this.herd.grazed = this.pastureClose(); // Herd.night reads it: decided by the day that just ended
    const r = base.call(this, opts);
    this.herd.grazed = null;
    const notes = this.pastureMorning();
    if (notes.length && r) r.notes = [...(r.notes || []), ...notes];
    return r;
  });
  wrap('serialize', (base) => function serialize() {
    this.pastureTick(); // in step with the clock, so a save and its reload agree
    const s = base.call(this);
    s.pasture = this.serializePasture();
    return s;
  });
  wrap('load', (base) => function load(state) {
    this._pastureRaw = state?.pasture;
    try {
      return base.call(this, state);
    } finally {
      delete this._pastureRaw;
    }
  });
  wrap('loadFarmLife', (base) => function loadFarmLife(d) {
    base.call(this, d);
    this.loadPasture(this._pastureRaw);
  });
}
