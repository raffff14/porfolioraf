// Market day World section (data/market.js): every Monday the two stalls by the bridge open.
// Your stall: set out up to six stacks at a price step; passers-by and visiting villagers buy through the market
// hours (rolled every ten minutes from a seed, so save/load mid-market replays the same day); the till is paid
// into the night ledger; unsold goods come back to your bag at closing (whatever doesn't fit waits in the stall).
// Bram's river cart: a small stock that changes weekly (seeded by the week, no save key) and the odd recipe card.
// Phase 4: the cart also has a find of the week (a few pieces only) and one swap a week, each on its own seeded roll.
// Installed onto World.prototype by installMarket (World.js); existing methods are wrapped, never replaced.
//   world.market: { day, display: [{ id, qty, quality, step } | null] x6, simTo, till, sold, top: {id: n},
//                   friends: {npc: pts}, closed, held: [stacks], total: { sold, gold }, cart: { week, bought, swapped } }
import { MARKET, PRICE_STEPS, DEFAULT_STEP, MARKET_CATEGORIES, FLOWERS, SEASON_DEMAND, OUT_OF_SEASON, TASTE_LIFT, TASTE_WEIGHT,
  TRADER_PICKS, TRADER_SEEDS, TRADER_PANTRY, TRADER_KEEPSAKES, TRADER_RECIPES, TRADER_FINDS, BARTER, BARTER_OFFERS, barterWants } from '../data/market.js';
import { ITEMS, QUALITY, sellPrice } from '../data/items.js';
import { DISHES } from '../data/cooking.js';
import { festivalOn } from '../data/festivals.js';
import { seasonsOf } from '../systems/Festivals.js';
import { WEATHER } from '../systems/Weather.js';
import { SEASONS, SEASON_NAMES, DAYS_PER_SEASON } from '../systems/Clock.js';
import { mulberry32, hashString } from '../core/util.js';

const blankMarket = () => ({ day: -1, display: new Array(MARKET.slots).fill(null), simTo: MARKET.open, till: 0, sold: 0, top: {}, friends: {}, closed: false, held: [], total: { sold: 0, gold: 0 }, cart: { week: -1, bought: 0, swapped: false } });
const named = (id, q = 0) => `${q > 0 && QUALITY[q] ? `${QUALITY[q].name} ` : ''}${ITEMS[id]?.name || id}`;
const clockLabel = (m) => `${((Math.floor(m / 60) + 11) % 12) + 1}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${m < 720 ? 'am' : 'pm'}`;
const goodStack = (s) => s && ITEMS[s.id] && s.qty > 0;

