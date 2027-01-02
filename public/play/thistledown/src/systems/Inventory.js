// Slot-based inventory with stacking, quality and held-stack (cursor) semantics. Pure logic.
import { getItem, stackMax, CATEGORIES } from '../data/items.js';

const clampQ = (q) => (Number.isFinite(q) ? Math.min(3, Math.max(0, Math.floor(q))) : 0);

function cleanStack(s) {
  if (!s) return null;
  const id = Array.isArray(s) ? s[0] : s.id;
  const qty = Array.isArray(s) ? s[1] : s.qty;
  const quality = Array.isArray(s) ? s[2] : s.quality;
  if (!getItem(id)) return null;
  const n = Math.min(stackMax(id), Math.floor(Number(qty)));
  if (!(n > 0)) return null;
  return { id, qty: n, quality: clampQ(quality) };
}

export class Inventory {
  constructor(size = 36) {
    this.size = size;
    this.slots = new Array(size).fill(null);
  }

  /** Adds items; returns how many did NOT fit. */
  add(id, qty = 1, quality = 0) {
    if (!getItem(id) || !(qty > 0)) return qty > 0 ? qty : 0;
    quality = clampQ(quality);
    const max = stackMax(id);
    let left = Math.floor(qty);
    for (const s of this.slots) {
      if (left <= 0) break;
      if (s && s.id === id && s.quality === quality && s.qty < max) {
        const n = Math.min(max - s.qty, left);
        s.qty += n;
        left -= n;
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (this.slots[i]) continue;
      const n = Math.min(max, left);
      this.slots[i] = { id, qty: n, quality };
      left -= n;
    }
    return left;
  }

  canAdd(id, qty = 1, quality = 0) {
    if (!getItem(id)) return false;
    quality = clampQ(quality);
    const max = stackMax(id);
    let room = 0;
    for (const s of this.slots) {
      if (!s) room += max;
      else if (s.id === id && s.quality === quality) room += max - s.qty;
      if (room >= qty) return true;
    }
    return room >= qty;
  }

  count(id) {
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.qty;
    return n;
  }

  has(id, qty = 1) {
    return this.count(id) >= qty;
  }

  /** Removes up to qty (lowest quality first); returns the number removed. */
  remove(id, qty = 1) {
    let left = qty;
    for (let q = 0; q <= 3 && left > 0; q++) {
      for (let i = 0; i < this.slots.length && left > 0; i++) {
        const s = this.slots[i];
        if (!s || s.id !== id || s.quality !== q) continue;
        const n = Math.min(s.qty, left);
        s.qty -= n;
        left -= n;
        if (s.qty <= 0) this.slots[i] = null;
      }
    }
    return qty - left;
  }

  removeAt(i, qty) {
    return this.take(i, qty);
  }

  /** Takes qty (default: all) out of slot i and returns it as a stack, or null. */
  take(i, qty) {
    const s = this.slots[i];
    if (!s) return null;
    const n = qty === undefined ? s.qty : Math.min(s.qty, Math.max(0, Math.floor(qty)));
    if (n <= 0) return null;
    s.qty -= n;
    if (s.qty <= 0) this.slots[i] = null;
    return { id: s.id, qty: n, quality: s.quality };
  }

  /**
   * Puts a held stack into slot i. Returns what is left in the hand:
   * empty slot → null (or overflow beyond stack max); same item+quality → merge overflow; different → swapped-out stack.
   */
  put(i, stack) {
    const incoming = cleanStack(stack);
    if (!incoming) return stack || null; // invalid stack stays in the hand
    if (i < 0 || i >= this.slots.length) return incoming;
    const cur = this.slots[i];
    const max = stackMax(incoming.id);
    if (!cur) {
      const extra = Math.max(0, (stack.qty | 0) - max);
      this.slots[i] = incoming;
      return extra > 0 ? { id: incoming.id, qty: extra, quality: incoming.quality } : null;
    }
    if (cur.id === incoming.id && cur.quality === incoming.quality) {
      const n = Math.min(max - cur.qty, incoming.qty);
      cur.qty += n;
      const left = (stack.qty | 0) - n;
      return left > 0 ? { id: incoming.id, qty: left, quality: incoming.quality } : null;
    }
    this.slots[i] = incoming;
    return cur;
  }

  swap(i, j) {
    if (i === j) return;
    const t = this.slots[i];
    this.slots[i] = this.slots[j];
    this.slots[j] = t;
  }

  firstEmpty() {
    return this.slots.indexOf(null);
  }

  /** Merges stacks, then orders by category, name, quality (best first). */
  sort() {
    const totals = new Map();
    for (const s of this.slots) {
      if (!s) continue;
      const k = `${s.id}|${s.quality}`;
      totals.set(k, (totals.get(k) || 0) + s.qty);
    }
    const entries = [...totals.entries()].map(([k, qty]) => {
      const [id, q] = k.split('|');
      return { id, quality: Number(q), qty };
    });
    entries.sort((a, b) => {
      const ia = getItem(a.id);
      const ib = getItem(b.id);
      const ca = CATEGORIES.indexOf(ia.category);
      const cb = CATEGORIES.indexOf(ib.category);
      if (ca !== cb) return ca - cb;
      if (ia.name !== ib.name) return ia.name < ib.name ? -1 : 1;
      return b.quality - a.quality;
    });
    this.slots = new Array(this.size).fill(null);
    let i = 0;
    for (const e of entries) {
      const max = stackMax(e.id);
      let left = e.qty;
      while (left > 0 && i < this.size) {
        const n = Math.min(max, left);
        this.slots[i++] = { id: e.id, qty: n, quality: e.quality };
        left -= n;
      }
    }
  }

  serialize() {
    return this.slots.map((s) => (s ? { id: s.id, qty: s.qty, quality: s.quality } : null));
  }

  static from(data, size = 36) {
    const inv = new Inventory(size);
    if (Array.isArray(data)) {
      for (let i = 0; i < Math.min(size, data.length); i++) inv.slots[i] = cleanStack(data[i]);
    }
    return inv;
  }
}
