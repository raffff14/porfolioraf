// M8 synthesis core: everything audible is built from oscillators and generated noise (no samples, no files).
// A sound is a list of LAYERS (pure data); renderLayers turns one into WebAudio nodes at a given time.
//
// Layer: { type: 'osc' | 'noise', at, a, d, s, r, len, gain,
//          osc:   wave ('sine'|'triangle'|'square'|'sawtooth'), freq (Hz) or midi, to (Hz, exponential sweep), sweep (s),
//                 detune (cents), vib: { rate, depth (cents) }
//          noise: color ('white'|'pink'|'brown'), rate (playbackRate)
//          filter: { type, freq, q, to } }
// Envelope: attack `a` to `gain`, decay `d` to `s`×gain, hold until `len`, release `r`. Times in seconds from `at`.

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MIN = 0.0001;

/** Length of a layer list in seconds (from its start to the end of the last release). */
export function layersLength(layers) {
  let end = 0;
  for (const L of layers) {
    const a = L.a ?? 0.005;
    const d = L.d ?? 0.1;
    const hold = Math.max(L.len ?? 0, a + d);
    end = Math.max(end, (L.at || 0) + hold + (L.r ?? 0.08));
  }
  return end;
}

const noiseCache = new WeakMap();
/** A 2-second looping noise buffer per context and colour (deterministic). */
export function noiseBuffer(ctx, color = 'white') {
  let c = noiseCache.get(ctx);
  if (!c) noiseCache.set(ctx, (c = {}));
  if (c[color]) return c[color];
  const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * 2));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
  const out = buf.getChannelData(0);
  let seed = color === 'white' ? 1234567 : color === 'pink' ? 7654321 : 2468013;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = rnd();
    if (color === 'pink') {
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
    } else if (color === 'brown') {
      last = (last + 0.02 * w) / 1.02;
      out[i] = last * 3.5;
    } else out[i] = w * 0.5;
  }
  c[color] = buf;
  return buf;
}

/**
 * Schedule a layer list on `dest` starting at time `t0`. opts: pitch (frequency multiplier), volume, pan (-1..1).
 * Returns the time the sound ends.
 */
export function renderLayers(ctx, dest, layers, t0, { pitch = 1, volume = 1, pan = 0 } = {}) {
  let out = dest;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(clamp(pan, -1, 1), t0);
    p.connect(dest);
    out = p;
  }
  let end = t0;
  for (const L of layers) {
    const t = t0 + (L.at || 0);
    const a = Math.max(0.001, L.a ?? 0.005);
    const d = Math.max(0.001, L.d ?? 0.1);
    const s = clamp(L.s ?? 0, 0, 1);
    const r = Math.max(0.005, L.r ?? 0.08);
    const hold = Math.max(L.len ?? 0, a + d);
    const peak = Math.max(MIN * 2, (L.gain ?? 0.2) * volume);
    const stop = t + hold + r * 4 + 0.02;

    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(MIN, peak * s), t + a + d);
    if (s > 0) g.gain.setValueAtTime(Math.max(MIN, peak * s), t + hold);
    g.gain.setTargetAtTime(MIN, t + hold, r / 3);
    g.connect(out);

    let node = g;
    if (L.filter) {
      const f = ctx.createBiquadFilter();
      f.type = L.filter.type || 'lowpass';
      f.frequency.setValueAtTime(clamp(L.filter.freq || 1000, 20, 18000), t);
      if (L.filter.to) f.frequency.exponentialRampToValueAtTime(clamp(L.filter.to, 20, 18000), t + (L.filter.sweep ?? hold));
      f.Q.setValueAtTime(L.filter.q ?? 0.7, t);
      f.connect(g);
      node = f;
    }

    let src;
    if (L.type === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx, L.color || 'white');
      src.loop = true;
      src.playbackRate.setValueAtTime(clamp((L.rate || 1) * pitch, 0.05, 8), t);
      src.connect(node);
      src.start(t, ((L.at || 0) * 7.3 + t * 0.37) % 1.8);
    } else {
      src = ctx.createOscillator();
      src.type = L.wave || 'sine';
      const f0 = clamp((L.freq ?? mtof(L.midi ?? 69)) * pitch, 10, 18000);
      src.frequency.setValueAtTime(f0, t);
      if (L.to) src.frequency.exponentialRampToValueAtTime(clamp(L.to * pitch, 10, 18000), t + (L.sweep ?? hold));
      if (L.detune) src.detune.setValueAtTime(L.detune, t);
      if (L.vib) {
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.setValueAtTime(L.vib.rate || 5, t);
        lg.gain.setValueAtTime(L.vib.depth || 8, t);
        lfo.connect(lg);
        lg.connect(src.detune);
        lfo.start(t);
        lfo.stop(stop);
      }
      src.connect(node);
      src.start(t);
    }
    src.stop(stop);
    end = Math.max(end, stop);
  }
  return end;
}

