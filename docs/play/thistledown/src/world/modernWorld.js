// Phase 2 modern touches, World section (data/modern.js): Sparrowcell cordless tools with batteries, the Brightline
// pocket phone (weather, contacts with next-morning delivery by Ambrose, texts from friends, the Farm Link app), the
// Valley Co-op charge kiosk, the espresso machine and the mini fridge.
// Installed onto World.prototype by installModern (World.js); existing methods are wrapped, never replaced.
//   world.modern: { charge: {toolId: cells left}, orders: [{ id, qty, day, from }], feeDay, inbox: [{ from, text, day,
//                   read }], sent: ['npc:i'], espressoDay, fridge: chestId|null, lastNight: { kwh, farmKWh, mainsKWh, fee } }
// A tool with no charge entry is full (new tools come charged; old saves have no modern key at all).
import { ITEMS } from '../data/items.js';
import { SHOPS, stockFor } from '../data/shops.js';
import { TARIFF } from '../data/energy.js';
import {
  MODERN_TOOLS, MODERN_TOOL_IDS, CHARGER_KW, KIOSK_PRICE_PER_KWH, KIOSK_MIN_FEE, PHONE, DELIVERY_FEE, CONTACTS,
  ESPRESSO_ENERGY, MIN_TEXT_HEARTS, TEXT_CHANCE, VILLAGER_TEXTS,
} from '../data/modern.js';
import { WEATHER } from '../systems/Weather.js';
import { mulberry32, hashString } from '../core/util.js';

const blankModern = () => ({ charge: {}, orders: [], feeDay: -1, inbox: [], sent: [], espressoDay: -1, fridge: null, lastNight: null });
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const INBOX_MAX = 30;
const named = (id, qty) => `${qty > 1 ? `${qty} ` : ''}${ITEMS[id]?.name || id}`;

