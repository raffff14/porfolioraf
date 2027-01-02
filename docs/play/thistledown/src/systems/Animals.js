// M4 animals: your herd, daily care (hay, petting), growth, products and friendship. Pure logic.
// Positions are interior tiles; World turns them into pixels and moves them around their building.
import { ANIMALS, BUILDINGS, FRIENDSHIP, productQuality } from '../data/animals.js';

const NAMES = ['Clover', 'Bramble', 'Pepper', 'Maple', 'Biscuit', 'Hazel', 'Juniper', 'Thistle', 'Button', 'Fern', 'Moss', 'Dot', 'Willow', 'Pip', 'Barley', 'Nutmeg'];

export class Animal {
  constructor(s) {
    this.id = s.id;
    this.type = s.type;
    this.name = s.name;
    this.age = s.age || 0; // days on the farm
    this.friendship = Math.max(0, Math.min(FRIENDSHIP.max, s.friendship ?? 100));
    this.fedToday = !!s.fedToday;
    this.pettedToday = !!s.pettedToday;
    this.sinceProduct = s.sinceProduct || 0;
    this.ready = !!s.ready; // a milk/wool product waiting for the pail or shears
    this.tx = s.tx ?? 2;
    this.ty = s.ty ?? 4;
    this.dir = s.dir || 'down';
    this.moving = false;
    this.mood = null;
    this.moodUntil = 0;
  }

  get def() {
    return ANIMALS[this.type];
  }

  get baby() {
    return this.age < this.def.grow;
  }

  get hearts() {
    return Math.floor((this.friendship / FRIENDSHIP.max) * 5);
  }

  serialize() {
    const { id, type, name, age, friendship, fedToday, pettedToday, sinceProduct, ready, tx, ty, dir } = this;
    return { id, type, name, age, friendship, fedToday, pettedToday, sinceProduct, ready, tx, ty, dir };
  }
}

export class Herd {
  constructor() {
    this.list = [];
    this.nextId = 1;
    this.hay = { coop: 0, barn: 0 }; // hay in each building's trough
    this.eggs = []; // [{ id, qty, quality }]
    this.held = {}; // building -> places kept for a little one on the way (set by world/pastureWorld.js)
    this.grazed = null; // Set of ids that ate grass today, for the next night() (set by World.endDay)
  }

  in(building) {
    return this.list.filter((a) => a.def.building === building);
  }

  get(id) {
    return this.list.find((a) => a.id === id) || null;
  }

  room(building) {
    return BUILDINGS[building].capacity - this.in(building).length - (this.held[building] || 0);
  }

  add(type, at = {}) {
    const def = ANIMALS[type];
    if (!def || this.room(def.building) <= 0) return null;
    const used = new Set(this.list.map((a) => a.name));
    const name = NAMES.find((n) => !used.has(n)) || `${def.name} ${this.nextId}`;
    const a = new Animal({ id: `animal${this.nextId++}`, type, name, tx: at.tx, ty: at.ty });
    this.list.push(a);
    return a;
  }

  remove(id) {
    this.list = this.list.filter((a) => a.id !== id);
  }

  pet(a, now = 0) {
    if (a.pettedToday) return false;
    a.pettedToday = true;
    a.friendship = Math.min(FRIENDSHIP.max, a.friendship + FRIENDSHIP.pet);
    a.mood = 'happy';
    a.moodUntil = now + 3;
    return true;
  }

  /** Collect a tool product (milk with the pail, wool with the shears). Returns the stack or null. */
  collect(a, tool) {
    if (!a.ready || a.def.tool !== tool) return null;
    a.ready = false;
    return { id: a.def.produce, qty: 1, quality: productQuality(a.friendship) };
  }

  /**
   * Overnight. Each animal eats one hay from its trough unless it grazed (or goes hungry), friendship moves, it grows,
   * and adults make their product: eggs go into the nest boxes, milk and wool wait for a tool.
   * `built(building)` says whether that building exists. Returns a summary.
   */
  night(built = () => true) {
    const out = { hungry: [], products: 0 };
    for (const a of this.list) {
      const b = a.def.building;
      if (!built(b)) continue;
      const grass = !!this.grazed?.has(a.id);
      const fed = grass || this.hay[b] > 0;
      if (fed && !grass) this.hay[b] -= 1;
      a.fedToday = fed;
      a.friendship += fed ? FRIENDSHIP.fed : FRIENDSHIP.hungry;
      if (grass) a.friendship += FRIENDSHIP.grazed;
      if (!a.pettedToday) a.friendship += FRIENDSHIP.ignored;
      a.friendship = Math.max(0, Math.min(FRIENDSHIP.max, a.friendship));
      if (!fed) out.hungry.push(a);
      a.age += 1;
      if (!a.baby && fed) {
        a.sinceProduct += 1;
        if (a.sinceProduct >= a.def.every) {
          a.sinceProduct = 0;
          const q = productQuality(a.friendship);
          if (!a.def.tool) {
            const same = this.eggs.find((e) => e.id === a.def.produce && e.quality === q);
            if (same) same.qty += 1;
            else this.eggs.push({ id: a.def.produce, qty: 1, quality: q });
            out.products += 1;
          } else if (!a.ready) {
            a.ready = true;
            out.products += 1;
          }
        }
      }
      a.pettedToday = false;
    }
    return out;
  }

  /** One random step per call for animals in a building. walk(x, y) says if a tile is free. */
  wander(building, rng, walk) {
    for (const a of this.in(building)) {
      a.moving = false;
      if (rng() < 0.6) continue;
      const dirs = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
      const [dir, dx, dy] = dirs[Math.floor(rng() * 4)];
      a.dir = dir;
      if (walk(a.tx + dx, a.ty + dy) && !this.list.some((b) => b !== a && b.tx === a.tx + dx && b.ty === a.ty + dy)) {
        a.tx += dx;
        a.ty += dy;
        a.moving = true;
      }
    }
  }

  serialize() {
    return { list: this.list.map((a) => a.serialize()), nextId: this.nextId, hay: { ...this.hay }, eggs: this.eggs.map((e) => ({ ...e })) };
  }

  static from(data) {
    const h = new Herd();
    if (!data || typeof data !== 'object') return h;
    h.list = (data.list || []).filter((a) => a && ANIMALS[a.type]).map((a) => new Animal(a));
    h.nextId = Math.max(+data.nextId || 1, h.list.length + 1);
    h.hay = { coop: Math.max(0, +data.hay?.coop || 0), barn: Math.max(0, +data.hay?.barn || 0) };
    h.eggs = (data.eggs || []).filter((e) => e && e.id && e.qty > 0).map((e) => ({ id: e.id, qty: e.qty, quality: e.quality || 0 }));
    return h;
  }
}
