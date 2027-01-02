// Phase 3: families in the barn, eggs in the incubator and what Theo pays for an animal. Pure logic.
// World (world/pastureWorld.js) keeps the pairs and the incubators; these are only the rules.
import { ANIMALS } from '../data/animals.js';
import { FAMILY, INCUBATE, REHOME } from '../data/pasture.js';

/** Can this animal be a parent today? → null, or why not. */
export function parentBlock(a) {
  if (!a || !FAMILY.days[a.type]) return 'Only barn animals can start a family.';
  if (a.baby) return `${a.name} is still growing up.`;
  if (a.hearts < FAMILY.hearts) return `${a.name} needs ${FAMILY.hearts} hearts first. Pet and feed them every day.`;
  return null;
}

/** Everyone who could start a family with `a`, closest friends first. */
export function mates(list, a) {
  return list.filter((b) => b !== a && b.type === a.type && !parentBlock(b)).sort((x, y) => y.friendship - x.friendship);
}

/** A saved pair, checked against the herd. → { a, b, type, due } or null */
export function cleanPair(p, building, list, today) {
  if (!p || typeof p !== 'object') return null;
  const a = list.find((x) => x.id === p.a);
  const b = list.find((x) => x.id === p.b);
  const days = FAMILY.days[a?.type];
  if (!a || !b || a === b || a.type !== b.type || !days || ANIMALS[a.type].building !== building) return null;
  const due = Number.isFinite(p.due) ? Math.min(Math.floor(p.due), today + days) : today + days;
  return { a: a.id, b: b.id, type: a.type, due };
}

/** An incubator's saved data, made safe in place. → its INCUBATE row, or null when it is empty */
export function cleanEgg(d, today) {
  const row = Object.hasOwn(INCUBATE, d.egg) ? INCUBATE[d.egg] : null;
  if (!row) {
    clearEgg(d);
    return null;
  }
  d.q = Number.isInteger(d.q) && d.q >= 0 && d.q <= 3 ? d.q : 0;
  d.due = Number.isFinite(d.due) ? Math.min(Math.floor(d.due), today + row.days) : today + row.days;
  return row;
}

export function clearEgg(d) {
  delete d.egg;
  delete d.q;
  delete d.due;
  delete d.told;
}

/** Gold Theo pays for an animal. */
export function rehomePay(a) {
  return Math.floor(ANIMALS[a.type].price * (a.baby ? REHOME.baby : REHOME.grown));
}
