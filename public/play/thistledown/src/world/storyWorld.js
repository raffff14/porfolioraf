// M6 World section: the Twelve Lanterns story, the Restoration Ledger, festivals and notice-board requests.
// Installed onto World.prototype (World.js calls installStory). Every method reads/writes World state only.
// Lantern lore stays a village mystery: nothing here touches technology or the mines.
import { Ledger, needMatches } from '../systems/Restoration.js';
import { PROJECTS, JOURNAL_PAGES, LANTERN_LOOK, STORY_OBJECTS, GATE, LEDGER_INTRO, lanternNote } from '../data/story.js';
import { FESTIVALS, FESTIVAL_LINES, FROSTFALL_GIFTS, MINIGAME_PRIZES, MINIGAME_COST, PLACE_PRIZES, TALK_POINTS, PARTNER_POINTS, festivalOn } from '../data/festivals.js';
import { themeOf, THEMES } from '../data/festivalYears.js'; // Phase 4: yearly themes
import { QUESTS, REQUEST_POSTERS, REQUEST_LINES, WEEKLY_GOALS, SEASON_GOALS } from '../data/quests.js';
import { ITEMS } from '../data/items.js';
import { CROPS } from '../data/crops.js';
import { FISH } from '../data/fish.js';
import { FORAGE } from '../data/animals.js';
import { scoreDisplay, scoreTable, scoreDish, scoreAnimal, derbyScore, rivalScore, placings, entrable, seasonsOf, scoreTwist, fitsTwist, fishTwist } from '../systems/Festivals.js';
import { pickSchedule, withVisit } from './Npcs.js';
import { WEEKDAYS } from '../systems/Clock.js';
import { WEATHER } from '../systems/Weather.js';
import { mulberry32, hashString } from '../core/util.js';

const FLAG_MAPS = ['village', 'hearthwood', 'farm', 'ridge', 'green', 'rise', 'lodge'];
const PAGES = [1, 2, 3, 4, 5, 6];