const ModernMethods = {
  /** The saved modern state (created on first use). */
  modernState() {
    if (!this.modern) this.modern = blankModern();
    return this.modern;
  },

  // ---- cordless tools ----------------------------------------------------------------------------
  /** Charges left on a cordless tool (full if never used). null for anything else. */
  toolCharge(id) {
    const t = MODERN_TOOLS[id];
    if (!t) return null;
    const c = this.modernState().charge[id];
    return Number.isFinite(c) ? Math.max(0, Math.min(t.cells, c)) : t.cells;
  },

  /** 0..1 battery for the HUD, null for items without a battery. */
  batteryFrac(id) {
    const t = MODERN_TOOLS[id];
    return t ? this.toolCharge(id) / t.cells : null;
  },

  /** The Sparrowcell counter opens once you have owned a gold tool (Marta remembers). */
  modernToolsUnlocked() {
    if (this.flags['modern.tools']) return true;
    const gold = (id) => ITEMS[id]?.category === 'tool' && !ITEMS[id].modern && (ITEMS[id].tier || 0) >= 3;
    const bags = [this.inventory, ...Object.values(this.chests || {})];
    const has = bags.some((inv) => inv?.slots?.some((s) => s && gold(s.id))) || (this.toolOrders || []).some((o) => gold(o.id));
    if (has) this.flags['modern.tools'] = true;
    return has;
  },

  /** Tiles a cordless tool works on, the target tile first. */
  modernAreaTiles(item, tx, ty) {
    const t = MODERN_TOOLS[item?.modern];
    const [dx, dy] = DIRS[this.player.dir] || DIRS.down;
    const [px, py] = [-dy, dx]; // to the side
    const out = [];
    if (t?.area === 'square') {
      for (let a = 0; a < 3; a++) for (const s of [0, -1, 1]) out.push({ x: tx + dx * a + px * s, y: ty + dy * a + py * s });
    } else if (t?.area === 'line') {
      for (let a = 0; a < 3; a++) out.push({ x: tx + dx * a, y: ty + dy * a });
    } else if (t?.area === 'arc') {
      for (const s of [0, -1, 1]) out.push({ x: tx + px * s, y: ty + py * s });
    } else out.push({ x: tx, y: ty });
    return out;
  },

  /**
   * Use a cordless tool (actions.useItem calls this; useOne(item, x, y) runs the ordinary one-tile tool rules).
   * Every tile is worked like a gold tool of the same kind (plus the chainsaw's and drill's extra hits). A charge is
   * spent per tile that changed; player energy (t.energy) once per use, and only if something changed.
   */
  modernToolUse(map, item, tx, ty, useOne) {
    const id = item.modern;
    const t = MODERN_TOOLS[id];
    if (!t) return useOne(item, tx, ty);
    const st = this.modernState();
    let left = this.toolCharge(id);
    if (left <= 0) return { ok: false, flat: true, msg: `The ${t.name}'s battery is flat. It charges overnight at home, or at the Co-op kiosk in the village square.` };
    const cost = Math.max(0, (t.energy || 0) - (this.skillEnergyCut?.(t.base) || 0));
    if (cost && this.player.energy < cost) return { ok: false, msg: "You're too tired. Rest, or eat something." };
    const proxy = { ...item, energy: 0, tier: (item.tier || 0) + (t.bonusHits || 0), modern: undefined };
    const done = [];
    let first = null;
    for (const [i, p] of this.modernAreaTiles(item, tx, ty).entries()) {
      if (left <= 0) break;
      if (!map.inBounds(p.x, p.y)) continue;
      if (i > 0 && t.base === 'watering_can') {
        // the spray only spends water on dry soil (never refills from a puddle further along the line)
        const soil = this.farming.soilAt(map.id, p.x, p.y);
        if (!soil || soil.watered || this.player.water <= 0) continue;
      }
      const r = useOne(proxy, p.x, p.y);
      if (i === 0) {
        first = r;
        if (r.sound === 'refill') return { ...r, msg: `${t.name} filled.` };
        if (!r.ok && r.msg) return r; // empty tank and the like
      }
      if (r.tilled || r.watered || r.harvested || r.broke || r.hit || r.planted) {
        left -= 1;
        done.push({ x: p.x, y: p.y, r });
      }
    }
    if (!done.length) return first || { ok: true, anim: t.base };
    st.charge[id] = left;
    if (cost) this.player.energy = Math.max(0, this.player.energy - cost);
    const main = done[0].x === tx && done[0].y === ty ? done[0].r : { ...(first || {}), ok: true, anim: t.base };
    const rest = done.filter((d) => d.r !== main).map((d) => ({ x: d.x, y: d.y, r: d.r }));
    const msg = left <= 0 ? `The ${t.name}'s battery just ran flat.` : main.msg;
    return { ...main, ok: true, anim: t.base, msg, modernTiles: rest, charge: left, tiles: done.length };
  },

  /** Every cordless tool you own (bag, chests, fridge). */
  ownedModernTools() {
    const out = new Set();
    for (const inv of [this.inventory, ...Object.values(this.chests || {})]) for (const s of inv?.slots || []) if (s && MODERN_TOOLS[s.id]) out.add(s.id);
    return [...out];
  },

  /** kWh to fill these tools' batteries. */
  chargeNeedKWh(ids = MODERN_TOOL_IDS) {
    let kwh = 0;
    for (const id of ids) {
      const t = MODERN_TOOLS[id];
      if (t) kwh += ((t.cells - this.toolCharge(id)) / t.cells) * t.kwh;
    }
    return kwh;
  },

  /** Fill these batteries. Returns the kWh it took. */
  rechargeTools(ids = MODERN_TOOL_IDS) {
    const kwh = this.chargeNeedKWh(ids);
    const st = this.modernState();
    for (const id of ids) delete st.charge[id];
    return kwh;
  },

  /** The Valley Co-op kiosk: top up the tools in your bag. → { tools, kwh, fee } */
  kioskQuote() {
    const tools = this.inventory.slots.filter((s) => s && MODERN_TOOLS[s.id] && this.toolCharge(s.id) < MODERN_TOOLS[s.id].cells).map((s) => s.id);
    const kwh = this.chargeNeedKWh(tools);
    return { tools, kwh, fee: tools.length ? Math.max(KIOSK_MIN_FEE, Math.ceil(kwh * KIOSK_PRICE_PER_KWH)) : 0 };
  },

  kioskCharge() {
    const q = this.kioskQuote();
    if (!q.tools.length) return { ok: false, msg: 'Your cordless tools are already full. (Bring them in your bag to charge them here.)' };
    if (this.money < q.fee) return { ok: false, msg: `A top-up costs ${q.fee}g.` };
    this.money -= q.fee;
    this.rechargeTools(q.tools);
    return { ok: true, fee: q.fee, msg: `Charged: ${q.tools.map((id) => ITEMS[id].name).join(', ')} (${q.fee}g).` };
  },

  // ---- the pocket phone -------------------------------------------------------------------------
  hasPhone() {
    return this.inventory.has(PHONE.id);
  },

  /** Weather app: today and tomorrow always; the weather satellite's forecast when one is up. */
  phoneWeather() {
    const name = (k) => WEATHER[k]?.name || k || 'Unknown';
    const sat = this.forecast?.() || null;
    return {
      today: { key: this.weather.today, name: name(this.weather.today) },
      tomorrow: { key: this.weather.tomorrow, name: name(this.weather.tomorrow) },
      forecast: sat ? sat.map((d) => ({ label: d.label, key: d.weather, name: name(d.weather) })) : null,
    };
  },

  phoneContacts() {
    return CONTACTS.map((c) => ({ id: c.id, name: c.name, who: c.who, hello: c.hello, stock: this.phoneStock(c.id).length }));
  },

  /** What a contact will deliver this season (counter prices). */
  phoneStock(contactId) {
    const c = CONTACTS.find((x) => x.id === contactId);
    if (!c || !SHOPS[c.shop]) return [];
    return stockFor(c.shop, this.clock.seasonKey).filter((e) => ITEMS[e.item] && c.pick(e.item, ITEMS[e.item]));
  },

  /** Today's delivery fee (one per morning parcel). */
  deliveryFeeToday() {
    return this.modernState().feeDay === this.dayIndex() ? 0 : DELIVERY_FEE;
  },

  /** Order by phone: paid now, Ambrose brings it tomorrow morning. → { ok, msg, fee, cost } */
  phoneOrder(contactId, itemId, qty = 1) {
    const c = CONTACTS.find((x) => x.id === contactId);
    const e = this.phoneStock(contactId).find((x) => x.item === itemId);
    if (!c || !e) return { ok: false, reason: 'stock', msg: "They don't deliver that." };
    qty = Math.max(1, Math.min(999, Math.floor(qty) || 1));
    const st = this.modernState();
    const today = this.dayIndex();
    const fee = this.deliveryFeeToday();
    const cost = e.price * qty + fee;
    if (this.money < cost) return { ok: false, reason: 'money', msg: `That comes to ${cost}g${fee ? ` with the ${fee}g delivery` : ''}.` };
    this.money -= cost;
    if (fee) st.feeDay = today;
    const same = st.orders.find((o) => o.id === itemId && o.day === today);
    if (same) same.qty += qty;
    else st.orders.push({ id: itemId, qty, day: today, from: contactId });
    return { ok: true, fee, cost, msg: `${c.who} will send ${named(itemId, qty)} with Ambrose tomorrow morning.${fee ? ` (${fee}g delivery)` : ''}` };
  },

  pendingOrders() {
    return this.modernState().orders.map((o) => ({ ...o, name: ITEMS[o.id]?.name || o.id }));
  },

  phoneInbox() {
    return this.modernState().inbox.slice().reverse().map((m) => ({ ...m, name: this.npcData?.[m.from]?.short || m.from }));
  },

  unreadTexts() {
    return this.modernState().inbox.filter((m) => !m.read).length;
  },

  markTextsRead() {
    for (const m of this.modernState().inbox) m.read = true;
  },

  // ---- furniture uses -----------------------------------------------------------------------------
  espresso() {
    const st = this.modernState();
    if (st.espressoDay === this.dayIndex()) return { ok: false, msg: "You've had your espresso today. Any more and you'd hum." };
    st.espressoDay = this.dayIndex();
    const before = this.player.energy;
    this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + ESPRESSO_ENERGY);
    return { ok: true, msg: `A short, strong espresso. +${this.player.energy - before} energy.` };
  },

  /** The mini fridge shares the kitchen fridge once the house has one, else keeps its own shelf. */
  miniFridgeInventory() {
    const kitchen = this.fridgeInventory?.();
    if (kitchen) return kitchen;
    const st = this.modernState();
    if (!st.fridge || !this.chests[st.fridge]) st.fridge = this.newChest();
    return this.chests[st.fridge];
  },

  // ---- the morning -------------------------------------------------------------------------------
  /** After the night: tools charged, Ambrose's parcel, a text from a friend. Returns note lines. */
  modernMorning(need, night) {
    const st = this.modernState();
    const notes = [];
    // the batteries: farm power covered `farmKWh`, the house mains the rest (paid at the Co-op import price)
    if (need > 1e-6) {
      const farmKWh = Math.max(0, Math.min(need, night?.supplied || 0));
      const mainsKWh = Math.max(0, need - farmKWh);
      const fee = mainsKWh > 1e-6 ? Math.max(1, Math.ceil(mainsKWh * TARIFF.importPrice)) : 0;
      this.money = Math.max(0, this.money - fee);
      this.rechargeTools();
      st.lastNight = { kwh: +need.toFixed(3), farmKWh: +farmKWh.toFixed(3), mainsKWh: +mainsKWh.toFixed(3), fee };
    }
    // the parcel
    const today = this.dayIndex();
    const got = [];
    let waiting = false;
    for (const o of [...st.orders]) {
      if (o.day >= today) continue;
      const left = this.giveItem(o.id, o.qty);
      if (left < o.qty) got.push(named(o.id, o.qty - left));
      if (left > 0) {
        o.qty = left;
        waiting = true;
      } else st.orders.splice(st.orders.indexOf(o), 1);
    }
    if (got.length) notes.push(`Ambrose dropped off your phone order: ${got.join(', ')}.`);
    if (waiting) notes.push('Your bag was full, so Ambrose kept the rest of the parcel. He will try again tomorrow.');
    // a text from a friend
    if (this.hasPhone()) {
      const m = this.rollText(today);
      if (m) {
        st.inbox.push(m);
        if (st.inbox.length > INBOX_MAX) st.inbox.splice(0, st.inbox.length - INBOX_MAX);
        notes.push(`Your phone buzzes: a text from ${this.npcData?.[m.from]?.short || m.from}.`);
      }
    }
    return notes;
  },

  /** Maybe one text today (seeded by the day, no world RNG): a friend's line they haven't sent before. */
  rollText(day) {
    const st = this.modernState();
    const rng = mulberry32(hashString(`${this.seed}:text:${day}`));
    if (rng() >= TEXT_CHANCE) return null;
    const ready = [];
    for (const [npc, lines] of Object.entries(VILLAGER_TEXTS)) {
      if (!this.npcData?.[npc] || this.relationships.hearts(npc) < MIN_TEXT_HEARTS) continue;
      const i = lines.findIndex((_, k) => !st.sent.includes(`${npc}:${k}`));
      if (i >= 0) ready.push([npc, i]);
    }
    if (!ready.length) return null;
    const [npc, i] = ready[Math.floor(rng() * ready.length)];
    st.sent.push(`${npc}:${i}`);
    return { from: npc, text: VILLAGER_TEXTS[npc][i], day, read: false };
  },

  // ---- saves --------------------------------------------------------------------------------------
  serializeModern() {
    return JSON.parse(JSON.stringify(this.modernState()));
  },

  loadModern(d) {
    const m = blankModern();
    if (d && typeof d === 'object') {
      for (const [id, c] of Object.entries(d.charge || {})) if (MODERN_TOOLS[id] && Number.isFinite(c)) m.charge[id] = Math.max(0, Math.min(MODERN_TOOLS[id].cells, c));
      if (Array.isArray(d.orders)) m.orders = d.orders.filter((o) => o && ITEMS[o.id] && Number.isFinite(o.qty) && o.qty > 0 && Number.isFinite(o.day)).map((o) => ({ id: o.id, qty: Math.floor(o.qty), day: o.day, from: String(o.from || '') }));
      if (Number.isFinite(d.feeDay)) m.feeDay = d.feeDay;
      if (Array.isArray(d.inbox)) m.inbox = d.inbox.filter((x) => x && typeof x.text === 'string').slice(-INBOX_MAX).map((x) => ({ from: String(x.from || ''), text: x.text, day: +x.day || 0, read: !!x.read }));
      if (Array.isArray(d.sent)) m.sent = d.sent.filter((s) => typeof s === 'string');
      if (Number.isFinite(d.espressoDay)) m.espressoDay = d.espressoDay;
      if (typeof d.fridge === 'string') m.fridge = d.fridge;
      if (d.lastNight && typeof d.lastNight === 'object') m.lastNight = { ...d.lastNight };
    }
    this.modern = m;
  },
};

