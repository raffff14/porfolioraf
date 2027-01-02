// Phase 2 World section: romance and marriage (data/romance.js). Courting with the Ribbon Posy lifts a candidate's
// 8-heart cap (systems/Relationships.js keeps caps and stages); at 10 hearts, with a farmhouse that has a second room,
// the Twinewire Band is a proposal; the wedding is held on Hollow Green a few days later (festival-style stops from
// world/Npcs.js weddingStops, a dialogue scene when you arrive); then your spouse moves into the farmhouse
// (Npcs.js spouseStops: home mornings, their usual work hours, home evenings, asleep at night), talks from a small
// line table, does the odd morning chore and cools a little if ignored. The marriage never breaks; no divorce.
// Installed onto World.prototype by installRomance (World.js); existing methods are wrapped, never replaced.
//   world.romance: { wedding: { npc, day, done } | null, movedIn: day | -1, jealous: { npc: { other, day } },
//                    talks: n, chore: { day, kind, n, item? } | null }
// Stages live on the relationship records (relationships.people[id].stage), so old saves load as single.
import { ROMANCE, CANDIDATES, SHOP_GATE, STATUS_LABELS, POSY_LINES, POSY_GENERIC, JEALOUS_LINES, PROPOSAL_YES, PROPOSAL_GENERIC,
  REFUSALS, WEDDING_LINES, SPOUSE_LINES, SPOUSE_GENERIC, CHORE_NOTES, MORNING_NOTES } from '../data/romance.js';
import { ITEMS } from '../data/items.js';
import { FURNITURE } from '../data/furniture.js';
import { BUILDINGS as ANIMAL_BUILDINGS } from '../data/animals.js';
import { MARKET } from '../data/market.js';
import { festivalOn } from '../data/festivals.js';
import { OBJECT_TYPES } from './objects.js';
import { T } from './tiles.js';
import { pickCrowd } from './maps/green.js';
import { pickSchedule, spouseStops, weddingStops } from './Npcs.js';
import { pendingEvent } from '../systems/Talk.js';
import { POINTS_PER_HEART } from '../systems/Relationships.js';
import { WEATHER } from '../systems/Weather.js';
import { SEASONS, SEASON_NAMES, WEEKDAYS, DAYS_PER_SEASON } from '../systems/Clock.js';
import { mulberry32, hashString } from '../core/util.js';

const blankRomance = () => ({ wedding: null, movedIn: -1, jealous: {}, talks: 0, chore: null });
const FULL_DAYS = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };

/** Date of a day index (World.dayIndex numbering). */
export function dateOf(idx) {
  const i = Math.max(1, Math.floor(idx)) - 1;
  const year = Math.floor(i / (DAYS_PER_SEASON * 4)) + 1;
  const season = Math.floor((i % (DAYS_PER_SEASON * 4)) / DAYS_PER_SEASON);
  const day = (i % DAYS_PER_SEASON) + 1;
  return { year, season, seasonKey: SEASONS[season], day, weekday: (day - 1) % 7 };
}

/** A wedding can't fall on a festival (any, Lantern Night included) or a market Monday. */
export function weddingDayOk(idx) {
  const d = dateOf(idx);
  return d.weekday !== MARKET.weekday && !festivalOn(d.seasonKey, d.day, { lanterns: 12 });
}

/** First good wedding day on or after idx. */
export function nextWeddingDay(idx) {
  let k = Math.floor(idx);
  while (!weddingDayOk(k)) k += 1;
  return k;
}

export function dateLabelOf(idx, thisYear = null) {
  const d = dateOf(idx);
  return `${FULL_DAYS[WEEKDAYS[d.weekday]]}, ${SEASON_NAMES[d.season]} ${d.day}${thisYear != null && d.year !== thisYear ? `, Year ${d.year}` : ''}`;
}

const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
const sizeOf = (type) => ({ w: OBJECT_TYPES[type]?.fw ?? FURNITURE[type]?.fw ?? 1, h: OBJECT_TYPES[type]?.fh ?? FURNITURE[type]?.fh ?? 1 });