const StoryMethods = {
  // ---- state ----------------------------------------------------------------------------------
  resetStory() {
    this.restoration = new Ledger();
    this.story = { harvested: 0, foraged: 0, shippedGold: 0, giftsGiven: 0, festivalWins: 0, forageKinds: [], secret: null, fest: null };
  },

  serializeStory() {
    return { ledger: this.restoration.serialize(), ...JSON.parse(JSON.stringify(this.story)) };
  },

  loadStory(d) {
    this.resetStory();
    if (!d || typeof d !== 'object') return;
    this.restoration = Ledger.from(d.ledger);
    for (const k of ['harvested', 'foraged', 'shippedGold', 'giftsGiven', 'festivalWins']) this.story[k] = Math.max(0, +d[k] || 0);
    this.story.forageKinds = Array.isArray(d.forageKinds) ? d.forageKinds.filter((id) => FORAGE[id]) : [];
    if (d.secret && this.npcData[d.secret.npc]) this.story.secret = { year: +d.secret.year || 1, npc: d.secret.npc };
    if (d.fest && FESTIVALS[d.fest.id]) this.story.fest = d.fest;
  },

  // ---- lanterns and flagged maps ----------------------------------------------------------------
  lanternsLit() {
    let n = 0;
    for (let i = 1; i <= 12; i++) if (this.flags[`lantern.${i}`]) n++;
    return n;
  },

  /** Argument for maps that change with today's festival (green, rise, dell). A themed fair on the Green is 'id@theme'. */
  mapArg(id) {
    if (!FESTIVAL_MAPS.includes(id)) return undefined;
    const f = this.festivalToday();
    if (!f || this.festivalMapId(f.id) !== id) return null;
    return id === 'green' && f.theme ? `${f.id}@${f.theme.id}` : f.id;
  },

  /** Drop objects whose flag says they don't exist yet (or any more). */
  applyMapFlags(map) {
    const before = map.objects.length;
    map.objects = map.objects.filter((o) => (!o.flagOn || this.flags[o.flagOn]) && (!o.flagOff || !this.flags[o.flagOff]));
    return before !== map.objects.length;
  },

  storyDecorate(map) {
    for (const o of map.objects) {
      if (o.type === 'lantern_post' || o.type === 'great_lantern') {
        o.lit = !!this.flags[`lantern.${o.data?.lantern}`];
        if (!o.interact) o.interact = { kind: 'lantern', label: 'Look' };
      }
      if (o.type === 'wall_hook') o.empty = !!this.flags['story.tongs'];
      if (map.id === 'village' && o.type === 'fountain') o.interact = { kind: 'story', id: 'fountain', label: 'Look' };
    }
  },

  /** Rebuild cached maps after flags changed (the current map is rebuilt in place). */
  refreshMaps() {
    for (const id of [...this.maps.keys()]) {
      if (id === 'mine' || !(FLAG_MAPS.includes(id))) continue;
      this.maps.delete(id);
      if (this.map?.id === id) {
        const m = this.getMap(id);
        this.map = m;
        this.game?.bus.emit('map:rebuilt', { map: m });
      }
    }
  },

  // ---- quests: offers, stats, talk --------------------------------------------------------------
  storyOffer(cond) {
    if (cond.includes('&')) return cond.split('&').every((c) => this.questOffer(c));
    if (cond === 'start') return true;
    if (cond.startsWith('day:')) return this.dayIndex() >= +cond.slice(4);
    if (cond.startsWith('lanterns:')) return this.lanternsLit() >= +cond.slice(9);
    if (cond === 'flag:page.any') return PAGES.some((n) => this.flags[`page.${n}`]);
    if (cond.startsWith('flag:')) return !!this.flags[cond.slice(5)];
    if (cond.startsWith('season:')) return this.clock.seasonKey === cond.slice(7);
    return undefined;
  },

  storyStat(name) {
    switch (name) {
      case 'lanterns': return this.lanternsLit();
      case 'pages': return PAGES.filter((n) => this.flags[`page.${n}`]).length;
      case 'fishSpecies': return Object.values(this.fishRecord).filter((r) => r.caught > 0).length;
      case 'forageKinds': return this.story.forageKinds.length;
      case 'harvested': case 'foraged': case 'shippedGold': case 'giftsGiven': case 'festivalWins': return this.story[name];
      case 'friends4': return Object.keys(this.npcData).filter((id) => this.relationships.hearts?.(id) >= 4).length;
      default: return 0;
    }
  },

  /** Count items toward a goal or a need (`item`, or a NEED_TAGS / INGREDIENT tag in `tag`). */
  countFor(need) {
    let n = 0;
    for (const st of this.inventory.slots) if (st && needMatches(need, st.id)) n += st.qty;
    return n;
  },

  /** Remove up to `max` items matching `need` (lowest quality first). Returns how many. */
  takeFor(need, max) {
    let left = max;
    const order = this.inventory.slots.map((st, i) => ({ st, i })).filter((e) => e.st && needMatches(need, e.st.id)).sort((a, b) => (a.st.quality || 0) - (b.st.quality || 0));
    for (const { st, i } of order) {
      if (left <= 0) break;
      const k = Math.min(st.qty, left);
      this.inventory.removeAt(i, k);
      left -= k;
    }
    return max - left;
  },

  /** Quest offers that may appear mid-day (hidden quests found by doing something). */
  storyOffersNow() {
    const ids = this.quests.offers(this.questCtx(), this.dayIndex(), (q) => q.hidden || !q.letter);
    for (const id of ids) this.game?.bus.emit('quest:new', { id, title: this.quests.def(id).title, hidden: !!this.quests.def(id).hidden });
    return ids;
  },

  /** Quest talk objectives (and festival chatter) replace a villager's usual chat. */
  storyTalk(id) {
    const npc = this.npcData[id];
    const speaker = npc?.short || npc?.name || id;
    const portrait = npc?.look || null;
    const tg = this.quests.talkGoals(id, this.questCtx())[0];
    // M9: a story key handed over with a full bag was lost for good (giveItem overflow) - ask for room first
    const key = tg && (this.quests.def(tg.id)?.reward?.items || []).find(([it, n]) => ITEMS[it]?.story && !this.inventory.canAdd(it, n));
    if (key) return { speaker, portrait, lines: [{ text: `I have something for you - make room in your bag for the ${ITEMS[key[0]].name} first.` }], event: null, intro: false };
    if (tg) {
      this.quests.mark(tg.id, tg.index);
      const lines = (tg.goal.lines || [{ text: '...' }]).map((l) => (typeof l === 'string' ? { text: l } : l));
      for (const qid of this.checkQuests()) {
        const q = this.quests.def(qid);
        if (q?.done) lines.push({ text: q.done });
      }
      return { speaker, portrait, lines, event: null, intro: false };
    }
    const f = this.festivalHere();
    if (f) {
      const v = this.npcs.get(id);
      if (v && v.map === this.map.id) {
        const fest = this.festState();
        const L = FESTIVAL_LINES[f.id] || {};
        const any = L.any || ['What a day.'];
        const text = f.theme?.lines?.[id] || L[id] || any[hashString(`${id}:${this.dayIndex()}`) % any.length];
        if (!fest.talked.includes(id)) {
          fest.talked.push(id);
          this.relationships.add(id, f.talk ?? TALK_POINTS);
        }
        const lines = [{ text }];
        if (f.id === 'frostfall' && this.story.secret?.npc === id && !fest.gifted) lines.push({ text: '(Your secret friend! Give them a gift today.)' });
        return { speaker, portrait, lines, event: null, intro: false };
      }
    }
    return null;
  },

  storyGift(id, itemId, points) {
    this.story.giftsGiven += 1;
    const f = this.festivalHere();
    if (f?.id === 'frostfall' && this.story.secret?.npc === id) {
      const fest = this.festState();
      if (!fest.gifted) {
        fest.gifted = true;
        this.relationships.add(id, Math.max(40, points || 0));
        const rng = mulberry32(hashString(`${this.seed}:frost:${this.clock.year}`));
        const present = FROSTFALL_GIFTS[Math.floor(rng() * FROSTFALL_GIFTS.length)];
        this.giveItem(present, 1);
        const fits = fitsTwist(itemId, f.theme?.twist); // Phase 4: this year's sort of present
        if (fits) this.relationships.add(id, f.theme.twist.points);
        return `${fits ? `It is ${f.theme.twist.want}, just what this year is about. ` : ''}Your secret friend gives you something back: a ${ITEMS[present]?.name || present}!`;
      }
    }
    return null;
  },

  noteHarvest(n = 1) {
    this.story.harvested += n;
  },

  noteForage(id) {
    this.story.foraged += 1;
    if (!this.story.forageKinds.includes(id)) this.story.forageKinds.push(id);
  },

  // ---- restoration ledger ----------------------------------------------------------------------
  ledgerCtx() {
    return { lanterns: this.lanternsLit(), flag: (f) => !!this.flags[f] };
  },

  restorationList() {
    this.flags['ledger.read'] = true;
    for (const id of Object.keys(PROJECTS)) this.restoration.recheck(id, (k) => this.inventory.has(k));
    return this.restoration.list(this.ledgerCtx(), (need) => this.countFor(need));
  },

  ledgerIntro() {
    return LEDGER_INTRO;
  },

  donate(id, index) {
    const r = this.restoration.donate(id, index, this.ledgerCtx(), (need, max) => this.takeFor(need, max), (k) => this.inventory.has(k));
    if (r.ok) this.checkQuests();
    return r;
  },

  /** Overnight: finished works, relit lanterns, expired and new requests, festival notices. */
  storyMorning() {
    const notes = [];
    const built = this.restoration.morning();
    for (const id of built) {
      const p = PROJECTS[id];
      this.flags[`restored.${id}`] = true;
      this.flags[`lantern.${p.lantern}`] = true;
      notes.push(p.done, lanternNote(p.lantern));
    }
    if (built.length) this.refreshMaps();
    else for (const id of ['green', 'rise']) if (this.map?.id !== id) this.maps.delete(id); // festival dressing changes daily
    const day = this.dayIndex();
    for (const id of this.quests.expire(day)) notes.push(`Too late: "${this.quests.def(id)?.title || id}" has expired.`);
    notes.push(...this.postRequests());
    const f = this.festivalToday();
    this.story.fest = f ? this.newFestState(f.id) : null;
    if (this.clock.seasonKey === 'winter' && this.clock.day === FESTIVALS.frostfall.exchange.letterDay) {
      const pool = Object.keys(this.npcData);
      const rng = mulberry32(hashString(`${this.seed}:secret:${this.clock.year}`));
      const npc = pool[Math.floor(rng() * pool.length)];
      this.story.secret = { year: this.clock.year, npc };
      notes.push(`A letter from Merrit: Frostfall is on the 25th! Your secret friend this year is ${this.npcData[npc]?.short || npc}. Bring them a gift on the day - shh.`);
    }
    if (f) notes.push(`Today: ${f.name} at ${f.place}, ${clockLabel(f.open)} to ${clockLabel(f.close)}.`);
    return notes;
  },

  /** Notice-board requests: a daily one, a weekly one on Mondays, a seasonal one on day 1. */
  postRequests() {
    const notes = [];
    const day = this.dayIndex();
    const ctx = this.questCtx();
    const rng = mulberry32(hashString(`${this.seed}:req:${day}`));
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const season = this.clock.seasonKey;
    if (!this.quests.activeOfKind('daily').length) {
      const pool = [
        ...Object.keys(ITEMS).filter((id) => ITEMS[id].cropOf && CROPS[ITEMS[id].cropOf].seasons.includes(season)),
        ...Object.keys(FORAGE).filter((id) => FORAGE[id].seasons.includes(season)),
        ...Object.keys(FISH).filter((id) => FISH[id].seasons.includes(season) && FISH[id].difficulty <= 2),
      ];
      const item = pick(pool);
      const who = pick(REQUEST_POSTERS.filter((id) => this.npcData[id]));
      if (item && who) {
        const qty = ITEMS[item].category === 'crop' ? 2 + Math.floor(rng() * 4) : 1 + Math.floor(rng() * 2);
        const name = this.npcData[who].short || who;
        const due = this.dayLabel(day + 2);
        const desc = pick(REQUEST_LINES).replace('{qty}', qty).replace('{item}', ITEMS[item].name).replace('{who}', name).replace('{due}', due);
        this.quests.add(`daily:${day}`, {
          kind: 'daily', giver: who, title: `${name}'s Request`, desc, days: 2,
          goal: { type: 'deliver', item, qty, to: who, label: `Bring ${name} ${qty} ${ITEMS[item].name}` },
          reward: { gold: Math.round(ITEMS[item].price * qty * 2.5 + 50), points: 30 },
          done: pick(['Just what I needed. Thank you!', 'Perfect. You\'re a lifesaver.', 'Oh, lovely. Here, for your trouble.']),
        }, day, ctx);
      }
    }
    if (WEEKDAYS[this.clock.weekday] === 'Mon' && !this.quests.activeOfKind('weekly').length) {
      const g = pick(WEEKLY_GOALS);
      this.quests.add(`weekly:${day}`, {
        kind: 'weekly', giver: null, giverName: 'Notice board', title: g.title, desc: `This week's village challenge, pinned to the notice board: ${g.label.toLowerCase()}.`, days: 7,
        goals: [{ type: 'stat', stat: g.stat, n: g.n, relative: true, label: g.label }],
        reward: { gold: g.reward }, done: 'The council thanks you. There is a gold star by your name on the board.',
      }, day, ctx);
      notes.push(`New on the notice board: ${g.title} - ${g.label}.`);
    }
    const sid = `season:${this.clock.year}:${season}`;
    if (!this.quests.isKnown(sid)) {
      const g = SEASON_GOALS[season];
      this.quests.add(sid, {
        kind: 'seasonal', giver: null, giverName: 'Notice board', title: g.title, desc: `The council's challenge for the season: ${g.label.toLowerCase()}.`, days: 28 - this.clock.day,
        goals: [{ type: 'stat', stat: g.stat, n: g.n, relative: true, label: g.label }],
        reward: { gold: g.reward }, done: 'Your name goes up on the season board in gold paint.',
      }, day, ctx);
      notes.push(`Season challenge: ${g.title} - ${g.label}.`);
    }
    return notes;
  },

  /** Active requests for the notice board. */
  boardRequests() {
    return Object.keys(this.quests.active)
      .map((id) => ({ id, q: this.quests.def(id), a: this.quests.active[id] }))
      .filter((e) => ['daily', 'weekly', 'seasonal'].includes(e.q?.kind))
      .map((e) => `${e.q.title}: ${(e.q.goals || [e.q.goal]).map((g) => g.label).join('; ')}${e.a.due != null ? ` (by ${this.dayLabel(e.a.due)})` : ''}`);
  },

  // ---- story objects ------------------------------------------------------------------------------
  pickPage(obj) {
    const n = obj.interact?.page || obj.data?.page;
    const page = JOURNAL_PAGES[n];
    if (!page) return { lines: ['A blank scrap of paper.'] };
    const first = !PAGES.some((k) => this.flags[`page.${k}`]);
    this.flags[`page.${n}`] = true;
    this.flags['page.any'] = true;
    const count = PAGES.filter((k) => this.flags[`page.${k}`]).length;
    const lines = [...page.lines, `(Keepers' journal: ${count} of 6 pages.)`];
    if (n === 6) {
      for (const r of ['lantern_oil', 'lantern_wick']) this.knownRecipes.add(r);
      lines.push('You learned to make Lantern Oil and Lantern Wicks.');
    }
    this.refreshMaps();
    if (first) this.storyOffersNow();
    this.checkQuests();
    return { lines };
  },

  storyObject(id) {
    const s = STORY_OBJECTS[id];
    if (!s) return { lines: ['...'] };
    if (this.flags[s.flag] && s.after) return { lines: s.after };
    const first = !this.flags[s.flag];
    if (first && s.gives && !this.inventory.canAdd(s.gives, 1)) return { lines: [...s.lines.slice(0, 1), 'Your bag is full. Make room and come back for them.'] }; // M9: the tongs were lost for good on a full bag
    this.flags[s.flag] = true;
    if (first && s.gives) this.giveItem(s.gives, 1);
    if (first) this.storyOffersNow();
    this.checkQuests();
    return { lines: s.lines };
  },

  keepersGate() {
    if (this.flags['rise.gate']) return { lines: ['The gate stands open.'] };
    if (!this.inventory.has('lantern_key')) return { lines: GATE.locked };
    this.flags['rise.gate'] = true;
    this.refreshMaps();
    this.checkQuests();
    return { lines: GATE.open, opened: true };
  },

  lanternLook(obj) {
    const lit = !!this.flags[`lantern.${obj.data?.lantern}`];
    const great = obj.type === 'great_lantern';
    if (great && lit && this.lanternsLit() >= 12 && this.clock.minutes >= 18 * 60 && !this.flags['story.view']) {
      this.flags['story.view'] = true;
      this.storyOffersNow();
      this.checkQuests();
    }
    return { lines: great ? (lit ? LANTERN_LOOK.great_lit : LANTERN_LOOK.great_dark) : lit ? LANTERN_LOOK.lit : LANTERN_LOOK.dark };
  },

  storyEnter(map) {
    this.flags[`visited.${map.id}`] = true;
    const f = this.festivalHere();
    if (!f) return;
    const fest = this.festState();
    if (f.id === 'lantern_night') this.flags['night.attended'] = true;
    if (!fest.intro) {
      fest.intro = true;
      this.game?.bus.emit('story:dialogue', { lines: f.intro, speaker: this.npcData[f.host]?.short || f.host });
    }
  },

  // ---- festivals -------------------------------------------------------------------------------------
  festivalToday() {
    const id = festivalOn(this.clock.seasonKey, this.clock.day, { lanterns: this.lanternsLit() });
    if (!id) return null;
    const f = { id, ...FESTIVALS[id] };
    // Phase 4: an older save may have a wedding set for a day that is a small festival now. The wedding wins.
    if (f.light && this.romance?.wedding?.day === this.dayIndex()) return null;
    f.place = this.festivalPlace(id);
    if (f.introWet && WEATHER[this.weather.today]?.waters) f.intro = f.introWet;
    const theme = this.festivalTheme(id);
    if (!theme) return f;
    f.theme = theme;
    f.intro = theme.intro;
    f.desc = `${f.desc} This year it is ${theme.name}: ${theme.short}`;
    if (f.partner && theme.partnerLines) f.partner = { ...f.partner, lines: theme.partnerLines };
    return f;
  },

  /** The saved state of today's festival, if it is this one. */
  festToday(id) {
    const fest = this.story?.fest;
    return fest && fest.id === id && fest.day === this.dayIndex() ? fest : null;
  },

  /** Phase 4: this year's theme (data/festivalYears.js) or null. Once the day has begun its theme is fixed; a festival
   * already running in an older save has none. The first Lantern Night you attend is always the plain one. */
  festivalTheme(id) {
    const fest = this.festToday(id);
    if (fest) return (THEMES[id] || []).find((t) => t.id === fest.theme) || null;
    if (id === 'lantern_night' && !this.flags['night.attended']) return null;
    return themeOf(id, this.clock.year);
  },

  /** Where a festival is held. Glow-Moth Evening is in the Dell once you have found it (fixed for the day), else on the Green. */
  festivalMapId(id) {
    if (id === 'lantern_night') return 'rise';
    if (id === 'glow_evening') return (this.festToday(id)?.map ?? (this.flags['found.dell'] ? 'dell' : 'green')) === 'dell' ? 'dell' : 'green';
    return 'green';
  },

  festivalPlace(id) {
    return this.festivalMapId(id) === 'dell' ? 'Glimmer Dell' : FESTIVALS[id]?.place;
  },

  /** Today's festival while it's on (open..close), wherever the player is. */
  festivalOpen() {
    const f = this.festivalToday();
    if (!f) return null;
    const m = this.clock.minutes;
    return m >= f.open && m < f.close ? f : null;
  },

  /** The festival, if it's on and the player is at it. */
  festivalHere() {
    const f = this.festivalOpen();
    return f && this.map?.id === this.festivalMapId(f.id) ? f : null;
  },

  newFestState(id) {
    return { id, day: this.dayIndex(), theme: this.festivalTheme(id)?.id || null, map: this.festivalMapId(id), intro: false, talked: [], entries: {}, judged: false, results: [], plays: 0, played: [], derby: { count: 0, biggest: 0 }, partner: null, gifted: false };
  },

  festState() {
    const f = this.festivalToday();
    if (!f) return null;
    if (!this.story.fest || this.story.fest.id !== f.id || this.story.fest.day !== this.dayIndex()) this.story.fest = this.newFestState(f.id);
    return this.story.fest;
  },

  /** Villagers' festival stops: station NPCs at their stations, everyone else in the crowd. */
  festivalDay() {
    const f = this.festivalToday();
    if (!f) return null;
    const mapId = this.festivalMapId(f.id);
    const map = this.getMap(mapId);
    const stations = map.stations || {};
    const crowd = map.crowd || [];
    const stops = {};
    const visits = {};
    let k = 0;
    const spread = spreadSpots(crowd, Object.values(stations), Object.keys(this.npcData).length);
    const base = { weekday: WEEKDAYS[this.clock.weekday], season: this.clock.seasonKey, raining: false };
    const atStation = new Map(Object.entries(f.stations || {}).filter(([s]) => stations[s]).map(([s, npc]) => [npc, stations[s]]));
    for (const id of Object.keys(this.npcData)) {
      const spot = atStation.get(id) || spread[k++];
      if (!spot) continue;
      if (f.light) { // Phase 4: a small festival is a few hours out of an ordinary day
        const usual = pickSchedule(this.npcData[id], { ...base, raining: !!WEATHER[this.weather.today]?.waters });
        visits[id] = { time: f.open - (mapId === 'dell' ? f.leave : 60), until: f.close + 10, map: mapId, x: spot.x, y: spot.y, dir: spot.dir || 'down' };
        stops[id] = festivalVisit(usual, visits[id]);
        continue;
      }
      const home = pickSchedule(this.npcData[id], base)[0];
      if (!home) continue;
      stops[id] = [
        { ...home, time: 360 },
        { time: Math.max(400, f.open - 70), map: mapId, x: spot.x, y: spot.y, dir: spot.dir || 'down' },
        { ...home, time: Math.min(1430, f.close + 10) },
      ];
    }
    return f.light ? { id: f.id, map: mapId, stops, light: true, visits } : { id: f.id, map: mapId, stops };
  },

  /** Which station (if any) a villager runs at today's festival. */
  festivalStationOf(npcId) {
    const f = this.festivalHere();
    if (!f) return null;
    return Object.entries(f.stations || {}).find(([, id]) => id === npcId)?.[0] || null;
  },

  /** Menu entries for a festival station: [{ label, value }]. */
  festivalOptions(station) {
    const f = this.festivalHere();
    if (!f) return [];
    const fest = this.festState();
    const out = [];
    const judged = fest.judged;
    if (station === 'host') {
      out.push({ label: 'What happens today?', value: 'about' });
      if (f.partner) out.push({ label: f.partner.label, value: 'partner', enabled: !fest.partner });
      if (judged && fest.results.length) out.push({ label: 'See the results', value: 'results' });
    }
    if (station === 'judge' && f.contest && f.contest.kind !== 'derby') out.push({ label: fest.entries.contest ? `${f.contest.title} (entered)` : `Enter the ${f.contest.title}`, value: 'contest', enabled: !judged && !fest.entries.contest });
    if (station === 'judge' && f.cooking) out.push({ label: fest.entries.cooking ? 'Cooking contest (entered)' : 'Enter the cooking contest', value: 'cooking', enabled: !judged && !fest.entries.cooking });
    if (station === 'pen' && f.animalShow) {
      const ok = !!this.flags[f.animalShow.needs];
      out.push({ label: ok ? (fest.entries.show ? 'Animal show (entered)' : 'Enter your best animal') : 'The show pens need mending (Ledger)', value: 'show', enabled: ok && !judged && !fest.entries.show && this.herd.list.length > 0 });
    }
    if (station === 'game' && f.minigame) out.push({ label: `Play ${MINIGAME_NAMES[f.minigame]} (${fest.plays ? `${MINIGAME_COST}g` : 'free'})`, value: 'game' });
    if (station === 'shop' && f.shop) out.push({ label: 'Festival shop', value: 'shop' });
    if (station === 'derby' && f.contest?.kind === 'derby') out.push({ label: 'Check the derby board', value: 'derby' });
    return out;
  },

  /** For ContestScene: which items fit today's contest. */
  contestFilter(kind) {
    const f = this.festivalHere();
    if (kind === 'cooking') return (id) => ITEMS[id]?.category === 'food' && !ITEMS[id]?.heal;
    if (f?.contest?.filter === 'spring') return (id) => entrable(id) && (seasonsOf(id).includes('spring') || ['bloom_tea', 'honey_cake', 'herb_tea'].includes(id));
    return (id) => entrable(id);
  },

  /** Entries as { id, quality }: the picked stacks' quality, else the best stack of each id in the bag. */
  entryOf(ids, picks = null) {
    if (Array.isArray(picks) && picks.length) return picks.map((p) => ({ id: p.id, quality: p.quality || 0 }));
    return ids.map((id) => {
      const q = Math.max(0, ...this.inventory.slots.filter((s) => s?.id === id).map((s) => s.quality || 0));
      return { id, quality: q };
    });
  },

  /** ContestScene preview. kind: the contest being entered (set when the scene opens). */
  previewEntry(ids, picks = null) {
    const kind = this.contestKind || 'contest';
    const f = this.festivalHere() || this.festivalToday();
    const entries = this.entryOf(ids || [], picks);
    if (kind === 'cooking') return entries[0] ? { score: scoreDish(entries[0].id, entries[0].quality), notes: [] } : { score: 0, notes: [] };
    return this.scoreEntries(f, entries);
  },

  /** A display's or table's score, this year's twist included: { score, notes, hits? }. */
  scoreEntries(f, entries) {
    const r = f?.contest?.kind === 'table' ? scoreTable(entries, f.season) : scoreDisplay(entries, f?.season);
    const twist = f?.theme?.twist;
    if (!twist?.bonus) return r;
    const t = scoreTwist(entries, twist);
    return { score: r.score + t.score, notes: [`${cap(twist.want)}: ${t.hits} of ${entries.length}`, ...r.notes], hits: t.hits };
  },

  enterContest(kind, ids, picks = null) {
    const f = this.festivalHere();
    if (!f) return { ok: false, msg: 'The festival isn\'t on.' };
    const fest = this.festState();
    if (fest.judged) return { ok: false, msg: 'Judging is over.' };
    const filter = this.contestFilter(kind);
    ids = (ids || []).filter((id) => filter(id) && this.inventory.has(id));
    if (!ids.length) return { ok: false, msg: 'Nothing to enter.' };
    if (kind === 'cooking') {
      const [e] = this.entryOf([ids[0]], picks?.slice(0, 1));
      this.inventory.remove(e.id, 1); // June eats it
      fest.entries.cooking = { entries: [e], score: scoreDish(e.id, e.quality) };
      return { ok: true, msg: `You hand June a ${ITEMS[e.id].name}. Results at ${clockLabel(f.cooking.judgeAt)}.` };
    }
    const max = f.contest.slots || 3;
    const entries = this.entryOf(ids.slice(0, max), picks?.filter((p) => ids.includes(p.id)).slice(0, max));
    const r = this.scoreEntries(f, entries);
    fest.entries.contest = { entries, score: r.score, ...(r.hits != null ? { hits: r.hits } : {}) };
    return { ok: true, msg: `Entered ${entries.length} item${entries.length > 1 ? 's' : ''} in the ${f.contest.title}. Results at ${clockLabel(f.contest.judgeAt)}. (You keep your items.)` };
  },

  enterShow() {
    const f = this.festivalHere();
    const fest = this.festState();
    if (!f?.animalShow || !this.flags[f.animalShow.needs]) return { ok: false, msg: 'There is no animal show yet.' };
    if (!this.herd.list.length) return { ok: false, msg: 'You have no animals.' };
    const best = [...this.herd.list].sort((a, b) => scoreAnimal(b) - scoreAnimal(a))[0];
    fest.entries.show = { name: best.name, type: best.type, score: scoreAnimal(best) };
    return { ok: true, msg: `Hazel writes down ${best.name} the ${best.def?.name?.toLowerCase() || best.type}. Judging at ${clockLabel(f.animalShow.judgeAt)}.` };
  },

  derbyBoard() {
    const f = this.festivalToday();
    const fest = this.festState();
    if (!f || f.contest?.kind !== 'derby') return [];
    const rows = f.rivals.map(([id, n]) => ({ name: this.npcData[id]?.short || id, score: Math.round(rivalScore(n, this.clock.year) * (f.theme?.rivals ?? 1)), you: false }));
    rows.push({ name: 'You', score: derbyScore(fest.derby, f.theme?.twist.mult), you: true });
    return placings(rows);
  },

  /** A fish landed: counts for the derby while it runs on the Green. */
  festivalFish(id, size) {
    const f = this.festivalHere();
    if (!f || f.contest?.kind !== 'derby') return;
    const m = this.clock.minutes;
    if (m < f.contest.from || m >= f.contest.until) return;
    const d = this.festState().derby;
    d.count += 1;
    d.biggest = Math.max(d.biggest, size || 0);
    const extra = fishTwist(id, size || 0, f.theme?.twist);
    if (extra) d.bonus = (d.bonus || 0) + extra;
  },

  /** Judging time: placings and prizes for every contest the player entered. Returns result boards. */
  festivalJudge() {
    const f = this.festivalToday();
    const fest = this.festState();
    if (!f || !fest || fest.judged) return [];
    fest.judged = true;
    const name = (id) => this.npcData[id]?.short || id;
    const boards = [];
    const twist = f.theme?.twist;
    const run = (title, rivals, you, judge = null) => {
      if (!you) return;
      const ease = judge ? f.theme.rivals ?? 1 : 1;
      const rows = placings([...rivals.map(([id, s]) => ({ name: name(id), score: Math.round(rivalScore(s, this.clock.year) * ease), you: false })), { name: 'You', score: you.score, you: true }]);
      const mine = rows.find((r) => r.you);
      const prize = PLACE_PRIZES[mine.place - 1] || null;
      let prizeText = null;
      if (prize) {
        this.money += prize.gold;
        for (const [it, n] of prize.items) this.giveItem(it, n);
        if (this.npcData[f.host]) this.relationships.add(f.host, prize.points);
        if (mine.place === 1) this.story.festivalWins += 1;
        prizeText = `${['First', 'Second', 'Third'][mine.place - 1]} place! ${prize.gold}g and a ${ITEMS[prize.items[0][0]].name}.`;
      }
      boards.push(judge ? { title: `${title}: ${twist.want}`, rows, prize: prizeText, judge } : { title, rows, prize: prizeText });
    };
    if (f.contest?.kind === 'derby') {
      const said = twist && { who: name(f.host), text: derbyVerdict(twist, fest.derby) };
      if (fest.derby.count) run(f.contest.title, f.rivals.map(([id, n]) => [id, n]), { score: derbyScore(fest.derby, twist?.mult) }, said);
    } else if (f.contest) {
      const e = fest.entries.contest;
      run(f.contest.title, f.rivals, e, twist && e?.hits != null ? { who: name(f.stations.judge), text: displayVerdict(twist, e) } : null);
    }
    if (f.cooking) run(f.cooking.title, f.cookRivals, fest.entries.cooking);
    if (f.animalShow) run('Animal Show', f.showRivals, fest.entries.show);
    fest.results = boards;
    if (boards.length) this.checkQuests();
    return boards;
  },

  /** Each ten minutes: judge at the judging time. */
  festivalTick() {
    const f = this.festivalToday();
    if (!f) return;
    const fest = this.festState();
    const at = f.contest?.judgeAt ?? f.cooking?.judgeAt ?? null;
    if (at == null || fest.judged || this.clock.minutes < at) return;
    const boards = this.festivalJudge();
    for (const b of boards) {
      if (b.judge) this.game?.bus.emit('story:dialogue', { lines: [b.judge.text], speaker: b.judge.who }); // what they were looking for
      this.game?.bus.emit('festival:results', b);
    }
  },

  /** Pay for (or take the free) minigame play. */
  minigameStart() {
    const f = this.festivalHere();
    if (!f?.minigame) return { ok: false, msg: 'No game here today.' };
    const fest = this.festState();
    const cost = fest.plays ? MINIGAME_COST : 0;
    if (this.money < cost) return { ok: false, msg: `A game costs ${cost}g.` };
    this.money -= cost;
    fest.plays += 1;
    return { ok: true, kind: f.minigame, cost };
  },

  minigameEnd(kind, score) {
    if (score == null) return { ok: false };
    this.flags[`played.${kind}`] = true;
    const tiers = MINIGAME_PRIZES[kind] || [];
    let best = null;
    for (const t of tiers) if (score >= t[0]) best = t;
    const fest = this.festState();
    const first = fest && !fest.played.includes(kind);
    if (fest && first) fest.played.push(kind);
    this.checkQuests();
    if (!best) return { ok: true, msg: `Score ${score}. So close! Try again?` };
    // prizes are given once per festival; later plays are just for fun
    if (!first) return { ok: true, msg: `Score ${score}! (Prizes are once a festival.)` };
    this.money += best[1];
    if (best[2]) this.giveItem(best[2][0], best[2][1]);
    return { ok: true, msg: `Score ${score}! You win ${best[1]}g${best[2] ? ` and ${best[2][1]} ${ITEMS[best[2][0]].name}` : ''}.` };
  },

  /** Villagers you could invite (partner activities): on the map, hearts >= the festival's minimum. */
  partnerChoices() {
    const f = this.festivalHere();
    if (!f?.partner) return [];
    return this.npcs.list
      .filter((v) => v.map === this.map.id && !v.hidden && (this.relationships.hearts?.(v.id) || 0) >= f.partner.minHearts)
      .map((v) => ({ id: v.id, name: v.data.short || v.data.name }));
  },

  choosePartner(id) {
    const f = this.festivalHere();
    const fest = this.festState();
    if (!f?.partner || fest.partner) return { ok: false, msg: 'Not today.' };
    fest.partner = id;
    this.relationships.add(id, PARTNER_POINTS);
    const n = this.npcData[id]?.short || id;
    const lines = f.partner.lines ? f.partner.lines.map((l) => l.replaceAll('{name}', n)) : f.id === 'lantern_night'
      ? [`You and ${n} stand at the edge of the summit and count the lights together.`, `${n} doesn't say anything for a long time. Then: "Twelve. Thank you."`]
      : [`You and ${n} walk under the petal arch while Rosalind pretends not to watch.`, `Blossom catches in ${n}'s hair. Neither of you mentions it.`];
    return { ok: true, lines };
  },

  festivalShopId() {
    const f = this.festivalHere();
    if (!f?.shop) return null;
    return f.theme?.piece ? `festival_${f.id}_${f.theme.id}` : `festival_${f.id}`;
  },
};

