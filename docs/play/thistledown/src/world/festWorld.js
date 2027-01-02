// Phase 4 festivals, the World side: letters before a festival, Kite Day, Glow-Moth Evening and Quilting Day, and the
// village quilt. The festival engine itself (stations, contests, twists, shops) stays in storyWorld.js.
//
// Saved under one key, `festYears`: { told: { festivalId: year }, quilt: { rows: [{ year, sq }] }, sewn }
//   told   the last year each festival's letter came       sewn   this winter's square, until it hangs with the rest
//   sq     your square that year ({ c, p, m, col }: colour, pattern, material, column) or null if you sewed none
// Nothing here draws from a shared rng: your square's place in the row comes from the seed and the year.
import { FESTIVALS, FESTIVAL_ORDER, festivalOn } from '../data/festivals.js';
import { themeOf, LETTER_DAYS, KITE_SHAPES, KITE_TAILS, KITE_PAPERS, QUILT_COLORS, QUILT_PATTERNS, QUILT_STUFF, QUILT_POINTS, QUILT_HELPERS, QUILT_COLS } from '../data/festivalYears.js';
import { ITEMS } from '../data/items.js';
import { WEATHER } from '../systems/Weather.js';
import { hashString } from '../core/util.js';
import { OBJECT_TYPES } from './objects.js';
import { invalidate } from './MapState.js';
import { festivalVisit } from './storyWorld.js';
import { weddingDayOk, nextWeddingDay, dateOf } from './romanceWorld.js';

const QUILT_DAY = FESTIVALS.quilting_day;
const GLOW_UNTIL = 26 * 60;
/** Where the glow-moths of the festival drift (pictures only: the ones you can hold are the dell's own swarms). */
const GLOW_SPOTS = {
  dell: [[10, 12], [14, 10], [18, 15], [21, 17], [25, 15], [29, 14], [24, 20], [15, 20], [11, 17], [28, 18]],
  green: [[12, 24], [17, 22], [22, 25], [26, 23], [33, 26], [36, 22], [25, 30], [18, 29], [31, 31], [40, 23]],
};

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);

function cleanSquare(sq) {
  if (!isObj(sq) || !own(QUILT_COLORS, sq.c) || !own(QUILT_PATTERNS, sq.p)) return null;
  const m = QUILT_STUFF.some(([id]) => id === sq.m) ? sq.m : QUILT_STUFF[0][0];
  return { c: sq.c, p: sq.p, m, col: Number.isInteger(sq.col) && sq.col >= 0 && sq.col < QUILT_COLS ? sq.col : 0 };
}

/** Anything missing or odd in a save falls back safely. */
export function cleanFestYears(s) {
  const out = { told: {}, quilt: { rows: [] }, sewn: null };
  if (!isObj(s)) return out;
  if (isObj(s.told)) for (const id of FESTIVAL_ORDER) if (Number.isInteger(s.told[id])) out.told[id] = s.told[id];
  const seen = new Set();
  for (const r of Array.isArray(s.quilt?.rows) ? s.quilt.rows : []) {
    if (!isObj(r) || !Number.isInteger(r.year) || r.year < 1 || seen.has(r.year)) continue;
    seen.add(r.year);
    out.quilt.rows.push({ year: r.year, sq: cleanSquare(r.sq) });
  }
  out.quilt.rows.sort((a, b) => a.year - b.year);
  const sq = cleanSquare(s.sewn);
  if (sq && Number.isInteger(s.sewn.year)) out.sewn = { year: s.sewn.year, ...sq };
  return out;
}

