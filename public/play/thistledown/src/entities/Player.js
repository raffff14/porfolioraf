import { characterSheet, DEFAULT_LOOK } from '../gfx/characters.js';
import { moveBody } from '../world/collision.js';
import { drawToolSwing } from '../gfx/tools.js';

const WALK = 78; // px/s ≈ 4.9 tiles/s
const RUN_MULT = 1.55;

export class Player {
  constructor(look = DEFAULT_LOOK) {
    this.x = 0;
    this.y = 0;
    this.dir = 'down';
    this.moving = false;
    this.running = false;
    this.animT = 0;
    this.frame = 0;
    this.blinkT = 2.5;
    this.blinking = false;
    this.isPlayer = true;
    this.shadow = { rx: 5, ry: 2 };
    this.action = null; // { tool, t, dur } while swinging a tool (movement locked)
    this.setLook(look);
  }

  setLook(look) {
    this.look = { ...DEFAULT_LOOK, ...look };
    this.sheet = null; // built on first draw (keeps World testable without a canvas)
  }

  place(x, y, dir) {
    this.x = x;
    this.y = y;
    if (dir) this.dir = dir;
    this.moving = false;
    this.frame = 0;
  }

  /** dt seconds; input may be null when control is locked (fades, dialogue). */
  update(dt, input, map) {
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blinking = !this.blinking;
      this.blinkT = this.blinking ? 0.12 : 2 + Math.random() * 3;
    }

    if (this.action) {
      this.action.t += dt;
      if (this.action.t >= this.action.dur) this.action = null;
      this.moving = false;
      this.frame = 0;
      return;
    }
    const ax = input ? input.axis() : { x: 0, y: 0 };
    const mag = Math.hypot(ax.x, ax.y);
    this.moving = mag > 0.1;
    this.running = !!input && input.down('run');
    if (this.moving) {
      // Facing: dominant axis; keep current facing on exact diagonals if it is one of the two.
      const horiz = Math.abs(ax.x) > Math.abs(ax.y) + 0.01;
      const vert = Math.abs(ax.y) > Math.abs(ax.x) + 0.01;
      if (horiz) this.dir = ax.x < 0 ? 'left' : 'right';
      else if (vert) this.dir = ax.y < 0 ? 'up' : 'down';
      else {
        const options = [ax.x < 0 ? 'left' : 'right', ax.y < 0 ? 'up' : 'down'];
        if (!options.includes(this.dir)) this.dir = options[1];
      }
      const tired = this.maxEnergy && this.energy <= 0 ? 0.6 : 1;
      const speed = WALK * (this.running ? RUN_MULT : 1) * tired * (this.speedMult || 1); // M4 food buffs
      moveBody(this, map, ax.x * speed * dt, ax.y * speed * dt);
      this.animT += dt * (this.running ? 11 : 8);
      this.frame = Math.floor(this.animT) % 4;
    } else {
      this.animT = 0;
      this.frame = 0;
    }
  }

  /** Start a tool swing. */
  swing(tool, dur = 0.32) {
    this.action = { tool, t: 0, dur };
  }

  draw(ctx, camX, camY) {
    const fx = Math.round(this.x - camX);
    const fy = Math.round(this.y - camY);
    const a = this.action;
    const p = a ? Math.min(1, a.t / a.dur) : 0;
    if (!this.sheet) this.sheet = characterSheet(this.look);
    if (a && this.dir === 'up') drawToolSwing(ctx, a.tool, this.dir, p, fx, fy);
    this.sheet.draw(ctx, this.dir, a ? (p < 0.5 ? 1 : 3) : this.frame, fx, fy, { blink: this.blinking && !this.moving && !a });
    if (a && this.dir !== 'up') drawToolSwing(ctx, a.tool, this.dir, p, fx, fy);
  }

  /** Point just in front of the player's feet, used to find interaction targets. */
  probe(dist = 10) {
    const off = { up: [0, -dist - 3], down: [0, dist - 2], left: [-dist, -3], right: [dist, -3] }[this.dir];
    return { x: this.x + off[0], y: this.y + off[1] };
  }
}
