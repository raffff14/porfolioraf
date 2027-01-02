// M8 ambience: filtered-noise beds (rain, storm, wind, water, fire, cave air) plus randomised little events
// (bird chirps, crickets, drips, crackles, thunder, bubbles), all driven by levels 0..1. Synthesised only.
import { noiseBuffer, renderLayers } from './synth.js';

export const LAYER_IDS = ['birds', 'crickets', 'wind', 'rain', 'storm', 'water', 'cave', 'fire', 'surf', 'gulls']; // surf, gulls: Wendmouth Strand

/** Continuous beds: looping noise through a filter, optionally with a slow LFO on the filter frequency. */
export const BEDS = {
  rain: { color: 'white', filter: { type: 'bandpass', freq: 1700, q: 0.45 }, gain: 0.13 },
  storm: { color: 'brown', filter: { type: 'lowpass', freq: 520 }, gain: 0.32, lfo: { rate: 0.11, depth: 160 } },
  wind: { color: 'pink', filter: { type: 'bandpass', freq: 520, q: 0.9 }, gain: 0.16, lfo: { rate: 0.07, depth: 300 } },
  water: { color: 'pink', filter: { type: 'bandpass', freq: 950, q: 1.4 }, gain: 0.07, lfo: { rate: 0.9, depth: 240 } },
  fire: { color: 'brown', filter: { type: 'lowpass', freq: 380 }, gain: 0.1 },
  cave: { color: 'brown', filter: { type: 'lowpass', freq: 230 }, gain: 0.06, lfo: { rate: 0.05, depth: 60 } },
};

const r = (rng, lo, hi) => lo + rng() * (hi - lo);
/** Event makers: rng -> { layers, pan }. `rate` is events per second at level 1. */
export const EVENTS = {
  birds: {
    rate: 0.45,
    make: (rng) => {
      const n = 2 + Math.floor(rng() * 3);
      const base = r(rng, 2400, 3800);
      const up = rng() < 0.5;
      const layers = [];
      for (let i = 0; i < n; i++) {
        const f = base * (1 + (up ? i : -i) * 0.06);
        layers.push({ type: 'osc', wave: 'sine', freq: f, to: f * r(rng, 1.15, 1.4), sweep: 0.05, at: i * r(rng, 0.07, 0.11), a: 0.004, d: 0.06, gain: 0.028, r: 0.02 });
      }
      return { layers, pan: r(rng, -0.8, 0.8) };
    },
  },
  crickets: {
    rate: 1.4,
    make: (rng) => {
      const f = r(rng, 4200, 4900);
      const n = 3 + Math.floor(rng() * 3);
      return { layers: Array.from({ length: n }, (_, i) => ({ type: 'osc', wave: 'sine', freq: f, at: i * 0.038, a: 0.003, d: 0.018, gain: 0.014, r: 0.01 })), pan: r(rng, -0.9, 0.9) };
    },
  },
  cave: {
    rate: 0.3,
    make: (rng) => {
      const f = r(rng, 900, 1500);
      return { layers: [{ type: 'osc', wave: 'sine', freq: f, to: f * 0.45, sweep: 0.06, a: 0.002, d: 0.07, gain: 0.05, r: 0.03 }, { type: 'osc', wave: 'sine', freq: f * 0.9, to: f * 0.42, sweep: 0.06, at: 0.32, a: 0.002, d: 0.07, gain: 0.016, r: 0.03 }], pan: r(rng, -0.7, 0.7) };
    },
  },
  fire: {
    rate: 3.5,
    make: (rng) => ({ layers: [{ type: 'noise', color: 'white', a: 0.001, d: r(rng, 0.008, 0.025), gain: r(rng, 0.03, 0.07), r: 0.01, filter: { type: 'highpass', freq: r(rng, 1800, 4000) } }], pan: r(rng, -0.3, 0.3) }),
  },
  storm: {
    rate: 0.045,
    make: (rng) => ({ layers: [{ type: 'noise', color: 'brown', a: 0.25, d: r(rng, 1.4, 2.4), gain: 0.28, r: 0.6, filter: { type: 'lowpass', freq: 320, to: 120 } }], pan: r(rng, -0.5, 0.5) }),
  },
  water: {
    rate: 0.9,
    make: (rng) => {
      const f = r(rng, 380, 760);
      return { layers: [{ type: 'osc', wave: 'sine', freq: f, to: f * 1.6, sweep: 0.04, a: 0.003, d: 0.04, gain: 0.018, r: 0.02 }], pan: r(rng, -0.6, 0.6) };
    },
  },
  // Wendmouth Strand. Surf: each event is one wave - a slow rising swell, the break, and a hiss of foam running back
  // down the sand (long and overlapping, so at full level the shore never quite goes quiet).
  surf: {
    rate: 0.32,
    make: (rng) => {
      const rise = r(rng, 1.1, 1.8);
      const fall = r(rng, 1.6, 2.6);
      return {
        layers: [
          { type: 'noise', color: 'brown', a: rise, d: fall, gain: r(rng, 0.16, 0.22), r: 0.9, filter: { type: 'lowpass', freq: 260, to: r(rng, 700, 1000), sweep: rise } },
          { type: 'noise', color: 'pink', at: rise * 0.85, a: 0.25, d: fall * 0.9, gain: r(rng, 0.035, 0.055), r: 0.7, filter: { type: 'bandpass', freq: 2600, q: 0.6, to: 1500, sweep: fall } },
        ],
        pan: r(rng, -0.5, 0.5),
      };
    },
  },
  // Gulls: a falling "kee-aw" or two, sometimes answered from further off.
  gulls: {
    rate: 0.12,
    make: (rng) => {
      const n = 1 + Math.floor(rng() * 3);
      const base = r(rng, 1250, 1600);
      const layers = [];
      for (let i = 0; i < n; i++) {
        const f = base * r(rng, 0.94, 1.06);
        const at = i * r(rng, 0.26, 0.4);
        layers.push({ type: 'osc', wave: 'sawtooth', freq: f * 1.25, to: f * 0.72, sweep: 0.22, at, a: 0.02, d: 0.2, gain: 0.014, r: 0.06, filter: { type: 'bandpass', freq: 1700, q: 1.6 } });
        layers.push({ type: 'osc', wave: 'triangle', freq: f * 1.25, to: f * 0.72, sweep: 0.22, at, a: 0.02, d: 0.2, gain: 0.02, r: 0.06, vib: { rate: 22, depth: 30 } });
      }
      return { layers, pan: r(rng, -0.9, 0.9) };
    },
  },
};

