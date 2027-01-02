// Selling (shipping bin) and buying (shops). Pure logic.
import { getItem, sellPrice } from '../data/items.js';

/** Groups shipped stacks by item + quality and prices them. */
/** priceMult(id) → multiplier (M5 skill perks); defaults to 1. */
export function shippingSummary(items = [], priceMult = null) {
  const byKey = new Map();
  for (const s of items) {
    if (!s || !getItem(s.id) || !(s.qty > 0)) continue;
    const quality = s.quality | 0;
    const k = `${s.id}|${quality}`;
    const line = byKey.get(k) || { id: s.id, qty: 0, quality, value: 0 };
    line.qty += s.qty;
    byKey.set(k, line);
  }
  const lines = [...byKey.values()];
  let total = 0;
  for (const l of lines) {
    l.value = Math.round(sellPrice(l.id, l.quality, l.qty) * (priceMult ? priceMult(l.id) : 1));
    total += l.value;
  }
  return { lines, total };
}

/** Buys qty of entry.item at entry.price each. Mutates world.money and inventory only on success. */
export function buy(world, inventory, entry, qty = 1) {
  qty = Math.max(1, Math.floor(qty));
  const cost = entry.price * qty;
  if (world.money < cost) return { ok: false, reason: 'money' };
  if (!inventory.canAdd(entry.item, qty, 0)) return { ok: false, reason: 'space' };
  inventory.add(entry.item, qty, 0);
  world.money -= cost;
  return { ok: true };
}
