// Item tooltips, the item detail card, and the on-screen control hint bar.
// P2-E: one item card everywhere (buildItemCard → drawItemDetails / drawItemTooltip): name with quality stars,
// category and sell price, description, energy/health if edible, buff, how it is made / what it goes into, and the
// gift tastes you have learned ("Loved by ..."). The hint bar draws its keys as little key caps.
import { drawText, measure, wrap, fitText, LINE_HEIGHT } from '../gfx/font.js';
import { drawPanel } from './frame.js';
import { P } from '../gfx/palette.js';
import { getItem, sellPrice, QUALITY, CATEGORY_LABELS, ITEMS } from '../data/items.js';
import { keyLabel, DEFAULT_KEYS } from '../core/bindings.js';
import { BUFFS, DISHES } from '../data/cooking.js';
import { RECIPES } from '../data/recipes.js';
import { CRAFTS, ARTISAN_GOODS } from '../data/artisan.js';
import { ARTISAN } from '../data/industry.js';
import { CROPS } from '../data/crops.js';

export const GOOD = P.good;
export const BAD = P.bad;
export const TASTE_COLOR = '#a3405a';

export const formatMoney = (n) => `${Math.floor(n || 0).toLocaleString('en-US')}g`;

/** Quality colours from data are tuned for icons on dark; these darker ones read as text on parchment. */
export function qualityTextColor(q) {
  return P.qualityText[q] || P.text;
}

/** Star colour for a quality tier (1 Fine silver, 2 Prime gold, 3 Heirloom violet). */
export function qualityStarColor(q) {
  return ['#00000000', '#7d8a98', '#c8920f', '#8a5cc4'][q] || P.goldDark;
}