/** Pick n crowd spots spread over the fair (greedy farthest-point, deterministic), so villagers mingle
 * in small groups instead of standing in one block. Stations count as taken. */
function spreadSpots(crowd, taken, n) {
  const chosen = [];
  const pool = crowd.slice();
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const near = (p) => Math.min(...[...taken, ...chosen].map((q) => d2(p, q)), Infinity);
  while (chosen.length < n && pool.length) {
    let best = 0;
    let bestD = -1;
    pool.forEach((p, i) => {
      const d = Math.min(near(p), 9); // beyond 3 tiles apart is "spread enough": keep list order (groups stay near the fair)
      if (d > bestD) { bestD = d; best = i; }
    });
    chosen.push(pool.splice(best, 1)[0]);
  }
  return chosen;
}

const MINIGAME_NAMES = { petals: 'Petal Catch', toss: 'Ring Toss', snowball: 'Snowball Toss', kite: 'Kite Flying', moths: 'Moth Counting' };
const FESTIVAL_MAPS = ['green', 'rise', 'dell'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Phase 4: a day with a few festival hours in it (withVisit marks market trips; this isn't one). */
export function festivalVisit(usual, visit) {
  return withVisit(usual, visit).map(({ market, ...s }) => s);
}

/** What the judge says before the board goes up: what they were looking for, and how much of it you had. */
function displayVerdict(twist, { hits, entries }) {
  const n = entries.length;
  const had = hits === 0 ? 'I did not see any of that on your table.' : hits === n ? (n === 1 ? 'And that is just what you brought.' : `And all ${n} of your things were.`) : `${hits} of your ${n} things ${hits === 1 ? 'was' : 'were'}.`;
  return `"This year I was looking for ${twist.want}. ${had} Each one was worth ${twist.bonus} extra points."`;
}

function derbyVerdict(twist, d) {
  if (twist.kind === 'heavy') return `"This year the biggest fish counted ${twist.mult} times. Yours was ${d.biggest} centimetres."`;
  if (twist.kind === 'small') return `"This year anything under ${twist.under} centimetres counted twice. You had ${d.bonus || 0} of those."`;
  const n = Math.round((d.bonus || 0) / twist.extra);
  return `"This year every ${twist.want} counted for ${1 + twist.extra}. You landed ${n || 'none'}."`;
}

function clockLabel(m) {
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}${mm ? `:${String(mm).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

export { clockLabel };

export function installStory(World) {
  Object.assign(World.prototype, StoryMethods);
}