const RomanceMethods = {
  // ---- state ----------------------------------------------------------------------------------
  rom() {
    if (!this.romance) this.romance = blankRomance();
    return this.romance;
  },

  /** Candidate flags from the cast onto the relationships, state checks, shop gate. Cheap; called often. */
  romanceSync() {
    const rel = this.relationships;
    if (!rel?.setCandidates) return;
    const ids = Object.keys(this.npcData || {}).filter((id) => this.npcData[id]?.candidate);
    if (rel.candidates.size !== ids.length || ids.some((id) => !rel.candidates.has(id))) rel.setCandidates(ids);
    const r = this.rom();
    const married = rel.partners('married');
    for (const id of married.slice(1)) rel.setStage(id, 'dating'); // only ever one spouse (junk-proof)
    if (married.length) for (const id of rel.partners('engaged')) rel.setStage(id, 'dating');
    const engaged = rel.partners('engaged');
    for (const id of engaged.slice(1)) rel.setStage(id, 'dating');
    if (r.wedding && !(rel.stage(r.wedding.npc) === 'engaged' || (r.wedding.done && rel.stage(r.wedding.npc) === 'married'))) r.wedding = null;
    const fiance = rel.partners('engaged')[0];
    if (fiance && !r.wedding) r.wedding = { npc: fiance, day: nextWeddingDay(this.dayIndex() + 1), done: false };
    SHOP_GATE.posy = !this.spouseId() && ids.some((id) => rel.stage(id) === 'single' && rel.hearts(id) >= ROMANCE.capHearts);
    SHOP_GATE.keepsake = !this.spouseId() && !fiance && rel.partners('dating').length > 0;
  },

  spouseId() {
    return this.relationships?.partners?.('married')[0] || null;
  },

  fianceId() {
    return this.relationships?.partners?.('engaged')[0] || null;
  },

  romanceStage(id) {
    return this.relationships?.stage?.(id) || 'single';
  },

  romanceName(id) {
    const n = this.npcData?.[id];
    return n?.short || n?.name || id;
  },

  romanceVars(id, extra = {}) {
    const r = this.rom();
    return {
      name: this.profileInfo?.name || 'Farmer',
      partner: this.romanceName(id),
      spouse: this.romanceName(this.spouseId() || this.fianceId() || id),
      date: r.wedding ? dateLabelOf(r.wedding.day, this.clock.year) : '',
      ...extra,
    };
  },

  // ---- courting and proposing -------------------------------------------------------------------
  /** The Ribbon Posy, from the hand. → { ok, msg } | { ok, lines, speaker, portrait } */
  givePosy(id, slot = this.hotbar) {
    this.romanceSync();
    const rel = this.relationships;
    const npc = this.npcData[id];
    const v = this.romanceVars(id);
    const no = (key) => ({ ok: false, msg: fill(REFUSALS[key], v) });
    if (!npc || !rel.isCandidate(id)) return no('notCandidate');
    if (this.spouseId()) return no('married');
    if (this.fianceId()) return no('engagedOther');
    if (rel.stage(id) !== 'single') return no('alreadyCourting');
    if (rel.hearts(id) < ROMANCE.capHearts) return no('notReadyPosy');
    const others = rel.partners('dating');
    this.inventory.removeAt(slot, 1);
    rel.setStage(id, 'dating');
    rel.get(id).met = true;
    const day = this.dayIndex();
    for (const o of others) {
      this.rom().jealous[o] = { other: id, day };
      rel.add(o, ROMANCE.jealousy.points);
    }
    this.flags['romance.dating'] = true;
    this.faceVillager?.(this.npcs.get(id));
    this.game?.bus.emit('romance:dating', { id });
    this.romanceSync();
    const lines = (POSY_LINES[id] || POSY_GENERIC).map((t) => ({ text: fill(t, v), emotion: 'happy' }));
    lines.push({ text: `You and ${v.partner} are courting! (Hearts can now reach ${rel.capHearts(id)}.)`, speaker: '', portrait: null });
    return { ok: true, lines, speaker: v.partner, portrait: npc.look };
  },

  /** The Twinewire Band, from the hand: a proposal. */
  giveKeepsake(id, slot = this.hotbar) {
    this.romanceSync();
    const rel = this.relationships;
    const npc = this.npcData[id];
    const v = this.romanceVars(id);
    const no = (key) => ({ ok: false, msg: fill(REFUSALS[key], v) });
    if (!npc || !rel.isCandidate(id)) return no('notCandidate');
    if (this.spouseId()) return no('married');
    if (rel.stage(id) === 'engaged') return no('alreadyEngaged');
    if (this.fianceId()) return no('engagedOther');
    if (rel.stage(id) !== 'dating') return no('notDating');
    if (rel.hearts(id) < ROMANCE.proposeHearts) return no('notReadyRing');
    if ((this.home?.tier || 0) < ROMANCE.proposeTier) return no('noRoom');
    this.inventory.removeAt(slot, 1);
    rel.setStage(id, 'engaged');
    const day = nextWeddingDay(this.dayIndex() + ROMANCE.weddingDelay);
    this.rom().wedding = { npc: id, day, done: false };
    this.flags['romance.engaged'] = true;
    this.faceVillager?.(this.npcs.get(id));
    this.game?.bus.emit('romance:engaged', { id, day });
    this.romanceSync();
    const vv = this.romanceVars(id);
    const lines = (PROPOSAL_YES[id] || PROPOSAL_GENERIC).map((t) => ({ text: fill(t, vv), emotion: 'happy' }));
    lines.push({ text: `The wedding will be on Hollow Green on ${vv.date}, from ${clock(ROMANCE.wedding.open)}.`, speaker: '', portrait: null });
    return { ok: true, lines, speaker: vv.partner, portrait: npc.look };
  },

  // ---- the wedding ----------------------------------------------------------------------------------
  weddingToday() {
    const w = this.rom().wedding;
    return w && w.day === this.dayIndex() && weddingDayOk(w.day) ? w : null;
  },

  weddingOpen() {
    const w = this.weddingToday();
    const m = this.clock.minutes;
    return w && m >= ROMANCE.wedding.open && m < ROMANCE.wedding.close ? w : null;
  },

  /** Everyone's stops for today's wedding: the officiant and your partner on the plaza, the rest gathered round. */
  weddingPlan() {
    const w = this.weddingToday();
    if (!w) return null;
    const key = `${this.dayIndex()}:${w.npc}:${Object.keys(this.npcData).length}`;
    if (this._weddingPlan?.key === key) return this._weddingPlan.plan;
    const W = ROMANCE.wedding;
    const map = this.getMap(W.map);
    const crowd = pickCrowd(map, map.spawns.north || Object.values(map.spawns)[0], { area: W.crowdArea, center: W.center, exclude: [W.officiantSpot, W.partnerSpot], avoid: [T.DIRT], n: 60 });
    const base = { weekday: WEEKDAYS[this.clock.weekday], season: this.clock.seasonKey, raining: false };
    const stops = {};
    let k = 0;
    for (const id of Object.keys(this.npcData)) {
      const spot = id === w.npc ? W.partnerSpot : id === W.officiant ? W.officiantSpot : crowd[k++];
      const s = weddingStops(pickSchedule(this.npcData[id], base)[0], spot, { map: W.map, open: W.open, close: W.close });
      if (s) stops[id] = s;
    }
    const plan = { id: 'wedding', map: W.map, npc: w.npc, stops };
    this._weddingPlan = { key, plan };
    return plan;
  },

  /** Start the ceremony if you are on the Green while it is on. Returns the lines (or null). */
  weddingCheck() {
    const w = this.weddingOpen();
    if (!w || w.done || this.map?.id !== ROMANCE.wedding.map) return null;
    const rel = this.relationships;
    const v = this.romanceVars(w.npc);
    const npc = this.npcData[w.npc];
    const off = this.npcData[ROMANCE.wedding.officiant];
    const lines = WEDDING_LINES.map((l) => {
      const speaker = l.speaker ? fill(l.speaker, v) : '';
      const portrait = l.speaker === '{partner}' ? npc?.look || null : l.speaker && off && speaker === (off.short || off.name) ? off.look : null;
      return { text: fill(l.text, v), speaker, portrait, emotion: 'happy' };
    });
    w.done = true;
    rel.setStage(w.npc, 'married');
    for (const o of rel.partners('dating')) rel.setStage(o, null); // the others are friends again (points kept)
    this.rom().jealous = {};
    this.flags['romance.married'] = true;
    this.game?.bus.emit('story:dialogue', { lines, speaker: v.partner });
    this.game?.bus.emit('romance:wedding', { id: w.npc });
    this.romanceSync();
    this.checkAchievements?.();
    return lines;
  },

  // ---- married life ---------------------------------------------------------------------------------
  /** Two farmhouse tiles for your spouse (morning, evening): on a floor, reachable from the door, never on or
   * next to the bed's wake-up spot, the way in, a doorway or anything you can use, and off every piece of furniture. */
  spouseSpots() {
    const map = this.getMap('farmhouse');
    const W = map.w;
    const bad = new Uint8Array(W * map.h);
    const mark = (x0, y0, x1, y1) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (map.inBounds(x, y)) bad[y * W + x] = 1;
    };
    const wake = map.spawns?.bed;
    if (wake) mark(wake.x - 1, wake.y - 1, wake.x + 1, wake.y + 1);
    const e = map.spawns?.entrance;
    if (e) mark(e.x - 1, e.y - 2, e.x + 1, e.y + 1);
    for (const wp of map.warps) mark(wp.x - 1, wp.y - 2, wp.x + wp.w, wp.y + wp.h);
    for (const d of map.doorways || []) mark(d.x - 1, d.y - 1, d.x + 1, d.y + 1);
    for (const o of map.objects) {
      const flat = FURNITURE[o.type]?.spot === 'flat' || FURNITURE[o.type]?.spot === 'wall';
      if (!flat) mark(o.tx, o.ty, o.tx + o.fw - 1, o.ty + o.fh - 1);
      if (o.interact || FURNITURE[o.type]?.use) mark(o.tx - 1, o.ty - 1, o.tx + o.fw, o.ty + o.fh); // its approach stays clear
    }
    // reachable from the door
    const start = e || map.spawns?.bed;
    const seen = new Uint8Array(W * map.h);
    const queue = start ? [start.y * W + start.x] : [];
    if (queue.length) seen[queue[0]] = 1;
    for (let qi = 0; qi < queue.length; qi++) {
      const kk = queue[qi];
      const x = kk % W;
      const y = (kk - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!map.inBounds(nx, ny) || map.isSolid(nx, ny) || seen[ny * W + nx]) continue;
        seen[ny * W + nx] = 1;
        queue.push(ny * W + nx);
      }
    }
    const free = [];
    for (const r of map.rooms || [{ x: 0, y: 0, w: map.w, h: map.h }]) {
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (seen[y * W + x] && !bad[y * W + x] && !map.isSolid(x, y)) free.push({ x, y });
    }
    const near = (t) => free.slice().sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y) || a.y - b.y || a.x - b.x)[0];
    const kitchen = (map.rooms || []).find((r) => r.id === 'kitchen');
    const morning = near(kitchen ? { x: kitchen.x + 3, y: kitchen.y + 4 } : { x: 10, y: 7 });
    const evening = near({ x: 5, y: 5 }) || morning;
    if (!morning) { // a farmhouse packed wall to wall: wait on the porch instead (never inside the doorway)
      const farm = this.getMap('farm');
      const d = farm.spawns?.door_farmhouse;
      const porch = d ? { map: 'farm', x: d.x + 1, y: d.y + 1, dir: 'down' } : null;
      return { morning: porch, evening: porch };
    }
    const spot = (t, dir) => ({ map: 'farmhouse', x: t.x, y: t.y, dir });
    return { morning: spot(morning, 'down'), evening: spot(evening === morning ? morning : evening, 'down') };
  },

  /** Today's stops for your spouse (null if there is none, or it isn't their first full day yet). */
  spousePlan(day) {
    const id = this.spouseId();
    const npc = id && this.npcData[id];
    if (!npc) return null;
    const c = CANDIDATES[id] || {};
    const spots = this.spouseSpots();
    if (!spots.morning) return null;
    return spouseStops(pickSchedule(npc, day), { home: spots.morning, evening: spots.evening, work: c.work || null, morningAt: ROMANCE.morningAt, sleepAt: c.sleepAt || ROMANCE.sleepAt });
  },

  /** Wrapped dayInfo: a wedding replaces everyone's day; a spouse lives at the farmhouse (and goes home there
   * after a festival). */
  romanceDay(d) {
    if (!d.festival && this.weddingToday()) {
      const plan = this.weddingPlan();
      d.wedding = plan;
      d.overrides = { ...(d.overrides || {}), ...plan.stops };
      delete d.market; // never a Monday, but just in case: the Green wins
      return d;
    }
    const id = this.spouseId();
    if (!id || this.rom().wedding?.done) return d; // the wedding day itself: everyone goes home from the Green
    if (d.festival?.stops?.[id]) {
      const spots = this.spouseSpots();
      const s = d.festival.stops[id];
      if (spots.morning && s.length >= 2) {
        const at = (p, time) => ({ time, map: p.map, x: p.x, y: p.y, dir: p.dir, offstage: true });
        d.festival.stops[id] = [at(spots.morning, s[0].time), ...s.slice(1, -1), at(spots.evening, s[s.length - 1].time)];
      }
      return d;
    }
    const stops = this.spousePlan(d);
    if (stops) d.overrides = { ...(d.overrides || {}), [id]: stops };
    return d;
  },

  /** Morning (wrapped homeMorning): the wedding diary, moving in, chores, drift and shop news. → notes */
  romanceMorning() {
    this.romanceSync();
    const notes = [];
    const r = this.rom();
    const today = this.dayIndex();
    const w = r.wedding;
    if (w) {
      const v = this.romanceVars(w.npc);
      if (w.done) {
        r.wedding = null;
        r.movedIn = today;
        notes.push(fill(MORNING_NOTES.movedIn, v));
      } else if (w.day < today) {
        w.day = nextWeddingDay(today + 1);
        notes.push(fill(MORNING_NOTES.weddingMissed, this.romanceVars(w.npc)));
      } else if (w.day === today && !weddingDayOk(today)) w.day = nextWeddingDay(today + 1);
      else if (w.day === today) notes.push(fill(MORNING_NOTES.weddingToday, { ...v, open: clock(ROMANCE.wedding.open) }));
    }
    const sp = this.spouseId();
    if (sp && r.movedIn >= 0 && r.movedIn < today) {
      this.spouseDrift(sp, today);
      const n = this.spouseChore(sp, today);
      if (n) notes.push(n);
    }
    if (SHOP_GATE.posy && !this.flags['romance.posyNote']) {
      this.flags['romance.posyNote'] = true;
      notes.push(MORNING_NOTES.posyInStock);
    }
    if (SHOP_GATE.keepsake && !this.flags['romance.keepsakeNote']) {
      this.flags['romance.keepsakeNote'] = true;
      notes.push(MORNING_NOTES.keepsakeInStock);
    }
    return notes;
  },

  /** An ignored spouse cools a little each day (never below drift.floorHearts; the marriage itself never breaks). */
  spouseDrift(id, today = this.dayIndex()) {
    const D = ROMANCE.drift;
    const rec = this.relationships.get(id);
    const last = Math.max(rec.talkedDay ?? -1, this.rom().movedIn - 1);
    if (today - last <= D.graceDays) return 0;
    const floor = D.floorHearts * POINTS_PER_HEART;
    if (rec.points <= floor) return 0;
    const before = rec.points;
    rec.points = Math.max(floor, rec.points - D.points);
    return before - rec.points;
  },

  /** Some mornings your spouse does one small chore (seeded by the day). → note or null */
  spouseChore(id, today = this.dayIndex()) {
    const C = ROMANCE.chores;
    const r = this.rom();
    if (r.chore?.day === today) return null;
    const rng = mulberry32(hashString(`${this.seed}:spouse-chore:${id}:${today}`));
    if (rng() >= C.chance) return null;
    const v = this.romanceVars(id);
    const dry = this.farming.soilIn('farm').filter((e) => e.soil.crop && !e.soil.watered);
    const troughs = Object.keys(ANIMAL_BUILDINGS).filter((b) => this.herd?.in(b).length && (this.herd.hay[b] || 0) < ANIMAL_BUILDINGS[b].capacity * 4);
    const dishes = (CANDIDATES[id]?.dishes || []).filter((d) => ITEMS[d] && this.inventory.canAdd(d, 1));
    const opts = [];
    if (dry.length) opts.push(['water', C.weights.water]);
    if (troughs.length) opts.push(['trough', C.weights.trough]);
    if (dishes.length) opts.push(['dish', C.weights.dish]);
    if (!opts.length) return null;
    let roll = rng() * opts.reduce((a, [, wt]) => a + wt, 0);
    let kind = opts[opts.length - 1][0];
    for (const [k, wt] of opts) {
      roll -= wt;
      if (roll < 0) {
        kind = k;
        break;
      }
    }
    if (kind === 'water') {
      const list = dry.slice().sort((a, b) => a.y - b.y || a.x - b.x).slice(0, C.water);
      for (const e of list) this.farming.water('farm', e.x, e.y);
      r.chore = { day: today, kind, n: list.length };
      return fill(CHORE_NOTES.water, { ...v, n: list.length });
    }
    if (kind === 'trough') {
      const b = troughs[0];
      const n = Math.min(C.hay, ANIMAL_BUILDINGS[b].capacity * 4 - (this.herd.hay[b] || 0));
      this.herd.hay[b] = (this.herd.hay[b] || 0) + n;
      r.chore = { day: today, kind, n, building: b };
      return fill(CHORE_NOTES.trough, { ...v, n, building: ANIMAL_BUILDINGS[b].name.toLowerCase() });
    }
    const item = dishes[Math.floor(rng() * dishes.length)];
    this.inventory.add(item, 1);
    this.noteSeen?.(item);
    r.chore = { day: today, kind, n: 1, item };
    return fill(CHORE_NOTES.dish, { ...v, item: ITEMS[item].name });
  },

  /** Is today's ordinary chat free for a spouse line (no quest talk, festival chatter or heart event waiting)? */
  spouseChatReady(id) {
    if (this.festivalHere?.()) return false;
    if (!this.relationships.people[id]?.met) return false;
    if (this.quests?.talkGoals?.(id, this.questCtx()).length) return false;
    const map = this.npcs.get(id)?.map || this.map?.id;
    return !pendingEvent(this.dialogue?.[id], { hearts: this.relationships.hearts(id), map, seen: (e) => this.relationships.sawEvent(id, e) });
  },

  /** One spouse line for now (time of day, weather), rotating. */
  spouseLine(id) {
    const t = SPOUSE_LINES[id] || SPOUSE_GENERIC;
    const m = this.clock.minutes;
    const rain = !!WEATHER[this.weather?.today]?.waters;
    const pools = [];
    if (rain && t.rain) pools.push(...t.rain);
    if (m < 600 && t.morning) pools.push(...t.morning);
    if (m >= 1080 && t.evening) pools.push(...t.evening);
    pools.push(...(t.any || SPOUSE_GENERIC.any));
    const r = this.rom();
    r.talks = (r.talks || 0) + 1;
    return fill(pools[hashString(`${id}:${this.dayIndex()}:${r.talks}`) % pools.length], this.romanceVars(id));
  },

  /** Social summary rows get the romance fields (Villagers tab). */
  romanceRow(row) {
    const rel = this.relationships;
    const candidate = !!rel.isCandidate?.(row.id);
    const stage = candidate ? rel.stage(row.id) : 'single';
    return { ...row, candidate, stage, status: candidate ? STATUS_LABELS[stage] : null, capHearts: rel.capHearts?.(row.id) ?? row.maxHearts };
  },

  // ---- saves ------------------------------------------------------------------------------------
  serializeRomance() {
    return JSON.parse(JSON.stringify(this.rom()));
  },

  loadRomance(d) {
    const r = blankRomance();
    if (d && typeof d === 'object') {
      const w = d.wedding;
      if (w && typeof w.npc === 'string' && Number.isFinite(w.day)) r.wedding = { npc: w.npc, day: Math.floor(w.day), done: !!w.done };
      if (Number.isFinite(d.movedIn)) r.movedIn = Math.floor(d.movedIn);
      if (d.jealous && typeof d.jealous === 'object') {
        for (const [id, j] of Object.entries(d.jealous)) if (j && typeof j.other === 'string' && Number.isFinite(j.day)) r.jealous[id] = { other: j.other, day: j.day };
      }
      r.talks = Math.max(0, d.talks | 0);
      if (d.chore && Number.isFinite(d.chore.day)) r.chore = { ...d.chore };
    }
    this.romance = r;
  },
};

