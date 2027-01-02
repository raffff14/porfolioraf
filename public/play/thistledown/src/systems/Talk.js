// Picks what a villager says: intro, heart events, conditional lines, gift reactions. Pure logic.
import { ITEMS } from '../data/items.js';

/** Does a `when` block match the context? ctx = { hearts, season, weather, weekday, map, minutes, year, flags:Set } */
export function matches(when = {}, ctx) {
  for (const [k, v] of Object.entries(when)) {
    switch (k) {
      case 'hearts': if (ctx.hearts < v) return false; break;
      case 'maxHearts': if (ctx.hearts > v) return false; break;
      case 'season': if (ctx.season !== v) return false; break;
      case 'weather': if (ctx.weather !== v) return false; break;
      case 'weekday': if (ctx.weekday !== v) return false; break;
      case 'map': if (ctx.map !== v) return false; break;
      case 'timeFrom': if (ctx.minutes < v) return false; break;
      case 'timeTo': if (ctx.minutes > v) return false; break;
      case 'flag': if (!ctx.flags?.has(v)) return false; break;
      case 'notFlag': if (ctx.flags?.has(v)) return false; break;
      case 'year': if ((ctx.year || 1) < v) return false; break;
      default: return false; // unknown key never matches
    }
  }
  return true;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

const asLines = (text, emotion) => (Array.isArray(text) ? text : [text]).map((t) => (typeof t === 'string' ? { text: t, emotion } : t));

/**
 * Today's small-talk line for one villager. Most specific matching tier wins (count of `when` keys);
 * among that tier, a per-day choice that avoids yesterday's pick. Returns { index, lines } or null.
 */
export function pickLine(dlg, ctx, { npcId = '', day = 0, lastIndex = -1 } = {}) {
  const all = (dlg?.lines || []).map((l, i) => ({ l, i })).filter(({ l }) => matches(l.when, ctx) && !(l.ask && ctx.flags?.has(askFlag(npcId, l.ask)))); // P2: answered choice lines retire
  if (!all.length) return null;
  const spec = (l) => Object.keys(l.when || {}).length;
  const top = Math.max(...all.map(({ l }) => spec(l)));
  let tier = all.filter(({ l }) => spec(l) === top);
  // Thin tiers (a single specific line) rotate with the next tier down so the same words don't repeat daily
  if (tier.length < 2) tier = all.filter(({ l }) => spec(l) >= top - 1);
  const pool = tier.length > 1 ? tier.filter(({ i }) => i !== lastIndex) : tier;
  const pick = pool[hash(`${npcId}:${day}`) % pool.length];
  const lines = asLines(pick.l.text, pick.l.emotion);
  return { index: pick.i, lines: pick.l.ask ? lines.map((b) => (b.choices ? { ...b, ask: pick.l.ask } : b)) : lines };
}

/** First heart event this villager can show now, or null. */
export function pendingEvent(dlg, { hearts, map, seen }) {
  for (const e of dlg?.events || []) {
    if (hearts >= e.hearts && (!e.map || e.map === map) && !seen(e.id)) return e;
  }
  return null;
}

/** Reaction lines to a gift. */
export function giftReaction(dlg, taste, itemId, { birthday = false, day = 0, npcId = '' } = {}) {
  const g = dlg?.gifts || {};
  const pool = (birthday && g.birthday?.length ? g.birthday : g[taste]) || [];
  const name = ITEMS[itemId]?.name?.toLowerCase() || 'gift';
  const emotion = { loved: 'happy', liked: 'happy', neutral: 'neutral', disliked: 'sad', hated: 'angry' }[taste];
  if (!pool.length) return [{ text: taste === 'loved' ? `Oh! A ${name}. Thank you!` : `A ${name}? Thanks.`, emotion }];
  const pick = pool[hash(`${npcId}:${day}:${itemId}`) % pool.length];
  return asLines(pick, birthday ? 'happy' : emotion).map((l) => ({ ...l, text: l.text.replaceAll('{item}', name) }));
}

// ---- P2: conversation choices -----------------------------------------------------------------
// A box may carry choices: [{ label, points, flag?, neutral?, reply: [boxes] }] (see data/dialogue.js).
// Answering a box with an `ask` id records ask_<npc>_<ask> = 1 + choice index in the world flags.

/** World-flag key that records the answer to a villager's choice line. */
export function askFlag(npcId, ask) {
  return `ask_${npcId}_${ask}`;
}

/** Index of the reply Cancel picks: the one marked neutral, else the smallest change in friendship. */
export function neutralChoice(choices = []) {
  const i = choices.findIndex((c) => c.neutral);
  if (i >= 0) return i;
  let best = 0;
  choices.forEach((c, k) => {
    if (Math.abs(c.points || 0) < Math.abs(choices[best].points || 0)) best = k;
  });
  return best;
}

/**
 * Apply a picked reply. state = { relationships, flags } (the World). Returns { points, reply } where reply
 * is the villager's follow-up boxes. Never throws on odd data: a missing choice applies nothing.
 */
export function applyChoice(state, npcId, box, index) {
  const c = box?.choices?.[index];
  if (!c) return { points: 0, reply: [] };
  const points = Number.isFinite(c.points) ? c.points : 0;
  if (points && npcId && state?.relationships) state.relationships.add(npcId, points);
  if (state?.flags) {
    if (c.flag) state.flags[c.flag] = true;
    if (box.ask && npcId) state.flags[askFlag(npcId, box.ask)] = index + 1;
  }
  return { points, reply: (c.reply || []).map((b) => (typeof b === 'string' ? { text: b } : b)) };
}

/** Heart events for the Villagers tab: [{ id, hearts, seen }] in heart order. */
export function eventLadder(dlg, seen = () => false) {
  return (dlg?.events || []).map((e) => ({ id: e.id, hearts: e.hearts, seen: !!seen(e.id) })).sort((a, b) => a.hearts - b.hearts);
}
