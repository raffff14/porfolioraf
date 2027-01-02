// Phase 2: village gossip and the friendship ripple. Reads real World state (flags, story stats, the farm,
// the market, the weather, birthdays) and picks what a villager mentions today. Deterministic per villager
// and day. News is remembered with two numeric flags per topic ("gossip.<key>" = what was seen, "gossip.<key>@"
// = the day it changed), so it needs no new save keys and old saves default safely.
import { hashString } from '../core/util.js';
import { GOSSIP, VOICE, PROJECT_OWNER } from '../data/gossip.js';
import { TIE_KINDS, tiesOf } from '../data/ties.js';
import { PROJECTS, PROJECT_ORDER } from '../data/story.js';
import { FESTIVALS } from '../data/festivals.js';
import { CROPS } from '../data/crops.js';
import { ITEMS } from '../data/items.js';
import { POINTS_PER_HEART } from './Relationships.js';

/** Odds (percent) that today's small talk becomes gossip: with fresh news / with only village chatter. */
export const GOSSIP_ODDS = { news: 60, ties: 25 };
/** Hearts before a villager tells you about their friends and feuds. */
export const TIE_GOSSIP_HEARTS = 1;

const day = (w) => (typeof w.dayIndex === 'function' ? w.dayIndex() : 0);
const short = (w, id) => w.npcData?.[id]?.short || w.npcData?.[id]?.name || id;
const itemName = (id) => ITEMS[id]?.name?.toLowerCase() || id;

/** Record a piece of news: when its signature changes, today becomes its day. Returns its age in days. */
export function noteNews(world, key, sig, today = day(world)) {
  const f = world.flags;
  const k = `gossip.${key}`;
  if (f[k] !== sig || typeof f[`${k}@`] !== 'number') {
    f[k] = sig;
    f[`${k}@`] = today;
  }
  return today - f[`${k}@`];
}

/** The latest finished restoration (highest in Ledger order), or null. */
function latestRestored(world) {
  for (let i = PROJECT_ORDER.length - 1; i >= 0; i--) if (world.flags[`restored.${PROJECT_ORDER[i]}`]) return PROJECT_ORDER[i];
  return null;
}

function lanternsLit(world) {
  let n = 0;
  for (let i = 1; i <= 12; i++) if (world.flags[`lantern.${i}`]) n++;
  return n;
}

/** Today's birthday villager, if any. */
function birthdayToday(world) {
  const c = world.clock;
  for (const [id, n] of Object.entries(world.npcData || {})) if (n.birthday && n.birthday.season === c?.seasonKey && n.birthday.day === c?.day) return id;
  return null;
}

/**
 * Everything worth talking about right now, village-wide: [{ topic, age, vars, subject? }].
 * Also stamps news days (see noteNews), so call it from talk, not from rendering.
 */
export function gossipFacts(world) {
  const out = [];
  const f = world.flags || (world.flags = {});
  const today = day(world);
  const fresh = (topic, age) => age <= (GOSSIP[topic].fresh ?? 0);

  const bday = birthdayToday(world);
  if (bday) {
    const loved = world.npcData[bday]?.gifts?.loves?.[0];
    out.push({ topic: 'birthday', age: 0, subject: bday, vars: { name: short(world, bday), loved: loved ? itemName(loved) : 'something homemade' } });
  }

  // courting (Phase 2 romance: Relationships.stage); the furthest-along partner is the talk of the valley
  const rel = world.relationships;
  const partners = typeof rel?.partners === 'function' ? rel.partners() : [];
  const RANK = { dating: 1, engaged: 2, married: 3 };
  const partner = partners.filter((id) => world.npcData?.[id]).sort((a, b) => RANK[rel.stage(b)] - RANK[rel.stage(a)] || (a < b ? -1 : 1))[0];
  if (partner && RANK[rel.stage(partner)]) {
    const stage = rel.stage(partner);
    const age = noteNews(world, 'romance', hashString(`${partner}:${stage}`), today);
    if (fresh(stage, age)) out.push({ topic: stage, age, subject: partner, vars: { partner: short(world, partner) } });
  }

  const proj = latestRestored(world);
  if (proj) {
    const age = noteNews(world, 'restored', PROJECT_ORDER.indexOf(proj) + 1, today);
    const owner = PROJECT_OWNER[proj];
    if (fresh('restored', age)) out.push({ topic: 'restored', age, subject: owner, vars: { project: PROJECTS[proj].name.replace(/^The /, ''), owner: short(world, owner), place: PROJECTS[proj].place } });
  }

  if (lanternsLit(world) >= 12) {
    const age = noteNews(world, 'lanterns', 12, today);
    if (fresh('lanterns_all', age)) out.push({ topic: 'lanterns_all', age, vars: {} });
  }

  const wins = world.story?.festivalWins || 0;
  if (wins > 0) {
    const age = noteNews(world, 'festwins', wins, today);
    const fest = FESTIVALS[world.story?.fest?.id];
    if (fresh('festival_win', age)) out.push({ topic: 'festival_win', age, vars: { festival: fest?.name || 'festival' } });
  }

  const giants = world.mapState?.placedOfType?.('giant_crop') || [];
  if (giants.length) {
    const g = giants[giants.length - 1];
    const age = noteNews(world, 'giant', hashString(giants.map((x) => `${x.mapId}${x.x},${x.y}`).join(';')), today);
    if (fresh('giant', age)) out.push({ topic: 'giant', age, vars: { crop: (CROPS[g.data?.crop]?.name || 'pumpkin').toLowerCase() } });
  }

  if (f['found.dell']) {
    const age = noteNews(world, 'dell', 1, today);
    if (fresh('dell', age)) out.push({ topic: 'dell', age, vars: {} });
  }
  if (f['visited.wendmouth']) {
    const age = noteNews(world, 'coast', 1, today);
    if (fresh('coast', age)) out.push({ topic: 'coast', age, vars: {} });
  }

  const sold = world.market?.total?.sold || 0;
  if (sold > 0) {
    const age = noteNews(world, 'market', sold, today);
    if (fresh('market', age)) out.push({ topic: 'market', age, vars: {} });
  }

  const w = world.weather;
  if (w?.today === 'storm') out.push({ topic: 'storm', age: 0, vars: {} });
  else if (w?.tomorrow === 'storm') out.push({ topic: 'storm_coming', age: 0, vars: {} });

  // gifts the player gave in the last few days (recorded by rippleGift), newest first
  const gifts = [];
  for (const id of Object.keys(world.npcData || {})) {
    const d = f[`gossip.gift.${id}`];
    if (typeof d === 'number' && today - d <= GOSSIP.gift.fresh) gifts.push({ id, d });
  }
  gifts.sort((a, b) => b.d - a.d || (a.id < b.id ? -1 : 1));
  for (const g of gifts) out.push({ topic: 'gift', age: today - g.d, subject: g.id, vars: { name: short(world, g.id) } });
  return out;
}

