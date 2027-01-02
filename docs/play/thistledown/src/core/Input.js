import { PAD_BUTTONS } from './bindings.js';

const REPEAT_DELAY = 0.32;
const REPEAT_RATE = 0.09;
const STICK_DEAD = 0.35;
const BLOCK_DEFAULT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace', 'F3']);

/**
 * Action-based input across keyboard, gamepad and mouse.
 * `pressed()` is edge-triggered per simulation tick; call endTick() after each tick.
 */
export class Input {
  constructor(settings, target = window) {
    this.settings = settings;
    this.keys = new Set(); // codes currently held
    this.keyEdges = new Set(); // codes pressed since last tick
    this.padHeld = new Set(); // actions held on the gamepad
    this.padPrev = new Set();
    this.stick = { x: 0, y: 0 };
    this.repeatTimers = {};
    this.navEvents = new Set();
    this.capture = null;
    this.mouse = { x: -1, y: -1, moved: false, clicked: false, down: false, rightClicked: false, wheel: 0 };
    this.lastDevice = 'keyboard';

    target.addEventListener('keydown', (e) => {
      if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
      if (this.capture) {
        e.preventDefault();
        if (e.repeat) return; // a held confirm key must not bind itself
        const cb = this.capture;
        this.capture = null;
        cb(e.code);
        return;
      }
      if (!e.repeat) this.keyEdges.add(e.code);
      this.keys.add(e.code);
      this.lastDevice = 'keyboard';
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.keys.clear());
  }

  /** Called by Game with a function mapping client coords to internal pixels. */
  attachMouse(canvas, toInternal) {
    canvas.addEventListener('mousemove', (e) => {
      const p = toInternal(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.moved = true;
      this.lastDevice = 'mouse';
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.mouse.wheel += Math.sign(e.deltaY);
    }, { passive: false });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) {
        const p = toInternal(e.clientX, e.clientY);
        this.mouse.x = p.x;
        this.mouse.y = p.y;
        this.mouse.rightClicked = true;
        this.lastDevice = 'mouse';
        return;
      }
      if (e.button !== 0) return;
      const p = toInternal(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.lastDevice = 'mouse';
      canvas.focus();
    });
    window.addEventListener('mouseup', () => (this.mouse.down = false));
  }

  get bindings() {
    return this.settings.data.keys;
  }

  /** Next key press goes to cb instead of the game (for rebinding). */
  captureNextKey(cb) {
    this.capture = cb;
  }

  pollGamepad() {
    this.padPrev = this.padHeld;
    this.padHeld = new Set();
    this.stick = { x: 0, y: 0 };
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      for (const [action, buttons] of Object.entries(PAD_BUTTONS)) {
        if (buttons.some((b) => pad.buttons[b]?.pressed)) this.padHeld.add(action);
      }
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (Math.hypot(ax, ay) > STICK_DEAD) {
        this.stick = { x: ax, y: ay };
        if (ax < -0.5) this.padHeld.add('left');
        if (ax > 0.5) this.padHeld.add('right');
        if (ay < -0.5) this.padHeld.add('up');
        if (ay > 0.5) this.padHeld.add('down');
      }
      if (this.padHeld.size) this.lastDevice = 'gamepad';
      break; // first connected pad drives the game
    }
  }

  down(action) {
    const codes = this.bindings[action];
    if (codes && codes.some((c) => this.keys.has(c))) return true;
    return this.padHeld.has(action);
  }

  pressed(action) {
    const codes = this.bindings[action];
    if (codes && codes.some((c) => this.keyEdges.has(c))) return true;
    return this.padHeld.has(action) && !this.padPrev.has(action);
  }

  /** Raw key edge by code (number-key hotbar selection etc.). */
  codePressed(code) {
    return this.keyEdges.has(code);
  }

  /** Menu confirm: interact binding, Enter, or gamepad A. */
  confirmPressed() {
    return this.pressed('interact') || this.pressed('confirm');
  }

  /** Directional navigation with hold-to-repeat, for menus. */
  nav(dir) {
    return this.navEvents.has(dir);
  }

  /** Movement vector, normalised; analogue stick keeps its magnitude. */
  axis() {
    if (this.stick.x || this.stick.y) {
      const m = Math.min(1, Math.hypot(this.stick.x, this.stick.y));
      const a = Math.atan2(this.stick.y, this.stick.x);
      return { x: Math.cos(a) * m, y: Math.sin(a) * m };
    }
    let x = 0;
    let y = 0;
    if (this.down('left')) x -= 1;
    if (this.down('right')) x += 1;
    if (this.down('up')) y -= 1;
    if (this.down('down')) y += 1;
    if (x && y) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  /** Start of a simulation tick. */
  beginTick(dt) {
    this.pollGamepad();
    this.navEvents.clear();
    for (const dir of ['up', 'down', 'left', 'right']) {
      if (this.pressed(dir)) {
        this.navEvents.add(dir);
        this.repeatTimers[dir] = REPEAT_DELAY;
      } else if (this.down(dir)) {
        this.repeatTimers[dir] = (this.repeatTimers[dir] ?? REPEAT_DELAY) - dt;
        if (this.repeatTimers[dir] <= 0) {
          this.navEvents.add(dir);
          this.repeatTimers[dir] = REPEAT_RATE;
        }
      } else {
        this.repeatTimers[dir] = REPEAT_DELAY;
      }
    }
  }

  /** End of a simulation tick: clear edges. */
  endTick() {
    this.keyEdges.clear();
    this.padPrev = new Set(this.padHeld);
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
    this.mouse.moved = false;
    this.mouse.wheel = 0;
  }

  /** Drop all held state (used when a scene changes so keys don't leak into it). */
  flush() {
    this.keyEdges.clear();
    this.padPrev = new Set(this.padHeld);
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
    this.mouse.wheel = 0;
  }
}
