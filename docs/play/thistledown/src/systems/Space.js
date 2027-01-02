// T6 space: your CubeSats (registration, Sunday rideshare launch, commissioning, passes) and your sky log.
// Pure logic. Time is absolute game minutes: dayIndex * 1440 + clock minutes (night minutes run past 1440).
import { SATELLITES, SKY, PASS_MINUTES, COMMISSION_DAYS, NIGHT, CLEAR_WEATHER } from '../data/space.js';
import { hashString } from '../core/util.js';

export class Orbit {
  constructor() {
    this.sats = []; // { id, type, state, launchDay, readyDay, contacts, lastContact, reportDay, fee }
    this.logged = []; // SKY ids, in the order you logged them
    this.nextId = 1;
  }

  get(id) {
    return this.sats.find((s) => s.id === id) || null;
  }

  activeOf(type) {
    return this.sats.find((s) => s.type === type && s.state === 'active') || null;
  }

  register(type, launchDay, fee) {
    if (!SATELLITES[type]) return null;
    const s = { id: `sat${this.nextId++}`, type, state: 'registered', launchDay, readyDay: launchDay + COMMISSION_DAYS, contacts: 0, lastContact: null, reportDay: -1, fee };
    this.sats.push(s);
    return s;
  }

  cancel(id) {
    const s = this.get(id);
    if (!s || s.state !== 'registered') return null;
    this.sats = this.sats.filter((x) => x !== s);
    return s;
  }

  /** A new day began. Returns { launched: [sat], ready: [sat] }. */
  newDay(day) {
    const launched = [];
    const ready = [];
    for (const s of this.sats) {
      if (s.state === 'registered' && day >= s.launchDay) {
        s.state = 'commissioning';
        launched.push(s);
      }
      if (s.state === 'commissioning' && day >= s.readyDay) {
        s.state = 'active';
        ready.push(s);
      }
    }
    return { launched, ready };
  }

  /** Minutes of day this satellite comes over (each orbit is shifted a little per satellite). */
  passTimes(s) {
    const shift = (hashString(`pass|${s.id}`) % 41) - 20;
    return SATELLITES[s.type].passes.map((m) => (m + shift + 1440) % 1440).sort((a, b) => a - b);
  }

  /** Passes that END inside (from, to], absolute minutes. */
  passesEnding(s, from, to) {
    const out = [];
    const d0 = Math.floor(from / 1440) - 1;
    const d1 = Math.floor(to / 1440) + 1;
    for (let d = d0; d <= d1; d++) {
      for (const m of this.passTimes(s)) {
        const end = d * 1440 + m + PASS_MINUTES;
        if (end > from && end <= to) out.push(end - PASS_MINUTES);
      }
    }
    return out.sort((a, b) => a - b);
  }

  /** The pass in progress at absolute minute `t` (start, progress 0..1), or null. */
  passAt(s, t) {
    for (const start of this.passesEnding(s, t - 1, t + PASS_MINUTES)) if (t >= start && t < start + PASS_MINUTES) return { start, progress: (t - start) / PASS_MINUTES };
    return null;
  }

  /** Next pass start at or after absolute minute t. */
  nextPass(s, t) {
    return this.passesEnding(s, t + PASS_MINUTES - 1, t + 1440 + PASS_MINUTES)[0] ?? null;
  }

  // ---- sky ---------------------------------------------------------------------------
  /**
   * What the telescope shows. ctx: { minutes, season, day, weather, deepSky, satOverhead }.
   * Returns { ok, why, objects: [ids] }.
   */
  sky(ctx) {
    const m = ctx.minutes;
    if (m < NIGHT.from || m >= NIGHT.to) return { ok: false, why: 'Come back after dark - from 8 pm.', objects: [] };
    if (!CLEAR_WEATHER.has(ctx.weather)) return { ok: false, why: 'Too cloudy tonight. Try the next clear night.', objects: [] };
    const dark = ctx.day <= 6 || ctx.day >= 24;
    const objects = [];
    for (const [id, o] of Object.entries(SKY)) {
      if (o.kind === 'satellite') {
        if (ctx.satOverhead) objects.push(id);
        continue;
      }
      if (o.seasons && !o.seasons.includes(ctx.season)) continue;
      if (o.days && (ctx.day < o.days[0] || ctx.day > o.days[1])) continue;
      if (o.hours && (m < o.hours[0] || m >= o.hours[1])) continue;
      if (o.dark && !dark) continue;
      if (o.deep && !ctx.deepSky) continue;
      objects.push(id);
    }
    return { ok: true, why: null, objects };
  }

  log(id) {
    if (!SKY[id] || this.logged.includes(id)) return false;
    this.logged.push(id);
    return true;
  }

  serialize() {
    return { sats: this.sats.map((s) => ({ ...s })), logged: [...this.logged], nextId: this.nextId };
  }

  static from(data) {
    const o = new Orbit();
    if (!data || typeof data !== 'object') return o;
    for (const s of Array.isArray(data.sats) ? data.sats : []) {
      if (!s || !SATELLITES[s.type] || !['registered', 'commissioning', 'active'].includes(s.state)) continue;
      o.sats.push({
        id: String(s.id), type: s.type, state: s.state, launchDay: +s.launchDay || 0, readyDay: +s.readyDay || 0,
        contacts: +s.contacts || 0, lastContact: Number.isFinite(s.lastContact) ? s.lastContact : null, reportDay: Number.isFinite(s.reportDay) ? s.reportDay : -1, fee: +s.fee || 0,
      });
    }
    o.logged = Array.isArray(data.logged) ? data.logged.filter((id) => SKY[id]) : [];
    o.nextId = Math.max(+data.nextId || 1, o.sats.length + 1);
    return o;
  }
}