const FestMethods = {
  festYearsState() {
    this._festYears ||= cleanFestYears(null);
    return this._festYears;
  },

  // ---- letters ------------------------------------------------------------------------------------------------
  /** This morning's festival letters: a themed year's, LETTER_DAYS ahead, and the small festivals' own. Once a year each. */
  festivalLetters() {
    const st = this.festYearsState();
    const { year, seasonKey, day } = this.clock;
    const notes = [];
    for (const id of FESTIVAL_ORDER) {
      const f = FESTIVALS[id];
      if (f.season !== seasonKey || st.told[id] === year) continue;
      const left = f.day - day;
      if (left <= 0 || festivalOn(f.season, f.day, { lanterns: this.lanternsLit() }) !== id) continue;
      const theme = id === 'lantern_night' && !this.flags['night.attended'] ? null : themeOf(id, year);
      const text = theme ? left <= LETTER_DAYS && theme.letter : f.letter && left <= f.letter.days && f.letter.text;
      if (!text) continue;
      st.told[id] = year;
      notes.push(text.replaceAll('{place}', this.festivalMapId(id) === 'dell' ? 'in Glimmer Dell' : 'on Hollow Green'));
    }
    return notes;
  },

  /** A wedding booked (in an older save) for a day that is a small festival now moves to the next free day. */
  moveWeddingOffFestival() {
    const w = this.romance?.wedding;
    if (!w || w.done || w.day < this.dayIndex() || weddingDayOk(w.day)) return [];
    const from = dateOf(w.day);
    const f = FESTIVALS[festivalOn(from.seasonKey, from.day)];
    if (!f?.light) return [];
    w.day = nextWeddingDay(w.day + 1);
    const to = dateOf(w.day);
    return [`A note from Aldous: your wedding had landed on ${f.name}, so I have moved it to ${to.seasonKey} ${to.day}. The Green will be all yours.`];
  },

  // ---- Kite Day -------------------------------------------------------------------------------------------------
  canBuildKite() {
    if (this.festivalHere()?.id !== 'kite_day') return { ok: false, msg: 'The kite table is only out on Kite Day.' };
    if (this.festState().kite) return { ok: false, msg: 'You have built your kite. Go and fly it!' };
    if (!Object.values(KITE_SHAPES).every((s) => this.inventory.canAdd(s.item))) return { ok: false, msg: 'Your bag is full. Make room for a kite first, Tobin will wait.' };
    return { ok: true };
  },

  buildKite(shape, tail, paper) {
    const ready = this.canBuildKite();
    if (!ready.ok) return ready;
    if (!own(KITE_SHAPES, shape) || !own(KITE_TAILS, tail) || !own(KITE_PAPERS, paper)) return { ok: false, msg: 'Tobin scratches his head. Try again?' };
    this.festState().kite = { shape, tail, paper };
    this.giveItem(KITE_SHAPES[shape].item, 1);
    return { ok: true, msg: `${KITE_PAPERS[paper].name} paper, ${KITE_TAILS[tail].name.toLowerCase()}: a ${ITEMS[KITE_SHAPES[shape].item].name}, and it is yours. See Pip about the sky.` };
  },

  // ---- Quilting Day -----------------------------------------------------------------------------------------------
  /** { ok, stuff: [{ id, qty, label }] }: what is in the bag to sew with. */
  canSewSquare() {
    if (this.festivalHere()?.id !== 'quilting_day') return { ok: false, msg: 'The sewing frame is only out on Quilting Day.' };
    if (this.festYearsState().sewn?.year === this.clock.year) return { ok: false, msg: 'Your square is sewn in. It looks well there.' };
    const stuff = QUILT_STUFF.filter(([id, qty]) => this.inventory.has(id, qty)).map(([id, qty]) => ({ id, qty, label: `${qty} ${ITEMS[id].name}` }));
    if (!stuff.length) return { ok: false, msg: `Bring ${QUILT_STUFF.map(([id, qty]) => `${qty} ${ITEMS[id].name}`).join(' or ')} to sew with.` };
    return { ok: true, stuff };
  },

  sewSquare(m, c, p) {
    const ready = this.canSewSquare();
    if (!ready.ok) return ready;
    const pick = ready.stuff.find((s) => s.id === m);
    if (!pick || !own(QUILT_COLORS, c) || !own(QUILT_PATTERNS, p)) return { ok: false, msg: 'The thread has tangled. Try again?' };
    this.inventory.remove(m, pick.qty);
    const year = this.clock.year;
    this.festYearsState().sewn = { year, c, p, m, col: hashString(`quilt|${this.seed}|${year}`) % QUILT_COLS };
    for (const id of QUILT_HELPERS) if (this.npcData[id]) this.relationships.add(id, QUILT_POINTS);
    this.dressQuilt(this.map);
    const line = QUILT_PATTERNS[p].line;
    return { ok: true, msg: `${line[0].toUpperCase()}${line.slice(1)} in ${QUILT_COLORS[c].name.toLowerCase()}, sewn in with everyone else's. The quilt hangs in the village by morning.` };
  },

  /** The morning after Quilting Day the village's new row is hung up, with your square in it if you sewed one. */
  hangQuiltRow() {
    const { year, seasonKey, day } = this.clock;
    if (seasonKey !== QUILT_DAY.season || day !== QUILT_DAY.day + 1) return [];
    const st = this.festYearsState();
    if (st.quilt.rows.some((r) => r.year === year)) return [];
    const { year: sewnIn, ...sq } = st.sewn || {};
    const mine = sewnIn === year;
    st.quilt.rows.push({ year, sq: mine ? sq : null });
    this.flags['quilt.hung'] = true;
    if (this.map?.id === 'village') this.refreshMaps();
    else this.maps.delete('village'); // only the square changes
    return [`The village quilt is hanging in the square, with a new row for this winter.${mine ? ' You can find your square from across the street.' : ''}`];
  },

  quiltLines() {
    const rows = this.festYearsState().quilt.rows;
    const mine = rows.filter((r) => r.sq).slice(-3);
    const lines = [rows.length > 1 ? `The village quilt. ${rows.length} rows now, one for each Quilting Day.` : 'The village quilt. One row so far, with a square from every house.'];
    for (const { year, sq } of mine) lines.push(`Year ${year}: ${QUILT_PATTERNS[sq.p].line} in ${QUILT_COLORS[sq.c].name.toLowerCase()}, sewn with ${QUILT_STUFF.find(([id]) => id === sq.m)[2]}. That one is yours.`);
    if (!mine.length) lines.push('Agnes has left room in the hem. There will be a square for you next winter.');
    return lines;
  },

  /** Give the quilt objects on a map their rows (the sprite and the Look text read them). */
  dressQuilt(map) {
    for (const o of map?.objects || []) {
      if (o.type === 'village_quilt') {
        o.quilt = this.festYearsState().quilt.rows;
        o.interact = { ...o.interact, lines: this.quiltLines() };
      } else if (o.type === 'quilt_frame') {
        const { year, ...sq } = this.festYearsState().sewn || {};
        o.quilt = [{ year: this.clock.year, sq: year === this.clock.year ? sq : null }];
        invalidate(map);
      }
    }
  },

  // ---- Glow-Moth Evening ----------------------------------------------------------------------------------------
  glowMapNow() {
    const m = this.clock.minutes;
    if (m < FESTIVALS.glow_evening.open || m >= GLOW_UNTIL) return null;
    return this.festivalToday()?.id === 'glow_evening' ? this.festivalMapId('glow_evening') : null;
  },

  /** Put the festival's moths on its map, or take them away again. Idempotent; never saved. */
  dressGlow(map) {
    if (!map || !GLOW_SPOTS[map.id]) return;
    const on = this.glowMapNow() === map.id;
    if (!!map.glowing === on) return;
    map.glowing = on;
    map.objects = map.objects.filter((o) => !o.festRuntime);
    if (on) {
      const def = OBJECT_TYPES.glow_moths;
      for (const [x, y] of GLOW_SPOTS[map.id]) {
        if (map.objects.some((o) => x >= o.tx && x < o.tx + o.fw && y >= o.ty && y < o.ty + o.fh)) continue;
        map.objects.push({
          id: `${map.id}:fest_moths:${x},${y}`, type: 'glow_moths', tx: x, ty: y, fw: def.fw, fh: def.fh, solid: false, variant: 0,
          interact: null, name: null, data: {}, openings: null, fadeBehind: false, interactArea: null, festRuntime: true,
        });
      }
    }
    invalidate(map);
  },

  glowTick() {
    for (const id of Object.keys(GLOW_SPOTS)) if (this.maps.has(id)) this.dressGlow(this.maps.get(id));
  },
};

