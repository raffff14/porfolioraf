// M8 audio engine: one AudioContext (created on the first user input), four volume channels
// (master, music, sfx, ambience), crossfading music with look-ahead scheduling, ambience beds and events,
// and sound effects with a voice cap. Without a context (Node, or before unlock) every call is a safe no-op
// that still records what *would* play, so the game logic can be tested.
import { SFX, renderSfx } from './sfx.js';
import { TRACKS, Sequencer, scheduleWindow } from './music.js';
import { INSTRUMENTS, renderLayers } from './synth.js';
import { AmbienceMixer, LAYER_IDS } from './ambience.js';

export const DEFAULT_VOLUMES = { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6 };
/** Fixed mix trims under the player's sliders, so full volume is never harsh. */
export const BUS_TRIM = { music: 0.55, sfx: 0.85, ambience: 0.75 };
export const CROSSFADE = 1.5;
const MAX_SFX_VOICES = 24;
const SFX_REPEAT_GAP = 0.03;
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0));

/** A track's signal chain: input -> out (and through a feedback delay when the track has one). */
export function buildTrackChain(ctx, dest, track) {
  const t = ctx.currentTime;
  const input = ctx.createGain();
  const out = ctx.createGain();
  input.connect(out);
  const d = track.fx?.delay;
  let delay = null;
  if (d) {
    delay = ctx.createDelay(2);
    const fb = ctx.createGain();
    const wet = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    delay.delayTime.setValueAtTime(d.time, t);
    fb.gain.setValueAtTime(Math.min(0.7, d.feedback), t);
    wet.gain.setValueAtTime(d.mix, t);
    tone.type = 'lowpass';
    tone.frequency.setValueAtTime(2200, t);
    input.connect(delay);
    delay.connect(tone);
    tone.connect(fb);
    fb.connect(delay);
    tone.connect(wet);
    wet.connect(out);
  }
  out.connect(dest);
  return { input, out, delay };
}

/** Schedule sequencer events through a track's instruments. Returns how many notes were scheduled. */
export function scheduleNotes(ctx, input, track, events) {
  for (const e of events) {
    const v = track.voices[e.voice];
    const make = INSTRUMENTS[v.inst] || INSTRUMENTS.pluck;
    renderLayers(ctx, input, make(e.midi, e.dur, e.vel), e.time, { volume: v.gain, pan: v.pan || 0 });
  }
  return events.length;
}

/** Offline helper (tools/tests): schedule [t0, t1) of a track into `dest`. */
export function scheduleMusic(ctx, dest, trackId, t0, t1) {
  const track = TRACKS[trackId];
  const chain = buildTrackChain(ctx, dest, track);
  chain.out.gain.setValueAtTime(1, t0);
  return scheduleNotes(ctx, chain.input, track, scheduleWindow(track, t0, t0, t1));
}

export class AudioEngine {
  constructor({ context = null, settings = null, contextFactory = null, rng = Math.random } = {}) {
    this.ctx = null;
    this.pendingContext = context;
    this.contextFactory = contextFactory;
    this.rng = rng;
    this.volumes = { ...DEFAULT_VOLUMES };
    for (const k of Object.keys(DEFAULT_VOLUMES)) if (settings?.data?.volume?.[k] != null) this.volumes[k] = clamp01(settings.data.volume[k]);
    this.muted = !!settings?.data?.muted;
    this.hidden = false;
    this.currentTrack = null; // what should be playing (kept even without a context)
    this.playing = null; // { id, chain, seq }
    this.fading = [];
    this.mixer = new AmbienceMixer(null, null, rng);
    this.sfxEnds = [];
    this.lastPlayed = {};
    this.lastSfx = null;
    this.bus = null;
  }

  get ready() {
    return !!this.ctx;
  }

