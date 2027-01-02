// M6 festival minigames: pure logic, no drawing (MinigameScene draws the state). Node-testable.
//
//   const g = new Minigame('petals', rng);       // rng: () => [0, 1); seeded rng + same input = same score
//   g.update(dt, { left, right, up, down, action, actionPressed });   // call every frame until g.done
//   g.score, g.done, g.timeLeft (seconds; null for turn-based toss), g.result()
//
// Playfield: g.field = { w: 160, h: 112 } in screen pixels; every coordinate below is in that space,
// origin top-left. Draw-state fields per kind:
//   petals:   basket { x (centre), y (top), w, stun (s left) }; items [{ kind: 'pink'|'gold'|'twig', x, y, rot }];
//             pops [{ x, y, text, t }] floating feedback (t counts up to 0.8); caught { pink, gold, twig }.
//   toss:     pegs [{ x, y, r, points, hits }]; phase 'aim'|'power'|'flight'|'result'; aim 0..1 (cursor along the
//             throw line), aimX (field x it points at); power 0..1; ringsLeft; ring { x, y, h (height above
//             ground), t } while in flight; landed [{ x, y, points }] rings already on the ground; last
//             { points } for the result beat; origin { x, y } where rings are thrown from.
//   snowball: lanes [{ y, points, speed }]; targets [{ lane, x, dir, down (s since hit, 0 = standing) }];
//             cross { x, y }; throwsLeft; balls [{ sx, sy, x, y, tx, ty, t, dur }] in flight;
//             splats [{ x, y, t, hit }]; hits.
// Shared: pops (all kinds) for score popups; t (elapsed seconds).

//   kite:     kite { x, h (0 on the grass, 1 at the top), vx, stun }; strain 0..1 (1 = the string slips); gust
//             { phase 'calm'|'warn'|'blow', dir -1|1, power, t (s left) }; opts { shape, tail, paper } (your kite).
//   moths:    ring { x, y, r }; moths [{ x, y, lit (0..1), rare, held (s in the ring) }]; counted { common, rare }.
import { KITE_SHAPES, KITE_TAILS } from '../data/festivalYears.js';

export const FIELD = { w: 160, h: 112 };