const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));

/** The lines one villager could say about one fact (empty if it isn't theirs to say). */
function linesFor(world, npcId, fact) {
  const g = GOSSIP[fact.topic];
  const voice = VOICE[npcId] || 'warm';
  if (fact.subject === npcId && fact.topic !== 'restored') return []; // nobody gossips about themselves
  let pool;
  let emotion = g.emotion;
  if (fact.topic === 'gift') {
    const t = tiesOf(npcId).find((x) => x.other === fact.subject);
    if (!t) return [];
    pool = g[t.kind];
    emotion = t.kind === 'rival' || t.kind === 'grudge' ? 'angry' : 'happy';
  } else if (fact.topic === 'birthday') {
    const close = (world.npcData[npcId]?.family || []).includes(fact.subject) || tiesOf(npcId).some((x) => x.other === fact.subject && (x.kind === 'friend' || x.kind === 'crush'));
    pool = close ? g.close : g[voice] || g.any;
  } else if (fact.topic === 'restored' && fact.subject === npcId) {
    pool = g.owner;
  } else {
    pool = g[npcId] || g[voice] || g.any;
  }
  return (pool || []).map((text) => (emotion ? { text: fill(text, fact.vars), emotion } : { text: fill(text, fact.vars) }));
}

/**
 * Every gossip option for a villager today: [{ topic, weight, lines }]. Tie chatter (what they think of their
 * friends and rivals) is included once you have TIE_GOSSIP_HEARTS hearts with them.
 */
export function gossipOptions(world, npcId, facts = gossipFacts(world)) {
  if (!world.npcData?.[npcId]) return [];
  const out = [];
  for (const fact of facts) {
    const lines = linesFor(world, npcId, fact);
    if (lines.length) out.push({ topic: fact.topic, weight: GOSSIP[fact.topic].weight || 1, news: true, lines });
  }
  if ((world.relationships?.hearts?.(npcId) || 0) >= TIE_GOSSIP_HEARTS) {
    const ties = tiesOf(npcId).filter((t) => world.npcData[t.other]);
    if (ties.length) out.push({ topic: 'ties', weight: 1, news: false, lines: ties.map((t) => (t.kind === 'friend' ? { text: t.says } : { text: t.says, emotion: t.kind === 'crush' ? 'happy' : 'angry' })) });
  }
  return out;
}

/**
 * What a villager gossips about today, as dialogue lines ([{ text, emotion }], one box), or null for an
 * ordinary day. Same answer all day; a different roll each day.
 */
export function gossipLines(world, npcId) {
  const today = day(world);
  const opts = gossipOptions(world, npcId);
  if (!opts.length) return null;
  const roll = hashString(`gossip:${npcId}:${today}`);
  const odds = opts.some((o) => o.news) ? GOSSIP_ODDS.news : GOSSIP_ODDS.ties;
  if (roll % 100 >= odds) return null;
  const total = opts.reduce((a, o) => a + o.weight, 0);
  let r = (roll >>> 7) % total;
  let pick = opts[0];
  for (const o of opts) {
    if (r < o.weight) {
      pick = o;
      break;
    }
    r -= o.weight;
  }
  return [{ ...pick.lines[(roll >>> 13) % pick.lines.length], gossip: pick.topic }];
}

/**
 * Friendship ripple: a loved gift pleases the receiver's friends a little and puts a small frown on their rivals.
 * A frown never costs anyone a whole heart; only villagers you have met react. Also remembers the gift for gossip.
 * Returns [{ id, points }] of what changed.
 */
export function rippleGift(world, receiverId, taste, today = day(world)) {
  if (!world?.relationships || !world.npcData?.[receiverId]) return [];
  if (taste === 'loved' || taste === 'liked') world.flags[`gossip.gift.${receiverId}`] = today;
  if (taste !== 'loved') return [];
  const out = [];
  for (const t of tiesOf(receiverId)) {
    const r = world.relationships.people?.[t.other];
    if (!world.npcData[t.other] || !r?.met) continue;
    let pts = TIE_KINDS[t.kind]?.ripple || 0;
    if (pts < 0) pts = -Math.min(-pts, Math.max(0, r.points % POINTS_PER_HEART)); // never drops below a heart line
    if (!pts) continue;
    world.relationships.add(t.other, pts);
    out.push({ id: t.other, points: pts });
  }
  return out;
}