/** Moves current levels toward targets (per second); pure. */
export function smoothLevels(current, targets, dt, speed = 0.6) {
  const out = { ...current };
  for (const id of LAYER_IDS) {
    const c = current[id] || 0;
    const t = Math.max(0, Math.min(1, targets?.[id] || 0));
    const step = speed * dt;
    out[id] = Math.abs(t - c) <= step ? t : c + Math.sign(t - c) * step;
  }
  return out;
}

export class AmbienceMixer {
  constructor(ctx = null, dest = null, rng = Math.random) {
    this.ctx = ctx;
    this.dest = dest;
    this.rng = rng;
    this.levels = Object.fromEntries(LAYER_IDS.map((id) => [id, 0]));
    this.targets = { ...this.levels };
    this.beds = {};
  }

  set(targets) {
    this.targets = Object.fromEntries(LAYER_IDS.map((id) => [id, Math.max(0, Math.min(1, +targets?.[id] || 0))]));
  }

  bed(id) {
    if (this.beds[id] || !this.ctx || !BEDS[id]) return this.beds[id] || null;
    const b = BEDS[id];
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, b.color);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = b.filter.type;
    f.frequency.setValueAtTime(b.filter.freq, t);
    f.Q.setValueAtTime(b.filter.q ?? 0.7, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    src.connect(f);
    f.connect(g);
    g.connect(this.dest);
    let lfo = null;
    if (b.lfo) {
      lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.setValueAtTime(b.lfo.rate, t);
      lg.gain.setValueAtTime(b.lfo.depth, t);
      lfo.connect(lg);
      lg.connect(f.frequency);
      lfo.start(t);
    }
    src.start(t, (id.length * 0.31) % 1.9);
    return (this.beds[id] = { src, g, lfo, gain: b.gain });
  }

  update(dt) {
    this.levels = smoothLevels(this.levels, this.targets, dt);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const id of Object.keys(BEDS)) {
      const lvl = this.levels[id];
      const b = lvl > 0.001 ? this.bed(id) : this.beds[id];
      if (b) b.g.gain.setTargetAtTime(Math.max(0.0001, lvl * b.gain), t, 0.25);
    }
    for (const [id, e] of Object.entries(EVENTS)) {
      const lvl = this.levels[id];
      if (lvl <= 0.01) continue;
      if (this.rng() < e.rate * lvl * dt) {
        const ev = e.make(this.rng);
        renderLayers(this.ctx, this.dest, ev.layers, t + 0.02, { pan: ev.pan, volume: Math.min(1, 0.4 + lvl * 0.6) });
      }
    }
  }

  stop() {
    for (const b of Object.values(this.beds)) {
      try {
        b.src.stop();
        b.lfo?.stop();
        b.g.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.beds = {};
  }
}