export const MINIGAMES = {
  petals: {
    name: 'Petal Catch',
    help: 'Slide the basket with Left/Right. Pink petals 1, gold 5. Thorny twigs cost 3 and sting.',
    duration: 40,
  },
  toss: {
    name: 'Ring Toss',
    help: 'Press to stop the aim, then press to set the power. 10 rings; far pegs score more.',
    duration: null,
  },
  snowball: {
    name: 'Snowball Toss',
    help: 'Aim with the arrows and press to throw. Far lanes score more. 12 snowballs, 35 seconds.',
    duration: 35,
  },
  // Phase 4
  kite: {
    name: 'Kite Flying',
    help: 'Hold to climb. The grass bends before a gust: lean against it, and let go, or the string slips. Higher scores more.',
    duration: 45,
  },
  moths: {
    name: 'Moth Counting',
    help: 'Move the ring over a glowing moth and stay with it to count it. Blue ones count three. No hurry.',
    duration: 45,
  },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Minigame {
  constructor(kind, rng = Math.random, opts = null) {
    if (!MINIGAMES[kind]) throw new Error(`Unknown minigame "${kind}"`);
    this.kind = kind;
    this.def = MINIGAMES[kind];
    this.rng = typeof rng === 'function' ? rng : Math.random;
    this.field = { ...FIELD };
    this.opts = opts || {};
    this.t = 0;
    this.score = 0;
    this.done = false;
    this.pops = [];
    this.duration = this.def.duration;
    this[`init_${kind}`]();
  }

  get timeLeft() {
    return this.duration == null ? null : Math.max(0, this.duration - this.t);
  }

  get name() {
    return this.def.name;
  }

  result() {
    const r = { kind: this.kind, name: this.def.name, score: this.score };
    if (this.kind === 'petals') r.caught = { ...this.caught };
    if (this.kind === 'toss') r.rings = this.landed.length;
    if (this.kind === 'snowball') r.hits = this.hits;
    if (this.kind === 'kite') r.best = Math.round(this.best * 40);
    if (this.kind === 'moths') r.counted = { ...this.counted };
    return r;
  }

  /** Advance by dt seconds. Large dts are split so collisions never tunnel. */
  update(dt, input = {}) {
    if (this.done) return;
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
    const h = dt / steps;
    for (let i = 0; i < steps && !this.done; i++) {
      // the press edge belongs to the first sub-step only
      this.step(h, i === 0 ? input : { ...input, actionPressed: false });
    }
  }

  step(dt, input) {
    this.t += dt;
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 0.8);
    this[`step_${this.kind}`](dt, input);
    if (this.duration != null && this.t >= this.duration) this.finish();
  }

  finish() {
    this.done = true;
    this.score = Math.max(0, Math.round(this.score));
  }

  pop(x, y, text) {
    this.pops.push({ x, y, text, t: 0 });
  }

  // ------------------------------------------------------------------ petals
  init_petals() {
    this.basket = { x: FIELD.w / 2, y: FIELD.h - 12, w: 24, stun: 0 };
    this.items = [];
    this.spawnAcc = 0.4;
    this.caught = { pink: 0, gold: 0, twig: 0 };
  }

  step_petals(dt, input) {
    const b = this.basket;
    b.stun = Math.max(0, b.stun - dt);
    if (!b.stun) {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      b.x = clamp(b.x + dir * 112 * dt, b.w / 2, FIELD.w - b.w / 2);
    }
    // spawns speed up over the 40 s: one every 0.55 s at first, every 0.3 s at the end
    this.spawnAcc -= dt;
    while (this.spawnAcc <= 0) {
      const k = clamp(this.t / this.duration, 0, 1);
      this.spawnAcc += 0.55 - 0.25 * k;
      const r = this.rng();
      const kind = r < 0.08 ? 'gold' : r < 0.08 + 0.1 + 0.08 * k ? 'twig' : 'pink';
      this.items.push({
        kind,
        x0: 8 + this.rng() * (FIELD.w - 16),
        x: 0,
        y: -6,
        vy: (kind === 'gold' ? 46 : kind === 'twig' ? 38 : 26) + this.rng() * 10 + 14 * k,
        amp: kind === 'twig' ? 2 : 5 + this.rng() * 7,
        phase: this.rng() * Math.PI * 2,
        rate: 1.4 + this.rng() * 1.4,
        rot: 0,
      });
    }
    const keep = [];
    for (const it of this.items) {
      it.y += it.vy * dt;
      it.phase += it.rate * dt;
      it.x = clamp(it.x0 + Math.sin(it.phase) * it.amp, 3, FIELD.w - 3);
      it.rot = Math.sin(it.phase * 1.7);
      const inBasket = it.y >= b.y - 2 && it.y <= b.y + 6 && Math.abs(it.x - b.x) <= b.w / 2;
      if (inBasket) {
        this.caught[it.kind] += 1;
        if (it.kind === 'twig') {
          this.score = Math.max(0, this.score - 3);
          b.stun = 0.7;
          this.pop(it.x, b.y - 6, '-3');
        } else {
          const pts = it.kind === 'gold' ? 5 : 1;
          this.score += pts;
          this.pop(it.x, b.y - 6, `+${pts}`);
        }
        continue;
      }
      if (it.y < FIELD.h + 6) keep.push(it);
    }
    this.items = keep;
  }

  // ------------------------------------------------------------------ toss
  init_toss() {
    this.origin = { x: FIELD.w / 2, y: FIELD.h - 6 };
    this.pegs = [
      { x: 40, y: 84, r: 7, points: 1 },
      { x: 80, y: 80, r: 7, points: 1 },
      { x: 120, y: 84, r: 7, points: 1 },
      { x: 56, y: 54, r: 6, points: 3 },
      { x: 104, y: 54, r: 6, points: 3 },
      { x: 80, y: 26, r: 5, points: 5 },
    ].map((p) => ({ ...p, hits: 0 }));
    this.ringsLeft = 10;
    this.landed = [];
    this.phase = 'aim';
    this.osc = 0; // oscillator phase for the aim cursor / power meter
    this.aim = 0.5;
    this.power = 0;
    this.ring = null;
    this.last = null;
    this.beat = 0;
  }

  get aimX() {
    return 12 + this.aim * (FIELD.w - 24);
  }

  step_toss(dt, input) {
    const thrown = 10 - this.ringsLeft;
    if (this.phase === 'aim') {
      this.osc += dt * (1.6 + 0.12 * thrown); // a little quicker every ring
      this.aim = 0.5 + 0.5 * Math.sin(this.osc);
      if (input.actionPressed) {
        this.phase = 'power';
        this.osc = -Math.PI / 2; // the meter starts empty
      }
    } else if (this.phase === 'power') {
      this.osc += dt * (2.2 + 0.15 * thrown);
      this.power = 0.5 + 0.5 * Math.sin(this.osc);
      if (input.actionPressed) {
        // where it lands: aim picks x, power picks distance, plus a small hand wobble
        const tx = clamp(this.aimX + (this.rng() - 0.5) * 6, 4, FIELD.w - 4);
        const ty = clamp(this.origin.y - 8 - this.power * 92 + (this.rng() - 0.5) * 6, 6, FIELD.h - 10);
        this.ring = { sx: this.origin.x, sy: this.origin.y, tx, ty, x: this.origin.x, y: this.origin.y, h: 0, t: 0, dur: 0.55 };
        this.ringsLeft -= 1;
        this.phase = 'flight';
      }
    } else if (this.phase === 'flight') {
      const r = this.ring;
      r.t = Math.min(r.dur, r.t + dt);
      const k = r.t / r.dur;
      r.x = r.sx + (r.tx - r.sx) * k;
      r.y = r.sy + (r.ty - r.sy) * k;
      r.h = Math.sin(k * Math.PI) * 26;
      if (r.t >= r.dur) {
        let points = 0;
        let peg = null;
        for (const p of this.pegs) {
          if (Math.hypot(p.x - r.tx, p.y - r.ty) <= p.r && p.points > points) {
            points = p.points;
            peg = p;
          }
        }
        if (peg) {
          peg.hits += 1;
          this.landed.push({ x: peg.x, y: peg.y, points });
          this.pop(peg.x, peg.y - 10, `+${points}`);
        } else {
          this.landed.push({ x: r.tx, y: r.ty, points: 0 });
          this.pop(r.tx, r.ty - 8, 'miss');
        }
        this.score += points;
        this.last = { points };
        this.ring = null;
        this.phase = 'result';
        this.beat = 0.6;
      }
    } else if (this.phase === 'result') {
      this.beat -= dt;
      if (this.beat <= 0) {
        if (this.ringsLeft <= 0) this.finish();
        else {
          this.phase = 'aim';
          this.osc = this.rng() * Math.PI * 2;
        }
      }
    }
  }

  // ------------------------------------------------------------------ snowball
  init_snowball() {
    this.lanes = [
      { y: 24, points: 3, speed: 46 },
      { y: 50, points: 2, speed: 34 },
      { y: 76, points: 1, speed: 24 },
    ];
    this.targets = [];
    this.laneAcc = this.lanes.map((_, i) => 0.2 + i * 0.5);
    this.cross = { x: FIELD.w / 2, y: 60 };
    this.throwsLeft = 12;
    this.balls = [];
    this.splats = [];
    this.hits = 0;
    this.origin = { x: FIELD.w / 2, y: FIELD.h + 4 };
  }

  step_snowball(dt, input) {
    const c = this.cross;
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    c.x = clamp(c.x + dx * 100 * dt, 4, FIELD.w - 4);
    c.y = clamp(c.y + dy * 80 * dt, 10, FIELD.h - 14);

    // targets: each lane sends cut-outs across from alternating sides
    this.lanes.forEach((lane, i) => {
      this.laneAcc[i] -= dt;
      const standing = this.targets.filter((t) => t.lane === i && !t.down).length;
      if (this.laneAcc[i] <= 0 && standing < 2) {
        const dir = this.rng() < 0.5 ? 1 : -1;
        this.targets.push({ lane: i, x: dir > 0 ? -8 : FIELD.w + 8, dir, speed: lane.speed * (0.85 + this.rng() * 0.3), down: 0 });
        this.laneAcc[i] = 1.1 + this.rng() * 1.6;
      }
    });
    const keep = [];
    for (const t of this.targets) {
      if (t.down) {
        t.down += dt;
        if (t.down < 0.7) keep.push(t);
        continue;
      }
      t.x += t.dir * t.speed * dt;
      if (t.x > -12 && t.x < FIELD.w + 12) keep.push(t);
    }
    this.targets = keep;

    if (input.actionPressed && this.throwsLeft > 0) {
      this.throwsLeft -= 1;
      this.balls.push({ sx: this.origin.x, sy: this.origin.y, x: this.origin.x, y: this.origin.y, tx: c.x, ty: c.y, t: 0, dur: 0.4 });
    }
    const flying = [];
    for (const b of this.balls) {
      b.t = Math.min(b.dur, b.t + dt);
      const k = b.t / b.dur;
      b.x = b.sx + (b.tx - b.sx) * k;
      b.y = b.sy + (b.ty - b.sy) * k - Math.sin(k * Math.PI) * 14;
      if (b.t < b.dur) {
        flying.push(b);
        continue;
      }
      // landed: the standing cut-out nearest the splat, if it is close enough
      let hit = null;
      let best = Infinity;
      for (const t of this.targets) {
        if (t.down) continue;
        const ly = this.lanes[t.lane].y;
        const ddx = Math.abs(t.x - b.tx);
        const ddy = b.ty - ly; // cut-outs stand 14 px tall above their lane line
        if (ddx <= 6 && ddy <= 2 && ddy >= -14) {
          const d = ddx + Math.abs(ddy + 7) * 0.5;
          if (d < best) {
            best = d;
            hit = t;
          }
        }
      }
      if (hit) {
        const pts = this.lanes[hit.lane].points;
        hit.down = 0.0001;
        this.hits += 1;
        this.score += pts;
        this.pop(hit.x, this.lanes[hit.lane].y - 18, `+${pts}`);
      }
      this.splats.push({ x: b.tx, y: b.ty, t: 0, hit: !!hit });
    }
    this.balls = flying;
    for (const s of this.splats) s.t += dt;
    this.splats = this.splats.filter((s) => s.t < 0.6);
    if (this.throwsLeft <= 0 && !this.balls.length && !this.splats.length) this.finish();
  }

  // ------------------------------------------------------------------ kite (Phase 4)
  init_kite() {
    const s = KITE_SHAPES[this.opts.shape] || KITE_SHAPES.diamond;
    const t = KITE_TAILS[this.opts.tail] || KITE_TAILS.long;
    this.fly = { climb: s.climb, lean: s.lean * t.lean, toss: s.toss * t.toss };
    this.kite = { x: FIELD.w / 2, h: 0.25, vx: 0, stun: 0 };
    this.strain = 0;
    this.best = 0.25;
    this.gust = { phase: 'calm', dir: 1, power: 0, t: 2.5 };
    this.beatT = 1;
  }

  step_kite(dt, input) {
    const k = this.kite;
    const g = this.gust;
    g.t -= dt;
    if (g.t <= 0) {
      if (g.phase === 'calm') Object.assign(g, { phase: 'warn', dir: this.rng() < 0.5 ? -1 : 1, power: 0.7 + this.rng() * 0.5, t: 0.9 });
      else if (g.phase === 'warn') Object.assign(g, { phase: 'blow', t: 1.3 + this.rng() * 0.8 });
      else Object.assign(g, { phase: 'calm', t: 1.4 + this.rng() * 1.4 });
    }
    const blowing = g.phase === 'blow';
    k.stun = Math.max(0, k.stun - dt);
    // sideways: the gust pushes, you lean, the string pulls gently back to the middle
    const lean = k.stun ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    k.vx += ((blowing ? g.dir * g.power * 150 * this.fly.toss : 0) + lean * 130 * this.fly.lean - (k.x - FIELD.w / 2) * 0.7) * dt;
    k.vx *= Math.max(0, 1 - 1.6 * dt);
    k.x = clamp(k.x + k.vx * dt, 6, FIELD.w - 6);
    // up: hold to climb, let go to drift down; pulling in a gust strains the string
    const pull = !!input.action && !k.stun;
    k.h += (pull ? 0.15 * this.fly.climb : blowing ? -0.13 : -0.06) * dt;
    const side = Math.abs(k.x - FIELD.w / 2) / (FIELD.w / 2);
    if (side > 0.6) k.h -= 0.3 * dt; // too far over: it tips
    k.h = clamp(k.h, 0, 1);
    this.strain = clamp(this.strain + (pull && blowing ? 1.5 * g.power : pull ? 0.02 : -0.4) * dt, 0, 1);
    if (this.strain >= 1) {
      this.strain = 0.35;
      k.stun = 1;
      k.h = Math.max(0, k.h - 0.45);
      this.pop(FIELD.w / 2, FIELD.h - 34, 'slipped!');
    }
    this.best = Math.max(this.best, k.h);
    this.beatT -= dt;
    if (this.beatT <= 0) { // points once a second for the height you keep
      this.beatT += 1;
      const pts = k.h > 0.8 ? 3 : k.h > 0.45 ? 2 : k.h > 0.2 ? 1 : 0;
      if (pts) {
        this.score += pts;
        this.pop(k.x, this.kiteY - 10, `+${pts}`);
      }
    }
  }

  get kiteY() {
    return 76 - this.kite.h * 62;
  }

  // ------------------------------------------------------------------ moths (Phase 4)
  init_moths() {
    this.ring = { x: FIELD.w / 2, y: FIELD.h / 2, r: 11 };
    this.moths = [];
    this.counted = { common: 0, rare: 0 };
    this.nextMoth = 0;
    for (let i = 0; i < 5; i++) this.addMoth();
  }

  addMoth() {
    this.moths.push({
      rare: this.rng() < 0.12, held: 0, x: 0, y: 0, lit: 0,
      cx: 18 + this.rng() * (FIELD.w - 36), cy: 20 + this.rng() * (FIELD.h - 44),
      ax: 8 + this.rng() * 12, ay: 5 + this.rng() * 8, rate: 0.35 + this.rng() * 0.35,
      phase: this.rng() * Math.PI * 2, blink: this.rng() * 4, period: 3.4 + this.rng() * 1.6,
    });
  }

  step_moths(dt, input) {
    const r = this.ring;
    r.x = clamp(r.x + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 64 * dt, 6, FIELD.w - 6);
    r.y = clamp(r.y + ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * 58 * dt, 6, FIELD.h - 6);
    const keep = [];
    for (const m of this.moths) {
      m.phase += m.rate * dt;
      m.blink += dt;
      m.x = m.cx + Math.sin(m.phase * 2) * m.ax;
      m.y = m.cy + Math.sin(m.phase * 3) * m.ay;
      const u = (m.blink % m.period) / m.period; // glowing for the first two thirds, fading in and out
      m.lit = u > 0.68 ? 0 : Math.min(1, u * 8, (0.68 - u) * 8);
      const inRing = Math.hypot(m.x - r.x, m.y - r.y) <= r.r;
      m.held = inRing && m.lit > 0.3 ? m.held + dt : Math.max(0, m.held - dt * 0.5);
      if (m.held < 0.6) {
        keep.push(m);
        continue;
      }
      const pts = m.rare ? 3 : 1;
      this.counted[m.rare ? 'rare' : 'common'] += 1;
      this.score += pts;
      this.pop(m.x, m.y - 6, `+${pts}`);
    }
    this.moths = keep;
    this.nextMoth -= dt;
    if (this.moths.length < 6 && this.nextMoth <= 0) {
      this.addMoth();
      this.nextMoth = 1.1;
    }
  }
}