function clock(m) {
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return `${((h + 11) % 12) + 1}${mm ? `:${String(mm).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** Install onto World.prototype, wrapping a few existing methods (each wrapper calls the original). */
export function installRomance(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(RomanceMethods)) W[k] = fn;
  const wrap = (name, make) => {
    const base = W[name];
    W[name] = make(base);
  };
  wrap('useVillagers', (base) => function useVillagers(npcs, dialogue) {
    const r = base.call(this, npcs, dialogue);
    this.romanceSync();
    return r;
  });
  wrap('planNpcs', (base) => function planNpcs() {
    this.romanceSync(); // load rebuilds the relationships just before planning: flag the candidates first
    return base.call(this);
  });
  wrap('dayInfo', (base) => function dayInfo() {
    return this.romanceDay(base.call(this));
  });
  wrap('homeMorning', (base) => function homeMorning() {
    const notes = base.call(this);
    return [...(notes || []), ...this.romanceMorning()];
  });
  wrap('festivalTick', (base) => function festivalTick() {
    base.call(this);
    this.romanceSync();
    this.weddingCheck();
  });
  wrap('storyEnter', (base) => function storyEnter(map) {
    base.call(this, map);
    if (this.romance && !this._romanceLoading) this.weddingCheck(); // after a load the next ten-minute tick starts it
  });
  wrap('giveGift', (base) => function giveGift(id, slot = this.hotbar) {
    const kind = ITEMS[this.inventory.slots[slot]?.id]?.romance;
    if (kind === 'posy') return this.givePosy(id, slot);
    if (kind === 'keepsake') return this.giveKeepsake(id, slot);
    const r = base.call(this, id, slot);
    if (r?.ok) this.romanceSync();
    return r;
  });
  wrap('talkTo', (base) => function talkTo(id) {
    const rel = this.relationships;
    if (rel.stage?.(id) === 'married' && this.spouseChatReady(id)) {
      const npc = this.npcData[id];
      rel.talk(id, this.dayIndex());
      this.faceVillager(this.npcs.get(id));
      const lines = [{ text: this.spouseLine(id), emotion: 'happy' }];
      if (this.isBirthday(id)) lines.unshift({ text: "It's my birthday today. I know you know. I'm just saying it.", emotion: 'happy' });
      return { speaker: npc?.short || npc?.name || id, portrait: npc?.look || null, lines, event: null, intro: false };
    }
    const out = base.call(this, id);
    const j = this.rom().jealous[id];
    if (j) {
      const fresh = this.dayIndex() - j.day <= ROMANCE.jealousy.days && rel.stage?.(id) !== 'single';
      if (!fresh) delete this.rom().jealous[id];
      else if (out?.lines && !out.event && !out.intro) { // heart events and introductions go first; it keeps
        delete this.rom().jealous[id];
        const say = (JEALOUS_LINES[id] || ['I heard about {other}.']).map((t) => ({ text: fill(t, { other: this.romanceName(j.other) }), emotion: 'sad' }));
        out.lines = [...say, ...out.lines];
      }
    }
    this.romanceSync();
    return out;
  });
  wrap('socialSummary', (base) => function socialSummary() {
    return base.call(this).map((row) => this.romanceRow(row));
  });
  wrap('partnerChoices', (base) => function partnerChoices() {
    const order = { married: 0, engaged: 1, dating: 2 };
    const rank = (id) => order[this.romanceStage(id)] ?? 3;
    return base.call(this).map((p, i) => ({ p, i })).sort((a, b) => rank(a.p.id) - rank(b.p.id) || a.i - b.i).map((o) => o.p);
  });
  wrap('choosePartner', (base) => function choosePartner(id) {
    const r = base.call(this, id);
    if (r?.ok && this.romanceStage(id) !== 'single') r.lines = [...r.lines, `${this.romanceName(id)} takes your hand on the way back, as if it were the most natural thing in the valley.`];
    return r;
  });
  wrap('canPlaceFurniture', (base) => function canPlaceFurniture(type, x, y, variant = 0, ignore = null) {
    const r = base.call(this, type, x, y, variant, ignore);
    if (!r.ok || this.map?.id !== 'farmhouse' || FURNITURE[type]?.spot === 'flat' || FURNITURE[type]?.spot === 'wall') return r;
    const { w, h } = sizeOf(type);
    const who = this.npcs.on('farmhouse').find((v) => v.tile.x >= x && v.tile.x < x + w && v.tile.y >= y && v.tile.y < y + h);
    return who ? { ok: false, msg: `${who.name} is standing there.` } : r;
  });
  for (const name of ['placeFurniture', 'moveFurniture', 'pickUpFurniture']) {
    wrap(name, (base) => function furnitureChanged(...a) {
      const r = base.apply(this, a);
      if (this.map?.id === 'farmhouse' && this.spouseId()) this.planNpcs(); // find your spouse a clear spot again
      return r;
    });
  }
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.romance = this.serializeRomance();
    return s;
  });
  wrap('load', (base) => function load(state) {
    this.loadRomance(state?.romance);
    this._romanceLoading = true;
    try {
      return base.call(this, state);
    } finally {
      this._romanceLoading = false;
    }
  });
}
