// M8 sound effects: every one is a short, soft recipe of synth layers (see synth.js). Pure data.
// Jingles are short original arpeggios written for this game.
import { renderLayers, mtof } from './synth.js';

const tone = (freq, o = {}) => ({ type: 'osc', wave: 'sine', freq, a: 0.004, d: 0.12, gain: 0.25, r: 0.06, ...o });
const noise = (o = {}) => ({ type: 'noise', color: 'white', a: 0.003, d: 0.08, gain: 0.2, r: 0.04, ...o });
/** notes: midi list played `gap` seconds apart. */
const arp = (notes, gap, o = {}) => notes.map((m, i) => ({ type: 'osc', wave: o.wave || 'triangle', freq: mtof(m), at: (o.at || 0) + i * gap, a: 0.004, d: o.d ?? 0.22, s: o.s ?? 0, len: o.len, r: o.r ?? 0.12, gain: o.gain ?? 0.2 }));
const bellNote = (m, at, g = 0.18, d = 0.6) => [
  { type: 'osc', wave: 'sine', freq: mtof(m), at, a: 0.003, d, gain: g, r: 0.2 },
  { type: 'osc', wave: 'sine', freq: mtof(m) * 2.76, at, a: 0.002, d: 0.18, gain: g * 0.2, r: 0.06 },
];

