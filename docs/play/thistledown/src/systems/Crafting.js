// Crafting against an Inventory. Pure logic.

export function missing(recipe, inventory) {
  const out = [];
  for (const [id, need] of recipe.ingredients) {
    const have = inventory.count(id);
    if (have < need) out.push({ id, have, need });
  }
  return out;
}

export function canCraft(recipe, inventory) {
  return missing(recipe, inventory).length === 0;
}

/**
 * Consumes ingredients and adds the result. Only consumes when the result fits — checked on a dry run,
 * because removing ingredients can free the slot the result needs.
 */
export function craft(recipe, inventory) {
  if (!canCraft(recipe, inventory)) return { ok: false, reason: 'missing' };
  const qty = recipe.qty || 1;
  const trial = inventory.constructor.from(inventory.serialize(), inventory.size);
  for (const [id, need] of recipe.ingredients) trial.remove(id, need);
  if (!trial.canAdd(recipe.result, qty, 0)) return { ok: false, reason: 'space' };
  for (const [id, need] of recipe.ingredients) inventory.remove(id, need);
  inventory.add(recipe.result, qty, 0);
  return { ok: true };
}