// ---- instruments for the music: (midi, seconds, velocity 0..1) -> layers ---------------------------
const DRUM = {
  36: (v) => [{ type: 'osc', wave: 'sine', freq: 110, to: 42, sweep: 0.12, a: 0.002, d: 0.16, gain: 0.9 * v, r: 0.05 }], // soft kick
  38: (v) => [{ type: 'noise', color: 'white', a: 0.002, d: 0.11, gain: 0.32 * v, filter: { type: 'bandpass', freq: 1900, q: 0.8 }, r: 0.05 }], // brush snare
  42: (v) => [{ type: 'noise', color: 'white', a: 0.001, d: 0.035, gain: 0.22 * v, filter: { type: 'highpass', freq: 7000 }, r: 0.02 }], // closed hat
  46: (v) => [{ type: 'noise', color: 'white', a: 0.002, d: 0.18, gain: 0.16 * v, filter: { type: 'highpass', freq: 6500 }, r: 0.08 }], // open hat
  70: (v) => [{ type: 'noise', color: 'white', a: 0.018, d: 0.06, gain: 0.18 * v, filter: { type: 'bandpass', freq: 5200, q: 1.2 }, r: 0.04 }], // shaker
  75: (v) => [{ type: 'osc', wave: 'sine', freq: 2400, to: 2200, a: 0.001, d: 0.05, gain: 0.25 * v, r: 0.03 }], // wood click
  76: (v) => [{ type: 'osc', wave: 'triangle', freq: 820, to: 760, a: 0.001, d: 0.08, gain: 0.3 * v, r: 0.04 }], // woodblock
};

export const INSTRUMENTS = {
  /** plucked string: bright attack, warm fade */
  pluck: (m, dur, v) => [
    { type: 'osc', wave: 'triangle', midi: m, a: 0.004, d: Math.min(0.9, 0.18 + dur * 0.5), s: 0.12, len: dur, r: 0.12, gain: v, filter: { type: 'lowpass', freq: 3200, to: 900, sweep: 0.3 } },
    { type: 'osc', wave: 'sine', midi: m + 12, a: 0.002, d: 0.08, gain: 0.18 * v, r: 0.05 },
  ],
  /** soft singing lead with a little vibrato */
  lead: (m, dur, v) => [
    { type: 'osc', wave: 'triangle', midi: m, a: 0.03, d: 0.2, s: 0.65, len: dur * 0.92, r: 0.18, gain: v, vib: { rate: 5.2, depth: 7 }, filter: { type: 'lowpass', freq: 2600 } },
    { type: 'osc', wave: 'sine', midi: m - 12, a: 0.04, d: 0.2, s: 0.5, len: dur * 0.9, r: 0.18, gain: 0.25 * v },
  ],
  /** glassy bell: a sine and an inharmonic partial that fades first */
  bell: (m, dur, v) => [
    { type: 'osc', wave: 'sine', midi: m, a: 0.003, d: Math.min(1.6, 0.5 + dur), s: 0, r: 0.3, gain: v },
    { type: 'osc', wave: 'sine', freq: mtof(m) * 2.76, a: 0.002, d: 0.35, gain: 0.22 * v, r: 0.1 },
    { type: 'osc', wave: 'sine', freq: mtof(m) * 5.4, a: 0.001, d: 0.12, gain: 0.07 * v, r: 0.05 },
  ],
  /** music-box tine */
  tine: (m, dur, v) => [
    { type: 'osc', wave: 'sine', midi: m, a: 0.002, d: Math.min(1.2, 0.35 + dur * 0.6), gain: v, r: 0.2 },
    { type: 'osc', wave: 'triangle', midi: m + 19, a: 0.001, d: 0.06, gain: 0.12 * v, r: 0.04 },
  ],
  /** warm pad: two detuned triangles, slow in and out */
  pad: (m, dur, v) => [
    { type: 'osc', wave: 'triangle', midi: m, detune: -6, a: Math.min(0.6, dur * 0.3), d: 0.4, s: 0.8, len: dur, r: 0.7, gain: v, filter: { type: 'lowpass', freq: 1300 } },
    { type: 'osc', wave: 'triangle', midi: m, detune: 7, a: Math.min(0.7, dur * 0.35), d: 0.4, s: 0.8, len: dur, r: 0.8, gain: 0.8 * v, filter: { type: 'lowpass', freq: 1100 } },
  ],
  /** round plucked bass */
  bass: (m, dur, v) => [
    { type: 'osc', wave: 'sine', midi: m, a: 0.006, d: 0.25, s: 0.45, len: dur * 0.85, r: 0.09, gain: v },
    { type: 'osc', wave: 'triangle', midi: m, a: 0.004, d: 0.09, s: 0.2, len: dur * 0.7, r: 0.06, gain: 0.35 * v, filter: { type: 'lowpass', freq: 700 } },
  ],
  /** breathy flute-like lead */
  flute: (m, dur, v) => [
    { type: 'osc', wave: 'sine', midi: m, a: 0.06, d: 0.2, s: 0.75, len: dur * 0.94, r: 0.15, gain: v, vib: { rate: 4.6, depth: 9 } },
    { type: 'noise', color: 'white', a: 0.05, d: 0.1, s: 0.3, len: dur * 0.6, r: 0.1, gain: 0.05 * v, filter: { type: 'bandpass', freq: Math.min(9000, mtof(m) * 2), q: 6 } },
  ],
  drums: (m, dur, v) => (DRUM[m] || DRUM[42])(v),
};
export const DRUM_NOTES = Object.keys(DRUM).map(Number);