/** Install onto World.prototype, wrapping a few existing methods (each wrapper calls the original). */
export function installModern(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(ModernMethods)) W[k] = fn;
  const wrap = (name, make) => {
    const base = W[name];
    W[name] = make(base);
  };
  // Overnight charging: with farm power the chargers are a load on the farm's bus while you sleep (what the farm
  // can't supply, and everything without farm power, comes off the house mains in the morning).
  wrap('stepPower', (base) => function stepPower(minutes, start, opts = {}) {
    const c = this._modernCharge;
    if (!c || !opts?.asleep || c.left <= 1e-6 || !(minutes > 0) || !this.hasPower()) return base.call(this, minutes, start, opts);
    const kw = Math.min(CHARGER_KW, (c.left * 60) / minutes);
    const unmet = this.power.today.unmet || 0;
    const r = base.call(this, minutes, start, { ...opts, robotKW: (opts.robotKW || 0) + kw });
    const kwh = (kw * minutes) / 60;
    const short = Math.min(kwh, Math.max(0, (this.power.today.unmet || 0) - unmet));
    c.left -= kwh;
    c.supplied += kwh - short;
    return r;
  });
  wrap('endDay', (base) => function endDay(opts) {
    const need = this.chargeNeedKWh();
    this._modernCharge = need > 1e-6 && this.hasPower() ? { left: need, supplied: 0 } : null;
    let r;
    let night = null;
    try {
      r = base.call(this, opts);
    } finally {
      night = this._modernCharge;
      this._modernCharge = null;
    }
    const notes = this.modernMorning(need, night);
    if (notes.length && r) r.notes = [...(r.notes || []), ...notes];
    return r;
  });
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.modern = this.serializeModern();
    return s;
  });
  wrap('load', (base) => function load(state) {
    this.loadModern(state?.modern);
    return base.call(this, state);
  });
}