export const SFX = {
  // ---- UI ----------------------------------------------------------------------------------------
  ui_move: [tone(880, { wave: 'triangle', d: 0.04, gain: 0.09, r: 0.02 })],
  ui_select: [tone(660, { wave: 'triangle', d: 0.05, gain: 0.12 }), tone(990, { wave: 'triangle', at: 0.045, d: 0.07, gain: 0.11 })],
  ui_back: [tone(620, { wave: 'triangle', to: 440, d: 0.08, gain: 0.11 })],
  ui_error: [tone(220, { wave: 'square', d: 0.07, gain: 0.06, filter: { type: 'lowpass', freq: 900 } }), tone(196, { wave: 'square', at: 0.08, d: 0.09, gain: 0.06, filter: { type: 'lowpass', freq: 900 } })],
  ui_open: [tone(520, { wave: 'triangle', to: 780, d: 0.1, gain: 0.1 }), noise({ d: 0.05, gain: 0.03, filter: { type: 'highpass', freq: 4000 } })],
  ui_close: [tone(760, { wave: 'triangle', to: 500, d: 0.09, gain: 0.09 })],
  dialogue_blip: [tone(540, { wave: 'triangle', d: 0.03, gain: 0.06, r: 0.02 })],
  toast: [...bellNote(84, 0, 0.09, 0.3), ...bellNote(88, 0.07, 0.08, 0.35)],
  // ---- tools ------------------------------------------------------------------------------------
  hoe: [noise({ color: 'brown', d: 0.12, gain: 0.35, filter: { type: 'lowpass', freq: 900 } }), tone(140, { to: 80, d: 0.1, gain: 0.18 })],
  axe_chop: [tone(260, { wave: 'triangle', to: 150, d: 0.09, gain: 0.22 }), noise({ d: 0.07, gain: 0.14, filter: { type: 'bandpass', freq: 1400, q: 1.2 } })],
  tree_fall: [
    noise({ color: 'pink', a: 0.02, d: 0.6, gain: 0.18, filter: { type: 'lowpass', freq: 1600, to: 300 } }),
    tone(120, { to: 45, at: 0.45, d: 0.35, gain: 0.13 }),
    noise({ color: 'brown', at: 0.45, d: 0.4, gain: 0.14, filter: { type: 'lowpass', freq: 500 } }),
  ],
  pick_stone: [tone(1400, { wave: 'triangle', to: 900, d: 0.05, gain: 0.14 }), noise({ d: 0.06, gain: 0.16, filter: { type: 'bandpass', freq: 2600, q: 1.5 } })],
  pick_ore: [tone(1800, { wave: 'triangle', d: 0.18, gain: 0.12 }), tone(2700, { d: 0.12, gain: 0.07 }), noise({ d: 0.05, gain: 0.12, filter: { type: 'bandpass', freq: 3000, q: 1.5 } })],
  water: [noise({ a: 0.03, d: 0.3, gain: 0.14, filter: { type: 'bandpass', freq: 2200, q: 0.8, to: 1200 } }), tone(700, { to: 420, at: 0.05, d: 0.08, gain: 0.05 })],
  scythe: [noise({ a: 0.01, d: 0.12, gain: 0.16, filter: { type: 'bandpass', freq: 3500, q: 1, to: 6000 } })],
  bonk: [tone(180, { wave: 'triangle', to: 120, d: 0.07, gain: 0.18 }), noise({ color: 'brown', d: 0.05, gain: 0.15, filter: { type: 'lowpass', freq: 600 } })],
  // ---- farming & home ------------------------------------------------------------------------------
  plant: [noise({ color: 'brown', d: 0.07, gain: 0.25, filter: { type: 'lowpass', freq: 700 } }), tone(500, { at: 0.05, to: 700, d: 0.06, gain: 0.06 })],
  harvest: [noise({ d: 0.05, gain: 0.08, filter: { type: 'highpass', freq: 2500 } }), ...arp([72, 79], 0.06, { gain: 0.12, d: 0.14 })],
  pickup: [tone(900, { wave: 'triangle', to: 1300, d: 0.06, gain: 0.1 })],
  place: [tone(200, { to: 120, d: 0.07, gain: 0.2 }), noise({ color: 'brown', d: 0.06, gain: 0.18, filter: { type: 'lowpass', freq: 800 } })],
  coin: [tone(1320, { wave: 'square', d: 0.05, gain: 0.05, filter: { type: 'lowpass', freq: 4000 } }), tone(1760, { wave: 'square', at: 0.06, d: 0.18, gain: 0.05, filter: { type: 'lowpass', freq: 4000 } })],
  ship: [noise({ color: 'brown', d: 0.1, gain: 0.2, filter: { type: 'lowpass', freq: 700 } }), tone(1320, { at: 0.12, d: 0.08, gain: 0.07 }), tone(1980, { at: 0.18, d: 0.2, gain: 0.06 })],
  door: [tone(160, { wave: 'triangle', to: 110, d: 0.12, gain: 0.16 }), noise({ color: 'brown', d: 0.1, gain: 0.14, filter: { type: 'lowpass', freq: 500 } }), tone(240, { wave: 'triangle', at: 0.18, to: 180, d: 0.06, gain: 0.08 })],
  sleep: arp([67, 64, 60, 55], 0.22, { wave: 'sine', gain: 0.12, d: 0.5 }),
  morning: [...bellNote(76, 0, 0.12), ...bellNote(81, 0.14, 0.11), ...bellNote(83, 0.28, 0.1), ...bellNote(88, 0.42, 0.11, 0.8)],
  eat: [noise({ d: 0.05, gain: 0.14, filter: { type: 'bandpass', freq: 1500, q: 2 } }), noise({ at: 0.13, d: 0.05, gain: 0.12, filter: { type: 'bandpass', freq: 1300, q: 2 } }), tone(520, { at: 0.26, to: 780, d: 0.1, gain: 0.07 })],
  cook: [noise({ a: 0.05, d: 0.4, s: 0.4, len: 0.6, gain: 0.07, filter: { type: 'highpass', freq: 3000 } }), ...arp([72, 76, 79], 0.09, { at: 0.5, gain: 0.1, d: 0.2 })],
  craft: [tone(300, { wave: 'triangle', to: 220, d: 0.05, gain: 0.14 }), tone(300, { wave: 'triangle', at: 0.11, to: 220, d: 0.05, gain: 0.14 }), ...arp([76, 83], 0.07, { at: 0.22, gain: 0.1 })],
  gift: arp([72, 76, 79], 0.07, { gain: 0.12, d: 0.2 }),
  heart: [...arp([76, 79, 84], 0.08, { gain: 0.13, d: 0.25, wave: 'sine' }), tone(mtof(88), { at: 0.24, d: 0.45, gain: 0.07 })],
  // ---- fishing --------------------------------------------------------------------------------------
  cast: [noise({ a: 0.02, d: 0.2, gain: 0.1, filter: { type: 'bandpass', freq: 3000, q: 0.8, to: 1200 } }), tone(1500, { at: 0.2, to: 900, d: 0.06, gain: 0.05 })],
  bite: [tone(900, { to: 1300, d: 0.05, gain: 0.14 }), tone(900, { at: 0.09, to: 1300, d: 0.05, gain: 0.14 })],
  reel: [noise({ d: 0.03, gain: 0.2, filter: { type: 'bandpass', freq: 4000, q: 3 } }), noise({ at: 0.05, d: 0.03, gain: 0.2, filter: { type: 'bandpass', freq: 4200, q: 3 } })],
  catch: [noise({ d: 0.15, gain: 0.14, filter: { type: 'bandpass', freq: 1800, q: 0.8 } }), ...arp([67, 72, 76, 79], 0.07, { at: 0.1, gain: 0.12 })],
  splash: [noise({ a: 0.005, d: 0.25, gain: 0.2, filter: { type: 'bandpass', freq: 1400, q: 0.7, to: 600 } }), tone(600, { to: 250, d: 0.12, gain: 0.06 })],
  fish_escape: [noise({ d: 0.15, gain: 0.12, filter: { type: 'bandpass', freq: 1200, q: 0.8 } }), ...arp([67, 63], 0.12, { at: 0.08, gain: 0.1, d: 0.25 })],
  // ---- combat -------------------------------------------------------------------------------------
  sword_swing: [noise({ a: 0.01, d: 0.1, gain: 0.12, filter: { type: 'bandpass', freq: 1500, q: 1.4, to: 4000 } })],
  hit_monster: [tone(320, { wave: 'square', to: 140, d: 0.07, gain: 0.08, filter: { type: 'lowpass', freq: 1800 } }), noise({ d: 0.05, gain: 0.12, filter: { type: 'bandpass', freq: 900 } })],
  monster_die: [tone(500, { wave: 'triangle', to: 90, d: 0.3, gain: 0.16 }), noise({ a: 0.01, d: 0.3, gain: 0.1, filter: { type: 'lowpass', freq: 2000, to: 300 } }), tone(1200, { at: 0.25, d: 0.15, gain: 0.04 })],
  player_hurt: [tone(300, { wave: 'square', to: 180, d: 0.12, gain: 0.07, filter: { type: 'lowpass', freq: 1400 } }), noise({ color: 'brown', d: 0.1, gain: 0.2, filter: { type: 'lowpass', freq: 600 } })],
  // ---- Phase 3 bombs ----------------------------------------------------------------------------
  fuse: [noise({ a: 0.01, d: 0.3, gain: 0.06, filter: { type: 'highpass', freq: 3800 } }), noise({ at: 0.22, a: 0.01, d: 0.25, gain: 0.04, filter: { type: 'highpass', freq: 4600 } })],
  blast: [
    noise({ color: 'brown', d: 0.55, gain: 0.34, filter: { type: 'lowpass', freq: 900, to: 120 } }),
    tone(110, { to: 38, d: 0.45, gain: 0.26 }),
    noise({ color: 'pink', at: 0.12, a: 0.03, d: 0.5, gain: 0.08, filter: { type: 'bandpass', freq: 1500, to: 400, q: 0.8 } }),
  ],
  // ---- milestones (original short jingles) ------------------------------------------------------
  level_up: [...arp([67, 71, 74, 79], 0.08, { gain: 0.12, d: 0.2 }), ...bellNote(83, 0.34, 0.12, 0.7), ...bellNote(86, 0.34, 0.06, 0.7)],
  achievement: [...arp([72, 79, 76, 84], 0.09, { gain: 0.11, d: 0.22 }), ...bellNote(88, 0.38, 0.12, 0.8), ...bellNote(91, 0.46, 0.06, 0.6)],
  quest_done: [...arp([69, 73, 76], 0.08, { gain: 0.11 }), tone(mtof(81), { wave: 'triangle', at: 0.24, d: 0.3, s: 0.3, len: 0.35, gain: 0.1, r: 0.25 })],
  lantern_light: [noise({ a: 0.08, d: 0.4, gain: 0.05, filter: { type: 'bandpass', freq: 800, q: 1 } }), ...bellNote(75, 0.1, 0.12, 1.0), ...bellNote(82, 0.3, 0.09, 0.9), ...bellNote(87, 0.5, 0.08, 0.7)],
  festival_cheer: [noise({ a: 0.05, d: 0.5, gain: 0.08, filter: { type: 'bandpass', freq: 1400, q: 0.6 } }), ...arp([72, 76, 79, 84], 0.06, { gain: 0.1 })],
  minigame_point: [tone(1050, { wave: 'triangle', to: 1400, d: 0.05, gain: 0.09 })],
  minigame_miss: [tone(330, { wave: 'triangle', to: 220, d: 0.12, gain: 0.1 })],
  // ---- animals ---------------------------------------------------------------------------------------
  animal_chicken: [0, 0.09, 0.2].map((at, i) => ({ type: 'osc', wave: 'square', freq: 700 + i * 60, to: 950 - i * 40, sweep: 0.05, at, a: 0.003, d: 0.06, gain: 0.05, r: 0.03, filter: { type: 'bandpass', freq: 1400, q: 2 } })),
  animal_duck: [0, 0.16].map((at) => ({ type: 'osc', wave: 'sawtooth', freq: 480, to: 380, sweep: 0.1, at, a: 0.005, d: 0.11, gain: 0.05, r: 0.03, filter: { type: 'bandpass', freq: 1100, q: 3 } })),
  animal_cow: [{ type: 'osc', wave: 'sawtooth', freq: 118, to: 92, sweep: 0.8, a: 0.08, d: 0.2, s: 0.7, len: 0.8, gain: 0.08, r: 0.25, filter: { type: 'lowpass', freq: 700, to: 450 } }],
  animal_goat: [{ type: 'osc', wave: 'sawtooth', freq: 330, to: 300, a: 0.02, d: 0.1, s: 0.7, len: 0.45, gain: 0.05, r: 0.1, vib: { rate: 17, depth: 70 }, filter: { type: 'bandpass', freq: 1200, q: 1.5 } }],
  animal_sheep: [{ type: 'osc', wave: 'sawtooth', freq: 240, to: 215, a: 0.03, d: 0.1, s: 0.7, len: 0.55, gain: 0.05, r: 0.12, vib: { rate: 11, depth: 55 }, filter: { type: 'bandpass', freq: 900, q: 1.5 } }],
  // ---- footsteps --------------------------------------------------------------------------------
  footstep_grass: [noise({ d: 0.05, gain: 0.16, filter: { type: 'bandpass', freq: 2200, q: 0.8 } }), noise({ color: 'brown', d: 0.04, gain: 0.12, filter: { type: 'lowpass', freq: 600 } })],
  footstep_wood: [tone(150, { wave: 'triangle', to: 110, d: 0.05, gain: 0.08 }), noise({ d: 0.03, gain: 0.04, filter: { type: 'bandpass', freq: 900, q: 1 } })],
  footstep_stone: [noise({ d: 0.035, gain: 0.14, filter: { type: 'bandpass', freq: 1800, q: 1.2 } }), tone(300, { to: 200, d: 0.03, gain: 0.06 })],
  footstep_snow: [noise({ a: 0.01, d: 0.08, gain: 0.07, filter: { type: 'lowpass', freq: 1400 } })],
};
export const SFX_IDS = Object.keys(SFX);

/** Play one effect. opts: pitch, volume, pan. Returns the end time (or 0 without a context). */
export function renderSfx(ctx, dest, id, opts = {}) {
  const layers = SFX[id];
  if (!ctx || !layers) return 0;
  return renderLayers(ctx, dest, layers, opts.time ?? ctx.currentTime + 0.005, opts);
}