/** Is a cached map dressed for another day's festival? */
function stale(world, id) {
  const map = world.maps.get(id);
  const arg = map && world.mapArg(id);
  if (arg === undefined) return false;
  const [fest, theme] = String(arg || '').split('@');
  return (map.festival || '') !== fest || (id === 'green' && (map.festTheme || '') !== (theme || ''));
}

export function installFest(World) {
  Object.assign(World.prototype, FestMethods);
  const W = World.prototype;
  const wrap = (name, make) => {
    W[name] = make(W[name]);
  };
  wrap('storyMorning', (base) => function storyMorning() {
    const first = this.moveWeddingOffFestival();
    if (this.map?.id !== 'dell' && stale(this, 'dell')) this.maps.delete('dell');
    const notes = base.call(this);
    return [...first, ...notes, ...this.hangQuiltRow(), ...this.festivalLetters()];
  });
  // someone who fell asleep on a festival map finds it cleared away the next time they come
  wrap('enter', (base) => function enter(id, ...rest) {
    if (stale(this, id)) this.maps.delete(id);
    return base.call(this, id, ...rest);
  });
  wrap('storyEnter', (base) => function storyEnter(map) {
    this.dressGlow(map);
    return base.call(this, map);
  });
  wrap('festivalTick', (base) => function festivalTick() {
    const r = base.call(this);
    this.glowTick();
    return r;
  });
  wrap('decorateMap', (base) => function decorateMap(map) {
    const r = base.call(this, map);
    if (map.id === 'rise' && map.festival) map.festTheme = this.festivalTheme(map.festival)?.id;
    this.dressQuilt(map);
    return r;
  });
  // on the festival evening the dell's own swarms are out from dusk (rain still keeps them in)
  wrap('mothsOut', (base) => function mothsOut() {
    return base.call(this) || (this.glowMapNow() === 'dell' && !WEATHER[this.weather.today]?.waters);
  });
  // a spouse goes to a small festival from the farmhouse and comes home to it
  wrap('dayInfo', (base) => function dayInfo() {
    const d = base.call(this);
    const id = d.festival?.light && !this.rom().wedding?.done && this.spouseId();
    const plan = id && d.festival.visits[id] && this.spousePlan({ ...d, festival: null });
    if (plan) d.overrides = { ...(d.overrides || {}), [id]: festivalVisit(plan, d.festival.visits[id]) };
    return d;
  });
  wrap('festivalOptions', (base) => function festivalOptions(station) {
    const out = base.call(this, station);
    const id = this.festivalHere()?.id;
    if (id === 'kite_day') {
      const built = !!this.festState().kite;
      if (station === 'host') out.push({ label: built ? 'Your kite is built' : 'Build a kite', value: 'kite_build', enabled: !built });
      if (station === 'game' && !built) return out.map((o) => (o.value === 'game' ? { ...o, label: 'Fly a kite (build one with Tobin first)', enabled: false } : o));
    }
    if (id === 'quilting_day' && ['host', 'quilt'].includes(station)) {
      const sewn = this.festYearsState().sewn?.year === this.clock.year;
      out.push({ label: sewn ? 'Your square is sewn in' : 'Sew a square', value: 'quilt_sew', enabled: !sewn });
    }
    return out;
  });
  wrap('minigameStart', (base) => function minigameStart() {
    if (this.festivalHere()?.id !== 'kite_day') return base.call(this);
    const { kite } = this.festState();
    if (!kite) return { ok: false, msg: 'You need a kite first. Tobin has the paper and the sticks.' };
    const r = base.call(this);
    return r.ok ? { ...r, opts: { ...kite } } : r;
  });
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.festYears = JSON.parse(JSON.stringify(this.festYearsState()));
    return s;
  });
  wrap('load', (base) => function load(state) {
    this._festYears = cleanFestYears(state?.festYears); // before the maps are built
    return base.call(this, state);
  });
}