  /** Create/resume the AudioContext (call from a user gesture). Returns true when audio can play. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.hidden) this.ctx.resume?.();
      return true;
    }
    let ctx = this.pendingContext;
    if (!ctx) {
      try {
        if (this.contextFactory) ctx = this.contextFactory();
        else if (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (!ctx) return false;
    this.ctx = ctx;
    const t = ctx.currentTime;
    const master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-14, t);
    comp.knee.setValueAtTime(10, t);
    comp.ratio.setValueAtTime(4, t);
    comp.attack.setValueAtTime(0.005, t);
    comp.release.setValueAtTime(0.2, t);
    master.connect(comp);
    comp.connect(ctx.destination);
    this.bus = { master, comp, music: ctx.createGain(), sfx: ctx.createGain(), ambience: ctx.createGain() };
    for (const k of ['music', 'sfx', 'ambience']) this.bus[k].connect(master);
    const prev = this.mixer;
    this.mixer = new AmbienceMixer(ctx, this.bus.ambience, this.rng);
    this.mixer.set(prev.targets);
    this.applyVolumes(true);
    const want = this.currentTrack;
    this.currentTrack = null;
    if (want) this.music(want);
    if (ctx.state === 'suspended' && !this.hidden) ctx.resume?.();
    return true;
  }

  applyVolumes(now = false) {
    if (!this.bus) return;
    const t = this.ctx.currentTime;
    const set = (param, v) => (now ? param.setValueAtTime(v, t) : param.setTargetAtTime(v, t, 0.04));
    set(this.bus.master.gain, this.muted ? 0 : this.volumes.master);
    for (const k of ['music', 'sfx', 'ambience']) set(this.bus[k].gain, this.volumes[k] * BUS_TRIM[k]);
  }

  setVolumes(v = {}) {
    for (const k of Object.keys(DEFAULT_VOLUMES)) if (v[k] != null) this.volumes[k] = clamp01(v[k]);
    this.applyVolumes();
  }

  setMuted(m) {
    this.muted = !!m;
    this.applyVolumes();
  }

  suspend() {
    this.hidden = true;
    this.ctx?.suspend?.();
  }

  resume() {
    this.hidden = false;
    if (this.ctx?.state === 'suspended') this.ctx.resume?.();
  }

  /** Play a sound effect. opts: pan (-1..1), pitch (multiplier), volume (0..1). Returns true if scheduled. */
  play(id, { pan = 0, pitch = 1, volume = 1 } = {}) {
    if (!SFX[id]) return false;
    this.lastSfx = id;
    if (!this.ctx || this.muted) return false;
    const now = this.ctx.currentTime;
    if (now - (this.lastPlayed[id] ?? -1) < SFX_REPEAT_GAP) return false;
    this.sfxEnds = this.sfxEnds.filter((e) => e > now);
    if (this.sfxEnds.length >= MAX_SFX_VOICES) return false;
    this.lastPlayed[id] = now;
    this.sfxEnds.push(renderSfx(this.ctx, this.bus.sfx, id, { pan, pitch, volume: clamp01(volume) }));
    return true;
  }

  /** Switch music (crossfade). null fades to silence. */
  music(id) {
    if (id && !TRACKS[id]) return;
    if ((id || null) === this.currentTrack) return;
    this.currentTrack = id || null;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.playing) {
      const old = this.playing;
      old.chain.out.gain.cancelScheduledValues?.(now);
      old.chain.out.gain.setTargetAtTime(0.0001, now, CROSSFADE / 4);
      this.fading.push({ chain: old.chain, end: now + CROSSFADE + 1.5 });
      this.playing = null;
    }
    if (!id) return;
    const track = TRACKS[id];
    const chain = buildTrackChain(this.ctx, this.bus.music, track);
    chain.out.gain.setValueAtTime(0.0001, now);
    chain.out.gain.linearRampToValueAtTime(1, now + CROSSFADE);
    this.playing = { id, chain, seq: new Sequencer(track, now + 0.08) };
  }

  /** Ambience targets: { birds, crickets, wind, rain, storm, water, cave, fire } 0..1 (smoothed). */
  ambience(levels) {
    this.mixer.set(levels);
  }

  get ambienceLevels() {
    return { ...this.mixer.levels };
  }

  get ambienceTargets() {
    return { ...this.mixer.targets };
  }

  /** Call every tick: schedules music ahead, moves ambience, cleans up faded tracks. */
  update(dt) {
    this.mixer.update(dt);
    if (!this.ctx || this.ctx.state === 'suspended' || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const p = this.playing;
    if (p) {
      if (now - p.seq.until > 0.5) p.seq.until = now; // we were paused: skip, don't burst
      scheduleNotes(this.ctx, p.chain.input, p.seq.track, p.seq.next(now));
    }
    if (this.fading.length) {
      this.fading = this.fading.filter((f) => {
        if (now < f.end) return true;
        try {
          f.chain.out.disconnect();
        } catch {
          /* gone */
        }
        return false;
      });
    }
  }
}
export { LAYER_IDS };
