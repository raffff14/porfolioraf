// M4 fishing: what bites, when, and the reel fight. Pure logic (the FishingScene only draws and reads input).
// The fight: hold the button to reel. Reeling raises line tension, letting go lowers it; the fish tugs it around.
// Keep tension inside the safe band to bring the fish in (progress fills); outside it, the fish gains line.
// Tension at the top snaps the line; slack for too long and the fish shakes the hook.
import { FISH, BAIT_BITE_MULT } from '../data/fish.js';
import { LEGENDS, MOOD_SECONDS } from '../data/legends.js'; // Phase 4

/** A fish's data: ordinary (FISH) or an Old One (LEGENDS, never in the bite table below). */
export const fishData = (id) => FISH[id] || LEGENDS[id] || null;

/** Fish that could bite here and now. ctx: { water, season, minutes, weather } */
export function candidates(ctx) {
  const wet = ctx.weather === 'rain' || ctx.weather === 'storm';
  return Object.entries(FISH)
    .filter(([, f]) => f.water.includes(ctx.water) && f.seasons.includes(ctx.season))
    .filter(([, f]) => ctx.minutes >= f.hours[0] && ctx.minutes < f.hours[1])
    .filter(([, f]) => f.weather === 'any' || (f.weather === 'rain' ? wet : !wet))
    .map(([id]) => id);
}

export function pickFish(ctx, rng) {
  const ids = candidates(ctx);
  if (!ids.length) return null;
  const w = ids.map((id) => (FISH[id].rare ? 0.15 : 1) / FISH[id].difficulty);
  let r = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ids.length; i++) {
    if (r < w[i]) return ids[i];
    r -= w[i];
  }
  return ids[ids.length - 1];
}

/** Seconds until a bite (real time in the fishing screen). luck: the day's fishBite multiplier (data/luck.js). */
export function biteDelay(rng, { bait = false, luck = 1 } = {}) {
  return (2 + rng() * 5) * (bait ? BAIT_BITE_MULT : 1) * (luck > 0 ? luck : 1);
}
export const HOOK_WINDOW = 0.9; // seconds to react to the bite

export function fishSize(id, rng) {
  const [a, b] = fishData(id).size;
  return Math.round(a + (b - a) * rng() ** 1.6);
}

export class ReelFight {
  /** opts: { bandBonus (0..0.1), rng } */
  constructor(fishId, { bandBonus = 0, rng = Math.random } = {}) {
    const f = fishData(fishId);
    this.fish = fishId;
    this.d = f.difficulty;
    this.behavior = f.behavior;
    this.moods = f.moods || null; // Phase 4: an Old One changes its temper during the fight
    this.rng = rng;
    this.tension = 0.4;
    this.progress = 0.25;
    this.state = 'fighting'; // 'caught' | 'snapped' | 'escaped'
    this.width = Math.max(0.14, 0.34 - 0.035 * this.d) + bandBonus;
    this.center = 0.55;
    this.slack = 0;
    this.time = 0;
    this.nextTug = 0.8;
    this.pull = 0; // the fish's current pull on the line (-1..1), for drawing
    this.perfect = true; // never left the band
  }

  get band() {
    return { lo: Math.max(0.05, this.center - this.width / 2), hi: Math.min(0.95, this.center + this.width / 2) };
  }

  get inBand() {
    const b = this.band;
    return this.tension >= b.lo && this.tension <= b.hi;
  }

  update(dt, reeling) {
    if (this.state !== 'fighting') return this.state;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const k = 0.6 + 0.2 * this.d;
    if (this.moods) this.behavior = this.moods[Math.floor(this.time / MOOD_SECONDS) % this.moods.length];
    // the fish
    let tug = 0;
    if (this.behavior === 'steady') tug = Math.sin(this.time * 2.1) * 0.12;
    else if (this.behavior === 'sinker') tug = 0.14 + Math.sin(this.time * 1.3) * 0.05;
    this.nextTug -= dt;
    if (this.nextTug <= 0) {
      if (this.behavior === 'darting') {
        this.tension += (this.rng() < 0.5 ? -1 : 1) * 0.07 * k;
        this.nextTug = 0.5 + this.rng() * 0.7;
      } else if (this.behavior === 'burst') {
        this.tension += 0.12 * k;
        this.nextTug = 1.8 + this.rng() * 1.4;
      } else this.nextTug = 1;
    }
    if (this.behavior === 'darting') this.center = 0.55 + Math.sin(this.time * 0.9) * 0.12; // the sweet spot wanders
    this.pull = Math.max(-1, Math.min(1, tug * 4));
    // you
    this.tension += ((reeling ? 0.6 : -0.5) + tug * k) * dt;
    if (this.tension >= 1) {
      this.tension = 1;
      return (this.state = 'snapped');
    }
    if (this.tension <= 0) {
      this.tension = 0;
      this.slack += dt;
      if (this.slack > 1.2) return (this.state = 'escaped');
    } else this.slack = 0;
    if (this.inBand) this.progress += (0.17 - 0.016 * this.d) * dt;
    else {
      this.progress -= 0.1 * dt;
      this.perfect = false;
    }
    if (this.progress >= 1) {
      this.progress = 1;
      return (this.state = 'caught');
    }
    if (this.progress <= 0) {
      this.progress = 0;
      return (this.state = 'escaped');
    }
    return this.state;
  }
}

/** 0 normal, 1 silver (big for its kind), 2 gold (perfect fight). */
export function catchQuality(id, size, perfect) {
  if (perfect) return 2;
  const [a, b] = fishData(id).size;
  return size >= a + (b - a) * 0.75 ? 1 : 0;
}