/** "3h", "90m", "1h 30m" from game minutes. */
export function formatMinutes(m) {
  m = Math.max(0, Math.round(m || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

/** Joins names as "A", "A and B", "A, B and C" (more than `max` become "A, B and 2 more"). */
export function joinNames(names, max = 3) {
  const list = names.filter(Boolean);
  if (list.length <= 1) return list[0] || '';
  if (list.length > max) return `${list.slice(0, max - 1).join(', ')} and ${list.length - max + 1} more`;
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

/**
 * Gift tastes for an item that the player has discovered (Relationships known buckets).
 * world: { relationships: { people: { id: { known: { loves, likes, dislikes, hates } } } }, npcData: { id: { name, short } } }.
 * Returns { loves: [names], likes: [names], dislikes: [names], hates: [names] } (empty lists when nothing is known).
 */
export function knownTastes(world, itemId) {
  const out = { loves: [], likes: [], dislikes: [], hates: [] };
  const people = world?.relationships?.people;
  if (!people || !itemId) return out;
  const npcs = world.npcData || {};
  for (const [id, r] of Object.entries(people)) {
    const k = r?.known;
    if (!k) continue;
    for (const b of ['loves', 'likes', 'dislikes', 'hates']) {
      if (Array.isArray(k[b]) && k[b].includes(itemId)) out[b].push(npcs[id]?.short || npcs[id]?.name || id);
    }
  }
  return out;
}

const EXTRA_LABELS = { artisan: 'Artisan good' };

// What an item goes into: built once, lazily (crafting recipes, dishes, crafts and machines).
let USES = null;
function usesOf(id) {
  if (!USES) {
    USES = new Map();
    const add = (item, what) => {
      if (!item) return;
      const l = USES.get(item) || [];
      if (!l.includes(what)) l.push(what);
      USES.set(item, l);
    };
    for (const g of Object.values(ARTISAN_GOODS)) add(g.from, CRAFTS[g.craft]?.name || g.craft);
    for (const a of Object.values(ARTISAN)) add(CROPS[a.from]?.produce || a.from, a.type === 'juice' ? ITEMS.juice_press?.name || 'Juice Press' : ITEMS.dehydrator?.name || 'Dehydrator');
    for (const r of RECIPES) for (const [ing] of r.ingredients || []) add(ing, 'crafting');
    for (const d of Object.values(DISHES)) for (const [ing] of d.ingredients || []) add(ing, 'cooking');
  }
  return USES.get(id) || null;
}

/**
 * Pure content of the item card for a stack. opts: { showPrice = true, tastes: knownTastes() result or null }.
 * → { id, name, title, quality, stars, titleColor, category, price: { each, total, qty } | null, desc,
 *     stats: [{ text, color }], made, uses, tastes: [{ text, color }] }
 */
export function buildItemCard(stack, { showPrice = true, tastes = null } = {}) {
  const it = stack && getItem(stack.id);
  if (!it) return null;
  const quality = Math.max(0, Math.min(3, stack.quality || 0));
  const q = QUALITY[quality] || QUALITY[0];
  const qty = Math.max(1, stack.qty || 1);
  const card = {
    id: stack.id,
    name: it.name,
    title: (quality ? `${q.name} ` : '') + it.name,
    quality,
    stars: quality,
    titleColor: quality ? qualityTextColor(quality) : P.text,
    category: CATEGORY_LABELS[it.category] || EXTRA_LABELS[it.category] || it.category || '',
    price: null,
    desc: it.desc || '',
    stats: [],
    made: null,
    uses: null,
    tastes: [],
  };
  if (showPrice && it.price > 0 && it.category !== 'tool') {
    const each = sellPrice(stack.id, quality, 1);
    card.price = { each, total: each * qty, qty };
  }
  const heal = it.heal ?? (it.edible ? Math.round((it.energy || 0) * 0.4) : 0);
  if (it.edible && it.energy > 0) card.stats.push({ text: `+${it.energy} energy${heal > 0 ? `  +${heal} health` : ''}`, color: P.good });
  else if (it.heal > 0) card.stats.push({ text: `+${it.heal} health`, color: P.good });
  if (it.buff && typeof it.buff === 'object') {
    for (const [k, mins] of Object.entries(it.buff)) {
      const b = BUFFS[k];
      card.stats.push({ text: `${b?.name || k} for ${formatMinutes(mins)}${b?.desc ? `: ${b.desc}` : ''}`, color: '#2f6f86' });
    }
  }
  if (it.category === 'tool') {
    if (it.energy > 0) card.stats.push({ text: `Uses ${it.energy} energy`, color: P.textSoft });
    if (it.capacity) card.stats.push({ text: `Holds ${it.capacity} water`, color: P.textSoft });
  }
  const g = ARTISAN_GOODS[stack.id];
  const a = ARTISAN[stack.id];
  if (g) card.made = `Made in a ${CRAFTS[g.craft]?.name || g.craft} from ${getItem(g.from)?.name || g.from}`;
  else if (a) {
    const from = CROPS[a.from]?.produce || a.from;
    card.made = `Made in a ${a.type === 'juice' ? ITEMS.juice_press?.name || 'Juice Press' : ITEMS.dehydrator?.name || 'Dehydrator'} from ${getItem(from)?.name || from}`;
  } else if (it.dish) card.made = 'Cooked at your stove';
  const uses = usesOf(stack.id);
  if (uses?.length) {
    const parts = uses.filter((u) => u !== 'crafting' && u !== 'cooking');
    if (uses.includes('cooking')) parts.push('cooking');
    if (uses.includes('crafting')) parts.push('crafting');
    card.uses = `Used in: ${parts.join(', ')}`;
  }
  if (tastes) {
    if (tastes.loves?.length) card.tastes.push({ text: `Loved by ${joinNames(tastes.loves)}`, color: TASTE_COLOR });
    if (tastes.likes?.length) card.tastes.push({ text: `Liked by ${joinNames(tastes.likes)}`, color: '#8a5a40' });
    const no = [...(tastes.dislikes || []), ...(tastes.hates || [])];
    if (no.length) card.tastes.push({ text: `Not for ${joinNames(no)}`, color: P.textSoft });
  }
  return card;
}

// Small cache so a card drawn every frame is built (and wrapped) once while the same stack stays in focus.
const CACHE_N = 6;
const cache = [];
function cardFor(stack, showPrice, world) {
  const id = stack?.id;
  const quality = stack?.quality || 0;
  const qty = stack?.qty || 1;
  const stamp = tasteStamp(world);
  for (const c of cache) {
    if (c.id === id && c.quality === quality && c.qty === qty && c.showPrice === showPrice && c.world === world && c.stamp === stamp) return c.card;
  }
  const card = buildItemCard(stack, { showPrice, tastes: world ? knownTastes(world, id) : null });
  cache.unshift({ id, quality, qty, showPrice, world, stamp, card, wraps: new Map() });
  if (cache.length > CACHE_N) cache.length = CACHE_N;
  return card;
}

/** Changes whenever a new taste is learned (cheap: sums the known lists' lengths). */
function tasteStamp(world) {
  const people = world?.relationships?.people;
  if (!people) return 0;
  let n = 0;
  for (const id in people) {
    const k = people[id]?.known;
    if (k) n += (k.loves?.length || 0) + (k.likes?.length || 0) * 31 + (k.dislikes?.length || 0) * 961 + (k.hates?.length || 0) * 29791;
  }
  return n;
}

function wrapCached(card, key, text, w) {
  const entry = cache.find((c) => c.card === card);
  if (!entry) return wrap(text, w);
  const k = `${key}:${w}`;
  let lines = entry.wraps.get(k);
  if (!lines) {
    lines = wrap(text, w).map((l) => fitText(l, w));
    entry.wraps.set(k, lines);
  }
  return lines;
}

/** The world used for learned tastes when a caller does not pass one (the running game's play scene). */
function defaultWorld() {
  return globalThis.__th?.world || null;
}

/** Title + body lines describing a stack (kept for older callers; built from the card). */
export function itemInfo(stack, { showPrice = true } = {}) {
  const c = buildItemCard(stack, { showPrice });
  if (!c) return null;
  const stats = [...c.stats];
  if (c.price) stats.push({ text: c.price.qty > 1 ? `Sells ${formatMoney(c.price.each)} each (${formatMoney(c.price.total)})` : `Sells ${formatMoney(c.price.each)}`, color: P.goldText });
  return { title: c.title, titleColor: c.titleColor, lines: [{ text: c.category, color: P.textSoft }], body: c.desc ? [c.desc] : [], stats };
}

/** Quality stars (★ per tier) ending at right edge `rx`. Returns their width. */
export function drawQualityStars(ctx, q, rx, y) {
  if (!(q > 0)) return 0;
  const col = qualityStarColor(q);
  let x = rx;
  for (let i = 0; i < q; i++) {
    x -= 5;
    drawText(ctx, '\u2605', x + 1, y + 1, { color: P.parchmentDark });
    drawText(ctx, '\u2605', x, y, { color: col });
    x -= 1;
  }
  return rx - x;
}

/**
 * Detail card inside a fixed box (inventory/shop/bin side panels). Returns the y after the last line.
 * opts: { showPrice, maxLines (description lines), world (for learned tastes; defaults to the running game),
 *         maxY (stop before this y) }
 */
export function drawItemDetails(ctx, stack, x, y, w, { showPrice = true, maxLines = 99, world = undefined, maxY = Infinity } = {}) {
  const card = cardFor(stack, showPrice, world === undefined ? defaultWorld() : world);
  if (!card) return y;
  let cy = y;
  const room = (h = LINE_HEIGHT) => cy + h <= maxY;
  // name + quality stars
  const starsW = card.stars ? card.stars * 6 + 2 : 0;
  drawText(ctx, fitText(card.title, w - starsW), x, cy, { color: card.titleColor });
  drawQualityStars(ctx, card.stars, x + w, cy);
  cy += LINE_HEIGHT;
  // category, price on the right
  let priceText = '';
  if (card.price) priceText = card.price.qty > 1 ? `${formatMoney(card.price.each)} ea \u2022 ${formatMoney(card.price.total)}` : `Sells ${formatMoney(card.price.each)}`;
  const pw = priceText ? measure(priceText) : 0;
  const sameRow = !priceText || measure(card.category) + 8 + pw <= w;
  if (room()) {
    drawText(ctx, card.category, x, cy, { color: P.textSoft });
    if (priceText && sameRow) drawText(ctx, priceText, x + w, cy, { color: P.goldText, align: 'right' });
    cy += LINE_HEIGHT;
  }
  if (priceText && !sameRow && room()) {
    drawText(ctx, fitText(priceText, w), x, cy, { color: P.goldText });
    cy += LINE_HEIGHT;
  }
  cy += 2;
  if (card.desc) {
    const lines = wrapCached(card, 'desc', card.desc, w);
    const n = Math.min(lines.length, maxLines);
    for (let i = 0; i < n && room(); i++) {
      const last = i === n - 1 && n < lines.length;
      drawText(ctx, last ? fitText(`${lines[i]}\u2026`, w) : lines[i], x, cy, { color: P.text });
      cy += LINE_HEIGHT;
    }
  }
  const extra = card.stats.length + card.tastes.length + (card.made ? 1 : 0) + (card.uses ? 1 : 0);
  if (extra) cy += 2;
  for (let i = 0; i < card.stats.length; i++) {
    const s = card.stats[i];
    for (const l of wrapCached(card, `s${i}`, s.text, w)) {
      if (!room()) return cy;
      drawText(ctx, l, x, cy, { color: s.color });
      cy += LINE_HEIGHT;
    }
  }
  if (card.made && room()) {
    drawText(ctx, fitText(card.made, w), x, cy, { color: P.textSoft });
    cy += LINE_HEIGHT;
  }
  for (const t of card.tastes) {
    if (!room()) return cy;
    drawText(ctx, fitText(t.text, w), x, cy, { color: t.color });
    cy += LINE_HEIGHT;
  }
  if (card.uses && room()) {
    drawText(ctx, fitText(card.uses, w), x, cy, { color: P.textSoft });
    cy += LINE_HEIGHT;
  }
  return cy;
}

/**
 * Floating tooltip anchored at (ax, ay), kept inside the screen.
 * lines: [{text, color}] or strings. opts.stars: quality stars drawn after the title.
 */
export function drawTooltip(ctx, title, lines, ax, ay, screenW, screenH, { titleColor = P.text, maxW = 150, stars = 0 } = {}) {
  const rows = [];
  if (title) rows.push({ text: title, color: titleColor });
  for (const l of lines) {
    if (!l) continue;
    const o = typeof l === 'string' ? { text: l, color: P.text } : l;
    for (const w of wrap(o.text, maxW)) rows.push({ text: fitText(w, maxW), color: o.color || P.text });
  }
  if (!rows.length) return;
  const starsW = stars ? stars * 6 + 4 : 0;
  let inner = 0;
  for (let i = 0; i < rows.length; i++) inner = Math.max(inner, measure(rows[i].text) + (i === 0 && title ? starsW : 0));
  const w = Math.min(maxW + starsW, inner) + 14;
  const h = rows.length * LINE_HEIGHT + 10;
  let x = Math.round(ax);
  let y = Math.round(ay);
  if (x + w > screenW - 3) x = screenW - 3 - w;
  if (y + h > screenH - 3) y = Math.round(ay) - h - 20;
  x = Math.max(2, x);
  y = Math.max(2, y);
  drawPanel(ctx, x, y, w, h, 'paper');
  rows.forEach((r, i) => drawText(ctx, r.text, x + 7, y + 6 + i * LINE_HEIGHT, { color: r.color }));
  if (title && stars) drawQualityStars(ctx, stars, x + w - 6, y + 6);
  if (title && rows.length > 1) {
    ctx.fillStyle = P.parchmentDark;
    ctx.fillRect(x + 6, y + 5 + LINE_HEIGHT, w - 12, 1);
  }
}

/** Floating tooltip for an item stack (the same card as the side panels). opts: { world } */
export function drawItemTooltip(ctx, stack, ax, ay, screenW, screenH, opts = {}) {
  const card = cardFor(stack, true, opts.world === undefined ? defaultWorld() : opts.world);
  if (!card) return;
  const entry = cache.find((c) => c.card === card);
  let lines = entry?.tooltip;
  if (!lines) {
    lines = [];
    let sub = card.category;
    if (card.price) sub += `   ${card.price.qty > 1 ? `${formatMoney(card.price.each)} ea` : formatMoney(card.price.each)}`;
    lines.push({ text: sub, color: P.textSoft });
    if (card.desc) lines.push({ text: card.desc, color: P.text });
    for (const s of card.stats) lines.push(s);
    if (card.made) lines.push({ text: card.made, color: P.textSoft });
    for (const t of card.tastes) lines.push(t);
    if (entry) entry.tooltip = lines;
  }
  drawTooltip(ctx, card.title, lines, ax, ay, screenW, screenH, { titleColor: card.titleColor, stars: card.stars });
}

const PAD_NAMES = {
  interact: 'A', confirm: 'A', cancel: 'B', use: 'X', inventory: 'Y', hotbarPrev: 'LB', hotbarNext: 'RB',
  map: 'Back', pause: 'Start', run: 'RT', up: 'D-pad', down: 'D-pad', left: 'D-pad', right: 'D-pad',
};

/** Label for the first key (or pad button) bound to an action, following the last-used device. */
export function actionLabel(game, action) {
  if (game.input?.lastDevice === 'gamepad') return PAD_NAMES[action] || action;
  const code = game.settings?.data?.keys?.[action]?.[0] || DEFAULT_KEYS[action]?.[0];
  return code ? keyLabel(code) : action;
}

const CAP_PAD = 4; // key cap: text + 2 px each side
const PART_GAP = 9;
const KEY_GAP = 3;

/** Width of one hint part: key cap + gap + text (pure; used by the layout and tests). */
export function hintPartWidth(key, text) {
  return (key ? measure(key) + CAP_PAD + KEY_GAP : 0) + measure(text);
}

/**
 * Which parts of a hint bar fit in `maxW` (pure). parts: [{ key, text }]. Gaps tighten first, then middle
 * parts are dropped (the first and the last, usually Back, stay). → { parts, gap, width }
 */
export function layoutHints(parts, maxW) {
  const widthOf = (list, gap) => list.reduce((a, p) => a + hintPartWidth(p.key, p.text), 0) + gap * Math.max(0, list.length - 1) + 14;
  let list = parts.slice();
  for (const gap of [PART_GAP, 6, 4]) {
    if (widthOf(list, gap) <= maxW) return { parts: list, gap, width: widthOf(list, gap) };
  }
  while (list.length > 2 && widthOf(list, 4) > maxW) list.splice(list.length - 2, 1);
  return { parts: list, gap: 4, width: widthOf(list, 4) };
}

function drawKeyCap(ctx, key, x, y) {
  const w = measure(key) + CAP_PAD;
  ctx.fillStyle = '#1a1322';
  ctx.fillRect(x, y + 1, w, 10);
  ctx.fillStyle = P.parchment;
  ctx.fillRect(x, y, w, 9);
  ctx.fillStyle = P.parchmentDark;
  ctx.fillRect(x, y + 8, w, 1);
  drawText(ctx, key, x + 2, y + 1, { color: P.text });
  return w;
}

/**
 * Hint bar centred at the bottom of the screen. pairs: [[action, 'text'], ...].
 * Mouse users also get a short 'click' legend when `mouse` is given.
 */
export function drawHintBar(ctx, game, pairs, { y = null, mouse = null } = {}) {
  // M9: an action can be a list (['left', 'right'] -> "A/D")
  const label = (a) => (Array.isArray(a) ? a.map((x) => actionLabel(game, x)).join('/') : actionLabel(game, a));
  const parts = pairs.map(([a, t]) => ({ key: label(a), text: t }));
  if (mouse && game.input?.lastDevice === 'mouse') parts.unshift({ key: '', text: mouse });
  const lay = layoutHints(parts, game.width - 4);
  const x = Math.round((game.width - lay.width) / 2);
  const yy = y ?? game.height - 16;
  drawPanel(ctx, x, yy, lay.width, 14, 'dark');
  let cx = x + 7;
  for (const p of lay.parts) {
    if (p.key) cx += drawKeyCap(ctx, p.key, cx, yy + 2) + KEY_GAP;
    cx += drawText(ctx, p.text, cx, yy + 4, { color: P.parchment }) + lay.gap;
  }
}