function shuffled(list, rng) {
  return list.map((e) => ({ e, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.e);
}

/** Explicit taste only (a villager's own lists; the category defaults don't make anyone queue for radishes). */
function tasteFor(npc, id) {
  const g = npc?.gifts || {};
  if (g.loves?.includes(id)) return 'loved';
  if (g.likes?.includes(id)) return 'liked';
  if (g.dislikes?.includes(id) || g.hates?.includes(id)) return 'no';
  return 'neutral';
}

/** Market days in a season (pure): weekday match, no festival. */
export function marketDaysIn(seasonKey, { lanterns = 0 } = {}) {
  const out = [];
  for (let d = 1; d <= DAYS_PER_SEASON; d++) if ((d - 1) % 7 === MARKET.weekday && !festivalOn(seasonKey, d, { lanterns })) out.push(d);
  return out;
}

const MarketMethods = {
  /** The saved market state (created on first use; old saves have none). */
  mkt() {
    if (!this.market) this.market = blankMarket();
    return this.market;
  },

  isMarketDay() {
    return this.clock.weekday === MARKET.weekday && !this.festivalToday?.();
  },

  /** 'off' (not a market day) | 'early' (set up, no buyers yet) | 'open' | 'closed' (packed up for today). */
  marketStatus() {
    if (!this.isMarketDay()) return 'off';
    const m = this.clock.minutes;
    if (m >= MARKET.close || this.mkt().closed && this.mkt().day === this.dayIndex()) return 'closed';
    return m < MARKET.open ? 'early' : 'open';
  },

  /** "Monday, Spring 8" for the next market (today counts until it closes). */
  nextMarketLabel() {
    let { year, season, day } = this.clock;
    const lanterns = this.lanternsLit?.() || 0;
    const todayOpen = this.isMarketDay() && this.marketStatus() !== 'closed';
    for (let k = todayOpen ? 0 : 1; k < 120; k++) {
      let d = this.clock.day + k;
      season = this.clock.season;
      year = this.clock.year;
      while (d > DAYS_PER_SEASON) {
        d -= DAYS_PER_SEASON;
        season += 1;
        if (season > 3) {
          season = 0;
          year += 1;
        }
      }
      day = d;
      if ((day - 1) % 7 === MARKET.weekday && !festivalOn(SEASONS[season], day, { lanterns })) {
        return k === 0 ? 'today' : `Monday, ${SEASON_NAMES[season]} ${day}${year !== this.clock.year ? `, Year ${year}` : ''}`;
      }
    }
    return 'next Monday';
  },

  marketHoursLabel() {
    return `Mondays, ${clockLabel(MARKET.open)} to ${clockLabel(MARKET.close)}`;
  },

  // ---- your stall ---------------------------------------------------------------------------------
  /** Can this go on a market stall? */
  marketSellable(id) {
    const it = ITEMS[id];
    return !!it && MARKET_CATEGORIES.has(it.category) && it.price > 0 && !it.story;
  },

  /** One item's shipping value (quality and the Farming crop perk included): what the bin would pay. */
  marketValue(id, quality = 0) {
    const mult = ITEMS[id]?.category === 'crop' ? this.skills?.mods?.().cropPriceMult || 1 : 1;
    return Math.round(sellPrice(id, quality, 1) * mult);
  },

  marketPrice(stack) {
    const st = PRICE_STEPS[stack.step] || PRICE_STEPS[DEFAULT_STEP];
    return Math.max(1, Math.floor(this.marketValue(stack.id, stack.quality || 0) * st.mult + 1e-9)); // never above the step
  },

  /** Start today's market state if it belongs to another day (returning anything stale first). */
  marketToday() {
    const m = this.mkt();
    const today = this.dayIndex();
    if (m.day !== today) {
      if (m.display.some(goodStack) || m.till > 0) this.marketClose({ stale: true });
      Object.assign(m, { day: today, display: new Array(MARKET.slots).fill(null), simTo: MARKET.open, till: 0, sold: 0, top: {}, friends: {}, closed: false });
    }
    return m;
  },

  /** Move qty (default all) from a bag slot onto the stall. → { ok, msg, slot? } */
  marketPut(bagSlot, qty) {
    const st = this.marketStatus();
    if (st === 'off' || st === 'closed') return { ok: false, msg: 'The market is not on right now.' };
    const s = this.inventory.slots[bagSlot];
    if (!s) return { ok: false, msg: null };
    if (!this.marketSellable(s.id)) return { ok: false, msg: 'That does not belong on a market stall.' };
    const m = this.marketToday();
    const q = s.quality || 0;
    let i = m.display.findIndex((d) => d && d.id === s.id && (d.quality || 0) === q);
    if (i < 0) i = m.display.findIndex((d) => !d);
    if (i < 0) return { ok: false, msg: `Your stall holds ${MARKET.slots} kinds of goods.` };
    const taken = this.inventory.take(bagSlot, qty);
    if (!taken) return { ok: false, msg: null };
    if (m.display[i]) m.display[i].qty += taken.qty;
    else m.display[i] = { id: taken.id, qty: taken.qty, quality: taken.quality || 0, step: DEFAULT_STEP };
    return { ok: true, msg: null, slot: i };
  },

  /** Take a displayed stack back into the bag. */
  marketTake(i) {
    const m = this.mkt();
    const d = m.display[i];
    if (!goodStack(d)) return { ok: false, msg: null };
    const left = this.inventory.add(d.id, d.qty, d.quality || 0);
    if (left === d.qty) return { ok: false, msg: 'Your bag is full.' };
    if (left > 0) d.qty = left;
    else m.display[i] = null;
    return { ok: true, msg: left > 0 ? 'Your bag is full.' : null };
  },

  /** Cycle (or set) a stack's price step. */
  marketSetStep(i, step = null) {
    const d = this.mkt().display[i];
    if (!d) return null;
    d.step = step == null ? (d.step + 1) % PRICE_STEPS.length : Math.max(0, Math.min(PRICE_STEPS.length - 1, step | 0));
    return d.step;
  },

  // ---- buyers -------------------------------------------------------------------------------------
  /** Today's market visits: { npcId: { time, until, map, x, y, dir, staff? } } (deterministic for the day). */
  marketVisits(raining = !!WEATHER[this.weather?.today]?.waters) {
    const key = `${this.seed}:${this.dayIndex()}:${raining}:${Object.keys(this.npcData || {}).length}`;
    if (this._marketPlan?.key === key) return this._marketPlan.visits;
    const visits = {};
    const npcs = this.npcData || {};
    for (const [id, s] of Object.entries(MARKET.staff)) if (npcs[id]) visits[id] = { ...s, map: 'village', staff: true };
    const pool = MARKET.regulars.filter((id) => npcs[id] && !npcs[id].keeper && !MARKET.staff[id]);
    const rng = mulberry32(hashString(`${this.seed}:marketfolk:${this.dayIndex()}`));
    const folk = shuffled(pool, rng).slice(0, raining ? MARKET.visitors.wet : MARKET.visitors.fair);
    const nSpots = MARKET.spots.length;
    folk.forEach((id, k) => {
      const shift = MARKET.shifts[k % MARKET.shifts.length];
      const spot = MARKET.spots[Math.floor(k / MARKET.shifts.length) % nSpots];
      const time = shift[0] + 10 * Math.floor(rng() * 4);
      const until = shift[1] - 10 * Math.floor(rng() * 3);
      visits[id] = { time, until, map: 'village', x: spot.x, y: spot.y, dir: spot.dir };
    });
    this._marketPlan = { key, visits };
    return visits;
  },

  /** Villagers browsing the market at a minute (staff not counted). */
  marketPresent(minute) {
    if (!this.isMarketDay()) return [];
    return Object.entries(this.marketVisits()).filter(([, v]) => !v.staff && minute >= v.time + 20 && minute < v.until).map(([id]) => id);
  },

  /** Demand multiplier for one stack at a minute, with the reasons a player can read. */
  marketDemand(id, minute = this.clock.minutes, present = this.marketPresent(minute)) {
    const it = ITEMS[id];
    if (!it) return { mult: 0, notes: [] };
    const season = this.clock.seasonKey;
    const notes = [];
    const kind = FLOWERS.has(id) ? 'flower' : it.category;
    const sd = SEASON_DEMAND[season]?.[kind] ?? 1;
    let mult = sd;
    if (sd >= 1.15) notes.push(`Wanted in ${SEASON_NAMES[this.clock.season].toLowerCase()}`);
    else if (sd < 0.95) notes.push('Slow this season');
    const seasons = seasonsOf(id);
    if ((it.category === 'crop' || it.category === 'forage') && seasons.length && !seasons.includes(season)) {
      mult *= OUT_OF_SEASON;
      notes.push('Out of season - a treat');
    }
    let lift = 1;
    for (const n of present) {
      const t = tasteFor(this.npcData[n], id);
      if (t === 'loved') lift += TASTE_LIFT.loved;
      else if (t === 'liked') lift += TASTE_LIFT.liked;
    }
    lift = Math.min(TASTE_LIFT.max, lift);
    if (lift > 1.001) notes.push('Someone here loves it');
    mult *= lift;
    const c = MARKET.crowd;
    mult *= Math.min(c.max, c.base + c.per * present.length);
    if (WEATHER[this.weather?.today]?.waters) mult *= MARKET.wet;
    return { mult, notes };
  },

  /** Chance one passer-by buys one of this stack. */
  marketChance(stack, minute = this.clock.minutes, present) {
    const pull = (PRICE_STEPS[stack.step] || PRICE_STEPS[DEFAULT_STEP]).pull;
    return Math.min(MARKET.maxChance, MARKET.baseChance * pull * this.marketDemand(stack.id, minute, present).mult);
  },

  /** Who buys it: a villager at the market (by taste) or someone from out of town (null). */
  marketBuyer(id, present, rng) {
    const opts = [];
    for (const n of present) {
      const t = tasteFor(this.npcData[n], id);
      if (t !== 'no') opts.push([n, TASTE_WEIGHT[t]]);
    }
    let r = rng() * (opts.reduce((a, [, w]) => a + w, 0) + MARKET.anonWeight);
    for (const [n, w] of opts) {
      r -= w;
      if (r < 0) return n;
    }
    return null;
  },

  /** Roll sales from market.simTo up to `until` (minutes, clamped to the market hours). Returns the sales. */
  marketSimulate(until = this.clock.minutes) {
    const m = this.mkt();
    const sales = [];
    if (m.day !== this.dayIndex() || m.closed || !this.isMarketDay()) return sales;
    const end = Math.min(MARKET.close, Math.floor(until / MARKET.step) * MARKET.step);
    const perRoll = MARKET.step / 60;
    for (let t = Math.max(m.simTo, MARKET.open); t + MARKET.step <= end; t += MARKET.step) {
      m.simTo = t + MARKET.step;
      if (m.sold >= MARKET.dailyCap) continue;
      const rng = mulberry32(hashString(`${this.seed}:market:${this.dayIndex()}:${t}`));
      const present = this.marketPresent(t + MARKET.step / 2);
      for (let i = 0; i < m.display.length; i++) {
        const d = m.display[i];
        for (let r = 0; r < MARKET.rollsPerHour; r++) {
          const roll = rng(); // always drawn, so the day replays the same whatever sold out
          if (!goodStack(d) || m.sold >= MARKET.dailyCap) continue;
          if (roll >= this.marketChance(d, t, present) * perRoll) continue;
          sales.push(this.marketSell(i, this.marketBuyer(d.id, present, rng), t));
          if (!goodStack(m.display[i])) break;
        }
      }
    }
    m.simTo = Math.max(m.simTo, end);
    return sales;
  },

  /** One unit of display[i] sold to npc (or a stranger). */
  marketSell(i, npc, minute) {
    const m = this.mkt();
    const d = m.display[i];
    const price = this.marketPrice(d);
    const sale = { id: d.id, quality: d.quality || 0, price, buyer: npc, minute, pts: 0, loved: false };
    d.qty -= 1;
    if (d.qty <= 0) m.display[i] = null;
    m.till += price;
    m.sold += 1;
    m.top[sale.id] = (m.top[sale.id] || 0) + 1;
    m.total.sold += 1;
    m.total.gold += price;
    if (npc && this.relationships) {
      const t = tasteFor(this.npcData[npc], sale.id);
      const want = MARKET.friendPts[t === 'loved' ? 'loved' : t === 'liked' ? 'liked' : 'other'];
      const pts = Math.max(0, Math.min(want, MARKET.friendCap - (m.friends[npc] || 0)));
      if (pts) {
        this.relationships.add(npc, pts);
        m.friends[npc] = (m.friends[npc] || 0) + pts;
        sale.pts = pts;
      }
      if (t === 'loved') {
        sale.loved = true;
        this.flags['market.lovedSale'] = true;
        const known = this.relationships.get(npc).known;
        if (!known.loves.includes(sale.id)) known.loves.push(sale.id); // you saw them light up
      }
    }
    if (m.total.sold === 1) this.flags['market.firstSale'] = true;
    return sale;
  },

  /** Each ten minutes (wrapped festivalTick): sell, toast, close at four. */
  marketTick() {
    const m = this.mkt();
    if (m.day !== this.dayIndex() && (m.display.some(goodStack) || m.till > 0)) this.marketClose({ stale: true });
    if (!this.isMarketDay() || m.day !== this.dayIndex() || m.closed) return [];
    const sales = this.marketSimulate(this.clock.minutes);
    if (sales.length) this.marketAnnounce(sales);
    if (this.clock.minutes >= MARKET.close) {
      const r = this.marketClose();
      if (r.returned || r.held) this.game?.toast?.(r.held ? 'The market packed up. Your bag was full - the rest waits at your stall.' : 'The market packed up. Your unsold goods are back in your bag.', 3);
    }
    return sales;
  },

  /** Toast a batch of sales (first one by name). */
  marketAnnounce(sales) {
    const s = sales[0];
    const who = s.buyer ? this.npcData[s.buyer]?.short || s.buyer : 'A visitor from Hollowbrook';
    const more = sales.length > 1 ? ` (+${sales.length - 1} more)` : '';
    const first = this.mkt().total.sold === sales.length ? ' Your first market sale!' : '';
    this.game?.toast?.(`${who} bought your ${named(s.id, s.quality)}${s.loved ? ' - a favourite!' : '!'} +${sales.reduce((a, x) => a + x.price, 0)}g${more}${first}`, 2.8);
    this.game?.sfx?.('coin');
    for (const x of sales) this.game?.bus?.emit('market:sale', x);
    if (first) this.checkAchievements?.();
    this.checkQuests?.(); // the hidden Stallholder quest, market stat goals
  },

  /** Pack up: unsold goods go back to the bag; what doesn't fit waits at the stall. */
  marketClose({ stale = false } = {}) {
    const m = this.mkt();
    if (!stale && m.day === this.dayIndex() && !m.closed && this.isMarketDay()) this.marketSimulate(MARKET.close);
    let returned = 0;
    let held = 0;
    for (let i = 0; i < m.display.length; i++) {
      const d = m.display[i];
      m.display[i] = null;
      if (!goodStack(d)) continue;
      const left = this.inventory.add(d.id, d.qty, d.quality || 0);
      returned += d.qty - left;
      if (left > 0) {
        m.held.push({ id: d.id, qty: left, quality: d.quality || 0 });
        held += left;
      }
    }
    if (stale && m.till > 0) { // a market day that ended without a night ledger (only old or odd saves): pay now
      this.money += m.till;
      m.till = 0;
    }
    m.closed = true;
    return { returned, held };
  },

  /** Goods left at the stall because the bag was full. */
  marketCollectHeld() {
    const m = this.mkt();
    let n = 0;
    const keep = [];
    for (const s of m.held) {
      if (!goodStack(s)) continue;
      const left = this.inventory.add(s.id, s.qty, s.quality || 0);
      n += s.qty - left;
      if (left > 0) keep.push({ ...s, qty: left });
    }
    m.held = keep;
    return { ok: n > 0, n, msg: n ? `You pack ${n} item${n === 1 ? '' : 's'} back into your bag.${keep.length ? ' Your bag is full.' : ''}` : 'Your bag is full.' };
  },

  /** Night ledger (World.endDay): finish the day, return goods, add a "Market stall" line to the summary. */
  marketLedger(summary) {
    const m = this.mkt();
    if (m.day === this.dayIndex() && !m.closed) this.marketClose();
    if (m.till > 0) {
      const top = Object.entries(m.top).sort((a, b) => b[1] - a[1])[0]?.[0];
      summary.lines.push({ id: ITEMS[top] ? top : 'harvest_basket', qty: m.sold, quality: 0, value: m.till, label: 'Market stall' });
      summary.total += m.till;
    }
    m.till = 0;
    m.sold = 0;
    m.top = {};
    m.friends = {};
    return summary;
  },

  /** Today's takings so far (for the stall screen). */
  marketTodayInfo() {
    const m = this.mkt();
    const today = m.day === this.dayIndex();
    return { sold: today ? m.sold : 0, till: today ? m.till : 0, cap: MARKET.dailyCap, present: this.marketPresent(this.clock.minutes).length };
  },

  // ---- Bram's river cart -------------------------------------------------------------------------
  marketWeek() {
    return Math.floor((this.dayIndex() - 1) / 7);
  },

  /** What has been taken from the cart this week (starts afresh every Monday). */
  cartWeek() {
    const m = this.mkt();
    if (m.cart?.week !== this.marketWeek()) m.cart = { week: this.marketWeek(), bought: 0, swapped: false };
    return m.cart;
  },

  /** The find of the week: { item, price, stock, left }. */
  marketFind() {
    const rng = mulberry32(hashString(`${this.seed}:river-find:${this.marketWeek()}`));
    const f = TRADER_FINDS[Math.floor(rng() * TRADER_FINDS.length)];
    return { ...f, left: Math.max(0, f.stock - this.cartWeek().bought) };
  },

  /** The cart as the shop screen shows it: the week's stock, then the find while any are left (entry.left counts down). */
  marketCartEntries() {
    const { item, price, left } = this.marketFind();
    return [...this.marketTraderStock(), ...(left > 0 ? [{ item, price, find: true, left }] : [])];
  },

  /** Told by the shop screen after a sale of the find. */
  marketFindSold(qty) {
    const f = this.marketFind();
    this.cartWeek().bought += Math.min(f.left, Math.max(0, qty | 0));
    return this.marketFind().left;
  },

  /** This week's swap: { want: { item, qty }, offer: { item, qty }, done }. Same seed and week, same swap. */
  marketBarter() {
    const rng = mulberry32(hashString(`${this.seed}:river-swap:${this.marketWeek()}`));
    const season = this.clock.seasonKey;
    const monday = this.clock.day - this.clock.weekday; // the whole week shares one swap
    const wants = barterWants(season, monday);
    const want = wants[Math.floor(rng() * wants.length)];
    if (!want) return null;
    const price = ITEMS[want].price;
    const goal = BARTER.min + rng() * (BARTER.max - BARTER.min);
    const qty = Math.max(BARTER.qty[0], Math.min(BARTER.qty[1], Math.round(goal / price)));
    const value = price * qty;
    const seeds = TRADER_SEEDS.filter((e) => !e.seasons.includes(season)).map((e) => ({ item: e.item, worth: e.price }));
    const amount = (o) => Math.min(BARTER.maxOffer, Math.floor((value * BARTER.shopMult) / o.worth), Math.floor(value / Math.max(1, ITEMS[o.item].price)));
    const offers = [...BARTER_OFFERS, ...shuffled(seeds, rng).slice(0, BARTER_OFFERS.length)].filter((o) => o.item !== want && amount(o) >= 1 && amount(o) * o.worth >= value); // always a kind deal at shop prices
    const offer = offers[Math.floor(rng() * offers.length)];
    if (!offer) return null;
    return { want: { item: want, qty }, offer: { item: offer.item, qty: amount(offer) }, done: this.cartWeek().swapped };
  },

  /** Make the swap. The bag is put back exactly as it was if the offer would not fit. */
  doMarketBarter() {
    const b = this.marketBarter();
    if (this.marketStatus() !== 'open') return { ok: false, msg: 'The river cart is closed.' };
    if (!b || b.done) return { ok: false, msg: 'One swap a week. Bram shakes on it and means it.' };
    if (!this.inventory.has(b.want.item, b.want.qty)) return { ok: false, msg: `Bram needs ${b.want.qty} ${named(b.want.item)}. You have ${this.inventory.count(b.want.item)}.` };
    const before = this.inventory.slots.map((s) => (s ? { ...s } : null));
    this.inventory.remove(b.want.item, b.want.qty); // lowest quality first
    if (!this.inventory.canAdd(b.offer.item, b.offer.qty, 0)) {
      this.inventory.slots = before;
      return { ok: false, msg: 'Your bag is full. Make some room and come back.' };
    }
    this.giveItem(b.offer.item, b.offer.qty, 0);
    this.cartWeek().swapped = true;
    return { ok: true, msg: `A fair swap: ${b.offer.qty} ${named(b.offer.item)}.` };
  },

  /** This week's stock: out-of-season seeds, a wild thing out of season, a past festival's keepsake. */
  marketTraderStock() {
    const season = this.clock.seasonKey;
    const rng = mulberry32(hashString(`${this.seed}:river-cart:${this.marketWeek()}`));
    const pick = (list, n) => shuffled(list, rng).slice(0, n);
    const seeds = pick(TRADER_SEEDS.filter((e) => !e.seasons.includes(season)), TRADER_PICKS.seeds);
    const pantry = pick(TRADER_PANTRY.filter((e) => !e.seasons.includes(season)), TRADER_PICKS.pantry);
    const past = TRADER_KEEPSAKES.filter((k) => this.clock.year > 1 || SEASONS.indexOf(k.season) < this.clock.season);
    const keep = pick(past, TRADER_PICKS.keepsake);
    return [...seeds, ...pantry, ...keep].filter((e) => ITEMS[e.item]).map(({ item, price }) => ({ item, price }));
  },

  /** The recipe card on the cart this week (only some weeks, and only ones you don't know). */
  marketRecipe() {
    const rng = mulberry32(hashString(`${this.seed}:river-recipe:${this.marketWeek()}`));
    if (rng() >= 0.5) return null;
    const open = TRADER_RECIPES.filter((r) => DISHES[r.dish] && !this.knownDishes?.has(r.dish));
    if (!open.length) return null;
    const r = open[Math.floor(rng() * open.length)];
    return { ...r, name: DISHES[r.dish].name };
  },

  buyMarketRecipe() {
    const r = this.marketRecipe();
    if (!r) return { ok: false, msg: 'No recipe cards this week.' };
    if (this.marketStatus() !== 'open') return { ok: false, msg: 'The river cart is closed.' };
    if (this.money < r.price) return { ok: false, msg: `The card is ${r.price}g.` };
    this.money -= r.price;
    this.knownDishes.add(r.dish);
    return { ok: true, msg: `You learned to cook ${r.name}!` };
  },

  // ---- the stalls on the map ---------------------------------------------------------------------
  /** Per frame (wrapped minesRender): what the two stalls show. */
  marketRender() {
    const map = this.map;
    if (!map || map.id !== 'village') return;
    const day = this.isMarketDay();
    const min = this.clock.minutes;
    const up = day && min >= MARKET.staff.bram.time && min < MARKET.close;
    const m = this.mkt();
    for (const o of map.objects) {
      if (o.interact?.kind !== 'market') continue;
      if (!up) {
        o.market = null;
        continue;
      }
      if (o.interact.stall === 'trader') {
        const key = `${this.marketWeek()}:${this.cartWeek().bought}`;
        if (this._traderIcons?.key !== key) this._traderIcons = { key, items: this.marketCartEntries().map((e) => e.item) };
        o.market = { role: 'trader', open: min >= MARKET.open, items: this._traderIcons.items };
      } else {
        const items = m.day === this.dayIndex() && !m.closed ? m.display.filter(goodStack).map((d) => d.id) : [];
        o.market = { role: 'yours', open: min >= MARKET.open, items };
      }
    }
  },

  // ---- saves ------------------------------------------------------------------------------------
  serializeMarket() {
    const m = this.mkt();
    return JSON.parse(JSON.stringify(m));
  },

  loadMarket(d) {
    const m = blankMarket();
    if (d && typeof d === 'object') {
      if (Number.isFinite(d.day)) m.day = d.day;
      if (Array.isArray(d.display)) {
        for (let i = 0; i < MARKET.slots; i++) {
          const s = d.display[i];
          m.display[i] = goodStack(s) ? { id: s.id, qty: Math.floor(s.qty), quality: s.quality | 0, step: Math.max(0, Math.min(PRICE_STEPS.length - 1, s.step | 0)) } : null;
        }
        // a save from a build with more slots: nothing is lost, the extras wait at the stall
        for (const s of d.display.slice(MARKET.slots)) if (goodStack(s)) m.held.push({ id: s.id, qty: Math.floor(s.qty), quality: s.quality | 0 });
      }
      if (Number.isFinite(d.simTo)) m.simTo = d.simTo;
      if (Number.isFinite(d.till)) m.till = Math.max(0, d.till);
      if (Number.isFinite(d.sold)) m.sold = Math.max(0, d.sold);
      if (d.top && typeof d.top === 'object') m.top = { ...d.top };
      if (d.friends && typeof d.friends === 'object') m.friends = { ...d.friends };
      m.closed = !!d.closed;
      if (Array.isArray(d.held)) m.held.push(...d.held.filter(goodStack).map((s) => ({ id: s.id, qty: Math.floor(s.qty), quality: s.quality | 0 })));
      if (d.total) m.total = { sold: +d.total.sold || 0, gold: +d.total.gold || 0 };
      if (Number.isFinite(d.cart?.week)) m.cart = { week: d.cart.week, bought: Math.max(0, Math.floor(+d.cart.bought || 0)), swapped: d.cart.swapped === true };
    }
    this.market = m;
  },
};

/** Install onto World.prototype, wrapping a few existing methods (each wrapper calls the original). */
export function installMarket(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(MarketMethods)) W[k] = fn;
  const wrap = (name, make) => {
    const base = W[name];
    W[name] = make(base);
  };
  wrap('dayInfo', (base) => function dayInfo() {
    const d = base.call(this);
    if (!d.festival && this.isMarketDay()) d.market = { visits: this.marketVisits(!!d.raining) };
    return d;
  });
  wrap('festivalTick', (base) => function festivalTick() {
    base.call(this);
    this.marketTick();
  });
  wrap('minesRender', (base) => function minesRender() {
    base.call(this);
    this.marketRender();
  });
  wrap('storyStat', (base) => function storyStat(name) {
    if (name === 'marketSold') return this.mkt().total.sold;
    if (name === 'marketGold') return this.mkt().total.gold;
    return base.call(this, name);
  });
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.market = this.serializeMarket();
    return s;
  });
  wrap('load', (base) => function load(state) {
    this.loadMarket(state?.market);
    return base.call(this, state);
  });
}
