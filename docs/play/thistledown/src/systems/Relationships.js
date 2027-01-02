// Friendship with villagers: points, hearts, daily talk, weekly gifts, birthdays, discovered tastes. Pure logic.
import { ITEMS } from '../data/items.js';

export const POINTS_PER_HEART = 250;
export const MAX_HEARTS = 10;
export const MAX_POINTS = POINTS_PER_HEART * MAX_HEARTS;
export const TALK_POINTS = 20;
export const GIFT_POINTS = { loved: 80, liked: 45, neutral: 20, disliked: -20, hated: -40 };
export const BIRTHDAY_MULT = 5;
export const GIFTS_PER_WEEK = 2;
// Phase 2 romance: a marriage candidate's friendship stops at 8 hearts until you court them (data/romance.js).
export const ROMANCE_CAP_HEARTS = 8;
/** Romance stages kept on a candidate's record. Absent = single (old saves load as single). */
export const STAGES = ['dating', 'engaged', 'married'];

const UNGIFTABLE = new Set(['tool', 'seed', 'machine']);
const CATEGORY_DEFAULT = { crop: 'liked', food: 'liked', resource: 'neutral', material: 'neutral', craftable: 'neutral', fertilizer: 'disliked', special: 'neutral' };

export function giftable(itemId) {
  const it = ITEMS[itemId];
  return !!it && !UNGIFTABLE.has(it.category) && !it.story; // M9: story key items (lantern key, tongs) can't be given away - that soft-locked the gate
}

/** 'loved' | 'liked' | 'neutral' | 'disliked' | 'hated' */
export function tasteOf(npc, itemId) {
  const g = npc?.gifts || {};
  if (g.loves?.includes(itemId)) return 'loved';
  if (g.likes?.includes(itemId)) return 'liked';
  if (g.dislikes?.includes(itemId)) return 'disliked';
  if (g.hates?.includes(itemId)) return 'hated';
  return CATEGORY_DEFAULT[ITEMS[itemId]?.category] || 'neutral';
}

const BUCKET = { loved: 'loves', liked: 'likes', disliked: 'dislikes', hated: 'hates' };

function blank() {
  return { points: 0, met: false, talkedDay: -1, gifts: [], birthdayGiftYear: -1, known: { loves: [], likes: [], dislikes: [], hates: [] }, events: [] };
}

export class Relationships {
  constructor(state = {}) {
    this.people = {};
    this.candidates = new Set(); // marriage candidates (set by the World from data/npcs.js `candidate` flags)
    for (const [id, r] of Object.entries(state.people || {})) {
      const b = blank();
      this.people[id] = {
        ...b,
        ...r,
        points: Math.max(-MAX_POINTS, Math.min(MAX_POINTS, Number(r?.points) || 0)),
        gifts: Array.isArray(r?.gifts) ? r.gifts.filter(Number.isFinite) : [],
        known: { ...b.known, ...(r?.known || {}) },
        events: Array.isArray(r?.events) ? r.events : [],
      };
      if (!STAGES.includes(this.people[id].stage)) delete this.people[id].stage; // junk-proof: anything else is single
    }
  }

  // ---- romance (Phase 2) ------------------------------------------------------------------------
  /** Who can be courted. Ids outside this set never have a cap or a stage. */
  setCandidates(ids = []) {
    this.candidates = new Set(ids);
  }

  isCandidate(id) {
    return this.candidates.has(id);
  }

  /** 'single' | 'dating' | 'engaged' | 'married' (non-candidates are always 'single'). */
  stage(id) {
    return (this.isCandidate(id) && this.people[id]?.stage) || 'single';
  }

  setStage(id, stage) {
    const r = this.get(id);
    if (STAGES.includes(stage)) r.stage = stage;
    else delete r.stage;
  }

  /** Candidates at a stage (or any courting stage when omitted). */
  partners(stage = null) {
    return [...this.candidates].filter((id) => (stage ? this.stage(id) === stage : this.stage(id) !== 'single'));
  }

  /** Most hearts this villager can reach right now. */
  capHearts(id) {
    return this.isCandidate(id) && this.stage(id) === 'single' ? ROMANCE_CAP_HEARTS : MAX_HEARTS;
  }

  get(id) {
    if (!this.people[id]) this.people[id] = blank();
    return this.people[id];
  }

  hearts(id) {
    return Math.max(0, Math.min(this.capHearts(id), Math.floor((this.people[id]?.points || 0) / POINTS_PER_HEART)));
  }

  add(id, pts) {
    const r = this.get(id);
    const cap = this.capHearts(id) * POINTS_PER_HEART;
    // a single candidate's points stop at the cap (points an old save already had above it are kept, not raised)
    if (pts > 0 && cap < MAX_POINTS) r.points = Math.max(r.points, Math.min(cap, r.points + pts));
    else r.points = Math.max(-MAX_POINTS, Math.min(MAX_POINTS, r.points + pts));
    return r.points;
  }

  /** Talking: first talk of the day earns points. day = unique day index. Returns { first, intro }. */
  talk(id, day) {
    const r = this.get(id);
    const intro = !r.met;
    r.met = true;
    if (r.talkedDay === day) return { first: false, intro };
    r.talkedDay = day;
    this.add(id, TALK_POINTS);
    return { first: true, intro };
  }

  talkedToday(id, day) {
    return this.people[id]?.talkedDay === day;
  }

  /** Gifts given this week; week = floor((day - 1) / 7) on the unique day index. */
  giftsThisWeek(id, day) {
    const week = Math.floor((day - 1) / 7);
    return (this.people[id]?.gifts || []).filter((d) => Math.floor((d - 1) / 7) === week).length;
  }

  /**
   * Give a gift. ctx = { day, isBirthday, year }. Returns { ok, reason?, taste, points }.
   * reason: 'ungiftable' | 'today' | 'week'
   */
  give(id, npc, itemId, { day, isBirthday = false, year = 1 } = {}) {
    if (!giftable(itemId)) return { ok: false, reason: 'ungiftable' };
    const r = this.get(id);
    if (r.gifts.includes(day) || (isBirthday && r.birthdayGiftYear === year)) return { ok: false, reason: 'today' };
    if (!isBirthday && this.giftsThisWeek(id, day) >= GIFTS_PER_WEEK) return { ok: false, reason: 'week' };
    const taste = tasteOf(npc, itemId);
    const pts = GIFT_POINTS[taste] * (isBirthday ? BIRTHDAY_MULT : 1);
    r.met = true;
    if (isBirthday) r.birthdayGiftYear = year;
    else r.gifts.push(day);
    r.gifts = r.gifts.slice(-14);
    this.add(id, pts);
    const bucket = BUCKET[taste];
    if (bucket && !r.known[bucket].includes(itemId)) r.known[bucket].push(itemId);
    return { ok: true, taste, points: pts };
  }

  sawEvent(id, eventId) {
    return !!this.people[id]?.events.includes(eventId);
  }

  markEvent(id, eventId) {
    const r = this.get(id);
    if (!r.events.includes(eventId)) r.events.push(eventId);
  }

  serialize() {
    return { people: JSON.parse(JSON.stringify(this.people)) };
  }

  static from(obj) {
    return new Relationships(obj || {});
  }
}
