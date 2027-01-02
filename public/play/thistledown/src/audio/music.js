// M8 music: 11 original tracks written for Thistledown Hollow as note data, plus a pure look-ahead Sequencer.
// Notation: a bar is a string of tokens "NOTE/steps" (steps are 16ths; "r" is a rest; "!" accents), e.g.
// "D5/4 B4/2 G4/2 A4/8". Chords are written per bar ("G", "Em7", "Bbmaj7"...); arpeggios, bass and pads
// are generated from them. Drum bars use one character per step: k kick, s brush, h hat, o open hat,
// c shaker, w woodblock, . rest.

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteNum(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  return 12 * (+m[3] + 1) + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 4, 7, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim: [0, 3, 6] };
/** Chord name -> pitch classes above a root midi in `octave`. */
export function chordNotes(name, octave = 3) {
  const m = /^([A-G][#b]?)(.*)$/.exec(name);
  if (!m || !(m[2] in QUALITY)) throw new Error(`Bad chord "${name}"`);
  const root = noteNum(`${m[1]}${octave}`);
  return QUALITY[m[2]].map((i) => root + i);
}

/** Bars of melody -> events [step, midi, len, vel]. Each bar must fill exactly `spb` steps. */
export function melody(bars, spb, vel = 0.8, name = 'melody') {
  const ev = [];
  bars.forEach((bar, b) => {
    let step = 0;
    for (const tok of bar.trim().split(/\s+/)) {
      const [n, l] = tok.split('/');
      const len = parseInt(l, 10);
      if (!(len > 0)) throw new Error(`${name} bar ${b + 1}: bad token "${tok}"`);
      if (n !== 'r') ev.push([b * spb + step, noteNum(n), len, l.endsWith('!') ? Math.min(1, vel + 0.15) : vel]);
      step += len;
    }
    if (step !== spb) throw new Error(`${name} bar ${b + 1} has ${step} steps, expected ${spb}`);
  });
  return ev;
}

/** Arpeggio over a chord per bar. pattern: chord-tone indexes (beyond the chord wraps up an octave). */
export function arpeggio(chords, spb, { octave = 4, pattern = [0, 1, 2, 1], every = 2, len = 2, vel = 0.6, from = 0 } = {}) {
  const ev = [];
  chords.forEach((c, b) => {
    const tones = chordNotes(c, octave);
    for (let s = from, k = 0; s < spb; s += every, k++) {
      const i = pattern[k % pattern.length];
      const note = tones[i % tones.length] + 12 * Math.floor(i / tones.length);
      ev.push([b * spb + s, note, Math.min(len, spb - s), vel]);
    }
  });
  return ev;
}

/** Bass per bar. rhythm: [[step, degree ('R' root, '5' fifth, '8' octave, '3' third), len, vel]] */
export function bassline(chords, spb, rhythm, octave = 2) {
  const ev = [];
  chords.forEach((c, b) => {
    const t = chordNotes(c, octave);
    const deg = { R: t[0], 3: t[1], 5: t[2], 8: t[0] + 12 };
    for (const [s, d, len, vel] of rhythm) ev.push([b * spb + s, deg[d], len, vel ?? 0.75]);
  });
  return ev;
}

/** Held chords, one event per chord tone per bar (or per `span` bars). */
export function pads(chords, spb, { octave = 3, vel = 0.5, span = 1 } = {}) {
  const ev = [];
  for (let b = 0; b < chords.length; b += span) for (const n of chordNotes(chords[b], octave)) ev.push([b * spb, n, spb * Math.min(span, chords.length - b), vel]);
  return ev;
}

const DRUM_CH = { k: 36, s: 38, h: 42, o: 46, c: 70, w: 76 };
/** Drum bars (cycled to `bars`). Every char is one step. */
export function drums(barStrings, bars, spb, vel = 0.7) {
  const ev = [];
  for (let b = 0; b < bars; b++) {
    const s = barStrings[b % barStrings.length];
    if (s.length !== spb) throw new Error(`drum bar "${s}" is ${s.length} steps, expected ${spb}`);
    [...s].forEach((ch, i) => {
      if (DRUM_CH[ch]) ev.push([b * spb + i, DRUM_CH[ch], 1, ch === 'k' ? vel : vel * 0.8]);
    });
  }
  return ev;
}

// ---- the tracks --------------------------------------------------------------------------------
const P = 16; // 4/4
const W = 12; // 3/4

const springChords = ['G', 'D', 'Em', 'C', 'G', 'C', 'Am', 'D', 'C', 'G', 'Am', 'Em', 'C', 'G', 'D', 'G'];
const summerChords = ['D', 'G', 'Bm', 'A', 'D', 'G', 'A', 'D', 'G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D'];
const fallChords = ['Em', 'C', 'G', 'D', 'Em', 'Am', 'B7', 'Em', 'C', 'G', 'Am', 'Em', 'C', 'D', 'Em', 'B7'];
const winterChords = ['F', 'C', 'Dm', 'Bb', 'F', 'Bb', 'C', 'C', 'Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'F'];
const nightChords = ['Bbmaj7', 'Gm7', 'Ebmaj7', 'F', 'Bbmaj7', 'Dm7', 'Ebmaj7', 'Fsus4', 'Gm7', 'Ebmaj7', 'Cm7', 'F', 'Gm7', 'Ebmaj7', 'Fsus4', 'Bbmaj7'];
const rainChords = ['Cm', 'Ab', 'Eb', 'Bb', 'Cm', 'Fm', 'G', 'G', 'Ab', 'Eb', 'Fm', 'Cm', 'Ab', 'Bb', 'G', 'Cm'];
const indoorChords = ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'F', 'C', 'Dm', 'G', 'Em', 'Am', 'Dm', 'C'];
const mineChords = ['Dm', 'Dm', 'Eb', 'Dm', 'Bb', 'Gm', 'A', 'A', 'Dm', 'Eb', 'Dm', 'C', 'Bb', 'Gm', 'A', 'Asus4'];
const rimeChords = ['Bm', 'F#m', 'Gmaj7', 'A', 'Em', 'Bm', 'Gmaj7', 'F#sus4', 'Bm', 'D', 'Em', 'Bm', 'Gmaj7', 'Em', 'F#m', 'Bm']; // Phase 3: mines by depth
const emberChords = ['Cm', 'Cm', 'Db', 'Cm', 'Ab', 'Fm', 'G', 'G', 'Cm', 'Db', 'Bbm', 'Cm', 'Ab', 'Fm', 'Db', 'G'];
const festChords = ['F', 'Bb', 'F', 'C', 'F', 'Bb', 'C', 'F', 'Bb', 'F', 'Gm', 'C', 'Dm', 'Bb', 'C', 'F'];
const lanternChords = ['Eb', 'Cm', 'Ab', 'Bb', 'Eb', 'Gm', 'Ab', 'Bb', 'Cm', 'Ab', 'Eb', 'Bb', 'Ab', 'Bb', 'Gm', 'Cm', 'Ab', 'Bb', 'Eb', 'Ab', 'Fm', 'Bb', 'Ebsus2', 'Eb'];
const titleChords = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A', 'Bm', 'F#m', 'G', 'D', 'Em', 'A', 'D', 'D'];

const track = (o) => ({ stepsPerBar: P, fx: null, ...o, bars: o.chords.length });

export const TRACKS = {
  title: track({
    name: 'Over the Hollow', bpm: 84, key: 'D major', chords: titleChords,
    voices: [
      { inst: 'flute', gain: 0.15, events: melody(['F#4/4 A4/4 D5/4 E5/4', 'C#5/6 B4/2 A4/8', 'B4/4 D5/4 F#5/4 E5/4', 'D5/6 B4/2 G4/8', 'F#4/4 A4/4 D5/4 F#5/4', 'E5/6 C#5/2 A4/8', 'B4/2 D5/2 G5/4 F#5/4 D5/4', 'E5/12 r/4', 'F#5/6 E5/2 D5/4 B4/4', 'C#5/6 A4/2 F#4/8', 'G4/4 B4/4 D5/4 G5/4', 'F#5/12 r/4', 'G5/4 E5/4 B4/4 E5/4', 'E5/6 F#5/2 C#5/8', 'D5/16', 'r/16'], P, 0.8, 'title') },
      { inst: 'pluck', gain: 0.08, pan: -0.2, events: arpeggio(titleChords, P, { octave: 3, pattern: [0, 1, 2, 3, 2, 1], every: 2, vel: 0.6 }) },
      { inst: 'pad', gain: 0.035, events: pads(titleChords, P, { octave: 3 }) },
      { inst: 'bass', gain: 0.14, events: bassline(titleChords, P, [[0, 'R', 6], [8, '5', 6]]) },
    ],
  }),
  spring: track({
    name: 'First Furrow', bpm: 100, key: 'G major', chords: springChords,
    voices: [
      { inst: 'lead', gain: 0.13, events: melody(['D5/4 B4/2 G4/2 A4/4 B4/4', 'A4/6 F#4/2 D4/8', 'E4/4 G4/2 B4/2 E5/4 D5/4', 'C5/6 B4/2 A4/8', 'D5/4 B4/2 G4/2 A4/2 B4/2 D5/4', 'E5/6 D5/2 C5/8', 'A4/4 C5/2 E5/2 D5/4 C5/4', 'B4/2 A4/2 F#4/4 A4/8', 'E5/4 E5/2 D5/2 C5/4 G4/4', 'B4/6 A4/2 G4/8', 'A4/2 B4/2 C5/4 E5/4 A5/4', 'G5/6 F#5/2 E5/8', 'E5/4 G5/4 E5/2 D5/2 C5/4', 'D5/4 B4/4 G4/4 B4/4', 'A4/4 B4/2 C5/2 D5/4 F#4/4', 'G4/12 r/4'], P, 0.8, 'spring') },
      { inst: 'pluck', gain: 0.075, pan: 0.25, events: arpeggio(springChords, P, { octave: 3, pattern: [0, 1, 2, 1], every: 2, vel: 0.6 }) },
      { inst: 'bass', gain: 0.14, events: bassline(springChords, P, [[0, 'R', 4], [6, '5', 2, 0.5], [8, '8', 4, 0.6], [12, '5', 4, 0.6]]) },
      { inst: 'drums', gain: 0.07, events: drums(['k...c...k.c.c...', 'k...c...k...c.c.'], 16, P, 0.6) },
    ],
  }),
  summer: track({
    name: 'Long Light on the Wend', bpm: 116, key: 'D major', chords: summerChords,
    voices: [
      { inst: 'pluck', gain: 0.14, events: melody(['F#5/2 A5/2 r/2 F#5/2 E5/4 D5/4', 'B4/2 D5/2 G5/4 F#5/2 E5/2 D5/4', 'F#5/6 E5/2 D5/4 B4/4', 'C#5/4 E5/4 A4/8', 'F#5/2 A5/2 r/2 B5/2 A5/4 F#5/4', 'G5/2 F#5/2 E5/2 D5/2 B4/4 D5/4', 'E5/4 C#5/2 A4/2 B4/4 C#5/4', 'D5/12 r/4', 'B5/4 A5/2 G5/2 D5/8', 'C#5/2 E5/2 A5/4 G5/4 E5/4', 'F#5/4 C#5/4 A4/4 C#5/4', 'D5/6 C#5/2 B4/8', 'G4/2 B4/2 D5/2 G5/2 F#5/4 E5/4', 'E5/2 F#5/2 E5/2 C#5/2 A4/8', 'D5/4 F#5/4 A5/4 F#5/4', 'D5/8 r/8'], P, 0.85, 'summer') },
      { inst: 'flute', gain: 0.05, pan: -0.3, events: pads(summerChords, P, { octave: 4, vel: 0.4 }).filter((e, i) => i % 3 === 1) },
      { inst: 'pad', gain: 0.03, events: pads(summerChords, P, { octave: 3 }) },
      { inst: 'bass', gain: 0.14, events: bassline(summerChords, P, [[0, 'R', 3], [3, 'R', 2, 0.5], [6, '5', 2, 0.6], [8, '8', 3, 0.6], [12, '5', 4, 0.6]]) },
      { inst: 'drums', gain: 0.08, events: drums(['k.h.s.h.k.h.s.hc', 'k.h.s.hck.h.s.h.'], 16, P, 0.6) },
    ],
  }),
  fall: track({
    name: 'Apple Smoke Waltz', bpm: 92, key: 'E minor', stepsPerBar: W, chords: fallChords,
    voices: [
      { inst: 'lead', gain: 0.13, events: melody(['B4/4 E5/4 G5/4', 'G5/6 E5/2 C5/4', 'D5/4 B4/4 G4/4', 'A4/8 F#4/4', 'E4/2 G4/2 B4/4 E5/4', 'C5/6 B4/2 A4/4', 'D#5/4 F#5/4 A5/4', 'G5/8 r/4', 'E5/4 C5/2 E5/2 G5/4', 'D5/6 B4/2 G4/4', 'A4/4 C5/4 E5/4', 'G5/6 F#5/2 E5/4', 'E5/2 D5/2 C5/4 B4/4', 'A4/4 D5/4 F#5/4', 'E5/12', 'D#5/4 B4/4 F#4/4'], W, 0.8, 'fall') },
      { inst: 'bass', gain: 0.15, events: bassline(fallChords, W, [[0, 'R', 4]]) },
      { inst: 'pluck', gain: 0.06, pan: 0.2, events: bassline(fallChords, W, [[4, '3', 3, 0.5], [8, '5', 3, 0.5]], 4) },
      { inst: 'drums', gain: 0.06, events: drums(['k...c...c...'], 16, W, 0.55) },
    ],
  }),
  winter: track({
    name: 'Snow on the Thistles', bpm: 76, key: 'F major', chords: winterChords,
    voices: [
      { inst: 'bell', gain: 0.13, events: melody(['C5/8 A4/4 F4/4', 'G4/12 r/4', 'A4/4 D5/4 F5/8', 'D5/12 r/4', 'C5/4 F5/4 E5/4 C5/4', 'D5/8 Bb4/8', 'C5/4 E5/4 G5/8', 'r/16', 'F5/8 E5/4 D5/4', 'D5/4 C5/4 Bb4/8', 'A4/6 C5/2 F5/8', 'E5/12 r/4', 'D5/4 F5/4 A5/8', 'G5/8 F5/4 D5/4', 'E5/4 C5/4 G4/8', 'F4/16'], P, 0.75, 'winter') },
      { inst: 'pad', gain: 0.045, events: pads(winterChords, P, { octave: 3 }) },
      { inst: 'tine', gain: 0.05, pan: 0.3, events: arpeggio(winterChords, P, { octave: 5, pattern: [2, 1, 0, 1], every: 4, len: 4, vel: 0.5 }) },
      { inst: 'bass', gain: 0.11, events: bassline(winterChords, P, [[0, 'R', 14]]) },
    ],
  }),
  night: track({
    name: 'Porch Lamp', bpm: 66, key: 'Bb major', chords: nightChords,
    voices: [
      { inst: 'flute', gain: 0.11, events: melody(['D5/8 F5/4 Eb5/4', 'D5/12 Bb4/4', 'G4/8 Bb4/4 Eb5/4', 'C5/16', 'D5/4 F5/4 A5/8', 'F5/8 D5/8', 'Eb5/4 G5/4 Bb5/4 G5/4', 'F5/16', 'G5/8 F5/4 D5/4', 'Eb5/8 Bb4/8', 'C5/4 Eb5/4 G5/4 F5/4', 'F5/12 r/4', 'Bb4/4 D5/4 G5/8', 'G5/4 F5/4 Eb5/8', 'C5/6 D5/2 Eb5/8', 'D5/16'], P, 0.7, 'night') },
      { inst: 'tine', gain: 0.045, pan: -0.25, events: arpeggio(nightChords, P, { octave: 4, pattern: [0, 2, 1, 3], every: 4, len: 4, vel: 0.5 }) },
      { inst: 'pad', gain: 0.04, events: pads(nightChords, P, { octave: 3, vel: 0.45 }) },
      { inst: 'bass', gain: 0.1, events: bassline(nightChords, P, [[0, 'R', 8], [8, '5', 8, 0.5]]) },
    ],
  }),
  rain: track({
    name: 'Window Seat', bpm: 80, key: 'C minor', chords: rainChords,
    voices: [
      { inst: 'pluck', gain: 0.13, events: melody(['G4/2 C5/2 Eb5/4 D5/4 C5/4', 'Eb5/6 C5/2 Ab4/8', 'Bb4/2 Eb5/2 G5/4 F5/4 Eb5/4', 'D5/8 Bb4/8', 'C5/2 Eb5/2 G5/4 F5/2 Eb5/2 D5/4', 'C5/6 Ab4/2 F4/8', 'G4/4 B4/4 D5/4 F5/4', 'D5/12 r/4', 'Eb5/4 C5/4 Ab4/8', 'G4/4 Bb4/4 Eb5/8', 'F5/6 Eb5/2 C5/8', 'G4/12 r/4', 'Ab4/2 C5/2 Eb5/4 F5/4 Ab5/4', 'G5/6 F5/2 D5/8', 'B4/4 D5/4 F5/4 D5/4', 'C5/16'], P, 0.75, 'rain') },
      { inst: 'pad', gain: 0.04, events: pads(rainChords, P, { octave: 3 }) },
      { inst: 'bass', gain: 0.12, events: bassline(rainChords, P, [[0, 'R', 6], [10, '5', 6, 0.5]]) },
      { inst: 'drums', gain: 0.05, events: drums(['k.......s.......', 'k.....k.s.......'], 16, P, 0.5) },
    ],
  }),
  indoors: track({
    name: 'Kettle On', bpm: 88, key: 'C major', chords: indoorChords,
    voices: [
      { inst: 'tine', gain: 0.12, events: melody(['E5/2 G5/2 C6/4 B5/2 G5/2 E5/4', 'A5/4 E5/4 C5/8', 'F5/2 A5/2 C6/4 A5/4 F5/4', 'G5/6 F5/2 D5/8', 'E5/2 G5/2 C6/4 D6/4 C6/4', 'B5/6 G5/2 E5/8', 'A5/4 F5/4 C5/4 A5/4', 'G5/12 r/4', 'A5/4 C6/4 A5/4 F5/4', 'E5/6 G5/2 C5/8', 'F5/2 E5/2 D5/4 A5/8', 'G5/6 B5/2 D6/8', 'C6/4 B5/4 G5/4 E5/4', 'F5/6 E5/2 D5/8', 'D5/4 E5/2 F5/2 G5/4 B4/4', 'C5/12 r/4'], P, 0.7, 'indoors') },
      { inst: 'pluck', gain: 0.06, pan: 0.2, events: arpeggio(indoorChords, P, { octave: 3, pattern: [0, 2, 1, 2], every: 4, len: 3, vel: 0.55 }) },
      { inst: 'bass', gain: 0.11, events: bassline(indoorChords, P, [[0, 'R', 4], [8, '5', 4, 0.6]]) },
      { inst: 'drums', gain: 0.04, events: drums(['w.......w...w...'], 16, P, 0.5) },
    ],
  }),
  mines: track({
    name: 'Lamplight Below', bpm: 70, key: 'D minor', chords: mineChords, fx: { delay: { time: 0.43, feedback: 0.42, mix: 0.38 } },
    voices: [
      { inst: 'bell', gain: 0.1, events: melody(['D5/4 r/4 A4/4 r/4', 'F5/8 E5/8', 'Eb5/4 r/4 G4/8', 'D5/16', 'F5/4 r/2 D5/2 Bb4/8', 'G4/12 r/4', 'A4/4 C#5/4 E5/8', 'r/16', 'A5/4 r/4 F5/4 D5/4', 'Eb5/8 r/8', 'D5/4 F5/4 A5/8', 'G5/6 E5/2 C5/8', 'D5/4 r/4 F5/8', 'Bb4/8 G4/8', 'A4/4 r/4 C#5/4 E5/4', 'D5/12 r/4'], P, 0.7, 'mines') },
      { inst: 'pad', gain: 0.035, events: pads(mineChords, P, { octave: 3, vel: 0.5 }) },
      { inst: 'bass', gain: 0.1, events: bassline(mineChords, P, [[0, 'R', 16, 0.6]], 2) },
      { inst: 'drums', gain: 0.03, events: drums(['................', '..........w.....', '................', '....w...........'], 16, P, 0.4) },
    ],
  }),
  // Phase 3: the Rime Galleries (floors 20-39), sparse and cold
  mines_rime: track({
    name: 'Blue Breath', bpm: 62, key: 'B minor', chords: rimeChords, fx: { delay: { time: 0.48, feedback: 0.42, mix: 0.38 } },
    voices: [
      { inst: 'bell', gain: 0.1, events: melody(['F#5/8 r/4 D5/4', 'C#5/12 r/4', 'B5/6 A5/2 F#5/8', 'r/4 E5/4 C#5/8', 'G5/8 r/4 B5/4', 'F#5/16', 'D6/4 B5/4 r/4 F#5/4', 'F#5/8 B5/8', 'r/8 D5/4 F#5/4', 'A5/12 F#5/4', 'G5/4 E5/4 B4/8', 'D5/16', 'r/4 B5/4 D6/8', 'B5/6 G5/2 E5/8', 'C#5/8 A4/4 C#5/4', 'B4/12 r/4'], P, 0.7, 'mines_rime') },
      { inst: 'pad', gain: 0.035, events: pads(rimeChords, P, { octave: 3, vel: 0.5 }) },
      { inst: 'tine', gain: 0.02, pan: 0.3, events: arpeggio(rimeChords, P, { octave: 5, pattern: [2, 0], every: 8, len: 4, vel: 0.45 }) },
      { inst: 'bass', gain: 0.09, events: bassline(rimeChords, P, [[0, 'R', 16, 0.6]], 2) },
    ],
  }),
  // Phase 3: the Ember Depths (floors 40-60), low and heavy
  mines_ember: track({
    name: 'Coals Underfoot', bpm: 78, key: 'C minor', chords: emberChords, fx: { delay: { time: 0.385, feedback: 0.36, mix: 0.3 } },
    voices: [
      { inst: 'bell', gain: 0.1, events: melody(['C4/4 G4/4 Eb4/8', 'r/4 C4/4 D4/4 Eb4/4', 'F4/8 Db4/8', 'C4/12 r/4', 'Eb4/4 Ab4/4 C5/8', 'Ab4/6 G4/2 F4/8', 'G4/4 B4/4 D5/4 B4/4', 'G4/16', 'C5/4 r/4 G4/4 Eb4/4', 'Db5/8 Ab4/8', 'Bb4/4 F4/4 Db4/8', 'Eb4/4 D4/4 C4/8', 'C5/6 Bb4/2 Ab4/8', 'F4/4 Ab4/4 C5/8', 'Db5/4 C5/4 Ab4/8', 'G4/4 D4/4 B3/8'], P, 0.7, 'mines_ember') },
      { inst: 'pad', gain: 0.035, events: pads(emberChords, P, { octave: 2, vel: 0.5 }) },
      { inst: 'bass', gain: 0.1, events: bassline(emberChords, P, [[0, 'R', 6, 0.65], [6, 'R', 2, 0.45], [8, 'R', 8, 0.6]], 2) },
      { inst: 'drums', gain: 0.04, events: drums(['k.......k.......', 'k.......k.....w.', 'k.......k.......', 'k...w...k.......'], 16, P, 0.5) },
    ],
  }),
  festival: track({
    name: 'Ribbons on the Green', bpm: 128, key: 'F major', chords: festChords,
    voices: [
      { inst: 'flute', gain: 0.12, events: melody(['C5/2 F5/2 A5/2 F5/2 C6/4 A5/4', 'Bb5/2 A5/2 G5/2 F5/2 D5/4 F5/4', 'A5/2 G5/2 F5/2 C5/2 A4/4 C5/4', 'G5/6 E5/2 C5/8', 'C5/2 F5/2 A5/2 C6/2 D6/4 C6/4', 'Bb5/4 D6/4 Bb5/2 A5/2 G5/4', 'E5/2 G5/2 C6/2 Bb5/2 G5/4 E5/4', 'F5/8 r/8', 'D6/4 Bb5/4 F5/4 Bb5/4', 'A5/6 G5/2 F5/8', 'G5/2 Bb5/2 D6/4 C6/2 Bb5/2 G5/4', 'E5/4 G5/4 C6/8', 'A5/2 F5/2 D5/4 F5/2 A5/2 D6/4', 'D6/4 C6/2 Bb5/2 F5/8', 'E5/2 F5/2 G5/2 A5/2 Bb5/4 G5/4', 'F5/12 r/4'], P, 0.85, 'festival') },
      { inst: 'pluck', gain: 0.07, pan: 0.3, events: arpeggio(festChords, P, { octave: 4, pattern: [0, 1, 2, 1], every: 2, vel: 0.55 }) },
      { inst: 'bass', gain: 0.14, events: bassline(festChords, P, [[0, 'R', 3], [4, '5', 3, 0.6], [8, 'R', 3], [12, '5', 3, 0.6]]) },
      { inst: 'drums', gain: 0.08, events: drums(['k.h.s.h.k.k.s.h.', 'k.h.s.h.k.h.s.hc'], 16, P, 0.65) },
    ],
  }),
  lantern_night: track({
    name: 'Twelve Lights', bpm: 58, key: 'Eb major', chords: lanternChords, fx: { delay: { time: 0.62, feedback: 0.35, mix: 0.3 } },
    voices: [
      { inst: 'bell', gain: 0.11, events: melody(['G5/8 Bb5/8', 'C6/12 G5/4', 'Ab5/8 C6/4 Eb6/4', 'D6/16', 'Eb6/8 D6/4 Bb5/4', 'Bb5/8 G5/8', 'C6/6 Bb5/2 Ab5/8', 'Bb5/16', 'G5/8 Eb5/4 G5/4', 'Ab5/8 C6/8', 'Bb5/6 G5/2 Eb5/8', 'F5/16', 'Eb5/4 Ab5/4 C6/8', 'D6/8 F6/8', 'Eb6/6 D6/2 Bb5/8', 'C6/16', 'C6/8 Eb6/4 C6/4', 'Bb5/8 D6/8', 'Eb6/12 G5/4', 'Ab5/8 C6/8', 'Ab5/6 G5/2 F5/8', 'F5/8 Bb5/8', 'G5/16', 'Eb5/12 r/4'], P, 0.7, 'lantern_night') },
      { inst: 'flute', gain: 0.05, pan: -0.2, events: melody(['r/16', 'Eb5/16', 'r/16', 'F5/16', 'r/16', 'D5/16', 'r/16', 'F5/16', 'r/16', 'Eb5/16', 'r/16', 'D5/16', 'r/16', 'F5/16', 'r/16', 'Eb5/16', 'r/16', 'D5/16', 'r/16', 'Eb5/16', 'r/16', 'D5/16', 'r/16', 'r/16'], P, 0.55, 'lantern_night counter') },
      { inst: 'pad', gain: 0.045, events: pads(lanternChords, P, { octave: 3, vel: 0.5 }) },
      { inst: 'tine', gain: 0.035, pan: 0.3, events: arpeggio(lanternChords, P, { octave: 5, pattern: [0, 1, 2, 3], every: 4, len: 4, vel: 0.45 }) },
      { inst: 'bass', gain: 0.1, events: bassline(lanternChords, P, [[0, 'R', 16, 0.6]]) },
    ],
  }),
};
export const TRACK_IDS = Object.keys(TRACKS);

/** Contract alias: schedule(track, fromTime, toTime) for a track started at fromTime's loop origin 0. */
export const schedule = (track, from, to, start = 0) => scheduleWindow(track, start, from, to);

/** Seconds per step and per loop. */
export const stepSeconds = (t) => 60 / t.bpm / 4;
export const loopSeconds = (t) => t.bars * t.stepsPerBar * stepSeconds(t);

/**
 * Every note of `track` (started at `start`) whose onset falls in [from, to), across loops.
 * Pure: returns [{ time, voice, midi, dur, vel }], sorted by time. Windows that tile time never repeat a note.
 */
export function scheduleWindow(track, start, from, to) {
  const out = [];
  if (!(to > from)) return out;
  const st = stepSeconds(track);
  const loopSteps = track.bars * track.stepsPerBar;
  const loopLen = loopSteps * st;
  const k0 = Math.max(0, Math.floor((from - start) / loopLen) - 1);
  const k1 = Math.floor((to - start) / loopLen);
  for (let k = k0; k <= k1; k++) {
    const base = start + k * loopLen;
    track.voices.forEach((v, vi) => {
      for (const [step, midi, len, vel] of v.events) {
        const time = base + step * st;
        if (time >= from && time < to && time >= start) out.push({ time, voice: vi, midi, dur: len * st, vel });
      }
    });
  }
  return out.sort((a, b) => a.time - b.time || a.voice - b.voice);
}

/** Look-ahead scheduler: next(now) returns the notes to schedule up to now + ahead. */
export class Sequencer {
  constructor(track, start, { ahead = 0.12 } = {}) {
    this.track = track;
    this.start = start;
    this.ahead = ahead;
    this.until = start;
  }

  /** The contract's name for one window: notes in [from, to) (does not move the look-ahead cursor). */
  schedule(from, to) {
    return scheduleWindow(this.track, this.start, from, to);
  }

  next(now) {
    const to = Math.max(this.until, now + this.ahead);
    const ev = scheduleWindow(this.track, this.start, this.until, to);
    this.until = to;
    return ev;
  }
}
